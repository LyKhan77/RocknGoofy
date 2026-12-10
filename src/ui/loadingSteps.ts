/** Song loading checklist (ui-redesign spec §7.4): each new `loading:progress` text becomes a row; repeats update in place. */
export function pushLoadingStep(steps: readonly string[], text: string): string[] {
  return steps.at(-1) === text ? [...steps] : [...steps, text];
}
