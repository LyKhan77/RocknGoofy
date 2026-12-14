"""Tour bus: long coach (along Y) with dark window band and a cyan accent stripe. Footprint 3 x 13 m, height 3.8 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("tour-bus")
body = p.mat("body", 0x2a3550, rough=0.55, metal=0.3)  # shared by name with the food truck body
glass = p.mat("glass", 0x0a1018, rough=0.15, metal=0.6)
glow = p.mat("glow-cyan", 0x05202a, emit=0x19e3ff, strength=2.0)

L = 12.6
p.box(body, (2.6, L, 3.0), (0.0, 0.0, 2.05))
p.box(body, (2.4, L - 0.6, 0.25), (0.0, 0.0, 3.68))  # roof cap
p.box(glass, (2.66, L - 2.2, 0.95), (0.0, 0.6, 2.75))  # side windows
p.box(glass, (2.3, 0.06, 1.3), (0.0, -L / 2 - 0.02, 2.6))  # windscreen (front = -Y)
p.box(glow, (2.68, L - 0.3, 0.12), (0.0, 0.0, 1.55))
p.box(glow, (1.6, 0.05, 0.25), (0.0, -L / 2 - 0.03, 3.4))  # destination sign
for y in (-4.3, -3.1, 4.2):
    for x in (-1.2, 1.2):
        p.cyl(body, 0.52, 0.52, 0.32, (x, y, 0.52), rot=(0.0, math.pi / 2, 0.0), seg=10)

p.finish(out[0], out[1] if len(out) > 1 else None)
