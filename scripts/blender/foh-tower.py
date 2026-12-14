"""FOH mixing tower: two-level scaffold with roof, scrim back and a lit mixing desk. Footprint 6 x 5 m, height 8 m."""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("foh-tower")
steel = p.mat("steel", 0x6c7a90, rough=0.35, metal=0.8)
dark = p.mat("dark", 0x15121d, rough=0.8)
glow = p.mat("glow-cyan", 0x06202a, emit=0x19e3ff, strength=3.0)

W, D, H = 6.0, 5.0, 8.0
for x in (-W / 2 + 0.08, W / 2 - 0.08):
    for y in (-D / 2 + 0.08, D / 2 - 0.08):
        p.cyl(steel, 0.08, 0.08, H - 0.2, (x, y, (H - 0.2) / 2), seg=6)
for z in (0.15, 3.5, 7.0):
    for y in (-D / 2 + 0.08, D / 2 - 0.08):
        p.box(steel, (W - 0.1, 0.08, 0.08), (0.0, y, z))
    for x in (-W / 2 + 0.08, W / 2 - 0.08):
        p.box(steel, (0.08, D - 0.1, 0.08), (x, 0.0, z))
# decks, roof, scrim on the back and sides of the lower level
p.box(dark, (W, D, 0.15), (0.0, 0.0, 3.5))
p.box(dark, (W, D, 0.15), (0.0, 0.0, 7.0))
p.box(dark, (W, D, 0.2), (0.0, 0.0, H - 0.1))
p.box(dark, (W - 0.2, 0.05, 3.2), (0.0, D / 2 - 0.05, 1.8))
for x in (-W / 2 + 0.05, W / 2 - 0.05):
    p.box(dark, (0.05, D - 0.2, 3.2), (x, 0.0, 1.8))
# mixing desk on the upper deck facing the stage (front = -Y) with lit faders and a cyan rail
p.box(dark, (3.2, 1.2, 0.9), (0.0, -0.6, 4.05))
p.box(glow, (3.0, 1.0, 0.05), (0.0, -0.6, 4.52), rot=(0.25, 0.0, 0.0))
p.box(glow, (W - 0.2, 0.06, 0.08), (0.0, -D / 2 + 0.1, 4.6))
p.box(steel, (W - 0.2, 0.06, 0.06), (0.0, -D / 2 + 0.1, 4.4))

p.finish(out[0], out[1] if len(out) > 1 else None)
