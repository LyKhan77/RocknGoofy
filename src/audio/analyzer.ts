import {
  DIFF,
  type AudioScanResult,
  type ChartNote,
  type DifficultyName,
} from '../core/config';

export const ANALYZER_WIN = 2048;
export const ANALYZER_HOP = 512;
export const ANALYZER_BANDS: readonly (readonly [number, number])[] = [
  [40, 120],
  [120, 400],
  [400, 1600],
  [1600, 4500],
  [4500, 14000],
];

export interface ScanAudioInput {
  sampleRate: number;
  numberOfChannels: number;
  length: number;
  getChannelData(channel: number): Float32Array;
}

export function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      let t = re[i];
      re[i] = re[j];
      re[j] = t;
      t = im[i];
      im[i] = im[j];
      im[j] = t;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < half; k++) {
        const ar = re[i + k];
        const ai = im[i + k];
        const br = re[i + k + half];
        const bi = im[i + k + half];
        const vr = br * cr - bi * ci;
        const vi = br * ci + bi * cr;
        re[i + k] = ar + vr;
        im[i + k] = ai + vi;
        re[i + k + half] = ar - vr;
        im[i + k + half] = ai - vi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/**
 * Analyze buffer in time-sliced chunks so the UI stays responsive.
 */
export function scanAudio(
  buffer: ScanAudioInput,
  onProgress?: (ratio: number) => void,
): Promise<AudioScanResult> {
  const WIN = ANALYZER_WIN;
  const HOP = ANALYZER_HOP;
  const SR = buffer.sampleRate;
  const ch = buffer.numberOfChannels;
  const n = buffer.length;

  const mono = new Float32Array(n);
  for (let c = 0; c < ch; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < n; i++) mono[i] += d[i] / ch;
  }

  const frames = Math.max(1, Math.floor((n - WIN) / HOP));
  const frameSec = HOP / SR;
  const binHz = SR / WIN;

  const bandLo: number[] = [];
  const bandHi: number[] = [];
  for (const [lo, hi] of ANALYZER_BANDS) {
    bandLo.push(Math.max(1, Math.floor(lo / binHz)));
    bandHi.push(Math.min((WIN >> 1) - 1, Math.ceil(hi / binHz)));
  }

  const flux = ANALYZER_BANDS.map(() => new Float32Array(frames));
  const energy = ANALYZER_BANDS.map(() => new Float32Array(frames));

  const re = new Float32Array(WIN);
  const im = new Float32Array(WIN);
  const mag = new Float32Array(WIN >> 1);
  const prev = new Float32Array(WIN >> 1);
  const hann = new Float32Array(WIN);
  for (let i = 0; i < WIN; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (WIN - 1));

  let f = 0;
  const CHUNK = 240;

  return new Promise((resolve) => {
    const step = (): void => {
      const end = Math.min(frames, f + CHUNK);
      for (; f < end; f++) {
        const off = f * HOP;
        for (let i = 0; i < WIN; i++) {
          re[i] = mono[off + i] * hann[i];
          im[i] = 0;
        }
        fft(re, im);
        for (let k = 0; k < mag.length; k++) mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]);

        for (let b = 0; b < 5; b++) {
          let fl = 0;
          let en = 0;
          const lo = bandLo[b];
          const hi = bandHi[b];
          for (let k = lo; k <= hi; k++) {
            const d = mag[k] - prev[k];
            if (d > 0) fl += d;
            en += mag[k];
          }
          const w = hi - lo + 1;
          flux[b][f] = fl / w;
          energy[b][f] = en / w;
        }
        prev.set(mag);
      }
      if (onProgress) onProgress(f / frames);
      if (f < frames) setTimeout(step, 0);
      else resolve({ flux, energy, frames, frameSec });
    };
    step();
  });
}

/** Peak-pick the flux curves into a playable chart. */
export function buildChart(scan: AudioScanResult, diffName: DifficultyName): ChartNote[] {
  const D = DIFF[diffName];
  const { flux, energy, frames, frameSec } = scan;
  const raw: ChartNote[] = [];
  const HALF = Math.round(0.28 / frameSec);
  const minFrames = Math.max(2, Math.round(0.11 / frameSec));

  for (let lane = 0; lane < 5; lane++) {
    const fx = flux[lane];
    const en = energy[lane];
    let gmax = 0;
    for (let i = 0; i < frames; i++) if (fx[i] > gmax) gmax = fx[i];
    if (gmax <= 0) continue;
    const floor_ = gmax * 0.055;
    let last = -1e9;

    for (let i = 1; i < frames - 1; i++) {
      const v = fx[i];
      if (v < floor_) continue;
      if (v < fx[i - 1] || v < fx[i + 1]) continue;
      let sum = 0;
      let cnt = 0;
      const a = Math.max(0, i - HALF);
      const b = Math.min(frames - 1, i + HALF);
      for (let j = a; j <= b; j++) {
        sum += fx[j];
        cnt++;
      }
      if (v <= (sum / cnt) * D.mult) continue;
      if (i - last < minFrames) continue;
      last = i;

      let dur = 0;
      if (D.sustain) {
        const base = en[i];
        let j = i + 1;
        const cap = i + Math.round(D.maxSus / frameSec);
        while (j < frames && j < cap && en[j] > base * 0.5) j++;
        const d = (j - i) * frameSec;
        if (d >= 0.25) dur = Math.min(d, D.maxSus);
      }
      raw.push({
        time: i * frameSec,
        lane,
        duration: dur,
        isSustain: dur > 0,
        strength: v / gmax,
        hit: false,
        missed: false,
        holding: false,
        holdScored: 0,
        holdEnd: 0,
        broken: false,
      });
    }
  }

  raw.sort((a, b) => a.time - b.time || a.lane - b.lane);

  const chart: ChartNote[] = [];
  let lastLane = -1;
  for (let i = 0; i < raw.length; ) {
    let j = i;
    while (j + 1 < raw.length && raw[j + 1].time - raw[i].time < 0.030) j++;

    let bi = i;
    let bs = -1;
    for (let k = i; k <= j; k++) {
      const s = raw[k].strength * (raw[k].lane === lastLane ? 0.5 : 1);
      if (s > bs) {
        bs = s;
        bi = k;
      }
    }
    const pick = raw[bi];
    const prev = chart[chart.length - 1];
    if (!prev || pick.time - prev.time >= D.gap) {
      chart.push(pick);
      lastLane = pick.lane;
      if (D.chords && j > i) {
        let ci = -1;
        let cs = 0.68;
        for (let k = i; k <= j; k++) {
          if (k === bi || raw[k].lane === pick.lane) continue;
          if (raw[k].strength > cs) {
            cs = raw[k].strength;
            ci = k;
          }
        }
        if (ci >= 0) {
          raw[ci].time = pick.time;
          chart.push(raw[ci]);
        }
      }
    }
    i = j + 1;
  }

  for (let i = 0; i < chart.length; i++) {
    if (!chart[i].isSustain) continue;
    for (let j = i + 1; j < chart.length; j++) {
      if (chart[j].time > chart[i].time + chart[i].duration + 0.1) break;
      if (chart[j].lane === chart[i].lane) {
        chart[i].duration = Math.max(0, chart[j].time - chart[i].time - 0.14);
        chart[i].isSustain = chart[i].duration >= 0.25;
        break;
      }
    }
  }

  return chart;
}

/** Downsample band energy to a ~60 Hz envelope for lights + crowd. */
export function buildEnvelope(scan: AudioScanResult): Float32Array[] {
  const { energy, frames, frameSec } = scan;
  const rate = 60;
  const outLen = Math.max(1, Math.ceil(frames * frameSec * rate));
  const out: Float32Array[] = [];
  for (let b = 0; b < 5; b++) {
    const dst = new Float32Array(outLen);
    let peak = 1e-9;
    for (let i = 0; i < outLen; i++) {
      const f0 = Math.floor(i / rate / frameSec);
      const f1 = Math.min(frames - 1, Math.floor((i + 1) / rate / frameSec));
      let m = 0;
      for (let f = f0; f <= f1; f++) if (energy[b][f] > m) m = energy[b][f];
      dst[i] = m;
      if (m > peak) peak = m;
    }
    for (let i = 0; i < outLen; i++) dst[i] /= peak;
    out.push(dst);
  }
  return out;
}

export const Analyzer = {
  WIN: ANALYZER_WIN,
  HOP: ANALYZER_HOP,
  BANDS: ANALYZER_BANDS,
  fft,
  scan: scanAudio,
  buildChart,
  envelope: buildEnvelope,
};
