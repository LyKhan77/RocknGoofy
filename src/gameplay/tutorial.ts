import type { ChartNote } from '../core/config';

export interface TutorialCue {
  timeSec: number;
  text: string;
}

export interface TutorialLesson {
  durationSec: number;
  notes: ChartNote[];
  cues: TutorialCue[];
}

function makeNote(time: number, lane: number, duration = 0): ChartNote {
  return {
    time,
    lane,
    duration,
    isSustain: duration > 0,
    strength: 1,
    hit: false,
    missed: false,
    holding: false,
    holdScored: 0,
    holdEnd: 0,
    broken: false,
  };
}

/**
 * Short 24-second guided interactive tutorial covering:
 * 1) 5 lanes & unique shapes (● ▲ ■ ◆ ★)
 * 2) Sustain hold tails
 * 3) Building streak to crank the Amp-to-11 Dial into Overdrive!
 */
export function buildTutorialLesson(): TutorialLesson {
  const notes: ChartNote[] = [
    // Section 1: 5-lane walk (1 note every 0.85s)
    makeNote(2.0, 0),
    makeNote(2.85, 1),
    makeNote(3.7, 2),
    makeNote(4.55, 3),
    makeNote(5.4, 4),
    makeNote(6.25, 2),
    makeNote(7.1, 0),
    makeNote(7.95, 4),

    // Section 2: Sustain hold tails
    makeNote(9.5, 0, 1.2),
    makeNote(11.4, 2, 1.2),
    makeNote(13.3, 4, 1.3),

    // Section 3: Amp-to-11 streak climb
    makeNote(15.6, 0),
    makeNote(16.1, 1),
    makeNote(16.6, 2),
    makeNote(17.1, 3),
    makeNote(17.6, 4),
    makeNote(18.1, 3),
    makeNote(18.6, 2),
    makeNote(19.1, 1),
    makeNote(19.6, 0),
    makeNote(20.1, 2),
    makeNote(20.6, 4),
    makeNote(21.1, 2, 1.1),
  ];

  const cues: TutorialCue[] = [
    { timeSec: 0.4, text: 'TUTORIAL 1/3: HIT EACH LANE AS THE GEM REACHES THE WHITE RING (● ▲ ■ ◆ ★)!' },
    { timeSec: 8.6, text: 'TUTORIAL 2/3: HOLD THE KEY DOWN THROUGH THE GLOWING SUSTAIN TAIL!' },
    { timeSec: 14.9, text: 'TUTORIAL 3/3: CHAIN HITS TO CRANK THE AMP-TO-11 DIAL PAST 10 FOR OVERDRIVE!' },
  ];

  return { durationSec: 23.5, notes, cues };
}
