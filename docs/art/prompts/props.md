# Prompt Prop Statis

Status: draf, belum di-generate. Jalur: Genex `image --transparent` (gambar konsep) → Genex `model --image` (Tripo) → Blender (QC, cleanup) → GLB. Lihat [ADR-0009](../../adr/0009-props-via-genex-model.md).

Uji **satu prop dulu** (`prop.amp-stack`) dan periksa konsistensi gaya sebelum mengerjakan sisanya.

## Alur per prop

Jalankan dari folder inbox `D:\Occupation\Porto\Project-LLM\Game\rock-n-goofy2-inbox\`, bukan dari repo.

1. Gambar konsep (5 kredit per percobaan, maksimal 2):
   ```
   npx @genex-ai/cli-demo@latest image "<deskripsi prop>, <blok gaya>" --transparent --out-dir . --json
   ```
2. Pilih satu gambar dan beri nama `{id}-concept.png`.
3. Model 3D (minimal 35 kredit per percobaan, maksimal 2):
   ```
   npx @genex-ai/cli-demo@latest model "<deskripsi prop>" --image ./{id}-concept.png --face-limit 4000 --texture standard --out-dir . --json
   ```
4. GLB tersimpan di folder inbox. Agent mengimpor dan QC di Blender.

## Blok gaya (ditambahkan ke setiap prompt gambar konsep)

```
stylized low-poly game prop concept, chunky exaggerated proportions, clean silhouette, flat toon shading with a bright rim light, near-black body with hot magenta and cyan accents, three-quarter view, single object centered, even neutral lighting, no text, no logos, no real brands, no watermark
```

## Preset Genex `model`

Flag diambil dari `model --help` (2026-12-02). Tiap knob menambah harga di quote CLI; harga total per kombinasi belum diverifikasi, jadi baca quote sebelum menyetujui.

| Flag | Nilai | Alasan |
|---|---|---|
| `--image` | gambar konsep PNG transparan | Bentuk dan warna mengikuti konsep yang sudah disetujui |
| `--face-limit` | 4000 | Budget prop maksimal 5k tri setelah cleanup |
| `--texture` | `standard` | `detailed` lebih mahal dan tidak perlu untuk toon shading |
| `--geometry detailed` | tidak dipakai | Detail halus hilang di toon shading, menambah biaya |
| `--quad` | tidak dipakai | Three.js memakai triangle |
| `--low-poly` | tidak dipakai di percobaan 1 | Coba di percobaan 2 bila hasil terlalu halus atau tri terlalu banyak |
| `--parts`, `--auto-size` | tidak dipakai | Prop statis satu mesh, skala diatur di Blender |
| `--out-dir`, `--json` | `.`, aktif | Simpan ke inbox, output terbaca agent |

## Prop

Budget tri tentatif: maksimal 5k setelah decimate di Blender. Skala dan pivot mengikuti gate QC di [asset-pipeline](../../tech/asset-pipeline.md).

| ID | Deskripsi (awal prompt) |
|---|---|
| `prop.amp-stack` | Guitar amp stack: two chunky speaker cabinets under an amp head, oversized knobs with one knob visibly larger and red-tipped, cartoonish grille cloth, a tiny glowing red power light. |
| `prop.speaker-tower` | Tall festival speaker tower: a narrow column of stacked speaker boxes with round tweeters, slightly tilted top section, cables hanging down, a scaffold foot. |
| `prop.monitor-wedge` | Stage monitor wedge: an angled floor speaker with a chunky rubber foot, round grille, scuffed corners. |
| `prop.road-case` | Road flight case: a black case with metal corners, rivets, wheels and latches, decorated with plain colorful sticker shapes. |
| `prop.pyro-canister` | Stage pyro flame projector on a short tripod: a chunky metal canister with a flared nozzle and a warning stripe band, no flame. |
| `prop.mic-stand` | Microphone stand with a heavy round base, a bendy neck and an oversized chunky microphone, a small coil of cable at the base. |
| `prop.banner-pole` | Festival banner pole: a tall pole with a crossbar holding a tattered abstract banner with a lightning bolt emblem, rope tied at the bottom. |
| `prop.confetti-cannon` | Confetti cannon: a chunky cylinder cannon with a wide mouth on a small stand, colorful paper tube stripes, no confetti. |

## Catatan hasil

| ID | Percobaan | Tanggal | Kredit `image` | Kredit `model` | Diterima | File |
|---|---|---|---|---|---|---|
| `prop.amp-stack` | 1 | 2026-12-02 | 0 (MaPic LAN) | 35 (`--image --face-limit 4000 --texture standard`, id `cmx5tupn901a43aml13g5xhym`) | Ya (3.790 tri, Draco, 1,5 m, pivot dasar, depan +Z) | `public/assets/models/amp-stack.glb` |
| `prop.speaker-tower` | 1 | 2026-12-02 | 0 (MaPic VPN) | 35 (`--image --face-limit 4000 --texture standard`, id `cmx63uo7h02qs3iqt1ei5hxll`) | Ya (3.754 tri, Draco, 0 non-manifold/hole) | `public/assets/models/speaker-tower.glb` |
| `prop.pyro-canister` | 1 | 2026-12-02 | 0 (MaPic VPN) | 35 (`--image --face-limit 4000 --texture standard`, id `cmx63vd8w02q63amldhmp20jm`) | Ya (3.704 tri, Draco, 0 non-manifold/hole) | `public/assets/models/pyro-canister.glb` |
| `prop.road-case` | 1 (konsep 2x di MaPic, model 1x) | 2026-12-02 | 0 (MaPic VPN) | 35 (`--image --face-limit 4000 --texture standard`, id `cmx6421cx02ra3aml2bjzidz9`) | Ya (3.748 tri, Draco, 0 non-manifold/hole) | `public/assets/models/road-case.glb` |
