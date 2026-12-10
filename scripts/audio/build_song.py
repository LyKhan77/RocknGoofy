"""Offline pipeline for builtin setlist songs.

  py scripts/audio/build_song.py generate <id>   # ElevenLabs Music -> exports/audio/<id>/raw.mp3
  py scripts/audio/build_song.py build <id> [--raw <mp3>] [--allow-vocals]   # Demucs -> OGG stems -> chart.json
  py scripts/audio/build_song.py preview <id>    # 20 s menu clip from the shipped stems -> preview.ogg
  py scripts/audio/build_song.py --self-test     # synthetic-signal tests, no ffmpeg/network

Spec: docs/superpowers/specs/2026-12-10-builtin-setlist-design.md
"""
from __future__ import annotations

import bisect
import json
import re
import subprocess
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.ndimage import maximum_filter1d, median_filter

ROOT = Path(__file__).resolve().parents[2]
SETLIST = ROOT / 'scripts' / 'audio' / 'setlist.json'
API = 'https://api.elevenlabs.io'
# Integrated loudness of the Voltage Overload backing+guitar mix (measured 2026-12-10).
TARGET_LUFS = -12.2
PEAK_CEILING_DB = -1.0
PREVIEW_SEC = 20
MIN_DENSITY = {'easy': 0.5, 'medium': 0.8, 'hard': 1.0}  # notes per second

SR = 22050
ONSET_WIN = 512
ONSET_HOP = 64
CHART_START = 1.5
# (min gap s, sustain, chords, maxSus). sustain/chords/maxSus copied from src/core/config.ts DIFF.
# Gaps differ from DIFF.gap (runtime auto-chart): with 0.32 s, medium cannot use 8ths at 120 BPM and
# ends up sparser than easy. 0.19 s allows 8ths up to ~157 BPM, like the Voltage Overload hand chart.
DIFF = {
    'easy': (0.42, False, False, 0.0),
    'medium': (0.19, True, False, 1.4),
    'hard': (0.12, True, True, 2.2),
}


@dataclass
class Onset:
    t: float
    strength: float
    pitch_hz: float
    sustain: float
    beat: float  # position on the beat grid, in beats from the grid phase

    @property
    def on_beat(self) -> bool:
        return abs(self.beat - round(self.beat)) < 1e-6


# ---------------------------------------------------------------- analysis
def onset_envelope(x: np.ndarray) -> tuple[np.ndarray, float, float]:
    """Log spectral flux of a mono signal. Returns (env, hop seconds, time of frame 0)."""
    peak = float(np.max(np.abs(x))) or 1.0
    x = np.concatenate([x / peak, np.zeros(ONSET_WIN, np.float32)]).astype(np.float32)
    n = 1 + (len(x) - ONSET_WIN) // ONSET_HOP
    win = np.hanning(ONSET_WIN).astype(np.float32)
    env = np.zeros(n, np.float32)
    prev = None
    for s in range(0, n, 4096):
        idx = np.arange(s, min(n, s + 4096))[:, None] * ONSET_HOP + np.arange(ONSET_WIN)
        mag = np.log1p(10 * np.abs(np.fft.rfft(x[idx] * win, axis=1)))
        diff = np.diff(mag, axis=0, prepend=mag[:1] if prev is None else prev[None, :])
        env[s:s + len(mag)] = np.maximum(diff, 0).mean(axis=1)
        prev = mag[-1]
    # Flux peaks while the attack sits in the trailing quarter of the window.
    return env, ONSET_HOP / SR, ONSET_OFFSET * ONSET_WIN / SR


ONSET_OFFSET = 0.75


def _peaks(env: np.ndarray, hop_s: float, radius_s: float) -> np.ndarray:
    size = 2 * max(1, int(radius_s / hop_s)) + 1
    return np.where((env == maximum_filter1d(env, size)) & (env > 0))[0]


def detect_grid(drums: np.ndarray, sr: int, target_bpm: float) -> tuple[float, float]:
    """Beat grid (bpm, phase seconds) from the drum stem, searched within +/-20% of target."""
    assert sr == SR
    env, hop_s, t0 = onset_envelope(drums)
    dur = len(env) * hop_s
    smooth = maximum_filter1d(env, 3)
    best = (-1.0, target_bpm, 0.0)
    for bpm in np.arange(target_bpm * 0.8, target_bpm * 1.2, 0.1):
        period = 60 / bpm
        beats = np.arange(int((dur - t0) / period) - 1) * period
        phases = np.arange(0, period, hop_s)
        frames = np.clip(np.rint((phases[:, None] + beats[None, :] - t0) / hop_s).astype(int), 0, len(env) - 1)
        score = smooth[frames].mean(axis=1)
        j = int(np.argmax(score))
        if score[j] > best[0]:
            best = (float(score[j]), float(bpm), float(phases[j]))
    _, bpm, phase = best
    # Refine with a least-squares fit of strong drum onsets near each predicted beat.
    pk = _peaks(env, hop_s, 0.03)
    pk = pk[env[pk] > np.percentile(env[pk], 50)]
    tp = t0 + pk * hop_s
    period = 60 / bpm
    for _ in range(3):
        n_beats = int((dur - phase) / period)
        ks, ts = [], []
        for k in range(n_beats):
            pred = phase + k * period
            j = bisect.bisect_left(tp, pred)
            near = [tp[i] for i in (j - 1, j) if 0 <= i < len(tp) and abs(tp[i] - pred) < 0.035]
            if near:
                ks.append(k)
                ts.append(min(near, key=lambda v: abs(v - pred)))
        if len(ks) < max(8, 0.3 * n_beats):
            raise ValueError(f'no steady beat near {bpm:.2f} BPM ({len(ks)}/{n_beats} beats matched)')
        period, phase = np.polyfit(ks, ts, 1)
    bpm = 60 / period
    phase = phase % period
    if abs(bpm / target_bpm - 1) > 0.04:
        raise ValueError(f'detected {bpm:.2f} BPM vs target {target_bpm} BPM')
    return float(bpm), float(phase)


def pick_onsets(guitar: np.ndarray, sr: int, bpm: float, phase: float, subdivision: int) -> list[Onset]:
    """Guitar onsets snapped to the beat grid subdivision."""
    assert sr == SR
    peak = float(np.max(np.abs(guitar))) or 1.0
    x = guitar / peak
    env, hop_s, t0 = onset_envelope(x)
    env = np.clip(env / (np.percentile(env, 99.5) or 1.0), 0, 1)
    thr = median_filter(env, size=int(1 / hop_s)) + 0.08
    beat_len = 60 / bpm
    step = beat_len / subdivision
    best: dict[int, tuple[float, float]] = {}
    for i in _peaks(env, hop_s, 0.05):
        if env[i] <= thr[i]:
            continue
        t = t0 + i * hop_s
        k = round((t - phase) / step)
        g = phase + k * step
        if g < 0 or abs(t - g) > 0.3 * step:
            continue
        if k not in best or env[i] > best[k][1]:
            best[k] = (g, float(env[i]))

    # 50 ms RMS envelope on a 10 ms hop, for sustain length.
    cs = np.concatenate([[0.0], np.cumsum(x.astype(np.float64) ** 2)])
    w, h = int(0.05 * SR), int(0.01 * SR)
    starts = np.arange(0, len(x) - w, h)
    rms = np.sqrt((cs[starts + w] - cs[starts]) / w)
    end = len(x) / SR

    keys = sorted(best)
    out: list[Onset] = []
    for n, k in enumerate(keys):
        g, strength = best[k]
        a = int(g * SR) + int(0.01 * SR)
        seg = x[a:a + 2048]
        pitch = 0.0
        if len(seg) == 2048:
            spec = np.abs(np.fft.rfft(seg * np.hanning(2048), n=16384))
            f = np.fft.rfftfreq(16384, 1 / SR)
            band = (f >= 80) & (f <= 1200)
            pitch = float(f[band][np.argmax(spec[band])])
        limit = (best[keys[n + 1]][0] if n + 1 < len(keys) else end) - g - 0.1
        i0 = int(g / 0.01)
        sustain = 0.0
        if i0 < len(rms):
            seg_r = rms[i0:i0 + 6]
            top = int(np.argmax(seg_r)) + i0
            below = np.where(rms[top:] < 0.5 * rms[top])[0]
            sustain = ((top + below[0]) if len(below) else len(rms)) * 0.01 - g
        out.append(Onset(t=g, strength=strength, pitch_hz=pitch,
                         sustain=max(0.0, min(sustain, limit)), beat=(g - phase) / beat_len))
    return out


def build_difficulty(onsets: list[Onset], diff: str, bpm: float) -> list[dict]:
    """Thin onsets to one difficulty and map pitch contour to lanes 0..4."""
    gap, sustain_on, chords_on, max_sus = DIFF[diff]
    beat_len = 60 / bpm
    cand = [o for o in onsets if o.t >= CHART_START]
    if not cand:
        return []
    lp_all = np.log2(np.maximum([o.pitch_hz for o in cand], 1.0))
    q = np.percentile(lp_all, [20, 40, 60, 80])
    p90 = float(np.percentile([o.strength for o in cand], 90))

    # Strongest first; easy prefers on-beat hits.
    def prio(o: Onset) -> float:
        return o.strength + (0.5 if diff == 'easy' and o.on_beat else 0.0)

    taken: list[float] = []
    kept: list[Onset] = []
    for o in sorted(cand, key=prio, reverse=True):
        j = bisect.bisect_left(taken, o.t)
        if (j > 0 and o.t - taken[j - 1] < gap - 1e-9) or (j < len(taken) and taken[j] - o.t < gap - 1e-9):
            continue
        taken.insert(j, o.t)
        kept.append(o)

    notes: list[dict] = []
    prev_lane: int | None = None
    prev_lp = 0.0
    for o in sorted(kept, key=lambda v: v.t):
        lp = float(np.log2(max(o.pitch_hz, 1.0)))
        lane = int(np.searchsorted(q, lp, side='right'))
        if prev_lane is not None:
            semis = (lp - prev_lp) * 12
            if abs(semis) <= 0.5:
                lane = prev_lane
            elif semis > 0 and lane <= prev_lane:
                lane = prev_lane + 1 if prev_lane < 4 else 3
            elif semis < 0 and lane >= prev_lane:
                lane = prev_lane - 1 if prev_lane > 0 else 1
        note: dict = {'t': round(o.t, 3), 'l': lane}
        if sustain_on and o.sustain >= beat_len:
            note['d'] = round(min(o.sustain, max_sus), 3)
        notes.append(note)
        if chords_on and o.strength >= p90 and o.on_beat:
            notes.append({'t': note['t'], 'l': lane + 1 if lane < 4 else lane - 1})
        prev_lane, prev_lp = lane, lp
    return sorted(notes, key=lambda n: (n['t'], n['l']))


def check_stem_balance(guitar: np.ndarray, backing: np.ndarray) -> None:
    g = float(np.sqrt(np.mean(np.square(guitar, dtype=np.float64))))
    b = float(np.sqrt(np.mean(np.square(backing, dtype=np.float64))))
    if g < 0.25 * b:
        raise ValueError(f'guitar stem too quiet: RMS {g:.4f} vs backing {b:.4f}')


def check_vocals(vocals: np.ndarray, mix: np.ndarray, sr: int = SR) -> float:
    """Reject a prompt that leaked vocals: 2+ one-second windows where the vocal stem is >20% of the mix."""
    n = min(len(vocals), len(mix)) // sr * sr
    v = np.sqrt(np.mean(np.square(vocals[:n].reshape(-1, sr), dtype=np.float64), axis=1))
    m = np.sqrt(np.mean(np.square(mix[:n].reshape(-1, sr), dtype=np.float64), axis=1))
    ratio = v / np.maximum(m, 1e-4)
    if int(np.sum(ratio > 0.2)) >= 2:
        raise ValueError(f'vocals detected: {int(np.sum(ratio > 0.2))} s above 20% of mix (max {ratio.max():.2f})')
    return float(ratio.max())


def pick_preview_start(rms_per_s: np.ndarray, note_times: list[float], length: int) -> float:
    """Start of the loudest `length`-second window (usually the chorus), snapped to a chart note."""
    if len(rms_per_s) <= length:
        return note_times[0]
    i = int(np.argmax(np.convolve(rms_per_s, np.ones(length), 'valid')))
    fits = [t for t in note_times if t <= len(rms_per_s) - length] or note_times[:1]
    return min(fits, key=lambda t: abs(t - i))


# ---------------------------------------------------------------- pipeline
def load_song(song_id: str) -> dict:
    for s in json.loads(SETLIST.read_text(encoding='utf-8')):
        if s['id'] == song_id:
            return s
    raise SystemExit(f'unknown song id: {song_id}')


def api_key() -> str:
    for line in (ROOT / '.env').read_text(encoding='utf-8').splitlines():
        k, _, v = line.partition('=')
        if k.strip() == 'ELEVENLABS_API_KEY':
            return v.strip().strip('"\'')
    raise SystemExit('ELEVENLABS_API_KEY missing from .env')


def _api(path: str, key: str, body: dict | None = None, timeout: int = 60) -> bytes:
    req = urllib.request.Request(API + path, method='POST' if body else 'GET',
                                 data=json.dumps(body).encode() if body else None,
                                 headers={'xi-api-key': key, 'Content-Type': 'application/json'})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.read()


def _credits(key: str) -> int:
    return int(json.loads(_api('/v1/user/subscription', key))['character_count'])


def generate(song_id: str) -> int:
    song = load_song(song_id)
    key = api_key()
    work = ROOT / 'exports' / 'audio' / song_id
    work.mkdir(parents=True, exist_ok=True)
    before = _credits(key)
    try:
        audio = _api('/v1/music?output_format=mp3_44100_192', key,
                     {'prompt': song['prompt'], 'music_length_ms': song['lengthMs'], 'force_instrumental': True},
                     timeout=600)
    except urllib.error.HTTPError as e:
        print(f'ElevenLabs HTTP {e.code}: {e.read()[:500].decode(errors="replace")}')
        return 1
    out = work / 'raw.mp3'
    n = 2
    while out.exists():
        out = work / f'raw-try{n}.mp3'
        n += 1
    out.write_bytes(audio)
    # The usage counter lags minutes behind music generation: log the start value, diff it later.
    print(f'saved {out.relative_to(ROOT)} ({len(audio) / 1e6:.2f} MB); credit counter before: {before}')
    return 0


def _ff(*args: str) -> str:
    return subprocess.run(['ffmpeg', '-hide_banner', '-y', '-v', 'info', *args],
                          check=True, capture_output=True, text=True).stderr


def read_audio(path: Path, sr: int = SR, channels: int = 1) -> np.ndarray:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', str(channels),
                          '-ar', str(sr), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def _duration(path: Path) -> float:
    return float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                 str(path)], check=True, capture_output=True, text=True).stdout)


def build(song_id: str, raw: Path | None = None, allow_vocals: bool = False) -> int:
    song = load_song(song_id)
    work = ROOT / 'exports' / 'audio' / song_id
    raw = raw or work / 'raw.mp3'
    if not raw.exists():
        raise SystemExit(f'missing {raw}; run generate first')
    subprocess.run([sys.executable, '-m', 'demucs', '-n', 'htdemucs_6s', '-d', 'cpu',
                    '-o', str(work / 'demucs'), str(raw)], check=True)
    stems = work / 'demucs' / 'htdemucs_6s' / raw.stem
    if not (stems / 'guitar.wav').exists():  # demucs exits 0 on some input errors
        raise SystemExit(f'demucs produced no stems in {stems}')
    backing_wav, guitar_wav = work / 'backing.wav', stems / 'guitar.wav'
    _ff(*[a for s in ('drums', 'bass', 'piano', 'other', 'vocals') for a in ('-i', str(stems / f'{s}.wav'))],
        '-filter_complex', 'amix=inputs=5:normalize=0', str(backing_wav))

    guitar, backing = read_audio(guitar_wav), read_audio(backing_wav)
    check_stem_balance(guitar, backing)
    n = min(len(guitar), len(backing))
    try:
        vocal_max = check_vocals(read_audio(stems / 'vocals.wav'), guitar[:n] + backing[:n])
    except ValueError as e:
        if not allow_vocals:
            raise
        # Demucs puts pads/synth leads in the vocal stem too; the user QC-listens before accepting.
        print(f'warn (--allow-vocals): {e}')
        vocal_max = float('nan')

    log = _ff('-i', str(backing_wav), '-i', str(guitar_wav), '-filter_complex',
              'amix=inputs=2:normalize=0,ebur128', '-f', 'null', '-')
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', log)[-1])
    mix = read_audio(backing_wav, 44100, 2)
    g2 = read_audio(guitar_wav, 44100, 2)
    n = min(len(mix), len(g2))
    peak_db = 20 * np.log10(float(np.max(np.abs(mix[:n] + g2[:n]))) or 1e-9)
    gain_db = TARGET_LUFS - lufs
    if peak_db + gain_db > PEAK_CEILING_DB:
        print(f'warn: gain {gain_db:+.2f} dB capped by peak {peak_db:.2f} dBFS')
        gain_db = PEAK_CEILING_DB - peak_db

    dest = ROOT / 'public' / 'assets' / 'songs' / song_id
    dest.mkdir(parents=True, exist_ok=True)
    for src, name in ((backing_wav, 'backing.ogg'), (guitar_wav, 'guitar.ogg')):
        _ff('-i', str(src), '-af', f'volume={gain_db:.2f}dB', '-c:a', 'libvorbis', '-q:a', '5', str(dest / name))
    durs = [_duration(dest / 'backing.ogg'), _duration(dest / 'guitar.ogg')]
    if abs(durs[0] - durs[1]) >= 0.001:
        raise SystemExit(f'stem length mismatch: {durs}')
    duration = min(durs)

    bpm, phase = detect_grid(read_audio(stems / 'drums.wav'), SR, song['bpm'])
    onsets = pick_onsets(guitar, SR, bpm, phase, song['subdivision'])
    diffs = {d: build_difficulty(onsets, d, bpm) for d in DIFF}
    for d, notes in diffs.items():
        density = len(notes) / duration
        last = max(nt['t'] + nt.get('d', 0) for nt in notes) if notes else 0
        if density < MIN_DENSITY[d] or last > duration:
            raise SystemExit(f'chart self-check failed ({d}): {density:.2f} notes/s, last {last:.2f}s / {duration:.2f}s')

    chart = {
        'schemaVersion': 1, 'id': song_id, 'title': song['title'], 'artist': song['artist'], 'bpm': song['bpm'],
        'durationSec': round(duration, 2), 'encoderDelayMs': 0,
        'tracks': {'backing': f'/assets/songs/{song_id}/backing.ogg', 'guitar': f'/assets/songs/{song_id}/guitar.ogg'},
        'difficulties': diffs,
    }
    (dest / 'chart.json').write_text(json.dumps(chart, separators=(',', ':')), encoding='utf-8')

    rms = lambda a: float(np.sqrt(np.mean(np.square(a, dtype=np.float64))))  # noqa: E731
    print(f'{song_id}: {duration:.2f}s, detected {bpm:.3f} BPM (target {song["bpm"]}), phase {phase * 1000:.1f} ms')
    print(f'  loudness {lufs:.1f} LUFS -> gain {gain_db:+.2f} dB; RMS guitar {rms(guitar):.4f} backing {rms(backing):.4f}; '
          f'vocal stem max {vocal_max:.3f} of mix')
    print('  notes ' + ', '.join(f'{d} {len(v)} ({len(v) / duration:.2f}/s, '
                                  f'{sum(1 for x in v if "d" in x)} holds)' for d, v in diffs.items()))
    return preview(song_id)


def preview(song_id: str) -> int:
    dest = ROOT / 'public' / 'assets' / 'songs' / song_id
    chart = json.loads((dest / 'chart.json').read_text(encoding='utf-8'))
    backing, guitar = read_audio(dest / 'backing.ogg'), read_audio(dest / 'guitar.ogg')
    n = min(len(backing), len(guitar)) // SR * SR
    rms = np.sqrt(np.mean(np.square((backing[:n] + guitar[:n]).reshape(-1, SR), dtype=np.float64), axis=1))
    start = pick_preview_start(rms, [x['t'] for x in chart['difficulties']['hard']], PREVIEW_SEC)
    cut = ('-ss', f'{start:.3f}', '-t', str(PREVIEW_SEC))
    _ff(*cut, '-i', str(dest / 'backing.ogg'), *cut, '-i', str(dest / 'guitar.ogg'), '-filter_complex',
        f'amix=inputs=2:normalize=0,afade=t=in:d=0.4,afade=t=out:st={PREVIEW_SEC - 2}:d=2',
        '-c:a', 'libvorbis', '-q:a', '3', str(dest / 'preview.ogg'))
    print(f'{song_id}: preview {start:.2f}-{start + PREVIEW_SEC:.2f} s')
    return 0


# ---------------------------------------------------------------- self-test
def _clicks(dur: float, times: list[float]) -> np.ndarray:
    rng = np.random.default_rng(1)
    out = np.zeros(int(dur * SR), dtype=np.float32)
    n = int(0.010 * SR)
    burst = rng.uniform(-1, 1, n).astype(np.float32) * np.exp(-np.linspace(0, 6, n)).astype(np.float32)
    for t in times:
        i = int(round(t * SR))
        if i + n <= len(out):
            out[i:i + n] += burst
    return out


def _tones(dur: float, times: list[float], freqs: list[float], length: float = 0.12) -> np.ndarray:
    out = np.zeros(int(dur * SR), dtype=np.float32)
    n = int(length * SR)
    k = np.arange(n) / SR
    env = np.minimum(1.0, k / 0.002) * np.exp(-k * 12)
    for t, f in zip(times, freqs):
        i = int(round(t * SR))
        if i + n <= len(out):
            out[i:i + n] += (0.6 * np.sin(2 * np.pi * f * k) * env).astype(np.float32)
    return out


def test_detect_grid() -> None:
    beat = 60 / 123
    sig = _clicks(30, [0.2 + k * beat for k in range(60)])
    bpm, phase = detect_grid(sig, SR, 120)
    assert abs(bpm - 123) < 0.3, bpm
    assert abs(phase - 0.2) < 0.015, phase


def test_detect_grid_rejects_far() -> None:
    sig = _clicks(30, [0.1 + k * 60 / 140 for k in range(65)])
    try:
        detect_grid(sig, SR, 120)
    except ValueError:
        return
    raise AssertionError('140 BPM clicks accepted for a 120 BPM target')


def test_pick_onsets_snap() -> None:
    rng = np.random.default_rng(2)
    step = 60 / 120 / 2
    grid = [2.0 + k * step for k in range(24)]
    jitter = [g + rng.uniform(-0.012, 0.012) for g in grid]
    freqs = [220, 330, 440, 550, 660] * 5
    sig = _tones(16, jitter, freqs)
    onsets = pick_onsets(sig, SR, 120, 0.0, 2)
    assert len(onsets) == len(grid), (len(onsets), len(grid))
    for o, g in zip(onsets, grid):
        assert abs(o.t - g) < 0.001, (o.t, g)


def test_pick_onsets_triplet() -> None:
    step = 60 / 108 / 3
    grid = [2.0 + k * step for k in range(18)]
    sig = _tones(12, [g + 0.008 for g in grid], [330.0] * len(grid), length=0.08)
    onsets = pick_onsets(sig, SR, 108, 2.0, 3)
    assert len(onsets) == len(grid), (len(onsets), len(grid))
    for o in onsets:
        k = (o.t - 2.0) / step
        assert abs(k - round(k)) < 1e-6, o.t


def test_lane_contour() -> None:
    up = [Onset(t=2 + i * 0.5, strength=0.5, pitch_hz=110 * 2 ** (i * 3 / 12), sustain=0.0, beat=i + 0.5)
          for i in range(5)]
    lanes = [n['l'] for n in build_difficulty(up, 'hard', 120)]
    assert lanes == [0, 1, 2, 3, 4], lanes
    zig = [Onset(t=2 + i * 0.5, strength=0.5, pitch_hz=220 * (1.3 if i % 2 else 1.0), sustain=0.0, beat=i + 0.5)
           for i in range(10)]
    lanes = [n['l'] for n in build_difficulty(zig, 'hard', 120)]
    assert all(a != b for a, b in zip(lanes, lanes[1:])), lanes


def test_gaps() -> None:
    rng = np.random.default_rng(3)
    onsets = [Onset(t=k * 0.25, strength=float(rng.uniform(0.1, 1)), pitch_hz=float(rng.uniform(80, 900)),
                    sustain=float(rng.uniform(0, 3)), beat=k / 2) for k in range(400)]
    for diff, (gap, sustain, _chords, max_sus) in DIFF.items():
        notes = build_difficulty(onsets, diff, 120)
        assert notes, diff
        times = sorted({n['t'] for n in notes})
        assert all(b - a >= gap - 1e-9 for a, b in zip(times, times[1:])), diff
        assert all(n['t'] >= 1.5 and 0 <= n['l'] <= 4 for n in notes), diff
        if not sustain:
            assert all('d' not in n for n in notes), diff
        assert all(n.get('d', 0) <= max_sus for n in notes), diff


def test_difficulty_density_order() -> None:
    rng = np.random.default_rng(5)
    onsets = [Onset(t=2 + k * 0.25, strength=float(rng.uniform(0.1, 1)), pitch_hz=float(rng.uniform(80, 900)),
                    sustain=0.0, beat=k / 2) for k in range(240)]
    counts = [len(build_difficulty(onsets, d, 120)) for d in ('easy', 'medium', 'hard')]
    assert counts[0] < counts[1] < counts[2], counts


def test_stem_balance() -> None:
    noise = np.random.default_rng(4).uniform(-0.5, 0.5, SR * 4).astype(np.float32)
    try:
        check_stem_balance(noise * 0.1, noise)
    except ValueError:
        pass
    else:
        raise AssertionError('near-silent guitar stem accepted')
    check_stem_balance(noise, noise)


def test_vocals_flagged() -> None:
    noise = np.random.default_rng(5).uniform(-0.5, 0.5, SR * 20).astype(np.float32)
    bleed = noise * 0.002
    check_vocals(bleed, noise)  # demucs bleed on an instrumental: ~0.001-0.002 of the mix
    chant = bleed.copy()
    chant[SR * 4:SR * 7] = noise[SR * 4:SR * 7] * 0.6  # one 3 s shouted hook
    try:
        check_vocals(chant, noise)
    except ValueError:
        pass
    else:
        raise AssertionError('3 s vocal hook accepted')


def test_preview_start() -> None:
    rms = np.full(120, 0.1)
    rms[60:80] = 0.5  # loud chorus at 60-80 s
    notes = [i * 0.5 + 0.25 for i in range(240)]
    s = pick_preview_start(rms, notes, 20)
    assert s in notes and abs(s - 60) <= 0.5, s
    assert pick_preview_start(np.full(15, 0.1), [1.5, 2.0], 20) == 1.5  # shorter than the clip


def self_test() -> None:
    tests = [v for k, v in sorted(globals().items()) if k.startswith('test_')]
    for fn in tests:
        fn()
        print(f'  ok {fn.__name__}')
    print(f'self-test OK ({len(tests)} tests)')


def main(argv: list[str]) -> int:
    if argv[:1] == ['--self-test']:
        self_test()
        return 0
    if len(argv) >= 2 and argv[0] == 'generate':
        return generate(argv[1])
    if len(argv) >= 2 and argv[0] == 'build':
        raw = Path(argv[argv.index('--raw') + 1]) if '--raw' in argv else None
        return build(argv[1], raw, '--allow-vocals' in argv)
    if len(argv) >= 2 and argv[0] == 'preview':
        return preview(argv[1])
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
