# Style Anchor

Status: diterima (v1, 2026-12-02) lewat MaPic lokal (`Qwen-Image 2.1`, 0 kredit Genex). Awalnya direncanakan lewat Genex `image` (5 kredit/percobaan, maks 3 percobaan = 15 kredit).

Gambar ini menjadi acuan visual untuk menilai konsistensi semua generate berikutnya, dan bisa dipakai sebagai input `--edit` bila perlu. Lane `image` tidak punya flag referensi gaya (hanya `--edit`), jadi gaya dikunci dengan blok prompt gaya yang sama di setiap generate (lihat [props.md](props.md)).

## Prompt

```
Key art for a goofy-heroic stadium rock video game. Stylized caricature, 3D render look with flat toon shading in three tonal bands and a bright rim light. A short, hyperactive guitarist with giant spiky hair holds a guitar almost bigger than their body and strikes a power pose on a festival stage, a lightning bolt arcing from the guitar into the night sky. Exaggerated proportions: oversized head, big hands, chunky shapes. Background: dark festival stage with neon stage lights, a ferris wheel and skyline in silhouette, stage haze, and glowing phone lights in the crowd. Limited palette: near-black ink #0E0A14, hot magenta #FF2E93, electric yellow #FFE600, cyan #19E3FF, off-white #F4EFE6. Clean bold silhouettes. No text, no logos, no real brands, no watermark.
```

## Syarat diterima

- Palet mengikuti token Art Bible, tanpa warna liar di luar palet.
- Siluet karakter terbaca jelas pada latar gelap.
- Shading toon (3 pita tonal) dan rim light terlihat.
- Tidak ada teks, logo, atau merek yang terbaca.
- Proporsi karikatur: kepala besar, tangan besar, gitar raksasa.

## Hasil

| Percobaan | Tanggal | Kredit | Diterima | File |
|---|---|---|---|---|
| 1 (MaPic, 1024px, 40 steps) | 2026-12-02 | 0 (MaPic LAN) | Ya | `docs/art/style-anchor-v1.png` (mentah: `inbox/style-anchor-try1.png`) |
