"""Harbour props for STORMCHART. Each builder makes one prop under an empty root and returns it.

Every root carries custom properties the difference planner reads:
  noun   – how the harbour log names it ("the red bell buoy")
  kinds  – comma list of difference kinds this prop may take part in
"""
import math

from mathutils import Vector

import kit3d as K

# shared palette, set by the harbour builder (theme) before props are made
P = {}


def set_palette(pal):
    P.clear()
    P.update(pal)


def M(name):
    return P[name]

# ---------------------------------------------------------------- buildings

def house(name, w, d, h, wall_mat, roof_mat, rng, loc, rot=0.0, lit=0.0, storeys=2):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    K.box(name + '_walls', w, d, h, wall_mat, root, bevel=0.02)
    roof_h = rng.uniform(0.45, 0.75) * d
    K.prism_roof(name + '_roof', w, d, roof_h, 0.12, roof_mat, root, loc=(0, 0, h))
    # chimney
    cx = rng.uniform(-w * 0.3, w * 0.3)
    K.box(name + '_chimney', 0.22, 0.22, roof_h + 0.25, M('stone_dark'), root, loc=(cx, d * 0.18, h))
    K.box(name + '_chimneycap', 0.3, 0.3, 0.06, M('stone_dark'), root, loc=(cx, d * 0.18, h + roof_h + 0.25))
    # windows on the front face (-Y side), door on the ground floor
    cols = max(2, int(w / 0.75))
    glass_dark = M('glass')
    glass_lit = M('glass_lit')
    windows = []
    for s in range(storeys):
        z = 0.45 + s * (h - 0.3) / storeys + 0.15
        for c in range(cols):
            x = -w / 2 + (c + 0.5) * w / cols
            if s == 0 and c == cols // 2:
                K.box(name + '_door', 0.32, 0.06, 0.62, M('door'), root, loc=(x, -d / 2 - 0.02, 0.0))
                continue
            g = glass_lit if rng.random() < lit else glass_dark
            win = K.box(f'{name}_win{s}{c}', 0.26, 0.05, 0.34, g, root, loc=(x, -d / 2 - 0.02, z))
            K.box(f'{name}_sill{s}{c}', 0.34, 0.1, 0.04, M('trim'), root, loc=(x, -d / 2 - 0.04, z - 0.04))
            windows.append(win)
            if s > 0 and rng.random() < 0.35:
                flowerbox(f'{name}_fb{s}{c}', root, (x, -d / 2 - 0.1, z - 0.02), rng)
    root['noun'] = 'the house'
    root['kinds'] = ''
    return root, windows


def flowerbox(name, parent, loc, rng):
    b = K.box(name, 0.3, 0.1, 0.07, M('wood'), parent, loc=loc)
    col = rng.choice([M('flower_red'), M('flower_yellow'), M('flower_pink')])
    for i in range(3):
        K.sphere(f'{name}_f{i}', 0.05, col, parent, loc=(loc[0] - 0.09 + i * 0.09, loc[1], loc[2] + 0.09), sub=1)
    return b


def lighthouse(name, loc, h=4.2):
    root = K.empty(name, loc)
    K.cyl(name + '_base', 0.75, 0.75, 0.35, M('stone'), root, seg=32)
    tower = K.cyl(name + '_tower', 0.55, 0.36, h, M('lh_stripes'), root, loc=(0, 0, 0.35), seg=32)
    K.cyl(name + '_gallery', 0.55, 0.55, 0.08, M('iron'), root, loc=(0, 0, 0.35 + h), seg=32)
    lamp = K.cyl(name + '_lamp', 0.3, 0.3, 0.45, M('lamp_glass'), root, loc=(0, 0, 0.43 + h), seg=24)
    K.cyl(name + '_cap', 0.38, 0.05, 0.4, M('red_paint'), root, loc=(0, 0, 0.88 + h), seg=24)
    root['noun'] = 'the lighthouse'
    root['kinds'] = ''
    return root, lamp, tower

# ---------------------------------------------------------------- boats

def boat(name, loc, rot, hull_mat, rng, length=2.2, sail=None, cabin=True):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    beam = length * 0.36
    hull = K.mesh_object(name + '_hull', K.hull_mesh(length, beam, 0.42), hull_mat, root, loc=(0, 0, -0.18), smooth=True)
    hull.data.materials.append(M('deck'))
    K.box(name + '_stripe', length * 0.9, beam * 1.01, 0.05, M('white_paint'), root, loc=(-length * 0.02, 0, 0.12))
    K.box(name + '_deck', length * 0.8, beam * 0.75, 0.03, M('deck'), root, loc=(-length * 0.04, 0, 0.2))
    parts = {'hull': hull}
    if cabin:
        parts['cabin'] = K.box(name + '_cabin', length * 0.28, beam * 0.6, 0.32, M('white_paint'), root,
                               loc=(-length * 0.12, 0, 0.22), bevel=0.02)
        K.box(name + '_cabinroof', length * 0.32, beam * 0.68, 0.04, hull_mat, root, loc=(-length * 0.12, 0, 0.54))
    if sail is not None:
        K.cyl(name + '_mast', 0.03, 0.025, length * 1.1, M('wood'), root, loc=(length * 0.08, 0, 0.2), seg=8)
        parts['sail'] = sail_mesh(name + '_sail', root, length, sail)
    root['noun'] = 'the boat'
    root['kinds'] = ''
    return root, parts


def sail_mesh(name, parent, length, mat):
    import bmesh
    bm = bmesh.new()
    a = bm.verts.new((length * 0.06, 0, 0.3))
    b = bm.verts.new((length * 0.06, 0, length * 1.15))
    c = bm.verts.new((-length * 0.42, 0, 0.32))
    bm.faces.new((a, b, c))
    ob = K.mesh_object(name, bm, mat, parent)
    sol = ob.modifiers.new('thick', 'SOLIDIFY')
    sol.thickness = 0.015
    return ob


def rowboat(name, loc, rot, mat):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    h = K.mesh_object(name + '_hull', K.hull_mesh(1.1, 0.48, 0.24, sheer=0.2), mat, root, loc=(0, 0, -0.1), smooth=True)
    h.data.materials.append(M('planks'))
    K.box(name + '_seat', 0.08, 0.4, 0.03, M('wood'), root, loc=(0, 0, 0.08))
    for s in (-1, 1):
        oar = K.box(name + f'_oar{s}', 0.9, 0.04, 0.02, M('wood'), root, loc=(0.05, s * 0.24, 0.12))
        oar.rotation_euler.z = s * 0.25
    root['noun'] = 'the rowing boat'
    root['kinds'] = 'missing,moved,turned,colour'
    return root

# ---------------------------------------------------------------- water furniture

def buoy(name, loc, mat, top='cone'):
    root = K.empty(name, loc)
    K.cyl(name + '_float', 0.22, 0.26, 0.3, mat, root, loc=(0, 0, -0.12))
    K.cyl(name + '_band', 0.235, 0.235, 0.06, M('white_paint'), root, loc=(0, 0, 0.06))
    K.cyl(name + '_post', 0.04, 0.04, 0.45, M('iron'), root, loc=(0, 0, 0.18), seg=8)
    if top == 'cone':
        K.cyl(name + '_top', 0.12, 0.0, 0.18, mat, root, loc=(0, 0, 0.62))
    else:
        K.sphere(name + '_top', 0.09, mat, root, loc=(0, 0, 0.7), sub=2)
    root['kinds'] = 'missing,moved,colour,extra,size'
    return root


def marker_pole(name, loc, mat):
    root = K.empty(name, loc)
    K.cyl(name + '_pole', 0.05, 0.05, 1.2, M('wood_dark'), root, loc=(0, 0, -0.3), seg=8)
    K.box(name + '_board', 0.3, 0.04, 0.3, mat, root, loc=(0, 0, 0.75))
    root['kinds'] = 'missing,colour,tilted,moved'
    return root

# ---------------------------------------------------------------- quay clutter

def crate(name, loc, rot, mat, size=0.32, parent=None):
    ob = K.box(name, size, size, size, mat, parent, loc=loc, bevel=0.012, rot=rot)
    return ob


def crate_stack(name, loc, rot, n, rng):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    members = []
    spots = [(0, 0, 0), (0.34, 0, 0), (0.17, 0, 0.32), (0, 0.34, 0), (0.34, 0.34, 0)]
    for i in range(n):
        x, y, z = spots[i]
        members.append(crate(f'{name}_c{i}', (x, y, z), rng.uniform(-0.12, 0.12), M('crate'), parent=root))
    root['kinds'] = 'count,missing,moved,colour'
    return root, members


def barrel(name, loc, mat, parent=None):
    import bmesh
    bm = bmesh.new()
    seg = 20
    rings = []
    for i in range(7):
        t = i / 6
        r = 0.16 + 0.035 * math.sin(math.pi * t)
        z = t * 0.46
        rings.append([bm.verts.new((r * math.cos(2 * math.pi * k / seg), r * math.sin(2 * math.pi * k / seg), z)) for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    root = K.empty(name, loc, parent)
    K.mesh_object(name + '_body', bm, mat, root, smooth=True)
    for z in (0.08, 0.38):
        K.cyl(name + f'_hoop{z}', 0.178, 0.178, 0.03, M('iron'), root, loc=(0, 0, z), seg=20)
    root['kinds'] = 'missing,moved,colour,extra,swapped,toppled'
    return root


def bollard(name, loc):
    root = K.empty(name, loc)
    K.cyl(name + '_post', 0.09, 0.11, 0.26, M('iron'), root, seg=16)
    K.cyl(name + '_cap', 0.13, 0.13, 0.05, M('iron'), root, loc=(0, 0, 0.26), seg=16)
    root['kinds'] = 'missing'
    return root


def lamp_post(name, loc, lit_mat, dark_mat, on=True):
    root = K.empty(name, loc)
    K.cyl(name + '_post', 0.035, 0.05, 1.5, M('iron'), root, seg=10)
    K.cyl(name + '_cap', 0.13, 0.02, 0.1, M('iron'), root, loc=(0, 0, 1.78), seg=10)
    lamp = K.cyl(name + '_lamp', 0.09, 0.11, 0.28, lit_mat if on else dark_mat, root, loc=(0, 0, 1.5), seg=10)
    root['kinds'] = 'light,missing,tilted'
    return root, lamp


def rope_coil(name, loc, mat):
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_circle(bm, segments=6, radius=0.03)
    ob = None
    root = K.empty(name, loc)
    for i in range(3):
        t = K.cyl(f'{name}_r{i}', 0.17 - i * 0.03, 0.17 - i * 0.03, 0.05, mat, root, loc=(0, 0, i * 0.045), seg=20)
    root['kinds'] = 'missing,colour,moved'
    return root


def tree(name, loc, rng, kind='round', scale=1.0):
    root = K.empty(name, loc)
    root.scale = (scale, scale, scale)
    if kind == 'palm':
        lean = rng.uniform(-0.25, 0.25)
        for i in range(5):
            seg = K.cyl(f'{name}_trunk{i}', 0.07 - i * 0.008, 0.062 - i * 0.008, 0.34, M('bark'), root,
                        loc=(math.sin(lean) * i * 0.34, 0, i * 0.33), seg=8)
            seg.rotation_euler.y = lean
        top = (math.sin(lean) * 1.7, 0, 1.68)
        for f in range(7):
            a = f * 2 * math.pi / 7 + rng.uniform(-0.2, 0.2)
            frond = K.sphere(f'{name}_frond{f}', 0.12, M('leaf'), root, loc=(top[0] + 0.35 * math.cos(a), 0.35 * math.sin(a), top[2] - 0.05), sub=2, squash=0.18)
            frond.scale = (3.2, 0.9, 1.0)
            frond.rotation_euler = (0, 0.35, a)
        root['kinds'] = 'missing,size'
        return root
    K.cyl(name + '_trunk', 0.07, 0.05, 0.8, M('bark'), root, seg=8)
    if kind == 'pine':
        for i in range(3):
            K.cyl(f'{name}_cone{i}', 0.5 - i * 0.12, 0.02, 0.7, M('leaf_dark'), root, loc=(0, 0, 0.55 + i * 0.38), seg=12)
    else:
        K.lumpy(name + '_crown', 0.48, M('leaf'), rng, root, loc=(0, 0, 1.05), squash=0.95, amp=0.18)
    root['kinds'] = 'missing,size,colour'
    return root


def bunting(name, a, b, rng, count=9):
    """A string of pennants between two points; each pennant is its own object (colour/missing)."""
    root = K.empty(name, (0, 0, 0))
    va, vb = Vector(a), Vector(b)
    flags = []
    cols = [M('flag_red'), M('flag_yellow'), M('flag_blue'), M('flag_white'), M('flag_green')]
    import bmesh
    for i in range(count):
        t = (i + 0.5) / count
        p = va.lerp(vb, t)
        p.z -= 0.25 * math.sin(math.pi * t)
        bm = bmesh.new()
        d = (vb - va).normalized() * 0.09
        v1 = bm.verts.new(p - d)
        v2 = bm.verts.new(p + d)
        v3 = bm.verts.new(p + Vector((0, 0, -0.2)))
        bm.faces.new((v1, v2, v3))
        f = K.mesh_object(f'{name}_p{i}', bm, cols[(i + rng.randint(0, 4)) % len(cols)], root)
        f.modifiers.new('t', 'SOLIDIFY').thickness = 0.01
        flags.append(f)
    root['kinds'] = ''
    return root, flags


def washing_line(name, a, b, rng):
    root = K.empty(name, (0, 0, 0))
    va, vb = Vector(a), Vector(b)
    items = []
    cols = [M('cloth_blue'), M('cloth_white'), M('cloth_red'), M('cloth_yellow')]
    n = 4
    for i in range(n):
        t = (i + 0.6) / (n + 0.4)
        p = va.lerp(vb, t)
        p.z -= 0.12 * math.sin(math.pi * t) + 0.16
        it = K.box(f'{name}_cloth{i}', 0.2, 0.02, 0.28, cols[rng.randint(0, 3)], root, loc=tuple(p))
        it.rotation_euler.z = math.atan2(vb.y - va.y, vb.x - va.x)
        items.append(it)
    root['kinds'] = ''
    return root, items


def crane(name, loc, rot):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    for sx in (-0.3, 0.3):
        for sy in (-0.3, 0.3):
            K.box(f'{name}_leg{sx}{sy}', 0.08, 0.08, 2.4, M('crane'), root, loc=(sx, sy, 0))
    K.box(name + '_cab', 0.75, 0.75, 0.5, M('crane'), root, loc=(0, 0, 2.4))
    arm = K.box(name + '_arm', 2.8, 0.14, 0.14, M('crane'), root, loc=(1.2, 0, 2.85))
    K.cyl(name + '_cable', 0.01, 0.01, 1.2, M('iron'), root, loc=(2.4, 0, 1.7), seg=6)
    K.box(name + '_hook', 0.12, 0.12, 0.12, M('iron'), root, loc=(2.4, 0, 1.6))
    root['kinds'] = ''
    return root, arm


def gull(name, loc, rot, mat):
    import bmesh
    bm = bmesh.new()
    pts = [(-0.18, 0.0, 0.05), (0, 0.0, 0), (0.18, 0.0, 0.05)]
    vs = []
    for (x, y, z) in pts:
        vs.append((bm.verts.new((x, -0.03, z)), bm.verts.new((x, 0.03, z))))
    for a, b in zip(vs, vs[1:]):
        bm.faces.new((a[0], b[0], b[1], a[1]))
    ob = K.mesh_object(name, bm, mat, None, loc)
    ob.rotation_euler.z = rot
    ob.modifiers.new('t', 'SOLIDIFY').thickness = 0.02
    ob['kinds'] = 'missing,extra,moved'
    return ob


def rock(name, loc, r, rng, mat, squash=0.6):
    ob = K.lumpy(name, r, mat, rng, None, loc, squash=squash, amp=0.3)
    ob.rotation_euler.z = rng.uniform(0, 6.28)
    return ob


def person(name, loc, rot, coat, rng, hat=None, height=0.62):
    """A small harbour figure: boots, coat, arms, head and an optional hat."""
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    s = height / 0.62
    for side in (-1, 1):
        K.cyl(f'{name}_leg{side}', 0.035 * s, 0.03 * s, 0.24 * s, M('iron'), root, loc=(0, side * 0.045 * s, 0), seg=8)
    body = K.cyl(name + '_coat', 0.1 * s, 0.075 * s, 0.26 * s, coat, root, loc=(0, 0, 0.22 * s), seg=14)
    for side in (-1, 1):
        arm = K.cyl(f'{name}_arm{side}', 0.03 * s, 0.025 * s, 0.22 * s, coat, root, loc=(0, side * 0.11 * s, 0.26 * s), seg=8)
        arm.rotation_euler.x = side * 0.18
    K.sphere(name + '_head', 0.07 * s, M('skin'), root, loc=(0, 0, 0.56 * s), sub=2)
    if hat is not None:
        K.cyl(name + '_hat', 0.075 * s, 0.06 * s, 0.07 * s, hat, root, loc=(0, 0, 0.6 * s), seg=12)
    root['kinds'] = 'missing,colour,moved,turned'
    return root, body


def bench(name, loc, rot):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    K.box(name + '_seat', 0.8, 0.22, 0.04, M('wood'), root, loc=(0, 0, 0.2))
    K.box(name + '_back', 0.8, 0.03, 0.18, M('wood'), root, loc=(0, 0.1, 0.26))
    for sx in (-0.35, 0.35):
        K.box(f'{name}_leg{sx}', 0.04, 0.2, 0.2, M('iron'), root, loc=(sx, 0, 0))
    root['kinds'] = 'missing,moved,turned,colour'
    return root


def net_rack(name, loc, rot, net_mat):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    for sx in (-0.5, 0.5):
        K.cyl(f'{name}_pole{sx}', 0.025, 0.025, 0.9, M('wood_dark'), root, loc=(sx, 0, 0), seg=6)
    K.cyl(name + '_bar', 0.02, 0.02, 1.05, M('wood_dark'), root, loc=(-0.52, 0, 0.88), seg=6).rotation_euler.y = math.pi / 2
    net = K.box(name + '_net', 0.95, 0.03, 0.55, net_mat, root, loc=(0, 0, 0.3))
    root['kinds'] = 'colour,missing'
    return root, net


def flowerpot(name, loc, flower, parent=None):
    root = K.empty(name, loc, parent)
    K.cyl(name + '_pot', 0.07, 0.1, 0.14, M('terracotta'), root, seg=12)
    K.lumpy(name + '_bush', 0.11, M('leaf'), __import__('random').Random(hash(name) & 0xffff), root, loc=(0, 0, 0.2), amp=0.2, sub=2)
    for i in range(4):
        a = i * 1.57 + 0.4
        K.sphere(f'{name}_bloom{i}', 0.035, flower, root, loc=(0.07 * math.cos(a), 0.07 * math.sin(a), 0.27), sub=1)
    root['kinds'] = 'missing,colour,extra'
    return root


def fish_stall(name, loc, rot, awning):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    K.box(name + '_table', 1.0, 0.45, 0.05, M('wood'), root, loc=(0, 0, 0.38))
    for sx in (-0.45, 0.45):
        for sy in (-0.18, 0.18):
            K.box(f'{name}_leg{sx}{sy}', 0.04, 0.04, 0.38, M('wood_dark'), root, loc=(sx, sy, 0))
        K.cyl(f'{name}_pole{sx}', 0.02, 0.02, 0.6, M('wood_dark'), root, loc=(sx, 0.2, 0.42), seg=6)
    canopy = K.box(name + '_canopy', 1.15, 0.6, 0.04, awning, root, loc=(0, 0.05, 1.0))
    canopy.rotation_euler.x = math.radians(-12)
    fish = []
    for i in range(3):
        tray = K.box(f'{name}_tray{i}', 0.28, 0.32, 0.05, M('ice'), root, loc=(-0.32 + i * 0.32, 0, 0.43))
        for f in range(3):
            fi = K.sphere(f'{name}_fish{i}{f}', 0.04, M('fish'), root, loc=(-0.32 + i * 0.32 - 0.08 + f * 0.08, 0, 0.5), sub=2, squash=0.5)
            fi.scale.x = 2.6
        fish.append(tray)
    root['kinds'] = 'colour,missing'
    return root, canopy


def stairs(name, loc, rot, steps=5):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    for i in range(steps):
        K.box(f'{name}_s{i}', 0.6, 0.18, 0.09, M('stone'), root, loc=(0, i * 0.18, -0.09 * (steps - i)))
    return root


def kayak(name, loc, rot, mat):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    h = K.mesh_object(name + '_hull', K.hull_mesh(1.4, 0.3, 0.16, sheer=0.05), mat, root, loc=(0, 0, -0.06), smooth=True)
    h.data.materials.append(M('iron'))
    K.box(name + '_paddle', 0.9, 0.04, 0.02, M('wood'), root, loc=(0, 0, 0.1)).rotation_euler.z = 0.6
    root['kinds'] = 'missing,colour,moved,turned'
    return root


def lobster_pots(name, loc, rot, n=3):
    """A little heap of lobster pots: drum cages with a rope ring each."""
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    members = []
    spots = [(0, 0, 0), (0.24, 0.02, 0), (0.12, 0.0, 0.17), (0.36, 0.2, 0)]
    for i in range(n):
        x, y, z = spots[i]
        pot = K.cyl(f'{name}_pot{i}', 0.1, 0.1, 0.16, M('net_blue') if i % 2 else M('net'), root, loc=(x, y, z), seg=10)
        pot.rotation_euler.x = math.pi / 2
        pot.location.z += 0.1
        members.append(pot)
    root['kinds'] = 'count,missing,colour'
    return root, members


def chapel(name, loc, rng):
    """The harbour chapel on the hill: nave, bell tower, spire and a round window."""
    root = K.empty(name, loc)
    K.box(name + '_nave', 1.4, 2.2, 1.2, M('white_paint'), root, bevel=0.02)
    K.prism_roof(name + '_roof', 2.2, 1.4, 0.7, 0.1, M('chapel_roof'), root, loc=(0, 0, 1.2)).rotation_euler.z = math.pi / 2
    K.box(name + '_tower', 0.7, 0.7, 2.2, M('white_paint'), root, loc=(0, -1.25, 0), bevel=0.02)
    spire = K.cyl(name + '_spire', 0.5, 0.0, 1.1, M('chapel_roof'), root, loc=(0, -1.25, 2.2), seg=4)
    spire.rotation_euler.z = math.pi / 4
    bell = K.sphere(name + '_bell', 0.12, M('brass'), root, loc=(0, -1.61, 1.75), sub=2)
    clock = K.cyl(name + '_clock', 0.17, 0.17, 0.04, M('flag_blue'), root, loc=(0, -1.6, 1.4), seg=20)
    clock.rotation_euler.x = math.pi / 2
    root['kinds'] = ''
    return root, bell, clock


def handcart(name, loc, rot, mat):
    root = K.empty(name, loc)
    root.rotation_euler.z = rot
    K.box(name + '_bed', 0.6, 0.36, 0.14, mat, root, loc=(0, 0, 0.16))
    for s in (-1, 1):
        w = K.cyl(f'{name}_wheel{s}', 0.13, 0.13, 0.04, M('wood_dark'), root, loc=(0, s * 0.2, 0.13), seg=14)
        w.rotation_euler.x = math.pi / 2
    K.box(name + '_handle', 0.5, 0.03, 0.03, M('wood'), root, loc=(0.5, 0, 0.3))
    K.box(name + '_sack', 0.22, 0.18, 0.14, M('sack'), root, loc=(-0.1, 0, 0.3), bevel=0.04)
    root['kinds'] = 'missing,moved,turned,colour'
    return root


def sign_board(name, loc, rot, mat, parent=None):
    root = K.empty(name, loc, parent)
    root.rotation_euler.z = rot
    K.box(name + '_board', 0.6, 0.04, 0.22, mat, root)
    K.box(name + '_bar', 0.04, 0.2, 0.04, M('iron'), root, loc=(0, 0.1, 0.2))
    root['kinds'] = 'colour,missing'
    return root
