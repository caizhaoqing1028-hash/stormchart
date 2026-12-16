"""Procedural building blocks for the STORMCHART harbours (Blender 5.3, run headless).

Everything here is made from code: meshes from bmesh, materials from shader nodes. No outside asset.
Each prop builder returns the root object; children are parented so a whole prop hides, moves and
turns as one.
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

# ---------------------------------------------------------------- scene housekeeping

def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras,
                 bpy.data.curves, bpy.data.node_groups, bpy.data.images, bpy.data.worlds):
        for block in list(coll):
            if block.users == 0:
                coll.remove(block)


def link(ob, parent=None):
    bpy.context.scene.collection.objects.link(ob)
    if parent is not None:
        ob.parent = parent
    return ob


def empty(name, loc=(0, 0, 0), parent=None):
    ob = bpy.data.objects.new(name, None)
    ob.location = loc
    return link(ob, parent)


def mesh_object(name, bm, mat=None, parent=None, loc=(0, 0, 0), smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for poly in me.polygons:
            poly.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    ob.location = loc
    if mat is not None:
        me.materials.append(mat)
    return link(ob, parent)

# ---------------------------------------------------------------- materials

_mat_cache = {}


def _principled(mat):
    nt = mat.node_tree
    return nt.nodes.get('Principled BSDF')


def mat_flat(name, color, rough=0.6, metal=0.0, emit=None, emit_strength=0.0):
    key = (name, tuple(round(c, 3) for c in color), rough, metal, emit, emit_strength)
    if key in _mat_cache:
        return _mat_cache[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = _principled(mat)
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit is not None:
        bsdf.inputs['Emission Color'].default_value = (*emit, 1)
        bsdf.inputs['Emission Strength'].default_value = emit_strength
    _mat_cache[key] = mat
    return mat


def _noise_mix(nt, bsdf, c1, c2, scale, detail=6.0, bump=0.0, coords='Object'):
    """Drive base colour with a noise between two tones; optional bump from the same noise."""
    tc = nt.nodes.new('ShaderNodeTexCoord')
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = detail
    nt.links.new(tc.outputs[coords], noise.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].color = (*c2, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    if bump:
        b = nt.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        nt.links.new(noise.outputs['Fac'], b.inputs['Height'])
        nt.links.new(b.outputs['Normal'], bsdf.inputs['Normal'])
    return noise


def mat_noisy(name, c1, c2, scale=8.0, rough=0.8, bump=0.25):
    key = ('noisy', name, c1, c2, scale, rough, bump)
    if key in _mat_cache:
        return _mat_cache[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = _principled(mat)
    bsdf.inputs['Roughness'].default_value = rough
    _noise_mix(nt, bsdf, c1, c2, scale, bump=bump)
    _mat_cache[key] = mat
    return mat


def mat_bricks(name, c1, c2, mortar, scale=6.0, rough=0.85, row_h=0.25, brick_w=0.5):
    """Stone blocks, roof tiles and planks all come from the brick texture with other proportions."""
    key = ('brick', name, c1, c2, mortar, scale, row_h, brick_w)
    if key in _mat_cache:
        return _mat_cache[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = _principled(mat)
    bsdf.inputs['Roughness'].default_value = rough
    tc = nt.nodes.new('ShaderNodeTexCoord')
    br = nt.nodes.new('ShaderNodeTexBrick')
    br.inputs['Scale'].default_value = scale
    br.inputs['Color1'].default_value = (*c1, 1)
    br.inputs['Color2'].default_value = (*c2, 1)
    br.inputs['Mortar'].default_value = (*mortar, 1)
    br.inputs['Mortar Size'].default_value = 0.018
    br.inputs['Row Height'].default_value = row_h
    br.inputs['Brick Width'].default_value = brick_w
    br.offset = 0.5
    nt.links.new(tc.outputs['Object'], br.inputs['Vector'])
    # break up the flat tile colours with a little noise
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = scale * 3
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'OVERLAY'
    mix.inputs['Factor'].default_value = 0.35
    nt.links.new(br.outputs['Color'], mix.inputs['A'])
    nt.links.new(noise.outputs['Color'], mix.inputs['B'])
    nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.45
    nt.links.new(br.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    _mat_cache[key] = mat
    return mat


def mat_wood(name, c1, c2, scale=3.0):
    key = ('wood', name, c1, c2, scale)
    if key in _mat_cache:
        return _mat_cache[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = _principled(mat)
    bsdf.inputs['Roughness'].default_value = 0.75
    tc = nt.nodes.new('ShaderNodeTexCoord')
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.inputs['Scale'].default_value = scale
    wave.inputs['Distortion'].default_value = 6.0
    wave.inputs['Detail'].default_value = 3.0
    nt.links.new(tc.outputs['Object'], wave.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*c1, 1)
    ramp.color_ramp.elements[1].color = (*c2, 1)
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.2
    nt.links.new(wave.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    _mat_cache[key] = mat
    return mat


def mat_stripes(name, c1, c2, bands=6.0, axis='Z', rough=0.5):
    """Hard stripes along one axis: lighthouse bands, awnings, sails, buoys."""
    key = ('stripe', name, c1, c2, bands, axis)
    if key in _mat_cache:
        return _mat_cache[key]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = _principled(mat)
    bsdf.inputs['Roughness'].default_value = rough
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[1].default_value = bands
    nt.links.new(sep.outputs[axis], mul.inputs[0])
    frac = nt.nodes.new('ShaderNodeMath')
    frac.operation = 'FRACT'
    nt.links.new(mul.outputs[0], frac.inputs[0])
    step = nt.nodes.new('ShaderNodeMath')
    step.operation = 'GREATER_THAN'
    step.inputs[1].default_value = 0.5
    nt.links.new(frac.outputs[0], step.inputs[0])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['A'].default_value = (*c1, 1)
    mix.inputs['B'].default_value = (*c2, 1)
    nt.links.new(step.outputs[0], mix.inputs['Factor'])
    nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    _mat_cache[key] = mat
    return mat


def mat_water(deep, shallow):
    mat = bpy.data.materials.new('water')
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = _principled(mat)
    bsdf.inputs['Base Color'].default_value = (*deep, 1)
    bsdf.inputs['Roughness'].default_value = 0.04
    bsdf.inputs['Transmission Weight'].default_value = 0.0
    bsdf.inputs['Coat Weight'].default_value = 0.4
    bsdf.inputs['Specular IOR Level'].default_value = 0.6
    tc = nt.nodes.new('ShaderNodeTexCoord')
    # depth tint: shallower near the shore, which the builder paints into vertex z of the object coords
    noise = nt.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 0.6
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (*deep, 1)
    ramp.color_ramp.elements[1].color = (*shallow, 1)
    nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
    # ripples
    wave = nt.nodes.new('ShaderNodeTexNoise')
    wave.inputs['Scale'].default_value = 9.0
    wave.inputs['Detail'].default_value = 4.0
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (1.0, 3.2, 1.0)
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], wave.inputs['Vector'])
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.18
    nt.links.new(wave.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return mat

# ---------------------------------------------------------------- mesh helpers

def bm_box(sx, sy, sz, z0=0.0, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z = v.co.z * sz + z0 + sz / 2
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', profile=0.5)
    return bm


def box(name, sx, sy, sz, mat, parent=None, loc=(0, 0, 0), bevel=0.0, rot=0.0):
    ob = mesh_object(name, bm_box(sx, sy, sz, bevel=bevel), mat, parent, loc)
    ob.rotation_euler.z = rot
    return ob


def bm_cyl(r1, r2, h, seg=24, z0=0.0, cap=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    for v in bm.verts:
        v.co.z += h / 2 + z0
    return bm


def cyl(name, r1, r2, h, mat, parent=None, loc=(0, 0, 0), seg=24, smooth=True):
    return mesh_object(name, bm_cyl(r1, r2, h, seg), mat, parent, loc, smooth=smooth)


def sphere(name, r, mat, parent=None, loc=(0, 0, 0), sub=3, squash=1.0, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    for v in bm.verts:
        v.co.z *= squash
    return mesh_object(name, bm, mat, parent, loc, smooth=smooth)


def lumpy(name, r, mat, rng, parent=None, loc=(0, 0, 0), squash=1.0, amp=0.25, sub=3):
    """An icosphere pushed about by random waves: rocks, bushes, tree crowns."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    k = [Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))).normalized() for _ in range(9)]
    ph = [rng.uniform(0, 6.28) for _ in range(9)]
    freq = [4.0, 4.0, 4.0, 4.0, 4.0, 9.0, 9.0, 15.0, 15.0]
    gain = [1.0, 1.0, 1.0, 1.0, 1.0, 0.45, 0.45, 0.22, 0.22]
    for v in bm.verts:
        n = v.co.normalized()
        bumpv = sum(gain[i] * math.sin(freq[i] * n.dot(k[i]) + ph[i]) for i in range(9)) / 5
        v.co = n * r * (1 + amp * bumpv)
        v.co.z *= squash
    return mesh_object(name, bm, mat, parent, loc, smooth=True)


def prism_roof(name, sx, sy, h, overhang, mat, parent=None, loc=(0, 0, 0)):
    """Gable roof: ridge along local X."""
    bm = bmesh.new()
    hx, hy = sx / 2 + overhang, sy / 2 + overhang
    t = 0.06
    pts = [(-hy, 0), (0, h), (hy, 0)]
    verts = []
    for x in (-hx, hx):
        row = []
        for (y, z) in pts:
            row.append(bm.verts.new((x, y, z)))
        for (y, z) in reversed(pts):
            row.append(bm.verts.new((x, y * 0.97, z - t)))
        verts.append(row)
    n = len(verts[0])
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((verts[0][i], verts[0][j], verts[1][j], verts[1][i]))
    bm.faces.new(verts[0])
    bm.faces.new(list(reversed(verts[1])))
    return mesh_object(name, bm, mat, parent, loc)


def hull_mesh(length, beam, depth, sheer=0.12):
    """A boat hull lofted from U-shaped stations along X (bow at +X)."""
    bm = bmesh.new()
    stations = 12
    rings = []
    for i in range(stations + 1):
        t = i / stations
        x = (t - 0.5) * length
        # fuller aft, fine bow
        w = beam / 2 * (math.sin(math.pi * min(1.0, 0.18 + t * 0.95)) ** 0.6)
        if t > 0.97:
            w *= 0.15
        d = depth * (0.55 + 0.45 * math.sin(math.pi * (0.1 + 0.8 * t)))
        top = depth + sheer * (2 * t - 1) ** 2 * depth * 1.4
        ring = [
            bm.verts.new((x, -w, top)),
            bm.verts.new((x, -w * 0.92, top - d * 0.55)),
            bm.verts.new((x, -w * 0.45, top - d * 0.92)),
            bm.verts.new((x, 0, top - d)),
            bm.verts.new((x, w * 0.45, top - d * 0.92)),
            bm.verts.new((x, w * 0.92, top - d * 0.55)),
            bm.verts.new((x, w, top)),
        ]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(len(a) - 1):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    bm.faces.new(list(reversed(rings[0])))
    deck = [r[0] for r in rings] + [r[-1] for r in reversed(rings)]
    deck_face = bm.faces.new(deck)
    deck_face.material_index = 1  # second slot: the deck or the inside of the boat
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def flatten_tag(ob, **meta):
    for k, v in meta.items():
        ob[k] = v
    return ob
