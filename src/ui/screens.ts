import type { DifficultyName, KeyScheme, QualityMode } from '../core/config';
import type { EventBus, ScreenId } from '../core/eventBus';
import type { GameState } from '../core/store';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

export class ScreenManager {
  private readonly screens: Record<Exclude<ScreenId, null>, HTMLElement>;
  private readonly barFill = el('barFill');
  private readonly loadTxt = el('loadTxt');
  private readonly fileNameEl = el('filename');

  constructor(private readonly store: GameState, private readonly bus: EventBus) {
    this.screens = {
      menu: el('menu'),
      loading: el('loading'),
      result: el('result'),
      pad: el('padScreen'),
      band: el('bandScreen'),
      creator: el('creatorScreen'),
      gear: el('gearScreen'),
    };

    this.bindMenuEvents();

    bus.on('screen:show', ({ screen }) => this.show(screen));
    bus.on('loading:progress', ({ text, pct }) => {
      this.loadTxt.textContent = text;
      this.barFill.style.width = `${pct.toFixed(1)}%`;
    });
    bus.on('result:show', ({ title, color, shadow, subtitle, grade, picksEarned }) => {
      const resTitle = el('resTitle');
      resTitle.textContent = title;
      resTitle.style.color = color;
      resTitle.style.textShadow = shadow;
      el('resSub').textContent = subtitle;
      this.fillResults(grade, picksEarned);
    });
  }

  private show(screen: ScreenId): void {
    for (const node of Object.values(this.screens)) node.classList.add('hidden');
    if (screen) this.screens[screen].classList.remove('hidden');
  }

  private fillResults(grade?: string, picksEarned?: number): void {
    const S = this.store;
    const hits = S.counts.perfect + S.counts.great + S.counts.ok;
    const acc = S.judged
      ? Math.round(((S.counts.perfect + S.counts.great * 0.7 + S.counts.ok * 0.4) / S.judged) * 100)
      : 0;
    el('rScore').textContent = S.score.toLocaleString('en-US');
    el('rAcc').textContent = acc + '%';
    el('rStreak').textContent = String(S.best);
    el('rHit').textContent = `${hits} / ${S.totalNotes}`;
    el('rPerfect').textContent = String(S.counts.perfect);
    el('rGreat').textContent = String(S.counts.great);
    el('rOk').textContent = String(S.counts.ok);
    el('rMiss').textContent = String(S.counts.miss);
    if (grade !== undefined) el('rGrade').textContent = grade;
    if (picksEarned !== undefined) el('rPicks').textContent = `+${picksEarned}`;
  }

  private bindMenuEvents(): void {
    const fileInput = el('file') as HTMLInputElement;
    const pickFile = (file: File): void => {
      this.fileNameEl.textContent = '▸ ' + file.name;
      this.bus.emit('action:loadFile', { file });
    };

    el('btnDemo').onclick = () => this.bus.emit('action:startDemo');
    el('btnPick').onclick = () => fileInput.click();
    el('drop').onclick = () => fileInput.click();
    fileInput.onchange = () => {
      if (fileInput.files?.[0]) pickFile(fileInput.files[0]);
    };

    const drop = el('drop');
    for (const ev of ['dragenter', 'dragover']) {
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.classList.add('over');
      });
    }
    for (const ev of ['dragleave', 'drop']) {
      drop.addEventListener(ev, (e) => {
        e.preventDefault();
        drop.classList.remove('over');
      });
    }
    drop.addEventListener('drop', (e) => {
      const f = (e as DragEvent).dataTransfer?.files[0];
      if (f) pickFile(f);
    });
    for (const ev of ['dragover', 'drop']) {
      window.addEventListener(ev, (e) => e.preventDefault());
    }

    const diffRow = el('diffRow');
    diffRow.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !b.dataset.diff) return;
      this.bus.emit('action:setDiff', { diff: b.dataset.diff as DifficultyName });
      [...diffRow.children].forEach((c) => c.classList.toggle('sel', c === b));
    };

    const qualRow = el('qualRow');
    const syncQualButtons = (): void => {
      [...qualRow.children].forEach((c) =>
        c.classList.toggle('sel', (c as HTMLElement).dataset.qual === this.store.qualityMode),
      );
      const hint = document.getElementById('qualHint');
      if (hint) {
        hint.textContent =
          this.store.qualityMode === 'auto'
            ? `Auto active (currently ${this.store.qualityTier.toUpperCase()}) — adapts resolution cleanly without reloading.`
            : `Manual ${this.store.qualityTier.toUpperCase()} tier active — changes apply immediately without reloading.`;
      }
    };
    syncQualButtons();
    qualRow.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !b.dataset.qual || b.dataset.qual === this.store.qualityMode) return;
      this.bus.emit('action:setQualityMode', { mode: b.dataset.qual as QualityMode });
      syncQualButtons();
    };

    const schemeRow = el('schemeRow');
    schemeRow.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !b.dataset.scheme) return;
      this.bus.emit('action:setScheme', { scheme: b.dataset.scheme as KeyScheme });
      [...schemeRow.children].forEach((c) => c.classList.toggle('sel', c === b));
    };

    const offset = el('offset') as HTMLInputElement;
    offset.oninput = () => {
      this.bus.emit('action:setSyncOffset', { seconds: Number(offset.value) / 1000 });
      el('offsetVal').textContent = offset.value + ' ms';
    };

    el('btnBand').onclick = () => this.bus.emit('action:openBand');
    el('btnGear').onclick = () => this.bus.emit('action:openGear');
    el('btnResGear').onclick = () => this.bus.emit('action:openGear');
    el('btnAgain').onclick = () => this.bus.emit('action:restart');
    el('btnMenu').onclick = () => this.bus.emit('action:toMenu');
  }
}
