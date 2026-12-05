"""Build the editable ginger tabby and the rigged props used by Three.js."""
from math import cos, exp, pi, sin, sqrt
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def v(x, y, z):
    return (x, -z, y)


def rgb(hex_color):
    srgb = [int(hex_color[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in srgb)


def material(name, hex_color, roughness=.68, colored=False):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*rgb(hex_color), 1)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = roughness
    if colored:
        colors = tree.nodes.new('ShaderNodeVertexColor')
        colors.layer_name = 'Coat'
        tree.links.new(colors.outputs['Color'], shader.inputs['Base Color'])
    return mat


coat = material('Painted ginger coat', 'ffffff', colored=True)
orange = material('Apricot fur', 'e4a16c')
rust = material('Soft apricot markings', 'c58758')
cream = material('Vanilla cream', 'ffead0')
ear_pink = material('Peach inner ears', 'dda68e')
nose = material('Rose nose', 'a56862', .48)
mouth = material('Warm umber', '744a3d')
pupil = material('Dark brown glass eyes', '32241f', .29)
glint = material('Eye glints', 'fff6df', .22)
whisker = material('Cream whiskers', 'ffe9d2', .55)


def pivot(name, pos, parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = v(*pos)
    obj.empty_display_size = .04
    return obj


def ellipse(name, parent, pos, scale, mat, detail=24, pattern=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=detail, ring_count=detail//2, location=v(*pos))
    obj = bpy.context.object
    obj.name = name
    obj.parent = parent
    obj.scale = v(scale[0], scale[1], -scale[2])
    obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if pattern:
        colors = obj.data.color_attributes.new(name='Coat', type='FLOAT_COLOR', domain='POINT')
        for vert in obj.data.vertices:
            colors.data[vert.index].color = (*pattern(vert.co.x, vert.co.z, -vert.co.y), 1)
        obj.data.color_attributes.active_color = colors
    return obj


def mesh(name, parent, vertices, faces, mat, smooth=True):
    data = bpy.data.meshes.new(name)
    data.from_pydata([v(*coord) for coord in vertices], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    data.materials.append(mat)
    for poly in data.polygons:
        poly.use_smooth = smooth
    return obj


def line(name, parent, points, width, mat, taper=False):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 8
    curve.bevel_depth = width
    curve.bevel_resolution = 2
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for index, (point, coords) in enumerate(zip(spline.bezier_points, points)):
        point.co = v(*coords)
        point.handle_left_type = point.handle_right_type = 'AUTO'
        if taper:
            point.radius = 1 - .85*(index/(len(points)-1))**2
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    curve.materials.append(mat)
    return obj


def mix(a, b, t):
    return tuple(x + (y-x)*t for x, y in zip(a, b))


def smooth(lo, hi, value):
    t = max(0, min(1, (value-lo)/(hi-lo)))
    return t*t*(3-2*t)


ginger, copper, ivory = rgb('e8aa75'), rgb('b67449'), rgb('fff0d6')


def body_color(x, y, z):
    dorsal = smooth(.12, .6, y)
    belly = 1 - smooth(-.57, -.33, y - .18*x)
    stripes = smooth(.38, .94, cos(17*x + 2*(1-max(0, y))**2))
    return mix(mix(ginger, copper, stripes*dorsal*.49 + dorsal*.05), ivory, belly*.91)


def head_color(x, y, z):
    forehead = smooth(.34, .6, y)*smooth(.34, .78, z)
    center = exp(-((x-.025*sin(9*y))/.12)**2)
    brows = exp(-((abs(x)-(.29+.12*y))/.105)**2)
    cheeks = smooth(.48, .85, abs(x))*smooth(.26, .58, z)
    cheeks *= smooth(.60, .93, cos(22*y+5*abs(x))) * .36
    muzzle_edge = -.39 + .20*exp(-((abs(x)-.27)/.26)**2)
    muzzle = (1-smooth(muzzle_edge-.08, muzzle_edge+.055, y))*smooth(.44, .68, z)
    chin = 1-smooth(-.79, -.59, y)
    return mix(mix(ginger, copper, max(center, brows)*forehead*.58 + cheeks),
               ivory, max(muzzle, chin)*.96)


def mitten_color(x, y, _z):
    return mix(ginger, ivory, smooth(-.07, .39, x-y*.11))


body = pivot('cat-body', (-.077, .149, -.025))
ellipse('Rounded tabby body', body, (0, 0, 0), (.259, .143, .156), coat, 48, body_color)

head = pivot('cat-head', (.169, .214, .028))
face = ellipse('Round ginger face', head, (0, 0, 0), (.164, .143, .134), coat, 64, head_color)
for vert in face.data.vertices:
    cheek = exp(-((vert.co.z+.27)/.44)**2)
    vert.co.x *= 1 + .085*cheek
    vert.co.y *= 1 + .045*cheek


def ear(side):
    rows = [
        (.079, .093, .046, .030), (.099, .096, .047, .033), (.115, .101, .043, .030),
        (.132, .108, .037, .025), (.147, .114, .029, .020), (.159, .119, .022, .016),
        (.170, .122, .013, .011), (.176, .123, .006, .006), (.178, .123, .002, .002),
    ]
    sides = 20
    points = [(side*center + width*cos(i*2*pi/sides), y, depth*sin(i*2*pi/sides))
              for y, center, width, depth in rows for i in range(sides)]
    faces = [(row*sides+i, (row+1)*sides+i, (row+1)*sides+(i+1)%sides, row*sides+(i+1)%sides)
             for row in range(len(rows)-1) for i in range(sides)]
    faces += [tuple(range(sides)), tuple(reversed(range(len(points)-sides, len(points))))]
    outer = mesh('Rounded outer ear', head, points, faces, orange)
    smooth_ear = outer.modifiers.new('Soft ear profile', 'SUBSURF')
    smooth_ear.levels = smooth_ear.render_levels = 1

    panel, panel_faces = [], []
    columns = 11
    for row, ((y, center, width, depth), span) in enumerate(zip(rows[1:7], [.22, .61, .69, .65, .5, .14])):
        for col in range(columns):
            x = (col/5 - 1)*span
            panel.append((side*center + width*x, y, depth*sqrt(1-x*x) + .001))
            if row and col:
                i = row*columns + col
                panel_faces.append((i-columns-1, i-columns, i, i-1))
    lining = mesh('Peach inner ear', head, panel, panel_faces, ear_pink)
    lining.modifiers.new('Soft lining profile', 'SUBSURF').levels = 1


eyes = pivot('cat-eyes-open', (0, 0, 0), head)
sleepy = pivot('cat-eyes-closed', (0, 0, 0), head)
for side in (-1, 1):
    ear(side)
    eye = ellipse('Inset chocolate eye', eyes, (side*.062, .014, .122), (.024, .026, .0085), pupil, 32)
    eye.rotation_euler.z = side*.31
    ellipse('Small eye highlight', eyes, (side*.062-.005, .022, .13), (.0048, .0051, .0018), glint, 16)
    line('Sleepy eyelid', sleepy, [(side*.039, .013, .132), (side*.061, .007, .128),
                                  (side*.084, .016, .12)], .0027, mouth, True)
    for i, y in enumerate((-.042, -.058)):
        line('Curved whisker', head, [(side*.06, y, .126), (side*.112, y+.002-i*.006, .113),
                                    (side*(.175-i*.014), y+.008-i*.009, .099)], .0013, whisker, True)
    line('Smile dimple', head, [(0, -.052, .131), (side*.012, -.060, .128),
                                (side*.03, -.055, .128)], .00195, mouth, True)

ellipse('Small rose nose', head, (0, -.027, .135), (.0145, .008, .0045), nose)
line('Philtrum', head, [(0, -.034, .139), (0, -.043, .135), (0, -.052, .131)], .0018, mouth)

for name, x, z in [('cat-paw-near', .225, .093), ('cat-paw-far', .22, -.051)]:
    paw = pivot(name, (x, .04, z))
    ellipse('Soft cream mitten', paw, (-.032, -.003, 0), (.113, .038, .045), coat, 36, mitten_color)

tail = pivot('cat-tail', (-.25, .068, -.008))
stations = [((-.011, .026, -.023), .052), ((-.079, -.002, .004), .044),
            ((-.102, -.024, .076), .041), ((-.054, -.027, .139), .038),
            ((.033, -.027, .165), .035), ((.104, -.023, .151), .028), ((.14, -.019, .117), .021)]
points = [Vector(pos) for pos, r in stations]
profile = [r for pos, r in stations]
verts, faces = [], []
rings, sides = 43, 16
for i in range(rings):
    u = i*(len(points)-1)/(rings-1)
    j = min(int(u), len(points)-2)
    t = u-j
    before, a, b, after = points[max(0, j-1)], points[j], points[j+1], points[min(j+2, len(points)-1)]
    c = .5*(-before+b)
    d = .5*(2*before-5*a+4*b-after)
    e = .5*(-before+3*a-3*b+after)
    center = a+c*t+d*t*t+e*t*t*t
    tangent = (c+2*d*t+3*e*t*t).normalized()
    right = tangent.cross(Vector((0, 1, 0))).normalized()
    up = right.cross(tangent).normalized()
    radius = (1-t)*profile[j]+t*profile[j+1]
    for side in range(sides):
        angle = 2*pi*side/sides
        verts.append(tuple(center+radius*(right*cos(angle)+up*sin(angle))))
    if i:
        faces.extend(((i-1)*sides+s, (i-1)*sides+(s+1)%sides, i*sides+(s+1)%sides, i*sides+s)
                     for s in range(sides))
faces.append(tuple((rings-1)*sides+s for s in reversed(range(sides))))
tail_mesh = mesh('Curled tapered tail', tail, verts, faces, orange)
tail_mesh.data.materials.append(rust)
tail_mesh.data.materials.append(cream)
for poly in tail_mesh.data.polygons:
    ring = poly.index//sides
    poly.material_index = 2 if ring >= 36 else int(ring in range(7, 11) or ring in range(18, 22) or ring in range(28, 32))
ellipse('Cream tip', tail, stations[-1][0], (.021, .021, .021), cream)

source = ROOT / 'tools' / 'study-cat.blend'
for child in sleepy.children:
    child.hide_set(True)
bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True)
for child in sleepy.children:
    child.hide_set(False)

# Batch the pieces that share a pose without flattening the animated pivots.
for part in (body, head, eyes, sleepy, tail, *(obj for obj in bpy.context.scene.objects if obj.name.startswith('cat-paw-'))):
    pieces = [obj for obj in part.children if obj.type in {'CURVE', 'MESH'}]
    bpy.ops.object.select_all(action='DESELECT')
    for obj in pieces:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    bpy.context.object.name = part.name + '-mesh'

bpy.ops.export_scene.gltf(filepath=str(ROOT / 'src/assets/study-cat.glb'), export_apply=True, export_yup=True, export_texcoords=False)
