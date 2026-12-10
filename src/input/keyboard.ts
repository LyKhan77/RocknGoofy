import { SPECIAL_KEY } from '../core/config';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';
import type { BindingsManager } from './binds';

export class InputRouter {
  private readonly refs = [0, 0, 0, 0, 0];
  private readonly keyDown = [false, false, false, false, false];
  private onClearHook: () => void = () => {};

  constructor(
    private readonly store: GameState,
    private readonly bus: EventBus,
    private readonly binds: BindingsManager,
  ) {
    this.bus.on('action:setScheme', ({ scheme }) => {
      this.store.scheme = scheme;
      this.binds.preset(scheme);
    });
    this.bus.on('action:armBind', () => this.clear());
    this.bus.on('action:hidePadScreen', () => this.clear());
  }

  setOnClearHook(fn: () => void): void {
    this.onClearHook = fn;
  }

  down(lane: number): void {
    this.refs[lane]++;
    if (this.refs[lane] > 1) return;
    this.store.held[lane] = true;
    this.bus.emit('input:laneDown', { lane });
  }

  up(lane: number): void {
    if (this.refs[lane] > 0) this.refs[lane]--;
    if (this.refs[lane] > 0) return;
    this.store.held[lane] = false;
    this.bus.emit('input:laneUp', { lane });
  }

  clear(): void {
    for (let i = 0; i < 5; i++) {
      const wasHeld = this.refs[i] > 0 || this.store.held[i];
      this.refs[i] = 0;
      this.keyDown[i] = false;
      this.store.held[i] = false;
      if (wasHeld) this.bus.emit('input:laneUp', { lane: i });
    }
    this.onClearHook();
  }

  init(): void {
    window.addEventListener(
      'keydown',
      (e) => {
        if (this.binds.armed !== null) {
          e.preventDefault();
          if (e.code === 'Escape') this.binds.cancel();
          else if (e.code !== 'Enter' && e.code !== 'Tab') this.binds.takeKey(e.code);
          return;
        }
        const lane = this.binds.keyMap[e.code];
        if (lane === undefined) {
          if (e.code === 'Escape') {
            if (this.store.padScreenVisible) this.bus.emit('action:hidePadScreen');
            else this.bus.emit('action:togglePause');
          } else if (e.code === SPECIAL_KEY && this.store.phase === 'play') {
            e.preventDefault();
            if (!e.repeat) this.bus.emit('input:special');
          } else if (
            e.code === 'KeyR' &&
            (this.store.phase === 'play' || this.store.phase === 'paused' || this.store.phase === 'over')
          ) {
            this.bus.emit('action:restart');
          }
          return;
        }
        e.preventDefault();
        if (e.repeat || this.keyDown[lane]) return;
        this.keyDown[lane] = true;
        this.down(lane);
      },
      { passive: false },
    );

    window.addEventListener(
      'keyup',
      (e) => {
        const lane = this.binds.keyMap[e.code];
        if (lane === undefined) return;
        e.preventDefault();
        if (!this.keyDown[lane]) return;
        this.keyDown[lane] = false;
        this.up(lane);
      },
      { passive: false },
    );

    window.addEventListener('blur', () => {
      this.clear();
      if (this.store.phase === 'play') this.bus.emit('action:togglePause');
    });
  }
}
