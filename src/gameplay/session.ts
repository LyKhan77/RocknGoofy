import { buildChart, buildEnvelope, scanAudio } from '../audio/analyzer';
import type { AudioEngine } from '../audio/context';
import { renderDemoRiff } from '../audio/synth';
import {
  DIFF,
  LANE_COLORS,
  WIN_OK,
  WIN_PERFECT,
  type ChartNote,
} from '../core/config';
import type { EventBus } from '../core/eventBus';
import { t, type I18nKey } from '../core/i18n';
import type { GameState } from '../core/store';
import {
  crowdStageForDial,
  DIAL_MAX,
  DIAL_START,
  effectiveMultiplier,
  FlashRateLimiter,
  stepDial,
} from './dial';
import {
  computeAccuracyRatio,
  findBestNote,
  isHoldBroken,
  judgeOffset,
  multiplierForCombo,
} from './judgement';

const GRADE_LABEL_KEY: Record<'perfect' | 'great' | 'ok', I18nKey> = {
  perfect: 'judge.perfect',
  great: 'judge.great',
  ok: 'judge.ok',
};

export class GameSession {
  private lastBeat = -1;
  private clearInputs: () => void = () => {};
  private readonly flashLimiter = new FlashRateLimiter();
  private failTimer: ReturnType<typeof setTimeout> | null = null;
  private missSubCooldown = 0;

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly audio: AudioEngine,
  ) {
    this.bus.on('action:startDemo', () => void this.startDemo());
    this.bus.on('action:loadFile', ({ file }) => void this.loadFile(file));
    this.bus.on('action:restart', () => this.restart());
    this.bus.on('action:toMenu', () => this.toMenu());
    this.bus.on('action:togglePause', () => this.togglePause());
    this.bus.on('action:setDiff', ({ diff }) => {
      this.store.diff = diff;
    });
    this.bus.on('action:setSyncOffset', ({ seconds }) => {
      this.store.syncOffset = seconds;
    });
    this.bus.on('input:laneDown', ({ lane }) => {
      if (this.store.phase === 'play') this.onPress(lane);
    });
    this.bus.on('input:laneUp', ({ lane }) => {
      if (this.store.phase === 'play') this.onRelease(lane);
    });
  }

  setInputClearHook(fn: () => void): void {
    this.clearInputs = fn;
  }

  toMenu(): void {
    if (this.failTimer) {
      clearTimeout(this.failTimer);
      this.failTimer = null;
    }
    this.audio.stop();
    this.store.phase = 'menu';
    this.store.overdrive = false;
    this.store.ampBlown = false;
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:overdrive', { on: false });
    this.bus.emit('hud:ampBlown', { on: false });
    this.bus.emit('hud:pause', { paused: false });
    this.bus.emit('screen:show', { screen: 'menu' });
  }

  async loadFile(file: File): Promise<void> {
    this.store.fileName = file.name;
    this.store.phase = 'loading';
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: 'Decoding ' + file.name, pct: 4 });
    try {
      const buf = await this.audio.decodeFile(file);
      await this.prepare(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Decode failed';
      this.bus.emit('loading:progress', { text: msg, pct: 0 });
      setTimeout(() => this.toMenu(), 2200);
    }
  }

  async startDemo(): Promise<void> {
    this.store.phase = 'loading';
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: 'Synthesizing thrash riff', pct: 6 });
    await new Promise((r) => setTimeout(r, 30));
    const ctx = this.audio.init();
    const buf = await renderDemoRiff(ctx);
    this.store.fileName = 'Built-in Demo Riff';
    await this.prepare(buf);
  }

  private async prepare(buffer: AudioBuffer): Promise<void> {
    this.store.buffer = buffer;
    this.store.songLen = buffer.duration;
    this.bus.emit('loading:progress', { text: 'Analyzing 5 frequency bands', pct: 8 });

    const scan = await scanAudio(buffer, (p) => {
      this.bus.emit('loading:progress', { text: 'Analyzing 5 frequency bands', pct: 8 + p * 78 });
    });

    this.bus.emit('loading:progress', { text: 'Building note chart', pct: 92 });
    await new Promise((r) => setTimeout(r, 16));

    let chart = buildChart(scan, this.store.diff);
    if (chart.length < 8) chart = this.fallbackChart(buffer.duration);
    this.store.chart = chart;
    this.store.env = buildEnvelope(scan);

    this.bus.emit('loading:progress', { text: `${chart.length} notes charted — go!`, pct: 100 });
    await new Promise((r) => setTimeout(r, 260));
    this.play();
  }

  private fallbackChart(dur: number): ChartNote[] {
    const D = DIFF[this.store.diff];
    const out: ChartNote[] = [];
    const step = Math.max(D.gap, 0.30);
    const walk = [0, 2, 4, 1, 3, 2, 0, 3, 1, 4];
    for (let t = 1.2, i = 0; t < dur - 0.5; t += step, i++) {
      out.push({
        time: t,
        lane: walk[i % walk.length],
        duration: 0,
        isSustain: false,
        strength: 1,
        hit: false,
        missed: false,
        holding: false,
        holdScored: 0,
        holdEnd: 0,
        broken: false,
      });
    }
    return out;
  }

  play(): void {
    const S = this.store;
    if (!S.buffer) return;
    if (this.failTimer) {
      clearTimeout(this.failTimer);
      this.failTimer = null;
    }
    this.flashLimiter.reset();
    this.missSubCooldown = 0;
    S.score = 0;
    S.combo = 0;
    S.best = 0;
    S.mult = 1;
    S.dial = DIAL_START;
    S.meter = (DIAL_START / DIAL_MAX) * 100;
    S.overdrive = false;
    S.ampBlown = false;
    S.crowdStage = crowdStageForDial(S.dial, false);
    S.peakCrowdStage = S.crowdStage;
    S.counts.perfect = S.counts.great = S.counts.ok = S.counts.miss = 0;
    S.judged = 0;
    S.windowStart = 0;
    S.totalNotes = S.chart.length;
    for (let i = 0; i < 5; i++) {
      S.activeSustain[i] = null;
      S.laneFlash[i] = 0;
    }
    this.clearInputs();
    for (const n of S.chart) {
      n.hit = false;
      n.missed = false;
      n.holding = false;
      n.holdScored = 0;
      n.holdEnd = 0;
      n.broken = false;
    }

    const ctx = this.audio.init();
    const lead = DIFF[S.diff].approach + 0.55;
    this.audio.play(S.buffer, ctx.currentTime + lead);
    S.startAt = ctx.currentTime + lead;
    S.phase = 'play';

    this.bus.emit('screen:show', { screen: null });
    this.bus.emit('hud:visible', { on: true });
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:overdrive', { on: false });
    this.bus.emit('hud:ampBlown', { on: false });
    this.bus.emit('hud:pause', { paused: false });
    this.bus.emit('hud:dirty');
  }

  restart(): void {
    if (!this.store.buffer) {
      this.toMenu();
      return;
    }
    this.audio.stop();
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:pause', { paused: false });
    this.play();
  }

  togglePause(): void {
    if (!this.audio.ctx) return;
    const S = this.store;
    if (S.phase === 'play') {
      S.phase = 'paused';
      S.pausedAtCtx = this.audio.currentTime();
      void this.audio.suspend();
      this.bus.emit('hud:pause', { paused: true });
    } else if (S.phase === 'paused') {
      S.phase = 'play';
      void this.audio.resume().then(() => {
        S.startAt += Math.max(0, this.audio.currentTime() - S.pausedAtCtx);
      });
      this.bus.emit('hud:pause', { paused: false });
    }
  }

  private now(): number {
    return this.audio.currentTime() - this.store.startAt + this.store.syncOffset;
  }

  private setMult(): void {
    const base = multiplierForCombo(this.store.combo);
    this.store.mult = effectiveMultiplier(base, this.store.overdrive);
    this.bus.emit('hud:rage', { on: this.store.mult >= 4 });
  }

  /** Apply delta on the 0..11 Amp-to-11 Dial (scaled from 0..100 meter units). */
  private addDial(meterUnits: number): void {
    const S = this.store;
    const dialDelta = (meterUnits / 100) * DIAL_MAX;
    const res = stepDial(S.dial, S.overdrive, dialDelta);
    S.dial = res.dial;
    S.meter = (res.dial / DIAL_MAX) * 100;
    S.overdrive = res.overdrive;
    S.crowdStage = res.crowdStage;
    if (res.crowdStage > S.peakCrowdStage) S.peakCrowdStage = res.crowdStage;

    if (res.enteredOverdrive) {
      this.setMult();
      this.bus.emit('hud:overdrive', { on: true });
      this.bus.emit('hud:judge', { text: t('callout.overdrive'), color: '#ffe600' });
      this.bus.emit('hud:subtitle', { text: t('sub.overdrive') });
      this.bus.emit('fx:lightning');
      this.bus.emit('fx:pyro');
    } else if (res.exitedOverdrive) {
      this.setMult();
      this.bus.emit('hud:overdrive', { on: false });
    }

    if (res.blown && S.phase === 'play') this.fail();
  }

  private requestStrobe(intensity: number): void {
    const allowed = this.flashLimiter.request(this.store.clock, intensity, this.store.reduceFlashing);
    if (allowed > 0) {
      this.store.strobe = Math.max(this.store.strobe, allowed);
    }
  }

  private flash(alpha: number): void {
    if (!this.store.reduceFlashing) {
      const allowed = this.flashLimiter.request(this.store.clock, alpha * 5, false);
      if (allowed > 0) {
        this.store.flashAlpha = Math.max(this.store.flashAlpha, alpha);
        this.store.strobe = Math.max(this.store.strobe, allowed);
      }
    } else {
      this.requestStrobe(alpha * 2);
    }
  }

  onPress(lane: number): void {
    const S = this.store;
    const now = this.now();
    const hit = findBestNote(S.chart, S.windowStart, lane, now, S.diff);
    if (!hit) {
      S.laneFlash[lane] = Math.max(S.laneFlash[lane], 0.35);
      return;
    }

    const n = S.chart[hit.index];
    const outcome = judgeOffset(hit.absDelta, S.diff);
    if (!outcome) return;

    n.hit = true;
    S.judged++;
    S.counts[outcome.grade]++;
    S.combo++;
    if (S.combo > S.best) S.best = S.combo;
    this.setMult();
    S.score += outcome.pts * S.mult;
    this.addDial(outcome.meter);
    this.bus.emit('hud:judge', { text: t(GRADE_LABEL_KEY[outcome.grade]), color: outcome.color });

    S.laneFlash[lane] = 1;
    this.bus.emit('fx:burst', {
      lane,
      count: hit.absDelta <= WIN_PERFECT ? 12 : 7,
      color: LANE_COLORS[lane],
    });
    if (lane === 0) this.flash(0.14);
    if (S.overdrive && outcome.grade === 'perfect' && S.combo % 6 === 0) {
      this.bus.emit('fx:lightning');
    }

    if (n.isSustain && n.duration > 0) {
      n.holding = true;
      n.holdEnd = n.time + n.duration;
      S.activeSustain[lane] = n;
    }
    this.bus.emit('hud:dirty');
  }

  onRelease(lane: number): void {
    const S = this.store;
    const n = S.activeSustain[lane];
    if (!n) return;
    const now = this.now();
    n.holding = false;
    if (isHoldBroken(now, n.time, n.duration)) {
      n.broken = true;
      S.combo = 0;
      this.setMult();
      this.addDial(-1 * DIFF[S.diff].drain);
      this.bus.emit('hud:judge', { text: t('judge.holdBroken'), color: '#ff3d2e' });
    }
    S.activeSustain[lane] = null;
    this.bus.emit('hud:dirty');
  }

  update(dt: number, clock: number): void {
    const S = this.store;
    this.missSubCooldown = Math.max(0, this.missSubCooldown - dt);
    if (S.phase === 'play') {
      S.songTime = this.now();
      this.tickPlay();
    } else if (S.phase === 'menu') {
      S.bassLevel += (0.35 + Math.sin(clock * 3.2) * 0.3 - S.bassLevel) * 0.1;
      S.midLevel += (0.45 - S.midLevel) * 0.1;
      for (let b = 0; b < 5; b++) {
        S.bands[b] = 0.25 + 0.5 * Math.abs(Math.sin(clock * (1.6 + b * 0.7) + b));
      }
      const beat = Math.floor(clock * 2.6);
      if (beat !== this.lastBeat) {
        this.lastBeat = beat;
        if (this.lastBeat % 2 === 0) S.kick = 1;
        else S.snare = 1;
        if (this.lastBeat % 4 === 0) this.requestStrobe(0.7);
      }
    }

    S.strobe = Math.max(0, S.strobe - dt * 6);
    S.kick = Math.max(0, S.kick - dt * 5.5);
    S.snare = Math.max(0, S.snare - dt * 6.5);
    for (let i = 0; i < 5; i++) S.laneFlash[i] = Math.max(0, S.laneFlash[i] - dt * 3.4);
  }

  private tickPlay(): void {
    const S = this.store;
    const now = S.songTime;
    const chart = S.chart;
    const D = DIFF[S.diff];
    const missAfter = now - WIN_OK * D.window;

    for (let i = S.windowStart; i < chart.length; i++) {
      const n = chart[i];
      if (n.time > missAfter) break;
      if (n.hit || n.missed) continue;
      n.missed = true;
      S.judged++;
      S.counts.miss++;
      S.combo = 0;
      this.setMult();
      this.addDial(-6 * D.drain);
      this.bus.emit('hud:judge', { text: t('judge.miss'), color: '#ff3d2e' });
      if (this.missSubCooldown <= 0 && S.phase === 'play') {
        this.missSubCooldown = 6;
        this.bus.emit('hud:subtitle', { text: t('sub.miss') });
      }
      this.bus.emit('hud:dirty');
    }

    for (let l = 0; l < 5; l++) {
      const n = S.activeSustain[l];
      if (!n) continue;
      if (!S.held[l]) {
        this.onRelease(l);
        continue;
      }
      if (now >= n.holdEnd) {
        n.holding = false;
        S.activeSustain[l] = null;
        this.bus.emit('fx:burst', { lane: l, count: 10, color: LANE_COLORS[l] });
        this.bus.emit('hud:judge', { text: t('judge.held'), color: '#ffe600' });
        this.bus.emit('hud:dirty');
        continue;
      }
      const ticks = Math.floor((now - n.time) / 0.05);
      if (ticks > n.holdScored) {
        S.score += (ticks - n.holdScored) * 5 * S.mult;
        n.holdScored = ticks;
        if (ticks % 4 === 0) this.bus.emit('fx:burst', { lane: l, count: 2, color: LANE_COLORS[l] });
        this.bus.emit('hud:dirty');
      }
      S.laneFlash[l] = Math.max(S.laneFlash[l], 0.6);
    }

    if (S.env) {
      const idx = Math.max(0, Math.min(S.env[0].length - 1, Math.floor(now * 60)));
      const bass = S.env[0][idx];
      const mid = S.env[2][idx];
      const hi = S.env[4][idx];
      S.bassLevel += (bass - S.bassLevel) * 0.28;
      S.midLevel += ((mid + hi) * 0.5 - S.midLevel) * 0.22;
      if (bass > 0.82) this.requestStrobe(S.overdrive ? 1 : 0.75);
      for (let b = 0; b < 5; b++) S.bands[b] += (S.env[b][idx] - S.bands[b]) * 0.35;
      const top = (mid + hi) * 0.5;
      if (bass - S.bassPrev > 0.16) S.kick = 1;
      if (top - S.midPrev > 0.14) S.snare = 1;
      S.bassPrev = bass;
      S.midPrev = top;
    }

    if ((S.mult >= 4 || S.overdrive) && !S.pyroFired) {
      S.pyroFired = true;
      this.bus.emit('fx:pyro');
    } else if (S.mult < 4 && !S.overdrive) {
      S.pyroFired = false;
    }

    if (now > S.songLen + 0.6) this.finish();
  }

  private fail(): void {
    const S = this.store;
    S.phase = 'over';
    S.overdrive = false;
    S.ampBlown = true;
    this.audio.stop();
    this.audio.boo();
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:overdrive', { on: false });
    this.bus.emit('hud:ampBlown', { on: true });
    this.bus.emit('hud:judge', { text: t('callout.ampBlown'), color: '#ff3d2e' });
    this.bus.emit('hud:subtitle', { text: t('sub.ampBlown') });
    this.bus.emit('fx:ampBlown');
    this.bus.emit('hud:dirty');

    const acc = computeAccuracyRatio(S.counts, S.judged, 0);
    this.bus.emit('song:ended', {
      songKey: `${S.fileName || 'demo'}:${S.diff}`,
      score: S.score,
      accRatio: acc,
      cleared: false,
    });

    // Brief blown-amp beat (650 ms) before revealing result screen
    this.failTimer = setTimeout(() => {
      this.failTimer = null;
      this.bus.emit('hud:visible', { on: false });
      this.bus.emit('result:show', {
        title: t('result.failedTitle'),
        color: '#ff3d2e',
        shadow: '5px 5px 0 #000',
        subtitle: t('result.failedSub'),
        peakCrowdStage: S.peakCrowdStage,
      });
      this.bus.emit('screen:show', { screen: 'result' });
    }, 650);
  }

  private finish(): void {
    const S = this.store;
    S.phase = 'over';
    S.overdrive = false;
    this.audio.stop();
    this.audio.cheer();
    this.bus.emit('fx:confetti');
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:overdrive', { on: false });
    const acc = computeAccuracyRatio(S.counts, S.judged, 1);
    this.bus.emit('hud:subtitle', { text: acc > 0.92 ? t('sub.encore') : t('sub.complete') });
    this.bus.emit('song:ended', {
      songKey: `${S.fileName || 'demo'}:${S.diff}`,
      score: S.score,
      accRatio: acc,
      cleared: true,
    });
    this.bus.emit('result:show', {
      title: acc > 0.92 ? t('result.encoreTitle') : t('result.completeTitle'),
      color: acc > 0.92 ? '#ffe600' : '#f4efe6',
      shadow: '5px 5px 0 #000',
      subtitle: `${S.fileName} — ${S.diff.toUpperCase()}`,
      peakCrowdStage: S.peakCrowdStage,
    });
    this.bus.emit('screen:show', { screen: 'result' });
  }
}
