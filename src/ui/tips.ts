/** Roadie tips shown on the boot and song loading screens (ui-redesign spec §7.3–7.4). */
export const TIPS: readonly string[] = [
  'Hold through the glowing tails on sustain notes.',
  'Push the Amp Dial to 10+ for OVERDRIVE: 2x multiplier and lightning.',
  'Esc pauses, R restarts the song.',
];

export function randomTip(): string {
  return TIPS[Math.floor(Math.random() * TIPS.length)];
}
