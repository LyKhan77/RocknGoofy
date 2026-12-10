import type { EventBus } from '../core/eventBus';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

/**
 * Options screen (ui-redesign spec §7.1): settings that left the main menu.
 * Esc / gamepad B / Back return to the menu; the pad walks controls in DOM order and nudges sliders.
 */
export class OptionsScreenView {
  private readonly screen = el('optionsScreen');

  constructor(private readonly bus: EventBus) {
    el('btnOptions').onclick = () => {
      this.bus.emit('audio:uiClick');
      this.bus.emit('screen:show', { screen: 'options' });
    };
    el('btnOptionsBack').onclick = () => this.back();

    // Window-level: a backdrop click drops focus to <body>, and Esc must still go back.
    window.addEventListener('keydown', (e) => {
      if (this.visible() && e.code === 'Escape') this.back();
    });
    this.bus.on('input:padBack', () => {
      if (this.visible()) this.back();
    });
    this.bus.on('input:padNav', ({ dx, dy }) => {
      if (!this.visible()) return;
      const a = document.activeElement;
      if (dx && a instanceof HTMLInputElement && a.type === 'range' && this.screen.contains(a)) {
        if (dx > 0) a.stepUp();
        else a.stepDown();
        a.dispatchEvent(new Event('input'));
        return;
      }
      if (!dy) return;
      const items = this.controls();
      const at = items.indexOf(a as HTMLElement);
      const next = items[Math.max(0, Math.min(items.length - 1, at < 0 ? 0 : at + dy))];
      next?.focus();
      next?.scrollIntoView({ block: 'nearest' });
    });
    this.bus.on('input:padConfirm', () => {
      const a = document.activeElement;
      if (this.visible() && a instanceof HTMLButtonElement && this.screen.contains(a)) a.click();
    });
    this.bus.on('screen:show', ({ screen }) => {
      if (screen !== 'options') return;
      // Wait for ScreenManager to unhide the screen before focusing (listener order is not guaranteed).
      requestAnimationFrame(() => {
        if (!this.screen.contains(document.activeElement)) this.controls()[0]?.focus();
      });
    });
  }

  private visible(): boolean {
    return !this.screen.classList.contains('hidden');
  }

  private controls(): HTMLElement[] {
    return [...this.screen.querySelectorAll<HTMLElement>('button, input')];
  }

  private back(): void {
    this.bus.emit('audio:uiClick');
    this.bus.emit('screen:show', { screen: 'menu' });
  }
}
