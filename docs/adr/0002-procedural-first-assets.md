# ADR-0002: Pipeline aset procedural-first

Status: diterima, 2026-11-20.

## Konteks

Aset yang perlu dibuat: band, Gitaris yang bisa dikustomisasi, gitar yang bisa dipilih dan diubah, crowd bervariasi bentuk tubuh dan outfit, serta prop panggung. Pilihan alat: gambar → `img2threejs`, gambar → Blender, atau model 3D hasil generate (Genex). Kredit terbatas ($20 per bulan) dan crowd mencapai ribuan instance.

## Keputusan

Pilih alat per kelas aset:

- Band dan Gitaris: konsep gambar, lalu `img2threejs` membangun rig dasar dan part library. Karakter dibangun dari `CharacterSpec`.
- Gitar dan NeckSkin: procedural penuh.
- Crowd: archetype parametrik di `InstancedMesh`.
- Prop statis: lane `model` Genex (lihat [ADR-0009](0009-props-via-genex-model.md)) → cleanup Blender → GLB (Draco, KTX2).
- Blender: QC, cleanup, bake. Bukan alat authoring utama.

## Alternatif ditolak

- Semua lewat Genex: topologi dan rig tidak konsisten, tidak bisa dikustomisasi, kredit habis cepat.
- Semua lewat Blender manual: terlalu mahal untuk solo dev, tidak parametrik.
- GLB skinned per anggota crowd: tidak bisa di-instance dengan murah.

## Konsekuensi

- Biaya awal part library lebih besar daripada empat model tetap.
- Variasi tambahan murah setelah builder ada.
- Genex hanya menyentuh sekitar 6–8 prop.
