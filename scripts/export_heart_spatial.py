"""
Blender 5.x Spatial Heart & Coronary Extractor for Z-Anatomy (BodyParts3D).
Instead of fragile keyword-only filtering, this script:
  1. Computes the exact 3D world-space bounding box of the Heart core.
  2. Expands it by +5.5 cm in every axis to capture EVERY coronary artery branch,
     cardiac vein, valve, papillary muscle, chordae tendineae, great vessel root,
     pericardial layer, and cardiac plexus nerve — even when filed under
     'Systemic arteries' or 'Systemic veins'.
  3. Auto-bevels thin anatomical curves and converts all curves to real 3D meshes.
  4. Exports 6 dissectible heart layers + surface-snapped cardiac landmark pins.
"""
import csv
import json
import os
import re
import sys
import bpy
from mathutils import Vector

argv = sys.argv
argv = argv[argv.index("--") + 1:] if "--" in argv else []
ta2_path = "assets_source/TA2.csv"
out_dir = "public/models"
for i, arg in enumerate(argv):
    if arg == "--ta2" and i + 1 < len(argv):
        ta2_path = argv[i + 1]
    elif arg == "--out" and i + 1 < len(argv):
        out_dir = argv[i + 1]

os.makedirs(out_dir, exist_ok=True)

def _unhide_cols(lc):
    lc.exclude = False
    lc.hide_viewport = False
    for ch in lc.children:
        _unhide_cols(ch)

_unhide_cols(bpy.context.view_layer.layer_collection)

# 1. TA2.csv Latin parser
ta2_lookup = {}
if os.path.exists(ta2_path):
    with open(ta2_path, "r", encoding="utf-8", errors="replace") as f:
        sample = f.read(4096)
        f.seek(0)
        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
        except Exception:
            dialect = csv.excel
        reader = csv.reader(f, dialect)
        header = [h.strip().lower() for h in (next(reader, None) or [])]
        code_idx = next((i for i, h in enumerate(header) if "ta2" in h or "code" in h or "id" in h), 0)
        lat_idx = next((i for i, h in enumerate(header) if "latin" in h), 1 if len(header) > 1 else 0)
        eng_idx = next((i for i, h in enumerate(header) if "english" in h or h == "en" or "name" in h), 2 if len(header) > 2 else lat_idx)
        for row in reader:
            if not row or len(row) <= max(code_idx, lat_idx):
                continue
            code = row[code_idx].strip()
            latin = row[lat_idx].strip() if lat_idx < len(row) else ""
            eng = row[eng_idx].strip() if eng_idx < len(row) else latin
            if not latin and eng:
                latin = eng
            entry = {"ta2Code": code, "latin": latin, "english": eng}
            for cand in (latin, eng):
                if cand:
                    k = re.sub(r"[^a-z0-9]", "", cand.lower())
                    if k and k not in ta2_lookup:
                        ta2_lookup[k] = entry

HELPER_COL_KEYWORDS = (
    "cross-section", "cross section", "mri", "slice", "cutter",
    "boolean", "helper", "reference", "gizmo", "interface", "background",
    "labels", "annotations", "planes", "camera", "light"
)
HELPER_NAME_KEYWORDS = (
    "plane", "slice", "section", "cutter", "boolean", "box", "cube", "grid",
    "mri", "gizmo", "panel", "frame", "background", "backdrop", "quad", "rect",
    "arrow", "pointer", "marker", "camera", "light", "lamp", "empty",
    "-profile", "_profile", "bevel_profile", "bevel-profile"
)

EXCLUDE_NON_HEART_COLS = (
    "skeletal", "bone", "muscular", "muscle", "digestive", "respiratory",
    "urinary", "genital", "integument", "skin", "joint", "ligament", "fascia"
)
EXCLUDE_NON_HEART_NAMES = (
    "rib", "costa", "sternum", "vertebra", "lung", "pulmo ", "bronch", "trachea",
    "esophag", "oesophag", "diaphragm", "thymus", "pleura", "intercostal",
    "pectoral", "transversus thoracis", "internal thoracic", "azygos", "hemiazygos",
    "thoracic duct", "skin", "breast", "mammary", "liver", "hepar", "stomach"
)

CORONARY_ARTERY_KW = (
    "coronary arter", "arteria coronar", "coronar", "interventricular",
    "circumflex", "diagonal", "marginal branch", "right marginal", "left marginal",
    "sinoatrial", "sinuatrial", "atrioventricular nodal", "conus arteriosus",
    "septal branch", "septal perforat", "posterolateral", "obtuse marginal",
    "acute marginal", "ramus interventricular", "ramus circumflex"
)
CARDIAC_VEIN_KW = (
    "cardiac vein", "vena cardiaca", "venae cardiacae", "sinus coronarius",
    "coronary sinus", "great cardiac", "middle cardiac", "small cardiac",
    "anterior cardiac", "oblique vein of left atrium", "posterior vein of left ventricle",
    "marshall", "thebesian", "venae cordis"
)
VALVE_INTERIOR_KW = (
    "valva", "valve", "cusp", "leaflet", "tricuspid", "mitral", "bicuspid",
    "semilunar", "papillar", "chordae", "tendineae", "trabecul", "pectinat",
    "crista terminalis", "fossa ovalis", "limbus", "anulus fibrosus",
    "fibrous ring", "trigone", "moderator band", "septomarginal", "conus"
)
CHAMBER_KW = (
    "heart", "cor ", "cor_", "atrium", "ventric", "myocard", "endocard",
    "epicard", "auricul", "septum interventric", "septum interatrial",
    "apex of heart", "base of heart"
)
GREAT_VESSEL_KW = (
    "aorta", "aortic", "pulmonary trunk", "truncus pulmonalis", "pulmonary arter",
    "pulmonary vein", "vena pulmonalis", "vena cava", "superior vena cava",
    "inferior vena cava", "pericard", "ligamentum arteriosum", "brachiocephalic",
    "subclavian", "common carotid"
)
NERVE_CONDUCTION_KW = (
    "cardiac plexus", "plexus cardiacus", "cardiac nerve", "cardiac branch",
    "vagus", "sinoatrial node", "atrioventricular node", "his", "purkinje",
    "bundle branch", "sympathetic"
)

LAYER_META = {
    "coronary_arteries":   {"name": "Arteriae coronariae",      "tr": "Koroner Arterler (LMCA, LAD, LCX, RCA)", "color": "#dc2626", "defaultVisible": True},
    "cardiac_veins":       {"name": "Venae cardiacae",          "tr": "Kardiyak Venler & Sinus Coronarius",     "color": "#2563eb", "defaultVisible": True},
    "chambers_myocardium": {"name": "Atria & Ventriculi",       "tr": "Odacıklar, Aurikulalar & Miyokard",      "color": "#991b1b", "defaultVisible": True},
    "valves_interior":     {"name": "Valvae & İç Yapılar",      "tr": "Kapakçıklar, Papiller Kaslar, Chordae",  "color": "#e2d5c3", "defaultVisible": True},
    "great_vessels":       {"name": "Vasa Magna & Pericardium", "tr": "Aorta, Truncus Pulmonalis, Vv. Cavae",   "color": "#b91c1c", "defaultVisible": True},
    "cardiac_nerves":      {"name": "Plexus Cardiacus",         "tr": "Kardiyak Sinirler & Otonom Dallar",      "color": "#eab308", "defaultVisible": False}
}

def world_aabb(obj):
    pts = [obj.matrix_world @ Vector(b) for b in obj.bound_box]
    xs = [p.x for p in pts]; ys = [p.y for p in pts]; zs = [p.z for p in pts]
    return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))

def aabb_overlaps(a_min, a_max, b_min, b_max):
    return (a_min.x <= b_max.x and a_max.x >= b_min.x and
            a_min.y <= b_max.y and a_max.y >= b_min.y and
            a_min.z <= b_max.z and a_max.z >= b_min.z)

def is_helper(obj, col_low):
    if obj.display_type in ("WIRE", "BOUNDS"):
        return True
    ln = obj.name.lower()
    if any(k in col_low for k in HELPER_COL_KEYWORDS):
        return True
    if any(k in ln for k in HELPER_NAME_KEYWORDS):
        return True
    return False

def clean_name(raw_name):
    side = ""
    name = raw_name.strip()
    name = re.sub(r"^(Label[-_\s]*|Text[-_\s]*)", "", name, flags=re.IGNORECASE)
    if name.endswith(".r") or name.endswith("_r"):
        side = " (Dexter)"; name = name[:-2]
    elif name.endswith(".l") or name.endswith("_l"):
        side = " (Sinister)"; name = name[:-2]
    name = re.sub(r"\.\d{3}$", "", name)
    name = re.sub(r"_\d+$", "", name)
    name = name.replace("_", " ").strip()
    return (name + side).strip(), name.strip()

def canonical_key(layer_id, latin):
    base = re.sub(r"(_\d+|\.\d{3})$", "", (latin or "")).strip().lower()
    return f"{layer_id}::{base}"

# Step 1: Locate Heart Core AABB in world space
core_mins, core_maxs = [], []
for obj in bpy.context.view_layer.objects:
    if obj.type not in ("MESH", "CURVE", "SURFACE"):
        continue
    col_low = " ".join(c.name.lower() for c in obj.users_collection)
    if is_helper(obj, col_low):
        continue
    ln = obj.name.lower()
    if any(k in ln for k in ("ventricle", "ventricul", "atrium", "myocard", "heart")) and not any(x in ln for x in ("brain", "cerebr", "larynx", "lateral ventricle", "third ventricle", "fourth ventricle")):
        bmin, bmax = world_aabb(obj)
        core_mins.append(bmin)
        core_maxs.append(bmax)

if core_mins:
    heart_min = Vector((min(v.x for v in core_mins), min(v.y for v in core_mins), min(v.z for v in core_mins))) - Vector((0.055, 0.055, 0.055))
    heart_max = Vector((max(v.x for v in core_maxs), max(v.y for v in core_maxs), max(v.z for v in core_maxs))) + Vector((0.055, 0.055, 0.075))
    print(f"[Heart Spatial] Core AABB found from {len(core_mins)} objects: min={tuple(round(x,3) for x in heart_min)}, max={tuple(round(x,3) for x in heart_max)}")
else:
    heart_min = Vector((-0.15, -0.15, 1.05))
    heart_max = Vector((0.15, 0.15, 1.45))
    print("[Heart Spatial] Using fallback thorax AABB")

def classify_heart_layer(obj, col_low, inside_box):
    ln = obj.name.lower()
    comb = ln + " " + col_low

    # Hard exclude obvious non-heart thorax organs/bones
    if any(x in ln for x in EXCLUDE_NON_HEART_NAMES):
        return None
    if any(x in ln for x in ("brain", "cerebr", "lateral ventricle", "third ventricle", "fourth ventricle", "larynx")):
        return None

    # Direct coronary/cardiac matches ALWAYS included
    if any(k in ln for k in CARDIAC_VEIN_KW):
        return "cardiac_veins"
    if any(k in ln for k in CORONARY_ARTERY_KW):
        return "coronary_arteries"
    if any(k in ln for k in VALVE_INTERIOR_KW):
        return "valves_interior"
    if any(k in ln for k in CHAMBER_KW):
        return "chambers_myocardium"
    if any(k in ln for k in NERVE_CONDUCTION_KW) and inside_box:
        return "cardiac_nerves"
    if any(k in ln for k in GREAT_VESSEL_KW) and inside_box:
        return "great_vessels"

    # Spatial capture: ANY artery/vein/cardiovascular object overlapping the +5.5cm Heart AABB!
    if inside_box:
        if any(x in col_low for x in EXCLUDE_NON_HEART_COLS):
            return None
        if any(k in comb for k in ("vein", "vena", "venous", "sinus")):
            return "cardiac_veins"
        if any(k in comb for k in ("arter", "branch", "ramus", "coron")):
            return "coronary_arteries"
        if any(k in comb for k in ("nerve", "nervus", "plexus", "gangli")):
            return "cardiac_nerves"
        if any(k in comb for k in ("heart", "cardio", "pericard", "cor")):
            return "chambers_myocardium"
    return None

def layer_to_subtype(layer_id):
    return {
        "coronary_arteries": "artery",
        "cardiac_veins": "vein",
        "chambers_myocardium": "heart",
        "valves_interior": "valve",
        "great_vessels": "vessel",
        "cardiac_nerves": "nerve"
    }.get(layer_id, "heart")

by_layer = {k: [] for k in LAYER_META.keys()}
manifest_structures = []
coronary_names = []
raw_labels = []

for obj in bpy.context.view_layer.objects:
    col_list = [c.name for c in obj.users_collection if c.name != "Scene Collection"]
    col_low = " ".join(c.lower() for c in col_list)
    region_str = col_list[0] if col_list else "Cor"
    ln = obj.name.lower()

    if obj.type in ("FONT", "EMPTY") or "label" in ln or ln.startswith("text"):
        wloc = obj.matrix_world.translation
        if aabb_overlaps(wloc, wloc, heart_min, heart_max):
            raw_txt = obj.name
            if obj.type == "FONT":
                try:
                    if obj.data.body:
                        raw_txt = obj.data.body
                except Exception:
                    pass
            disp, base = clean_name(raw_txt)
            if len(base) >= 3 and not any(k in base.lower() for k in ("camera", "light", "line", "arrow", "plane")):
                raw_labels.append((obj, disp, base))
        continue

    if obj.type not in ("MESH", "CURVE", "SURFACE"):
        continue
    if is_helper(obj, col_low):
        continue

    bmin, bmax = world_aabb(obj)
    inside_box = aabb_overlaps(bmin, bmax, heart_min, heart_max)
    layer_id = classify_heart_layer(obj, col_low, inside_box)
    if not layer_id:
        continue

    # Ensure curves have visible 3D thickness before converting to mesh
    if obj.type == "CURVE":
        d = obj.data
        has_vol = (getattr(d, "bevel_depth", 0) > 0) or (getattr(d, "extrude", 0) > 0) or (getattr(d, "bevel_object", None) is not None) or (len(obj.modifiers) > 0)
        if not has_vol:
            try:
                d.bevel_depth = 0.0012
                d.bevel_resolution = 3
            except Exception:
                pass

    disp, base = clean_name(obj.name)
    key = re.sub(r"[^a-z0-9]", "", base.lower())
    ta2_info = ta2_lookup.get(key, {})
    latin_name = ta2_info.get("latin", disp)
    subtype = layer_to_subtype(layer_id)

    obj["anat_system"] = layer_id
    obj["anat_subtype"] = subtype
    obj["anat_latin"] = latin_name
    obj["anat_name"] = disp
    obj["anat_ta2"] = ta2_info.get("ta2Code", "")
    obj["anat_region"] = region_str

    by_layer[layer_id].append(obj)
    if layer_id in ("coronary_arteries", "cardiac_veins"):
        coronary_names.append(f"{latin_name} [{layer_id}]")
    manifest_structures.append({
        "meshName": obj.name,
        "latin": latin_name,
        "name": disp,
        "ta2": obj["anat_ta2"],
        "system": layer_id,
        "subtype": subtype,
        "region": region_str
    })

# Convert curves & export 6 layers
exported_layers = []
all_heart_meshes = []
for layer_id, objs in by_layer.items():
    if not objs:
        continue
    curves = [o for o in objs if o.type in ("CURVE", "SURFACE") and o.name in bpy.context.view_layer.objects]
    if curves:
        bpy.ops.object.select_all(action="DESELECT")
        for c in curves:
            c.hide_set(False)
            c.hide_viewport = False
            c.select_set(True)
        bpy.context.view_layer.objects.active = curves[0]
        try:
            bpy.ops.object.convert(target="MESH")
        except Exception as e:
            print(f"[Warn] Curve convert ({layer_id}):", e)

    bpy.ops.object.select_all(action="DESELECT")
    valid = []
    for o in objs:
        if o.name not in bpy.context.view_layer.objects or o.type != "MESH":
            continue
        if len(o.data.vertices) < 3 or len(o.data.polygons) < 1:
            continue
        o.hide_set(False)
        o.hide_viewport = False
        o.select_set(True)
        valid.append(o)
        all_heart_meshes.append((layer_id, o))

    if not valid:
        continue

    out_file = os.path.join(out_dir, f"{layer_id}.glb")
    print(f"[Cor Spatial Export] {layer_id}: {len(valid)} meshes -> {out_file}")
    bpy.ops.export_scene.gltf(
        filepath=out_file,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_extras=True,
        export_yup=True,
        export_normals=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=False
    )
    meta = dict(LAYER_META[layer_id])
    meta["id"] = layer_id
    meta["file"] = f"models/{layer_id}.glb"
    meta["meshCount"] = len(valid)
    meta["sizeMB"] = round(os.path.getsize(out_file) / (1024 * 1024), 2)
    meta["module"] = "zanatomy_cor"
    exported_layers.append(meta)

# Snap cardiac labels onto nearest heart mesh surface
surface_pins = {}
mesh_centers = []
for lid, m in all_heart_meshes:
    c = m.matrix_world @ (sum((Vector(b) for b in m.bound_box), Vector()) / 8.0)
    mesh_centers.append((lid, m, c))

snapped_count = 0
for lbl_obj, disp, base in raw_labels:
    if not mesh_centers:
        break
    wloc = lbl_obj.matrix_world.translation
    cands = sorted(mesh_centers, key=lambda x: (x[2] - wloc).length)[:4]
    best_d = 1e9; best_pt = None; best_lid = None; best_m = None
    for lid, m, _ in cands:
        try:
            inv = m.matrix_world.inverted()
            ok, loc_pt, _, _ = m.closest_point_on_mesh(inv @ wloc)
            if ok:
                wp = m.matrix_world @ loc_pt
                d = (wp - wloc).length
                if d < best_d:
                    best_d = d; best_pt = wp; best_lid = lid; best_m = m
        except Exception:
            pass
    if best_m and best_pt and best_d < 0.12:
        ekey = canonical_key(best_lid, best_m.get("anat_latin", best_m.name))
        k = re.sub(r"[^a-z0-9]", "", base.lower())
        lat = ta2_lookup.get(k, {}).get("latin", disp)
        arr = surface_pins.setdefault(ekey, [])
        if not any(x["latin"].lower() == lat.lower() for x in arr) and len(arr) < 15:
            arr.append({"latin": lat, "pos": [round(float(best_pt.x), 4), round(float(best_pt.z), 4), round(float(-best_pt.y), 4)]})
            snapped_count += 1

coronary_count = sum(m["meshCount"] for m in exported_layers if m["id"] in ("coronary_arteries", "cardiac_veins"))
with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8") as mf:
    json.dump({
        "app": "Cor 3D — Kardiyoloji & Koroner Atlası",
        "totalHeartMeshes": sum(m["meshCount"] for m in exported_layers),
        "coronaryCount": coronary_count,
        "coronarySamples": sorted(set(coronary_names))[:30],
        "snappedPins": snapped_count,
        "modules": [
            {
                "id": "zanatomy_cor",
                "name": "Parçalanabilir Tam Kalp & Koronerler",
                "source": "Z-Anatomy / BodyParts3D (Uzamsal 6 Katman)",
                "type": "layered",
                "layers": exported_layers
            }
        ],
        "structures": manifest_structures
    }, mf, ensure_ascii=False)

with open(os.path.join(out_dir, "surface_pins.json"), "w", encoding="utf-8") as pf:
    json.dump(surface_pins, pf, ensure_ascii=False)

print(f"[Cor Spatial Export] DONE: TotalMeshes={sum(m['meshCount'] for m in exported_layers)}, CoronaryAndVeins={coronary_count}, SnappedPins={snapped_count}")
print("[Cor Spatial Samples]", sorted(set(coronary_names))[:20])
