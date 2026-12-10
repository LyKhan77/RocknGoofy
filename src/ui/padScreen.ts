import { LANE_COLORS, PAD_AXIS, type KeyScheme, type PadPreset } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';

export interface PadTelemetryView {
  pads: Gamepad[];
  liveSlots: Uint8Array;
  refs: readonly number[];
  padMap: Readonly<Record<number, number>>;
}

interface SlotDom {
  root: HTMLDivElement;
  who: HTMLElement;
  meta: HTMLElement;
}

interface BindRowDom {
  root: HTMLDivElement;
  key: HTMLElement;
  pad: HTMLElement;
  btn: HTMLButtonElement;
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

export class PadScreenView {
  private readonly SLOTS = 4;
  private timer: number | null = null;
  private readonly slots: SlotDom[] = [];
  private readonly pills: HTMLDivElement[] = [];
  private readonly rows: BindRowDom[] = [];
  private readonly cells: HTMLDivElement[] = [];
  private latestBinds: {
    keys: readonly string[];
    pads: readonly (number | null)[];
    armed: number | null;
  } = { keys: [], pads: [], armed: null };

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly readTelemetry: () => PadTelemetryView,
    private readonly formatKey: (code: string | null | undefined) => string,
    private readonly formatPad: (slot: number | null | undefined) => string,
  ) {
    this.buildDom();

    bus.on('action:showPadScreen', () => this.show());
    bus.on('action:hidePadScreen', () => this.hide());
    bus.on('input:bindsChanged', (state) => {
      this.latestBinds = state;
      this.refreshBinds();
      for (let i = 0; i < this.pills.length; i++) {
        this.pills[i].innerHTML = `L${i + 1}<small>${this.formatKey(state.keys[i])}</small>`;
      }
    });
    bus.on('input:rumbleResult', ({ text }) => {
      const b = el('padRumble');
      b.textContent = text;
      window.setTimeout(() => {
        b.textContent = 'Test Rumble';
      }, 1200);
    });
  }

  private buildDom(): void {
    const slotWrap = el('padSlots');
    for (let i = 0; i < this.SLOTS; i++) {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML =
        `<span class="dot"></span><span class="num">P${i + 1}</span>` +
        `<span class="who">Empty</span><span class="meta"></span>`;
      slotWrap.appendChild(d);
      this.slots.push({
        root: d,
        who: d.querySelector('.who') as HTMLElement,
        meta: d.querySelector('.meta') as HTMLElement,
      });
    }

    const laneWrap = el('padLanes');
    for (let i = 0; i < 5; i++) {
      const hex = '#' + LANE_COLORS[i].toString(16).padStart(6, '0');
      const d = document.createElement('div');
      d.className = 'lanePill';
      d.style.borderColor = hex;
      d.style.color = hex;
      d.innerHTML = `L${i + 1}<small>—</small>`;
      laneWrap.appendChild(d);
      this.pills.push(d);
    }

    const bindWrap = el('bindRows');
    for (let i = 0; i < 5; i++) {
      const hex = '#' + LANE_COLORS[i].toString(16).padStart(6, '0');
      const row = document.createElement('div');
      row.className = 'bindRow';
      row.innerHTML =
        `<span class="lane" style="color:${hex}">L${i + 1}</span>` +
        `<span class="chip key"></span><span class="chip pad"></span><button>Rebind</button>`;
      const btn = row.querySelector('button') as HTMLButtonElement;
      btn.onclick = () => {
        if (this.latestBinds.armed === i) this.bus.emit('action:cancelBind');
        else this.bus.emit('action:armBind', { lane: i });
      };
      bindWrap.appendChild(row);
      this.rows.push({
        root: row,
        key: row.querySelector('.key') as HTMLElement,
        pad: row.querySelector('.pad') as HTMLElement,
        btn,
      });
    }

    el('btnPad').onclick = () => this.bus.emit('action:showPadScreen');
    el('padDone').onclick = () => this.bus.emit('action:hidePadScreen');
    el('padRumble').onclick = () => this.bus.emit('action:testRumble');

    const padScreen = el('padScreen');
    for (const b of padScreen.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      b.onclick = () => {
        if (b.dataset.preset) {
          this.bus.emit('action:applyPreset', {
            preset: b.dataset.preset as KeyScheme | PadPreset,
          });
        }
      };
    }

    el('padMap').innerHTML =
      'Hit <b>Rebind</b> on a lane, then press the key or controller button you want &mdash; ' +
      'it binds immediately. Taking an input already used by another lane frees it there. ' +
      '<kbd>Esc</kbd> cancels.<br>' +
      'Stick and d-pad directions bind like buttons. <b>Start</b> plays the demo from the menu, ' +
      'pauses in a song, retries on the summary. Bindings are saved in this browser.<br>' +
      'Binding a lane to <kbd>R</kbd> shadows the restart shortcut &mdash; the Encore button still works. ' +
      '<kbd>Esc</kbd> stays reserved for pause and cancel.';
  }

  private show(): void {
    this.store.padScreenVisible = true;
    this.bus.emit('screen:show', { screen: 'pad' });
    if (this.timer === null) this.timer = window.setInterval(() => this.refresh(), 50);
    this.refresh();
  }

  private hide(): void {
    this.store.padScreenVisible = false;
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.bus.emit('screen:show', { screen: 'options' });
  }

  private refreshBinds(): void {
    const { keys, pads, armed } = this.latestBinds;
    for (let i = 0; i < this.rows.length; i++) {
      const r = this.rows[i];
      const arming = armed === i;
      const k = keys[i];
      const pd = pads[i];
      r.root.classList.toggle('arming', arming);
      r.btn.textContent = arming ? 'Listening' : 'Rebind';
      if (arming) {
        r.key.innerHTML = '<span class="tag">Key</span>Press any key&hellip;';
        r.pad.innerHTML = '<span class="tag">Pad</span>or any button&hellip;';
        r.key.classList.remove('none');
        r.pad.classList.remove('none');
      } else {
        r.key.innerHTML = '<span class="tag">Key</span>' + this.formatKey(k);
        r.pad.innerHTML = '<span class="tag">Pad</span>' + this.formatPad(pd);
        r.key.classList.toggle('none', !k);
        r.pad.classList.toggle('none', pd === null || pd === undefined);
      }
    }
  }

  private refresh(): void {
    const { pads, liveSlots, refs, padMap } = this.readTelemetry();

    for (let i = 0; i < this.SLOTS; i++) {
      const s = this.slots[i];
      const pad = pads[i];
      if (pad) {
        s.root.classList.add('live');
        s.who.textContent = String(pad.id).replace(/\s*\([^)]*\)\s*$/, '').trim() || 'Gamepad';
        s.meta.textContent =
          (pad.mapping === 'standard' ? 'STANDARD' : 'RAW') +
          ` \u00b7 ${pad.buttons.length} BTN \u00b7 ${pad.axes.length} AXIS`;
      } else {
        s.root.classList.remove('live');
        s.who.textContent = 'Empty';
        s.meta.textContent = '';
      }
    }

    el('padPrompt').innerHTML =
      this.latestBinds.armed !== null
        ? `<b>Listening for lane ${this.latestBinds.armed + 1}</b> &mdash; press the key or button you want. Esc cancels.`
        : pads.length
          ? 'Ready. Press your inputs &mdash; the lanes below light up. Wrong lane lighting up? Rebind it in Input Bindings.'
          : 'No controller detected &mdash; plug one in and <b>press any button on it</b>. Browsers hide gamepads until a button is pressed.';

    for (let i = 0; i < 5; i++) {
      const lit = this.store.held[i] || refs[i] > 0;
      this.pills[i].classList.toggle('lit', !!lit);
      this.pills[i].style.background = lit ? this.pills[i].style.color : 'rgba(6,10,17,.6)';
    }

    const pad = pads[0];
    const btnCount = pad ? Math.min(pad.buttons.length, 24) : 0;
    const wrap = el('padRaw');
    const total = pad ? btnCount + 4 : 0;
    while (this.cells.length < total) {
      const c = document.createElement('div');
      c.className = 'btnCell';
      wrap.appendChild(c);
      this.cells.push(c);
    }
    for (let i = 0; i < this.cells.length; i++) {
      const c = this.cells[i];
      if (i >= total) {
        c.style.display = 'none';
        continue;
      }
      c.style.display = '';
      const slot = i < btnCount ? i : PAD_AXIS + (i - btnCount);
      const name = i < btnCount ? String(slot) : ['\u2191', '\u2193', '\u2190', '\u2192'][i - btnCount];
      const lane = padMap[slot];
      c.textContent = lane !== undefined ? `${name}\u2192${lane + 1}` : name;
      c.classList.toggle('lit', !!liveSlots[slot]);
      c.classList.toggle('mapped', lane !== undefined);
    }

    let ax = '';
    if (pad) {
      for (let i = 0; i < pad.axes.length; i++) {
        ax += `AXIS ${i}: ${pad.axes[i].toFixed(2).padStart(5, ' ')}   `;
      }
    }
    el('padAxes').textContent = ax;
  }
}
