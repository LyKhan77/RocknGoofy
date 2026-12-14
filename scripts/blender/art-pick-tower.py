"""Art installation: four guitar picks stacked on a mast in the Flow element colours, lightning bolt on top.
Footprint 6 x 6 m, height 16 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("art-pick-tower")
metal = p.mat("metal", 0x2a2d38, rough=0.4, metal=0.7)
colours = [
    p.mat("glow-blaze", 0x06222e, emit=0x3ad7ff, strength=3.5),
    p.mat("glow-quake", 0x2e0e04, emit=0xff5212, strength=3.5),
    p.mat("glow-siren", 0x2e0818, emit=0xff2e93, strength=3.5),
    p.mat("glow-volt", 0x2e2a00, emit=0xffe600, strength=4.0),
]


def pick(scale):
    pts = []
    for i in range(16):  # rounded-triangle guitar pick, point down
        a = -math.pi / 2 + i / 16 * math.tau
        r = 1.0 + 0.32 * math.cos(3 * (a + math.pi / 2)) * (1 if math.sin(a) > -0.2 else 0.6)
        pts.append((math.cos(a) * r * scale, (math.sin(a) * r + 0.15) * scale))
    return pts


p.cyl(metal, 2.8, 3.0, 0.8, (0.0, 0.0, 0.4), seg=16)
p.cyl(metal, 0.22, 0.22, 14.2, (0.0, 0.0, 0.8 + 7.1), seg=8)
for i, mi in enumerate(colours):
    p.prism(mi, pick(1.45 - i * 0.12), 0.4, (0.0, 0.0, 2.6 + i * 3.1), rot=(0.0, 0.0, i * 0.8))
bolt = [(0.2, 1.6), (-0.6, 0.0), (0.1, 0.0), (-0.3, -1.6), (0.7, 0.3), (0.0, 0.3)]
p.prism(colours[3], bolt, 0.25, (0.0, 0.0, 14.4))

p.finish(out[0], out[1] if len(out) > 1 else None)
