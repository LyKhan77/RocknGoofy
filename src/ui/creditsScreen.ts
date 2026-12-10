import { BUILTIN_SONGS } from '../audio/songCatalog';
import type { EventBus } from '../core/eventBus';

export interface DisclosureSummary {
  totalAssets: number;
  aiModels: string[];
  aiAudioCount: number;
  nonAiCount: number;
}

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing DOM element #${id}`);
  return node;
}

export class CreditsScreenView {
  constructor(
    private readonly bus: EventBus,
    private readonly readSummary: () => DisclosureSummary,
  ) {
    el('btnCreditsClose').onclick = () => this.bus.emit('screen:show', { screen: 'menu' });
    this.render();
  }

  private render(): void {
    const s = this.readSummary();
    el('creditsAiList').innerHTML = `
      <div><b>3D Static Stage Props (${s.aiModels.length}):</b> ${s.aiModels.join(', ')} — Concepts via MaPic (Qwen-Image 2.1), meshes via Genex <code>model</code> (Tripo), cleaned &amp; Draco-compressed in Blender 5.2.</div>
      <div><b>Music, SFX &amp; Festival Announcer (${s.aiAudioCount} files):</b> Generated via ElevenLabs (original instrumental setlist of ${BUILTIN_SONGS.length} songs, 8 SFX, 16 announcer clips). Guitar &amp; backing stems separated offline with open-source Demucs (<code>htdemucs_6s</code>).</div>
      <div><b>Procedural &amp; Hand-Authored (${s.nonAiCount} manifest chart + runtime code):</b> Characters, wardrobe, guitars, NeckSkins, 148 BPM note chart, festival venue, crowd, lighting, and UI built procedurally in TypeScript + Three.js (MIT).</div>
      <div><b>Fonts &amp; Decoders:</b> Anton &amp; Barlow (SIL OFL, self-hosted), Draco WASM decoder (Apache-2.0, self-hosted).</div>
      <div><b>Release Terms (ADR-0005):</b> Free non-commercial vertical slice build (no ads, no monetization). All ${s.totalAssets} shipped assets are tracked in <code>public/assets/manifest.json</code>.</div>
    `;
  }
}
