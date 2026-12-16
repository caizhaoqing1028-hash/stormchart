"""Build one STORMCHART harbour in Blender from a theme name and a seed.

World axes: X runs left to right across the picture, Y runs away from the camera, Z is up.
The sea fills the middle; a quay of stone runs along the back with a row of houses; a cliff with
the lighthouse stands on the left; a working quay with a crane on the right; a timber pier reaches
into the water. Ships come in from the open sea at the bottom of the picture along `routes`.
"""
import math
import random

import bpy
from mathutils import Vector

import kit3d as K
import props as PR

THEMES = {
    # name: palette overrides and set dressing switches
    'cove': dict(sea_deep=(0.02, 0.16, 0.2), sea_shallow=(0.05, 0.38, 0.38), stone=(0.55, 0.5, 0.44),
                 stone2=(0.45, 0.41, 0.36), grass=(0.2, 0.36, 0.12), roofs=[(0.55, 0.16, 0.08), (0.3, 0.3, 0.34), (0.6, 0.3, 0.12)],
                 walls=[(0.85, 0.78, 0.62), (0.72, 0.42, 0.3), (0.55, 0.66, 0.72), (0.9, 0.88, 0.82), (0.78, 0.66, 0.38), (0.6, 0.72, 0.58)],
                 snow=False, trees='round', sun=(28, 210)),
    'fjord': dict(sea_deep=(0.01, 0.08, 0.14), sea_shallow=(0.03, 0.2, 0.26), stone=(0.36, 0.37, 0.4),
                  stone2=(0.28, 0.29, 0.31), grass=(0.82, 0.85, 0.9), roofs=[(0.12, 0.12, 0.14), (0.2, 0.22, 0.25)],
                  walls=[(0.6, 0.08, 0.06), (0.75, 0.55, 0.12), (0.88, 0.86, 0.8), (0.1, 0.2, 0.35), (0.55, 0.1, 0.08)],
                  snow=True, trees='pine', sun=(14, 160)),
    'lagoon': dict(sea_deep=(0.0, 0.3, 0.35), sea_shallow=(0.15, 0.62, 0.55), stone=(0.82, 0.74, 0.55),
                   stone2=(0.74, 0.64, 0.45), grass=(0.3, 0.5, 0.15), roofs=[(0.62, 0.5, 0.3), (0.5, 0.38, 0.2)],
                   walls=[(0.95, 0.9, 0.8), (0.95, 0.65, 0.5), (0.5, 0.8, 0.85), (0.98, 0.85, 0.45), (0.85, 0.55, 0.7)],
                   snow=False, trees='palm', sun=(50, 250)),
}

LIGHTING = {
    'day': dict(sun_strength=3.0, sky_strength=0.06, lit=0.05, exposure=-0.3),
    'dusk': dict(sun_strength=2.0, sky_strength=0.05, lit=0.55, exposure=0.0),
    'night': dict(sun_strength=0.0, sky_strength=0.05, lit=0.8, exposure=0.6),
}


SKY_PAINT = {  # (zenith, horizon) of the sky the camera sees
    'day': ((0.18, 0.38, 0.75), (0.75, 0.85, 0.95)),
    'dusk': ((0.2, 0.18, 0.42), (1.0, 0.55, 0.3)),
    'night': ((0.01, 0.015, 0.05), (0.06, 0.08, 0.2)),
}


def palette(theme, light):
    t = THEMES[theme]
    lit_strength = 6.0 if light != 'day' else 0.8
    pal = {
        'stone': K.mat_bricks('stone', t['stone'], t['stone2'], (0.25, 0.23, 0.2), scale=3.0, row_h=0.3, brick_w=0.7),
        'stone_dark': K.mat_noisy('stone_dark', (0.3, 0.28, 0.27), (0.2, 0.19, 0.18), 12),
        'quay_top': K.mat_bricks('quay_top', (0.5, 0.48, 0.45), (0.42, 0.4, 0.37), (0.3, 0.29, 0.27), scale=2.4, row_h=0.5, brick_w=0.5),
        'glass': K.mat_flat('glass', (0.05, 0.08, 0.12), rough=0.08),
        'glass_lit': K.mat_flat('glass_lit', (0.9, 0.7, 0.35), rough=0.3, emit=(1.0, 0.72, 0.36), emit_strength=lit_strength),
        'lamp_glass': K.mat_flat('lamp_glass', (1.0, 0.9, 0.6), rough=0.2, emit=(1.0, 0.85, 0.5), emit_strength=8.0 if light != 'day' else 2.0),
        'lamp_dark': K.mat_flat('lamp_dark', (0.12, 0.12, 0.12), rough=0.3),
        'door': K.mat_wood('door', (0.25, 0.12, 0.06), (0.35, 0.18, 0.08), 4),
        'trim': K.mat_flat('trim', (0.92, 0.9, 0.85), rough=0.5),
        'wood': K.mat_wood('wood', (0.36, 0.24, 0.13), (0.5, 0.35, 0.2), 3),
        'wood_dark': K.mat_wood('wood_dark', (0.16, 0.1, 0.06), (0.26, 0.17, 0.1), 3),
        'deck': K.mat_bricks('deck', (0.55, 0.42, 0.26), (0.48, 0.36, 0.22), (0.2, 0.14, 0.08), scale=5, row_h=0.12, brick_w=1.5),
        'planks': K.mat_bricks('planks', (0.5, 0.38, 0.24), (0.42, 0.31, 0.19), (0.12, 0.09, 0.06), scale=2.2, row_h=0.1, brick_w=2.5),
        'iron': K.mat_flat('iron', (0.06, 0.06, 0.07), rough=0.45, metal=0.6),
        'white_paint': K.mat_flat('white_paint', (0.88, 0.88, 0.85), rough=0.4),
        'red_paint': K.mat_flat('red_paint', (0.6, 0.06, 0.04), rough=0.4),
        'lh_stripes': K.mat_stripes('lh_stripes', (0.9, 0.9, 0.88), (0.65, 0.06, 0.05), bands=4.0),
        'crate': K.mat_wood('crate', (0.55, 0.4, 0.22), (0.68, 0.52, 0.3), 5),
        'crate_green': K.mat_flat('crate_green', (0.12, 0.35, 0.18), rough=0.7),
        'barrel': K.mat_wood('barrel', (0.38, 0.2, 0.08), (0.5, 0.3, 0.12), 6),
        'barrel_blue': K.mat_flat('barrel_blue', (0.08, 0.2, 0.5), rough=0.5),
        'rope': K.mat_noisy('rope', (0.6, 0.5, 0.3), (0.45, 0.36, 0.2), 30),
        'bark': K.mat_noisy('bark', (0.22, 0.15, 0.1), (0.15, 0.1, 0.06), 20),
        'leaf': K.mat_noisy('leaf', (0.16, 0.34, 0.1), (0.3, 0.48, 0.14), 6, bump=0.6),
        'leaf_dark': K.mat_noisy('leaf_dark', (0.05, 0.18, 0.1), (0.1, 0.26, 0.14), 6, bump=0.5),
        'leaf_autumn': K.mat_noisy('leaf_autumn', (0.6, 0.3, 0.05), (0.75, 0.45, 0.1), 6, bump=0.6),
        'grass': K.mat_noisy('grass', t['grass'], tuple(c * 0.8 for c in t['grass']), 4, bump=0.3),
        'rockm': K.mat_noisy('rockm', (0.26, 0.25, 0.23), (0.14, 0.135, 0.13), 5, bump=0.8),
        'sand': K.mat_noisy('sand', (0.55, 0.48, 0.34), (0.42, 0.36, 0.25), 3, bump=0.1),
        'crane': K.mat_flat('crane', (0.85, 0.55, 0.05), rough=0.5),
        'gull': K.mat_flat('gull', (0.95, 0.95, 0.95), rough=0.6),
        'flag_red': K.mat_flat('flag_red', (0.75, 0.05, 0.04), rough=0.6),
        'flag_yellow': K.mat_flat('flag_yellow', (0.9, 0.7, 0.05), rough=0.6),
        'flag_blue': K.mat_flat('flag_blue', (0.05, 0.2, 0.7), rough=0.6),
        'flag_white': K.mat_flat('flag_white', (0.9, 0.9, 0.9), rough=0.6),
        'flag_green': K.mat_flat('flag_green', (0.08, 0.5, 0.15), rough=0.6),
        'cloth_blue': K.mat_flat('cloth_blue', (0.15, 0.3, 0.7), rough=0.8),
        'cloth_white': K.mat_flat('cloth_white', (0.9, 0.9, 0.88), rough=0.8),
        'cloth_red': K.mat_flat('cloth_red', (0.7, 0.12, 0.1), rough=0.8),
        'cloth_yellow': K.mat_flat('cloth_yellow', (0.9, 0.75, 0.2), rough=0.8),
        'flower_red': K.mat_flat('flower_red', (0.8, 0.05, 0.05), rough=0.6),
        'flower_yellow': K.mat_flat('flower_yellow', (0.95, 0.8, 0.1), rough=0.6),
        'flower_pink': K.mat_flat('flower_pink', (0.9, 0.4, 0.6), rough=0.6),
        'buoy_red': K.mat_flat('buoy_red', (0.7, 0.05, 0.03), rough=0.35),
        'buoy_green': K.mat_flat('buoy_green', (0.03, 0.4, 0.12), rough=0.35),
        'buoy_yellow': K.mat_flat('buoy_yellow', (0.95, 0.65, 0.02), rough=0.35),
        'awning': K.mat_stripes('awning', (0.85, 0.85, 0.82), (0.1, 0.3, 0.65), bands=7.0, axis='X'),
        'awning_red': K.mat_stripes('awning_red', (0.85, 0.85, 0.82), (0.7, 0.08, 0.06), bands=7.0, axis='X'),
        'sail_white': K.mat_flat('sail_white', (0.9, 0.88, 0.8), rough=0.7),
        'sail_red': K.mat_flat('sail_red', (0.62, 0.2, 0.1), rough=0.7),
        'snow': K.mat_noisy('snow', (0.9, 0.92, 0.95), (0.8, 0.83, 0.88), 6, bump=0.3),
        'skin': K.mat_flat('skin', (0.85, 0.6, 0.45), rough=0.6),
        'terracotta': K.mat_noisy('terracotta', (0.62, 0.28, 0.14), (0.5, 0.22, 0.1), 20),
        'ice': K.mat_flat('ice', (0.85, 0.9, 0.95), rough=0.2),
        'fish': K.mat_flat('fish', (0.6, 0.65, 0.7), rough=0.25, metal=0.4),
        'net': K.mat_noisy('net', (0.55, 0.42, 0.25), (0.35, 0.25, 0.15), 40),
        'net_blue': K.mat_noisy('net_blue', (0.12, 0.25, 0.55), (0.08, 0.15, 0.35), 40),
        'coat_yellow': K.mat_flat('coat_yellow', (0.95, 0.72, 0.05), rough=0.45),
        'coat_navy': K.mat_flat('coat_navy', (0.06, 0.1, 0.25), rough=0.7),
        'coat_red': K.mat_flat('coat_red', (0.7, 0.1, 0.08), rough=0.6),
        'coat_green': K.mat_flat('coat_green', (0.12, 0.38, 0.2), rough=0.6),
        'shutter_blue': K.mat_flat('shutter_blue', (0.12, 0.3, 0.55), rough=0.6),
        'shutter_green': K.mat_flat('shutter_green', (0.12, 0.4, 0.25), rough=0.6),
        'moss': K.mat_noisy('moss', (0.22, 0.32, 0.12), (0.3, 0.28, 0.2), 9, bump=0.5),
        'chapel_roof': K.mat_bricks('chapel_roof', (0.2, 0.24, 0.3), (0.16, 0.2, 0.25), (0.1, 0.1, 0.12), scale=9, row_h=0.15, brick_w=0.3),
        'brass': K.mat_flat('brass', (0.8, 0.6, 0.2), rough=0.3, metal=0.9),
        'sack': K.mat_noisy('sack', (0.72, 0.62, 0.42), (0.6, 0.5, 0.32), 25),
    }
    hulls = [K.mat_flat('hull_blue', (0.05, 0.16, 0.42), rough=0.35), K.mat_flat('hull_red', (0.6, 0.08, 0.05), rough=0.35),
             K.mat_flat('hull_green', (0.06, 0.32, 0.2), rough=0.35), K.mat_flat('hull_white', (0.85, 0.85, 0.82), rough=0.35),
             K.mat_flat('hull_yellow', (0.85, 0.6, 0.08), rough=0.35)]
    pal['hulls'] = hulls
    for m in hulls:  # by name too, for colour changes that repaint a hull
        pal[m.name.split('.')[0]] = m
    pal['walls'] = [K.mat_noisy(f'wall{i}', c, tuple(x * 0.88 for x in c), 14, rough=0.9, bump=0.15) for i, c in enumerate(t['walls'])]
    pal['roofs'] = [K.mat_bricks(f'roof{i}', c, tuple(x * 0.82 for x in c), tuple(x * 0.5 for x in c), scale=7, row_h=0.18, brick_w=0.32)
                    for i, c in enumerate(t['roofs'])]
    if t['snow']:
        # snow lies on every roof; the dark slate shows only between the drifts
        pal['roofs'] = [K.mat_noisy('roof_snow', (0.92, 0.94, 0.97), (0.55, 0.58, 0.64), 3.5, rough=0.7, bump=0.4)]
        pal['quay_top'] = K.mat_noisy('quay_snow', (0.86, 0.88, 0.92), (0.6, 0.62, 0.66), 2.5, rough=0.8, bump=0.3)
    return pal


def setup_world(theme, light, scene):
    t = THEMES[theme]
    L = LIGHTING[light]
    world = bpy.data.worlds.new('sky')
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes['Background']
    sky = nt.nodes.new('ShaderNodeTexSky')
    try:
        sky.sky_type = 'NISHITA'
    except TypeError:
        pass
    elev, rot = t['sun']
    if light == 'dusk':
        elev = 4
    if light == 'night':
        elev = -8
    try:
        sky.sun_elevation = math.radians(elev)
        sky.sun_rotation = math.radians(rot)
    except AttributeError:
        pass
    nt.links.new(sky.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = L['sky_strength']
    if light == 'night':
        # moonlit blue fill instead of the physical sky
        bg.inputs['Color'].default_value = (0.02, 0.04, 0.1, 1)
        nt.links.remove(bg.inputs['Color'].links[0])
        bg.inputs['Strength'].default_value = 1.0
    # What the camera sees of the sky is a painted gradient; the light still comes from the physical sky.
    top, low = SKY_PAINT[light]
    grad = nt.nodes.new('ShaderNodeTexGradient')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Window'], sep.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.7
    ramp.color_ramp.elements[0].color = (*low, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (*top, 1)
    nt.links.new(sep.outputs['Y'], ramp.inputs['Fac'])
    cam_bg = nt.nodes.new('ShaderNodeBackground')
    cam_bg.inputs['Strength'].default_value = 1.0
    nt.links.new(ramp.outputs['Color'], cam_bg.inputs['Color'])
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg.outputs['Background'], mix.inputs[1])
    nt.links.new(cam_bg.outputs['Background'], mix.inputs[2])
    out = nt.nodes['World Output']
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    sun = bpy.data.lights.new('sun', 'SUN')
    sun.energy = L['sun_strength'] if light != 'night' else 0.25
    sun.angle = math.radians(3.0)
    if light == 'dusk':
        sun.color = (1.0, 0.62, 0.38)
    if light == 'night':
        sun.color = (0.6, 0.7, 1.0)
    sob = bpy.data.objects.new('sun', sun)
    sob.rotation_euler = (math.radians(90 - max(elev, 25 if light == 'night' else elev)), 0, math.radians(rot + 90))
    scene.collection.objects.link(sob)
    scene.view_settings.exposure = L['exposure']


def build(theme='cove', light='day', seed=1):
    rng = random.Random(seed)
    K.clear_scene()
    scene = bpy.context.scene
    t = THEMES[theme]
    pal = palette(theme, light)
    PR.set_palette(pal)
    setup_world(theme, light, scene)
    lit = LIGHTING[light]['lit']
    meta = {'props': [], 'routes': []}

    def prop(root, noun, kinds, members=None, alt=None):
        root['noun'] = noun
        root['kinds'] = kinds
        meta['props'].append({'obj': root.name, 'noun': noun, 'kinds': kinds,
                              'members': [m.name for m in (members or [])], 'alt': alt or {}})
        return root

    # --- sea and seabed
    sea = K.box('sea', 40, 40, 0.02, K.mat_water(t['sea_deep'], t['sea_shallow']), loc=(0, 0, -0.02))
    K.box('seabed', 40, 40, 0.05, pal['sand'], loc=(0, 0, -1.2))

    ground_top = pal['snow'] if t['snow'] else pal['grass']
    Q = 0.45  # quay height

    # --- back quay with houses
    K.box('quay_back_wall', 18, 1.0, Q, pal['stone'], loc=(0, 4.0, -0.4))
    K.box('quay_back', 18, 7, 0.06, pal['quay_top'], loc=(0, 7.0, Q - 0.06 - 0.4 + 0.4))
    K.box('hill', 22, 8, 1.6, ground_top, loc=(0, 14.5, 0), bevel=0.4)
    # right working quay
    K.box('quay_right_wall', 4.6, 6.5, Q + 0.4, pal['stone'], loc=(6.6, 0.8, -0.4))
    K.box('quay_right_top', 4.6, 6.5, 0.03, pal['quay_top'], loc=(6.6, 0.8, Q))
    # left cliff
    for i in range(9):
        r = rng.uniform(1.1, 1.8)
        PR.rock(f'cliff{i}', (-7.2 + rng.uniform(-1.2, 1.2), -1.5 + i * 0.95, rng.uniform(-0.3, 0.6)), r, rng, pal['rockm'], squash=0.75)
    K.box('cliff_top', 5.2, 9, 1.4, ground_top, loc=(-8.2, 2.5, 0.2), bevel=0.5)
    for i in range(5):
        PR.rock(f'shore_rock{i}', (-4.6 + rng.uniform(-0.6, 0.6), -2.0 + i * 1.3, -0.05), rng.uniform(0.25, 0.5), rng, pal['rockm'])

    # --- lighthouse on the cliff
    lh, lamp, tower = PR.lighthouse('lighthouse', (-6.5, 2.4, 1.6), h=3.6)
    prop(lh, 'the lighthouse lamp', 'light', members=[lamp], alt={'light_obj': lamp.name})
    K.box('keeper_cottage_w', 1.3, 1.0, 0.8, pal['walls'][3], loc=(-7.3, 4.4, 1.6))
    K.prism_roof('keeper_cottage_r', 1.3, 1.0, 0.45, 0.08, pal['roofs'][0], loc=(-7.3, 4.4, 2.4))
    for k in range(4):
        K.lumpy(f'cliff_bush{k}', rng.uniform(0.25, 0.4), pal['leaf'], rng, loc=(-7.8 + k * 0.6, 0.4 + rng.uniform(-0.4, 0.4), 1.7), squash=0.7)
    for k in range(6):
        K.box(f'fence{k}', 0.05, 0.05, 0.35, pal['wood'], loc=(-5.6, -0.6 + k * 0.5, 1.6))
    K.box('fence_rail', 0.04, 2.6, 0.04, pal['wood'], loc=(-5.6, 0.65, 1.85))
    cp = PR.person('keeper', (-7.0, 1.6, 1.6), 0.6, pal['coat_navy'], rng, hat=pal['coat_navy'])
    prop(cp[0], 'the lighthouse keeper', 'missing,moved,colour', members=[cp[1]], alt={'colour': 'coat_red'})

    # --- houses along the back quay
    x = -5.2
    houses = []
    i = 0
    while x < 4.8:
        w = rng.uniform(1.1, 1.6)
        d = rng.uniform(1.2, 1.5)
        h = rng.uniform(1.4, 2.1)
        hs, wins = PR.house(f'house{i}', w, d, h, pal['walls'][i % len(pal['walls'])], pal['roofs'][rng.randrange(len(pal['roofs']))],
                            rng, (x + w / 2, 5.6 + rng.uniform(-0.15, 0.15), Q), lit=lit)
        houses.append((hs, wins, w, d, h))
        x += w + rng.uniform(0.05, 0.25)
        i += 1
    # back row on the hill
    x = -6
    j = 0
    while x < 6:
        w = rng.uniform(1.0, 1.4)
        PR.house(f'hillhouse{j}', w, 1.1, rng.uniform(1.0, 1.4), pal['walls'][(j + 2) % len(pal['walls'])],
                 pal['roofs'][rng.randrange(len(pal['roofs']))], rng, (x + w / 2, 8.6, 1.6), lit=lit, storeys=1)
        x += w + rng.uniform(0.3, 0.8)
        j += 1
    for k in range(14):
        tr = PR.tree(f'hilltree{k}', (rng.uniform(-9, 9), rng.uniform(9.6, 11.5), 1.6), rng, kind=t['trees'], scale=rng.uniform(0.8, 1.3))

    # house details that can change: one window per house, a flower box, a sign
    shutter_mats = [pal['shutter_blue'], pal['shutter_green']]
    for idx, (hs, wins, w, d, h) in enumerate(houses):
        cname = colour_name(pal, hs)
        # shutters either side of some windows give the facades rhythm
        if idx % 2 == 0:
            sm = shutter_mats[idx // 2 % 2]
            for win in wins:
                for side in (-1, 1):
                    K.box(f'{win.name}_sh{side}', 0.1, 0.03, 0.36, sm, hs, loc=(win.location.x + side * 0.19, win.location.y - 0.01, win.location.z))
        if wins:
            win = wins[rng.randrange(len(wins))]
            if light == 'day':
                meta['props'].append({'obj': win.name, 'noun': f'a window of the {cname} house', 'kinds': 'shut',
                                      'members': [], 'alt': {'colour': 'shutter_blue' if idx % 4 != 0 else 'shutter_green'}})
            else:
                meta['props'].append({'obj': win.name, 'noun': f'a window of the {cname} house', 'kinds': 'light',
                                      'members': [], 'alt': {'light_obj': win.name}})
        door_x = hs.location.x
        if idx % 3 != 1:
            fp = PR.flowerpot(f'pot{idx}', (door_x + 0.32, hs.location.y - d / 2 - 0.18, Q), rng.choice([pal['flower_red'], pal['flower_yellow'], pal['flower_pink']]))
            if idx % 3 == 0:
                prop(fp, f'the flowerpot by the {cname} door', 'missing,colour,moved,extra', alt={'colour': 'flower_yellow'})

    # awning over a shop
    shop = houses[len(houses) // 2]
    hs, wins, w, d, h = shop
    aw = K.box('shop_awning', w * 0.8, 0.5, 0.05, pal['awning'], loc=(hs.location.x, hs.location.y - d / 2 - 0.25, Q + 0.95))
    aw.rotation_euler.x = math.radians(-18)
    meta['props'].append({'obj': aw.name, 'noun': "the fish shop's awning", 'kinds': 'colour', 'members': [], 'alt': {'colour': 'awning_red'}})
    sb = PR.sign_board('shop_sign', (hs.location.x, hs.location.y - d / 2 - 0.08, Q + 1.25), 0, pal['flag_blue'])
    prop(sb, "the shop's signboard", 'colour,missing')

    # --- the timber pier
    px = -0.6
    for k in range(10):
        y = 3.5 - k * 0.55
        K.box(f'pier_plank{k}', 1.1, 0.5, 0.06, pal['planks'], loc=(px, y, Q - 0.05))
        for sx in (-0.5, 0.5):
            K.cyl(f'pier_pile{k}{sx}', 0.06, 0.06, 1.6, pal['wood_dark'], loc=(px + sx, y, -1.15), seg=8)
    pier_end = 3.5 - 9 * 0.55

    # --- quay furniture along the back quay edge and the right quay
    lamps = []
    for k, lx in enumerate((-4.2, -1.6, 1.4, 3.9)):
        lp, lamp_ob = PR.lamp_post(f'lamp{k}', (lx, 4.6, Q), pal['lamp_glass'], pal['lamp_dark'], on=(light != 'day') or k % 2 == 0)
        lamps.append(lp)
        prop(lp, f'the {ordinal(k)} quay lamp', 'light,missing,tilted', members=[lamp_ob], alt={'light_obj': lamp_ob.name})
    bt, flags = PR.bunting('bunting', (-4.2, 4.6, Q + 1.75), (-1.6, 4.6, Q + 1.75), rng)
    for fi in (1, 4, 6):
        meta['props'].append({'obj': flags[fi].name, 'noun': f'a pennant on the bunting', 'kinds': 'colour,missing', 'members': [], 'alt': {}})
    for k in range(7):
        bx = -5.3 + k * 1.55
        if abs(bx - px) < 0.7:
            continue
        b = PR.bollard(f'bollard{k}', (bx, 4.35, Q))
        if k in (1, 5):
            prop(b, f'a bollard on the quay', 'missing')

    cs, members = PR.crate_stack('crates_a', (2.2, 4.9, Q), 0.2, 3, rng)
    prop(cs, 'the stack of crates', 'count,moved,colour', members=members, alt={'colour': 'crate_green'})
    cs2, m2 = PR.crate_stack('crates_b', (6.0, -0.8, Q + 0.4 - 0.4), -0.4, 5, rng)
    prop(cs2, 'the crate pile on the far quay', 'count,missing', members=m2)
    br1 = PR.barrel('barrel_a', (-3.2, 4.85, Q), pal['barrel'])
    prop(br1, 'the barrel by the bunting', 'missing,moved,colour,swapped,toppled', alt={'colour': 'barrel_blue'})
    br2 = PR.barrel('barrel_b', (5.4, 2.6, Q), pal['barrel'])
    prop(br2, 'the barrel on the far quay', 'missing,colour,toppled,swapped', alt={'colour': 'barrel_blue'})
    br3 = PR.barrel('barrel_c', (5.75, 2.5, Q), pal['barrel'])
    rc = PR.rope_coil('rope_a', (0.3, 4.75, Q), pal['rope'])
    prop(rc, 'the coil of rope', 'missing,colour,moved', alt={'colour': 'flag_red'})
    cr, arm = PR.crane('crane', (7.2, 1.2, Q), math.radians(160))
    meta['props'].append({'obj': arm.name, 'noun': "the crane's arm", 'kinds': 'colour', 'members': [], 'alt': {'colour': 'flag_red'}})
    wl, cloths = PR.washing_line('washing', (houses[1][0].location.x, 4.55, Q + 1.3), (houses[2][0].location.x, 4.55, Q + 1.3), rng)
    for ci in (0, 2):
        meta['props'].append({'obj': cloths[ci].name, 'noun': 'a shirt on the washing line', 'kinds': 'colour,missing', 'members': [], 'alt': {}})

    # --- boats in the water
    b1, parts1 = PR.boat('boat_a', (2.0, 2.4, 0.0), math.radians(8), pal['hulls'][0], rng, length=2.4, sail=None)
    prop(b1, 'the blue fishing boat', 'colour,moved,turned', members=[parts1['hull']], alt={'colour': 'hull_red'})
    b2, parts2 = PR.boat('boat_b', (4.0, -1.2, 0.0), math.radians(95), pal['hulls'][1], rng, length=2.0, sail=pal['sail_white'])
    prop(b2, 'the sailing boat', 'colour,turned', members=[parts2['sail']], alt={'colour': 'sail_red'})
    b3, parts3 = PR.boat('boat_c', (-2.6, 2.6, 0.0), math.radians(-12), pal['hulls'][2], rng, length=1.9, sail=None)
    prop(b3, 'the green trawler', 'colour,missing,moved', members=[parts3['hull']], alt={'colour': 'hull_yellow'})
    rb = PR.rowboat('dinghy', (0.35, 1.0, 0.0), math.radians(70), pal['hulls'][3])
    prop(rb, 'the white dinghy', 'missing,moved,turned,colour', members=[hull_of(rb)], alt={'colour': 'hull_yellow'})
    rb2 = PR.rowboat('dinghy2', (-1.6, 0.0, 0.0), math.radians(-40), pal['hulls'][4])
    prop(rb2, 'the yellow dinghy', 'missing,turned', members=[hull_of(rb2)])

    # --- buoys and markers
    for k, (bx, by, col, top) in enumerate(((-3.0, -1.6, 'buoy_red', 'cone'), (1.6, -2.4, 'buoy_green', 'ball'),
                                            (3.0, 0.8, 'buoy_yellow', 'cone'), (-0.9, -3.4, 'buoy_red', 'ball'))):
        bu = PR.buoy(f'buoy{k}', (bx, by, 0.0), pal[col], top)
        cname = col.split('_')[1]
        alt = {'colour': 'buoy_green' if cname != 'green' else 'buoy_red'}
        prop(bu, f'the {cname} buoy', 'missing,moved,colour,size,extra', alt=alt)
    mk = PR.marker_pole('marker', (-4.0, 1.2, 0.0), pal['flag_white'])
    prop(mk, 'the channel marker', 'missing,colour,tilted', alt={'colour': 'flag_red'})

    # --- people, stalls and gear that make the quays busy
    folk = [((-0.55, 1.4, Q), 0.4, 'coat_yellow', 'the fisherman on the pier', 'coat_red'),
            ((1.0, 4.9, Q), 2.6, 'coat_red', 'the woman by the crates', 'coat_green'),
            ((5.2, 0.4, Q), -1.2, 'coat_navy', 'the docker on the right quay', 'coat_yellow'),
            ((-2.6, 4.95, Q), 3.0, 'coat_green', 'the man at the bench', 'coat_navy')]
    for k, (loc, rot, coat, noun, alt_coat) in enumerate(folk):
        pr, body = PR.person(f'folk{k}', loc, rot, pal[coat], rng, hat=pal['coat_navy'] if k % 2 == 0 else None)
        prop(pr, noun, 'missing,colour,moved,turned', members=[body], alt={'colour': alt_coat})
    stall, canopy = PR.fish_stall('stall', (5.6, 3.1, Q), 0.1, pal['awning_red'])
    meta['props'].append({'obj': canopy.name, 'noun': "the fish stall's canopy", 'kinds': 'colour', 'members': [], 'alt': {'colour': 'awning'}})
    nr, net = PR.net_rack('nets', (-3.8, 5.0, Q), 0.0, pal['net'])
    meta['props'].append({'obj': net.name, 'noun': 'the drying net', 'kinds': 'colour', 'members': [], 'alt': {'colour': 'net_blue'}})
    bn = PR.bench('bench', (-2.2, 5.05, Q), 0.0)
    prop(bn, 'the quay bench', 'missing,moved,turned')
    PR.stairs('steps_w', (-2.0, 4.2, Q), math.pi, steps=5)
    ky = PR.kayak('kayak', (-3.6, -2.6, 0.0), 0.9, pal['buoy_yellow'])
    prop(ky, 'the yellow kayak', 'missing,moved,turned,colour', members=[hull_of(ky)], alt={'colour': 'hull_red'})
    for k in range(3):
        PR.barrel(f'quay_barrel{k}', (6.4 + k * 0.38, 3.4, Q), pal['barrel'])
    lb = PR.lamp_post('lamp_r', (4.9, -1.8, Q), pal['lamp_glass'], pal['lamp_dark'], on=light != 'day')

    # --- more life: pots on the pier, a chapel on the hill, a cart, boats along the quay, more folk
    lp_root, pots = PR.lobster_pots('pots', (-0.75, 0.2, Q), 0.3, n=3)
    prop(lp_root, 'the lobster pots on the pier', 'count,missing,colour', members=pots[:1], alt={'colour': 'net_blue'})
    ch_root, bell, clock = PR.chapel('chapel', (rng.uniform(-2.5, 2.5), 11.8, 1.6), rng)
    meta['props'].append({'obj': clock.name, 'noun': "the chapel clock's face", 'kinds': 'colour', 'members': [], 'alt': {'colour': 'flag_red'}})
    meta['props'].append({'obj': bell.name, 'noun': 'the chapel bell', 'kinds': 'missing', 'members': [], 'alt': {}})
    hc = PR.handcart('cart', (3.2, 4.95, Q), 0.4, pal['hulls'][1])
    prop(hc, 'the handcart', 'missing,moved,turned,colour', alt={'colour': 'hull_blue'})
    for k, (bx, by, rot, hull) in enumerate(((-3.9, 3.0, 0.15, 3), (3.4, 3.15, -0.1, 4), (-4.6, -0.8, 1.2, 0))):
        rbq = PR.rowboat(f'quayboat{k}', (bx, by, 0.0), rot, pal['hulls'][hull])
        if k == 1:
            prop(rbq, 'the rowing boat by the steps', 'missing,moved,turned,colour', members=[hull_of(rbq)], alt={'colour': 'hull_red'})
    more = [((2.8, 4.65, Q), 3.6, 'coat_yellow', 'the child by the handcart', 'coat_navy', 0.48),
            ((6.6, 2.2, Q), 1.4, 'coat_green', 'the fishwife at the stall', 'coat_red', 0.6),
            ((-0.45, -1.5, Q), -0.4, 'coat_red', 'the angler at the end of the pier', 'coat_yellow', 0.6)]
    for k, (loc, rot, coat, noun, alt_coat, hgt) in enumerate(more):
        pr, body = PR.person(f'morefolk{k}', loc, rot, pal[coat], rng, hat=pal['coat_navy'] if k == 2 else None, height=hgt)
        prop(pr, noun, 'missing,colour,moved', members=[body], alt={'colour': alt_coat})
    for k in range(3):
        hs = houses[(k * 3 + 1) % len(houses)][0]
        rg = PR.gull(f'roofgull{k}', (hs.location.x + rng.uniform(-0.3, 0.3), hs.location.y + 0.1, Q + 2.5), rng.uniform(0, 6.28), pal['gull'])
        if k == 0:
            prop(rg, 'the gull on a roof', 'missing,moved,extra')

    # gulls
    for k in range(5):
        g = PR.gull(f'gull{k}', (rng.uniform(-5, 5), rng.uniform(0, 6), rng.uniform(3.0, 4.5)), rng.uniform(0, 6.28), pal['gull'])
        if k < 2:
            prop(g, 'a gull in the sky', 'missing,moved,extra')

    if t['trees'] == 'palm':
        for k, (tx, ty) in enumerate(((-3.0, 4.75), (4.6, 4.7), (6.2, -1.6), (-5.0, 0.2))):
            PR.tree(f'quay_palm{k}', (tx, ty, Q if k < 3 else 1.6), rng, kind='palm', scale=1.1)
    if t['snow']:
        for k in range(4):
            ice = PR.rock(f'floe{k}', (rng.uniform(-3, 4), rng.uniform(-5.5, -3.5), -0.05), rng.uniform(0.3, 0.55), rng, pal['snow'], squash=0.35)
            if k == 0:
                prop(ice, 'an ice floe', 'missing,moved,size')

    # Odd seeds keep the lighthouse on the left; even seeds build the mirror image of the harbour.
    mirrored = seed % 2 == 0
    if mirrored:
        world_root = K.empty('world_root')
        for ob in list(scene.collection.objects):
            if ob.parent is None and ob is not world_root and ob.type != 'LIGHT':
                ob.parent = world_root
        world_root.scale.x = -1

    # --- camera
    cam = bpy.data.cameras.new('cam')
    cam.lens = 33
    cob = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(cob)
    sx = -1 if mirrored else 1
    cob.location = (-0.3 * sx, -10.8, 8.6)
    direction = Vector((-0.3 * sx, 2.5, 0.6)) - cob.location
    cob.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cob

    # --- ship routes (world points on the water, sea -> berth)
    routes = [
        {'name': 'west', 'points': [(-2.2, -9.0), (-2.6, -4.0), (-3.4, -0.6), (-2.6, 2.4), (-1.4, 3.4)]},
        {'name': 'pier', 'points': [(0.6, -9.0), (0.4, -4.5), (-0.1, -1.8), (0.6, 0.6), (0.8, 3.4)]},
        {'name': 'east', 'points': [(3.4, -9.0), (2.8, -4.4), (2.6, -1.0), (4.2, 1.8), (4.0, 3.2)]},
    ]
    for r in routes:
        r['points'] = [(x * sx, y) for (x, y) in r['points']]
    meta['routes'] = routes
    meta['mirrored'] = mirrored
    return meta


def colour_name(pal, house_root):
    """Name a house by the colour of its walls, read from the material's base tones."""
    import colorsys
    mat = bpy.data.objects[house_root.name + '_walls'].data.materials[0]
    ramp = next(n for n in mat.node_tree.nodes if n.type == 'VALTORGB')
    r, g, b, _ = ramp.color_ramp.elements[0].color
    h, s, v = colorsys.rgb_to_hsv(r, g, b)
    if s < 0.18:
        return 'white' if v > 0.7 else 'grey'
    hue = h * 360
    if v < 0.4:
        return 'dark red' if hue < 20 or hue > 330 else 'dark blue' if 180 < hue < 260 else 'dark'
    for top, word in ((15, 'red'), (32, 'terracotta'), (48, 'ochre'), (65, 'yellow'), (160, 'green'),
                      (200, 'teal'), (260, 'blue'), (330, 'pink'), (361, 'red')):
        if hue < top:
            return word
    return 'painted'


def hull_of(boat_root):
    """The hull mesh of a boat prop, the part a colour change repaints."""
    return bpy.data.objects[boat_root.name + '_hull']


def ordinal(k):
    return ['first', 'second', 'third', 'fourth', 'fifth'][k]
