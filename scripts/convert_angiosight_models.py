"""
Blender 5.x Converter for Jack-ksrct/AngioSight3D high-detail coronary heart assets:
  1. 89-region BodyParts3D 4.0 Heart & Coronary Assembly (bodyparts3d-heart.obj + anatomyLabels.js)
     -> maps every region ID (including .001 suffixes & material groups) to official Latin TA2,
        applies smooth shading + crisp coronary/vein/myocardium materials -> bp3d_89_cor.glb
  2. Sculpted Coronary Heart ('Cardiac Anatomy: Coronary arteries of the heart' by HannahNewey)
     -> converts glTF/GLB scene with packed textures -> hannah_coronary_heart.glb
"""
import glob
import json
import os
import re
import sys
import bpy

argv = sys.argv
argv = argv[argv.index("--") + 1:] if "--" in argv else []
repo_dir = "assets_source/angiosight"
out_dir = "public/models"
for i, arg in enumerate(argv):
    if arg == "--repo" and i + 1 < len(argv):
        repo_dir = argv[i + 1]
    elif arg == "--out" and i + 1 < len(argv):
        out_dir = argv[i + 1]

os.makedirs(out_dir, exist_ok=True)

# 1. Parse frontend/src/anatomyLabels.js to extract region_id -> { label, group }
label_map = {}
label_files = glob.glob(os.path.join(repo_dir, "**", "anatomyLabels.*"), recursive=True)
if label_files:
    txt = open(label_files[0], encoding="utf-8", errors="replace").read()
    for m in re.finditer(r"['\"]([A-Za-z0-9_.:-]+)['\"]\s*:\s*\{([^}]+)\}", txt):
        key = m.group(1).strip()
        body = m.group(2)
        lm = re.search(r"(?:label|name|title)\s*:\s*['\"]([^'\"]+)['\"]", body)
        gm = re.search(r"(?:group|category|system|type)\s*:\s*['\"]([^'\"]+)['\"]", body)
        if lm:
            label_map[key.lower()] = {
                "label": lm.group(1).strip(),
                "group": gm.group(1).strip().lower() if gm else ""
            }
    if not label_map:
        for m in re.finditer(r"['\"]([A-Za-z0-9_.:-]+)['\"]\s*:\s*['\"]([^'\"]{3,})['\"]", txt):
            label_map[m.group(1).strip().lower()] = {"label": m.group(2).strip(), "group": ""}

print(f"[AngioSight] Parsed {len(label_map)} anatomyLabels entries from {label_files[:1]}")

ENGLISH_TO_TA2 = [
    ("left coronary artery", "Arteria coronaria sinistra (LMCA)"),
    ("anterior interventricular", "Ramus interventricularis anterior (LAD)"),
    ("circumflex branch", "Ramus circumflexus (LCX)"),
    ("circumflex", "Ramus circumflexus (LCX)"),
    ("diagonal", "Ramus diagonalis (LAD)"),
    ("left marginal", "Ramus marginalis sinister (OM)"),
    ("obtuse marginal", "Ramus marginalis sinister (OM)"),
    ("right coronary artery", "Arteria coronaria dextra (RCA)"),
    ("posterior interventricular", "Ramus interventricularis posterior (PDA)"),
    ("right marginal", "Ramus marginalis dexter"),
    ("sinoatrial nodal", "Ramus nodi sinuatrialis"),
    ("sinuatrial nodal", "Ramus nodi sinuatrialis"),
    ("atrioventricular nodal", "Ramus nodi atrioventricularis"),
    ("conus arteriosus", "Ramus coni arteriosi"),
    ("coronary sinus", "Sinus coronarius"),
    ("great cardiac vein", "Vena cardiaca magna"),
    ("middle cardiac vein", "Vena cardiaca media"),
    ("small cardiac vein", "Vena cardiaca parva"),
    ("anterior cardiac vein", "Venae cardiacae anteriores"),
    ("oblique vein of left atrium", "Vena obliqua atrii sinistri"),
    ("posterior vein of left ventricle", "Vena posterior ventriculi sinistri"),
    ("ascending aorta", "Aorta ascendens"),
    ("arch of aorta", "Arcus aortae"),
    ("aortic arch", "Arcus aortae"),
    ("pulmonary trunk", "Truncus pulmonalis"),
    ("pulmonary artery", "Arteria pulmonalis"),
    ("pulmonary vein", "Vena pulmonalis"),
    ("superior vena cava", "Vena cava superior"),
    ("inferior vena cava", "Vena cava inferior"),
    ("left ventricle", "Ventriculus sinister"),
    ("right ventricle", "Ventriculus dexter"),
    ("left atrium", "Atrium sinistrum"),
    ("right atrium", "Atrium dextrum"),
    ("left auricle", "Auricula sinistra"),
    ("right auricle", "Auricula dextra"),
    ("mitral valve", "Valva mitralis"),
    ("tricuspid valve", "Valva tricuspidalis"),
    ("aortic valve", "Valva aortae"),
    ("pulmonary valve", "Valva trunci pulmonalis"),
    ("interventricular septum", "Septum interventriculare"),
    ("myocardium", "Myocardium"),
]

def to_ta2(name):
    low = (name or "").lower()
    for eng, lat in ENGLISH_TO_TA2:
        if eng in low:
            return lat
    return name

def classify_part(name, group_hint=""):
    t = f"{name} {group_hint}".lower()
    if any(k in t for k in ("coronary sinus", "cardiac vein", "venae cordis", "coronary vein", "great cardiac", "middle cardiac", "small cardiac", "oblique vein", "posterior vein")):
        return "vein", (0.13, 0.36, 0.86, 1.0)
    if any(k in t for k in ("coronary", "interventricular", "circumflex", "diagonal", "marginal", "nodal", "conus", "septal branch", "lad", "lcx", "rca", "pda")):
        return "artery", (0.88, 0.12, 0.12, 1.0)
    if any(k in t for k in ("valve", "valva", "cusp", "chordae", "papillar")):
        return "valve", (0.86, 0.83, 0.77, 1.0)
    if any(k in t for k in ("vena cava", "pulmonary artery", "pulmonary trunk")):
        return "vessel", (0.20, 0.38, 0.76, 1.0)
    if any(k in t for k in ("aorta", "aortic", "pulmonary vein", "brachiocephalic", "carotid", "subclavian")):
        return "vessel", (0.78, 0.18, 0.19, 1.0)
    if any(k in t for k in ("auricle", "auricula")):
        return "heart", (0.72, 0.32, 0.32, 1.0)
    return "heart", (0.60, 0.16, 0.18, 1.0)

def lookup_region(raw_name):
    cleaned = re.sub(r"\.\d{3}$", "", raw_name).strip()
    cands = [cleaned.lower(), cleaned.split("_")[0].lower(), re.sub(r"[^a-z0-9_]", "", cleaned.lower())]
    for c in cands:
        if c in label_map:
            return label_map[c]["label"], label_map[c]["group"]
    m = re.search(r"(fj\d+|fma\d+|bp\d+)", cleaned.lower())
    if m and m.group(1) in label_map:
        return label_map[m.group(1)]["label"], label_map[m.group(1)]["group"]
    return cleaned.replace("_", " "), ""

# --- ASSET 1: BodyParts3D 4.0 89-region Coronary Heart ---
bp3d_objs = glob.glob(os.path.join(repo_dir, "**", "bodyparts3d-heart.obj"), recursive=True)
bp3d_inventory = {"coronary_arteries": [], "cardiac_veins": [], "chambers": [], "vessels": [], "valves": []}

if bp3d_objs:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    obj_path = bp3d_objs[0]
    print(f"[AngioSight] Importing 89-part BodyParts3D heart: {obj_path}")
    if hasattr(bpy.ops.wm, "obj_import"):
        bpy.ops.wm.obj_import(filepath=obj_path, use_split_objects=True, use_split_groups=True)
    else:
        bpy.ops.import_scene.obj(filepath=obj_path)

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    # If OBJ still has multi-material meshes, split by material
    if len(meshes) <= 2:
        for mobj in list(meshes):
            if len(mobj.data.materials) > 1:
                bpy.ops.object.select_all(action="DESELECT")
                mobj.select_set(True)
                bpy.context.view_layer.objects.active = mobj
                bpy.ops.mesh.separate(type="MATERIAL")
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]

    print(f"[AngioSight] Total separated BodyParts3D heart meshes: {len(meshes)}")
    for idx, o in enumerate(meshes):
        raw_n = o.name
        if o.data.materials and o.data.materials[0]:
            mat_n = re.sub(r"\.\d{3}$", "", o.data.materials[0].name)
            if raw_n.lower().startswith(("bodyparts", "mesh", "object")) and mat_n:
                raw_n = mat_n
        eng_label, grp = lookup_region(raw_n)
        ta2_label = to_ta2(eng_label)
        subtype, rgba = classify_part(eng_label + " " + ta2_label, grp)

        o["anat_system"] = "bp3d_89_cor"
        o["anat_subtype"] = subtype
        o["anat_latin"] = ta2_label
        o["anat_name"] = eng_label
        o["anat_region"] = grp or "Cor"

        if subtype == "artery":
            bp3d_inventory["coronary_arteries"].append(ta2_label)
        elif subtype == "vein":
            bp3d_inventory["cardiac_veins"].append(ta2_label)
        elif subtype == "valve":
            bp3d_inventory["valves"].append(ta2_label)
        elif subtype == "vessel":
            bp3d_inventory["vessels"].append(ta2_label)
        else:
            bp3d_inventory["chambers"].append(ta2_label)

        for poly in o.data.polygons:
            poly.use_smooth = True

        mat = bpy.data.materials.new(name=f"cor_mat_{idx}")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = rgba
            bsdf.inputs["Roughness"].default_value = 0.40 if subtype in ("artery", "vein") else 0.54
        o.data.materials.clear()
        o.data.materials.append(mat)

    out_bp3d = os.path.join(out_dir, "bp3d_89_cor.glb")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.export_scene.gltf(
        filepath=out_bp3d,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_extras=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False
    )
    sz = round(os.path.getsize(out_bp3d) / (1024 * 1024), 2)
    print(f"[AngioSight] Exported bp3d_89_cor.glb ({sz} MB) | Arteries={len(bp3d_inventory['coronary_arteries'])}, Veins={len(bp3d_inventory['cardiac_veins'])}, Chambers={len(bp3d_inventory['chambers'])}, Vessels={len(bp3d_inventory['vessels'])}")
    with open(os.path.join(out_dir, "bp3d_89_inventory.json"), "w", encoding="utf-8") as invf:
        json.dump(bp3d_inventory, invf, ensure_ascii=False, indent=2)

# --- ASSET 2: Sculpted Coronary Heart (HannahNewey — CC BY-NC-SA 4.0) ---
hannah_dirs = glob.glob(os.path.join(repo_dir, "**", "*coronary_arteries_of_the_heart*"), recursive=True)
hannah_src = None
for hd in hannah_dirs:
    if os.path.isdir(hd):
        cands = glob.glob(os.path.join(hd, "**", "*.glb"), recursive=True) + glob.glob(os.path.join(hd, "**", "*.gltf"), recursive=True)
        if cands:
            hannah_src = cands[0]
            break

if hannah_src:
    import shutil
    out_hannah = os.path.join(out_dir, "hannah_coronary_heart.glb")
    # If already a valid binary GLB, copy directly (faster & avoids Blender 5.0 glTF extension crashes)
    is_bin_glb = False
    if hannah_src.lower().endswith(".glb") and os.path.getsize(hannah_src) > 40000:
        with open(hannah_src, "rb") as hf:
            is_bin_glb = (hf.read(4) == b"glTF")
    if is_bin_glb:
        shutil.copy2(hannah_src, out_hannah)
        sz = round(os.path.getsize(out_hannah) / (1024 * 1024), 2)
        print(f"[AngioSight] Copied binary GLB directly -> hannah_coronary_heart.glb ({sz} MB)")
    else:
        try:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            print(f"[AngioSight] Importing Sculpted Coronary Heart (HannahNewey): {hannah_src}")
            bpy.ops.import_scene.gltf(filepath=hannah_src)
            for o in bpy.data.objects:
                if o.type == "MESH":
                    for poly in o.data.polygons:
                        poly.use_smooth = True
                    eng = re.sub(r"\.\d{3}$", "", o.name).replace("_", " ").strip()
                    ta2 = to_ta2(eng)
                    sub, _ = classify_part(eng + " " + ta2)
                    o["anat_system"] = "hannah_coronary_heart"
                    o["anat_subtype"] = sub
                    o["anat_latin"] = ta2
                    o["anat_name"] = eng
                    o["anat_region"] = "Cor (Sculpted)"
            bpy.ops.object.select_all(action="SELECT")
            bpy.ops.export_scene.gltf(
                filepath=out_hannah,
                export_format="GLB",
                use_selection=True,
                export_apply=True,
                export_extras=True,
                export_yup=True,
                export_normals=True,
                export_materials="EXPORT",
                export_draco_mesh_compression_enable=False
            )
            sz = round(os.path.getsize(out_hannah) / (1024 * 1024), 2)
            print(f"[AngioSight] Exported hannah_coronary_heart.glb ({sz} MB)")
        except Exception as e:
            print(f"[AngioSight Warn] HannahNewey glTF import skipped (Blender 5.0 incompat): {e}")
else:
    print("[AngioSight] HannahNewey sculpted coronary heart folder not found.")
