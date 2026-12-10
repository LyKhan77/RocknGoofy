import type { SfxId } from '../audio/context';

/** Band Relay step: 1 BLAZE (drummer), 2 QUAKE (bassist), 3 SIREN (vocalist), 4 VOLT (guitarist), 5 FULL BAND PEAK. */
export type FlowStep = 1 | 2 | 3 | 4 | 5;

export interface FlowElement {
  name: string;
  role: string;
  short: string;
  /** Band member the camera spotlights when this Flow starts (null: stay on the wide shot). */
  spotlight: 'gtr' | 'singer' | 'bass' | 'drums' | null;
  sfx: SfxId;
  acc: string;
  core: string;
  hot: string;
  deck: string;
}

export const FLOW_ELEMENTS: Record<FlowStep, FlowElement> = {
  1: { name: 'BLAZE', role: 'DRUMMER', short: 'DRUM', spotlight: 'drums', sfx: 'pyro-blast', acc: '#3ad7ff', core: '#effcff', hot: '#1f5fff', deck: '#071a2e' },
  2: { name: 'QUAKE', role: 'BASSIST', short: 'BASS', spotlight: 'bass', sfx: 'amp-blown', acc: '#ff5212', core: '#ffd08a', hot: '#9b1c00', deck: '#1b100c' },
  3: { name: 'SIREN', role: 'VOCALIST', short: 'VOX', spotlight: 'singer', sfx: 'crowd-cheer', acc: '#ff2e93', core: '#ffd1ea', hot: '#19e3ff', deck: '#1b0826' },
  4: { name: 'VOLT', role: 'GUITARIST', short: 'GTR', spotlight: 'gtr', sfx: 'overdrive-lightning', acc: '#ffe600', core: '#fffbe0', hot: '#8f7bff', deck: '#0e0c2c' },
  5: { name: 'FULL BAND PEAK', role: 'ALL FOUR', short: 'PEAK', spotlight: null, sfx: 'pyro-blast', acc: '#ffe600', core: '#fffbe0', hot: '#ff2e93', deck: '#130a1c' },
};
