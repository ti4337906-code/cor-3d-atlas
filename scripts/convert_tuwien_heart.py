"""
Converts ALL individual BodyParts3D heart .obj meshes from
simonreisinger/Interactive-3D-Human-Heart-Visualization (TU Wien)
into a single rich, individually-named, color-coded GLB (tuwien_heart.glb)
with coronary arteries, cardiac veins, myocardium, trabeculae, valves & great vessels.
"""
import glob
import os
import re
import sys
import bpy

argv = sys.argv
argv = argv[argv.index("--") + 1:] if "--" in argv else []
src_dir = "assets_source/tuwien_heart/data"
out_glb = "public/models/tuwien_heart.glb"
for i, arg in enumerate(argv):
    if arg == "--src" and i + 1 < len(argv):
        src_dir = argv[i + 1]
    elif arg == "--out" and i + 1 < len(argv):
        out_glb = argv[i + 1]

os.makedirs(os.path.dirname(out_glb), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

obj_files = sorted(glob.glob(os.path.join(src_dir, "**", "*.obj"), recursive=True))
print(f"[TU Wien Heart] Found {len(obj_files)} .obj anatomical heart parts")

def classify_tuwien(path_str):
    low = path_str.lower()
    if any(k in low for k in ("coronary_vein", "cardiac_vein", "coronary_sinus", "great_cardiac", "middle_cardiac", "small_cardiac")):
        return "vein", (0.14, 0.35, 0.85, 1.0)
    if any(k in low for k in ("coronary", "interventricular", "circumflex", "marginal", "diagonal", "sinoatrial", "atrioventricular_nodal")):
        return "artery", (0.86, 0.14, 0.14, 1.0)
    if any(k in low for k in ("pulmonary_vein",)):
        return "artery", (0.82, 0.20, 0.22, 1.0)
    if any(k in low for k in ("pulmonary_artery", "pulmonary_trunk", "vena_cava")):
        return "vein", (0.18, 0.38, 0.78, 1.0)
    if any(k in low for k in ("aorta", "aortic")):
        return "vessel", (0.78, 0.18, 0.18, 1.0)
    if any(k in low for k in ("valve", "cusp", "leaflet", "chordae", "ring", "trigone")):
        return "valve", (0.85, 0.82, 0.76, 1.0)
    if any(k in low for k in ("auricle", "auricula")):
        return "heart", (0.78, 0.42, 0.40, 1.0)
    if any(k in low for k in ("trabecul", "papillar", "pectinat")):
        return "heart", (0.50, 0.20, 0.18, 1.0)
    return "heart", (0.64, 0.19, 0.20, 1.0)

imported_count = 0
for obj_path in obj_files:
    rel = os.path.relpath(obj_path, src_dir)
    base = os.path.splitext(os.path.basename(obj_path))[0]
    clean_disp = re.sub(r"^(FMA\d+[-_\s]*)", "", base).replace("_", " ").strip()
    subtype, rgba = classify_tuwien(rel)

    before = set(bpy.data.objects)
    try:
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=obj_path)
        else:
            bpy.ops.import_scene.obj(filepath=obj_path)
    except Exception as e:
        print(f"[TU Wien Warn] Failed {obj_path}: {e}")
        continue

    new_objs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    mat = bpy.data.materials.new(name=f"mat_{base[:32]}")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Roughness"].default_value = 0.55

    for idx, o in enumerate(new_objs):
        o.name = f"{clean_disp}_{idx}" if len(new_objs) > 1 else clean_disp
        o["anat_system"] = "tuwien_heart"
        o["anat_subtype"] = subtype
        o["anat_latin"] = clean_disp
        o["anat_name"] = clean_disp
        o["anat_region"] = os.path.dirname(rel).replace(os.sep, " / ") or "Cor"
        o.data.materials.clear()
        o.data.materials.append(mat)
        imported_count += 1

if imported_count > 0:
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_extras=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False
    )
    sz = round(os.path.getsize(out_glb) / (1024 * 1024), 2)
    print(f"[TU Wien Heart] Exported {imported_count} meshes -> {out_glb} ({sz} MB)")
else:
    print("[TU Wien Heart] WARNING: 0 meshes imported")
