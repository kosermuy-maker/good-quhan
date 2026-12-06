"""Build editable flower studies and export their batched game meshes in Blender."""

import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector


ROOT = Path(__file__).resolve().parent.parent
TAU = math.tau
UP = Vector((0, 0, 1))
RNG = random.Random(238)


def material(name, hex_color, roughness):
    def linear(value):
        channel = value / 255
        return ((channel + .055) / 1.055) ** 2.4 if channel > .04045 else channel / 12.92

    color = tuple(linear(int(hex_color[i:i + 2], 16)) for i in (0, 2, 4)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = roughness
    return mat


def mesh(collection, name, vertices, faces, mat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    data.materials.append(mat)
    for face in data.polygons:
        face.use_smooth = True
    return obj


def stem(collection, name, points, radius, mat):
    data = bpy.data.curves.new(name, 'CURVE')
    data.dimensions = '3D'
    data.resolution_u = 5
    data.bevel_depth = radius
    data.bevel_resolution = 2
    spline = data.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for i, (point, position) in enumerate(zip(spline.bezier_points, points)):
        point.co = position
        point.radius = 1 - .52 * i / (len(points) - 1)
        point.handle_left_type = point.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    data.materials.append(mat)


def blade(collection, name, base, length, width, along, across, normal, inner, outer,
          profile, bend, thickness):
    vertices = []
    for i in range(9):
        t = i / 8
        for j in range(5):
            s = (j - 2) / 2
            breadth = width * profile(t)
            lift = bend(t) + abs(s) ** 1.8 * breadth * (.20 + .18 * t)
            vertices.append(base + along * (length * t) + across * (s * breadth) + normal * lift)
    faces = [(i * 5 + j, (i + 1) * 5 + j, (i + 1) * 5 + j + 1, i * 5 + j + 1)
             for i in range(8) for j in range(4)]
    obj = mesh(collection, name, vertices, faces, outer)
    obj.data.materials.append(inner)
    for face in obj.data.polygons:
        if face.index // 4 < 3:
            face.material_index = 1
    solid = obj.modifiers.new('Natural thickness', 'SOLIDIFY')
    solid.thickness = thickness


def ellipsoid(collection, name, center, normal, radius, height, mat):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=1)
    orientation = UP.rotation_difference(normal)
    for vertex in bm.verts:
        x, y, z = vertex.co
        vertex.co = center + orientation @ Vector((x * radius, y * radius, z * height))
    data = bpy.data.meshes.new(name)
    bm.to_mesh(data)
    bm.free()
    obj = bpy.data.objects.new(name, data)
    collection.objects.link(obj)
    data.materials.append(mat)
    for face in data.polygons:
        face.use_smooth = True


def bell(collection, name, base, direction, size, throat, lip):
    side = UP.cross(direction).normalized()
    front = direction.cross(side)
    # The inner surface rolls back from the scalloped mouth to the base of the tube.
    rings = [(0, .18), (.23, .43), (.53, .50), (.77, .41), (1, .61),
             (.94, .52), (.72, .33), (.51, .40), (.25, .31), (.11, .12)]
    vertices = []
    for i, (length, radius) in enumerate(rings):
        for j in range(12):
            a = TAU * j / 12
            lobe = math.cos(a * 6) * (.08 if i in (4, 5) else .023)
            vertices.append(base + direction * (size * (length + lobe))
                            + (side * math.cos(a) + front * math.sin(a)) * (size * (radius + lobe)))
    faces = [(i * 12 + j, i * 12 + (j + 1) % 12,
              (i + 1) * 12 + (j + 1) % 12, (i + 1) * 12 + j)
             for i in range(len(rings) - 1) for j in range(12)]
    faces += [tuple(reversed(range(12))), tuple((len(rings) - 1) * 12 + j for j in range(12))]
    obj = mesh(collection, name, vertices, faces, throat)
    obj.data.materials.append(lip)
    for face in obj.data.polygons[36:72]:
        face.material_index = 1


def plants(collection, species, palettes):
    green, leaf_green, pale_leaf, blossom, edges, hearts, pollen = palettes
    placements = [(-.27, -.09, .68), (-.16, .15, .86), (.02, -.13, .77),
                  (.08, .08, 1.02), (.27, .15, .88), (.28, -.08, .62), (-.04, .26, .70)]
    if species == 'hyacinth':
        placements = [(-.24, -.04, .77), (-.10, .17, .90), (.065, .03, 1.02),
                      (.24, .13, .83), (.20, -.18, .67)]
    for i, (x, y, h) in enumerate(placements):
        tip = Vector((x, y, h))
        bend = Vector((x * .57 + RNG.uniform(-.055, .055), y * .62, h * .53))
        base = Vector((x * .38, y * .38, -.022))
        stem(collection, f'Stem {i + 1}', [base, bend, tip], .014 if species == 'daisy' else .022, green)
        for j in range(3):
            angle = i * 2.4 + j * 2.10
            outward = Vector((math.cos(angle), math.sin(angle), 0))
            along = (outward * (.84 if species == 'daisy' else .58) + UP * .70).normalized()
            across = UP.cross(outward)
            normal = along.cross(across)
            root = base.lerp(bend, .17 + .27 * j)
            length = (RNG.uniform(.23, .34) if species == 'daisy' else RNG.uniform(.48, .69))
            blade(collection, f'Leaf {i + 1}.{j + 1}', root, length,
                  .042 if species == 'daisy' else .046, along, across, normal,
                  leaf_green, pale_leaf,
                  lambda t: .08 + .92 * math.sin(math.pi * t) ** .90 * (1.17 - .34 * t),
                  lambda t: .10 * math.sin(math.pi * t) - .048 * t ** 3, .004)
        if species == 'daisy':
            normal = Vector((x * 1.08 + .14, y * 1.08 - .31, 1)).normalized()
            axis = Vector((0, 1, 0)).cross(normal).normalized()
            cross = normal.cross(axis)
            size = RNG.uniform(.84, 1.09)
            for j in range(11):
                a = TAU * j / 11 + i * 1.1 + RNG.uniform(-.06, .06)
                vector = axis * math.cos(a) + cross * math.sin(a)
                blade(collection, f'Petal {i + 1}.{j + 1}', tip + vector * (.036 * size),
                      RNG.uniform(.127, .164) * size, .041 * size,
                      vector, normal.cross(vector), normal, blossom, edges,
                      lambda t: .06 + .94 * math.sin(math.pi * t ** 1.46) ** .56,
                      lambda t: -.026 * math.sin(math.pi * t) + (.012 + .010 * (j % 3)) * t ** 3, .004)
            ellipsoid(collection, f'Golden disk {i + 1}', tip + normal * .008, normal, .061 * size, .026, hearts)
            for j in range(11):
                angle = j * 2.4
                offset = math.sqrt(j / 11) * .046 * size
                point = tip + normal * (.035 - offset * .19) + (axis * math.cos(angle) + cross * math.sin(angle)) * offset
                ellipsoid(collection, f'Pollen {i + 1}.{j + 1}', point, normal, .008 * size, .007, pollen)
        else:
            for j in range(14):
                t = j / 13
                a = j * 2.4 + i * 1.04
                radial = Vector((math.cos(a), math.sin(a), 0))
                center = bend.lerp(tip, .31 + .69 * t)
                root = center + radial * (.023 + .025 * math.sin(math.pi * t))
                direction = (radial + UP * (-.57 + t * .87)).normalized()
                bell(collection, f'Bell {i + 1}.{j + 1}', root, direction,
                     (.142 - .065 * t) * RNG.uniform(.88, 1.09),
                     blossom if j % 4 else hearts, edges if j % 3 else blossom)


def export(collection, material_palette, output):
    temp = bpy.data.collections.new('Temporary export')
    bpy.context.scene.collection.children.link(temp)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    buckets = {mat.name: ([], []) for mat in material_palette}
    for obj in collection.objects:
        evaluated = obj.evaluated_get(depsgraph)
        data = evaluated.to_mesh()
        offsets = {}
        for face in data.polygons:
            mat = data.materials[face.material_index].name
            vertices, faces = buckets[mat]
            remap = offsets.setdefault(mat, {})
            for index in face.vertices:
                if index not in remap:
                    remap[index] = len(vertices)
                    vertices.append(evaluated.matrix_world @ data.vertices[index].co)
            faces.append([remap[index] for index in face.vertices])
        evaluated.to_mesh_clear()

    bpy.ops.object.select_all(action='DESELECT')
    for name, (vertices, faces) in buckets.items():
        if faces:
            mesh(temp, name, vertices, faces, bpy.data.materials[name]).select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(output), export_format='GLB', use_selection=True,
                             export_texcoords=False, export_tangents=False,
                             export_meshopt_compression_enable=True,
                             export_animations=False, export_cameras=False, export_lights=False)
    for obj in list(temp.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(temp)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
stem_green = material('Stem · muted green', '548064', .84)
inner_green = material('Foliage · shaded green', '47725a', .88)
leaf_green = material('Foliage · sage green', '709375', .85)
palettes = {
    'daisy': (stem_green, inner_green, leaf_green,
              material('Daisy · warm ivory at base', 'e6d4b9', .82),
              material('Daisy · creamy petal', 'fff2d9', .79),
              material('Daisy · amber disk', 'dfa549', .92),
              material('Daisy · golden pollen', 'efbc60', .90)),
    'hyacinth': (stem_green, inner_green, leaf_green,
                 material('Hyacinth · dusty lilac', 'a189c0', .82),
                 material('Hyacinth · soft lavender lip', 'c5b1dc', .80),
                 material('Hyacinth · shaded violet', '816693', .84), None),
}

for species, palette in palettes.items():
    collection = bpy.data.collections.new('Little daisies' if species == 'daisy' else 'Moonlight hyacinths')
    bpy.context.scene.collection.children.link(collection)
    plants(collection, species, palette)
    bpy.context.view_layer.update()
    export(collection, [mat for mat in palette if mat], ROOT / 'src' / 'assets' / f'greenhouse-{species}.glb')
    # Side-by-side for authoring. The exported species both sit at the same soil origin.
    if species == 'daisy':
        for obj in collection.objects:
            obj.location.x -= .67
    else:
        for obj in collection.objects:
            obj.location.x += .67

for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            viewport = area.spaces.active
            viewport.shading.color_type = 'MATERIAL'
            viewport.region_3d.view_location = (0, 0, .53)
            viewport.region_3d.view_distance = 3.0
            viewport.region_3d.view_rotation = Vector((.4, -3.0, 1.8)).to_track_quat('Z', 'Y')

bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'tools' / 'moonlight-flowers.blend'), compress=True)
