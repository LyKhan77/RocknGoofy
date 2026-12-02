import { LANE_COLORS } from '../core/config';
import type { EventBus } from '../core/eventBus';
import { t, type I18nKey } from '../core/i18n';
import type { GameState } from '../core/store';

const LANE_SHAPE_GLYPHS = ['●', '▲', '■', '◆', '★'] as const;

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

function dialZoneKey(dial: number, overdrive: boolean): I18nKey {
  if (overdrive || dial >= 10) return 'dial.zone.overdrive';
  if (dial >= 7) return 'dial.zone.hot';
  if (dial >= 3) return 'dial.zone.warm';
  return 'dial.zone.cold';
}

export class HudView {
  private readonly hud = el('hud');
  private readonly hudSub = el('hudSub');
  private readonly score = el('score');
  private readonly acc = el('acc');
  private readonly notesLeft = el('notesLeft');
  private readonly mult = el('mult');
  private readonly combo = el('combo');
  private readonly comboBox = el('comboBox');
  private readonly ampDialWrap = el('ampDialWrap');
  private readonly dialNeedleGroup = el('dialNeedleGroup');
  private readonly dialVal = el('dialVal');
  private readonly dialZoneTag = el('dialZoneTag');
  private readonly crowdStageBadge = el('crowdStageBadge');
  private readonly subtitleBar = el('subtitleBar');
  private readonly judge = el('judge');
  private readonly rage = el('rage');
  private readonly flash = el('flash');
  private readonly keyRow = el('keyRow');
  private readonly pauseTag = el('pauseTag');
  private readonly padTag = el('padTag');

  private caps: HTMLDivElement[] = [];
  private activeLaneHex: string[] = LANE_COLORS.map((c) => '#' + c.toString(16).padStart(6, '0'));
  private dirty = false;
  private displayedScore = 0;
  private subtitleTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingJudge: { text: string; color: string } | null = null;

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly formatKey: (code: string | null | undefined) => string,
    private readonly onCapDown: (lane: number) => void,
    private readonly onCapUp: (lane: number) => void,
  ) {
    el('btnResume').onclick = (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.bus.emit('action:togglePause');
    };
    el('btnPauseRestart').onclick = (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.bus.emit('action:restart');
    };
    el('btnPauseMenu').onclick = (e) => {
      (e.currentTarget as HTMLButtonElement).blur();
      this.bus.emit('action:toMenu');
    };

    bus.on('hud:visible', ({ on }) => {
      this.hud.classList.toggle('on', on);
      if (on) {
        this.hudSub.textContent = this.store.songSubtitle;
        this.displayedScore = this.store.score;
        this.dirty = true;
      } else {
        this.hideSubtitle();
      }
    });
    bus.on('hud:pause', ({ paused }) => this.pauseTag.classList.toggle('hidden', !paused));
    bus.on('hud:rage', ({ on }) => this.rage.classList.toggle('on', on));
    bus.on('hud:overdrive', ({ on }) => {
      this.rage.classList.toggle('overdrive', on);
      this.comboBox.classList.toggle('overdrive', on);
      this.ampDialWrap.classList.toggle('overdrive', on);
      this.dirty = true;
    });
    bus.on('hud:ampBlown', ({ on }) => {
      this.ampDialWrap.classList.toggle('blown', on);
    });
    bus.on('hud:subtitle', ({ text }) => this.showSubtitle(text));
    bus.on('accessibility:updated', () => {
      this.subtitleBar.classList.toggle('large', this.store.subtitleSize === 'large');
      if (!this.store.subtitles) this.hideSubtitle();
      this.dirty = true;
    });
    bus.on('hud:dirty', () => {
      this.dirty = true;
    });
    bus.on('hud:judge', (j) => {
      this.pendingJudge = j;
    });
    bus.on('input:laneDown', ({ lane }) => this.caps[lane]?.classList.add('down'));
    bus.on('input:laneUp', ({ lane }) => this.caps[lane]?.classList.remove('down'));
    bus.on('input:bindsChanged', ({ keys }) => this.buildCaps(keys));
    bus.on('neckSkin:updated', ({ laneColors }) => {
      this.activeLaneHex = [...laneColors];
      for (let i = 0; i < this.caps.length; i++) {
        const hex = this.activeLaneHex[i];
        if (hex) {
          this.caps[i].style.borderColor = hex;
          this.caps[i].style.color = hex;
        }
      }
    });
    bus.on('input:padBadge', ({ name }) => {
      if (!name) {
        this.padTag.classList.remove('on');
        return;
      }
      this.padTag.innerHTML = 'Controller ready &mdash; <b>' + name + '</b>';
      this.padTag.classList.add('on');
    });
  }

  private showSubtitle(text: string): void {
    if (!this.store.subtitles || !text) return;
    this.subtitleBar.textContent = text;
    this.subtitleBar.classList.toggle('large', this.store.subtitleSize === 'large');
    this.subtitleBar.classList.add('show');
    if (this.subtitleTimer) clearTimeout(this.subtitleTimer);
    this.subtitleTimer = setTimeout(() => {
      this.subtitleBar.classList.remove('show');
      this.subtitleTimer = null;
    }, 3200);
  }

  private hideSubtitle(): void {
    if (this.subtitleTimer) {
      clearTimeout(this.subtitleTimer);
      this.subtitleTimer = null;
    }
    this.subtitleBar.classList.remove('show');
  }

  private buildCaps(keys: readonly string[]): void {
    this.keyRow.innerHTML = '';
    this.caps = keys.map((code, i) => {
      const d = document.createElement('div');
      d.className = 'keyCap';
      const keySpan = document.createElement('span');
      keySpan.textContent = this.formatKey(code);
      const glyphSpan = document.createElement('span');
      glyphSpan.className = 'shapeGlyph';
      glyphSpan.textContent = LANE_SHAPE_GLYPHS[i] ?? '●';
      d.append(keySpan, glyphSpan);

      const hex = this.activeLaneHex[i] ?? '#' + LANE_COLORS[i].toString(16).padStart(6, '0');
      d.style.borderColor = hex;
      d.style.color = hex;
      d.style.pointerEvents = 'auto';

      let capHeld = false;
      const down = (ev: Event): void => {
        ev.preventDefault();
        if (capHeld) return;
        capHeld = true;
        this.onCapDown(i);
      };
      const up = (ev: Event): void => {
        ev.preventDefault();
        if (!capHeld) return;
        capHeld = false;
        this.onCapUp(i);
      };
      d.addEventListener('touchstart', down, { passive: false });
      d.addEventListener('touchend', up, { passive: false });
      d.addEventListener('touchcancel', up, { passive: false });
      d.addEventListener('mousedown', down);
      d.addEventListener('mouseup', up);
      d.addEventListener('mouseleave', up);

      this.keyRow.appendChild(d);
      return d;
    });
  }

  flush(): void {
    if (this.store.reduceFlashing) {
      if (this.store.flashAlpha !== 0) {
        this.store.flashAlpha = 0;
        this.flash.style.opacity = '0';
      }
    } else if (this.store.flashAlpha > 0.002) {
      this.store.flashAlpha *= 0.82;
      this.flash.style.opacity = this.store.flashAlpha.toFixed(3);
    } else if (this.store.flashAlpha !== 0) {
      this.store.flashAlpha = 0;
      this.flash.style.opacity = '0';
    }

    // Smooth score count-up tween (no jarring value teleport)
    if (this.displayedScore !== this.store.score) {
      const diff = this.store.score - this.displayedScore;
      this.displayedScore =
        Math.abs(diff) <= 8 ? this.store.score : this.displayedScore + Math.round(diff * 0.35);
      this.score.textContent = this.displayedScore.toLocaleString('en-US');
    }

    if (this.pendingJudge) {
      const { text, color } = this.pendingJudge;
      this.judge.textContent = text;
      this.judge.style.color = color;
      this.judge.style.textShadow = `5px 5px 0 #000000, 0 0 22px ${color}`;
      this.judge.classList.remove('pop');
      void this.judge.offsetWidth;
      this.judge.classList.add('pop');
      this.pendingJudge = null;
    }

    if (this.dirty) {
      this.renderStats();
      this.dirty = false;
    }
  }

  private renderStats(): void {
    const S = this.store;
    this.combo.textContent = String(S.combo);
    this.mult.textContent = S.overdrive ? `${S.mult}x ⚡` : `${S.mult}x`;

    // Amp-to-11 Analog Dial (-90deg at 0 -> +90deg at 11)
    const angleDeg = -90 + (S.dial / 11) * 180;
    this.dialNeedleGroup.style.transform = `rotate(${angleDeg.toFixed(1)}deg)`;
    this.dialVal.textContent = S.dial.toFixed(1);
    this.dialZoneTag.textContent = t(dialZoneKey(S.dial, S.overdrive));
    this.crowdStageBadge.textContent = t(`crowd.${S.crowdStage}` as I18nKey);

    this.ampDialWrap.classList.toggle('danger', S.dial < 3);
    this.ampDialWrap.classList.toggle('hot', S.dial >= 7 && !S.overdrive);
    this.ampDialWrap.classList.toggle('overdrive', S.overdrive);

    const hits = S.counts.perfect + S.counts.great + S.counts.ok;
    const acc = S.judged
      ? Math.round(((S.counts.perfect + S.counts.great * 0.7 + S.counts.ok * 0.4) / S.judged) * 100)
      : 100;
    this.acc.textContent = acc + '%';
    this.notesLeft.textContent = `${hits} / ${S.totalNotes} notes`;
  }
}
