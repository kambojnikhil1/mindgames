import bpy,math,mathutils,sys,os
import numpy as np
import os; S=os.path.join(os.environ['FARM_WORK'],'')
V=mathutils.Vector
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def gltf(p):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=p); return [o for o in bpy.data.objects if o not in b]
def white_world(k=1.0):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True
    n=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    n.inputs[0].default_value=(1,1,1,1); n.inputs[1].default_value=k
def ortho(center,direction,up,scale,rx,ry,out,samples=48):
    sc=bpy.context.scene; c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=scale; c.clip_end=1000
    o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o
    d=V(direction).normalized(); o.location=V(center)-d*60; o.rotation_euler=d.to_track_quat('-Z',up).to_euler()
    sc.render.engine='CYCLES'; sc.cycles.samples=samples; sc.cycles.use_denoising=False; sc.render.film_transparent=True
    sc.cycles.max_bounces=3; sc.cycles.transparent_max_bounces=16
    sc.view_settings.view_transform='Standard'; sc.render.resolution_x=rx; sc.render.resolution_y=ry; sc.render.resolution_percentage=100
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
