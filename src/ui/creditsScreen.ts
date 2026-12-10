import { BUILTIN_SONGS, previewUrl } from '../audio/songCatalog';
import type { EventBus } from '../core/eventBus';
import type { GameState } from '../core/store';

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

/** Each fictional band once, in setlist order (credits-roll spec, "FEATURING"). */
export function uniqueArtists(songs: readonly { artist: string }[]): string[] {
  return [...new Set(songs.map((s) => s.artist))];
}

const ENCORE_ID = 'stage-dive-finale';
const FAST = 4;

/**
 * End Credits Roll (credits-roll spec): credits scroll over the live stage while the encore preview loops.
 * Hold Space / pointer = 4x, gamepad A toggles 4x, Esc / B / Back return to the menu; the roll stops on its closing card.
 */
export class CreditsScreenView {
  private readonly screen = el('creditsScreen');
  private readonly roll = el('creditsRoll');
  private readonly closeBtn = el('btnCreditsClose');
  private anim: Animation | undefined;
  private preview: HTMLAudioElement | null = null;

  constructor(
    private readonly bus: EventBus,
    private readonly store: GameState,
    private readonly readSummary: () => DisclosureSummary,
  ) {
    this.closeBtn.onclick = () => this.back();
    this.render();
    el('creditsBands').textContent = uniqueArtists(BUILTIN_SONGS).join(' · ');

    window.addEventListener('keydown', (e) => {
      if (!this.visible()) return;
      if (e.code === 'Escape') this.back();
      else if (e.code === 'Space') {
        e.preventDefault();
        this.speed(FAST);
      }
    });
    window.addEventListener('keyup', (e) => {
      if (this.visible() && e.code === 'Space') this.speed(1);
    });
    this.screen.addEventListener('pointerdown', (e) => {
      if (e.target !== this.closeBtn) this.speed(FAST);
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
      this.screen.addEventListener(ev, () => this.speed(1));
    }
    bus.on('input:padConfirm', () => {
      if (!this.visible()) return;
      if (document.activeElement === this.closeBtn) this.closeBtn.click();
      else this.speed(this.anim?.playbackRate === FAST ? 1 : FAST);
    });
    bus.on('input:padBack', () => {
      if (this.visible()) this.back();
    });
    bus.on('screen:show', ({ screen }) => (screen === 'credits' ? this.start() : this.stop()));
  }

  private visible(): boolean {
    return !this.screen.classList.contains('hidden');
  }

  private start(): void {
    // Under prefers-reduced-motion there is no animation: the column is a plain scrollable list.
    this.anim = this.roll.getAnimations()[0];
    if (this.anim) {
      this.anim.currentTime = 0;
      this.anim.playbackRate = 1;
      this.anim.play();
      const anim = this.anim;
      anim.finished.then(
        () => {
          if (this.anim === anim && this.visible()) this.closeBtn.focus();
        },
        () => {
          /* cancelled on leave */
        },
      );
    }
    const encore = BUILTIN_SONGS.find((s) => s.id === ENCORE_ID);
    if (encore && !this.preview) {
      this.preview = new Audio(previewUrl(encore));
      this.preview.loop = true;
      this.preview.volume = this.store.volumeMusic;
      this.preview.play().catch(() => {
        /* autoplay refused or file missing: the roll still runs */
      });
    }
  }

  private stop(): void {
    this.preview?.pause();
    this.preview = null;
    this.anim?.cancel();
    this.anim = undefined;
  }

  private speed(rate: number): void {
    if (this.visible() && this.anim && this.anim.playState !== 'finished') this.anim.playbackRate = rate;
  }

  private back(): void {
    this.bus.emit('audio:uiClick');
    this.bus.emit('screen:show', { screen: 'menu' });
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
