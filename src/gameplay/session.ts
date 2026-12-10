import { buildChart, buildEnvelope, scanAudio } from '../audio/analyzer';
import type { AudioEngine } from '../audio/context';
import { BUILTIN_SONGS, fetchSongChart, hydrateChartNotes, resolveRelativeAssetUrl } from '../audio/songCatalog';
import { renderDemoRiff } from '../audio/synth';
import { buildTutorialLesson, type TutorialCue } from './tutorial';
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
import { DIAL_MAX, FlashRateLimiter } from './dial';
import { computeAccuracyRatio, findBestNote, isHoldBroken, judgeOffset } from './judgement';
import { FLOW_ELEMENTS } from '../core/flowElements';
import { chartId } from './runLog';
import {
  advance,
  applyScoreEvent,
  breakdownOf,
  flowSnapshot,
  initScoreState,
  RULESET_VERSION,
  type ScoreBreakdown,
  type ScoreContext,
  type ScoreEvent,
  type ScoreSignal,
  type ScoreState,
} from './scoring';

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
  private surfAnnounced = false;
  private voiceToggle = 0;
  private tutorialCues: TutorialCue[] = [];
  private nextCueIdx = 0;
  private scoreCtx: ScoreContext = { diff: 'medium', bpm: null, flowEnabled: false };
  private score: ScoreState = initScoreState(this.scoreCtx);
  private runEvents: ScoreEvent[] = [];
  private noteIndex = new Map<ChartNote, number>();
  private rageOn = false;
  private lastFlowKey = '';

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly audio: AudioEngine,
  ) {
    this.bus.on('action:startBuiltinSong', ({ songId }) => void this.startBuiltinSong(songId));
    this.bus.on('action:startTutorial', () => void this.startTutorial());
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
    this.bus.on('input:special', () => {
      if (this.store.phase === 'play') this.apply({ k: 'special', t: this.now() });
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
    this.bus.emit('flow:state', flowSnapshot(initScoreState(this.scoreCtx), 0, this.scoreCtx));
    this.bus.emit('screen:show', { screen: 'menu' });
  }

  async startBuiltinSong(songId: string): Promise<void> {
    this.tutorialCues = [];
    this.nextCueIdx = 0;
    const meta = BUILTIN_SONGS.find((s) => s.id === songId) ?? BUILTIN_SONGS[0];
    this.store.phase = 'loading';
    this.store.fileName = meta.title;
    this.store.songId = meta.id;
    this.store.bpm = meta.bpm;
    this.store.chartSource = 'hand-authored';
    this.store.songSubtitle = `${meta.title} · HAND-CHARTED · ${meta.bpm} BPM`;
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: `Loading ${meta.title} chart & stems`, pct: 8 });
    this.audio.init();
    this.audio.preloadCoreSfx();

    try {
      const chartFile = await fetchSongChart(meta.chartUrl);
      this.bus.emit('loading:progress', { text: 'Decoding backing & lead guitar stems', pct: 34 });
      const [backing, guitar] = await Promise.all([
        this.audio.fetchAndDecode(resolveRelativeAssetUrl(chartFile.tracks.backing)),
        this.audio.fetchAndDecode(resolveRelativeAssetUrl(chartFile.tracks.guitar)),
      ]);
      if (!backing || !guitar) {
        throw new Error('Could not decode song stems');
      }

      this.store.buffer = backing;
      this.store.backingBuffer = backing;
      this.store.guitarBuffer = guitar;
      this.store.encoderDelaySec = (chartFile.encoderDelayMs || 0) / 1000;
      this.store.songLen = Math.min(backing.duration, guitar.duration) - this.store.encoderDelaySec;

      this.bus.emit('loading:progress', { text: 'Analyzing stage lighting envelope', pct: 68 });
      const scan = await scanAudio(backing, (p) => {
        this.bus.emit('loading:progress', { text: 'Syncing stage lights & LED wall', pct: 68 + p * 26 });
      });
      this.store.env = buildEnvelope(scan);

      const notes = hydrateChartNotes(chartFile.difficulties[this.store.diff]);
      this.store.chart = notes.length >= 8 ? notes : this.fallbackChart(this.store.songLen);

      this.bus.emit('loading:progress', {
        text: `${this.store.chart.length} hand-authored notes ready — crank to 11!`,
        pct: 100,
      });
      await new Promise((r) => setTimeout(r, 220));
      this.play();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Song load failed';
      this.bus.emit('loading:progress', { text: `${msg} — falling back to Demo Riff`, pct: 10 });
      await new Promise((r) => setTimeout(r, 600));
      await this.startDemo();
    }
  }

  async loadFile(file: File): Promise<void> {
    this.tutorialCues = [];
    this.nextCueIdx = 0;
    this.store.fileName = file.name;
    this.store.songId = `file:${file.name}`;
    this.store.bpm = null;
    this.store.chartSource = 'auto-generated';
    this.store.songSubtitle = 'AUTO-GENERATED CHART · LOCAL ONLY';
    this.store.backingBuffer = null;
    this.store.guitarBuffer = null;
    this.store.encoderDelaySec = 0;
    this.store.phase = 'loading';
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: 'Decoding local file: ' + file.name, pct: 4 });
    this.audio.preloadCoreSfx();
    try {
      const buf = await this.audio.decodeFile(file);
      await this.prepare(buf);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Decode failed';
      this.bus.emit('loading:progress', { text: msg, pct: 0 });
      setTimeout(() => this.toMenu(), 2200);
    }
  }

  async startTutorial(): Promise<void> {
    this.store.phase = 'loading';
    this.store.fileName = 'Quick Tutorial';
    this.store.songId = 'tutorial';
    this.store.bpm = null;
    this.store.chartSource = 'hand-authored';
    this.store.songSubtitle = 'INTERACTIVE TUTORIAL · 5 LANES · HOLDS · AMP-TO-11';
    this.store.backingBuffer = null;
    this.store.guitarBuffer = null;
    this.store.encoderDelaySec = 0;
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: 'Warming up tutorial stage', pct: 20 });
    await new Promise((r) => setTimeout(r, 25));
    const ctx = this.audio.init();
    this.audio.preloadCoreSfx();
    const buf = await renderDemoRiff(ctx);
    const lesson = buildTutorialLesson();
    this.store.buffer = buf;
    this.store.songLen = Math.min(buf.duration, lesson.durationSec);
    const scan = await scanAudio(buf, (p) => {
      this.bus.emit('loading:progress', { text: 'Setting up tutorial lights', pct: 20 + p * 75 });
    });
    this.store.env = buildEnvelope(scan);
    this.store.chart = lesson.notes;
    this.tutorialCues = lesson.cues;
    this.nextCueIdx = 0;
    this.bus.emit('loading:progress', { text: 'Tutorial ready — follow the cues!', pct: 100 });
    await new Promise((r) => setTimeout(r, 180));
    this.play();
  }

  async startDemo(): Promise<void> {
    this.tutorialCues = [];
    this.nextCueIdx = 0;
    this.store.phase = 'loading';
    this.store.songId = 'demo';
    this.store.bpm = null;
    this.store.chartSource = 'auto-generated';
    this.store.songSubtitle = 'DEMO SYNTH RIFF · AUTO-CHARTED';
    this.store.backingBuffer = null;
    this.store.guitarBuffer = null;
    this.store.encoderDelaySec = 0;
    this.bus.emit('screen:show', { screen: 'loading' });
    this.bus.emit('loading:progress', { text: 'Synthesizing thrash riff', pct: 6 });
    await new Promise((r) => setTimeout(r, 30));
    const ctx = this.audio.init();
    this.audio.preloadCoreSfx();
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
    this.surfAnnounced = false;
    this.nextCueIdx = 0;
    this.scoreCtx = { diff: S.diff, bpm: S.bpm, flowEnabled: S.songId !== 'tutorial' };
    this.score = initScoreState(this.scoreCtx);
    this.runEvents = [];
    this.noteIndex = new Map(S.chart.map((n, i) => [n, i]));
    this.rageOn = false;
    S.ampBlown = false;
    S.lastRun = null;
    S.scoreBreakdown = null;
    S.peakCrowdStage = 1;
    this.syncStore();
    S.peakCrowdStage = S.crowdStage;
    this.emitFlow(true);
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
    if (S.backingBuffer && S.guitarBuffer) {
      this.audio.playStems(S.backingBuffer, S.guitarBuffer, ctx.currentTime + lead, S.encoderDelaySec);
    } else {
      this.audio.play(S.buffer, ctx.currentTime + lead);
    }
    this.audio.playVoice(this.voiceToggle++ % 2 === 0 ? 'start-1' : 'start-2');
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

  /** Feed one scoring event to the reducer, log it, mirror the numbers into the store and present the signals. */
  private apply(e: ScoreEvent): void {
    const r = applyScoreEvent(this.score, e, this.scoreCtx);
    this.score = r.state;
    this.runEvents.push(e);
    this.syncStore();
    this.present(r.signals);
    this.emitFlow();
  }

  /** Publish the Flow snapshot when anything the HUD shows has changed (or always when forced). */
  private emitFlow(force = false): void {
    const f = flowSnapshot(this.score, this.store.songTime, this.scoreCtx);
    const key = `${f.phase}|${f.cells}|${f.step}|${f.bank}|${f.errors}|${Math.ceil(f.progress * 8)}`;
    if (!force && key === this.lastFlowKey) return;
    this.lastFlowKey = key;
    this.bus.emit('flow:state', f);
  }

  private syncStore(): void {
    const S = this.store;
    const s = this.score;
    S.score = s.score;
    S.combo = s.combo;
    S.best = s.maxCombo;
    S.mult = s.mult;
    S.counts.perfect = s.counts.perfect;
    S.counts.great = s.counts.great;
    S.counts.ok = s.counts.ok;
    S.counts.miss = s.counts.miss;
    S.judged = s.judged;
    S.dial = s.dial;
    S.meter = (s.dial / DIAL_MAX) * 100;
    S.overdrive = s.overdrive;
    S.crowdStage = s.crowdStage;
    if (s.crowdStage > S.peakCrowdStage) S.peakCrowdStage = s.crowdStage;
    const rage = s.mult >= 4;
    if (rage !== this.rageOn) {
      this.rageOn = rage;
      this.bus.emit('hud:rage', { on: rage });
    }
  }

  private present(signals: ScoreSignal[]): void {
    const S = this.store;
    for (const x of signals) {
      if (x.k === 'overdriveOn') this.onOverdrive(true);
      else if (x.k === 'overdriveOff') this.onOverdrive(false);
      else if (x.k === 'blown' && S.phase === 'play') this.fail();
      else if (x.k === 'flowReady') this.bus.emit('hud:judge', { text: 'FLOW READY', color: FLOW_ELEMENTS[this.score.flow.step].acc });
      else if (x.k === 'flowStart') {
        this.bus.emit('flow:start', { step: x.step });
        this.audio.playSfx(FLOW_ELEMENTS[x.step].sfx);
        this.audio.playVoice(this.voiceToggle++ % 2 === 0 ? 'overdrive-1' : 'overdrive-2');
        this.bus.emit('hud:judge', { text: `${FLOW_ELEMENTS[x.step].name}!`, color: FLOW_ELEMENTS[x.step].acc });
      } else if (x.k === 'flowCash') {
        this.bus.emit('flow:cash', { amount: x.amount, next: x.next });
        this.bus.emit('fx:pyro');
        this.audio.playSfx('pyro-blast', 0.8);
        this.bus.emit('hud:judge', { text: `CASH-OUT +${x.amount.toLocaleString('en-US')}`, color: '#ffe600' });
      } else if (x.k === 'flowBreak') {
        this.bus.emit('flow:break', { lost: x.lost });
        this.audio.playSfx('amp-blown', 0.8);
        this.flash(0.3);
        this.bus.emit('hud:judge', { text: 'AMP SHORTED', color: '#ff3b3b' });
      }
    }
    if (S.crowdStage === 4 && !this.surfAnnounced) {
      this.surfAnnounced = true;
      this.audio.playVoice('surf-1');
    }
  }

  private onOverdrive(on: boolean): void {
    if (on) {
      this.bus.emit('hud:overdrive', { on: true });
      this.bus.emit('hud:judge', { text: t('callout.overdrive'), color: '#ffe600' });
      this.bus.emit('hud:subtitle', { text: t('sub.overdrive') });
      this.bus.emit('fx:lightning');
      this.bus.emit('fx:pyro');
      this.audio.playSfx('overdrive-lightning');
      this.audio.playSfx('pyro-blast', 0.7);
      this.audio.playVoice(this.voiceToggle++ % 2 === 0 ? 'overdrive-1' : 'overdrive-2');
    } else {
      this.bus.emit('hud:overdrive', { on: false });
    }
  }

  private runSummary(): { chartId: string; rulesetVersion: string; breakdown: ScoreBreakdown; rankable: boolean } {
    const run = this.store.lastRun;
    return {
      chartId: run?.chartId ?? '',
      rulesetVersion: RULESET_VERSION,
      breakdown: breakdownOf(this.score),
      rankable: run?.rankable ?? false,
    };
  }

  /** Snapshot the run for later verification / upload and for the result breakdown. */
  private recordRun(): void {
    const S = this.store;
    const final = breakdownOf(this.score);
    S.scoreBreakdown = final;
    S.lastRun = {
      schema: 1,
      rulesetVersion: RULESET_VERSION,
      chartId: chartId(S.songId, S.diff, S.chart),
      songId: S.songId,
      diff: S.diff,
      bpm: S.bpm,
      flowEnabled: this.scoreCtx.flowEnabled,
      rankable: S.chartSource === 'hand-authored' && S.songId !== 'tutorial',
      events: this.runEvents,
      final,
    };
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
    this.audio.setGuitarMuted(false);
    this.apply({ k: 'hit', t: now, note: hit.index, lane, offsetMs: Math.round((now - n.time) * 1000), grade: outcome.grade });
    this.bus.emit('hud:judge', { text: t(GRADE_LABEL_KEY[outcome.grade]), color: outcome.color });

    if (S.combo === 15) this.audio.playVoice('streak-1');
    else if (S.combo === 30) this.audio.playVoice('streak-2');
    else if (outcome.grade === 'perfect' && S.combo > 0 && S.combo % 24 === 0) {
      this.audio.playVoice(this.voiceToggle++ % 2 === 0 ? 'shred-1' : 'shred-2');
    }

    S.laneFlash[lane] = 1;
    this.bus.emit('fx:burst', {
      lane,
      count: hit.absDelta <= WIN_PERFECT ? 12 : 7,
      color: LANE_COLORS[lane],
    });
    if (lane === 0) this.flash(0.14);
    if (S.overdrive && outcome.grade === 'perfect' && S.combo % 6 === 0) {
      this.bus.emit('fx:lightning');
      this.audio.playSfx('overdrive-lightning', 0.45);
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
      this.audio.setGuitarMuted(true);
      this.audio.playSfx('miss-twang', 0.8);
      this.apply({ k: 'holdBreak', t: now, note: this.noteIndex.get(n) ?? -1 });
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
    const adv = advance(this.score, now, this.scoreCtx);
    if (adv.state !== this.score) {
      this.score = adv.state;
      this.syncStore();
    }
    this.present(adv.signals);
    this.emitFlow();
    const chart = S.chart;
    const D = DIFF[S.diff];
    const missAfter = now - WIN_OK * D.window;

    while (this.nextCueIdx < this.tutorialCues.length && now >= this.tutorialCues[this.nextCueIdx].timeSec) {
      this.bus.emit('hud:subtitle', { text: this.tutorialCues[this.nextCueIdx].text });
      this.nextCueIdx++;
    }

    for (let i = S.windowStart; i < chart.length; i++) {
      const n = chart[i];
      if (n.time > missAfter) break;
      if (n.hit || n.missed) continue;
      n.missed = true;
      this.audio.setGuitarMuted(true);
      this.audio.playSfx('miss-twang', 0.85);
      this.apply({ k: 'miss', t: now, note: i });
      this.bus.emit('hud:judge', { text: t('judge.miss'), color: '#ff3d2e' });
      if (this.missSubCooldown <= 0 && S.phase === 'play') {
        this.missSubCooldown = 8;
        this.bus.emit('hud:subtitle', { text: t('sub.miss') });
        this.audio.playVoice(this.voiceToggle++ % 2 === 0 ? 'miss-1' : 'miss-2');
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
        n.holdScored = ticks;
        this.apply({ k: 'holdTicks', t: now, note: this.noteIndex.get(n) ?? -1, ticks });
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
      this.audio.playSfx('pyro-blast', 0.65);
    } else if (S.mult < 4 && !S.overdrive) {
      S.pyroFired = false;
    }

    if (now > S.songLen + 0.6) this.finish();
  }

  private fail(): void {
    const S = this.store;
    this.recordRun();
    S.phase = 'over';
    S.overdrive = false;
    S.ampBlown = true;
    this.audio.stop();
    this.audio.playSfx('amp-blown');
    this.audio.boo();
    this.audio.playVoice('amp-blown-1');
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
      ...this.runSummary(),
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
    this.apply({ k: 'end', t: S.songTime });
    this.recordRun();
    S.phase = 'over';
    S.overdrive = false;
    this.audio.stop();
    this.audio.cheer();
    this.bus.emit('fx:confetti');
    this.bus.emit('hud:visible', { on: false });
    this.bus.emit('hud:rage', { on: false });
    this.bus.emit('hud:overdrive', { on: false });
    const acc = computeAccuracyRatio(S.counts, S.judged, 1);
    const sourceBadge = S.chartSource === 'auto-generated' ? ' · AUTO-GENERATED CHART' : ' · HAND-CHARTED';
    this.bus.emit('hud:subtitle', { text: acc > 0.92 ? t('sub.encore') : t('sub.complete') });
    this.audio.playVoice(acc > 0.92 ? 'encore-1' : 'complete-1');
    this.bus.emit('song:ended', {
      songKey: `${S.fileName || 'demo'}:${S.diff}`,
      score: S.score,
      accRatio: acc,
      cleared: true,
      ...this.runSummary(),
    });
    this.bus.emit('result:show', {
      title: acc > 0.92 ? t('result.encoreTitle') : t('result.completeTitle'),
      color: acc > 0.92 ? '#ffe600' : '#f4efe6',
      shadow: '5px 5px 0 #000',
      subtitle: `${S.fileName} — ${S.diff.toUpperCase()}${sourceBadge}`,
      peakCrowdStage: S.peakCrowdStage,
    });
    this.bus.emit('screen:show', { screen: 'result' });
  }
}
