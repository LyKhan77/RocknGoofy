# Asset Pipeline

## 1. Prinsip

Procedural-first untuk apa pun yang beranimasi atau bisa dikustomisasi. Aset hasil generate AI hanya untuk benda statis, dan wajib lolos gate QC sebelum masuk repo. Anggaran kredit: $20 per bulan, dicatat di [credit-ledger](../credit-ledger.md).

## 2. Alur per kelas aset

| Kelas | Alur | Alasan |
|---|---|---|
| Gitaris, band | konsep (Genex `image`) → `img2threejs` membangun rig dasar dan part library → builder dari `CharacterSpec` | Rig sudah berbasis pivot, outfit dan tubuh parametrik |
| Gitar dan NeckSkin | 100% procedural (`GuitarSpec`, texture canvas atau shader) | Harus bisa dipilih dan dikustomisasi |
| Crowd | Archetype parametrik di `InstancedMesh` | GLB skinned per orang terlalu mahal untuk ribuan instance |
| Prop statis (6–8 buah) | Genex `image --transparent` (konsep) → Genex `model --image` → cleanup Blender → GLB (Draco, KTX2) | Statis, aman diganti model hasil generate |
| Texture tambahan | Genex `texture` atau generator texture → tileable → KTX2 | Lewat gate yang sama |
| Audio | Genex `sfx`, `music`, `voice` (backend ElevenLabs) → normalisasi → manifest | Lihat [audio-bible](../design/audio-bible.md) |

Blender dipakai untuk QC, cleanup, dan bake. Sculpt manual hanya untuk kasus yang tidak bisa diselesaikan oleh jalur di atas.

## 3. Konsep gambar

Gambar dibuat lewat lane `image` Genex (5 kredit per gambar, [ADR-0008](../adr/0008-ai-asset-sources.md)). CLI dijalankan dari folder kerja di luar repo karena ia menulis konfigurasi agent workspace ke folder tempat ia berjalan. Hasil yang diterima disalin ke `docs/art/`, dan setiap generate dicatat di [credit-ledger](../credit-ledger.md). Prompt ada di [docs/art/prompts](../art/prompts/README.md).

1. Buat dan setujui satu gambar **style anchor**.
2. Lane `image` tidak punya flag referensi gaya, jadi gaya dikunci dengan blok prompt gaya yang sama di setiap generate, dan anchor dipakai untuk menilai konsistensi atau sebagai input `--edit`. Hasilnya turnaround sheet (depan, samping, belakang, A-pose, latar polos).
3. Hasil final disimpan di `docs/art/` dengan nama `{subjek}-{versi}.png`.

## 4. Alur prop statis

1. Tulis prompt, simpan di `docs/art/prompts/`.
2. Generate gambar konsep (`image --transparent`), lalu model lewat `model --image` ([ADR-0009](../adr/0009-props-via-genex-model.md), preset di [props.md](../art/prompts/props.md)). Cek saldo lebih dulu. GLB mentah disimpan di folder inbox di luar repo (`D:\Occupation\Porto\Project-LLM\Game\rock-n-goofy2-inbox\`).
3. Impor ke Blender lewat MCP, cek skala dan orientasi, letakkan di tanah.
4. Cleanup: decimate ke budget, UV ulang jika perlu, bake texture, buang material berlebih.
5. Ekspor GLB dengan kompresi Draco, texture KTX2.
6. Jalankan validator manifest, lihat di game dengan quality tier Low dan High.
7. Catat provenance.

Status Blender 2026-11-20 (`get_addon_status`): 5.2.0 LTS, addon terbaru, terhubung. Generator 3D di addon (Tripo, Hunyuan3D, Hyper3D, Meshy) dan library (Poly Haven, Sketchfab, Poly Pizza) semuanya off, dan tidak perlu diaktifkan karena generate dilakukan di luar addon. Blender hanya dipakai untuk impor, QC, cleanup, dan ekspor.

## 5. Gate QC

Aset ditolak jika salah satu terlanggar:

| Cek | Batas |
|---|---|
| Tri-count prop | Sesuai budget di manifest (tentatif, maksimal 5k tri per prop) |
| Texture | Maksimal 2048², KTX2 |
| Bentuk | Tidak ada hole, normal terbalik, atau non-manifold yang terlihat |
| Skala dan pivot | Satuan meter, pivot di dasar |
| Palet | Sesuai [art-bible](../design/art-bible.md) |
| Lisensi | Sumber dan lisensi tercatat |
| Perf | Tidak menambah draw call melebihi budget tier |

Budget tri karakter (tentatif): band maksimal 3k, crowd tier A maksimal 1.5k, tier B maksimal 300, tier C maksimal 60. Divalidasi di Phase 0.

## 6. Manifest

Setiap aset di `public/assets/` punya entri di `assets/manifest.json`, divalidasi saat build:

```json
{
  "id": "prop.speaker-tower",
  "file": "models/speaker-tower.glb",
  "kind": "model",
  "triangles": 3800,
  "bytes": 410000,
  "provenance": {
    "source": "genex",
    "prompt": "docs/art/prompts/speaker-tower.md",
    "date": "2026-12-01",
    "license": "...",
    "aiGenerated": true
  },
  "qc": { "passed": true, "checkedAt": "2026-12-02" }
}
```

Build gagal bila ada file di `public/assets/` yang tidak punya entri manifest.

## 7. Disclosure AI

Daftar `aiGenerated: true` dari manifest menjadi sumber untuk layar credits dan keterangan di halaman rilis.

Lisensi komersial output Genex belum final per 2026-11-20. Risiko ini diterima untuk rilis gratis non-komersial dengan syarat: provenance setiap aset tercatat di manifest, dan lisensi dicek ulang sebelum monetisasi atau rilis Steam. Aset yang bermasalah harus bisa diganti tanpa mengubah kode.

## 8. Catatan merek dagang

Jangan memakai nama merek gitar, amp, atau band nyata di aset, UI, atau prompt yang menghasilkan logo. Bentuk generik saja.
