export function createNoiseBuffer(ctx: AudioContext, sec: number): AudioBuffer {
  const len = Math.max(1, Math.floor(ctx.sampleRate * sec));
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

/**
 * Pure PCM synthesizer for the built-in 30s thrash demo riff.
 * Separated from Web Audio so it can be verified deterministically in Node/Vitest.
 */
export function synthesizeDemoPcm(
  sampleRate: number,
  durationSec = 30,
  rand: () => number = Math.random,
): { left: Float32Array; right: Float32Array; length: number } {
  const SR = sampleRate;
  const SEC = durationSec;
  const N = Math.floor(SR * SEC);
  const m = new Float32Array(N);

  const kick = (t: number, amp: number): void => {
    const s0 = Math.floor(t * SR);
    const n = Math.min(N - s0, Math.floor(0.24 * SR));
    if (s0 < 0 || n <= 0) return;
    const glide = 0.11 * SR;
    const click = 0.005 * SR;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const f = 152 * Math.pow(42 / 152, Math.min(1, i / glide));
      ph += f / SR;
      if (ph > 1) ph -= 1;
      let v = Math.sin(ph * 6.283185307) * Math.exp(-i / (0.055 * SR));
      if (i < click) v += (rand() * 2 - 1) * 0.55 * (1 - i / click);
      m[s0 + i] += v * amp;
    }
  };

  const snare = (t: number, amp: number): void => {
    const s0 = Math.floor(t * SR);
    const n = Math.min(N - s0, Math.floor(0.20 * SR));
    if (s0 < 0 || n <= 0) return;
    let lp1 = 0;
    let lp2 = 0;
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const x = rand() * 2 - 1;
      lp1 += (x - lp1) * 0.28;
      lp2 += (x - lp2) * 0.055;
      const body = (lp1 - lp2) * 2.4;
      const f = 205 * Math.pow(150 / 205, Math.min(1, i / (0.08 * SR)));
      ph += f / SR;
      if (ph > 1) ph -= 1;
      const e = Math.exp(-i / (0.042 * SR));
      m[s0 + i] += (body + Math.sin(ph * 6.283185307) * 0.42) * e * amp;
    }
  };

  const metal = (t: number, dur: number, amp: number): void => {
    const s0 = Math.floor(t * SR);
    const n = Math.min(N - s0, Math.floor((dur + 0.02) * SR));
    if (s0 < 0 || n <= 0) return;
    let x1 = 0;
    let x2 = 0;
    const tau = dur * 0.34 * SR;
    for (let i = 0; i < n; i++) {
      const x = rand() * 2 - 1;
      const y = x - 2 * x1 + x2;
      x2 = x1;
      x1 = x;
      m[s0 + i] += y * 0.25 * Math.exp(-i / tau) * amp;
    }
  };

  const chord = (t: number, f: number, dur: number, amp: number): void => {
    const s0 = Math.floor(t * SR);
    const n = Math.min(N - s0, Math.floor((dur + 0.04) * SR));
    if (s0 < 0 || n <= 0) return;
    const f0 = [f, f * 1.4983, f * 2];
    const a0 = [1, 0.78, 0.44];
    const p = [0.0, 0.31, 0.67];
    const q = [0.5, 0.11, 0.83];
    const atk = 0.004 * SR;
    const sus = dur * 0.7 * SR;
    const rel = Math.max(1, dur * 0.3 * SR);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      let x = 0;
      for (let k = 0; k < 3; k++) {
        p[k] += (f0[k] * 0.994) / SR;
        if (p[k] > 1) p[k] -= 1;
        q[k] += (f0[k] * 1.007) / SR;
        if (q[k] > 1) q[k] -= 1;
        x += a0[k] * ((p[k] * 2 - 1) + (q[k] * 2 - 1)) * 0.5;
      }
      x = Math.tanh(x * 3.4);
      lp += (x - lp) * 0.45;
      const e = i < atk ? i / atk : i < sus ? 1 : Math.max(0, 1 - (i - sus) / rel);
      m[s0 + i] += lp * e * amp;
    }
  };

  const lead = (t: number, f: number, dur: number, amp: number): void => {
    const s0 = Math.floor(t * SR);
    const n = Math.min(N - s0, Math.floor((dur + 0.03) * SR));
    if (s0 < 0 || n <= 0) return;
    const atk = 0.006 * SR;
    const sus = dur * 0.72 * SR;
    const rel = Math.max(1, dur * 0.28 * SR);
    let ph = 0;
    let lp = 0;
    for (let i = 0; i < n; i++) {
      ph += f / SR;
      if (ph > 1) ph -= 1;
      const x = Math.tanh((ph * 2 - 1) * 5.5);
      lp += (x - lp) * 0.72;
      const e = i < atk ? i / atk : i < sus ? 1 : Math.max(0, 1 - (i - sus) / rel);
      m[s0 + i] += lp * e * amp;
    }
  };

  const hat = (t: number, open: boolean): void => metal(t, open ? 0.17 : 0.045, open ? 0.55 : 0.40);
  const crash = (t: number): void => metal(t, 1.1, 0.85);

  const BPM = 180;
  const beat = 60 / BPM;
  const six = beat / 4;
  const E = 82.41;
  const F = 87.31;
  const G_ = 98.0;
  const A = 110.0;
  const D = 73.42;
  const C = 65.41;

  const riffs = [
    [E, 0, E, E, 0, E, E, 0, G_, 0, G_, F, 0, E, 0, 0],
    [E, 0, E, E, 0, E, E, 0, A, 0, A, G_, 0, F, 0, 0],
    [E, E, 0, E, E, 0, D, 0, C, 0, C, D, 0, E, 0, 0],
    [E, 0, E, E, 0, E, G_, G_, A, 0, A, C, 0, E, E, 0],
  ];
  const leadScale = [329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25];

  const totalBars = Math.floor(SEC / (beat * 4));
  for (let bar = 0; bar < totalBars; bar++) {
    const t0 = bar * beat * 4;
    if (t0 > SEC - 0.4) break;
    const riff = riffs[bar % riffs.length];
    const phraseEnd = bar % 4 === 3;

    if (bar % 4 === 0) crash(t0);

    for (let s = 0; s < 16; s++) {
      const t = t0 + s * six;
      if (t > SEC - 0.3) break;

      if (s === 0 || s === 3 || s === 6 || s === 8 || s === 11 || s === 14) kick(t, 1.0);
      if (s === 4 || s === 12) snare(t, 0.85);
      if (bar % 8 === 7 && (s === 10 || s === 14)) snare(t, 0.7);
      hat(t, s % 8 === 6);

      const f = riff[s];
      if (f) {
        const ring = phraseEnd && s >= 13 ? six * 9 : six * 0.9;
        chord(t, f, ring, 0.42);
      }
    }
    if (bar % 2 === 1) {
      for (let s = 0; s < 8; s++) {
        const t = t0 + beat * 2 + s * (six * 0.98);
        if (t > SEC - 0.4) break;
        lead(
          t,
          leadScale[(bar * 3 + s * 2) % leadScale.length],
          s === 7 ? 0.60 : six * 0.85,
          0.26,
        );
      }
    }
  }

  let peak = 1e-6;
  for (let i = 0; i < N; i++) {
    const a = Math.abs(m[i]);
    if (a > peak) peak = a;
  }
  const g = 0.92 / peak;
  const left = new Float32Array(N);
  const right = new Float32Array(N);
  const d = Math.floor(SR * 0.012);
  for (let i = 0; i < N; i++) {
    const v = Math.tanh(m[i] * g * 1.15) * 0.94;
    left[i] = v;
    right[i] = v * 0.82 + (i >= d ? Math.tanh(m[i - d] * g) * 0.18 : 0);
  }
  return { left, right, length: N };
}

export function renderDemoRiff(ctx: AudioContext): Promise<AudioBuffer> {
  const { left, right, length } = synthesizeDemoPcm(ctx.sampleRate, 30);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  buf.getChannelData(0).set(left);
  buf.getChannelData(1).set(right);
  return Promise.resolve(buf);
}
