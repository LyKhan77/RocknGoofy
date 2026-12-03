# Art Bible

## 1. Arah visual

**Anime / Manga Rock Festival — kombinasi Anime Cel-Shaded × Stylized Photorealistic PBR** (terinspirasi *Hi-Fi RUSH* / *Guilty Gear* / *Persona 5*):
- **Karakter — Hybrid (Fase 2):** kulit, wajah & rambut tetap **Anime Cel-Shaded** (toon ramp tegas, outline tinta, mata anime). **Body, pakaian & sepatu** memakai **Stylized Photorealistic PBR** (`MeshPhysicalMaterial` lewat `fabricKit`: cotton, denim, leather, nylon, knit, mesh, rubber, canvas, metal). Body adalah loft procedural per `BodyType` (`src/characters/body/`), pakaian adalah shell offset dari ring body yang sama (`src/characters/garments/`). Spec: `docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md`.
- **Alat Musik (Gitar/Bass/Drum/Mic) & Prop Panggung:** Stylized PBR + Cel Accent (`MeshPhysicalMaterial` dengan `clearcoat` kilap cat bodi, `metalness`/`roughness` chrome & kayu terkalibrasi, memantulkan cahaya panggung lewat IBL `PMREM`).
- **Environment & Lighting:** PBR Atmospheric Stage dengan `THREE.ColorManagement.enabled = true`, IBL environment map, directional shadow map (`PCFShadowMap`) + contact shadows, dan ACES Filmic exposure grading dalam satu mood panggung yang menyatu.

Semua gambar referensi gaya disimpan lokal di `refs/` (di `.gitignore`, dihasilkan via MaPic 0 cr) dan seluruh aset procedural diekspor ke `exports/glb/*.glb` untuk inspeksi langsung di Blender/3D Viewer.

## 2. Palet token

| Token | Hex | Pemakaian |
|---|---|---|
| ink | `#0E0A14` | Latar, siluet |
| ink-2 | `#1A1326` | Panel, bayangan |
| magenta | `#FF2E93` | Aksen utama, lampu |
| volt-yellow | `#FFE600` | Petir, highlight, tombol utama |
| cyan | `#19E3FF` | Aksen sekunder, LED |
| paper | `#F4EFE6` | Teks, kertas poster |
| danger | `#FF3D2E` | Zona merah dial, miss |

Warna lane default memakai palet Okabe-Ito yang aman untuk buta warna: `#E69F00`, `#56B4E9`, `#009E73`, `#F0E442`, `#D55E00`. Warna lane bisa diganti lewat `NeckSkin`, jadi bentuk gem selalu menjadi pembeda tambahan.

Palet rambut dan outfit (8 warna) diturunkan dari token di atas, tanpa warna di luar palet.

## 3. Proporsi karakter

Kepala sekitar 1/3.5 tinggi badan untuk semua tipe. Angka tentatif, divalidasi saat rig dasar dibuat.

| Tipe badan | Tinggi | Lebar | Kepala |
|---|---|---|---|
| Kurus | 1.05 | 0.80 | 1.00 |
| Regular | 1.00 | 1.00 | 1.00 |
| Gendut | 0.95 | 1.35 | 1.00 |
| Tinggi | 1.20 | 0.95 | 0.95 |
| Pendek | 0.80 | 1.00 | 1.15 |

Gitar selalu sekitar 1.3 kali tinggi torso pemainnya, apa pun tipe badannya.

## 4. Wardrobe bersama

Satu library dipakai Gitaris, band, crowd tier A, dan crowd tier B.

- **Hair (12 gaya Anime/Rock, 0% overlap wajah via scalp `(u, v)` + tapered ribbon-loft):** Spiky Shonen (default Kiki), Twin-Tails, Wolf-Cut, Pompadour, Visual-Kei, High Ponytail, Mohawk, Long Metal, Rock Afro, Anime Bob, Undercut Flame, Bald + Beard.
- **Outfit tersegmen (Fase 2), 25 item:**
  - **TOP (10):** Band Tee, Leather Jacket, Studded Vest, Hoodie, Hawaiian, Raver Mesh, Varsity, Tank Top, Gakuran, Dino Hoodie.
  - **BOTTOM (8):** Skinny/Ripped/Baggy Jeans, Cargo, Leather Pants, Plaid Skirt (+legging), Shorts (+fishnet), Track Pants.
  - **FEET (7):** High-Tops, Low Canvas, Combat Boots, Platform Creepers, Skate Shoes, Knee Boots, Chelsea Boots.
  - Tiap segmen punya warna utama + aksen. Outfit v1 lama dipetakan lewat `V1_OUTFIT_MAP`.
  - Crowd tier A memakai LOD `low` (≤ 3k tris, material toon, rambut berupa cap).
- **Accessory (3):** kacamata hitam, headband, topi.
- **Prop role (rebuilt via `img2threejs` + `MeshPhysicalMaterial` PBR, diekspor ke `exports/glb/*.glb`):** mic & boom stand ber-grille kawat + kabel XLR spiral, bass offset 4-senar, drum kit 5-piece crimson lacquer + simbal hammered brass. Menempel terpisah dari karakter.

Semua outfit punya tint yang diambil dari palet. Slot wajah punya 4–6 varian.

## 5. Gitar

Nama bentuk body generik karena nama model gitar populer adalah merek dagang. Jangan memakai nama merek di aset atau UI.

- **Body (4):** double-cut, single-cut, V-body, Zap-body (bentuk petir, novelty).
- **Finish (6):** solid, sunburst, sparkle, matte, pearl, gold-top, masing-masing dengan warna dari palet.
- **Hardware:** chrome, gold, black. **Pickguard:** none, white, black, tortoise.
- **Material kit bersama:** wood, metal, sparkle, matte. Satu set shader/texture untuk gitar dan NeckSkin.

### NeckSkin

- **Surface:** rosewood, maple, neon, carbon. Texture tileable dihasilkan procedural (canvas atau shader). Texture hasil AI boleh ditambahkan sebagai ekstensi lewat gate QC.
- **Inlay:** dot, block, skull, petir. Fret glow opsional.
- Highway memakai NeckSkin sebagai permukaan, jadi harus terbaca di bawah gem pada semua tier kualitas.

## 6. Crowd

Tiga tier (budget di [graphics-scalability](../tech/graphics-scalability.md)):

- **A (sekitar 40):** dekat panggung, mesh khusus dari wardrobe, animasi sendiri.
- **B (1200, pit):** satu geometri bersama. Tipe badan lewat skala per-instance, outfit lewat warna dan indeks atlas per-instance.
- **C (4000, far):** siluet bertint, seperti sekarang.

Variasi tipe badan: kurus, regular, gendut, tinggi, pendek. Perilaku mengikuti tahap energi crowd dari GDD.

## 7. Venue: Festival

Festival tetap procedural dan dipertahankan (sky dome, ferris wheel, skyline, palm, light mast, LED wall, truss, haze). Peningkatan slice:

- 6–8 prop statis dari lane `model` Genex yang dibersihkan di Blender, dengan prompt di [docs/art/prompts](../art/prompts/props.md): stack amp, speaker tower, banner pole, riser berlogo, canister pyro, flight case, mic stand, dan satu prop lagi sesuai kebutuhan.
- Konten LED wall bergilir yang terhubung ke tahap energi crowd.
- Pyro dan konfeti untuk Overdrive.
- Seluruh stage dibungkus `VenueSpec` agar venue lain bisa ditambah pasca-slice.

## 8. FX & 3D AMP-TO-11 HUD

- **3D AMP-TO-11 Widget (`src/render/ampHud3d.ts`, `exports/glb/amp-dial-3d.glb`):** mini 3D tube guitar amp head + speaker cabinet di sudut kiri bawah HUD dengan knob krom fisik berputar `0 → 11`, 2 speaker cone 3D memompa sesuai bass/kick, 2 tabung vakum kaca membara, 3 busur listrik 3D Volt-Yellow + shockwave ring saat Overdrive, dan kepala amp mental terbuka + asap 3D + percikan sekring saat Amp Blown.
- **Petir Overdrive panggung:** 3-branch 3D Volt-Yellow/Cyan lightning bolt dari gitar Kiki ke langit + pooled flash light + rising stage embers saat dial ≥ 7. Seluruh efek kedip tunduk pada "Kurangi kedipan" (WCAG ≤ 3 Hz).
- **Amp meledak:** asap dan percikan, tanpa kedipan penuh layar.
- Strobo dibatasi maksimal 3 kedipan per detik.

## 9. Proses konsep

1. Satu gambar **style anchor** dibuat dan disetujui. Lane `image` Genex tidak punya flag referensi gaya, jadi gaya dikunci dengan blok prompt gaya yang sama di setiap generate. Anchor dipakai untuk menilai konsistensi dan sebagai input `--edit` bila perlu.
2. Konsep karakter dibuat sebagai turnaround sheet: depan, samping, belakang, A-pose, latar polos. Disimpan di `docs/art/`.
3. Sheet menjadi kontrak untuk `img2threejs` saat membangun rig dasar dan part library.
4. Provenance setiap gambar dicatat di [credit-ledger](../credit-ledger.md).
