import { describe, expect, it } from 'vitest';
import { litSegments, runBootTasks, type BootStatus } from '../../src/ui/bootTasks';

describe('boot tasks', () => {
  it('runs in order and reports progress', async () => {
    const seen: string[] = [];
    const log: [BootStatus[], number][] = [];
    const r = await runBootTasks(
      ['a', 'b'].map((id) => ({ id, run: async () => void seen.push(id) })),
      (s, p) => log.push([[...s], p]),
    );
    expect(seen).toEqual(['a', 'b']);
    expect(r).toEqual(['done', 'done']);
    expect(log.at(-1)).toEqual([['done', 'done'], 1]);
    expect(log.some(([s]) => s[0] === 'active')).toBe(true);
  });

  it('skips a rejecting task and continues', async () => {
    const r = await runBootTasks(
      [
        { id: 'x', run: () => Promise.reject(new Error('404')) },
        { id: 'y', run: async () => {} },
      ],
      () => {},
    );
    expect(r).toEqual(['skipped', 'done']);
  });

  it('skips a task past the timeout', async () => {
    const r = await runBootTasks([{ id: 'hang', run: () => new Promise(() => {}) }], () => {}, 20);
    expect(r).toEqual(['skipped']);
  });

  it('lights LED segments from progress', () => {
    expect(litSegments(0)).toBe(0);
    expect(litSegments(0.5)).toBe(10);
    expect(litSegments(1)).toBe(20);
  });
});
