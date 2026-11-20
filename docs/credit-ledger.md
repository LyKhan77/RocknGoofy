# Credit Ledger

Batas total: **$20 per bulan** untuk semua layanan generate (Genex dan ElevenLabs; ElevenLabs juga dipakai untuk gambar, lihat [ADR-0007](adr/0007-images-via-elevenlabs.md)). Jika salah satu layanan ternyata punya kredit terpisah, perbarui baris ini.

## Aturan

1. Cek saldo dan harga sebelum setiap generate.
2. Setiap generate dicatat, termasuk yang ditolak.
3. Aset diterima hanya jika lolos [gate QC](tech/asset-pipeline.md).
4. Alokasi per layanan diisi setelah Phase 0 memverifikasi harga. Jangan melewati batas bulanan.

## Alokasi bulan berjalan

| Layanan | Alokasi | Terpakai | Sisa |
|---|---|---|---|
| Genex | (isi setelah Phase 0) | | |
| ElevenLabs (audio + gambar) | (isi setelah Phase 0) | | |

## Catatan

| Tanggal | Layanan | Subjek | Prompt (path) | Biaya | Hasil | File |
|---|---|---|---|---|---|---|
| | | | | | | |
