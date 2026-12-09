"""Build compact web assets from the survey, SOC atlas and model-results exports.

Usage: python scripts/prep_data.py <export_dir>
  <export_dir>/survey : data.json, mosaic_*.png, frame_*.jpg, thumbs_*.jpg
  <export_dir>/atlas  : sites.json, land.json, atlas_d100.png
  <export_dir>/model  : results.json, samples.png
"""
import json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image

src = Path(sys.argv[1])
out = Path(__file__).resolve().parent.parent / "public"
(out / "data").mkdir(parents=True, exist_ok=True)
(out / "survey").mkdir(parents=True, exist_ok=True)

r1 = lambda v, d=1: None if v is None else round(v, d)

# ---------- survey ----------
D = json.load(open(src / "survey/data.json"))
e0, e1, n0, n1 = D["bounds"]
forest = lambda f: bool(f) and "Forest" in f
log = [r for r in D["log"] if r["air"] and r["agl"] is not None and r["e"] is not None]
photos = [p for p in D["photos"] if p["status"] == "matched"]
field_rel = [r["relief"] for r in D["log"] if r["relief"] is not None and r["flight"] and not forest(r["flight"])]
floor = max(field_rel)

flights = sorted({p["flight"] for p in photos}, key=lambda f: min(p["t"] for p in photos if p["flight"] == f))
survey = {
    "bounds": D["bounds"], "origin": D["origin"], "date": D["date"], "floor": round(floor, 2),
    "flights": flights,
    "log": [[r1(r["e"]), r1(r["n"]), r1(r["agl"]), r1(r["relief"]), flights.index(r["flight"]) if r["flight"] in flights else -1, r["session"]] for r in log],
    "photos": [[p["id"], r1(p["e"]), r1(p["n"]), r1(p["agl"]), r1(p["relief"]), round(p["ndvi"], 3), flights.index(p["flight"]), p["file"], p["clock"]] for p in photos],
    "ledger": {k: D["ledger"][k] for k in ("photosTotal", "photoStatus", "logRows", "logStatus", "clockOffsetS", "gpsDisagreementM")},
    "featured": D["featured"], "ramp": D["ramp"], "sheets": {k: D["sheets"][k] for k in ("cols", "rows", "w", "h")},
}
lin = [p for p in D["photos"] if p["linNdvi"] is not None]
x = np.array([p["ndviRaw"] for p in lin]); y = np.array([p["linNdvi"] for p in lin])
fN = np.median([p["ndvi"] for p in photos if forest(p["flight"])]); gN = np.median([p["ndvi"] for p in photos if not forest(p["flight"])])
fr = [r["relief"] for r in D["log"] if r["relief"] is not None and forest(r["flight"])]
survey["stats"] = {"paired": len(photos), "forestNdvi": round(float(fN), 3), "fieldNdvi": round(float(gN), 3),
                   "maxRelief": round(max(fr), 1), "aboveFloor": int(sum(v > floor for v in fr)),
                   "rawR": round(float(np.corrcoef(x, y)[0, 1]), 3), "rawN": len(lin)}
json.dump(survey, open(out / "data/survey.json", "w"), separators=(",", ":"))

# mosaics (downscale a touch) + alpha mask
for k in ("raw", "ndvi"):
    im = Image.open(src / f"survey/mosaic_{k}.png").convert("RGBA")
    im.save(out / f"survey/mosaic_{k}.png", optimize=True)
mos = Image.open(src / "survey/mosaic_ndvi.png").convert("RGBA")
W, H = mos.size
alpha = np.array(mos)[:, :, 3] > 127

def grid_of(scale):
    w, h = W // scale, H // scale
    xs = e0 + (np.arange(w) + .5) / w * (e1 - e0)
    ys = n1 - (np.arange(h) + .5) / h * (n1 - n0)
    return w, h, np.meshgrid(xs, ys)

# canopy relief layer: IDW of LiDAR relief samples, masked to mosaic footprint
w, h, (GX, GY) = grid_of(4)
pts = np.array([[r["e"], r["n"], r["relief"]] for r in D["log"] if r["relief"] is not None and r["e"] is not None])
d2 = (GX[..., None] - pts[:, 0]) ** 2 + (GY[..., None] - pts[:, 1]) ** 2
k = np.argsort(d2, axis=-1)[..., :24]
dk = np.take_along_axis(d2, k, -1); wk = 1 / (dk + 120.0)
rel = (wk * pts[:, 2][k]).sum(-1) / wk.sum(-1)
near = np.sqrt(dk[..., 0])
m = np.array(Image.fromarray(alpha.astype(np.uint8) * 255).resize((w, h))) > 127
m &= near < 35
from PIL import ImageFilter
def blur(a, r=3):
    k = np.exp(-0.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
    a = np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * r, mode='edge'), k, 'valid'), 0, a)
    return np.apply_along_axis(lambda v: np.convolve(np.pad(v, 3 * r, mode='edge'), k, 'valid'), 1, a)
rel = blur(rel, 4)
relN = np.clip(rel / 12.0, 0, 1)
Image.fromarray(np.dstack([(relN * 255).astype(np.uint8)] * 3 + [(m * 255).astype(np.uint8)]), "RGBA").save(out / "survey/relief.png")

# fuel classes for the fire-spread sim: forest/field from nearest matched photo's flight label
w2, h2, (FX, FY) = grid_of(6)
pp = np.array([[p["e"], p["n"], 1.0 if forest(p["flight"]) else 0.0, p["ndvi"]] for p in photos])
d2 = (FX[..., None] - pp[:, 0]) ** 2 + (FY[..., None] - pp[:, 1]) ** 2
i = d2.argmin(-1)
cls = pp[:, 2][i]
ndv = np.array(Image.open(src / "survey/mosaic_ndvi.png").convert("L").resize((w2, h2)))
m2 = np.array(Image.fromarray(alpha.astype(np.uint8) * 255).resize((w2, h2))) > 127
code = np.where(~m2, 0, np.where(cls > .5, 2, 1)).astype(np.uint8)  # 0 none, 1 grass, 2 forest
json.dump({"w": int(w2), "h": int(h2), "cls": "".join(map(str, code.ravel().tolist()))}, open(out / "data/fuel.json", "w"))

for f in (src / "survey").glob("frame_*.jpg"): shutil.copy(f, out / "survey" / f.name)
for f in (src / "survey").glob("thumbs_*.jpg"): shutil.copy(f, out / "survey" / f.name)

# ---------- SOC atlas + model ----------
S = json.load(open(src / "atlas/sites.json"))
R = json.load(open(src / "model/results.json"))
pred = {s["id"]: s for s in R["sites"]}
sites = []
for s in S["sites"]:
    p = pred.get(s["id"], {})
    sites.append([s["lon"], s["lat"], s["d30"], s["d100"], p.get("p_d100"), p.get("fold")])
d30 = np.array([s[2] or 0 for s in sites], float); d100 = np.array([s[3] or 0 for s in sites], float)
ok = d100 > 0
runs = []
for key, v in R["runs"].items():
    sc = v["scores"]
    runs.append({"key": key, "label": v["label"], "d30": round(sc["d30"]["pixel_r2"], 3), "d100": round(sc["d100"]["pixel_r2"], 3),
                 "tile": round(sc["d100"]["tile_r2"], 3), "spearman": round(sc["d100"].get("tile_spearman", 0), 3),
                 "params": v.get("params"), "minutes": v.get("minutes")})
runs.sort(key=lambda r: -r["d100"])
carbon = {
    "sites": sites, "summary": R["summary"],
    "deepShare": round(float(1 - d30[ok].sum() / d100[ok].sum()), 3),
    "medianRatio": round(float(np.median(d100[ok] / np.maximum(d30[ok], 1e-6))), 2),
    "runs": runs, "importance": [[n, round(v)] for n, v in R["importance"][:12]],
    "curve": [round(c["train_loss"], 4) for c in R["final_curve"]],
    "samples": R["samples"],
    "atlas": S["meta"],
}
json.dump(carbon, open(out / "data/carbon.json", "w"), separators=(",", ":"))
shutil.copy(src / "atlas/land.json", out / "data/land.json")
shutil.copy(src / "model/samples.png", out / "data/samples.png")
Image.open(src / "atlas/atlas_d100.png").save(out / "data/atlas_d100.png", optimize=True)
print("ok", survey["stats"], "deepShare", carbon["deepShare"], "ratio", carbon["medianRatio"], "fuel", w2, h2, "relief", w, h)
