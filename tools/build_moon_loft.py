"""Blender 5.2 --background --factory-startup --python tools/build_moon_loft.py
Then run: gltf-transform meshopt .quhan/loft/loft.glb src/assets/moon-loft.glb
Model coordinates follow the house (X across, Y up, Z toward the viewer).
"""
import bpy, math, random
from math import pi, sin, cos, atan2
from mathutils import Matrix, Vector
from pathlib import Path
from collections import defaultdict

root = Path(__file__).resolve().parents[1]
out = root / '.quhan' / 'loft'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = random.Random(39)
parts = defaultdict(lambda: ([], [], []))
group = 'Joinery'
oak, dark, gold, honey, ivory = 'a8613d','4f2929','e7a452','c9844a','ffe7b8'
teal, wine, pine, leaf = '2c666d','a53d3e','346060','7aa269'
slates = ['325066','42637b','406078','507487','375668']
def geo(v, f, c):
    verts, faces, colors = parts[group]
    i = len(verts)
    verts.extend((x,-z,y) for x,y,z in v)
    faces.extend([i+j for j in face] for face in f)
    colors.extend([c]*len(f))

def prism(path, depth, c, pos, angle=0, yaw=0):
    n = len(path)
    R = Matrix.Rotation(yaw,3,'Y') @ Matrix.Rotation(angle,3,'Z')
    v = [R@Vector((x,y,z))+Vector(pos) for z in (-depth/2,depth/2) for x,y in path]
    f = [list(reversed(range(n))),list(range(n,2*n))]
    f.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    geo(v,f,c)

def box(x,y,z,w,h,d,c,a=0,yaw=0):
    prism([(-w/2,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)],d,c,(x,y,z),a,yaw)

def rod(x,y,X,Y,z,w,d,c):
    box((x+X)/2,(y+Y)/2,z,math.hypot(X-x,Y-y),w,d,c,atan2(Y-y,X-x))

def lathe(x,y,z,profile,c,n=16,ratio=1,front=False,a=0):
    v,f=[],[]
    for j,(h,r) in enumerate(profile):
        for i in range(n):
            u=2*pi*i/n
            p,q,t=r*cos(u),h,-r*sin(u)*ratio
            if front: q,t=-t,q
            v.append((x+p*cos(a)-q*sin(a),y+p*sin(a)+q*cos(a),z+t))
            k=j*n+i
            l=j*n+(i+1)%n
            if j: f.append((k-n,l-n,l,k))
    if profile[0]!=profile[-1]:
        f.extend([list(reversed(range(n))),list(range(len(v)-n,len(v)))])
    geo(v,f,c)

def oval(x,y,z,w,h,d,c,a=0,n=10):
    lathe(x,y,z,[(h*sin(u),max(.001,w*cos(u))) for u in [i*pi/6 for i in range(-3,4)]],c,n,d/w,a=a)

def hoop(x,y,z,r,b,c,front=True,ratio=1,n=32):
    ring=[(b*sin(i*pi/4),r+b*cos(i*pi/4)) for i in range(8)]
    lathe(x,y,z,ring+ring[:1],c,n,ratio,front)

def star(x,y,z,r,c):
    prism([(r*cos(i*pi/4)*(.31 if i%2 else 1),r*sin(i*pi/4)*(.31 if i%2 else 1)*1.35) for i in range(8)],.045,c,(x,y,z))

# Deep fascia, staggered ash planks and tongue-and-groove gable.
box(0,-.19,0,9.25,.32,6.65,dark)
box(0,-.22,0,9.32,.07,6.72,gold)
for i in range(20):
    z=-3.1+i*.33
    split=(i%4-1.5)*1.83
    for l,r in [(-4.53,split),(split,4.53)]:
        box((l+r)/2,-.05,z,r-l-.012,.105,.323,rng.choice([oak,'bd7650','bf7950','b46c49']))
for i in range(-18,19):
    x=i*.246
    h=5.48-.7*abs(x)
    tint=rng.choice([oak,'925038','a15c40','99563b'])
    if abs(x)<1:
        gap=math.sqrt(1.01**2-x*x)
        box(x,(4-gap)/2,-3.12,.244,4-gap,.21,tint)
        box(x,(h+4+gap)/2,-3.12,.244,h-4-gap,.21,tint)
    else:
        box(x,h/2,-3.12,.244,h,.21,tint)
for s in [-1,1]:
    for j in range(7):
        box(s*4.46,.16+j*.321,0,.14,.316,6.3,oak if j%2 else honey)
    box(s*4.37,2.24,0,.28,.25,6.68,dark)
    box(s*4.34,.16,0,.17,.28,6.48,dark)
    for z in [-2.84,-.72,1.24,3.1]:
        x=s*4.28
        box(x,1.18,z,.25,2.38,.26,dark)
        for y in [.23,1.94,2.18]: box(x,y,z,.3,.105,.32,gold if y==1.94 else oak)
        rod(x,1.39,s*3.37,3.03,z,.13,.18,dark)
        rod(0,5.48,s*4.79,2.12,z,.23,.26,dark)
        if z>3:
            rod(0,5.51,s*4.85,2.12,3.26,.12,.09,honey)
            rod(0,5.46,s*4.85,2.07,3.32,.035,.05,gold)
            for j in range(8):
                oval(s*(.44+j*.56),5.17-.392*j,3.34,.05,.05,.036,gold)
    for x in [1.42,2.62,4.15]:
        box(x*s,(5.48-.7*x)/2,-2.93,.14,5.48-.7*x,.14,dark)
    rod(s*1.45,2.69,s*2.59,3.57,-2.93,.115,.1,dark)
    box(s*2.91,2.32,-2.92,2.94,.13,.15,dark)
box(0,5.49,0,.28,.26,6.97,dark)
# Brass instrument window with an outer ring of graduated marks.
for r,b,c in [(1.15,.116,dark),(1.07,.045,honey),(1.014,.036,gold)]:
    hoop(0,4,-2.83,r,b,c,n=56)
for i in range(32):
    a=i*pi/16
    box(1.165*cos(a),4+1.165*sin(a),-2.714,.125 if i%4==0 else .054,.028,.034,gold,a)
for i in range(2): box(0,4,-2.8,2.01,.049,.059,dark,i*pi/2)
star(0,4,-2.743,.143,gold)
for w,h,z,c in [(5.28,2.63,-2.87,dark),(5.12,2.48,-2.755,gold),(5.02,2.39,-2.71,'915238')]:
    box(0,1.44,z,w,h,.12,c)
for s in [-1,1]:
    for y in [.27,2.6]: star(s*2.52,y,-2.597,.102,gold)

# The right pitch is pierced for the skylight. Fish-scale slate courses
# overlap away from the ridge; the near pitch rolls back for the cutaway.
group='Roof'
for s in [-1,1]:
    for j in range(10):
        x=.26+j*.493
        glass=s>0 and 2<=j<=6
        for k in range(12):
            z=-3.18+k*.57+(j%2)*.16
            if s<0 and z>-.95: continue
            if glass and -.89<z<2.6: continue
            box(s*x,5.63-.7*x,z,.67,.122,.568,rng.choice(slates),-s*.61)
            box(s*(x+.229),5.504-.7*x,z,.12,.13,.553,'293f54',-s*.61)
    for z in [-3.44,3.43]:
        rod(0,5.68,s*4.99,2.18,z,.21,.159,dark)
        rod(0,5.71,s*5.01,2.20,z+.079,.083,.06,gold)
    box(s*4.92,2.19,0,.18,.21,7.1,dark)
    box(s*4.92,2.28,0,.21,.07,7.1,honey)
for x in [.965,2.22,3.48]:
    box(x,5.67-.7*x,.87,.105,.145,3.67,gold,-.61)
for z in [-.92,.26,1.45,2.59]:
    rod(.94,5.01,3.52,3.206,z,.094,.115,gold)
box(0,5.71,0,.32,.24,7.12,honey)
for z in [-3.45,3.45]:
    lathe(0,5.8,z,[(0,.21),(.11,.18),(.21,.084),(.29,.14),(.54,.012)],gold)
    star(0,5.43,z+.11,.26,gold)
# Lined ceiling leaves the glass clear from the stargazing seat.
group='Ceiling'
for s in [-1,1]:
    for i in range(10):
        x=.225+i*.45
        if s>0 and 2<=i<=7: continue
        box(s*x,5.54-.70*x,0,.542,.095,6.36,oak if i%2 else honey,-s*.61)
box(2.25,3.89,0,.074,.078,6.26,dark)
# Reading corner, bindings, plants, lanterns and award.
group='Library'
for s in [-1,1]:
    x=3.44*s
    box(x,.8,-2.7,1.55,1.56,.12,dark)
    for y in [.1,.79,1.5]:
        box(x,y,-2.34,1.58,.11,.81,dark)
        box(x,y,-1.93,1.57,.04,.03,gold)
    for j in [-1,1]: box(x+.726*j,.8,-2.34,.105,1.48,.78,oak)
    for j in range(2):
        for i in range(8):
            h=rng.uniform(.386,.553)
            X=x-.547+i*.156
            y=.159+j*.69
            box(X,y+h/2,-2.243,.15,h,.48,rng.choice([teal,wine,ivory,'414569',honey]))
            for dh in [.062,h-.075]: box(X,y+dh,-1.996,.14,.023,.022,gold)
    X=x+s*.255
    lathe(X,1.56,-2.36,[(0,.145),(.29,.222),(.32,.243),(.36,.243),(.37,.17)],teal)
    for i in range(9):
        a=i*2*pi/9
        oval(X+.245*cos(a),1.99+.065*sin(4*a),-2.36+.22*sin(a),.106,.283,.074,leaf if i%2 else pine,-1.09*cos(a))
    for i in range(8):
        x1=s*(4.16-.076*(i%2))
        oval(x1,2.42-i*.165,2.91,.092,.16,.055,leaf if i%3 else pine,(-1)**i*.76)
    # Traditional lantern cages suspended from the forward braces.
    X=3.54*s
    box(X,2.62,2.86,.026,.76,.026,gold)
    lathe(X,1.71,2.86,[(0,.07),(.12,.25),(.16,.21)],dark,8)
    lathe(X,1.71,2.86,[(.59,.21),(.61,.27),(.8,.061)],dark,8)
    for i in range(4):
        a=i*pi/2+pi/4
        box(X+.211*cos(a),2.08,2.86+.211*sin(a),.035,.46,.035,gold)
    for y in [1.86,2.31]: lathe(X,y,2.86,[(0,.246),(.04,.246)],gold,8)
    group='Lamplight'
    lathe(X,1.87,2.86,[(0,.186),(.215,.207),(.43,.186)],ivory,8)
    group='Library'
group='Prize'
box(2.95,1.629,-1.93,.48,.145,.425,dark)
box(2.95,1.63,-1.71,.276,.086,.023,gold)
lathe(2.95,1.69,-1.93,[(0,.18),(.08,.08),(.16,.046),(.195,.147),(.285,.215),(.428,.241),(.46,.26),(.466,.206),(.31,.124)],gold,24)
for s in [-1,1]: hoop(2.95+s*.239,2,-1.93,.104,.022,gold,n=16)
star(2.95,2.022,-1.688,.076,ivory)
group='Textiles'
for i,(r,c) in enumerate([(2.81,wine),(2.69,ivory),(2.63,'873c3d'),(2.29,gold),(2.24,'b95246')]):
    lathe(0,.015+i*.012,.64,[(0,r),(.016,r)],c,56,.535)
for i in range(36):
    a=i*pi/18
    box(2.457*cos(a),.075,.64+1.31*sin(a),.114,.017,.114,ivory,yaw=pi/4-a)
for i in range(12):
    a=i*pi/6
    box(.72*cos(a),.087,.64+.42*sin(a),.25,.024,.085,honey,yaw=-a)
lathe(2.58,.045,.54,[(0,.68),(.23,.89),(.26,.82)],oak,32,.91)
for i in range(3): hoop(2.58,.114+i*.07,.54,.756+i*.058,.031,honey,False,.91)
hoop(2.58,.337,.54,.764,.117,ivory,False,.91)
oval(2.58,.268,.54,.73,.105,.66,'c56f58',n=26)
group='Settee'
# Each cushion has a separate bevel and piping.
def cushion(x,y,z,w,h,d,c,a=0):
    u=1.12
    box(-3.09+x*cos(u)+z*sin(u),y,.28-x*sin(u)+z*cos(u),w,h,d,c,a,u)
group='SetteeTrim'
for s in [-1,1]:
    group='SetteeTrim'
    cushion(.55*s,1.035,-.017,.085,.085,.046,teal if s>0 else ivory,pi/4)
    cushion(1.21*s,.67,.718,.196,.033,.016,gold)
    for t in [-1,1]: cushion(1.09*s,.16,.42*t,.153,.3,.153,dark)
    group='Settee'
    cushion(1.21*s,.657,0,.342,.776,1.43,teal)
    cushion(.55*s,.655,.099,1.085,.245,1.032,'579e94')
    cushion(.55*s,1.035,-.169,.63,.644,.29,ivory if s>0 else gold,-s*.25)
cushion(0,.4,0,2.76,.38,1.34,teal)
cushion(0,.93,-.49,2.68,1.27,.38,teal)
group='SetteeTrim'
cushion(.68,.815,.35,.684,.088,.817,'dc7746')
cushion(.68,.56,.724,.684,.55,.088,'dc7746')
for y in [.37,.428,.756]:
    cushion(.68,y,.774,.683,.023,.018,ivory)
for i in range(8): cushion(.4+i*.081,.298,.777,.035,.162,.036,ivory)
group='Gallery'
# Only visible in the distant view. Interactive cards and sky take over indoors.
for i in range(8):
    x=(i%4-1.5)*1.19
    y=1.99 if i<4 else .9
    box(x,y,-2.602,1,.9,.064,ivory if i%3 else gold,.08*sin(i*4))
    star(x,y,-2.547,.171,wine)
    oval(x,y+.35,-2.52,.065,.065,.065,wine)
for s in [-1,1]:
    for i in range(6):
        x=s*(2.35+i*.39)
        box(x,.412,3.14,.065,.89,.086,dark)
        box(x,.46,3.14,.153,.15,.106,gold,pi/4)
    box(s*3.324,.891,3.14,2.12,.101,.142,honey)
    for x in [2.28,4.29]:
        box(s*x,.51,3.14,.15,1.08,.158,dark)
        oval(s*x,1.11,3.14,.12,.13,.12,gold)
group='WindowGlow'
lathe(0,4,-2.92,[(0,1.01),(.031,1.01)],ivory,40,front=True)
for i in range(17):
    x=-3.28+i*.41
    oval(x,2.45+.052*x*x,3.11,.067,.067,.067,ivory)
group='Supports'
# These coordinates are in the overview's unscaled house frame.
for s in [-1,1]:
    x=2.13*s
    for z in [-2.9,2.88]:
        box(x,-1.78,z,.153,3.5,.153,dark)
        for y in [-.34,-3.33]: box(x,y,z,.21,.13,.21,gold)
        rod(x,-1.06,s*1.32,-.137,z,.094,.119,oak)
group='Stair'
# L-shaped external gallery, anchored to the right edge of the conservatory.
# Local origin is the loft centre. Both landings meet finished floor levels.
rise=3.65/17
bottom=-3.5
corner=bottom+10*rise
edge=2.79
front=3.72
def rail(a,b,r,c):
    start,end=Vector(a),Vector(b)
    axis=(end-start).normalized()
    side=axis.cross(Vector((0,1,0))).normalized()*r
    up=side.cross(axis)*r
    v=[p+side*u+up*w for p in [start,end] for u,w in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    geo(v,[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],c)
def post(x,y,z,finial=False):
    w=.082 if finial else .046
    box(x,y+.337,z,w,.752,w,pine)
    if finial:
        box(x,y+.687,z,.116,.058,.116,gold)
        oval(x,y+.783,z,.077,.09,.077,honey)
def deck(x,y,z,w,d):
    box(x,y-.113,z,w,.17,d,dark)
    for i in range(5): box(x,y-.03,z+d*((i+.5)/5-.5),w,.066,d/5-.009,honey)
    box(x,y-.132,z+d/2,w,.043,.046,gold)
group='StairEntry'
deck(2.62,bottom,-.26,1.38,1.04)
for x in [2.35,3.23]:
    post(x,bottom,-.72,True)
    if x>3: rail((x,bottom+.71,-.72),(x,bottom+.71,.23),.042,honey)
rail((2.35,bottom+.71,-.72),(3.23,bottom+.71,-.72),.044,honey)
group='Stair'
deck(edge,corner,front,1.04,1.04)
deck(.1,.15,front,1.16,1.04)
for x in [2.35,3.23]:
    box(x,corner-.07,front,.142,.134,1.15,oak)
    rail((x,corner-.087,front),(2.1,-2.21,2.88),.057,pine)
    rail((x,corner-.127,front+.27),(2.12,-3.47,3.04),.064,pine)
for x in [3.24,2.34]:
    post(x,corner,4.17,True)
rail((3.24,corner+.71,3.22),(3.24,corner+.71,4.17),.049,honey)
rail((3.24,corner+.71,4.17),(2.34,corner+.71,4.17),.049,honey)
for x in [-.4,.61]:
    post(x,.15,4.17,True)
    if x<0: rail((x,.86,4.17),(x,.86,3.24),.041,honey)
    rail((x,.015,4.16),(x,-.39,3.03),.056,pine)
rail((-.4,.86,4.17),(.61,.86,4.17),.045,honey)
for flight in [0,1]:
    n=10 if flight==0 else 7
    run=2.94/n if flight==0 else 1.59/n
    def point(i,offset=0,dy=0):
        h=(bottom if flight==0 else corner)+(i+1)*rise+dy
        return (edge+offset,h,.26+run*(i+.5)) if flight==0 else (2.27-run*(i+.5),h,front+offset)
    for i in range(n):
        group='StairEntry' if not flight and i<4 else 'Stair'
        x,y,z=point(i)
        w,d=(1,run+.015) if flight==0 else (run+.015,1)
        box(x,y-.127,z,w,.237,d,oak)
        box(x,y-.034,z,w+.04,.069,d+.04,honey)
        box(x,y-.105,z,w+.008,.029,d+.008,gold)
        if i%2==0 or i==n-1:
            for s in [-.46,.46]: post(*point(i,s),i in [0,n-1])
    for start,stop in ([(0,4),(4,n)] if not flight else [(0,n)]):
        group='StairEntry' if not flight and not start else 'Stair'
        for s in [-.46,.46]:
            if group=='StairEntry': post(*point(3,s),True)
            for dy,r,c in [(-.211,.074,pine),(.71,.046,honey),(.295,.024,pine)]:
                rail(point(start-.5,s,dy),point(stop-.5,s,dy),r,c)

# Bake Blender's edge bevel into each assembly and use one colour attribute
# rather than one draw call per book, roof tile or piece of trim.
def make_material(name,glow):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    shader=nodes.get('Principled BSDF')
    attr=nodes.new('ShaderNodeVertexColor')
    attr.layer_name='Color'
    mat.node_tree.links.new(attr.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.71
    if glow:
        shader.inputs['Emission Color'].default_value=(1,.49,.126,1)
        shader.inputs['Emission Strength'].default_value=1
    return mat
mats=[make_material('PaintedAsh',False),make_material('LanternGlass',True)]
for name,(verts,faces,colors) in parts.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(mats[int(name in ['WindowGlow','Lamplight'])])
    attr=mesh.color_attributes.new(name='Color',type='BYTE_COLOR',domain='POINT')
    for face,c in zip(mesh.polygons,colors):
        tint=tuple(i/255 for i in bytes.fromhex(c))+(1,)
        for i in face.vertices: attr.data[i].color_srgb=tint
    bpy.context.view_layer.objects.active=obj
    bevel=obj.modifiers.new('Hand eased edges','BEVEL')
    bevel.width={'Settee':.109,'Joinery':.016,'Roof':.013}.get(name,.009)
    bevel.segments=4 if name=='Settee' else 1
    bevel.limit_method='ANGLE'
    bevel.angle_limit=.94
    bevel.use_clamp_overlap=False
    if name in ['Settee','SetteeTrim','Textiles','Library','Prize','Gallery','Stair','Roof','Joinery']:
        if name=='Settee': bevel.use_clamp_overlap=True
        bpy.ops.object.modifier_apply(modifier=bevel.name)
    else: obj.modifiers.clear()
    print('ASSEMBLY',name,len(obj.data.vertices))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools'/'MoonLoft.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(out/'loft.glb'),export_format='GLB',export_vertex_color='ACTIVE',export_yup=True)
