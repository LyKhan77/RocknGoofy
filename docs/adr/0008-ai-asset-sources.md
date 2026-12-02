# ADR-0008: Sumber aset AI: Genex untuk gambar dan audio, Meshy semi-manual untuk 3D

Status: diterima, 2026-11-20. Menggantikan [ADR-0007](0007-images-via-elevenlabs.md). Bagian "Model 3D" digantikan oleh [ADR-0009](0009-props-via-genex-model.md) dan bagian "Gambar konsep" digantikan oleh [ADR-0010](0010-images-via-mapic.md) pada 2026-12-02. Bagian audio tetap berlaku.

## Konteks

`genex doctor` pada 2026-11-20 menunjukkan 12 lane aktif: `model` (Tripo), `image` (fal-image), `texture` (Gemini), `sfx`, `music`, dan `voice` (ElevenLabs), plus lane karakter dan animasi. Saldo 158 kredit dengan refill mingguan ke 200. 1 kredit = $0.01 dan tidak ada langganan untuk tools. Pemilik proyek juga punya akun Meshy yang sudah login di browser. Generator 3D di addon Blender (Tripo, Hunyuan3D, Hyper3D, Meshy) semuanya off dan tidak dibutuhkan.

## Keputusan

- **Gambar konsep:** lane `image` Genex (5 kredit), bukan ElevenLabs, karena Genex tidak menyediakan ElevenLabs untuk gambar.
- **Audio:** lane `sfx`, `music`, `voice` Genex, yang memakai ElevenLabs.
- **Model 3D (prop statis):** dibuat di web Meshy oleh pemilik proyek memakai prompt dari `docs/art/prompts/` (semi-manual). GLB mentah disimpan di folder inbox di luar repo. Claude mengimpor, melakukan QC dan cleanup di Blender lewat MCP, lalu mencatat provenance. Cadangan: lane `model` Genex (Tripo, 35 kredit).
- Lane karakter dan animasi Genex tidak dipakai (bertentangan dengan [ADR-0002](0002-procedural-first-assets.md) dan [ADR-0003](0003-unified-characterspec.md)).
- CLI Genex dijalankan dari folder kerja di luar repo, karena ia menulis konfigurasi agent workspace ke folder tempat ia berjalan.

## Alternatif ditolak

- Otomasi UI Meshy lewat Playwright di Brave: butuh setup baru (extension atau port debug), ToS Meshy tentang otomasi belum diverifikasi, UI web rapuh, dan port debug membuka kendali penuh atas sesi browser.
- Meshy API atau MCP resmi: kredit API dibeli terpisah (pay-before-you-go) dan belum jelas apakah saldonya berbagi dengan kredit web.
- Akun ElevenLabs terpisah, SpriteCook, dan Genex Pro: tidak dimiliki atau tidak diperlukan.

## Konsekuensi

- Konsistensi gaya antara fal-image dan Meshy belum teruji. Uji satu gambar dan satu prop sebelum batch.
- Lisensi komersial output Genex belum final, dan syarat Meshy per plan belum dicek. Risiko diterima untuk rilis gratis (lihat [asset-pipeline](../tech/asset-pipeline.md)).
- Lane `music` hanya menghasilkan satu mix instrumental tanpa stem, sehingga mekanik stem mute perlu dirancang ulang (lihat [audio-bible](../design/audio-bible.md)).
- Lane `voice` hanya punya 6 preset suara.
- Langkah manual di Meshy menambah waktu, tetapi pekerjaan itu memang harus melewati gate QC.
