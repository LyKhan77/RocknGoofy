import type { EventBus } from '../core/eventBus';

export interface CalibrationComputeResult {
  offsetMs: number;
  spreadMs: number;
  sampleCount: number;
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

const BEAT_PERIOD_SEC = 0.5; // 120 BPM metronome
const REQUIRED_TAPS = 8;

export class CalibrationScreenView {
  private readonly pulseEl = el('calPulse');
  private readonly statusEl = el('calStatus');
  private readonly resultEl = el('calResult');
  private readonly tapBtn = el('btnCalTap') as HTMLButtonElement;
  private readonly applyBtn = el('btnCalApply') as HTMLButtonElement;

  private active = false;
  private running = false;
  private beatZeroSec = 0;
  private nextBeatIdx = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private deltasMs: number[] = [];
  private computedOffsetMs: number | null = null;

  constructor(
    private readonly bus: EventBus,
    private readonly initAudioTime: () => number,
    private readonly getAudioTime: () => number,
    private readonly playClick: (when: number, accent: boolean) => void,
    private readonly computeOffset: (deltasMs: readonly number[]) => CalibrationComputeResult,
  ) {
    el('btnCalStart').onclick = () => this.startMetronome();
    this.tapBtn.onclick = () => this.recordTap();
    this.applyBtn.onclick = () => {
      if (this.computedOffsetMs === null) return;
      this.stopMetronome();
      this.bus.emit('action:applyCalibration', { offsetMs: this.computedOffsetMs });
      this.bus.emit('screen:show', { screen: 'menu' });
    };
    el('btnCalClose').onclick = () => {
      this.stopMetronome();
      this.bus.emit('screen:show', { screen: 'menu' });
    };

    window.addEventListener('keydown', (e) => {
      if (!this.active || !this.running || e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.recordTap();
      }
    });

    bus.on('screen:show', ({ screen }) => {
      this.active = screen === 'calibration';
      if (!this.active) this.stopMetronome();
      else this.resetView();
    });
  }

  private resetView(): void {
    this.stopMetronome();
    this.deltasMs = [];
    this.computedOffsetMs = null;
    this.tapBtn.disabled = true;
    this.applyBtn.disabled = true;
    this.statusEl.textContent = 'Press START METRONOME, then tap SPACE or click TAP ON BEAT 8 times in rhythm.';
    this.resultEl.textContent = 'Offset: —';
  }

  private startMetronome(): void {
    this.stopMetronome();
    const now = this.initAudioTime();
    this.deltasMs = [];
    this.computedOffsetMs = null;
    this.beatZeroSec = now + 0.55;
    this.nextBeatIdx = 0;
    this.running = true;
    this.tapBtn.disabled = false;
    this.applyBtn.disabled = true;
    this.statusEl.textContent = `Listening... Tap 0 / ${REQUIRED_TAPS} on each click!`;
    this.resultEl.textContent = 'Listening...';

    const scheduleAhead = (): void => {
      if (!this.running) return;
      const cur = this.getAudioTime();
      while (this.beatZeroSec + this.nextBeatIdx * BEAT_PERIOD_SEC < cur + 0.18) {
        const beatTime = this.beatZeroSec + this.nextBeatIdx * BEAT_PERIOD_SEC;
        const accent = this.nextBeatIdx % 4 === 0;
        this.playClick(beatTime, accent);
        const delayMs = Math.max(0, (beatTime - cur) * 1000);
        setTimeout(() => {
          if (!this.running) return;
          this.pulseEl.classList.remove('beat');
          void this.pulseEl.offsetWidth;
          this.pulseEl.classList.add('beat');
        }, delayMs);
        this.nextBeatIdx++;
      }
    };

    scheduleAhead();
    this.timer = setInterval(scheduleAhead, 40);
  }

  private recordTap(): void {
    if (!this.running) return;
    const now = this.getAudioTime();
    const elapsed = now - this.beatZeroSec;
    if (elapsed < -0.25) return;
    const nearestBeat = Math.round(elapsed / BEAT_PERIOD_SEC);
    const deltaMs = (elapsed - nearestBeat * BEAT_PERIOD_SEC) * 1000;
    if (Math.abs(deltaMs) > 250) return;

    this.deltasMs.push(deltaMs);
    const count = this.deltasMs.length;
    const res = this.computeOffset(this.deltasMs);
    const sign = deltaMs >= 0 ? '+' : '';
    this.statusEl.textContent = `Tap ${count} / ${REQUIRED_TAPS} (last tap: ${sign}${Math.round(deltaMs)} ms)`;
    this.resultEl.textContent = `Recommended Sync Offset: ${res.offsetMs >= 0 ? '+' : ''}${res.offsetMs} ms (±${res.spreadMs} ms spread)`;

    if (count >= REQUIRED_TAPS) {
      this.computedOffsetMs = res.offsetMs;
      this.applyBtn.disabled = false;
      this.stopMetronome();
      this.statusEl.textContent = `Done! ${count} taps measured. Click APPLY OFFSET to save.`;
    }
  }

  private stopMetronome(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
