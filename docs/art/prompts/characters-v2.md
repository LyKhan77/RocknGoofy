# Prompt Referensi Karakter v2 — Hybrid PBR & Outfit Tersegmen

Spec: [docs/superpowers/specs/2026-12-03-character-pbr-outfit-design.md](../../superpowers/specs/2026-12-03-character-pbr-outfit-design.md)

**Pengaturan MaPic:**
- Server: MaPic MCP (Qwen-Image), `generate_image`, `resolution 1024`, `num_inference_steps 40`, `true_cfg_scale 1.5` bila ada negative prompt.
- Biaya: **0 cr**.
- Output disimpan di `refs/` (gitignored). Provenance dicatat di [credit-ledger](../../credit-ledger.md).

**Referensi gaya (I2I):** `refs/characters/anime-guitarist-kiki.png`. File `refs/style/anime-stage-anchor.png` dilewati karena lebih dari 2 MiB, melebihi batas input MaPic.

---

## body-front — `refs/characters/body/body-turnaround-hybrid.png`

```text
Character design reference sheet, five anime rock band musicians standing side by side in a relaxed A-pose, full body, straight front view, feet visible, same scale ground line.
Hybrid style: skin, faces and hair are anime cel-shaded with crisp dark ink outlines and expressive anime eyes; all clothing is stylized photorealistic PBR: black cotton band t-shirt with visible knit texture and stitched seams, dark blue denim jeans with twill weave, worn knee rips and contrast stitching, black leather combat boots with rubber lug soles and metal eyelets.
Five clearly different body types, left to right: skinny slim build, regular average build, heavy build with round belly and wide waist, tall long-legged build, short compact build with a slightly larger head.
Clean readable anatomy: defined shoulders, chest, waist, hips, elbows and knees, simple stylized mitten hands with separate thumbs.
Plain dark indigo studio background, soft key light from front, magenta rim light from the left, cyan rim light from the right. No text, no labels, no logos.
---NEGATIVE---
text, letters, watermark, logo, extra fingers, extra limbs, cropped feet, perspective distortion, busy background, photo of real person
```

## body-side — `refs/characters/body/body-turnaround-hybrid-side.png`

```text
Character design reference sheet, the same five anime rock musicians seen in strict side profile view facing right, standing in a relaxed pose, full body, feet visible, same ground line.
Hybrid style: anime cel-shaded skin, face and hair with crisp dark ink outlines; clothing stylized photorealistic PBR: black cotton band t-shirt, dark blue denim jeans with twill weave and knee rips, black leather combat boots with thick rubber lug soles.
Body types left to right: skinny, regular, heavy with round belly, tall, short with slightly larger head. Show torso depth, chest and belly profile, buttocks, knee and ankle profile, shoe sole thickness clearly.
Plain dark indigo studio background, magenta rim light behind, cyan rim light in front. No text, no labels.
---NEGATIVE---
text, letters, watermark, logo, front view, three-quarter view, extra limbs, cropped feet, busy background
```
