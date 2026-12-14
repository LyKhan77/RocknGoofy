"""Stage 2 tent: arched hall open to the front (-Y), steel ribs, glowing back wall. Footprint 26 x 20 m, height 14 m."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _common import Prop, args, reset  # noqa: E402

out = args()
reset()
p = Prop("stage2-tent")
canvas = p.mat("canvas", 0x6e665c, rough=0.9)
steel = p.mat("steel", 0x6c7a90, rough=0.35, metal=0.8)
pink = p.mat("glow-magenta", 0x300818, emit=0xff2e93, strength=3.5)
cyan = p.mat("glow-cyan", 0x05202a, emit=0x19e3ff, strength=3.0)

RX, RZ, DEPTH, FLOOR = 13.0, 13.6, 20.0, 0.4
SEG = 14


def arc_point(t, rx, rz):
    a = math.pi * t
    return -math.cos(a) * rx, FLOOR + math.sin(a) * rz


def arc_boxes(mi, rx, rz, depth, y, thick):
    for i in range(SEG):
        x0, z0 = arc_point(i / SEG, rx, rz)
        x1, z1 = arc_point((i + 1) / SEG, rx, rz)
        length = math.hypot(x1 - x0, z1 - z0) + 0.05
        ang = math.atan2(z1 - z0, x1 - x0)
        p.box(mi, (length, depth, thick), ((x0 + x1) / 2, y, (z0 + z1) / 2), rot=(0.0, -ang, 0.0))


arc_boxes(canvas, RX - 0.15, RZ - 0.15, DEPTH, 0.0, 0.2)  # roof shell
for y in (-DEPTH / 2 + 0.2, -3.3, 3.3, DEPTH / 2 - 0.2):
    arc_boxes(steel, RX, RZ, 0.25, y, 0.25)  # ribs

# back wall: half-ellipse prisms (magenta field, cyan inner band), front faces -Y
back = [arc_point(i / SEG, RX - 0.4, RZ - 0.6) for i in range(SEG + 1)]
p.prism(pink, back, 0.2, (0.0, DEPTH / 2 - 0.5, 0.0))
inner = [arc_point(i / SEG, 7.5, 8.0) for i in range(SEG + 1)]
p.prism(cyan, inner, 0.2, (0.0, DEPTH / 2 - 0.75, 0.0))
p.box(steel, (2 * RX, DEPTH, FLOOR), (0.0, 0.0, FLOOR / 2))
p.box(canvas, (12.0, 5.0, 1.2), (0.0, DEPTH / 2 - 4.0, FLOOR + 0.6))  # inner stage

p.finish(out[0], out[1] if len(out) > 1 else None)
