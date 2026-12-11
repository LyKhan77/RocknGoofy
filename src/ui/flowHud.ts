import { FLOW_ELEMENTS, type FlowStep } from '../core/flowElements';
import type { FlowSnapshot } from '../gameplay/scoring';

export interface FlowHudModel {
  visible: boolean;
  ready: boolean;
  cellsLit: number;
  title: string;
  sub: string;
  barsLit: number;
  bank: string;
  pipsLeft: number;
  pipsTotal: number;
  relay: { short: string; state: 'done' | 'current' | 'next' }[];
}

/** What the Flow HUD shows for a snapshot: the gauge always, the panel only while a Flow is active. */
export function flowHudModel(f: FlowSnapshot): FlowHudModel {
  const el = FLOW_ELEMENTS[f.step];
  const active = f.phase === 'active';
  return {
    visible: active,
    ready: f.phase === 'ready',
    cellsLit: f.cells,
    title: el.name,
    sub: f.step === 5 ? 'RELAY COMPLETE · EVERY ELEMENT AT ONCE' : `${el.role} TAKES THE FLOW · RELAY ${f.step}/4`,
    barsLit: active ? Math.min(8, Math.ceil(f.progress * 8)) : 0,
    bank: f.bank.toLocaleString('en-US'),
    pipsLeft: Math.max(0, f.budget - f.errors),
    pipsTotal: f.budget,
    relay: ([1, 2, 3, 4] as FlowStep[]).map((i) => ({
      short: FLOW_ELEMENTS[i].short,
      state: f.step === 5 || i < f.step ? 'done' : i === f.step ? 'current' : 'next',
    })),
  };
}
