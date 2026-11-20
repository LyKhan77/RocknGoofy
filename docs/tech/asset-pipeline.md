# Asset Pipeline

## 1. Prinsip

Procedural-first untuk apa pun yang beranimasi atau bisa dikustomisasi. Aset hasil generate AI hanya untuk benda statis, dan wajib lolos gate QC sebelum masuk repo. Anggaran kredit: $20 per bulan, dicatat di [credit-ledger](../credit-ledger.md).

## 2. Alur per kelas aset

| Kelas | Alur | Alasan |
|---|---|---|
| Gitaris, band | konsep (ElevenLabs Image) → `img2threejs` membangun rig dasar dan part library → builder dari `CharacterSpec` | Rig sudah berbasis pivot, outfit dan tubuh parametrik |
| Gitar dan NeckSkin | 100% procedural (`GuitarSpec`, texture canvas atau shader) | Harus bisa dipilih dan dikustomisasi |
| Crowd | Archetype parametrik di `InstancedMesh` | GLB skinned per orang terlalu mahal untuk ribuan instance |
| Prop statis (6–8 buah) | Genex → cleanup Blender → GLB (Draco, KTX2) | Statis, aman diganti model hasil generate |
| Texture tambahan | ElevenLabs Image atau generator texture → tileable → KTX2 | Lewat gate yang sama |
| Audio | ElevenLabs → normalisasi → manifest | Lihat [audio-bible](../design/audio-bible.md) |

Blender dipakai untuk QC, cleanup, dan bake. Sculpt manual hanya untuk kasus yang tidak bisa diselesaikan oleh jalur di atas.

## 3. Konsep gambar

Gambar dibuat di ElevenLabs (Image & Video) oleh pemilik proyek. Tool ElevenLabs tidak terhubung ke sesi pengembangan, jadi hasilnya disimpan manual ke `docs/art/` lalu dibaca dari sana. Biaya per gambar tampil di antarmuka sebelum generate, dan dicatat di [credit-ledger](../credit-ledger.md).

1. Buat dan setujui satu gambar **style anchor**.
2. Setiap generate karakter memakai anchor sebagai referensi. Hasilnya turnaround sheet (depan, samping, belakang, A-pose, latar polos).
3. Hasil final disimpan di `docs/art/` dengan nama `{subjek}-{versi}.png`.

## 4. Alur prop statis

1. Tulis prompt, simpan di `docs/art/prompts/`.
2. Generate lewat Genex. Cek saldo kredit lebih dulu.
3. Impor ke Blender, cek skala dan orientasi, letakkan di tanah.
4. Cleanup: decimate ke budget, UV ulang jika perlu, bake texture, buang material berlebih.
5. Ekspor GLB dengan kompresi Draco, texture KTX2.
6. Jalankan validator manifest, lihat di game dengan quality tier Low dan High.
7. Catat provenance.

Generator 3D yang aktif di Blender pemilik proyek belum diverifikasi. Cek `get_addon_status` sebelum generate apa pun.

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

## 8. Catatan merek dagang

Jangan memakai nama merek gitar, amp, atau band nyata di aset, UI, atau prompt yang menghasilkan logo. Bentuk generik saja.
