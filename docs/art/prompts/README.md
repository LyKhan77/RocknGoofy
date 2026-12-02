# Prompt Generate Aset

Setiap aset AI punya prompt di folder ini. Prompt di-commit. Hasil mentah tidak di-commit dan disimpan di folder inbox di luar repo: `D:\Occupation\Porto\Project-LLM\Game\rock-n-goofy2-inbox\`.

## Alur

1. Tulis atau revisi prompt di folder ini.
2. Cek saldo (`doctor`), lalu jalankan generate.
3. Simpan hasil mentah ke folder inbox.
4. Impor ke Blender untuk QC dan cleanup, ekspor GLB, dan tambah entri manifest. Field `provenance.prompt` menunjuk ke file prompt di sini.
5. Catat di [credit-ledger](../../credit-ledger.md).

## Menjalankan Genex dari folder kerja

CLI menulis konfigurasi agent workspace ke folder tempat ia berjalan, jadi jalankan dari folder kerja di luar repo. Sintaks menurut dokumen Genex (belum diuji di sini):

```
npx @genex-ai/cli-demo@latest image "<prompt>" --out-dir <folder-inbox>
```

Opsi lane `image`: `--transparent`, `--edit`, `--remove-bg`, `--bg-mode`, `--clean`, `--inpaint`, `--upscale`. Opsi umum: `--no-wait`, `--json`, `--quiet`, `--out-dir`.

## Aturan prompt

- Bahasa Inggris, karena generator bekerja lebih baik.
- Tanpa teks, logo, atau merek nyata (lihat catatan merek dagang di asset-pipeline).
- Palet dari [art-bible](../../design/art-bible.md).
- Uji satu aset sebelum batch. Maksimal tiga percobaan per aset sebelum prompt direvisi.

## Isi

| File | Isi |
|---|---|
| [style-anchor.md](style-anchor.md) | Prompt gambar acuan gaya untuk semua generate berikutnya |
| [props.md](props.md) | Prompt untuk 8 prop statis |
