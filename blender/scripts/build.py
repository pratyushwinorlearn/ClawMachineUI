"""Build in Blender 5.1, coordinates in the game convention (+Y up, +Z front)."""
import bpy as b, math, sys, os, json
import numpy as np
from pathlib import Path
from math import pi, cos, sin, radians as rad
from mathutils import Vector, Euler
root=Path(__file__).resolve().parents[2]
os.chdir(root)
sys.path.insert(0,str(root/'blender/scripts'))
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
sc=b.context.scene
def xyz(x,y,z): return x,-z,y
def material(name,c,rough=.34,metal=0,alpha=1):
    m=b.data.materials.new(name)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    rgb=tuple((int(c[i:i+2],16)/255)**2.2 for i in [0,2,4])
    p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Metallic'].default_value=metal
    p.inputs['Roughness'].default_value=rough
    p.inputs['Alpha'].default_value=alpha
    if alpha!=1: m.surface_render_method='BLENDED'
    m.diffuse_color=(*rgb,alpha)
    return m
white=material('Porcelain powder coat','f4f4f4',.31,.11)
black=material('Graphite','181818',.315,.28)
ink=material('Ink','080808',.38)
rubber=material('Elastomer','252525',.56)
steel=material('Brushed aluminium','bcbcbc',.27,.84)
chrome=material('Mirror','ededed',.145,.975)
pearl=material('Pearl','ffffff',.19,.09)
glass=material('Glass','efefef',.06,.22,.058)
liner=material('Liner','d6d6d6',.39,.15)
grip=material('Bakelite','101010',.175,.12)
def texture(name,field,scale,mats):
    dy,dx=np.gradient(field)
    normal=np.stack((-dx,-dy,np.ones_like(dx)),axis=2)
    normal/=np.linalg.norm(normal,axis=2,keepdims=True)
    im=b.data.images.new(name,2048,2048,alpha=False)
    im.colorspace_settings.name='Non-Color'
    im.pixels.foreach_set(np.dstack((normal*.5+.5,np.ones_like(dx))).astype('f').ravel())
    im.filepath_raw=str(root/f'public/textures/{name}.png')
    im.file_format='PNG'
    im.save()
    im.pack()
    for m in mats:
        nt=m.node_tree
        tex=nt.nodes.new('ShaderNodeTexImage')
        tex.image=im
        uv=nt.nodes.new('ShaderNodeTexCoord')
        mapping=nt.nodes.new('ShaderNodeMapping')
        mapping.inputs['Scale'].default_value=(scale,scale,scale)
        nm=nt.nodes.new('ShaderNodeNormalMap')
        nt.links.new(uv.outputs['UV'],mapping.inputs[0])
        nt.links.new(mapping.outputs[0],tex.inputs[0])
        nt.links.new(tex.outputs[0],nm.inputs['Color'])
        nt.links.new(nm.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
rng=np.random.default_rng(1)
# Tile fine grain across UV islands. Quantized slopes keep the PNG compact.
grain=rng.integers(0,3,(2048,2048))*.027
texture('powder',grain,3,[white,black,rubber])
texture('lathe',np.tile(rng.random((2048,1))*.12,(1,2048)),2,[steel])
def put(o,n,pos,m=None,parent=None,r=(0,0,0)):
    o.name=n
    o.parent=parent
    o.location=xyz(*pos)
    o.rotation_euler=Euler(xyz(*map(rad,r)),'XYZ')
    if m: o.data.materials.append(m)
    return o
def group(n,p=None,pos=(0,0,0),r=(0,0,0)):
    o=b.data.objects.new(n,None)
    sc.collection.objects.link(o)
    o.empty_display_size=.06
    return put(o,n,pos,None,p,r)
def finish(o,n,p,pos,m,r,edge=0):
    if edge:
        a=o.modifiers.new('Radius','BEVEL')
        a.width=edge
        a.segments=5 if edge>.04 else 3
        a.harden_normals=True
        o.modifiers.new('Weighted','WEIGHTED_NORMAL')
    for f in o.data.polygons: f.use_smooth=True
    return put(o,n,pos,m,p,r)
def box(p,pos,size,m,e=.015,r=(0,0,0),n='Panel'):
    b.ops.mesh.primitive_cube_add(size=1)
    o=b.context.object
    o.data.transform(__import__('mathutils').Matrix.Diagonal((*map(abs,xyz(*size)),1)))
    return finish(o,n,p,pos,m,r,min(e,min(size)*.49))
def ball(p,pos,size,m,r=(0,0,0),n='Round',seg=36):
    b.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=seg//2,radius=1)
    o=b.context.object
    o.scale=tuple(map(abs,xyz(*size)))
    return finish(o,n,p,pos,m,r)
def cyl(p,pos,a,h,m,r=(0,0,0),e=.007,n='Pin',seg=40):
    b.ops.mesh.primitive_cylinder_add(vertices=seg,radius=a,depth=h)
    return finish(b.context.object,n,p,pos,m,r,min(e,h*.42,a*.45))
def rod(p,a,d,w,m,n='Rod'):
    v=Vector(xyz(*d))-Vector(xyz(*a))
    o=cyl(p,tuple((x+y)/2 for x,y in zip(a,d)),w,v.length,m,n=n,seg=20)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return o
def ring(p,pos,a,h,m,r=(0,0,0)):
    b.ops.mesh.primitive_torus_add(major_segments=56,minor_segments=10,major_radius=a,minor_radius=h)
    return finish(b.context.object,'Ring',p,pos,m,r)
def line(p,points,w,m,loop=False):
    cu=b.data.curves.new('Path','CURVE')
    cu.dimensions='3D'
    cu.bevel_depth=w
    cu.bevel_resolution=3
    cu.resolution_u=12
    cu.use_fill_caps=True
    sp=cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points)-1)
    for pt,co in zip(sp.bezier_points,points):
        pt.co=xyz(*co)
        pt.handle_left_type=pt.handle_right_type='AUTO'
    sp.use_cyclic_u=loop
    o=b.data.objects.new('Path',cu)
    sc.collection.objects.link(o)
    return put(o,'Path',(0,0,0),m,p)
front=(90,0,0)
side=(0,0,-90)
font=b.data.fonts.load('C:/Windows/Fonts/ariblk.ttf')
mono=b.data.fonts.load('C:/Windows/Fonts/consolab.ttf')
def label(p,pos,msg,h,m,r=front,face=font):
    b.ops.object.text_add()
    o=b.context.object
    t=o.data
    t.body=msg
    t.font=face
    t.size=h
    t.space_character=.92 if face==font else 1.06
    t.align_x='CENTER'
    t.align_y='CENTER'
    t.extrude=.003
    t.bevel_depth=.001
    t.bevel_resolution=1
    return put(o,msg,pos,m,p,r)
def screw(p,x,y,z):
    cyl(p,(x,y,z),.034,.013,steel,front)
    cyl(p,(x,y,z+.008),.017,.004,ink,front,seg=6)
def cabinet():
    p=group('MACHINE_BODY')
    for i in [-1,1]:
        for j in [-1,1]:
            cyl(p,(2*i,.103,1.58*j),.201,.206,rubber,e=.032)
            cyl(p,(2*i,.18,1.58*j),.21,.048,steel)
            x,z=i*2.262,j*1.931
            box(p,(x,4.29,z),(.24,4.45,.237),black,.055)
            box(p,(x+i*.068,4.29,z+j*.064),(.157,4.35,.16),white,.05)
            box(p,(i*2.135,4.29,z),(.042,4.22,.083),rubber)
            for y in [2.43,6.22]:
                box(p,(x,y,z),(.291,.24,.28),steel,.026)
                if j==1: screw(p,x,y,z+.14)
    box(p,(0,.292,0),(4.59,.24,3.929),black,.091)
    box(p,(0,1.254,0),(4.781,1.807,4.09),white,.148)
    box(p,(0,2.134,0),(4.767,.116,4.068),ink,.049)
    box(p,(0,2.234,0),(4.79,.152,4.096),white,.054)
    for i in [-1,1]:
        box(p,(i*2.39,1.253,0),(.016,1.43,3.45),rubber)
        box(p,(i*2.402,1.25,0),(.021,1.406,3.416),white)
        for k in range(19):
            box(p,(i*2.419,.99,1.23-k*.128),(.019,.521,.047),black)
        for y in [2.328,6.278]:
            box(p,(2.287*i,y,0),(.124,.115,3.89),black)
        box(p,(i*2.287,4.293,0),(.042,3.94,3.787),glass,n='GLASS_RIGHT' if i>0 else 'GLASS_LEFT')
    box(p,(0,1.19,-2.055),(4.19,1.42,.04),black)
    box(p,(0,1.19,-2.083),(4.15,1.38,.025),liner)
    box(p,(0,4.29,-1.99),(4.47,4.11,.118),liner)
    for x in (-2.03,2.03):
        box(p,(x,4.307,-1.908),(.11,4,.058),steel)
        box(p,(x,4.307,-1.866),(.042,3.94,.034),pearl)
    g=group('GLASS_FRONT',None,(0,4.31,1.984))
    box(g,(0,0,0),(4.371,4,.047),glass)
    for y in [-1.977,1.977]: box(g,(0,y,0),(4.38,.047,.062),rubber)
    # Recessed stepped risers and a lined, open well at front left.
    for z,y in [(-1.325,2.763),(-.156,2.538)]:
        box(p,(0,(y+2.306)/2,z),(4.444,y-2.306,1.168),white,.021)
    box(p,(.732,2.329,1.177),(2.982,.089,1.498),white)
    chute=group('PRIZE_CHUTE')
    for x in [-2.17,-.765]:
        box(chute,(x,2.417,1.186),(.052,.48,1.47),glass)
        box(chute,(x,2.653,1.186),(.057,.026,1.477),steel)
    box(chute,(-1.47,2.579,.447),(1.44,.164,.049),steel)
    box(chute,(-1.47,2.316,1.174),(1.378,.062,1.377),ink)
    box(chute,(-.949,1.035,2.051),(2.145,1.038,.141),black,.069)
    box(chute,(-.949,1.036,2.128),(1.96,.876,.03),ink)
    flap=group('COLLECTION_FLAP',None,(-.949,1.45,2.154))
    box(flap,(0,-.356,0),(1.881,.723,.052),rubber,.023)
    label(flap,(0,-.29,.032),'P R I Z E',.191,pearl,front,mono)
    for i in [-1,1]: rod(flap,(.091*i,-.446,.033),(0,-.509,.033),.014,white)
    box(chute,(-.949,.604,2.174),(1.991,.064,.198),black)
    for x in [-2.113,2.113]:
        for y in [.569,1.555]: screw(p,x,y,2.047)
    for j in range(9): box(p,(.586+j*.126,1.055,2.049),(.059,.513,.024),black,.013)
    label(p,(1.091,.677,2.05),'CL-01   /   012',.097,black,front,mono)
    # Two-piece cap, black perimeter reveal and raised lettering.
    box(p,(0,6.369,0),(4.786,.186,4.089),black,.061)
    box(p,(0,6.859,0),(4.88,.937,4.18),white,.166)
    box(p,(0,7.326,0),(4.637,.069,3.937),black,.031)
    box(p,(0,7.374,0),(4.577,.066,3.878),white,.031)
    label(p,(0,6.869,2.104),'CLAW.',.815,ink)
    for i in [-1,1]:
        for x in [1.58,1.747,1.914]:
            box(p,(x*i,6.859,2.097),(.094,.264,.019),black,.008,(0,0,-24))
        for z in range(11):
            box(p,(2.44*i,6.854,-1.46+z*.095),(.012,.306,.041),black)
        for y in [6.591,7.121]: screw(p,i*2.185,y,2.091)
        for y in [6.276,2.33]: box(p,(i*2.22,y,1.97),(.159,.065,.105),steel)
    box(p,(0,6.263,1.727),(4.254,.041,.185),pearl)
    deck=group('DECK',p,(0,2.011,2.391),(22,0,0))
    box(deck,(0,-.136,0),(4.586,.492,1.002),white,.128)
    box(deck,(0,.102,0),(4.377,.096,.915),black,.046)
    base=group('JOYSTICK_BASE',deck,(-1.23,.15,0))
    for a,h,m in [(.31,.036,steel),(.276,.056,ink),(.227,.081,rubber),(.165,.099,black)]:
        cyl(base,(0,h/2,0),a,h,m)
    stick=group('JOYSTICK_LEVER',None,(-1.23,2.214,2.45))
    cyl(stick,(0,.199,0),.06,.479,chrome)
    cyl(stick,(0,.38,0),.091,.082,ink)
    ball(stick,(0,.583,0),(.223,.225,.223),grip)
    for j in range(4):
        a=group('Direction',base,r=(0,90*j,0))
        for i in [-1,1]: rod(a,(i*.047,.013,.341),(0,.013,.392),.011,pearl)
    for j in range(5): box(deck,(-.207+j*.095,.154,0),(.043,.013,.338),rubber)
    for a,h,m in [(.425,.063,steel),(.393,.08,ink),(.365,.092,chrome),(.335,.103,ink)]:
        cyl(deck,(1.167,.151+h/2,0),a,h,m)
    button=group('GRAB_BUTTON',None,(1.167,2.243,2.485),(22,0,0))
    cyl(button,(0,.038,0),.307,.129,pearl,e=.033)
    label(button,(0,.106,0),'GRAB',.167,ink,(0,0,0))
    for x in [-2.023,2.023]:
        for z in [-.334,.334]: cyl(deck,(x,.152,z),.026,.012,steel)

exec((root/'blender/scripts/export.py').read_text())
