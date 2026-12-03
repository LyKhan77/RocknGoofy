# 🎸 ROCK & GOOFY!!!

**3D Anime-Rock Festival Browser Rhythm Game** built with **Three.js + TypeScript + Vite**.  
Shred across a 5-lane translucent fading Guitar Highway in front of an animated festival band, push the interactive **3D AMP-TO-11** tube amplifier into Overdrive, customize your guitarist & instruments in real time, or drop in your own MP3/WAV tracks.

🔗 **Play Live (Vercel Production):** https://rock-n-goofy.vercel.app  
📐 **Visual Design Topology:** [DESIGN.md](DESIGN.md)  
📋 **Refinement Plan & Verification Log:** [TODO.md](TODO.md)

---

## ✨ Key Features

- **Anime Cel-Shaded × Stylized Photorealistic PBR Visuals:** Linear PBR workflow (`THREE.ColorManagement`), procedural `PMREM` festival stage IBL, tier-scaled `PCFShadowMap` shadows, ACES Filmic + Anime color grading, and low-angle top-fading Guitar Highway keeping ~55–58% of the festival stage open.
- **High-Detail Procedural Instruments + `.glb` Inspection Pipeline:** 4 custom lead guitars (`Double-Cut`, `Single-Cut`, `V-Body`, `Zap Bolt`) × 6 `MeshPhysicalMaterial` clearcoat finishes × 3 hardware × 4 pickguards, 4-string offset bass, 5-piece rock drum kit with hammered brass cymbals, and dynamic mic + boom stand with coiled XLR cable — all exportable to `exports/glb/*.glb` via `npm run export:glb`.
- **Band Lineup Concert Posters & Character Creator:** 4-member deterministic band with 4 distinct body silhouettes, **live offscreen 3D Anime Avatar portraits** rendered on Manga-Rock gig-poster cards, **12 anime/rock hairstyles** with 0% eye/face overlap (`img2threejs` scalp `(u, v)` contract), and articulated explosive stage choreography synced to `Director` camera cuts.
- **Explosive 3D AMP-TO-11 Widget & Stage VFX:** Live 3D mini tube guitar amp HUD with physical `0 → 11` chrome rotary knob, bass-pumping dual speaker cones, glowing glass vacuum tubes, 3D Overdrive lightning arcs & shockwave ring, and physical Amp Blown top-pop + 3D smoke/sparks.
- **Original Synchronized Dual-Stem Audio + Custom Songs:** Original 148 BPM rock track *Voltage Overload* split offline via Demucs (`backing.ogg` + `guitar.ogg`, live guitar stem mute on miss), announcer callouts with `-4 dB` ducking, latency calibration wizard, 24s interactive tutorial, plus local MP3/WAV auto-charting.
- **Adaptive 4-Tier Quality & Accessibility:** `Auto / Low / Medium / High / Ultra` live tier switching without reload, dynamic resolution scaling (`FrameGovernor`), 5 unique gem shapes (`● ▲ ■ ◆ ★`) + Okabe-Ito colorblind preset, WCAG 2.3.1 `≤ 3 Hz` flash rate limiter, `Reduce Flashing`, `Reduce Shake`, subtitles, EN/ID localization, and Gamepad / USB Guitar controller support.

---

## 🎮 Controls

| Action | Two Hands (Default) | One Hand | Gamepad / USB Guitar |
|---|---|---|---|
| Lanes 1–5 (`● ▲ ■ ◆ ★`) | `D` `F` `J` `K` `L` | `A` `S` `D` `F` `Space` | Configurable in **Controllers** screen |
| Pause / Resume | `Esc` | `Esc` | Start / Menu button |
| Quick Restart | `R` | `R` | — |

---

## 🚀 Quick Start

**Requirements:** Node.js `>= 20` and npm.

```bash
# Install dependencies
npm install

# Run local dev server (http://localhost:5173)
npm run dev
```

Append `?debug=perf` to the URL (e.g. `http://localhost:5173/?debug=perf`) to display live FPS, p95 frame time, draw calls, triangles, render scale, and active quality tier.

---

## 🛠️ Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start Vite dev server with HMR |
| `npm run build` | Validate asset manifest + strict TypeScript check (`tsc --noEmit`) + production Vite build (`dist/`) |
| `npm run preview` | Preview production `dist/` locally |
| `npm run typecheck` | Run strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit test suite (12 files / 40 tests) |
| `npm run test:e2e` | Run Playwright end-to-end smoke test suite |
| `npm run export:glb` | Export all 9 procedural 3D assets (instruments, Kiki, 3D Amp) to `exports/glb/*.glb` for Blender / 3D Viewer inspection |
| `npm run package:itch` | Build and package itch.io ZIP (`release/rock-n-goofy-itch.zip`, `≤ 25 MB` budget) |
| `npm run validate:manifest` | Verify all runtime assets in `public/assets/manifest.json` exist and pass QC metadata rules |

---

## 🧩 Architecture Overview

```text
src/
├── audio/        # Web Audio engine, dual-stem sync, stem-mute, synth, beat analyzer, calibration
├── characters/   # CharacterSpec, 12 anime hairstyles, cel wardrobe, articulated rig, band choreography
├── core/         # Config, typed EventBus, GameState store, loop, RNG, i18n (EN/ID)
├── crowd/        # 3-tier crowd system (featured rigs, instanced near pit, far wedge, wing totems)
├── gameplay/     # Highway projection & alpha fade, note judgement, Amp-to-11 dial & WCAG limiter, tutorial
├── input/        # Keyboard router, Gamepad/USB Guitar polling, persistent keybindings
├── instruments/  # GuitarSpec, MeshPhysicalMaterial kit, 4 lead guitars, bass, 5-piece drum kit, mic stand
├── profile/      # Versioned Profile v2 store, Gear & Picks catalog, JSON export/import
├── quality/      # 4-tier QualityProfile, GPU probe, FrameGovernor DRS
├── render/       # SceneHost, PostProcessor (ACES + Anime grade), PMREM stageEnv, Director, PortraitRenderer, AmpHud3D
├── ui/           # Pure DOM/CSS screens & HUD (strictly ZERO Three.js imports; imports only ../core/*)
└── venue/        # VenueSpec, stage & dynamic LED wall, Draco GLB prop loader, lights, sky, stage FX
```

### Key Documentation
- **[DESIGN.md](DESIGN.md)** — Full visual design topology (rendering passes, color/lighting, hair `(u,v)` contract, rigging, 3D Amp, scalability matrix)
- **[TODO.md](TODO.md)** — Completed 5-slice post-review refinement tracker & verification worksheet
- **[docs/roadmap.md](docs/roadmap.md)** — Phase 0–8 + Refinement Slices 1–5 delivery history
- **[docs/design/art-bible.md](docs/design/art-bible.md)** — Visual style tokens, character proportions, and wardrobe rules
- **[docs/design/gdd.md](docs/design/gdd.md)** — Core gameplay loop, Amp-to-11 dial, and crowd energy ladder
- **[docs/adr/](docs/adr/)** — Architecture Decision Records (`ADR-0001` through `ADR-0011`)

---

## 📜 Asset Provenance & AI Disclosure

Every static runtime asset (4 Draco-compressed hero 3D props, original song stems, SFX, and announcer clips) is cataloged with full provenance and licensing metadata in [public/assets/manifest.json](public/assets/manifest.json) and surfaced directly in-game via the **Credits & AI** screen. All procedural instruments, characters, animations, and the 3D Amp HUD are authored in TypeScript/Three.js with zero third-party guitar, amp, or band trademarks.
