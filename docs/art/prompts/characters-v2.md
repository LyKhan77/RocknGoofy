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

## top-sheet — `refs/characters/outfits/top-sheet.png`

```text
Fashion design reference sheet for an anime rock band game: ten different upper-body garments, each worn by the same neutral stylized anime mannequin torso (cel-shaded skin, no head detail), arranged in a clean 5 by 2 grid, front three-quarter view, every garment rendered as stylized photorealistic PBR fabric.
Row 1: black cotton band t-shirt with magenta graphic print; black leather biker jacket worn open with silver zipper, lapels and a tee underneath; sleeveless black denim vest covered in silver metal studs and patches; purple cotton hoodie with kangaroo pocket, drawstrings and hood down; cyan Hawaiian aloha shirt with open camp collar and white floral print.
Row 2: cropped black mesh top with a neon yellow strap harness; red varsity letterman jacket with white leather sleeves and striped rib cuffs; white ribbed tank top; black Japanese gakuran school jacket with tall standing collar and gold buttons, hip length; cyan dinosaur hoodie with soft yellow back spikes and a small tail.
Plain dark indigo background, soft even studio light, magenta and cyan rim lights. Each garment clearly separated. No text, no labels.
---NEGATIVE---
text, letters, watermark, logo, faces, extra arms, overlapping garments, busy background, photo of real person
```

## fabric-detail — `refs/characters/materials/fabric-detail.png`

```text
Material swatch reference sheet, six square fabric samples in a 3 by 2 grid, flat lay, macro close-up, physically based rendering reference: indigo denim twill weave with diagonal ribs and white weft; black pebbled leather grain with subtle sheen; black cotton jersey knit with fine loops; nylon ripstop grid fabric; black rubber shoe sole with chunky lug tread pattern; off-white cotton canvas weave.
Even neutral lighting, no shadows, sharp focus, no text, no labels.
---NEGATIVE---
text, letters, watermark, logo, perspective distortion, shadows, objects
```

## bottom-sheet — `refs/characters/outfits/bottom-sheet.png`

```text
Fashion design reference sheet for an anime rock band game: eight different lower-body garments, each worn by the same neutral stylized anime mannequin from waist to ankles (cel-shaded skin), arranged in a clean 4 by 2 grid, front view, every garment rendered as stylized photorealistic PBR fabric.
Row 1: black skinny jeans; indigo ripped jeans with frayed knee tears and rolled cuffs; olive cargo pants with large side pockets and straps; glossy black leather pants.
Row 2: red tartan plaid pleated mini skirt worn over black opaque tights; black denim shorts over fishnet tights; navy track pants with white side stripes; loose baggy light-blue jeans stacking at the ankles.
Plain dark indigo background, soft even studio light, magenta and cyan rim lights. Each garment clearly separated. No text, no labels.
---NEGATIVE---
text, letters, watermark, logo, faces, upper body, overlapping garments, busy background, photo of real person
```

## feet-sheet — `refs/characters/outfits/feet-sheet.png`

```text
Footwear design reference sheet for an anime rock band game: seven different pairs of shoes, three-quarter side view, arranged in a clean grid, stylized photorealistic PBR materials.
White canvas high-top sneakers with rubber toe cap; low-top black canvas sneakers with white sole; black leather combat boots with laces and chunky lug sole; black suede platform creepers with thick crepe sole; chunky skate shoes with padded tongue; glossy black knee-high platform boots with buckles; brown leather chelsea boots with elastic side panel.
Plain dark indigo background, soft even studio light, magenta and cyan rim lights. No text, no labels.
---NEGATIVE---
text, letters, watermark, logo, feet, legs, busy background, photo
```
