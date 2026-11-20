# Tech Architecture

## 1. Kondisi sekarang (fakta)

- Satu file `index.html` (4216 baris), JS vanilla, Three.js r128 dari CDN. Tanpa `package.json`, bundler, TypeScript, test, atau CI.
- State dipegang satu record global mutable `G` (`index.html:514-535`) dan singleton object literal (`World`, `Band`, `Festival`, `Highway`, `Director`, `Engine`). Modul saling memanggil langsung.
- `World` (~823 baris) adalah god-object: stage, truss, amp, spot, crowd, LED, haze, props, phone, FX, update, render. `Engine` (~470 baris) mencampur state machine, scoring, HUD, dan loop.
- Semua visual procedural. Tidak ada aset di disk. Chart dibuat saat runtime lewat FFT.
- `GLTFLoader` dan `EffectComposer` r128 tidak tersedia dari CDN yang dipakai (komentar di `index.html:1066`).

## 2. Keputusan

- Pindah ke Vite + TypeScript `strict` + `three` dari npm versi stabil terbaru ([ADR-0001](../adr/0001-drop-single-file.md)).
- Migrasi bertahap (strangler), game tetap jalan di setiap commit.
- Event bus bertipe dan store menggantikan global `G`.
- Tidak memakai ECS. Modul per domain sudah cukup untuk skala ini.

## 3. Struktur target

```
src/
  main.ts                 entry, boot
  core/                   loop, event bus, store, rng (seeded), storage, config
  audio/                  context, clock, synth, analyzer, stems, sfx
  gameplay/               chart, judgement, scoring, ampDial, session, highway
  input/                  keyboard, gamepad, binds, calibration
  characters/             characterSpec, builder, wardrobe, rig, animation, lineup
  instruments/            guitarSpec, guitarBuilder, neckSkin, materialKit
  crowd/                  tiers, archetypes, behavior
  venue/                  venueSpec, stage, lights, led, haze, pyro, sky, props
  render/                 renderer, post, scenes, cameras, director, utils
  quality/                qualityProfile, gpuProbe, frameGovernor
  ui/                     screens, hud, components, tokens.css, i18n
  assets/                 manifest, loaders (gltf, draco, ktx2), validators
  profile/                profile store, migrations, export/import
public/assets/            models, textures, audio (di bawah manifest)
tests/                    unit (Vitest) dan smoke (Playwright)
```

### Pemetaan dari `index.html`

| Kode lama | Modul target |
|---|---|
| Config/G (433-536) | `core/config`, `core/store` |
| Audio_, Synth, Analyzer (537-1025) | `audio/*` |
| mergeParts (1026-1063) | `render/utils` |
| Post (1064-1190) | `render/post` |
| World (1191-2013) | `venue/*`, `crowd/*`, `render/*` |
| Festival (2015-2489) | `venue/stage`, `venue/sky`, `crowd/tiers` |
| Band (2490-2819) | `characters/*` |
| Director (2820-2908) | `render/director` |
| Highway (2909-3196) | `gameplay/highway`, `instruments/neckSkin` |
| Binds, Input, Pad, PadUI (3197-3734) | `input/*`, `ui/*` |
| Engine (3735-4204) | `core/loop`, `gameplay/session`, `ui/hud` |

Nomor baris dari `index.html` pada commit `1fa7aa3`. Nomor ini akan basi begitu migrasi dimulai.

## 4. Aturan dependensi

1. `core` tidak mengimpor modul lain.
2. `ui` hanya berbicara dengan modul lain lewat store dan event bus.
3. `render` tidak mengimpor `gameplay`. Ia hanya membaca state dari store.
4. Setiap sistem visual mengimplementasikan `applyQuality(profile: QualityProfile)`.
5. Data (spec) tidak berisi logika. Builder mengubah spec menjadi mesh.
6. Judgement hanya membaca `audio/clock`, tidak pernah waktu frame.

## 5. Data model

Semua spec berversi (`schemaVersion`) dan divalidasi pada batas kepercayaan: profil yang di-import, Custom Song, dan manifest aset.

```ts
type BodyType = 'skinny' | 'regular' | 'heavy' | 'tall' | 'short';

interface CharacterSpec {
  schemaVersion: 1;
  seed: number;                 // uint32, deterministik untuk NPC
  role: 'guitarist' | 'vocalist' | 'bassist' | 'drummer' | 'crowd';
  name?: string;                // hanya Gitaris
  body: BodyType;
  skinTone: number;             // indeks palet
  hair: { style: string; color: number };
  face: string;
  outfit: { id: string; tint: number };
  accessory: string | null;
}

interface GuitarSpec {
  schemaVersion: 1;
  body: 'double-cut' | 'single-cut' | 'v-body' | 'zap';
  finish: { kind: 'solid' | 'burst' | 'sparkle' | 'matte' | 'pearl' | 'gold-top'; primary: number; secondary?: number };
  hardware: 'chrome' | 'gold' | 'black';
  pickguard: 'none' | 'white' | 'black' | 'tortoise';
  strapColor: number;
}

interface NeckSkin {
  schemaVersion: 1;
  surface: 'rosewood' | 'maple' | 'neon' | 'carbon';
  inlay: 'dot' | 'block' | 'skull' | 'bolt';
  laneColors: [string, string, string, string, string];
  fretGlow: boolean;
}

interface Profile {
  schemaVersion: number;
  guitarist: CharacterSpec;
  band: { vocalist: number; bassist: number; drummer: number };   // seed
  locks: { vocalist: boolean; bassist: boolean; drummer: boolean };
  guitar: GuitarSpec;
  neckSkin: NeckSkin;
  picks: number;
  unlocks: string[];
  settings: {
    quality: 'auto' | 'low' | 'medium' | 'high' | 'ultra';
    keyScheme: 'ergo' | 'classic';
    binds: Record<string, string>;
    syncOffsetMs: number;
    reduceFlashing: boolean;
    reduceShake: boolean;
    subtitles: boolean;
  };
  bests: Record<string, { grade: string; score: number }>;
}
```

`VenueSpec` dan `SongManifest` mengikuti pola yang sama. `Profile` punya fungsi migrasi per versi, dan export/import memvalidasi sebelum menerapkan.

## 6. Pembagian waktu frame

- Loop tunggal `requestAnimationFrame`. `dt` dijepit 0.05 seperti sekarang.
- Polling gamepad: `setInterval` 4 ms sekarang diganti pembacaan di loop kecuali profiling menunjukkan kebutuhan lain.
- Pause total saat `visibilitychange` ke hidden (belum ada sekarang).

## 7. Strategi test

- **Unit (Vitest):** judgement, builder chart, RNG seeded (determinisme), validator spec, migrasi profil, logika `FrameGovernor`, aturan kontras lineup.
- **Smoke (Playwright):** halaman boot, canvas ter-render dan tidak kosong, tidak ada error console, layar menu muncul.
- Tidak ada target coverage persentase. Kriteria: logika yang bisa rusak diam-diam punya test.
- Ini menggantikan "no test framework" di `docs/superpowers/specs/festival-venue-design.md:312`.

## 8. Risiko teknis

- Visual yang sudah dituning (haze, bobot shot, warna far-crowd) bisa bergeser saat three berpindah dari r128. Mitigasi: screenshot baseline sebelum upgrade, bandingkan setelahnya.
- `Post.rt` tidak memperhitungkan DPR dan tidak punya MSAA. Diperbaiki di Phase 2.
- Pembaruan buffer warna phone, bintang, dan roda setiap frame (`index.html:1945`, `2299`) perlu di-throttle per tier.
