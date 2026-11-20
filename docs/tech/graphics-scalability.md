# Graphics Scalability

Target: desktop saja, dengan skala turun ke perangkat low-end. Sistem grafis harus optimal, adaptif, dan ramah spesifikasi ([ADR-0004](../adr/0004-adaptive-graphics.md)).

## 1. Kondisi sekarang (fakta)

- Dua tier (LOW/HIGH) dibaca sekali saat boot dari `localStorage`. Mengganti tier butuh reload (`index.html:462-469`).
- Pixel ratio dibatasi 1.5 (`:1204`). `Post.rt` berukuran `innerWidth × innerHeight` tanpa DPR (`:1082`). Render target tanpa `samples`.
- Tidak ada shadow map. Dynamic light: 2 di scene play, beberapa di venue (Ambient, Hemi, Directional, Rim, Strobe, 2 spot, Band spot/wash, blinder).
- Crowd dekat: 1200 instance, matriks ditulis tangan tiap frame. Far crowd 4000 di HIGH, 0 di LOW. Phone sea 900 di HIGH, 200 di LOW.
- Buffer warna phone, bintang, dan roda di-upload tiap frame.
- Belum ada deteksi GPU, belum ada penyesuaian runtime, belum ada penanganan `visibilitychange`.
- Belum pernah diprofil (tidak ada angka fps atau draw call).

## 2. Target

| Perangkat | Tier | Target |
|---|---|---|
| Intel Iris Xe, 1080p | High | 60 fps |
| Intel UHD 620, 4 GB RAM, render setara 720p | Low | 30 fps stabil |
| GPU lebih kuat | Ultra | 60 fps dengan MSAA dan render scale > 1 |

Unduhan awal maksimal 25 MB (gzip). Gameplay akurat pada 30 fps karena judgement memakai audio clock.

## 3. Tier (nilai awal, tentatif sampai Phase 0)

| Parameter | Low | Medium | High (sekarang) | Ultra |
|---|---|---|---|---|
| Render scale | 0.67 | 0.85 | 1.0 (DPR ≤ 1.5) | sampai DPR 2 |
| MSAA | 0 | 0 | 0 | 4 |
| Bloom | glow sprite | half-res, 1 blur | bright pass + 2 blur | seperti High, blur lebih lebar |
| Crowd tier A | 10 | 25 | 40 | 60 |
| Crowd tier B (instanced) | 300 | 700 | 1200 | 1500 |
| Crowd tier C (far) | 0 | 1500 | 4000 | 6000 |
| Phone sea | 200 | 500 | 900 | 1200 |
| Update matriks crowd | tiap 3 frame | tiap 2 frame | tiap frame | tiap frame |
| Repaint LED wall | 5 Hz | 10 Hz | 15 Hz | 15 Hz |
| Light dinamis | 2 | 4 | 6 | 6 + blinder |

Shadow map tidak dipakai di tier mana pun.

Urutan penurunan menurut rasio biaya terhadap dampak visual: render scale, bloom, crowd tier C, phone sea, update matriks, repaint LED, light dinamis.

## 4. Komponen

```ts
interface QualityProfile {
  tier: 'low' | 'medium' | 'high' | 'ultra';
  targetFps: 30 | 60;
  renderScale: { min: number; max: number };
  msaaSamples: 0 | 4;
  bloom: 'off' | 'half' | 'full';
  crowd: { featured: number; instanced: number; far: number; updateEvery: 1 | 2 | 3 };
  phones: number;
  ledHz: number;
  dynamicLights: number;
}
```

- **`QualityProfile`:** data murni per tier, tanpa logika.
- **`GpuProbe`:** membaca `WEBGL_debug_renderer_info`, `navigator.hardwareConcurrency`, dan `navigator.deviceMemory` bila ada. Menjalankan warm-up 3–5 detik di tier High, mengukur p95 frame time, lalu memilih tier awal. Hasil disimpan di profil. Info GPU dipakai hanya lokal, tidak dikirim ke mana pun.
- **`FrameGovernor`:** memantau p95 frame time dan mengatur render scale serta menandai kebutuhan turun tier.
- **`applyQuality(profile)`:** setiap sistem (crowd, post, phone sea, LED, light) menerapkan profil tanpa reload, memakai pool dan resize buffer.

## 5. FrameGovernor

1. Jendela bergulir 120 frame. Abaikan 60 frame pertama setelah scene berubah (kompilasi shader).
2. Jika p95 > target × 1.15 selama 2 detik: kurangi render scale 0.05, minimum 0.6.
3. Jika p95 < target × 0.8 selama 5 detik: naikkan render scale 0.05, sampai batas profil.
4. Jika sudah di render scale minimum dan masih di atas target selama 5 detik: tandai `tierDownPending`.
5. **Render scale boleh berubah kapan saja, dan tier fitur hanya berubah di batas lagu** (menu, jeda, hasil). Tidak ada crowd yang menghilang di tengah lagu.
6. Setelah perubahan tier, kenaikan tier terkunci 60 detik (hysteresis).
7. Pengukuran berhenti saat tab tersembunyi.

Mode Auto memakai governor. Memilih tier manual di Settings menonaktifkannya dan menerapkan profil tetap.

## 6. Perbaikan terkait

- `Post.rt` memperhitungkan DPR dan render scale.
- Throttle upload buffer warna per tier.
- Update matriks crowd dipindah dari JS per frame ke atribut instance atau shader di mana mungkin.
- `visibilitychange` menghentikan loop dan audio.
- Quality bisa diubah tanpa reload.

## 7. Observabilitas

`?debug=perf` menampilkan fps, p95 frame time, `renderer.info.render.calls`, tier aktif, dan render scale. Hanya lokal.

## 8. Phase 0

Sebelum angka di atas dikunci: ukur fps, frame time, dan draw call pada minimal dua perangkat berbeda kelas, di prototipe sekarang. Hasilnya disimpan di `docs/tech/baseline.md`.
