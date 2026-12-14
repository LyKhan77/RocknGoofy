"""Shared helpers for the festival hero props (run headless: blender -b --factory-startup --python <prop>.py -- <out.glb> [thumb.png]).

Conventions (spec 2026-12-14 §6.6): one closed-shell mesh, origin at the base centre, Blender -Y = glTF +Z = front,
width along X, depth along Y, height along Z; Principled materials only, no baked light; Draco GLB.
"""
import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector


def srgb(hex_color):
    """0xRRGGBB (sRGB) -> linear RGB tuple for Principled inputs."""
    out = []
    for shift in (16, 8, 0):
        c = ((hex_color >> shift) & 0xFF) / 255.0
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def args():
    argv = sys.argv
    return argv[argv.index("--") + 1:] if "--" in argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


class Prop:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def mat(self, name, hex_color, emit=None, strength=3.0, rough=0.7, metal=0.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        bsdf.inputs["Base Color"].default_value = (*srgb(hex_color), 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        m.diffuse_color = (*srgb(emit if emit is not None else hex_color), 1.0)  # thumbnail (workbench) colour
        if emit is not None:
            bsdf.inputs["Emission Color"].default_value = (*srgb(emit), 1.0)
            bsdf.inputs["Emission Strength"].default_value = strength
        self.mats.append(m)
        return len(self.mats) - 1

    def _tag(self, before, mi):
        for f in set(self.bm.faces) - before:
            f.material_index = mi

    def box(self, mi, size, loc, rot=(0.0, 0.0, 0.0)):
        before = set(self.bm.faces)
        m = Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1.0))
        bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
        self._tag(before, mi)

    def cyl(self, mi, r1, r2, h, loc, rot=(0.0, 0.0, 0.0), seg=12):
        """Closed cone/cylinder, axis along local Z, centred at loc."""
        before = set(self.bm.faces)
        m = Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4()
        bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=m)
        self._tag(before, mi)

    def prism(self, mi, pts, depth, loc, rot=(0.0, 0.0, 0.0)):
        """Closed prism from a 2D outline (x, z) in the XZ plane, extruded `depth` along +Y, centred on Y."""
        before = set(self.bm.faces)
        m = Matrix.Translation(Vector(loc)) @ Euler(rot).to_matrix().to_4x4()
        verts = [self.bm.verts.new(m @ Vector((x, -depth / 2, z))) for x, z in pts]
        face = self.bm.faces.new(verts)
        ext = bmesh.ops.extrude_face_region(self.bm, geom=[face])
        moved = [e for e in ext["geom"] if isinstance(e, bmesh.types.BMVert)]
        offset = m.to_3x3() @ Vector((0.0, depth, 0.0))
        bmesh.ops.translate(self.bm, verts=moved, vec=offset)
        self._tag(before, mi)

    def finish(self, out_glb, thumb=None):
        bmesh.ops.recalc_face_normals(self.bm, faces=list(self.bm.faces))
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        obj = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(obj)

        check = bmesh.new()
        check.from_mesh(me)
        nonmanifold = sum(1 for e in check.edges if not e.is_manifold)
        tris = sum(len(f.verts) - 2 for f in check.faces)
        check.free()
        lo = Vector((min(v.co.x for v in me.vertices), min(v.co.y for v in me.vertices), min(v.co.z for v in me.vertices)))
        hi = Vector((max(v.co.x for v in me.vertices), max(v.co.y for v in me.vertices), max(v.co.z for v in me.vertices)))

        for o in bpy.context.scene.objects:
            o.select_set(o == obj)
        bpy.context.view_layer.objects.active = obj
        os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=out_glb,
            export_format="GLB",
            use_selection=True,
            export_apply=True,
            export_yup=True,
            export_draco_mesh_compression_enable=True,
            export_draco_mesh_compression_level=6,
        )
        if thumb:
            render_thumb(obj, lo, hi, thumb)
        print("QC " + json.dumps({
            "name": self.name,
            "triangles": tris,
            "nonManifoldEdges": nonmanifold,
            "size": [round(hi.x - lo.x, 3), round(hi.y - lo.y, 3), round(hi.z - lo.z, 3)],
            "minZ": round(lo.z, 4),
            "materials": len(self.mats),
            "bytes": os.path.getsize(out_glb),
        }))


def render_thumb(obj, lo, hi, path):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x = 480
    scene.render.resolution_y = 360
    scene.render.filepath = path
    centre = (lo + hi) / 2
    radius = (hi - lo).length * 0.95
    cam_data = bpy.data.cameras.new("thumb")
    cam = bpy.data.objects.new("thumb", cam_data)
    scene.collection.objects.link(cam)
    direction = Vector((0.75, -1.0, 0.55)).normalized()  # front (-Y) three-quarter, slightly above
    cam.location = centre + direction * radius * 1.6
    cam.rotation_euler = (centre - cam.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    world = bpy.data.worlds.new("thumb")
    world.color = (0.05, 0.05, 0.07)
    scene.world = world
    bpy.ops.render.render(write_still=True)
