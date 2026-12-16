def save(name):
    b.ops.wm.save_as_mainfile(filepath=str(root/('blender/source/'+name+'.blend')),compress=True,relative_remap=False)
def export(name):
    b.ops.object.select_all(action='DESELECT')
    for o in sc.objects:
        o.select_set(o.type in ('MESH','FONT','CURVE'))
    b.context.view_layer.objects.active=b.context.selected_objects[0]
    b.ops.object.convert(target='MESH')
    # Batch static surfaces locally, leaving hinge and control origins untouched.
    batches={}
    for o in b.context.selected_objects:
        p=o.parent
        if p and len(o.data.materials)==1:
            batches.setdefault((p,o.active_material),[]).append(o)
    b.ops.object.select_all(action='DESELECT')
    for (p,m),objs in batches.items():
        if len(objs)<2: continue
        for o in objs: o.select_set(True)
        b.context.view_layer.objects.active=objs[0]
        b.ops.object.join()
        objs[0].select_set(False)
    for m in b.data.materials:
        if m.node_tree:
            for node in list(m.node_tree.nodes):
                if node.type=='TEX_IMAGE': m.node_tree.nodes.remove(node)
    b.ops.export_scene.gltf(filepath=str(root/f'public/models/{name}.glb'),export_format='GLB',export_cameras=False,export_lights=False,export_image_format='NONE',export_materials='EXPORT')
for file in ['mechanics','studio','toys']:
    if file!='toys' or 'machine' not in sys.argv:
        exec((root/f'blender/scripts/{file}.py').read_text())
studio()
if 'machine' in sys.argv:
    cabinet()
    mechanics()
    save('claw-machine')
    export('machine')
elif 'toys' in sys.argv:
    toys()
    save('collectibles')
    export('toys')
elif 'thumbs' in sys.argv:
    toys()
    thumbs()
else:
    cabinet()
    mechanics()
    toys()
    save('complete-scene')
    product()
