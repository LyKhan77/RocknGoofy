import type { GameState } from './store';

export interface RenderStats {
  calls: number;
  triangles: number;
  points: number;
  dpr: number;
}

export interface PerfHooks {
  beginFrame(): void;
  readStats(): RenderStats;
}

export interface LoopCallbacks {
  onFrame(dt: number, clock: number, rawFrameMs: number): void;
  onRender(): void;
  onVisibilityChange?(hidden: boolean): void;
  perf?: PerfHooks;
}

export function startMainLoop(store: GameState, cb: LoopCallbacks): () => void {
  const showPerf = typeof location !== 'undefined' && /[?&]debug=perf\b/.test(location.search);
  let perfEl: HTMLPreElement | null = null;
  const ft: number[] = [];
  let perfLast = 0;
  let perfShown = 0;

  if (showPerf && typeof document !== 'undefined') {
    perfEl = document.createElement('pre');
    perfEl.id = 'perf-overlay';
    perfEl.style.cssText =
      'position:fixed;left:6px;top:6px;z-index:9999;margin:0;padding:6px 8px;' +
      'background:#000a;color:#0f0;font:12px monospace;pointer-events:none';
    document.body.appendChild(perfEl);
  }

  let last = performance.now();
  let rafId = 0;
  let stopped = false;

  const onVis = (): void => {
    const hidden = document.hidden;
    if (!hidden) last = performance.now();
    if (cb.onVisibilityChange) cb.onVisibilityChange(hidden);
  };
  document.addEventListener('visibilitychange', onVis);

  const frame = (ms: number): void => {
    if (stopped) return;
    rafId = requestAnimationFrame(frame);

    if (document.hidden) {
      last = ms;
      perfLast = ms;
      return;
    }

    const rawMs = Math.max(0, ms - last);
    const dt = Math.min(0.05, rawMs / 1000);
    last = ms;
    store.dt = dt;
    store.clock += dt;

    cb.onFrame(dt, store.clock, rawMs);

    if (perfEl && cb.perf) cb.perf.beginFrame();
    cb.onRender();

    if (perfEl && cb.perf) {
      if (perfLast) ft.push(ms - perfLast);
      perfLast = ms;
      if (ft.length > 240) ft.shift();
      if (ms - perfShown >= 500 && ft.length >= 30) {
        perfShown = ms;
        const s = ft.slice().sort((a, b) => a - b);
        const avg = ft.reduce((a, b) => a + b) / ft.length;
        const st = cb.perf.readStats();
        const tierTag =
          store.qualityMode === 'auto' ? `auto(${store.qualityTier})` : store.qualityTier;
        perfEl.textContent =
          'fps ' + (1000 / avg).toFixed(1) +
          '\np95 ' + s[Math.floor(s.length * 0.95)].toFixed(1) + ' ms' +
          '\ncalls ' + st.calls +
          '\ntris ' + st.triangles +
          '\npoints ' + st.points +
          '\nstate ' + store.phase + '  dpr ' + st.dpr +
          '\ntier ' + tierTag + '  scale ' + store.renderScale.toFixed(2);
      }
    }
  };

  rafId = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    document.removeEventListener('visibilitychange', onVis);
    perfEl?.remove();
  };
}
