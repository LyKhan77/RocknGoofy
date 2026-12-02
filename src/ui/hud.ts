import { LANE_COLORS } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

export class HudView {
  private readonly hud = el('hud');
  private readonly score = el('score');
  private readonly acc = el('acc');
  private readonly notesLeft = el('notesLeft');
  private readonly mult = el('mult');
  private readonly combo = el('combo');
  private readonly meter = el('meterFill');
  private readonly meterWrap = el('meterWrap');
  private readonly judge = el('judge');
  private readonly rage = el('rage');
  private readonly flash = el('flash');
  private readonly keyRow = el('keyRow');
  private readonly pauseTag = el('pauseTag');
  private readonly padTag = el('padTag');

  private caps: HTMLDivElement[] = [];
  private activeLaneHex: string[] = LANE_COLORS.map((c) => '#' + c.toString(16).padStart(6, '0'));
  private dirty = false;
  private pendingJudge: { text: string; color: string } | null = null;

  constructor(
    private readonly store: GameState,
    bus: EventBus,
    private readonly formatKey: (code: string | null | undefined) => string,
    private readonly onCapDown: (lane: number) => void,
    private readonly onCapUp: (lane: number) => void,
  ) {
    bus.on('hud:visible', ({ on }) => this.hud.classList.toggle('on', on));
    bus.on('hud:pause', ({ paused }) => this.pauseTag.classList.toggle('hidden', !paused));
    bus.on('hud:rage', ({ on }) => this.rage.classList.toggle('on', on));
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

  private buildCaps(keys: readonly string[]): void {
    this.keyRow.innerHTML = '';
    this.caps = keys.map((code, i) => {
      const d = document.createElement('div');
      d.className = 'keyCap';
      d.textContent = this.formatKey(code);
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
    if (this.store.flashAlpha > 0.002) {
      this.store.flashAlpha *= 0.82;
      this.flash.style.opacity = this.store.flashAlpha.toFixed(3);
    } else if (this.store.flashAlpha !== 0) {
      this.store.flashAlpha = 0;
      this.flash.style.opacity = '0';
    }

    if (this.pendingJudge) {
      const { text, color } = this.pendingJudge;
      this.judge.textContent = text;
      this.judge.style.color = color;
      this.judge.style.textShadow = `0 0 26px ${color},0 5px 0 #06090f`;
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
    this.score.textContent = S.score.toLocaleString('en-US');
    this.combo.textContent = String(S.combo);
    this.mult.textContent = S.mult + 'x';
    this.meter.style.height = S.meter + '%';
    this.meterWrap.classList.toggle('danger', S.meter < 25);
    const hits = S.counts.perfect + S.counts.great + S.counts.ok;
    const acc = S.judged
      ? Math.round(((S.counts.perfect + S.counts.great * 0.7 + S.counts.ok * 0.4) / S.judged) * 100)
      : 100;
    this.acc.textContent = acc + '%';
    this.notesLeft.textContent = `${hits} / ${S.totalNotes} notes`;
  }
}
