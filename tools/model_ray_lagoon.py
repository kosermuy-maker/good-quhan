"""Blender 4.3: blender -b -t 2 -P tools/model_ray_lagoon.py

One painted mesh per animal, plus the jetty. The two shape keys form a
travelling wave when driven a quarter cycle apart. The saved scene arranges
the pieces for editing; the GLB contains the same pieces at their origins.
"""
import math
import random
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
rng = random.Random(42)
sin, cos, tau = math.sin, math.cos, math.tau
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0


def paint(hex_code):
    return tuple(((int(hex_code[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)) + (1,)


def mix(a, b, f):
    return tuple(x + (y - x) * f for x, y in zip(a, b))


mat = bpy.data.materials.new("Sea glass · painted vertices")
mat.use_nodes = True
nodes = mat.node_tree.nodes
shader = nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .79
pigment = nodes.new("ShaderNodeVertexColor")
pigment.layer_name = "Paint"
pigment.location = (-520, 240)
mat.node_tree.links.new(pigment.outputs['Color'], shader.inputs['Base Color'])


class Piece:
    def __init__(self):
        self.verts, self.faces, self.colors = [], [], []
        self.rounded = set()

    def point(self, xyz, color):
        x, y, z = xyz
        self.verts.append((x, -z, y))
        self.colors.append(color)
        return len(self.verts) - 1

    def strip(self, centers, widths, color, sides=8):
        # Sweep a circular section, using a stable reference across the bends.
        points = list(map(Vector, centers))
        ref = Vector((0, 1, 0)) if abs((points[-1] - points[0]).normalized().y) < .8 else Vector((1, 0, 0))
        for j, pt in enumerate(points):
            d = (points[min(j+1, len(points)-1)] - points[max(0, j-1)]).normalized()
            a = ref.cross(d).normalized()
            b = d.cross(a)
            k = len(self.verts)
            for i in range(sides):
                angle = i * tau / sides
                self.point(pt + widths[j] * (a*cos(angle) + b*sin(angle)), color)
                if j:
                    u, v = k+i, k+(i+1) % sides
                    self.rounded.add(len(self.faces))
                    self.faces.append((u-sides, v-sides, v, u))
            if j == 0:
                self.faces.append(tuple(reversed(range(k, k+sides))))
        self.faces.append(tuple(range(k, k+sides)))

    def build(self, name, smooth=True):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        data.update()
        attr = data.color_attributes.new(name='Paint', type='BYTE_COLOR', domain='POINT')
        for v, c in zip(attr.data, self.colors):
            v.color = c
        for face in data.polygons:
            face.use_smooth = smooth or face.index in self.rounded
        obj = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(obj)
        data.materials.append(mat)
        return obj


def ray(young):
    out = Piece()
    blue = paint('1e6093' if young else '123d77')
    edge = paint('65bfd1' if young else '3691bd')
    ivory = paint('fff1cf')
    spot = paint('fff5da' if young else 'fffbe6')
    ink = paint('102439')
    span = .72

    def surface(x, v, top=True):
        # v=0 along the nose and leading edges, 1 at the tail root.
        s = abs(x) / span
        root = math.exp(-15*s*s)
        length = math.sqrt(max(.001, 1 - s*s))
        fore = .405 - .61*s**1.11 + .109*math.exp(-56*s*s)
        aft = -.12 - .285*root - .025*s - .08*s**7
        z = fore - (fore-aft) * v
        h = .022*s**3 + .045*length*sin(math.pi*v)
        thickness = (.024 + .076*root) * length * math.sqrt(max(0, 4*v*(1-v)))
        y = h + (.008 + thickness) * (1 if top else -.77)
        return (x, y, z)

    cols, rows = 34, 12
    stride = rows+1
    for top in (True, False):
        start = len(out.verts)
        for i in range(cols+1):
            t = 2*i/cols-1
            x = span * (.75*t + .25*t**3)
            for j in range(rows+1):
                v = (1 - cos(math.pi*j/rows))/2
                color = mix(blue, edge, .13 + .55*(x/span)**2 + .21*v)
                if not top or j in (0, rows) or i in (0, cols):
                    color = ivory
                k = out.point(surface(x, v, top), color)
                if i and j:
                    quad = (k-stride-1, k-1, k, k-stride)
                    out.faces.append(quad if top else quad[::-1])
    boundary = list(range(0, cols*stride, stride)) + list(range(cols*stride, (cols+1)*stride-1))
    boundary += [i*stride+rows for i in range(cols, 0, -1)] + list(range(rows, 0, -1))
    for a, b in zip(boundary, boundary[1:] + boundary[:1]):
        out.faces.append((b, a, a+start, b+start))

    def dot(x, v, radius, color, lift=.005, dome=0):
        p = surface(x, v)
        m = out.point((x, p[1]+lift+dome, p[2]), color)
        for i in range(10):
            a = tau*i/10
            dx = radius*cos(a)
            xx = x + dx
            front = surface(xx, 0)[2]
            u = (front - p[2] + radius*sin(a)) / (front - surface(xx, 1)[2])
            q = surface(xx, u)
            out.point((q[0], q[1]+lift, q[2]), color)
            out.faces.append((m, m+1+i, m+1+(i+1) % 10))

    for side in [-1, 1]:
        for row, (x, count) in enumerate([(0.063, 4), (.172, 4), (.29, 3), (.425, 3), (.545, 2), (.596, 1)]):
            if young and row in (1, 3):
                count -= 1
            for j in range(count):
                v = .23 + .55*(j+.25+rng.random()*.45)/count
                radius = rng.uniform(.015, .03) * (1.26 if young else 1) * (1-.45*x)
                dot(side*(x+rng.uniform(-.018,.018)), v, radius, spot)
        dot(side*.108, .142, .054, ivory, .006, .019)
        dot(side*.108, .142, .042, ink, .014, .029)
        dot(side*.103, .131, .013, spot, .041, .003)
        dot(side*.151, .219, .018, ink)
    # Whip tail and a small dorsal keel.
    t = [i/20 for i in range(21)]
    out.strip([(.054*sin(u*5)*u, .022+.018*sin(u*4), -.332-u*.93) for u in t],
              [.009+.034*(1-u)**4 for u in t], blue, 6)
    out.strip([(0, .04, -.295), (0, .105, -.35), (0, .119, -.397)],
              [.051, .025, .005], blue, 6)
    obj = out.build('Calf' if young else 'Adult')
    obj.shape_key_add(name="Basis")
    for name, phase in [('Lift', 0), ('Follow', tau/4)]:
        key = obj.shape_key_add(name=name)
        key.slider_min = -1
        for pt in key.data:
            x, y, h = pt.co
            s, tail = abs(x)/span, max(0, y-.32)
            pt.co.z += .173*s**1.8*sin(phase-1.52*s-3.15*y) + .041*tail*sin(phase-4*y)
            pt.co.x += .174*tail**1.32*sin(phase-4.6*y)
    return obj


def jetty():
    out = Piece()
    cedar, rope, brass, iron = map(paint, ('985737', 'ffdc99', 'e9ac5d', '735046'))
    boards = list(map(paint, ('dc925c', 'e4a168', 'efb677', 'cc8955')))
    def plank(x, y, z, w, h, d, col, slope=0):
        base = len(out.verts)
        for level, inset, tint in [(0, 0, cedar), (h-.012, 0, col), (h, .012, mix(col, rope, .12))]:
            a, b = w/2-inset, d/2-inset
            for xx, zz in [(-a, b), (a, b), (a, -b), (-a, -b)]:
                out.point((x+xx, y+level+xx*slope, z+zz), tint)
        for k in (base, base+4):
            for j in range(4):
                a, b = k+j, k+(j+1) % 4
                out.faces.append((a, b, b+4, a+4))
        out.faces.extend([(base+3, base+2, base+1, base), tuple(range(base+8,base+12))])

    # Local origin is the high water mark beneath the shore end.
    for side in [-1, 1]:
        plank(1.22, .456, side*.31, 2.52, .131, .086, cedar)
    for j in range(15):
        x = .085+j*.17
        plank(x, .577, 0, .164, .082, .91, rng.choice(boards))
        for side in [-1, 1]:
            out.strip([(x, .657, .314*side), (x, .663, .314*side)], [.013]*2, iron, 6)
    for j in range(3):
        plank(2.62+j*.16, .426-j*.136, 0, .175, .107, .71, boards[j])
    for side in [-1, 1]:
        # A pair of raked stringers ties the steps to the deck and piles.
        plank(2.71, .192, side*.26, .66, .129, .081, cedar, slope=-.85)
        out.strip([(2.92, -.71, side*.26), (2.92, .155, side*.26)], [.046]*2, cedar)
        z = side*.395
        for j in range(4):
            x = .11+.774*j
            out.strip([(x, -.71, z), (x, .93, z), (x, .946, z)], [.063, .062, .05], cedar)
            out.strip([(x, .936, z), (x, .951, z)], [.054, .046], boards[1])
            for height in [.704, .845, .882]:
                out.strip([(x, height, z), (x, height+.03, z)], [.068, .068],
                          rope if height > .8 else brass)
            if j:
                out.strip([(x-.774+.774*i/8, .862-.139*sin(math.pi*i/8), z) for i in range(9)],
                          [.016]*9, rope, 5)
    return out.build('Jetty', smooth=False)


adult, calf, pier = ray(False), ray(True), jetty()
adult.location = (0, .18, .15)
calf.location = (1.37, -.03, .12)
calf.scale = (.62,)*3
pier.location = (-1, 1.91, 0)
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        space = area.spaces.active
        space.shading.color_type = 'VERTEX'
        space.overlay.show_overlays = False
        space.region_3d.view_distance = 5.1
        space.region_3d.view_location = (.46, .81, .19)
        space.region_3d.view_rotation = Vector((0, .41, -1)).to_track_quat('-Z', 'Y')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / 'tools/ray-lagoon.blend'), compress=True)
for obj in [adult, calf, pier]:
    obj.location = (0, 0, 0)
    obj.scale = (1, 1, 1)
bpy.ops.export_scene.gltf(filepath=str(ROOT / 'src/assets/ray-lagoon.glb'),
                          export_format='GLB', export_vertex_color='ACTIVE',
                          export_texcoords=False, export_animations=False,
                          export_morph=True, export_morph_normal=False)
