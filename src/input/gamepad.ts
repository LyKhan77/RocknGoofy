import { PAD_AXIS, PAD_SLOTS, SPECIAL_PAD_BUTTON } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import type { BindingsManager } from './binds';
import type { InputRouter } from './keyboard';

export interface PadTelemetry {
  pads: Gamepad[];
  liveSlots: Uint8Array;
  refs: readonly number[];
  padMap: Readonly<Record<number, number>>;
}

export class GamepadManager {
  private readonly START = 9;
  private readonly prev = new Uint8Array(PAD_SLOTS);
  private readonly now_ = new Uint8Array(PAD_SLOTS);
  private readonly refs = [0, 0, 0, 0, 0];
  private timer: number | null = null;
  private connected = false;

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly binds: BindingsManager,
    private readonly input: InputRouter,
  ) {
    this.bus.on('action:testRumble', () => this.rumble());
  }

  init(): void {
    if (!navigator.getGamepads) return;
    window.addEventListener('gamepadconnected', (e) => {
      this.connected = true;
      const first = this.list()[0];
      this.emitBadge(e.gamepad?.id || first?.id || 'Gamepad');
      this.start();
    });
    window.addEventListener('gamepaddisconnected', () => {
      if (this.list().length) return;
      this.connected = false;
      this.stop();
      this.emitBadge(null);
    });
    this.detect();
    window.setInterval(() => this.detect(), 500);
  }

  list(): Gamepad[] {
    const out: Gamepad[] = [];
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p) out.push(p);
    }
    return out;
  }

  detect(): Gamepad[] {
    const pads = this.list();
    if (pads.length && !this.connected) {
      this.connected = true;
      this.emitBadge(pads[0].id);
      this.start();
    } else if (!pads.length && this.connected) {
      this.connected = false;
      this.stop();
      this.emitBadge(null);
    }
    return pads;
  }

  private start(): void {
    // shortcut: 4 ms poll while pad connected matches baseline precision; gate on phase if battery matters
    if (this.timer === null) this.timer = window.setInterval(() => this.poll(), 4);
  }

  private stop(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.clear();
  }

  private emitBadge(id: string | null): void {
    const name = id ? String(id).replace(/\s*\([^)]*\)\s*$/, '').trim().slice(0, 38) : null;
    this.bus.emit('input:padBadge', { name });
  }

  private snapshot(dst: Uint8Array): number {
    dst.fill(0);
    const pads = this.list();
    for (const pad of pads) {
      const b = pad.buttons;
      for (let i = 0; i < b.length && i < 24; i++) {
        const btn = b[i];
        if (btn && (btn.pressed || btn.value > 0.5)) dst[i] = 1;
      }
      const ax = pad.axes;
      if (ax && ax.length >= 2) {
        if (ax[1] < -0.6) dst[PAD_AXIS] = 1;
        if (ax[1] > 0.6) dst[PAD_AXIS + 1] = 1;
        if (ax[0] < -0.6) dst[PAD_AXIS + 2] = 1;
        if (ax[0] > 0.6) dst[PAD_AXIS + 3] = 1;
      }
    }
    return pads.length;
  }

  clear(): void {
    this.snapshot(this.prev);
    for (let i = 0; i < 5; i++) this.refs[i] = 0;
  }

  poll(): void {
    const now = this.now_;
    if (!this.snapshot(now)) return;

    for (let i = 0; i < PAD_SLOTS; i++) {
      if (now[i] === this.prev[i]) continue;
      this.prev[i] = now[i];

      if (this.binds.armed !== null) {
        if (now[i] && i !== this.START) this.binds.takePad(i);
        continue;
      }
      if (i === this.START) {
        if (now[i]) this.startButton();
        continue;
      }
      // Standard-mapping bumpers switch Character Creator tabs while not playing (lane binds stay untouched)
      if (now[i] && (i === 4 || i === 5) && this.store.phase !== 'play') {
        this.bus.emit('input:padShoulder', { dir: i === 4 ? -1 : 1 });
      }
      // Standard-mapping D-pad (12 up, 13 down, 14 left, 15 right) and A (0) drive menu grids outside play
      if (now[i] && i >= 12 && i <= 15 && this.store.phase !== 'play') {
        this.bus.emit('input:padNav', { dx: i === 14 ? -1 : i === 15 ? 1 : 0, dy: i === 12 ? -1 : i === 13 ? 1 : 0 });
      }
      if (now[i] && i === 0 && this.store.phase !== 'play') this.bus.emit('input:padConfirm');
      if (now[i] && i === 1 && this.store.phase !== 'play') this.bus.emit('input:padBack');
      if (now[i] && i === SPECIAL_PAD_BUTTON && this.store.phase === 'play') this.bus.emit('input:special');
      const lane = this.binds.padMap[i];
      if (lane === undefined) continue;
      if (now[i]) {
        this.refs[lane]++;
        this.input.down(lane);
      } else if (this.refs[lane] > 0) {
        this.refs[lane]--;
        this.input.up(lane);
      }
    }
  }

  private startButton(): void {
    if (this.store.padScreenVisible) {
      this.bus.emit('action:hidePadScreen');
      return;
    }
    if (this.store.phase === 'menu') this.bus.emit('action:startDemo');
    else if (this.store.phase === 'over') this.bus.emit('action:restart');
    else this.bus.emit('action:togglePause');
  }

  rumble(): void {
    const pads = this.list();
    let done = false;
    for (const pad of pads) {
      const act = pad.vibrationActuator;
      if (act && typeof act.playEffect === 'function') {
        void act.playEffect('dual-rumble', { duration: 420, strongMagnitude: 1, weakMagnitude: 0.6 });
        done = true;
      }
    }
    const text = done ? 'Rumbling!' : pads.length ? 'No Rumble Support' : 'No Controller';
    this.bus.emit('input:rumbleResult', { text });
  }

  readTelemetry(): PadTelemetry {
    const pads = this.detect();
    if (this.timer === null) this.poll();
    return {
      pads,
      liveSlots: this.now_,
      refs: this.refs,
      padMap: this.binds.padMap,
    };
  }
}
