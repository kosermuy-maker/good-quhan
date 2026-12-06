"""Author the coastal display base. Coordinates match the Three.js house scene."""

import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent.parent
RNG = random.Random(1278)


def linear(hex_color):
    def channel(i):
        value = int(hex_color[i:i + 2], 16) / 255
        return ((value + .055) / 1.055) ** 2.4 if value > .04045 else value / 12.92

    return tuple(channel(i) for i in (0, 2, 4)) + (1,)


def material(name, hex_color, roughness=.90, emission=0):
    mat = bpy.data.materials.new(name)
    color = linear(hex_color)
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = roughness
    if emission:
        shader.inputs['Emission Color'].default_value = color
        shader.inputs['Emission Strength'].default_value = emission
    return mat


def xyz(x, height, z):
    return (x, -z, height)


def collection(name):
    group = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


def mesh(group, name, vertices, polygons, materials, slots=None, closed=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], polygons)
    data.update()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    for mat in materials:
        data.materials.append(mat)
    if slots:
        for face, slot in zip(data.polygons, slots):
            face.material_index = slot
    if closed:
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
    return obj


def loft(group, name, outline, sections, materials, band_slots):
    center = Vector((1.1, .9))
    size = len(outline)
    vertices = []
    for factor, height in sections:
        for point in outline:
            x, z = center.lerp(Vector(point), factor)
            vertices.append(xyz(x, height, z))
    faces = [tuple(reversed(range(size)))]
    slots = [0]
    for level, choices in enumerate(band_slots):
        lower, upper = level * size, (level + 1) * size
        for i in range(size):
            j = (i + 1) % size
            faces.append((lower + i, lower + j, upper + j, upper + i))
            slots.append(choices[i % len(choices)])
    faces.append(tuple(range(len(vertices) - size, len(vertices))))
    slots.append(len(materials) - 1)
    return mesh(group, name, vertices, faces, materials, slots, closed=True)


def strip(group, name, a, b, materials, slots, facets=False):
    faces = []
    indices = []
    for i in range(len(a) - 1):
        left, right = 2 * i, 2 * (i + 1)
        if facets:
            faces.extend(((left, right, left + 1), (left + 1, right, right + 1)))
            indices.extend((slots[i % len(slots)], slots[(i + 1) % len(slots)]))
        else:
            faces.append((left, right, right + 1, left + 1))
            indices.append(slots[i % len(slots)])
    vertices = [xyz(*point) for pair in zip(a, b) for point in pair]
    return mesh(group, name, vertices, faces, materials, indices)


def block(group, name, center, size, mat, bevel=.025, rotation=0):
    x, y, z = (dimension / 2 for dimension in size)
    vertices = [xyz(dx * x, dy * y, dz * z) for dz in (-1, 1) for dy in (-1, 1) for dx in (-1, 1)]
    faces = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    obj = mesh(group, name, vertices, faces, [mat])
    obj.location = xyz(*center)
    obj.rotation_euler.z = -rotation
    edge = obj.modifiers.new('Soft stone edges', 'BEVEL')
    edge.width = bevel
    edge.segments = 1
    return obj


def rock(group, name, center, size, mat):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1)
    for v in bm.verts:
        v.co = Vector(tuple(c * scale * RNG.uniform(.84, 1.12) for c, scale in zip(v.co, (size[0], size[2], size[1]))))
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    group.objects.link(obj)
    obj.location = xyz(*center)
    obj.rotation_euler.z = RNG.uniform(-math.pi, math.pi)
    data.materials.append(mat)


def export(groups):
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    batches = {}
    for group in groups:
        for obj in group.objects:
            evaluated = obj.evaluated_get(dg)
            data = evaluated.to_mesh()
            index_by_material = {}
            for face in data.polygons:
                name = data.materials[face.material_index].name
                vertices, faces = batches.setdefault(name, ([], []))
                remap = index_by_material.setdefault(name, {})
                for source in face.vertices:
                    if source not in remap:
                        remap[source] = len(vertices)
                        vertices.append(evaluated.matrix_world @ data.vertices[source].co)
                faces.append(tuple(remap[i] for i in face.vertices))
            evaluated.to_mesh_clear()

    baked = collection('Export by material')
    bpy.ops.object.select_all(action='DESELECT')
    for name, (vertices, faces) in batches.items():
        mesh(baked, name, vertices, faces, [bpy.data.materials[name]]).select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(ROOT / 'src/assets/house-coast.glb'), export_format='GLB', use_selection=True,
                             export_texcoords=False, export_animations=False, export_cameras=False, export_lights=False)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
foundation = collection('01 · Diorama base and coastal shelf')
breakwater = collection('02 · Stone steps and parapet')
seaside = collection('03 · Sand, water and shore breaks')
details = collection('04 · Sea grass and beach stones')

lower = material('Foundation · indigo slate', '333c55')
layer = material('Foundation · upper edge', '4a556d')
earth = material('Rock · muted blue', '51586a')
earth_light = material('Rock · lichen', '606478')
grass = material('Promenade · moss slate', '5c676f')
sand = material('Shore · pale shale sand', '8d827c')
shaded_sand = material('Shore · shaded sand', '807b7d')
wet_sand = material('Shore · wet blue shale', '686d78')
wash = material('Sea · nearshore blue', '476a7d', .66)
mid_water = material('Sea · blue slate', '3c5870', .62)
deep_water = material('Sea · deep desaturated blue', '344d65', .65)
foam = material('Sea · broken foam', '91abb0', .77, .08)
seam = material('Steps · fog slate', '788398')
parapet = material('Parapet · weathered blue-grey', '74788c')
rail = material('Parapet · muted bronze-green', '50636d')
sea_grass = material('Grass · silver sage', '78908a')
sea_grass_dark = material('Grass · deep sage', '586f6e')

shore = [(4.22, -4.02), (4.92, -3.69), (5.35, -3.05), (5.65, -2.18), (5.73, -1.16),
         (5.80, -.03), (5.91, 1.12), (5.92, 2.22), (5.84, 3.17), (5.67, 3.70),
         (5.67, 4.71), (5.74, 4.98), (5.54, 5.47), (5.18, 5.91), (4.63, 6.19), (3.85, 6.29)]
west = [(2.42, 6.29), (1.0, 6.12), (-.15, 5.80), (-1.13, 5.28), (-2.24, 4.93), (-3.62, 4.76),
        (-4.58, 4.49), (-5.35, 3.97), (-5.57, 2.89), (-5.47, 1.42), (-5.37, -.44),
        (-5.25, -2.22), (-4.98, -3.52), (-4.37, -4.06), (-3.22, -4.44), (-1.65, -4.54),
        (.12, -4.49), (1.91, -4.45), (3.38, -4.27)]
reach = [.24, .84, 1.50, 2.06, 2.43, 2.55, 2.70, 2.72, 2.64, 2.62, 2.55, 2.47, 2.10, 1.58, .94, .28]
beach_reach = .66
water_reach = .61 * 1.95
outer = [(x + width * (beach_reach + water_reach), z + .18 * math.sin(math.pi * i / 15))
         for i, ((x, z), width) in enumerate(zip(shore, reach))]
loft(foundation, 'Continuous thick stone base', outer + west,
     [(.955, -1.99), (.994, -1.88), (1, -1.40), (.994, -1.30)],
     [lower, layer, wet_sand], [[0], [0, 0, 1, 0], [1]])
loft(foundation, 'Raised promenade and exposed rock', shore + west,
     [(.988, -1.33), (.992, -.79), (1, -.63), (.995, -.55)],
     [earth, earth_light, grass], [[0, 0, 1, 0, 1], [1, 0, 1], [1, 0, 0]])

# The beach and water are adjoining strips with shared endpoints at the tide line.
inner = [(x - .065, -.92, z) for x, z in shore]
dry = [(x + width * .52, -1.035 + .019 * math.sin(i * 1.36), z + .018)
       for i, ((x, z), width) in enumerate(zip(shore, reach))]
tide = [(x + width * beach_reach, -1.17, z + .035 * math.sin(i * 1.25))
        for i, ((x, z), width) in enumerate(zip(shore, reach))]
shallows = [(x + width * (beach_reach + water_reach * .29), -1.17 + .009 * math.sin(i * 1.5), z + .056)
            for i, ((x, z), width) in enumerate(zip(shore, reach))]
offshore = [(x + width * (beach_reach + water_reach * .66), -1.17 + .009 * math.sin(i * 2.3), z + .10)
            for i, ((x, z), width) in enumerate(zip(shore, reach))]
edge = [(x, -1.17, z) for x, z in outer]
strip(seaside, 'Dry sloped beach', inner, dry, [sand, shaded_sand], [0, 0, 1, 0], facets=True)
strip(seaside, 'Damp shore', dry, tide, [shaded_sand, wet_sand], [1, 1, 0, 1], facets=True)
strip(seaside, 'Shallow blue along shore', tide, shallows, [wash, mid_water], [0, 0, 1, 0], facets=True)
strip(seaside, 'Midwater planes', shallows, offshore, [wash, mid_water, deep_water], [1, 2, 1, 0, 1], facets=True)
strip(seaside, 'Deep blue along rim', offshore, edge, [mid_water, deep_water], [1, 1, 0, 1], facets=True)
strip(seaside, 'Sealed blue water edge', edge, [(x, -1.405, z) for x, _, z in edge], [deep_water], [0])

for k, (start, end) in enumerate([(1, 4), (5, 8), (8, 11), (12, 14), (4, 6), (10, 13)]):
    line_a, line_b = [], []
    for j in range((end - start) * 3 + 1):
        t = j / ((end - start) * 3)
        sample = start + (end - start) * t
        index = min(int(sample), len(tide) - 2)
        frac = sample - index
        x = (1 - frac) * tide[index][0] + frac * tide[index + 1][0] + (.065 if k < 4 else .205)
        z = (1 - frac) * tide[index][2] + frac * tide[index + 1][2]
        x += math.sin(t * math.pi * 3 + k) * .024
        width = .005 + (.029 if k < 4 else .02) * math.sin(t * math.pi) ** .8
        line_a.append((x, -1.146, z))
        line_b.append((x + width, -1.145, z))
    strip(seaside, f'Faint shore break {k + 1}', line_a, line_b, [foam], [0])

for i, (x, top) in enumerate([(5.64, -.54), (5.85, -.66), (6.06, -.78), (6.27, -.89), (6.48, -.98)]):
    bottom = -1.235
    block(breakwater, f'Shore step {i + 1}', (x, (top + bottom) / 2, 4.24),
          (.257, top - bottom, .91 + .038 * i), seam if i % 2 else parapet)

for lane in [[(5.69, 2.52), (5.60, 3.09), (5.46, 3.69)], [(5.55, 4.79), (5.52, 5.11), (5.30, 5.53)]]:
    for x, z in lane:
        block(breakwater, 'Parapet stone post', (x, -.37, z), (.17, .42, .17), parapet)
        block(breakwater, 'Parapet stone cap', (x, -.142, z), (.22, .065, .22), seam, .02)
    for (x, z), (xx, zz) in zip(lane, lane[1:]):
        length = math.hypot(xx - x, zz - z)
        block(breakwater, 'Weathered parapet rail', ((x + xx) / 2, -.26, (z + zz) / 2),
              (length, .080, .070), rail, .019, math.atan2(zz - z, xx - x))

for i, (x, y, z) in enumerate([(6.3, -.98, -2.6), (6.4, -.99, -.64), (6.6, -.99, 1.28), (6.61, -.99, 2.80),
                               (5.89, -.91, 5.40), (5.23, -.91, 5.98), (-3.89, -.52, 4.48)]):
    for j in range(3):
        size = RNG.uniform(.065, .16)
        rock(details, f'Beach pebble {i + 1}.{j + 1}', (x + .15 * j, y, z + RNG.uniform(-.16, .16)),
             (size, size * .60, size * .86), [earth_light, seam, wet_sand][(i + j) % 3])

for i, (x, y, z) in enumerate([(5.89, -.94, -1.32), (6.08, -.92, .38), (6.20, -.95, 3.05),
                               (5.82, -.94, 5.36), (-3.72, -.55, 4.36)]):
    verts = []
    faces = []
    for j in range(7):
        angle = j * 2.4
        dx, dz = math.cos(angle), math.sin(angle)
        height = RNG.uniform(.13, .31)
        base = len(verts)
        verts.extend([xyz(x + dx * .045 - dz * .024, y, z + dz * .045 + dx * .024),
                      xyz(x + dx * .045 + dz * .024, y, z + dz * .045 - dx * .024),
                      xyz(x + dx * .15, y + height * .73, z + dz * .15),
                      xyz(x + dx * .24, y + height, z + dz * .24)])
        faces.extend([(base, base + 1, base + 2), (base, base + 2, base + 3)])
    grass_obj = mesh(details, f'Sea grass tuft {i + 1}', verts, faces, [sea_grass, sea_grass_dark], [0, 0, 1, 1] * 4)
    grass_obj.data.materials[0].use_backface_culling = False
    grass_obj.data.materials[1].use_backface_culling = False

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.shading.color_type = 'MATERIAL'
            view.region_3d.view_location = (1.0, -.65, -.84)
            view.region_3d.view_distance = 21
            view.region_3d.view_rotation = Vector((9, -14, 12)).to_track_quat('Z', 'Y')

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'tools/house-coast.blend'), compress=True)
export([foundation, breakwater, seaside, details])
