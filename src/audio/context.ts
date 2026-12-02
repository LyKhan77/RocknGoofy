import { createNoiseBuffer } from './synth';

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

export class AudioEngine {
  ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;

  init(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
      if (!AC) throw new Error('Web Audio API is not supported in this browser');
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  currentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  decodeFile(file: File): Promise<AudioBuffer> {
    const ctx = this.init();
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onerror = () => rej(new Error('File read failed'));
      fr.onload = () => {
        if (!(fr.result instanceof ArrayBuffer)) {
          rej(new Error('File read did not return an ArrayBuffer'));
          return;
        }
        ctx.decodeAudioData(fr.result, res, () => rej(new Error('Could not decode that audio file')));
      };
      fr.readAsArrayBuffer(file);
    });
  }

  play(buffer: AudioBuffer, when: number): AudioBufferSourceNode {
    const ctx = this.init();
    this.stop();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    src.connect(g).connect(ctx.destination);
    src.start(when);
    this.source = src;
    return src;
  }

  stop(): void {
    if (this.source) {
      try {
        this.source.stop();
      } catch {
        /* already stopped */
      }
      try {
        this.source.disconnect();
      } catch {
        /* already disconnected */
      }
      this.source = null;
    }
  }

  suspend(): Promise<void> {
    return this.ctx ? this.ctx.suspend() : Promise.resolve();
  }

  resume(): Promise<void> {
    return this.ctx ? this.ctx.resume() : Promise.resolve();
  }

  boo(): void {
    const ctx = this.init();
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = createNoiseBuffer(ctx, 2.4);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.1;
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.exponentialRampToValueAtTime(180, t + 2.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.3);
    n.connect(bp).connect(g).connect(ctx.destination);
    n.start(t);
    n.stop(t + 2.4);

    [70, 82, 96].forEach((f, i) => {
      const o = ctx.createOscillator();
      const og = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 2.0);
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(0.10, t + 0.25 + i * 0.05);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(og).connect(ctx.destination);
      o.start(t);
      o.stop(t + 2.3);
    });
  }

  cheer(): void {
    const ctx = this.init();
    const t = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = createNoiseBuffer(ctx, 3.0);
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.value = 0.7;
    hp.frequency.value = 2200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.42, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.001, t + 2.9);
    n.connect(hp).connect(g).connect(ctx.destination);
    n.start(t);
    n.stop(t + 3.0);
  }
}
