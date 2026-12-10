import { BUILTIN_SONGS, type SongTier } from '../audio/songCatalog';
import type { DifficultyName, KeyScheme, QualityMode } from '../core/config';
import type { EventBus, ScreenId } from '../core/eventBus';
import { getLocale, t, type I18nKey } from '../core/i18n';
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

function blurActiveButton(): void {
  if (document.activeElement instanceof HTMLButtonElement) {
    document.activeElement.blur();
  }
}

export class ScreenManager {
  private readonly screens: Record<Exclude<ScreenId, null>, HTMLElement>;
  private readonly barFill = el('barFill');
  private readonly loadTxt = el('loadTxt');
  private readonly fileNameEl = el('filename');

  constructor(private readonly store: GameState, private readonly bus: EventBus) {
    this.screens = {
      photo: el('photoScreen'),
      menu: el('menu'),
      loading: el('loading'),
      result: el('result'),
      pad: el('padScreen'),
      band: el('bandScreen'),
      creator: el('creatorScreen'),
      gear: el('gearScreen'),
      calibration: el('calibrationScreen'),
      credits: el('creditsScreen'),
    };

    this.bindMenuEvents();
    this.syncAccessibilityButtons();
    this.syncVolumeSliders();
    this.syncOffsetSlider();

    bus.on('screen:show', ({ screen }) => this.show(screen));
    bus.on('accessibility:updated', () => this.syncAccessibilityButtons());
    bus.on('volumes:updated', () => this.syncVolumeSliders());
    bus.on('action:applyCalibration', () => this.syncOffsetSlider());
    bus.on('loading:progress', ({ text, pct }) => {
      this.loadTxt.textContent = text;
      this.barFill.style.width = `${pct.toFixed(1)}%`;
    });
    bus.on('result:show', ({ title, color, shadow, subtitle, grade, picksEarned, peakCrowdStage }) => {
      const resTitle = el('resTitle');
      resTitle.textContent = title;
      resTitle.style.color = color;
      resTitle.style.textShadow = shadow;
      el('resSub').textContent = subtitle;
      this.fillResults(grade, picksEarned, peakCrowdStage);
    });
  }

  private show(screen: ScreenId): void {
    blurActiveButton();
    for (const node of Object.values(this.screens)) node.classList.add('hidden');
    if (screen) this.screens[screen].classList.remove('hidden');
  }

  private fillResults(grade?: string, picksEarned?: number, peakCrowdStage?: 1 | 2 | 3 | 4 | 5): void {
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
    const stage = peakCrowdStage ?? S.peakCrowdStage;
    el('rCrowd').textContent = t(`crowd.${stage}` as I18nKey);
    if (grade !== undefined) el('rGrade').textContent = grade;
    if (picksEarned !== undefined) el('rPicks').textContent = `+${picksEarned}`;
  }

  private syncAccessibilityButtons(): void {
    const S = this.store;
    const flashBtn = el('btnReduceFlash');
    flashBtn.textContent = `Reduce Flashing: ${S.reduceFlashing ? 'On (≤3Hz)' : 'Off'}`;
    flashBtn.classList.toggle('sel', S.reduceFlashing);
    flashBtn.setAttribute('aria-pressed', String(S.reduceFlashing));

    const shakeBtn = el('btnReduceShake');
    shakeBtn.textContent = `Reduce Shake: ${S.reduceShake ? 'On' : 'Off'}`;
    shakeBtn.classList.toggle('sel', S.reduceShake);
    shakeBtn.setAttribute('aria-pressed', String(S.reduceShake));

    const subBtn = el('btnSubtitles');
    const subState = !S.subtitles ? 'Off' : S.subtitleSize === 'large' ? 'Large' : 'Normal';
    subBtn.textContent = `Subtitles: ${subState}`;
    subBtn.classList.toggle('sel', S.subtitles);

    const locBtn = el('btnLocale');
    const loc = getLocale();
    locBtn.textContent = `Lang: ${loc.toUpperCase()}`;

    // Sync localized Photosensitivity Warning screen copy
    el('photoTitle').textContent = `⚡ ${t('photo.title')}`;
    el('photoBody').textContent = t('photo.body');
    el('photoNote').textContent = t('photo.note');
    el('btnPhotoOk').textContent = t('photo.btnRock');
    el('btnPhotoSafe').textContent = t('photo.btnSafe');
  }

  private syncVolumeSliders(): void {
    const S = this.store;
    (el('volMusic') as HTMLInputElement).value = String(Math.round(S.volumeMusic * 100));
    (el('volSfx') as HTMLInputElement).value = String(Math.round(S.volumeSfx * 100));
    (el('volVoice') as HTMLInputElement).value = String(Math.round(S.volumeVoice * 100));
  }

  private syncOffsetSlider(): void {
    const ms = Math.round(this.store.syncOffset * 1000);
    (el('offset') as HTMLInputElement).value = String(ms);
    el('offsetVal').textContent = `${ms} ms`;
  }

  /** Setlist rows grouped by tier; arrows / D-pad walk the list, A starts the focused song (setlist spec §6.3). */
  private renderSetlist(): void {
    const root = el('setlist');
    const span = (cls: string, text: string): HTMLSpanElement => {
      const node = document.createElement('span');
      node.className = cls;
      node.textContent = text;
      return node;
    };
    let tier: SongTier | null = null;
    for (const song of BUILTIN_SONGS) {
      if (song.tier !== tier) {
        tier = song.tier;
        root.append(Object.assign(document.createElement('div'), { className: 'setTier', textContent: TIER_LABEL[tier] }));
      }
      const btn = document.createElement('button');
      btn.className = 'setSong';
      btn.dataset.song = song.id;
      const stars = span('setStars', '★'.repeat(song.stars) + '☆'.repeat(3 - song.stars));
      stars.setAttribute('aria-label', `${song.stars} of 3 stars`);
      btn.append(span('setTitle', song.title), span('setBpm', `${song.bpm} BPM`), span('setBand', song.artist), stars);
      btn.onclick = () => {
        blurActiveButton();
        this.bus.emit('audio:uiClick');
        this.bus.emit('action:startBuiltinSong', { songId: song.id });
      };
      root.append(btn);
    }
    root.addEventListener('keydown', (e) => {
      if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && this.moveSetlistFocus(e.code === 'ArrowDown' ? 1 : -1)) {
        e.preventDefault();
      }
    });
    const menuOpen = (): boolean => !this.screens.menu.classList.contains('hidden');
    this.bus.on('input:padNav', ({ dy }) => {
      if (dy && menuOpen()) this.moveSetlistFocus(dy, true);
    });
    this.bus.on('input:padConfirm', () => {
      const a = document.activeElement;
      if (menuOpen() && a instanceof HTMLButtonElement && a.classList.contains('setSong')) a.click();
    });
  }

  /** Step focus through the setlist. From outside it, a gamepad step enters at the first song. */
  private moveSetlistFocus(dy: number, enterFromOutside = false): boolean {
    const songs = [...el('setlist').querySelectorAll<HTMLButtonElement>('.setSong')];
    const at = songs.indexOf(document.activeElement as HTMLButtonElement);
    const next = at < 0 ? (enterFromOutside ? songs[0] : undefined) : songs[at + dy];
    if (!next) return false;
    next.focus();
    next.scrollIntoView({ block: 'nearest' });
    return true;
  }

  private bindMenuEvents(): void {
    // First-run Photosensitivity Warning actions
    el('btnPhotoOk').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:ackPhoto', { enableSafeMode: false });
    };
    el('btnPhotoSafe').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:ackPhoto', { enableSafeMode: true });
    };

    const fileInput = el('file') as HTMLInputElement;
    const pickFile = (file: File): void => {
      this.fileNameEl.textContent = '▸ ' + file.name + ' (AUTO-GENERATED CHART · LOCAL ONLY)';
      this.bus.emit('action:loadFile', { file });
    };

    this.renderSetlist();
    el('btnDemo').onclick = () => {
      blurActiveButton();
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:startDemo');
    };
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
      b.blur();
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
      b.blur();
      this.bus.emit('action:setQualityMode', { mode: b.dataset.qual as QualityMode });
      syncQualButtons();
    };

    const schemeRow = el('schemeRow');
    schemeRow.onclick = (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b || !b.dataset.scheme) return;
      b.blur();
      this.bus.emit('action:setScheme', { scheme: b.dataset.scheme as KeyScheme });
      [...schemeRow.children].forEach((c) => c.classList.toggle('sel', c === b));
    };

    // Accessibility toggles
    el('btnReduceFlash').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:setAccessibility', { reduceFlashing: !this.store.reduceFlashing });
    };
    el('btnReduceShake').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:setAccessibility', { reduceShake: !this.store.reduceShake });
    };
    el('btnSubtitles').onclick = () => {
      blurActiveButton();
      if (!this.store.subtitles) {
        this.bus.emit('action:setAccessibility', { subtitles: true, subtitleSize: 'normal' });
      } else if (this.store.subtitleSize === 'normal') {
        this.bus.emit('action:setAccessibility', { subtitles: true, subtitleSize: 'large' });
      } else {
        this.bus.emit('action:setAccessibility', { subtitles: false, subtitleSize: 'normal' });
      }
    };
    el('btnLocale').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:setAccessibility', { locale: getLocale() === 'en' ? 'id' : 'en' });
    };

    const offset = el('offset') as HTMLInputElement;
    offset.oninput = () => {
      this.bus.emit('action:setSyncOffset', { seconds: Number(offset.value) / 1000 });
      el('offsetVal').textContent = offset.value + ' ms';
    };

    const volMusic = el('volMusic') as HTMLInputElement;
    volMusic.oninput = () => this.bus.emit('action:setVolumes', { music: Number(volMusic.value) / 100 });
    const volSfx = el('volSfx') as HTMLInputElement;
    volSfx.oninput = () => this.bus.emit('action:setVolumes', { sfx: Number(volSfx.value) / 100 });
    const volVoice = el('volVoice') as HTMLInputElement;
    volVoice.oninput = () => this.bus.emit('action:setVolumes', { voice: Number(volVoice.value) / 100 });

    el('btnBand').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:openBand');
    };
    el('btnGear').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:openGear');
    };
    el('btnTutorial').onclick = () => {
      blurActiveButton();
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:startTutorial');
    };
    el('btnCalibrate').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:openCalibration');
    };
    el('btnCredits').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:openCredits');
    };
    el('btnResGear').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:openGear');
    };
    el('btnAgain').onclick = () => {
      blurActiveButton();
      this.bus.emit('action:restart');
    };
    el('btnMenu').onclick = () => this.bus.emit('action:toMenu');
  }
}
