# ADR-0006: Animasi hybrid, procedural berlapis dan klip keyframe

Status: diterima, 2026-11-20. Ada satu interpretasi yang perlu dikonfirmasi (lihat bawah).

## Konteks

Animasi band sekarang digerakkan `sin()` dari sinyal audio (`G.mid`, `G.bass`, `G.kick`, `G.snare`) pada rig berbasis pivot. Karakter baru bersifat parametrik (`CharacterSpec`), dan crowd perlu murah.

## Keputusan

Pendekatan hybrid:

- **Procedural berlapis** untuk crowd dan band: groove dasar dari audio, action state (strum, riff, windmill, solo berlutut, flinch saat miss, pose Overdrive), modifier kepribadian, dan IK ringan tangan kiri ke fretboard.
- **Klip keyframe** hanya untuk momen sinematik Gitaris (intro, finale).

## Interpretasi yang perlu konfirmasi

Klip dibuat sebagai keyframe track pada hierarki pivot rig dan dimainkan lewat `AnimationMixer`, bukan sebagai mesh skinned dari Blender. Ini cocok dengan `CharacterSpec`. Jika klip memang harus dibuat di Blender dengan skinning, ADR ini direvisi karena menambah kebutuhan rig skinned untuk Gitaris.

## Alternatif ditolak

- Hanya klip skeletal: bertentangan dengan karakter parametrik dan mahal untuk crowd.
- Hanya procedural: momen sinematik kurang ekspresif.

## Konsekuensi

- Dua sistem animasi harus dirawat, dengan batas yang tegas: klip hanya untuk Gitaris pada momen tertentu.
- Tidak ada file animasi untuk crowd dan band idle.
