import { describe, expect, it } from 'vitest';
import { flowHudModel } from '../../src/ui/flowHud';

const base = { phase: 'active' as const, cells: 0, step: 3 as const, bank: 31600, errors: 2, budget: 6, progress: 0.6 };

describe('flowHudModel', () => {
  it('describes an active SIREN relay', () => {
    const m = flowHudModel(base);
    expect(m).toMatchObject({ visible: true, title: 'SIREN', sub: 'VOCALIST TAKES THE FLOW · RELAY 3/4', barsLit: 5, bank: '31,600', pipsLeft: 4, pipsTotal: 6 });
    expect(m.relay.map((r) => r.state)).toEqual(['done', 'done', 'current', 'next']);
    expect(m.relay.map((r) => r.short)).toEqual(['DRUM', 'BASS', 'VOX', 'GTR']);
  });

  it('shows the full band peak with every member done', () => {
    const m = flowHudModel({ ...base, step: 5 });
    expect(m.title).toBe('FULL BAND PEAK');
    expect(m.sub).toBe('RELAY COMPLETE · EVERY ELEMENT AT ONCE');
    expect(m.relay.every((r) => r.state === 'done')).toBe(true);
  });

  it('shows only the gauge while charging, and flags READY', () => {
    expect(flowHudModel({ ...base, phase: 'charging', cells: 9 })).toMatchObject({ visible: false, ready: false, cellsLit: 9 });
    expect(flowHudModel({ ...base, phase: 'ready', cells: 16 })).toMatchObject({ visible: false, ready: true, cellsLit: 16 });
  });
});
