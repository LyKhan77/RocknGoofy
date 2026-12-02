# ADR-0010: Gambar konsep lewat MaPic lokal (LAN)

Status: diterima, 2026-12-02. Menggantikan bagian "Gambar konsep" di [ADR-0008](0008-ai-asset-sources.md). Bagian audio ADR-0008 dan bagian model 3D [ADR-0009](0009-props-via-genex-model.md) tetap berlaku.

## Konteks

Pemilik proyek menjalankan server **MaPic MCP** lokal di LAN (`http://192.168.2.133:8281/mcp`, `Qwen-Image 2.1`, 2× RTX 5080, resolusi maksimal `1024×1024`). Berbeda dari lane `image` Genex (`fal-image`, 5 kredit/gambar, tanpa flag referensi gaya), MaPic:

- Gratis (**0 kredit Genex**), sehingga saldo Genex utuh untuk model 3D (`35 cr`) dan audio.
- Mendukung image-to-image (`images`, hingga 10 gambar referensi), sehingga `docs/art/style-anchor-v1.png` bisa langsung dipakai mengunci gaya.
- Menyediakan `remove_background` lokal di CPU yang menghasilkan PNG RGBA transparan siap masuk ke `genex model --image`.

Hasil uji end-to-end 2026-12-02 (`style-anchor-v1.png` → konsep `prop.amp-stack` di MaPic → `genex model` 35 kredit → QC Blender → `public/assets/models/amp-stack.glb`, 3.790 tri, Draco) lolos pada percobaan pertama dengan konsistensi gaya tinggi.

## Keputusan

- **Gambar konsep** (style anchor, konsep prop statis, turnaround karakter) dibuat lewat **MaPic** (`generate_image` + `remove_background` untuk aset transparan).
- **Cadangan:** lane `image` Genex (5 kredit) bila server MaPic LAN sedang tidak aktif.
- File mentah tetap masuk folder inbox di luar repo (`rock-n-goofy2-inbox\`), hasil diterima masuk `docs/art/`, dan provenance tetap dicatat di [credit-ledger](../credit-ledger.md) (kredit `0`).

## Alternatif ditolak

- Genex `image` sebagai jalur utama: memotong saldo kredit Genex dan tidak memiliki input referensi gaya (hanya `--edit`).
- ElevenLabs untuk gambar: tidak tersedia sebagai MCP maupun lane gambar di Genex.

## Konsekuensi

- Alokasi kredit Genex untuk `image` (75–150 kredit) bisa dialihkan ke `model` atau audio.
- Ketergantungan pada server LAN (`192.168.2.133:8281`); bila sedang offline, fallback ke Genex `image`.
- Provenance di manifest aset membedakan sumber gambar konsep (`mapic`) dan sumber mesh 3D (`genex`).
