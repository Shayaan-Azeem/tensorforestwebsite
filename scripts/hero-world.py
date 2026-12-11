"""Build the hero's all-forest imagery from the Dec 11 site by image quilting.

Only the site's real woods are kept. Paths, fields and everything outside the site are filled with patches
taken from those woods, matched to their surroundings, so the result has the real image's resolution, sun angle
and colour. The same patch copies are applied to the drone orthophoto, so the two stay registered.

  public/hero/core.jpg       satellite, site footprint (2048 x 1521), woods only
  public/hero/core-pink.jpg  drone orthophoto, same footprint, same patch copies
  public/hero/core-ndvi.jpg  NDVI colour map of core-pink
  public/hero/core-real.png  white where core.jpg is the real image (1 m per pixel)
  public/hero/world.jpg      core grown EXT metres outward at MPP metres per pixel
  public/hero/world.json     {mpp, ext, w, h}

Needs numpy, scipy, Pillow. Takes a few minutes.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public') + '/'
OUT = R + 'hero/'
W_M, H_M = 257.7, 191.4
MPP, EXT = 0.3, 240
rng = np.random.default_rng(4)


def quilt(layers, filled, fixed, cand_ok, P, O, n_cand=6000, n_try=1400, ds=4, feather=8, log=''):
    """Fill ~filled in every layer with the same P x P patch copies; patch origins must satisfy cand_ok.

    A patch is chosen by how well it matches what is already there, summed over all layers, with a penalty for
    patches used before (so no landmark tuft repeats everywhere). Its brightness is then shifted, per layer, to
    meet its surroundings, which removes the checkerboard that exposure differences would otherwise leave.
    """
    h, w = filled.shape
    ys, xs = np.nonzero(cand_ok[: h - P, : w - P])
    sel = rng.choice(len(ys), min(len(ys), n_cand), replace=False)
    cy, cx = ys[sel], xs[sel]
    small = [np.stack([L.src[y:y + P:ds, x:x + P:ds] for y, x in zip(cy, cx)]) for L in layers]
    used = np.zeros(len(cy), np.float32)
    print(log, 'candidates', len(cy), flush=True)
    step = P - O
    pos = [(y, x) for y in list(range(0, h - P, step)) + [h - P] for x in list(range(0, w - P, step)) + [w - P]]
    dist = ndimage.distance_transform_edt(~filled)
    pos.sort(key=lambda p: dist[min(h - 1, p[0] + P // 2), min(w - 1, p[1] + P // 2)])
    for n, (y, x) in enumerate(pos):
        f = filled[y:y + P, x:x + P]
        if f.all():
            continue
        pick = rng.choice(len(cy), min(n_try, len(cy)), replace=False)
        if f.any():
            m = f[::ds, ::ds][None, :, :, None]
            err = sum((((sm[pick] - L[y:y + P:ds, x:x + P:ds][None]) ** 2) * m).sum(axis=(1, 2, 3)) for sm, L in zip(small, layers))
            err = err / max(1, m.sum()) + used[pick] * 220
            best = pick[np.argsort(err)[rng.integers(0, 3)]]
        else:
            best = pick[np.argmin(used[pick])]
        used[best] += 1
        d = ndimage.distance_transform_edt(f)
        a = np.where(f, np.clip(1 - d / feather, 0, 1), 1.0)
        a = np.where(fixed[y:y + P, x:x + P], np.clip(1 - d / (feather / 2), 0, 1) * 0.8, a)[..., None]
        for L in layers:
            patch = L.src[cy[best]:cy[best] + P, cx[best]:cx[best] + P]
            if f.any():
                shift = (L[y:y + P, x:x + P][f].mean(axis=0) - patch[f].mean(axis=0))
                patch = patch + np.clip(shift, -30, 30)
            L[y:y + P, x:x + P] = L[y:y + P, x:x + P] * (1 - a) + patch * a
        filled[y:y + P, x:x + P] = True
        if n % 1000 == 0:
            print(log, n, len(pos), flush=True)


class Layer(np.ndarray):
    """float image that also remembers the untouched source the patches are copied from"""
    def __new__(cls, arr):
        o = np.asarray(arr, np.float32).copy().view(cls)
        o.src = np.asarray(arr, np.float32).copy()
        return o


def save(arr, name, q=82):
    Image.fromarray(np.clip(np.asarray(arr), 0, 255).astype(np.uint8)).save(OUT + name, quality=q, optimize=True, progressive=True)


# ---- core: the site footprint at full resolution, woods only -------------------------------------------------
sat = np.asarray(Image.open(R + 'models/dec11/sat.jpg').convert('RGB'))
pink = np.asarray(Image.open(R + 'hero/pink.jpg').convert('RGB'))
sh, sw = sat.shape[:2]
ppm = sw / W_M
mask = Image.open(R + 'hero/forest-mask.png').convert('L').resize((sw, sh), Image.BILINEAR)
forest = ndimage.gaussian_filter(np.asarray(mask).astype(np.float32), 1.0 * ppm) > 140
forest = ndimage.binary_opening(forest, iterations=int(2 * ppm))          # drop slivers
keep = ndimage.binary_erosion(forest, iterations=int(1.5 * ppm))          # stay clear of path and field fringes
lab, n = ndimage.label(keep)
sizes = ndimage.sum(keep, lab, range(1, n + 1))
keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > (12 * ppm) ** 2])  # drop islands under ~12 m across
print('real woods kept: %.1f%% of the site' % (keep.mean() * 100))

P = int(12 * ppm)
inner = ndimage.binary_erosion(keep, iterations=int(1 * ppm))
ok = ndimage.minimum_filter(inner.astype(np.uint8), size=P, origin=(-(P // 2), -(P // 2))) > 0
core, cpink = Layer(sat), Layer(pink)
quilt([core, cpink], keep.copy(), keep.copy(), ok, P, int(3.5 * ppm), ds=4, feather=int(1.2 * ppm), log='core')
save(core, 'core.jpg', 84)
save(cpink, 'core-pink.jpg', 80)
Image.fromarray((keep * 255).astype(np.uint8)).resize((round(W_M), round(H_M)), Image.BILINEAR).save(OUT + 'core-real.png')

# NDVI colour map, stretched with the real orthophoto's range so real tiles keep the colours they had
RAMP = [(0, '#2a1d14'), (0.25, '#5b4325'), (0.5, '#8a7a33'), (0.75, '#7fbf4a'), (1, '#c7f28b')]
def ramp(t):
    out = np.zeros(t.shape + (3,), np.float32)
    for (t0, c0), (t1, c1) in zip(RAMP, RAMP[1:]):
        a = np.array([int(c0[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        b = np.array([int(c1[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
        k = np.clip((t - t0) / (t1 - t0), 0, 1)[..., None]
        out = np.where(((t >= t0) & (t <= t1))[..., None], a + (b - a) * k, out)
    return out
nd = lambda im: (im[..., 0].astype(np.float32) - im[..., 2]) / (im[..., 0].astype(np.float32) + im[..., 2] + 1e-6)
lo, hi = np.percentile(nd(pink), [2, 98])
save(ramp(np.clip((nd(np.asarray(cpink)) - lo) / (hi - lo), 0, 1)), 'core-ndvi.jpg', 80)

# ---- world: the core grown outward at lower resolution --------------------------------------------------------
cw, ch = round(W_M / MPP), round(H_M / MPP)
small = np.asarray(Image.fromarray(np.clip(np.asarray(core), 0, 255).astype(np.uint8)).resize((cw, ch), Image.LANCZOS))
ww, wh = round((W_M + 2 * EXT) / MPP), round((H_M + 2 * EXT) / MPP)
o = round(EXT / MPP)
big = np.zeros((wh, ww, 3), np.float32)
big[o:o + ch, o:o + cw] = small
world = Layer(big)
filled = np.zeros((wh, ww), bool)
filled[o:o + ch, o:o + cw] = True
okw = np.zeros((wh, ww), bool)
okw[o:o + ch - 40, o:o + cw - 40] = True
quilt([world], filled, filled.copy(), okw, 40, 12, n_cand=9000, n_try=1500, ds=2, feather=6, log='world')
save(world, 'world.jpg', 78)
json.dump({'mpp': MPP, 'ext': EXT, 'w': ww, 'h': wh}, open(OUT + 'world.json', 'w'))
if len(sys.argv) > 1:
    Image.fromarray(np.clip(np.asarray(world), 0, 255).astype(np.uint8)).resize((ww // 3, wh // 3)).save(sys.argv[1])
print('done', ww, wh)
