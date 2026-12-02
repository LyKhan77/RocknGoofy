# ADR-0009: Prop 3D lewat lane `model` Genex

Status: diterima, 2026-12-02. Menggantikan bagian "Model 3D" di [ADR-0008](0008-ai-asset-sources.md). Bagian gambar dan audio ADR-0008 tetap berlaku.

## Konteks

Pemilik proyek tidak lagi berlangganan Meshy. Lane `model` Genex (backend Tripo, 35 kredit dasar) sudah aktif di akun yang sama dengan lane gambar dan audio. `model --help` (CLI `@genex-ai/cli-demo`, 2026-12-02) menunjukkan:

```
genex model "<prompt>" [--image <path|url>]
Quality knobs: --texture standard|detailed|none · --geometry detailed · --quad · --low-poly
               --face-limit <n> · --parts · --auto-size   (masing-masing masuk ke quote harga)
Common:        --out-dir <dir> · --no-wait (lalu genex wait <id>) · --no-download · --json
```

## Keputusan

- Prop statis dibuat dengan `genex model "<prompt>" --image <gambar konsep>`. Gambar konsep berasal dari lane `image` dengan `--transparent`.
- Preset awal: `--face-limit 4000 --texture standard`. Knob lain hanya diuji bila hasil awal gagal QC (lihat [props.md](../art/prompts/props.md)).
- Alur setelahnya tidak berubah: GLB ke folder inbox, QC dan cleanup di Blender lewat MCP, ekspor GLB (Draco, KTX2), provenance di manifest.
- Semua kredit AI sekarang dari satu sumber (Genex) dan satu ledger.

## Alternatif ditolak

- Meshy web: langganan dihentikan.
- Generator 3D di addon Blender (Tripo, Hunyuan3D, Hyper3D, Meshy): butuh akun atau kunci API terpisah.
- Sculpt manual di Blender: terlalu lambat untuk 8 prop.

## Konsekuensi

- Biaya per percobaan minimal 35 kredit, ditambah knob yang dipilih. Harga total muncul di quote CLI dan belum diverifikasi.
- 8 prop × 2–3 percobaan = 560–840+ kredit, di atas saldo gratis mingguan (refill ke 200). Batch prop perlu dicicil per minggu atau top-up dalam batas $20 per bulan.
- Tidak ada lagi kewajiban atribusi CC BY dari Meshy. Lisensi output Genex tetap belum final (risiko diterima, lihat [asset-pipeline](../tech/asset-pipeline.md)).
- Konsistensi gaya antara gambar konsep (fal-image) dan model (Tripo) belum teruji. Uji satu prop sebelum batch.
