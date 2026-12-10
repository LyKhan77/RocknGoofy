/** Boot "Soundcheck" task runner (ui-redesign spec §7.3): real work only, never a fake minimum wait. */
export type BootStatus = 'pending' | 'active' | 'done' | 'skipped';

export interface BootTask {
  id: string;
  run: () => Promise<unknown>;
}

/**
 * Runs tasks in order. A task that rejects or outlives `timeoutMs` is marked skipped and boot carries on,
 * so a missing GLB or a stuck shader compile can never freeze the game.
 */
export async function runBootTasks(
  tasks: readonly BootTask[],
  onChange: (statuses: readonly BootStatus[], progress: number) => void,
  timeoutMs = 10_000,
): Promise<BootStatus[]> {
  const statuses: BootStatus[] = tasks.map(() => 'pending');
  const report = (settled: number): void => onChange(statuses, tasks.length ? settled / tasks.length : 1);
  for (let i = 0; i < tasks.length; i++) {
    statuses[i] = 'active';
    report(i);
    let timer = 0;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('timeout')), timeoutMs) as unknown as number;
    });
    try {
      await Promise.race([tasks[i].run(), timeout]);
      statuses[i] = 'done';
    } catch {
      statuses[i] = 'skipped';
    } finally {
      clearTimeout(timer);
    }
    report(i + 1);
  }
  return statuses;
}

export function litSegments(progress: number, segments = 20): number {
  return Math.round(progress * segments);
}
