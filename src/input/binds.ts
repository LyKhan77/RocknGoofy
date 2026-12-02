import {
  KEY_PRESETS,
  PAD_AXIS,
  PAD_PRESETS,
  type KeyScheme,
  type PadPreset,
} from '../core/config';
import type { EventBus } from '../core/eventBus';

const STORAGE_KEY = 'rockgoofy.binds.v1';

const KEY_LABELS: Record<string, string> = {
  Space: '␣',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ShiftLeft: 'L SHIFT',
  ShiftRight: 'R SHIFT',
  ControlLeft: 'L CTRL',
  ControlRight: 'R CTRL',
  AltLeft: 'L ALT',
  AltRight: 'R ALT',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  Enter: 'ENTER',
  Tab: 'TAB',
  Backspace: 'BKSP',
};

export function formatKeyLabel(code: string | null | undefined): string {
  if (!code) return '—';
  if (KEY_LABELS[code]) return KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  return code.toUpperCase();
}

export function formatPadLabel(slot: number | null | undefined): string {
  if (slot === null || slot === undefined) return '—';
  if (slot >= PAD_AXIS) return ['STICK ↑', 'STICK ↓', 'STICK ←', 'STICK →'][slot - PAD_AXIS] ?? '—';
  return 'BTN ' + slot;
}

export class BindingsManager {
  keys: string[] = [...KEY_PRESETS.ergo];
  pads: (number | null)[] = [...PAD_PRESETS.frets];
  armed: number | null = null;
  keyMap: Record<string, number> = {};
  padMap: Record<number, number> = {};

  constructor(private readonly bus: EventBus) {
    this.bus.on('action:applyPreset', ({ preset }) => this.preset(preset));
    this.bus.on('action:armBind', ({ lane }) => this.arm(lane));
    this.bus.on('action:cancelBind', () => this.cancel());
  }

  load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const o = JSON.parse(raw) as { keys?: unknown; pads?: unknown };
        if (Array.isArray(o.keys) && o.keys.length === 5) this.keys = o.keys.map(String);
        if (Array.isArray(o.pads) && o.pads.length === 5) {
          this.pads = o.pads.map((v) => (typeof v === 'number' ? v : null));
        }
      }
    } catch {
      /* private mode: defaults stand */
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ keys: this.keys, pads: this.pads }));
    } catch {
      /* non-fatal */
    }
  }

  apply(): void {
    this.keyMap = {};
    for (let i = 0; i < 5; i++) if (this.keys[i]) this.keyMap[this.keys[i]] = i;

    this.padMap = {};
    for (let i = 0; i < 5; i++) {
      const slot = this.pads[i];
      if (slot !== null && slot !== undefined) this.padMap[slot] = i;
    }

    this.save();
    this.emitChanged();
  }

  private emitChanged(): void {
    this.bus.emit('input:bindsChanged', {
      keys: this.keys,
      pads: this.pads,
      armed: this.armed,
    });
  }

  arm(lane: number): void {
    this.armed = lane;
    this.emitChanged();
  }

  cancel(): void {
    this.armed = null;
    this.emitChanged();
  }

  takeKey(code: string): void {
    const lane = this.armed;
    if (lane === null) return;
    const old = this.keys[lane];
    for (let i = 0; i < 5; i++) if (this.keys[i] === code && i !== lane) this.keys[i] = old;
    this.keys[lane] = code;
    this.armed = null;
    this.apply();
  }

  takePad(slot: number): void {
    const lane = this.armed;
    if (lane === null) return;
    const old = this.pads[lane];
    for (let i = 0; i < 5; i++) if (this.pads[i] === slot && i !== lane) this.pads[i] = old;
    this.pads[lane] = slot;
    this.armed = null;
    this.apply();
  }

  preset(which: KeyScheme | PadPreset): void {
    if (which in KEY_PRESETS) this.keys = [...KEY_PRESETS[which as KeyScheme]];
    if (which in PAD_PRESETS) this.pads = [...PAD_PRESETS[which as PadPreset]];
    this.apply();
  }
}
