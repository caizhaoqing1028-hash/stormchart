"""Bake STORMCHART harbours into game assets.

For every harbour view: render THE CHART (the base picture), then for each planned storm change
apply it, render again, measure exactly which pixels changed, and keep only that region as a
patch (RGBA PNG: colour from the changed render, alpha from the change mask, feathered by a few
pixels). The game draws TONIGHT as the chart plus the patches of the changes in play, so outside
the patches the two panels are the same pixels by construction.

blender -b --factory-startup -P art/bake.py -- <out_dir> <view_id>:<theme>:<light>:<seed> ...
"""
import json
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
import numpy as np  # noqa: E402
from bpy_extras.object_utils import world_to_camera_view  # noqa: E402
from mathutils import Vector  # noqa: E402

import harbour  # noqa: E402
import preview  # noqa: E402

RENDER_W, RENDER_H = 1600, 1440  # rendered, then halved: 10:9 so the panels stand tall in the frame
OUT_W, OUT_H = 800, 720
SAMPLES = 64
MIN_AREA, MAX_AREA = 100, 7000     # changed pixels at 800x600: hidden by design, never a needle
THRESH = 0.045                      # per-channel change that counts as changed

KIND_ORDER = ['missing', 'moved', 'colour', 'turned', 'light', 'shut', 'count', 'size', 'tilted', 'toppled', 'extra', 'swapped']

# ---------------------------------------------------------------- render + image io

def render_to_array(path):
    scene = bpy.context.scene
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    a = px.reshape(h, w, 4)[::-1, :, :3]  # top row first
    # halve with a 2x2 box filter: the supersampled picture the game shows
    a = a.reshape(h // 2, 2, w // 2, 2, 3).mean(axis=(1, 3))
    return a


def save_rgb_jpeg(arr, path, quality=92):
    h, w, _ = arr.shape
    img = bpy.data.images.new('tmp_save', w, h, alpha=False)
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[:, :, :3] = arr
    img.pixels.foreach_set(rgba[::-1].ravel())
    img.filepath_raw = path
    img.file_format = 'JPEG'
    img.save(filepath=path, quality=quality)
    bpy.data.images.remove(img)


def save_rgba_png(rgba, path):
    h, w, _ = rgba.shape
    img = bpy.data.images.new('tmp_patch', w, h, alpha=True)
    img.pixels.foreach_set(rgba[::-1].astype(np.float32).ravel())
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save(filepath=path)
    bpy.data.images.remove(img)

# ---------------------------------------------------------------- applying storm changes

def descendants(ob):
    out = [ob]
    for c in ob.children:
        out += descendants(c)
    return out


def mesh_targets(prop):
    """The parts that carry the prop's main colour: its members, else the parts painted like its first part."""
    if prop['members']:
        return [bpy.data.objects[n] for n in prop['members']]
    ob = bpy.data.objects[prop['obj']]
    if ob.type == 'MESH':
        return [ob]
    meshes = [o for o in descendants(ob) if o.type == 'MESH' and o.data.materials]
    area = {}
    for o in meshes:
        name = o.data.materials[0].name
        if name in ('iron', 'white_paint'):
            continue
        sc = o.matrix_world.to_scale()
        area[name] = area.get(name, 0) + sum(p.area for p in o.data.polygons) * abs(sc.x * sc.y)
    main = max(area, key=area.get)
    return [o for o in meshes if o.data.materials[0].name == main]


def swap_material(ob, mat):
    old = ob.data.materials[0]
    ob.data.materials[0] = mat
    return lambda: ob.data.materials.__setitem__(0, old)


OTHER_FLAG = {'flag_red': 'flag_blue', 'flag_blue': 'flag_yellow', 'flag_yellow': 'flag_green', 'flag_green': 'flag_red',
              'flag_white': 'flag_red', 'cloth_blue': 'cloth_red', 'cloth_red': 'cloth_yellow', 'cloth_yellow': 'cloth_blue',
              'cloth_white': 'cloth_blue'}


def apply_change(prop, kind, rng, pal):
    """Change the scene; return (undo, wording) where wording names what the storm did."""
    ob = bpy.data.objects[prop['obj']]
    noun = prop['noun']
    if kind == 'missing':
        obs = descendants(ob)
        for o in obs:
            o.hide_render = True
        return (lambda: [setattr(o, 'hide_render', False) for o in obs]), f'{noun} is gone'
    if kind == 'moved':
        old = ob.location.copy()
        ang = rng.uniform(0, 2 * math.pi)
        dist = rng.uniform(0.45, 0.75) * max(0.6, ob.scale.x)
        ob.location += Vector((math.cos(ang) * dist, math.sin(ang) * dist, 0))
        water = old.z < 0.05
        return (lambda: setattr(ob, 'location', old)), f'{noun} has {"drifted" if water else "moved"}'
    if kind == 'turned':
        old = ob.rotation_euler.copy()
        ob.rotation_euler.z += rng.choice([math.pi * 0.5, math.pi, -math.pi * 0.5])
        return (lambda: setattr(ob, 'rotation_euler', old)), f'{noun} turned around'
    if kind == 'tilted':
        old = ob.rotation_euler.copy()
        ob.rotation_euler.y += rng.choice([-0.4, 0.4])
        return (lambda: setattr(ob, 'rotation_euler', old)), f'{noun} is leaning'
    if kind == 'toppled':
        old_r, old_l = ob.rotation_euler.copy(), ob.location.copy()
        ob.rotation_euler.x += math.pi / 2
        ob.location.z += 0.17
        def undo():
            ob.rotation_euler = old_r
            ob.location = old_l
        return undo, f'{noun} fell over'
    if kind == 'size':
        old = ob.scale.copy()
        grow = rng.random() < 0.6
        ob.scale = old * (1.45 if grow else 0.6)
        return (lambda: setattr(ob, 'scale', old)), f'{noun} {"grew" if grow else "shrank"}'
    if kind in ('colour', 'shut'):
        undos = []
        alt = prop['alt'].get('colour')
        for t in mesh_targets(prop):
            cur = t.data.materials[0].name
            name = alt or OTHER_FLAG.get(cur, 'flag_red')
            undos.append(swap_material(t, pal[name]))
        if kind == 'shut':
            return (lambda: [u() for u in undos]), f'{noun} is shuttered'
        return (lambda: [u() for u in undos]), f'{noun} changed colour'
    if kind == 'light':
        t = bpy.data.objects[prop['alt']['light_obj']]
        cur = t.data.materials[0].name
        to = {'lamp_glass': 'lamp_dark', 'lamp_dark': 'lamp_glass', 'glass': 'glass_lit', 'glass_lit': 'glass'}[cur]
        undo = swap_material(t, pal[to])
        return undo, f'{noun} is {"dark" if to in ("lamp_dark", "glass") else "lit"}'
    if kind == 'count':
        members = [bpy.data.objects[n] for n in prop['members']]
        victim = max(members, key=lambda o: (o.location.z, o.name))
        for o in descendants(victim):
            o.hide_render = True
        n = len(members)
        return (lambda: [setattr(o, 'hide_render', False) for o in descendants(victim)]), f'{noun}: {n} → {n - 1}'
    if kind == 'extra':
        made = duplicate_tree(ob)
        ang = rng.uniform(0, 2 * math.pi)
        made[0].location += Vector((math.cos(ang) * 0.9, math.sin(ang) * 0.9, 0))
        bare = noun.replace('the ', '', 1).replace('a ', '', 1)
        def undo():
            for o in made:
                bpy.data.objects.remove(o, do_unlink=True)
        return undo, f'an extra {bare}'
    if kind == 'swapped':
        obs = descendants(ob)
        for o in obs:
            o.hide_render = True
        import props as PR
        crate = PR.crate(ob.name + '_swap', tuple(ob.matrix_world.translation), 0.3, pal['crate'], size=0.34)
        def undo():
            for o in obs:
                o.hide_render = False
            bpy.data.objects.remove(crate, do_unlink=True)
        return undo, f'{noun} became a crate'
    raise ValueError(kind)


def duplicate_tree(ob, parent=None):
    c = ob.copy()
    bpy.context.scene.collection.objects.link(c)
    if parent is not None:
        c.parent = parent
    made = [c]
    for ch in ob.children:
        made += duplicate_tree(ch, c)
    return made

# ---------------------------------------------------------------- planning

def plan(meta, rng):
    """Each prop offers kinds; take one or two kinds per prop so each view has a pool of ~20 changes."""
    jobs = []
    for p in meta['props']:
        kinds = [k for k in p['kinds'].split(',') if k]
        rng.shuffle(kinds)
        for k in kinds[:2]:
            jobs.append((p, k))
    # every kind any prop offers gets at least two tries, so the Almanac has all twelve
    for kind in KIND_ORDER:
        offers = [p for p in meta['props'] if kind in p['kinds'].split(',')]
        rng.shuffle(offers)
        for p in offers[:2]:
            if (p, kind) not in jobs:
                jobs.insert(0, (p, kind))
    head, tail = jobs[:len(KIND_ORDER)], jobs[len(KIND_ORDER):]
    rng.shuffle(tail)
    return (head + tail)[:34]


def project(cam, scene, x, y, z=0.0):
    v = world_to_camera_view(scene, cam, Vector((x, y, z)))
    return round(v.x * OUT_W, 1), round((1 - v.y) * OUT_H, 1)


def bake_view(out_dir, view_id, theme, light, seed):
    meta = harbour.build(theme, light, seed)
    scene = bpy.context.scene
    preview.setup_render(scene, RENDER_W, RENDER_H, SAMPLES)
    pal = harbour.PR.P
    vdir = os.path.join(out_dir, view_id)
    os.makedirs(vdir, exist_ok=True)
    tmp = os.path.join(out_dir, '_tmp')
    os.makedirs(tmp, exist_ok=True)
    base = render_to_array(os.path.join(tmp, f'{view_id}_base.png'))
    save_rgb_jpeg(base, os.path.join(vdir, 'chart.jpg'))
    rng = random.Random(seed * 7919 + len(view_id))
    changes = []
    taken = set()
    for p, kind in plan(meta, rng):
        try:
            undo, words = apply_change(p, kind, rng, pal)
        except (KeyError, ValueError, IndexError) as err:
            print('SKIP error', view_id, p['noun'], kind, repr(err))
            continue
        arr = render_to_array(os.path.join(tmp, f'{view_id}_change.png'))
        undo()
        delta = np.abs(arr - base).max(axis=2)
        mask = delta > THRESH
        area = int(mask.sum())
        if area < MIN_AREA or area > MAX_AREA:
            print('SKIP', view_id, p['noun'], kind, area)
            continue
        ys, xs = np.nonzero(mask)
        x0, x1, y0, y1 = int(xs.min()), int(xs.max()), int(ys.min()), int(ys.max())
        # a change spread thinly over the picture (light spill, a moved shadow far away) is not one change
        if (x1 - x0) * (y1 - y0) > 60000:
            print('SKIP wide', view_id, p['noun'], kind)
            continue
        pad = 4
        x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
        x1, y1 = min(OUT_W - 1, x1 + pad), min(OUT_H - 1, y1 + pad)
        sub = mask[y0:y1 + 1, x0:x1 + 1].astype(np.float32)
        # feather: dilate the mask by 2 px, then soften its edge by 2 more
        alpha = sub.copy()
        for _ in range(2):
            alpha = np.maximum.reduce([alpha, np.roll(alpha, 1, 0), np.roll(alpha, -1, 0), np.roll(alpha, 1, 1), np.roll(alpha, -1, 1)])
        soft = alpha.copy()
        for _ in range(2):
            soft = (soft + np.roll(soft, 1, 0) + np.roll(soft, -1, 0) + np.roll(soft, 1, 1) + np.roll(soft, -1, 1)) / 5
        alpha = np.maximum(alpha * 0.999, soft)
        alpha[0, :] = alpha[-1, :] = 0
        alpha[:, 0] = alpha[:, -1] = 0
        rgba = np.zeros((y1 - y0 + 1, x1 - x0 + 1, 4), dtype=np.float32)
        rgba[:, :, :3] = arr[y0:y1 + 1, x0:x1 + 1]
        rgba[:, :, 3] = alpha
        idx = len(changes)
        save_rgba_png(rgba, os.path.join(vdir, f'c{idx:02d}.png'))
        cy, cx = ys.mean(), xs.mean()
        contrast = float(delta[mask].mean())
        changes.append({'id': idx, 'kind': kind, 'what': words, 'prop': p['noun'], 'x': x0, 'y': y0,
                        'w': x1 - x0 + 1, 'h': y1 - y0 + 1, 'cx': round(float(cx), 1), 'cy': round(float(cy), 1),
                        'area': area, 'contrast': round(contrast, 3)})
        print('KEEP', view_id, idx, kind, words, area)
    cam = scene.camera
    routes = [{'name': r['name'], 'path': [project(cam, scene, x, y) for (x, y) in r['points']]} for r in meta['routes']]
    info = {'id': view_id, 'theme': theme, 'light': light, 'seed': seed, 'w': OUT_W, 'h': OUT_H,
            'routes': routes, 'changes': changes}
    with open(os.path.join(vdir, 'view.json'), 'w', encoding='utf-8') as f:
        json.dump(info, f, separators=(',', ':'))
    return info


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:]
    out_dir = argv[0]
    for spec in argv[1:]:
        vid, theme, light, seed = spec.split(':')
        bake_view(out_dir, vid, theme, light, int(seed))
