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
import type { GameState } from '../core/store';
import {
  clampMeter,
  computeAccuracyRatio,
  findBestNote,
  isHoldBroken,
  judgeOffset,
  multiplierForCombo,
} from './judgement';

export class GameSession {
  private lastBeat = -1;
  private clearInputs: () => void = () => {};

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
    this.audio.stop();
    this.store.phase = 'menu';
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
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
    S.score = 0;
    S.combo = 0;
    S.best = 0;
    S.mult = 1;
    S.meter = 50;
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
    this.store.mult = multiplierForCombo(this.store.combo);
    this.bus.emit('hud:rage', { on: this.store.mult >= 4 });
  }

  private addMeter(delta: number): void {
    this.store.meter = clampMeter(this.store.meter, delta);
    if (this.store.meter <= 0 && this.store.phase === 'play') this.fail();
  }

  private flash(alpha: number): void {
    this.store.flashAlpha = Math.max(this.store.flashAlpha, alpha);
    this.store.strobe = Math.max(this.store.strobe, alpha * 5);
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
    this.addMeter(outcome.meter);
    this.bus.emit('hud:judge', { text: outcome.label, color: outcome.color });

    S.laneFlash[lane] = 1;
    this.bus.emit('fx:burst', {
      lane,
      count: hit.absDelta <= WIN_PERFECT ? 12 : 7,
      color: LANE_COLORS[lane],
    });
    if (lane === 0) this.flash(0.14);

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
      this.addMeter(-1 * DIFF[S.diff].drain);
      this.bus.emit('hud:judge', { text: 'HOLD BROKEN', color: '#ba1200' });
    }
    S.activeSustain[lane] = null;
    this.bus.emit('hud:dirty');
  }

  update(dt: number, clock: number): void {
    const S = this.store;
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
        if (this.lastBeat % 4 === 0) S.strobe = 1;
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
      this.addMeter(-6 * D.drain);
      this.bus.emit('hud:judge', { text: 'MISS', color: '#ba1200' });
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
        this.bus.emit('hud:judge', { text: 'HELD!', color: '#f2f4f3' });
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
      if (bass > 0.82) S.strobe = 1;
      for (let b = 0; b < 5; b++) S.bands[b] += (S.env[b][idx] - S.bands[b]) * 0.35;
      const top = (mid + hi) * 0.5;
      if (bass - S.bassPrev > 0.16) S.kick = 1;
      if (top - S.midPrev > 0.14) S.snare = 1;
      S.bassPrev = bass;
      S.midPrev = top;
    }

    if (S.mult >= 4 && !S.pyroFired) {
      S.pyroFired = true;
      this.bus.emit('fx:pyro');
    } else if (S.mult < 4) {
      S.pyroFired = false;
    }

    if (now > S.songLen + 0.6) this.finish();
  }

  private fail(): void {
    const S = this.store;
    S.phase = 'over';
    this.audio.stop();
    this.audio.boo();
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
    const acc = computeAccuracyRatio(S.counts, S.judged, 0);
    this.bus.emit('song:ended', {
      songKey: `${S.fileName || 'demo'}:${S.diff}`,
      score: S.score,
      accRatio: acc,
      cleared: false,
    });
    this.bus.emit('result:show', {
      title: 'Song Failed',
      color: '#ba1200',
      shadow: '0 0 34px #ba1200,0 8px 0 #06090f',
      subtitle: 'The Crowd Boos',
    });
    this.bus.emit('screen:show', { screen: 'result' });
  }

  private finish(): void {
    const S = this.store;
    S.phase = 'over';
    this.audio.stop();
    this.audio.cheer();
    this.bus.emit('fx:confetti');
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
    const acc = computeAccuracyRatio(S.counts, S.judged, 1);
    this.bus.emit('song:ended', {
      songKey: `${S.fileName || 'demo'}:${S.diff}`,
      score: S.score,
      accRatio: acc,
      cleared: true,
    });
    this.bus.emit('result:show', {
      title: acc > 0.92 ? 'Encore Earned' : 'Song Complete',
      color: '#f2f4f3',
      shadow: '4px 0 0 #ba1200,0 0 26px rgba(242,244,243,.4),0 8px 0 #06090f',
      subtitle: `${S.fileName} — ${S.diff.toUpperCase()}`,
    });
    this.bus.emit('screen:show', { screen: 'result' });
  }
}
