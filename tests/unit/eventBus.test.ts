import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '../../src/core/eventBus';
import { formatKeyLabel, formatPadLabel } from '../../src/input/binds';

describe('EventBus', () => {
  it('delivers typed payloads and unsubscribes cleanly', () => {
    const bus = new EventBus();
    const fn = vi.fn();
    const off = bus.on('input:laneDown', fn);

    bus.emit('input:laneDown', { lane: 2 });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith({ lane: 2 });

    off();
    bus.emit('input:laneDown', { lane: 3 });
    expect(fn).toHaveBeenCalledTimes(1);
  });
});

describe('input label formatting', () => {
  it('formats key codes and pad slots cleanly', () => {
    expect(formatKeyLabel('KeyD')).toBe('D');
    expect(formatKeyLabel('Space')).toBe('␣');
    expect(formatKeyLabel('Digit5')).toBe('5');
    expect(formatKeyLabel(null)).toBe('—');
    expect(formatPadLabel(0)).toBe('BTN 0');
    expect(formatPadLabel(24)).toBe('STICK ↑');
    expect(formatPadLabel(null)).toBe('—');
  });
});
