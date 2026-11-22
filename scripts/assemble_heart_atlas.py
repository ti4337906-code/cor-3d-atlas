"""
Assembles and strictly validates ALL Heart & Coronary GLB modules into public/models/manifest.json:
  1. 89-Part BodyParts3D 4.0 Coronary Heart (DEFAULT — full FMA coronary artery & vein tree)
  2. Sculpted Coronary Heart HD (HannahNewey — medical illustration coronary heart)
  3. 6-Layer Spatial Dissectible Heart (Z-Anatomy / BodyParts3D)
  4. Dundee CAHID Interior Dissected Heart HD (valves, papillary muscles, chambers)
  5. TU Wien Individual Coronary Heart (optional secondary pack)
  6. User custom_hearts/*.glb
Zero silent failures: verifies b'glTF' magic header & size >= 40KB.
"""
import glob
import json
import os
import shutil
import sys

OUT_DIR = "public/models"
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")
manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))

existing_modules = manifest.get("modules", [])
ordered_modules = []
added = []
rejected = []

def is_valid_glb(path, min_bytes=40000):
    if not path or not os.path.isfile(path):
        return False, "missing"
    sz = os.path.getsize(path)
    if sz < min_bytes:
        return False, f"too_small({sz}B)"
    with open(path, "rb") as f:
        hdr = f.read(4)
    if hdr != b"glTF":
        return False, f"invalid_header({hdr!r})"
    return True, f"{round(sz / (1024 * 1024), 2)}MB"

def build_standalone_mod(src_path, dest_name, mod_id, name, source_label, color, copy_file=True):
    ok, info = is_valid_glb(src_path)
    if not ok:
        rejected.append((mod_id, src_path, info))
        print(f"[Cor Assembler REJECT] {mod_id} <- {src_path} ({info})")
        return None
    dst = os.path.join(OUT_DIR, dest_name)
    if copy_file and os.path.abspath(src_path) != os.path.abspath(dst):
        shutil.copy2(src_path, dst)
    sz = round(os.path.getsize(dst) / (1024 * 1024), 2)
    added.append((mod_id, sz))
    print(f"[Cor Assembler OK] {mod_id} ({sz} MB) <- {src_path}")
    return {
        "id": mod_id,
        "name": name,
        "source": source_label,
        "type": "standalone",
        "layers": [
            {
                "id": mod_id,
                "name": name,
                "tr": source_label,
                "color": color,
                "file": f"models/{dest_name}",
                "sizeMB": sz,
                "defaultVisible": True,
                "module": mod_id
            }
        ]
    }

# 1. DEFAULT #1: 89-Part BodyParts3D 4.0 Coronary Heart
bp3d_path = os.path.join(OUT_DIR, "bp3d_89_cor.glb")
m1 = build_standalone_mod(
    bp3d_path, "bp3d_89_cor.glb",
    "bp3d_89_cor",
    "89 Parçalı Tam Koronerli Kalp (BodyParts3D 4.0)",
    "FMA Etiketli LAD • LCX • RCA • Kardiyak Venler • Odacıklar",
    "#dc2626",
    copy_file=False
)
if m1:
    ordered_modules.append(m1)

# 2. #2: Sculpted Coronary Heart HD (HannahNewey)
hannah_path = os.path.join(OUT_DIR, "hannah_coronary_heart.glb")
m2 = build_standalone_mod(
    hannah_path, "hannah_coronary_heart.glb",
    "hannah_coronary_heart",
    "Sculpted Koroner Kalp HD (HannahNewey)",
    "Medikal İllüstrasyon • Sulkuslara Oturan Tam Koroner Dallar",
    "#ef4444",
    copy_file=False
)
if m2:
    ordered_modules.append(m2)

# 3. #3: Z-Anatomy 6-Layer Spatial Dissectible Heart
for em in existing_modules:
    ordered_modules.append(em)

# 4. #4: Dundee CAHID Interior Heart HD (valves & interior chambers)
heart_glbs = sorted(glob.glob("assets_source/heart_hd/**/*.glb", recursive=True))
for hg in heart_glbs:
    m4 = build_standalone_mod(
        hg, "cor_hd.glb",
        "cor_hd",
        "İç Kalp Kesiti HD (Dundee CAHID)",
        "4 Kapakçık • Papiller Kaslar • Odacık İçi Diseksiyon",
        "#b91c1c"
    )
    if m4:
        ordered_modules.append(m4)
        break

# 5. #5: TU Wien Individual Coronary Heart
tuwien_path = os.path.join(OUT_DIR, "tuwien_heart.glb")
if os.path.isfile(tuwien_path):
    m5 = build_standalone_mod(
        tuwien_path, "tuwien_heart.glb",
        "tuwien_heart",
        "Ayrılabilir Koronerli Kalp (TU Wien)",
        "BodyParts3D • Koroner Arter, Ven, Trabekül & Aurikulalar",
        "#dc2626",
        copy_file=False
    )
    if m5:
        ordered_modules.append(m5)

# 6. User custom_hearts/*.glb
for cg in sorted(glob.glob("custom_hearts/*.glb")):
    base = os.path.splitext(os.path.basename(cg))[0]
    sid = "custom_" + "".join(ch if ch.isalnum() else "_" for ch in base.lower())
    mc = build_standalone_mod(
        cg, f"{sid}.glb",
        sid,
        f"Özel BT Kalp: {base}",
        "custom_hearts/ klasöründen",
        "#dc2626"
    )
    if mc:
        ordered_modules.append(mc)

# Merge BodyParts3D 89-part inventory into manifest if present
inv_path = os.path.join(OUT_DIR, "bp3d_89_inventory.json")
if os.path.isfile(inv_path):
    manifest["bp3dInventory"] = json.load(open(inv_path, encoding="utf-8"))

manifest["modules"] = ordered_modules
total_mb = round(sum(l.get("sizeMB", 0) for m in ordered_modules for l in m["layers"]), 2)
manifest["totalModules"] = len(ordered_modules)
manifest["totalModelsMB"] = total_mb
json.dump(manifest, open(MANIFEST_PATH, "w", encoding="utf-8"), ensure_ascii=False)

print(f"[Cor Assembler] Total Heart Modules={len(ordered_modules)}, StandaloneAdded={len(added)}, TotalMB={total_mb} MB")
if rejected:
    print("[Cor Assembler Rejected]", rejected)
if len(ordered_modules) < 2:
    print("ERROR: Yeterli kalp modulu toplanamadi!", file=sys.stderr)
    sys.exit(1)
