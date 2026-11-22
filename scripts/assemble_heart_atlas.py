"""
Assembles and strictly validates ALL Heart & Coronary GLB modules into public/models/manifest.json:
  1. Z-Anatomy / BodyParts3D 6-layer spatial heart (already in manifest.json)
  2. TU Wien / BodyParts3D individual-part coronary heart (tuwien_heart.glb)
  3. Dundee CAHID Interior Dissected Heart HD (cor_hd.glb)
  4. NIH HuBMAP HRA Visible Human Male Heart (hra_cor.glb via LFS or HRA SPARQL)
  5. Any user-supplied custom_hearts/*.glb
Rejects invalid/empty/LFS-pointer files (<40KB or missing b'glTF' header).
"""
import glob
import json
import os
import shutil
import sys
import urllib.parse
import urllib.request

OUT_DIR = "public/models"
MANIFEST_PATH = os.path.join(OUT_DIR, "manifest.json")
manifest = json.load(open(MANIFEST_PATH, encoding="utf-8"))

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

def register_standalone_module(src_path, dest_name, mod_id, name, source_label, color, copy_file=True):
    ok, info = is_valid_glb(src_path)
    if not ok:
        rejected.append((mod_id, src_path, info))
        print(f"[Cor Assembler REJECT] {mod_id} <- {src_path} ({info})")
        return False
    dst = os.path.join(OUT_DIR, dest_name)
    if copy_file and os.path.abspath(src_path) != os.path.abspath(dst):
        shutil.copy2(src_path, dst)
    sz = round(os.path.getsize(dst) / (1024 * 1024), 2)
    manifest["modules"].append({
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
    })
    added.append((mod_id, sz))
    print(f"[Cor Assembler OK] {mod_id} ({sz} MB) <- {src_path}")
    return True

def query_hra_heart_glb():
    sparql = """
    SELECT DISTINCT ?url WHERE {
      ?s ?p ?url .
      FILTER(isURI(?url) && CONTAINS(LCASE(STR(?url)), "ref-organ") && CONTAINS(LCASE(STR(?url)), "heart") && STRENDS(LCASE(STR(?url)), ".glb"))
    } LIMIT 50
    """
    endpoint = "https://lod.humanatlas.io/sparql?query=" + urllib.parse.quote(sparql)
    req = urllib.request.Request(
        endpoint,
        headers={"Accept": "application/sparql-results+json", "User-Agent": "Cor3D-Atlas-Builder/1.0"}
    )
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
        urls = [b["url"]["value"] for b in payload.get("results", {}).get("bindings", []) if "url" in b]
        male = [u for u in urls if "male" in u.lower() and "female" not in u.lower()]
        return sorted(male or urls)
    except Exception as e:
        print(f"[HRA SPARQL Warn] {e}")
        return []

# 1. TU Wien Individual Coronary Heart (already converted to public/models/tuwien_heart.glb)
tuwien_path = os.path.join(OUT_DIR, "tuwien_heart.glb")
if os.path.isfile(tuwien_path):
    register_standalone_module(
        tuwien_path, "tuwien_heart.glb",
        "tuwien_heart",
        "Ayrılabilir Koronerli Kalp (TU Wien)",
        "BodyParts3D • Koroner Arter, Ven, Trabekül & Kapakçıklar",
        "#dc2626",
        copy_file=False
    )

# 2. Dundee CAHID Interior Heart HD
heart_glbs = sorted(glob.glob("assets_source/heart_hd/**/*.glb", recursive=True))
for hg in heart_glbs:
    if register_standalone_module(
        hg, "cor_hd.glb",
        "cor_hd",
        "İç Kalp Kesiti HD (Dundee CAHID)",
        "Yüksek Çözünürlüklü İç Odacık & Kapakçık Kesiti",
        "#b91c1c"
    ):
        break

# 3. NIH HuBMAP HRA Visible Human Male Heart (BT / 0.33mm Cryo-section)
hra_local = [p for p in glob.glob("assets_source/hubmap_hra/**/*.glb", recursive=True) if "vh_m_heart" in p.lower() or "heart-male" in p.lower()]
hra_local = [p for p in hra_local if is_valid_glb(p)[0]]
hra_chosen = sorted(hra_local)[-1] if hra_local else None
if not hra_chosen:
    urls = query_hra_heart_glb()
    if urls:
        os.makedirs("assets_source/hra_cdn", exist_ok=True)
        dl_path = "assets_source/hra_cdn/hra_cor.glb"
        try:
            req = urllib.request.Request(urls[-1], headers={"User-Agent": "Cor3D-Atlas-Builder/1.0"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                open(dl_path, "wb").write(resp.read())
            hra_chosen = dl_path
        except Exception as e:
            print(f"[HRA DL Warn] {e}")

if hra_chosen:
    register_standalone_module(
        hra_chosen, "hra_cor.glb",
        "hra_cor",
        "Visible Human BT/Kriyo Kalp (NIH HRA)",
        "NIH HuBMAP Visible Human 1mm BT & Kriyo-Kesit",
        "#c93b3b"
    )

# 4. User custom_hearts/*.glb
for cg in sorted(glob.glob("custom_hearts/*.glb")):
    base = os.path.splitext(os.path.basename(cg))[0]
    sid = "custom_" + "".join(ch if ch.isalnum() else "_" for ch in base.lower())
    register_standalone_module(
        cg, f"{sid}.glb",
        sid,
        f"Özel BT Kalp: {base}",
        "custom_hearts/ klasöründen",
        "#dc2626"
    )

total_mb = round(sum(l.get("sizeMB", 0) for m in manifest["modules"] for l in m["layers"]), 2)
manifest["totalModules"] = len(manifest["modules"])
manifest["totalModelsMB"] = total_mb
json.dump(manifest, open(MANIFEST_PATH, "w", encoding="utf-8"), ensure_ascii=False)

print(f"[Cor Assembler] Total Heart Modules={len(manifest['modules'])}, StandaloneAdded={len(added)}, TotalMB={total_mb} MB")
if rejected:
    print("[Cor Assembler Rejected]", rejected)
if len(manifest["modules"]) < 2:
    print("ERROR: Yeterli kalp modulu toplanamadi!", file=sys.stderr)
    sys.exit(1)
