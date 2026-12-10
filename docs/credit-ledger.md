# Credit Ledger

Anggaran: **$20 per bulan** untuk Genex (gambar, model 3D, dan audio). Semua aset AI dari Genex ([ADR-0008](adr/0008-ai-asset-sources.md), [ADR-0009](adr/0009-props-via-genex-model.md)).

## Aturan

1. Cek saldo dan harga sebelum setiap generate (`npx @genex-ai/cli-demo@latest doctor`).
2. Setiap generate dicatat, termasuk yang ditolak.
3. Aset diterima hanya jika lolos [gate QC](tech/asset-pipeline.md).
4. Jangan melewati batas bulanan.

## Harga Genex (diverifikasi lewat `doctor`, 2026-11-20)

1 kredit = $0.01. Tidak ada langganan untuk tools. Kredit tambahan dibeli sebagai pack lewat Stripe Checkout (ukuran minimum belum diketahui). Generate yang gagal dikembalikan otomatis. Kredit gratis bisa kedaluwarsa.

| Lane | Backend | Kredit per generate |
|---|---|---|
| `model` | Tripo | 35 (dasar; knob seperti `--texture`, `--face-limit` menambah harga di quote) |
| `image` | fal-image | 5 |
| `texture` | Gemini | 6 |
| `sfx` | ElevenLabs | 2 |
| `music` | ElevenLabs Music | 27 |
| `voice` | ElevenLabs Voice | 12 |

Lane lain (tidak dipakai): `video` 23, `character` 64, `character_motion` 46, `model_segment` 46, `model_rig` 29, `model_animation` 12.

Saldo 2026-11-20: **158 kredit**, dengan refill mingguan sampai 200 (berikutnya 26 November). Diasumsikan refill mengisi sampai lantai 200, bukan menambah 200.
Verifikasi `doctor` 2026-12-02 (CLI 1.46.6): awal **158 kredit**, setelah `prop.amp-stack` (`model`, 35 cr) tersisa **123 kredit**, 12/12 lane aktif. Harga nyata `--image --face-limit 4000 --texture standard`: **35 kredit**.

Meshy tidak dipakai lagi sejak 2026-12-02 (langganan dihentikan).

## Estimasi slice

| Kebutuhan | Jumlah (asumsi) | Kredit |
|---|---|---|
| Gambar konsep (`image`) | 15–30 | 75–150 |
| Texture (`texture`) | 6–10 | 36–60 |
| Musik (`music`) | 3–5 generate | 81–135 |
| SFX (`sfx`) | 30–45 | 60–90 |
| Suara announcer (`voice`) | 25 baris, 1–1.5 percobaan | 300–450 |
| Prop 3D (`model`) | 12–24 generate (6–8 prop × 2–3 percobaan) | 420–840+ (35 dasar per generate, belum termasuk knob) |
| **Total Genex** | | **972–1.725+** ($9,72–$17,25+) |

Total masih di bawah $20 per bulan bila knob menambah sedikit. Saldo gratis mingguan (refill ke 200) tidak cukup untuk batch prop sekaligus: cicil per minggu atau top-up. Harga nyata per kombinasi knob dicatat pada generate pertama.

Yang belum diketahui: panjang maksimum dan stem pada `music`, serta apakah biaya `voice` per baris atau per panjang teks. Keduanya diukur pada generate pertama.

## Alokasi bulan berjalan (batas atas, tentatif)

| Lane | Alokasi | Terpakai | Sisa |
|---|---|---|---|
| `image` | 150 | 0 | 150 |
| `model` | 840 | 140 | 700 |
| `texture` | 60 | 0 | 60 |
| `music` | 135 | 0 | 135 |
| `sfx` | 90 | 0 | 90 |
| `voice` | 450 | 0 | 450 |

## Catatan

| Tanggal | Layanan | Subjek | Prompt (path) | Kredit | Hasil | File |
|---|---|---|---|---|---|---|
| 2026-12-02 | MaPic (LAN, Qwen-Image 2.1) | `style-anchor` (try 1) | `docs/art/prompts/style-anchor.md` | 0 | Diterima | `docs/art/style-anchor-v1.png` |
| 2026-12-02 | MaPic (LAN, Qwen-Image 2.1 + rembg) | `prop.amp-stack` konsep (try 1) | `docs/art/prompts/props.md` | 0 | Diterima | `inbox/prop.amp-stack-concept.png` |
| 2026-12-02 | Genex `model` (Tripo, `--image --face-limit 4000 --texture standard`) | `prop.amp-stack` 3D (try 1, id `cmx5tupn901a43aml13g5xhym`) | `docs/art/prompts/props.md` | 35 | Diterima (QC Blender lolos, Draco) | `public/assets/models/amp-stack.glb` |
| 2026-12-02 | MaPic (LAN, Qwen-Image 2.1) | `kiki-turnaround` (try 1) | `docs/art/style-anchor-v1.png` (I2I ref) | 0 | Diterima | `docs/art/kiki-turnaround-v1.png` |
| 2026-12-02 | ElevenLabs Starter (direct offline) + Demucs `htdemucs_6s` | Lagu original *Voltage Overload* (2:15, 148 BPM) + 8 SFX + 16 Announcer (`Charlie`) | `docs/audio/prompts/phase6.md` | 1.799 cr ElevenLabs (0 cr Genex) | Diterima (stem gitar bersih, 0 ms drift, OGG) | `public/assets/songs/voltage-overload/*`, `public/assets/audio/{sfx,voice}/*.ogg` |
| 2026-12-02 | MaPic (VPN) + Genex `model` (`cmx63uo7h02qs3iqt1ei5hxll`) | `prop.speaker-tower` (try 1) | `docs/art/prompts/props.md` | 35 | Diterima (QC Blender 3.754 tri, Draco) | `public/assets/models/speaker-tower.glb` |
| 2026-12-02 | MaPic (VPN) + Genex `model` (`cmx63vd8w02q63amldhmp20jm`) | `prop.pyro-canister` (try 1) | `docs/art/prompts/props.md` | 35 | Diterima (QC Blender 3.704 tri, Draco) | `public/assets/models/pyro-canister.glb` |
| 2026-12-02 | MaPic (VPN, try 2 bersih) + Genex `model` (`cmx6421cx02ra3aml2bjzidz9`) | `prop.road-case` (model try 1) | `docs/art/prompts/props.md` | 35 | Diterima (QC Blender 3.748 tri, Draco) | `public/assets/models/road-case.glb` |
| 2026-12-03 | MaPic (LAN, Qwen-Image, I2I ref `anime-guitarist-kiki.png`) | `body-turnaround-hybrid` depan, 5 body type (try 1) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/body/body-turnaround-hybrid.png` |
| 2026-12-03 | MaPic (LAN, Qwen-Image, I2I ref `anime-guitarist-kiki.png`) | `body-turnaround-hybrid` samping, 5 body type (try 1) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/body/body-turnaround-hybrid-side.png` |
| 2026-12-03 | MaPic (LAN, Qwen-Image) | `top-sheet` 10 TOP (try 1, I2I body ref) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/outfits/top-sheet.png` |
| 2026-12-03 | MaPic (LAN, Qwen-Image) | `fabric-detail` 6 swatch (try 1) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/materials/fabric-detail.png` |
| 2026-12-03 | MaPic (LAN, Qwen-Image) | `bottom-sheet` 8 BOTTOM (try 3; try 1–2 gagal koneksi) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/outfits/bottom-sheet.png` |
| 2026-12-03 | MaPic (LAN, Qwen-Image) | `feet-sheet` 7 FEET (try 3; try 1–2 gagal koneksi) | `docs/art/prompts/characters-v2.md` | 0 | Diterima | `refs/characters/outfits/feet-sheet.png` |
| 2026-12-10 | ElevenLabs Starter `/v1/music` + Demucs `htdemucs_6s` | Setlist #1 *Garage Day Parade* (1:48, 120 BPM) (try 1) | `scripts/audio/setlist.json` | 1.350 cr ElevenLabs | Diterima (BPM 119.999, stem gitar bersih) | `public/assets/songs/garage-day-parade/*` |
| 2026-12-10 | ElevenLabs Starter `/v1/music` + Demucs `htdemucs_6s` | Setlist #2–#12, 11 lagu (try 1 semua; *Neon Highway* build ulang tanpa generate ulang) | `scripts/audio/setlist.json` | 18.127 cr ElevenLabs (counter 3.257 → 21.384; per lagu ≈ durasi × 12.3, lihat `docs/audio/prompts/setlist-v1.md`) | Diterima sementara (cek otomatis BPM/stem/vokal lolos); QC dengar user di review akhir | `public/assets/songs/*/` |
