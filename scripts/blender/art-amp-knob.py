"""Art installation: giant knurled amp knob turned to 11, LED ring and tick marks. Footprint 8 x 8 m, height 9 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("art-amp-knob")
body = p.mat("knob-body", 0x111118, rough=0.35, metal=0.3)
steel = p.mat("steel", 0x8a96a8, rough=0.25, metal=0.9)
volt = p.mat("glow-volt", 0x302a00, emit=0xffe600, strength=4.0)
cyan = p.mat("glow-cyan", 0x05202a, emit=0x19e3ff, strength=3.0)

p.cyl(body, 4.0, 4.0, 1.2, (0.0, 0.0, 0.6), seg=24)  # plinth
p.cyl(volt, 3.25, 3.25, 0.3, (0.0, 0.0, 1.35), seg=24)  # LED ring
p.cyl(body, 3.0, 2.85, 7.4, (0.0, 0.0, 1.2 + 3.7), seg=24)  # knob
for i in range(24):  # knurl ridges
    a = i / 24 * math.tau
    p.box(body, (0.22, 0.22, 7.0), (math.cos(a) * 2.98, math.sin(a) * 2.98, 4.9), rot=(0.0, 0.0, a))
p.cyl(steel, 2.6, 2.4, 0.4, (0.0, 0.0, 8.8), seg=24)  # cap
# pointer turned to "11" (front-right) and 11 + 1 tick marks on the plinth
pointer = -math.pi / 2 + 0.55
p.box(volt, (0.3, 0.3, 6.6), (math.cos(pointer) * 3.0, math.sin(pointer) * 3.0, 4.9), rot=(0.0, 0.0, pointer))
for i in range(12):
    a = -math.pi / 2 - 2.6 + i * (5.2 / 11)
    mi = volt if i == 11 else cyan
    p.box(mi, (0.8, 0.22, 0.12), (math.cos(a) * 3.65, math.sin(a) * 3.65, 1.24), rot=(0.0, 0.0, a))

p.finish(out[0], out[1] if len(out) > 1 else None)
