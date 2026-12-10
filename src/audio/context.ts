import { createNoiseBuffer } from './synth';

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

export type SfxId =
  | 'miss-twang'
  | 'overdrive-lightning'
  | 'amp-blown'
  | 'pyro-blast'
  | 'crowd-cheer'
  | 'crowd-boo'
  | 'ui-click'
  | 'ui-buy';

export type VoiceId =
  | 'start-1'
  | 'start-2'
  | 'shred-1'
  | 'shred-2'
  | 'rockin-1'
  | 'streak-1'
  | 'streak-2'
  | 'miss-1'
  | 'miss-2'
  | 'overdrive-1'
  | 'overdrive-2'
  | 'amp-blown-1'
  | 'encore-1'
  | 'complete-1'
  | 'surf-1'
  | 'gear-1';

export interface AudioVolumes {
  music: number;
  sfx: number;
  voice: number;
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  private musicBus: GainNode | null = null;
  private musicDuckBus: GainNode | null = null;
  private guitarStemBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;

  private activeSources: AudioBufferSourceNode[] = [];
  private activeVoice: AudioBufferSourceNode | null = null;
  private readonly cache = new Map<string, AudioBuffer>();
  private readonly loading = new Map<string, Promise<AudioBuffer | null>>();

  private volumes: AudioVolumes = { music: 0.78, sfx: 0.75, voice: 0.88 };
  private guitarMuted = false;

  init(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as WebkitWindow).webkitAudioContext;
      if (!AC) throw new Error('Web Audio API is not supported in this browser');
      const ctx = new AC();
      this.ctx = ctx;

      // Master limiter prevents clipping during Overdrive + pyro + announcer peaks
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -3;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.12;
      limiter.connect(ctx.destination);

      const musicDuck = ctx.createGain();
      musicDuck.gain.value = 1;
      musicDuck.connect(limiter);
      this.musicDuckBus = musicDuck;

      const musicBus = ctx.createGain();
      musicBus.gain.value = this.volumes.music;
      musicBus.connect(musicDuck);
      this.musicBus = musicBus;

      const guitarBus = ctx.createGain();
      guitarBus.gain.value = 1;
      guitarBus.connect(musicBus);
      this.guitarStemBus = guitarBus;

      const sfxBus = ctx.createGain();
      sfxBus.gain.value = this.volumes.sfx;
      sfxBus.connect(limiter);
      this.sfxBus = sfxBus;

      const voiceBus = ctx.createGain();
      voiceBus.gain.value = this.volumes.voice;
      voiceBus.connect(limiter);
      this.voiceBus = voiceBus;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setVolumes(patch: Partial<AudioVolumes>): void {
    if (patch.music !== undefined) this.volumes.music = Math.max(0, Math.min(1, patch.music));
    if (patch.sfx !== undefined) this.volumes.sfx = Math.max(0, Math.min(1, patch.sfx));
    if (patch.voice !== undefined) this.volumes.voice = Math.max(0, Math.min(1, patch.voice));
    if (this.ctx && this.musicBus && this.sfxBus && this.voiceBus) {
      const t = this.ctx.currentTime;
      this.musicBus.gain.setTargetAtTime(this.volumes.music, t, 0.02);
      this.sfxBus.gain.setTargetAtTime(this.volumes.sfx, t, 0.02);
      this.voiceBus.gain.setTargetAtTime(this.volumes.voice, t, 0.02);
    }
  }

  getVolumes(): AudioVolumes {
    return { ...this.volumes };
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

  async fetchAndDecode(url: string): Promise<AudioBuffer | null> {
    const cached = this.cache.get(url);
    if (cached) return cached;
    const inflight = this.loading.get(url);
    if (inflight) return inflight;

    const task = (async (): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const ctx = this.init();
        const buf = await ctx.decodeAudioData(arr);
        this.cache.set(url, buf);
        return buf;
      } catch {
        return null;
      } finally {
        this.loading.delete(url);
      }
    })();
    this.loading.set(url, task);
    return task;
  }

  /** Preload core SFX so hit/miss/UI audio triggers with zero latency. */
  preloadCoreSfx(): Promise<void> {
    const ids: SfxId[] = [
      'miss-twang',
      'overdrive-lightning',
      'amp-blown',
      'pyro-blast',
      'crowd-cheer',
      'crowd-boo',
      'ui-click',
      'ui-buy',
    ];
    return Promise.all(ids.map((id) => this.fetchAndDecode(`./assets/audio/sfx/${id}.ogg`))).then(() => {});
  }

  /** Single stereo mix playback (Demo Synth Riff or Custom Song). */
  play(buffer: AudioBuffer, when: number): AudioBufferSourceNode {
    const ctx = this.init();
    this.stop();
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.guitarStemBus ?? this.musicBus ?? ctx.destination);
    src.start(when);
    this.activeSources = [src];
    this.setGuitarMuted(false);
    return src;
  }

  /**
   * Dual-stem synchronized playback (ADR-0011): starts backing + guitar stems
   * on the exact same AudioContext timestamp so stem-mute on miss never drifts.
   */
  playStems(
    backing: AudioBuffer,
    guitar: AudioBuffer,
    when: number,
    encoderDelaySec = 0,
  ): void {
    const ctx = this.init();
    this.stop();
    const offset = Math.max(0, encoderDelaySec);

    const bSrc = ctx.createBufferSource();
    bSrc.buffer = backing;
    bSrc.connect(this.musicBus ?? ctx.destination);

    const gSrc = ctx.createBufferSource();
    gSrc.buffer = guitar;
    gSrc.connect(this.guitarStemBus ?? this.musicBus ?? ctx.destination);

    bSrc.start(when, offset);
    gSrc.start(when, offset);
    this.activeSources = [bSrc, gSrc];
    this.setGuitarMuted(false);
  }

  /** Smoothly ducks lead guitar stem on miss (0.08) and restores on next hit (1.0). */
  setGuitarMuted(muted: boolean): void {
    this.guitarMuted = muted;
    if (!this.ctx || !this.guitarStemBus) return;
    const t = this.ctx.currentTime;
    const target = muted ? 0.08 : 1.0;
    this.guitarStemBus.gain.cancelScheduledValues(t);
    this.guitarStemBus.gain.setTargetAtTime(target, t, muted ? 0.015 : 0.03);
  }

  isGuitarMuted(): boolean {
    return this.guitarMuted;
  }

  stop(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        /* already stopped */
      }
      try {
        src.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    this.activeSources = [];
  }

  suspend(): Promise<void> {
    return this.ctx ? this.ctx.suspend() : Promise.resolve();
  }

  resume(): Promise<void> {
    return this.ctx ? this.ctx.resume() : Promise.resolve();
  }

  playSfx(id: SfxId, gainScale = 1): void {
    if (this.volumes.sfx <= 0.001) return;
    const url = `./assets/audio/sfx/${id}.ogg`;
    const cached = this.cache.get(url);
    if (cached) {
      this.fireOneShot(cached, this.sfxBus, gainScale);
      return;
    }
    void this.fetchAndDecode(url).then((buf) => {
      if (buf) this.fireOneShot(buf, this.sfxBus, gainScale);
    });
  }

  /** Crisp short WebAudio click at an exact AudioContext timestamp for Latency Calibration. */
  playMetronomeClick(when: number, accent = false): void {
    const ctx = this.init();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1320 : 880, when);
    osc.frequency.exponentialRampToValueAtTime(accent ? 660 : 440, when + 0.045);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(accent ? 0.45 : 0.32, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);
    osc.connect(g).connect(this.sfxBus ?? ctx.destination);
    osc.start(when);
    osc.stop(when + 0.06);
  }

  /**
   * Plays a festival announcer clip and ducks music by ~4 dB (0.63x) while speaking
   * per audio-bible §6. Interrupts any overlapping announcer line cleanly.
   */
  playVoice(id: VoiceId): void {
    if (this.volumes.voice <= 0.001) return;
    const url = `./assets/audio/voice/${id}.ogg`;
    const run = (buf: AudioBuffer): void => {
      const ctx = this.init();
      if (this.activeVoice) {
        try {
          this.activeVoice.stop();
        } catch {
          /* done */
        }
        this.activeVoice = null;
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.voiceBus ?? ctx.destination);
      const t = ctx.currentTime;
      if (this.musicDuckBus) {
        this.musicDuckBus.gain.cancelScheduledValues(t);
        this.musicDuckBus.gain.setTargetAtTime(0.63, t, 0.04); // -4 dB duck
      }
      src.onended = () => {
        if (this.activeVoice === src) {
          this.activeVoice = null;
          if (this.ctx && this.musicDuckBus) {
            this.musicDuckBus.gain.setTargetAtTime(1.0, this.ctx.currentTime, 0.08);
          }
        }
      };
      this.activeVoice = src;
      src.start(t);
    };

    const cached = this.cache.get(url);
    if (cached) {
      run(cached);
    } else {
      void this.fetchAndDecode(url).then((buf) => {
        if (buf) run(buf);
      });
    }
  }

  private fireOneShot(buf: AudioBuffer, dest: AudioNode | null, gainScale: number): void {
    const ctx = this.init();
    const src = ctx.createBufferSource();
    src.buffer = buf;
    if (gainScale !== 1) {
      const g = ctx.createGain();
      g.gain.value = gainScale;
      src.connect(g).connect(dest ?? ctx.destination);
    } else {
      src.connect(dest ?? ctx.destination);
    }
    src.start(ctx.currentTime);
  }

  boo(): void {
    const url = './assets/audio/sfx/crowd-boo.ogg';
    if (this.cache.has(url)) {
      this.playSfx('crowd-boo');
      return;
    }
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
    n.connect(bp).connect(g).connect(this.sfxBus ?? ctx.destination);
    n.start(t);
    n.stop(t + 2.4);
  }

  cheer(): void {
    const url = './assets/audio/sfx/crowd-cheer.ogg';
    if (this.cache.has(url)) {
      this.playSfx('crowd-cheer');
      return;
    }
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
    n.connect(hp).connect(g).connect(this.sfxBus ?? ctx.destination);
    n.start(t);
    n.stop(t + 3.0);
  }
}
