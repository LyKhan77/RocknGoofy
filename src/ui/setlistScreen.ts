import {
  BUILTIN_SONGS,
  fetchSongChart,
  previewUrl,
  type BuiltinSongMeta,
  type SongChartFile,
  type SongTier,
} from '../audio/songCatalog';
import type { DifficultyName } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

const TIER_LABEL: Record<SongTier, string> = {
  warmup: 'WARM-UP',
  main: 'MAIN SET',
  headliner: 'HEADLINER',
  encore: 'ENCORE',
};

const SVG_NS = 'http://www.w3.org/2000/svg';
const STAR_PATH = 'M17 3l4.2 9 9.8 1.2-7.2 6.8 1.9 9.7L17 25l-8.7 4.7 1.9-9.7L3 13.2l9.8-1.2z';

/** Three drawn stars, the unearned ones dimmed (no glyph icons). */
function starIcons(n: number): SVGSVGElement[] {
  return [0, 1, 2].map((i) => {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 34 34');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.toggle('off', i >= n);
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', STAR_PATH);
    svg.append(path);
    return svg;
  });
}
const mmss = (sec: number): string => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;

/** Tape-deck reels turn once every 4 beats of the song (ui-redesign spec §7.5). */
export function reelDuration(bpm: number): string {
  return `${(240 / bpm).toFixed(2)}s`;
}

/**
 * Set List screen (setlist spec §6.3): songs grouped by tier on the left, detail + looping preview on the right.
 * Focus selects a song and previews it; Enter / A / a second click on the selected song starts it.
 */
export class SetlistScreenView {
  private readonly screen = el('setlistScreen');
  private readonly list = el('setlist');
  private readonly charts = new Map<string, Promise<SongChartFile | null>>();
  private selected: BuiltinSongMeta = BUILTIN_SONGS[0];
  private preview: HTMLAudioElement | null = null;
  private previewTimer = 0;

  constructor(private readonly bus: EventBus, private readonly store: GameState) {
    el('setlistCount').textContent = `${BUILTIN_SONGS.length}-SONG SET`;
    this.renderList();

    el('btnSetlist').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('screen:show', { screen: 'setlist' });
    };
    el('btnSetPlay').onclick = () => this.start();
    el('btnSetBack').onclick = () => this.back();
    el('setDiffRow').onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b?.dataset.diff) return;
      this.bus.emit('action:setDiff', { diff: b.dataset.diff as DifficultyName });
      for (const row of ['diffRow', 'setDiffRow']) {
        for (const c of el(row).children) c.classList.toggle('sel', (c as HTMLElement).dataset.diff === b.dataset.diff);
      }
      void this.renderNotes();
    };

    // Window-level: a click on the backdrop drops focus to <body>, and Esc must still go back.
    window.addEventListener('keydown', (e) => {
      if (!this.visible()) return;
      if (e.code === 'Escape') this.back();
      else if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && this.moveFocus(e.code === 'ArrowDown' ? 1 : -1)) {
        e.preventDefault();
      }
    });
    this.bus.on('input:padNav', ({ dx, dy }) => {
      if (!this.visible()) return;
      if (dy) this.moveFocus(dy, true);
      else if (dx > 0) el('btnSetPlay').focus();
      else if (dx < 0) this.rowOf(this.selected)?.focus();
    });
    this.bus.on('input:padConfirm', () => {
      const a = document.activeElement;
      if (this.visible() && a instanceof HTMLButtonElement && this.screen.contains(a)) a.click();
    });
    this.bus.on('input:padBack', () => {
      if (this.visible()) this.back();
    });
    this.bus.on('screen:show', ({ screen }) => {
      if (screen !== 'setlist') {
        this.stopPreview();
        return;
      }
      for (const c of el('setDiffRow').children) c.classList.toggle('sel', (c as HTMLElement).dataset.diff === this.store.diff);
      // Wait for ScreenManager to unhide the screen before focusing (listener order is not guaranteed).
      requestAnimationFrame(() => {
        if (!this.screen.contains(document.activeElement)) this.rowOf(this.selected)?.focus();
      });
    });
  }

  private visible(): boolean {
    return !this.screen.classList.contains('hidden');
  }

  private rowOf(meta: BuiltinSongMeta): HTMLButtonElement | null {
    return this.list.querySelector<HTMLButtonElement>(`[data-song="${meta.id}"]`);
  }

  private renderList(): void {
    const span = (cls: string, text: string): HTMLSpanElement =>
      Object.assign(document.createElement('span'), { className: cls, textContent: text });
    let tier: SongTier | null = null;
    for (const song of BUILTIN_SONGS) {
      if (song.tier !== tier) {
        tier = song.tier;
        const label = Object.assign(document.createElement('div'), { className: 'setTier', textContent: TIER_LABEL[tier] });
        label.dataset.tier = tier;
        this.list.append(label);
      }
      const btn = document.createElement('button');
      btn.className = 'setSong';
      btn.dataset.song = song.id;
      btn.dataset.tier = song.tier;
      const starSpan = span('setStars', '');
      starSpan.append(...starIcons(song.stars));
      starSpan.setAttribute('aria-label', `${song.stars} of 3 stars`);
      btn.append(span('setTitle', song.title), span('setBand', song.artist), span('setBpm', `${song.bpm} BPM`), starSpan);
      // A mouse click on an unselected row only selects it; keyboard/pad clicks (detail 0) and a second click start it.
      let wasSelected = false;
      btn.addEventListener('pointerdown', () => (wasSelected = this.selected === song));
      btn.addEventListener('focus', () => this.select(song));
      btn.onclick = (e) => {
        if (this.selected !== song || (e.detail > 0 && !wasSelected)) this.select(song);
        else this.start();
      };
      this.list.append(btn);
    }
  }

  private moveFocus(dy: number, enterFromOutside = false): boolean {
    const songs = [...this.list.querySelectorAll<HTMLButtonElement>('.setSong')];
    const at = songs.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? (enterFromOutside ? this.rowOf(this.selected) : undefined) : songs[at + dy];
    if (!next) return false;
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
    return true;
  }

  private chart(meta: BuiltinSongMeta): Promise<SongChartFile | null> {
    let p = this.charts.get(meta.id);
    if (!p) {
      p = fetchSongChart(meta.chartUrl).catch(() => null);
      this.charts.set(meta.id, p);
    }
    return p;
  }

  private select(meta: BuiltinSongMeta): void {
    if (this.selected === meta && this.preview) return;
    this.selected = meta;
    for (const row of this.list.querySelectorAll('.setSong')) {
      row.setAttribute('aria-current', String((row as HTMLElement).dataset.song === meta.id));
    }
    el('setDetailTier').textContent = TIER_LABEL[meta.tier];
    el('setDetailTitle').textContent = meta.title;
    el('setDetailBand').textContent = meta.artist;
    el('setDetailStars').replaceChildren(...starIcons(meta.stars));
    el('setDetailStars').setAttribute('aria-label', `${meta.stars} of 3 stars`);
    el('setDetailMeta').textContent = `${meta.bpm} BPM`;
    el('setCassetteTitle').textContent = meta.title;
    el('setCassetteBand').textContent = meta.artist;
    el('setCassette').dataset.tier = meta.tier;
    el('setDetail').style.setProperty('--reel-dur', reelDuration(meta.bpm));
    void this.renderNotes();
    this.stopPreview();
    // Debounced so scrolling through the list does not fire a request per row.
    this.previewTimer = window.setTimeout(() => this.playPreview(meta), 250);
  }

  private async renderNotes(): Promise<void> {
    const meta = this.selected;
    const notesEl = el('setDetailNotes');
    notesEl.textContent = '…';
    const chart = await this.chart(meta);
    if (meta !== this.selected) return;
    if (!chart) {
      notesEl.textContent = 'Chart unavailable';
      return;
    }
    const notes = chart.difficulties[this.store.diff];
    const holds = notes.filter((n) => (n.d ?? 0) > 0).length;
    el('setDetailMeta').textContent = `${meta.bpm} BPM · ${mmss(chart.durationSec)}`;
    notesEl.textContent = `${notes.length} notes` + (holds ? ` · ${holds} holds` : '');
  }

  private playPreview(meta: BuiltinSongMeta): void {
    if (!this.visible() || meta !== this.selected) return;
    const a = new Audio(previewUrl(meta));
    a.loop = true;
    a.volume = this.store.volumeMusic;
    // Reels and EQ move only while sound actually plays (autoplay refusal or a 404 leave them still).
    a.addEventListener('playing', () => {
      if (this.preview === a) el('setDetail').classList.add('playing');
    });
    a.play().catch(() => {
      /* autoplay refused or file missing: the detail panel still works */
    });
    this.preview = a;
  }

  private stopPreview(): void {
    window.clearTimeout(this.previewTimer);
    this.preview?.pause();
    this.preview = null;
    el('setDetail').classList.remove('playing');
  }

  private start(): void {
    this.stopPreview();
    this.bus.emit('audio:uiClick');
    this.bus.emit('action:startBuiltinSong', { songId: this.selected.id });
  }

  private back(): void {
    this.bus.emit('audio:uiClick');
    this.bus.emit('screen:show', { screen: 'menu' });
  }
}
