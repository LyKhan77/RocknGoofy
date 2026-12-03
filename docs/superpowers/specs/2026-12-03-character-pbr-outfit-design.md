# Design: Karakter Hybrid PBR, Outfit Tersegmen & Character Creator Visual

Tanggal: 2026-12-03 · Status: **draft, menunggu persetujuan user**

Keputusan yang diambil user ditandai **[User]**. Keputusan yang diambil Claude sebagai usulan ditandai **[Claude]**, dan user boleh mengoreksinya.

---

## 1. Maksud & Alasan

Body karakter sekarang terlalu sederhana. Torso hanya 2 box (`wardrobe.ts:895`), dan box itu sekaligus berfungsi sebagai outfit. Lengan dan kaki memakai silinder 8 sisi, sepatu berupa box. Warna celana dan sepatu di-hardcode (`builder.ts:83-85`).

User ingin karakter tampil sebagai **aset Photorealistic PBR dengan gaya visual anime** yang lebih detail dan procedural. Outfit dipecah menjadi segmen **body (atasan) / leg (bawahan) / foot (sepatu)** dengan variasi lebih banyak. Character Creator harus menampilkan preview visual tiap segmen, bukan sekadar daftar tombol teks.

Ada satu bug terkait: mengganti Body Type ikut mengubah ukuran gitar.

## 2. Goals, Non-goals, Anti-goals

**Goals**
- Body procedural baru dengan anatomi terbaca: dada, pinggang, pinggul, bahu, siku, lutut, dan tangan dengan ibu jari. Proporsi dihitung langsung dari 5 `BodyType`.
- Outfit 3 segmen yang bisa dipilih independen: **TOP / BOTTOM / FEET**. Tiap segmen punya warna utama + aksen.
- Katalog: **10 TOP, 8 BOTTOM, 7 FEET**, dibandingkan 6 outfit torso yang ada sekarang.
- Material pakaian PBR (`MeshPhysicalMaterial`) dengan tekstur kain tileable.
- Character Creator Layout A: tab segmen, grid thumbnail 3D, kamera zoom per segmen, dan hover untuk mencoba item.
- Ukuran gitar dan bass konstan di semua body type.
- NPC band (vocalist, bassist, drummer) dan crowd Tier A memakai sistem outfit yang sama.

**Non-goals**
- Skinning atau `SkinnedMesh`. Rig tetap memakai pivot `THREE.Group`.
- Wajah 3D. Wajah decal anime tetap dipakai.
- Body type berbasis slider kontinu. Tetap 5 preset.
- Unlock outfit lewat Gear Shop. Semua outfit langsung tersedia.
- Mengubah koreografi di `animation.ts`. Tabel offset pose kecil per body type masih boleh ditambahkan bila tangan tidak bisa mendarat di instrumen dengan cara lain (lihat §5.4) **[Claude]**.

**Anti-goals** (dianggap gagal walau secara teknis jalan)
- Pakaian menembus body (clipping) pada salah satu dari 5 body type, di pose diam maupun gerak idle/groove **[User]**. Saat aksi ekstrem yang cepat (windmill, jump-split, power-slide, jumpKick), clipping kecil dan singkat ditoleransi **[User]**.
- Tangan fret dan strum tidak lagi mendarat di gitar atau bass pada body type mana pun.
- FPS turun terasa di tier Low atau Medium.
- Wajah atau rambut kehilangan keterbacaan anime dari jarak kamera panggung.
- Save Kiki lama milik pemain hilang setelah update.
- `src/ui/*` jadi mengimpor `three`.

## 3. Batasan

- **0 kredit tambahan.** Referensi gambar dibuat lewat MaPic MCP (0 cr). Tidak memakai `generate_3d` Blender atau Genex.
- **Alur aset:** MaPic membuat referensi di `refs/`, lalu `img2threejs` (analisis visual) dipakai untuk membangun builder TypeScript procedural, lalu `npm run export:glb` menghasilkan `.glb` di `exports/glb/` untuk inspeksi.
- Blender MCP dipakai untuk inspeksi dan detailing tekstur, bukan untuk memodel pakaian **[User]**.
- Bundle itch ≤ 25 MB unzipped (ADR-0005). Saat ini `18.37 MB`.
- `CharacterRig` (`builder.ts:30`) tetap kompatibel. `animation.ts` mengakses pivot rig 127 kali (`arms[].sh/el`, `legs[].hip/knee`, `pelvis`, `torso`, `head`, `instrument.rotation.z`). Nama pivot dan perilaku rotasinya tidak berubah. Posisi pivot boleh disesuaikan sedikit mengikuti anatomi baru.
- Batas modul UI: `src/ui/*` hanya mengimpor `../core/*`. Thumbnail dikirim ke UI sebagai data URL lewat snapshot, sama seperti `avatarUrl` di Band Lineup.
- Aturan `TODO.md`: overwrite penuh setiap kali slice selesai, dan tiap slice wajib lolos gate (build, test, e2e, screenshot visual).

## 4. Approaches

| # | Pendekatan | Trade-off | Status |
|---|---|---|---|
| 1 | **Body loft procedural + pakaian "shell" dari ring body yang sama.** Pakaian = offset ring body yang dipotong per segmen, ditambah part detail. | Pakaian otomatis pas di semua body type, variasi murah lewat parameter. Butuh fondasi matematika loft di awal. | **Dipilih [User]** |
| 2 | Mesh pakaian per item yang dibangun manual, lalu di-scale per body type. | Item pertama paling cepat jadi. Clipping harus dicek 5 body × N item. Scaling non-uniform mengulang jenis bug gitar. | Ditolak |
| 3 | Skinned mesh GLB dari Blender atau Genex. | Kualitas tinggi, tapi melanggar aturan 0 kredit dan alur procedural. | Ditolak |

Arah shading: **Hybrid [User]**. Kulit, wajah, dan rambut tetap cel-shading (`MeshToonMaterial` + outline tinta). Pakaian dan sepatu memakai PBR. Dasar keputusan: spike `.superpowers/spike/shading.ts`, yang menunjukkan Full PBR membuat rambut hitam keabu-abuan seperti logam dan wajah decal terlihat menempel.

Layout Creator: **A, tab + grid + kamera zoom [User]**.

## 5. Desain

### 5.1 Schema `CharacterSpec` v2

```ts
type TopId = 'bandTee' | 'leatherJacket' | 'studdedVest' | 'hoodie' | 'hawaiian'
  | 'raverMesh' | 'varsity' | 'tankTop' | 'gakuran' | 'dinoHoodie';
type BottomId = 'skinnyJeans' | 'rippedJeans' | 'cargoPants' | 'leatherPants'
  | 'plaidSkirt' | 'shorts' | 'trackPants' | 'baggyJeans';
type ShoeId = 'highTops' | 'lowCanvas' | 'combatBoots' | 'platformCreepers'
  | 'skateShoes' | 'kneeBoots' | 'chelseaBoots';

interface GarmentPick<T> { id: T; color: number; accent: number } // index ke ART_PALETTE_TINTS

interface CharacterSpec {
  schemaVersion: 2;
  seed: number; role: CharacterRole; name?: string;
  body: BodyType; skinTone: number;
  hair: { style: HairStyle; color: number };
  face: FaceId;
  top: GarmentPick<TopId>;
  bottom: GarmentPick<BottomId>;
  shoes: GarmentPick<ShoeId>;
  accessory: AccessoryId | null;
}
```

**Migrasi v1 → v2 [Claude]:** dilakukan di dalam `validateCharacterSpec`, yang menerima `schemaVersion` 1 dan 2. Payload v1 dipetakan lewat tabel di bawah. `outfit.tint` lama menjadi `top.color`, sedangkan warna lain memakai default item. Karena migrasi ada di validator, kedua jalur save ikut tercakup: save aktif `rockgoofy.profile.v2` (`Profile.guitarist`, `src/profile/profileStore.ts:25`) dan upgrade legacy `rockgoofy.band.v1` (`profileStore.ts:257`).

**Risiko rollback:** kode lama menolak guitarist v2, lalu `loadProfile` me-reset seluruh profil (picks, unlocks, skor terbaik). Risiko ini ditekan dengan satu kali rilis (§6).

| Outfit v1 | TOP | BOTTOM | FEET |
|---|---|---|---|
| `metalhead` | `bandTee` | `rippedJeans` | `combatBoots` |
| `punk` | `studdedVest` | `skinnyJeans` | `combatBoots` |
| `raver` | `raverMesh` | `cargoPants` | `platformCreepers` |
| `hawaiian` | `hawaiian` | `shorts` | `lowCanvas` |
| `hoodie` | `hoodie` | `trackPants` | `highTops` |
| `dino` | `dinoHoodie` | `trackPants` | `highTops` |

### 5.2 Body procedural (`src/characters/body/`)

- **`BodyFrame` [Claude]:** struct numerik yang diturunkan dari `BodyType`. Isinya: tinggi, panjang segmen, lebar bahu, dada, pinggang, pinggul, perut (untuk `heavy`), dan ketebalan lengan dan kaki. Struct ini menggantikan `BODY_PROPORTIONS` sebagai sumber dimensi. **`torso.scale` dihapus.** Kepala tidak lagi perlu kompensasi skala terbalik (`builder.ts:203`).
- **Loft:** tiap bagian tubuh adalah tumpukan ring elips di sepanjang sumbu tulang. Torso dari leher ke pelvis, lalu lengan atas, lengan bawah, paha, dan betis. Geometri dibangun dari fungsi profil per bagian, dengan UV natural: `u` mengelilingi ring, `v` di sepanjang tulang.
- **Tangan:** mitten bergaya anime dengan ibu jari terpisah, cukup untuk pose fret dan strum. Jari individual tidak dibuat.
- **Sendi:** siku dan lutut ditutup cap bola yang sedikit overlap, karena rig memakai pivot kaku tanpa skinning.
- **Kulit yang tertutup pakaian tidak dibangun.** Ring body dalam rentang yang ditutup garment dilewati. Ini mencegah z-fighting dan menghemat tris.
- Tiap mesh body dan garment ditempel ke pivot yang sudah ada, jadi `animation.ts` tidak berubah.

### 5.3 Garment shell (`src/characters/garments/`)

- `shellFromFrame(frame, range, offset, params)` mengambil ring body dalam rentang segmen, mendorongnya keluar sebesar `offset` ditambah `fit`, lalu menghasilkan tabung tertutup yang sesuai dengan pivot.
- Parameter per item: panjang lengan (none/short/long), panjang ujung (crop/regular/long), fit (tight/regular/loose/flare), jenis kerah, dan tudung.
- Part detail dibangun dengan primitif atau extrude: kerah, tudung, saku, ritsleting, stud, patch, tali sepatu, sol bertingkat, gesper, dan lipatan rok.
- Rok (`plaidSkirt`) berbentuk kerucut terpotong dari pinggul. Paha tetap memakai legging, sehingga gerak kaki tidak menembus rok.
- **Material `fabricKit.ts` [Claude]:** preset `MeshPhysicalMaterial`: cotton, denim, leather, nylon, knit, mesh, rubber, canvas, dan metal hardware. Tiap item punya material bawaan, misalnya jeans selalu denim. `color` dan `accent` hanya mewarnai material tersebut.
- **Tekstur [Claude]:** normal + roughness map tileable 512² `.webp`, dibake di Blender. Jumlahnya ±6 set (denim twill, grain kulit, rajut, ripstop, tread sol, kanvas), dengan target total < 1 MB. Semuanya dicatat di `public/assets/manifest.json`. Bila Blender belum tersedia, mulai dengan tanpa map, lalu tambahkan map belakangan.
- Outline tinta tetap ada pada shell garment karakter hero, supaya siluet anime terjaga.

### 5.4 Fix bug ukuran gitar

**Akar masalah:** `builder.ts:285` men-scale gitar dengan `0.85 × prop.height`. Gitar lalu ditempel ke `torso`, yang di-scale non-uniform `(width, height, depth)`. Hasilnya skala dobel dan gitar gepeng.

**Perbaikan:**
- Gitar ditempel ke anchor `strap` yang tidak ikut di-scale. Ukurannya konstan, sementara posisinya mengikuti dada dan perut body.
- **Tangan wajib tetap mendarat di instrumen untuk semua body type [Claude]:**
  - Panjang lengan dibuat seragam di semua body type. Yang berubah hanya ketebalannya.
  - Posisi anchor `strap` dihitung per body type supaya leher gitar bertemu tangan fret pada sudut lengan yang sekarang (`animation.ts:143-147`).
  - Kalau cara itu belum cukup, tambahkan tabel offset pose kecil per body type di `animation.ts`. Koreografinya sendiri tetap.
- Rotasi `instrument.rotation.z` dari `animation.ts` tetap berlaku.
- **Regression test:** ukuran bounding box world gitar dan bass sama di semua 5 body type (toleransi ±1%).

### 5.5 Character Creator, Layout A

- **Tab:** `BUILD` (body type, skin), `HEAD` (gaya rambut, warna rambut, ekspresi, aksesori), `TOP`, `BOTTOM`, `FEET`. Tiga tab terakhir masing-masing berisi grid kartu item, warna utama, dan warna aksen.
- **Thumbnail:** `PortraitRenderer` diperluas dengan mode segmen. Item dirender pada body Kiki saat itu, dengan kamera di-crop ke segmen terkait. Hasilnya di-cache per key `(item, warna, body)`. Render dilakukan bertahap, satu thumbnail per frame, saat tab dibuka supaya tidak terjadi hitch. Thumbnail dikirim ke UI sebagai data URL.
- **Kamera:** `setCreatorFocus` diperluas menjadi `setCreatorFocus(segment | false)` dengan framing per segmen: `HEAD` close-up, `TOP` setengah badan, `BOTTOM` pinggul sampai lutut, `FEET` rendah. Kamera bertransisi halus.
- **Hover = coba:** saat kursor atau fokus berada di kartu, karakter memakai item itu sementara. Pilihan baru disimpan saat klik atau Enter. Saat kursor keluar, karakter kembali ke pilihan tersimpan.
- **Navigasi:** `Q`/`E` atau LB/RB untuk pindah tab, panah atau D-pad untuk grid. Gaya tetap Thrash Neobrutalism (`tokens.css`).

### 5.6 NPC & crowd

- **Look NPC lama [User]:** slot yang sedang di-lock saat migrasi mempertahankan look-nya. Generator v1 dijalankan pada seed slot itu, outfit-nya dipetakan lewat tabel §5.1, lalu hasilnya disimpan sebagai spec beku di profil. Generator v1 disimpan sebagai fungsi legacy khusus untuk keperluan ini. Slot yang tidak di-lock memakai generator v2 dan boleh berubah.
- **Lineup generator:** setiap segmen dipilih acak dengan bias per role **[Claude]**, misalnya drummer cenderung `tankTop`, vocalist cenderung `leatherJacket`. TOP tetap unik di antara 4 personel. Aturan 4 body type berbeda dipertahankan.
- **Crowd Tier A:** opsi `buildCharacterRig(spec, { lod: 'low' })`. Ring lebih sedikit, tanpa part detail, tanpa outline, dan memakai material toon, bukan physical. Ada 60 rig yang di-scale 0.68 di jarak barricade, jadi detail tinggi tidak terlihat di sana.

### 5.7 Anggaran performa [Claude]

- **Hero:** ≤ 25k tris per karakter tanpa instrumen, ≤ 30 draw call per karakter (mesh di-merge per pivot × material).
- **Crowd LOD low:** ≤ 3k tris per rig.
- **Gate performa [Claude]:** dua ukuran, keduanya dibandingkan dengan baseline Slice 5 (Low `283 calls/132k tris`, Medium `342 calls/322k tris`).
  - Draw call dan tris per tier dicatat sebagai proxy.
  - FPS diukur sebagai median frame time selama 10 detik gameplay lewat Playwright, di mesin dev yang sama, sebelum dan sesudah. Regresi di Low/Medium tidak boleh lebih dari 5%.
- **Fallback per tier [Claude]:**
  - Low: pakaian hero memakai material toon, bukan physical.
  - Medium: pakaian tetap PBR tetapi tanpa normal map.
  - High/Ultra: PBR penuh.

### 5.8 Referensi & ekspor

- **MaPic (0 cr) → `refs/characters/`:** turnaround anatomi body Hybrid (5 body type), sheet TOP, sheet BOTTOM, sheet FEET, dan detail material (denim, kulit, sol). Item dibangun dengan `img2threejs` dari sheet tersebut.
- **`export:glb`:** menambah `character-<body>.glb` (5 file) dan `outfit-sheet-top|bottom|feet.glb` (semua item di mannequin). Setiap file diinspeksi di Blender dengan render turnaround dan cek overlap BVH antara body dan garment.

### 5.9 Testing

- **Unit:**
  - validasi v2 dan migrasi v1 → v2 (6 outfit lama)
  - invariansi ukuran gitar dan bass
  - clearance garment ke body: untuk setiap body type × item, sampel vertex kulit di rentang tertutup harus berada di dalam shell
  - clearance garment juga dicek pada frame sampel animasi idle/groove, bukan hanya pose diam
  - face clearance rambut tetap 0%
  - determinisme lineup dengan 4 body type unik
  - batas tris per LOD
- **E2E:** smoke test yang ada tetap lulus. Ditambah 1 skenario Creator: buka tab TOP, pilih item, lalu spec tersimpan.
- **Visual:** screenshot 4 tier dan screenshot Creator per tab, ditambah render Blender sebagai gate slice.

## 6. Garis besar Vertical Slice (final ada di rencana)

**Rilis [User]:**
- Slice 1 di-commit langsung ke `main`, sehingga langsung ter-deploy ke Vercel.
- Slice 2–6 dikerjakan di feature branch `feat/character-pbr-outfit`, lalu di-merge ke `main` sekali setelah QA Slice 6 lulus.
- Karena itu tidak perlu Creator sementara, dan risiko rollback save hanya terjadi sekali.

**Ketergantungan per slice [Claude]:**
- Referensi MaPic **memblokir** slice yang membangun aset (Slice 2–4), sesuai alur kerja user: MaPic dulu, baru `img2threejs`.
- Blender **tidak memblokir.** Penggantinya: screenshot turnaround dari Three.js dan test clearance di Vitest. Tekstur kain boleh menyusul.

1. **Fix gitar:** anchor strap, dengan regression test. Quick win yang bisa rilis sendiri.
2. **Referensi body dari MaPic dan `BodyFrame` loft:** termasuk schema v2 dan migrasi, dengan 1 item default per segmen. Game tetap bisa dimainkan dengan body baru.
3. **Katalog TOP:** 10 item, `fabricKit`, dan tekstur Blender.
4. **Katalog BOTTOM dan FEET:** 8 + 7 item.
5. **Character Creator Layout A:** thumbnail, zoom, dan hover-try.
6. **NPC dan crowd:** LOD, QA 4 tier, ekspor `.glb`, sinkronisasi docs (`DESIGN.md`, `art-bible.md`, `roadmap.md`), dan `TODO.md`.

## 7. Diserahkan ke builder

Asumsi **[Claude]**: tudung (`hoodie`, `dinoHoodie`) selalu turun. Bentuk body netral gender, karena proporsi hanya ditentukan oleh 5 body type.

Profil ring yang persis, angka offset dan fit, parameter material dan tekstur, ukuran thumbnail, kurva transisi kamera, prompt MaPic, dan nama file internal modul baru.

## 8. Ketergantungan dari user

- **MaPic MCP** terhubung ke sesi Claude Code. Server LAN `192.168.2.133:8281` hidup tapi butuh auth. Dibutuhkan mulai Slice 2.
- **Blender MCP:** addon diperbarui (`uvx mcp-for-blender install-addon`) lalu *Start MCP Server*. Dibutuhkan untuk tekstur di Slice 3 dan gate inspeksi.
