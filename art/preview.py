"""Render one harbour quickly to look at it.

blender -b --factory-startup -P art/preview.py -- cove day 1 [samples] [width]
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import harbour  # noqa: E402


def setup_render(scene, width, height, samples):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'OPTIX'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.seed = 7
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = False
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.image_settings.file_format = 'PNG'


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    theme = argv[0] if len(argv) > 0 else 'cove'
    light = argv[1] if len(argv) > 1 else 'day'
    seed = int(argv[2]) if len(argv) > 2 else 1
    samples = int(argv[3]) if len(argv) > 3 else 48
    width = int(argv[4]) if len(argv) > 4 else 1200
    harbour.build(theme, light, seed)
    scene = bpy.context.scene
    setup_render(scene, width, width * 9 // 10, samples)
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out', f'preview_{theme}_{light}_{seed}.png')
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('WROTE', out)
