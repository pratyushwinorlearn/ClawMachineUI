def aim(o,target):
    o.rotation_euler=(Vector(xyz(*target))-o.location).to_track_quat('-Z','Y').to_euler()
def studio():
    world=b.data.worlds.new("Studio")
    sc.world=world
    world.use_nodes=True
    world.node_tree.nodes['Background'].inputs[0].default_value=(.47,.47,.47,1)
    for x,y,z,w,h,power in [(-4,9,5,5,7,970),(5,6,2,1,7,470),(1,9,-4,5,3,1050),(-1,5,0,3,.85,68)]:
        b.ops.object.light_add(type='AREA',location=xyz(x,y,z))
        l=b.context.object
        l.data.shape='RECTANGLE'
        l.data.size=w
        l.data.size_y=h
        l.data.energy=power
        aim(l,(0,3,0))
    b.ops.object.camera_add(location=xyz(6.3,8.5,19))
    sc.camera=b.context.object
    aim(sc.camera,(0,3.64,0))
    sc.camera.data.lens=45
    sc.render.engine='CYCLES'
    sc.cycles.samples=12
    sc.cycles.use_denoising=True
    sc.render.resolution_percentage=100
    sc.view_settings.view_transform='AgX'
    sc.view_settings.look='AgX - Medium High Contrast'
def devices():
    pref=b.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.refresh_devices()
    for d in pref.devices:
        print(d.type,d.name)
        d.use=d.type=='OPTIX'
        if d.use: sc.cycles.device='GPU'
def render(name,w,h):
    sc.render.resolution_x=w
    sc.render.resolution_y=h
    sc.render.filepath=str(root/name)
    b.ops.render.render(write_still=True)
def thumbs():
    devices()
    sc.render.film_transparent=True
    for l in sc.objects:
        if l.type=='LIGHT' and l.data.energy<100: l.hide_render=True
    for d in prizes:
        for obj in sc.objects:
            if not obj.parent and obj.type=='EMPTY': obj.hide_render=True
        obj=sc.objects[d['id']]
        obj.location=xyz(0,3,0)
        obj.rotation_euler=(0,0,0)
        for other in sc.objects:
            if other.type in ('MESH','FONT','CURVE'): other.hide_render=other not in obj.children_recursive
        sc.camera.location=xyz(.65,3.67,2.6)
        aim(sc.camera,(0,3,0))
        sc.camera.data.lens=79*d['zoom']
        render('public/collectibles/'+d['id']+'.png',512,512)
def product():
    devices()
    ground=material("Seamless","f9f9f9",.74)
    box(None,(0,-.071,0),(200,.14,200),ground)
    sc.cycles.samples=16
    for name,pt,target,lens in [
        ('product',(6.3,8.5,19),(0,3.64,0),45),
        ('front',(0,5,20),(0,3.68,0),48),
        ('side',(19,6,0),(0,3.68,.22),46),
        ('claw',(1.65,5.38,4.56),(.49,5.02,-.14),42),
        ('controls',(2.25,4.38,7.58),(0,2.19,2.35),42),
        ('glass',(5.5,6.3,6.46),(2.14,5.97,1.94),58),
        ('chamber',(1.92,5.64,7.81),(0,3.43,0),53)]:
        sc.camera.location=xyz(*pt)
        aim(sc.camera,target)
        sc.camera.data.lens=lens
        render('blender/renders/'+name+'.png',3840,2160)
