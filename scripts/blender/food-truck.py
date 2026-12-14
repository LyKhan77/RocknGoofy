"""Food truck: boxy van, lit service window and menu board on the front (-Y) side. Footprint 7 x 3 m, height 3.4 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("food-truck")
body = p.mat("body", 0x2a3550, rough=0.55, metal=0.3)
warm = p.mat("glow-warm", 0x3a2410, emit=0xffb35c, strength=4.0)
pink = p.mat("glow-magenta", 0x3a0a20, emit=0xff2e93, strength=5.0)

# box body and cab (length along X), roof sign on top
p.box(body, (5.0, 2.2, 2.4), (-0.8, 0.4, 1.75))
p.box(body, (1.8, 2.1, 1.9), (2.6, 0.4, 1.5))
p.box(body, (0.08, 1.8, 0.8), (3.52, 0.4, 1.95))  # windscreen frame
p.box(body, (5.0, 2.2, 0.08), (-0.8, 0.4, 0.6))  # chassis skirt
# front: lit service window, counter, canopy, menu board
p.box(warm, (3.2, 0.06, 1.0), (-0.8, -0.73, 2.0))
p.box(body, (3.4, 0.45, 0.1), (-0.8, -0.95, 1.45))
p.box(body, (3.6, 0.8, 0.08), (-0.8, -1.1, 2.75), rot=(-0.12, 0.0, 0.0))
p.box(pink, (3.4, 0.08, 0.45), (-0.8, 0.4, 3.175))
p.box(warm, (1.4, 0.06, 0.5), (2.6, -0.67, 2.0))  # cab side glow
p.box(body, (0.9, 0.7, 0.35), (-2.0, 0.6, 3.12))  # roof AC unit
p.box(pink, (4.8, 0.05, 0.08), (-0.8, -0.72, 0.85))  # neon skirt line
# wheels (axis along Y)
for x in (-2.4, 2.4):
    for y in (-0.55, 1.35):
        p.cyl(body, 0.45, 0.45, 0.3, (x, y, 0.45), rot=(math.pi / 2, 0.0, 0.0), seg=10)

p.finish(out[0], out[1] if len(out) > 1 else None)
