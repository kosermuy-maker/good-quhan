"""Run with Blender --background --python tools/model_study_decor.py."""
from math import cos, pi, sin
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
parent = None


def material(name, color, roughness=.66, metallic=0, emission=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Metallic'].default_value = metallic
    shader.inputs['Emission Color'].default_value = mat.diffuse_color
    shader.inputs['Emission Strength'].default_value = emission
    return mat


def group(name):
    global parent
    parent = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(parent)


def finish(name, mat, smooth=False):
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.data.materials.append(mat)
    if smooth:
        for face in obj.data.polygons:
            face.use_smooth = True
    return obj


def box(name, pos, size, mat, bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    bpy.context.object.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj = finish(name, mat)
    if bevel:
        modifier = obj.modifiers.new('Soft edges', 'BEVEL')
        modifier.width, modifier.segments = bevel, 3
        obj.modifiers.new('Weighted normals', 'WEIGHTED_NORMAL')
    return obj


def ellipsoid(name, pos, size, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=pos)
    obj = finish(name, mat, True)
    obj.scale = size
    return obj


def strand(name, points, width, mat):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = width
    curve.bevel_resolution = 1
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for point, xyz in zip(spline.points, points):
        point.co = (*xyz, 1)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    curve.materials.append(mat)
    return obj


def lathe(name, profile, mat):
    sides = 32
    verts = [(r * cos(i * 2*pi/sides), r * sin(i * 2*pi/sides), z)
             for r, z in profile for i in range(sides)]
    faces = [(j*sides+i, j*sides+(i+1)%sides, (j+1)*sides+(i+1)%sides, (j+1)*sides+i)
             for j in range(len(profile)-1) for i in range(sides)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    mesh.materials.append(mat)
    for face in mesh.polygons:
        face.use_smooth = True


ivory = material('Warm ivory', (.79, .63, .43), .32)
brass = material('Aged brass', (.61, .36, .13), .35, .7)
stems = material('Olive stems', (.22, .16, .075))
leaf = material('Sage leaves', (.18, .31, .09))
leaf_light = material('New leaves', (.33, .46, .14))
petal = material('Dried apricot', (.83, .40, .30))

group('porcelain-vase')
lathe('Glazed vessel', [(0, .01), (.09, .01), (.12, .045), (.124, .11),
                        (.095, .185), (.054, .21), (.05, .245), (.06, .25),
                        (.058, .27), (.043, .27), (.038, .17), (0, .04)], ivory)
lathe('Gold rim', [(.059, .248), (.063, .254), (.059, .26)], brass)
for index, (x, y, z) in enumerate([(-.13, .02, .47), (.09, -.04, .52), (.15, .03, .39), (-.04, .07, .57)]):
    strand('Stem', [(0, 0, .2), (x*.45, y*.5, .35), (x, y, z)], .005, stems)
    ellipsoid('Flower heart', (x, y, z), (.016, .016, .017), brass)
    for i in range(5):
        a = i*2*pi/5 + index
        ellipsoid('Pressed petal', (x+.022*cos(a), y+.022*sin(a), z+.005), (.018, .016, .013), petal)

group('terracotta-plant')
clay = material('Rose terracotta', (.56, .22, .13))
soil = material('Potting soil', (.10, .062, .038))
lathe('Wheel-thrown planter', [(0, .008), (.094, .008), (.11, .026), (.139, .173), (.147, .177),
                              (.147, .202), (.128, .202), (.123, .172), (0, .172)], clay)
lathe('Soil', [(0, .183), (.125, .183), (.125, .173), (0, .173)], soil)
for i in range(11):
    a = i * 2.4
    reach = .115 + .03 * (i % 3)
    x, y, z = reach*cos(a), reach*sin(a), .28 + i*.022
    strand('Branch', [(0, 0, .18), (x*.43, y*.43, z-.03), (x, y, z)], .0045, stems)
    blade = ellipsoid('Teardrop leaf', (x, y, z), (.033, .013, .086), leaf if i % 3 else leaf_light)
    blade.rotation_euler = Vector((cos(a), sin(a), .5)).to_track_quat('Z', 'Y').to_euler()

for name, base_color, accent_color in [
    ('ruby-rug', (.36, .105, .125), (.65, .27, .27)),
    ('moon-rug', (.15, .26, .38), (.28, .44, .54)),
]:
    group(name)
    wool = material(name + ' dyed wool', base_color)
    stitch = material(name + ' woven pattern', accent_color)
    box('Bound wool', (0, 0, 0), (4.55, 3.52, .026), wool, .012)
    for side in [-1, 1]:
        for offset in [.062, .115]:
            box('Side border', (side*(2.27-offset), 0, .014), (.026, 3.32, .003), stitch)
            box('End border', (0, side*(1.76-offset), .014), (4.42, .026, .003), stitch)
        for i in range(36):
            x = -2.18 + i*.124
            strand('Twisted fringe', [(x, side*1.75, .007), (x+.009, side*1.8, .003),
                                      (x-.01, side*(1.86+(i%3)*.012), -.002)], .008, ivory)
    if name == 'ruby-rug':
        for i in range(-5, 6):
            box('Warp stripe', (i*.375, 0, .016), (.038, 3.22, .001), stitch)
        for i in range(-4, 5):
            box('Weft stripe', (0, i*.37, .017), (4.25, .036, .001), stitch)
    else:
        for x in [-1.65, -.82, 0, .82, 1.65]:
            strand('Lozenge embroidery', [(x-.22, 0, .018), (x, .45, .018), (x+.22, 0, .018),
                                            (x, -.45, .018), (x-.22, 0, .018)], .027, stitch)

group('linen-curtain')
linen = material('Apricot linen', (.73, .43, .28))
for side in [-1, 1]:
    verts, faces = [], []
    for j in range(22):
        t = j/21
        half_width = .29 - .15*sin(pi*t)**3
        for i in range(41):
            u = i/40
            verts.append((side*(.67+(u*2-1)*half_width), .05*cos(u*10*pi)+.035*sin(t*pi), -2.42*t))
            if j and i:
                n = j*41+i
                faces.append((n-42, n-41, n, n-1))
    mesh = bpy.data.meshes.new('Pleated linen')
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new('Linen panel', mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    mesh.materials.append(linen)
    for face in mesh.polygons:
        face.use_smooth = True
    obj.modifiers.new('Hem thickness', 'SOLIDIFY').thickness = .012
    strand('Braided tie', [(side*(.67+i*.032), -.063-.027*cos(i*.38), -1.31+i*.006)
                           for i in range(-5, 6)], .019, brass)
    ellipsoid('Tie tassel', (side*.78, -.08, -1.43), (.029, .03, .081), brass)
strand('Brass curtain rod', [(-1.02, 0, .03), (1.02, 0, .03)], .024, brass)
for side in [-1, 1]:
    ellipsoid('Finial', (side*1.04, 0, .03), (.044, .033, .033), brass)

group('star-garland')
glow = material('Amber glass lights', (.92, .50, .12), .28, .1, 1.35)
strand('Draped copper wire', [(x/20, 0, -.27*(1-(x/20)**2)) for x in range(-20, 21)], .012, brass)
for i in range(7):
    x = -.75 + i*.25
    z = -.27*(1-x*x)
    drop = .145 + .078*(i%3)
    strand('Light drop', [(x, 0, z), (x, 0, z-drop)], .006, brass)
    verts = [(x, 0, z-drop)] + [
        (x + (.077 if j%2==0 else .034)*sin(j*pi/5), 0,
         z-drop + (.077 if j%2==0 else .034)*cos(j*pi/5)) for j in range(10)]
    mesh = bpy.data.meshes.new('Star glass')
    mesh.from_pydata(verts, [], [(0, i+1, (i+1)%10+1) for i in range(10)])
    obj = bpy.data.objects.new('Amber pendant', mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    mesh.materials.append(glow)
    obj.modifiers.new('Glass thickness', 'SOLIDIFY').thickness = .025

group('cat-cushion')
velvet = material('Mulberry velvet', (.44, .23, .31))
thread = material('Blush embroidery', (.87, .56, .48))
box('Tufted cushion', (0, 0, 0), (.52, .18, .40), velvet, .082)
for x in [-.151, -.05, .05, .151]:
    ellipsoid('Toe embroidery', (x*.78, -.091, .065-.11*abs(x)), (.032, .009, .043), thread)
ellipsoid('Paw embroidery', (0, -.093, -.046), (.091, .01, .062), thread)
strand('Velvet piping', [(x, -.065, z) for x, z in
                         [(-.18, .16), (.18, .16), (.22, .12), (.22, -.12), (.18, -.16),
                          (-.18, -.16), (-.22, -.12), (-.22, .12), (-.18, .16)]], .009, thread)

asset_dir = ROOT / 'src' / 'assets'
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'tools' / 'study-decor.blend'), compress=True)

# Keep the editable pieces in the Blender file, and batch each exported prop
# by material so the fringe, stitches and foliage do not each draw separately.
for root in [obj for obj in bpy.context.scene.objects if obj.type == 'EMPTY']:
    bpy.ops.object.select_all(action='DESELECT')
    for obj in root.children:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = root.children[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    bpy.context.object.name = root.name + '-mesh'

bpy.ops.export_scene.gltf(filepath=str(asset_dir / 'study-decor.glb'), export_apply=True, export_yup=True)
