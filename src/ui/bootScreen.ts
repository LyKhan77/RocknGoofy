import type { EventBus } from '../core/eventBus';
import { litSegments, type BootStatus } from './bootTasks';
import { randomTip } from './tips';

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

/** Boot "Soundcheck" screen (ui-redesign spec §7.3): task rows, LED meter, then the PRESS ANY KEY gate. */
export class BootScreenView {
  private readonly rows = [...document.querySelectorAll<HTMLElement>('#bootRows li')];
  private readonly segments = [...document.querySelectorAll<HTMLElement>('#bootMeter i')];
  private readonly meter = el('bootMeter');
  private readonly gate = el('btnBootGate') as HTMLButtonElement;

  constructor(private readonly bus: EventBus) {
    el('bootTip').textContent = randomTip();
  }

  render(statuses: readonly BootStatus[], progress: number): void {
    this.rows.forEach((row, i) => (row.dataset.status = statuses[i] ?? 'pending'));
    const lit = litSegments(progress, this.segments.length);
    this.segments.forEach((seg, i) => seg.classList.toggle('lit', i < lit));
    this.meter.setAttribute('aria-valuenow', String(Math.round(progress * 100)));
  }

  /** Enables the gate; resolves on the first key, pointer press or gamepad A (the gesture audio needs). */
  waitForGate(): Promise<void> {
    this.gate.disabled = false;
    this.gate.focus();
    return new Promise((resolve) => {
      const done = (): void => {
        window.removeEventListener('keydown', done);
        window.removeEventListener('pointerdown', done);
        offPad();
        this.gate.disabled = true;
        resolve();
      };
      window.addEventListener('keydown', done);
      window.addEventListener('pointerdown', done);
      const offPad = this.bus.on('input:padConfirm', done);
    });
  }
}
