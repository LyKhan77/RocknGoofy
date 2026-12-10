import type { EventBus } from '../core/eventBus';

export type PosterId =
  | 'btnSetlist'
  | 'btnDemo'
  | 'btnPick'
  | 'btnBand'
  | 'btnGear'
  | 'btnOptions'
  | 'btnTutorial'
  | 'btnCalibrate'
  | 'btnCredits';
export type NavDir = 'left' | 'right' | 'up' | 'down';

/** Spatial neighbours of the D2 "Festival Fence" layout (ui-redesign spec §7.2). */
const NEIGHBORS: Record<PosterId, Partial<Record<NavDir, PosterId>>> = {
  btnSetlist: { right: 'btnDemo' },
  btnDemo: { left: 'btnSetlist', right: 'btnPick', down: 'btnBand' },
  btnBand: { left: 'btnSetlist', right: 'btnOptions', up: 'btnDemo' },
  btnPick: { left: 'btnDemo', right: 'btnGear', down: 'btnOptions' },
  btnOptions: { left: 'btnBand', right: 'btnTutorial', up: 'btnPick' },
  btnGear: { left: 'btnPick', down: 'btnTutorial' },
  btnTutorial: { left: 'btnOptions', right: 'btnCalibrate', up: 'btnGear', down: 'btnCredits' },
  btnCalibrate: { left: 'btnTutorial', up: 'btnGear', down: 'btnCredits' },
  btnCredits: { left: 'btnOptions', up: 'btnTutorial' },
};

export function nextPoster(from: PosterId, dir: NavDir): PosterId {
  return NEIGHBORS[from][dir] ?? from;
}

/** The poster cluster is laid out on a 1280x720 board and scaled whole to fit the viewport. */
export function fitScale(w: number, h: number): number {
  return Math.min(w / 1280, h / 720);
}

const KEY_DIR: Record<string, NavDir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };

function isPoster(id: string): id is PosterId {
  return id in NEIGHBORS;
}

/** Main menu "Festival Fence": scales the poster board and walks it with arrows / D-pad. */
export class MenuFenceView {
  private readonly menu = document.getElementById('menu')!;

  constructor(bus: EventBus) {
    const fit = (): void => {
      this.menu.style.setProperty('--ui-scale', String(fitScale(window.innerWidth, window.innerHeight)));
    };
    fit();
    window.addEventListener('resize', fit);

    window.addEventListener('keydown', (e) => {
      const dir = KEY_DIR[e.code];
      if (!dir || !this.visible()) return;
      e.preventDefault();
      this.move(dir);
    });
    bus.on('input:padNav', ({ dx, dy }) => {
      if (!this.visible()) return;
      this.move(dx < 0 ? 'left' : dx > 0 ? 'right' : dy < 0 ? 'up' : 'down');
    });
    bus.on('input:padConfirm', () => {
      const a = document.activeElement;
      if (this.visible() && a instanceof HTMLButtonElement && this.menu.contains(a)) a.click();
    });
    bus.on('screen:show', ({ screen }) => {
      if (screen !== 'menu') return;
      // Wait for ScreenManager to unhide the menu before focusing (listener order is not guaranteed).
      requestAnimationFrame(() => {
        if (!this.menu.contains(document.activeElement)) document.getElementById('btnSetlist')?.focus();
      });
    });
  }

  private visible(): boolean {
    return !this.menu.classList.contains('hidden');
  }

  private move(dir: NavDir): void {
    const id = document.activeElement?.id ?? '';
    document.getElementById(isPoster(id) ? nextPoster(id, dir) : 'btnSetlist')?.focus();
  }
}
