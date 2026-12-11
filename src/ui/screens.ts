import type { DifficultyName, KeyScheme, QualityMode } from '../core/config';
import type { EventBus, ScreenId } from '../core/eventBus';
import { getLocale, t, type I18nKey } from '../core/i18n';
import type { GameState } from '../core/store';
import { pushLoadingStep } from './loadingSteps';
import { randomTip } from './tips';
import { resultRows } from './resultRows';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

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
  private loadSteps: string[] = [];

  constructor(private readonly store: GameState, private readonly bus: EventBus) {
    this.screens = {
      boot: el('bootScreen'),
      photo: el('photoScreen'),
      menu: el('menu'),
      setlist: el('setlistScreen'),
      options: el('optionsScreen'),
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

    bus.on('screen:show', ({ screen }) => {
      if (screen === 'loading') {
        this.loadSteps = [];
        this.renderLoadSteps();
        el('loadTip').textContent = randomTip();
      }
      this.show(screen);
    });
    bus.on('accessibility:updated', () => this.syncAccessibilityButtons());
    bus.on('volumes:updated', () => this.syncVolumeSliders());
    bus.on('action:applyCalibration', () => this.syncOffsetSlider());
    bus.on('loading:progress', ({ text, pct }) => {
      this.loadTxt.textContent = text;
      this.barFill.style.width = `${pct.toFixed(1)}%`;
      this.loadSteps = pushLoadingStep(this.loadSteps, text);
      this.renderLoadSteps();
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

  /** Previous steps read as done, the newest as active (same rows as the boot Soundcheck). */
  private renderLoadSteps(): void {
    const last = this.loadSteps.length - 1;
    el('loadSteps').replaceChildren(
      ...this.loadSteps.map((text, i) => {
        const li = document.createElement('li');
        li.textContent = text;
        li.dataset.status = i === last ? 'active' : 'done';
        return li;
      }),
    );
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
    if (S.scoreBreakdown) {
      const ids = ['rNotesPts', 'rHoldPts', 'rFlowCash', 'rFlowLost', 'rPeaks'];
      resultRows(S.scoreBreakdown).forEach(([, value], i) => (el(ids[i]).textContent = value));
    }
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

    el('btnDemo').onclick = () => {
      blurActiveButton();
      this.bus.emit('audio:uiClick');
      this.bus.emit('action:startDemo');
    };
    el('btnPick').onclick = () => fileInput.click();
    fileInput.onchange = () => {
      if (fileInput.files?.[0]) pickFile(fileInput.files[0]);
    };

    // The whole Open Mic poster is the drop target (ui-redesign spec §7.2)
    const drop = el('btnPick');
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
