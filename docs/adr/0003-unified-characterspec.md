# ADR-0003: Satu `CharacterSpec` dan lineup berbasis seed

Status: diterima, 2026-11-20.

## Konteks

Gitaris harus bisa dikustomisasi. Tiga personel band dirancang random. Crowd butuh variasi bentuk badan dan outfit. Rancangan awal berupa empat model tetap tidak lagi cocok.

## Keputusan

- Semua manusia (Gitaris, band, crowd tier A dan B) dibangun dari `CharacterSpec` JSON berversi dan satu wardrobe library bersama.
- Personel band non-pemain dibangun dari seed 32-bit yang disimpan di profil.
- Aturan random dibatasi: tipe badan 4 personel band berbeda (termasuk dari Gitaris), palet dari Art Bible, role koheren, tanpa duplikat.
- Layar Band Lineup tampil di run pertama dan bisa dibuka dari menu "Band". Hanya re-roll dan kunci untuk NPC, tanpa edit manual.
- Kiki Voltage adalah preset default Gitaris. Kepribadian dan gimmick petir tetap, penampilan dan nama bebas.

## Alternatif ditolak

- Model band tetap: tidak mendukung lineup random.
- Edit manual penuh untuk NPC: scope Character Creator melebar.

## Konsekuensi

- Satu builder dipakai di mana-mana, sehingga konsisten.
- Test determinisme seed wajib.
- Save kecil (seed, bukan model).
