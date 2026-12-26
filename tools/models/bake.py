"""Turns a raw TRELLIS.2 model into a fighter the game can pose (models/<name>.ccm).

    pip install trimesh xatlas fast-simplification scipy pillow numpy
    python tools/models/bake.py raw.glb vex            # reads tools/models/fighters.json for vex
    python tools/models/bake.py raw.glb vex --sheet s.jpg   # also draws front and side views on a grid, with the joints

TRELLIS paints its 60,000 triangles through thousands of tiny UV islands, so an ordinary simplifier stalls. As in
Hearthdeep's rebake.py, this ignores the old UVs: weld, simplify, unwrap again, and repaint each texel from the
nearest point of the original that faces the same way. Then, for this game:

  * every point is tied to one or two of 13 bones, from the joints given in fighters.json (front view, model units
    of its own height: x to the viewer's right, y up),
  * a second small texture marks what may change colour: red = coat, green = lit accents, blue = skin.

The file: 'CCM1', a u32 header length, a JSON header, then the arrays and the two WebP pictures it lists."""
import argparse, io, json, os, struct
import numpy as np, trimesh, xatlas, fast_simplification
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('name'); ap.add_argument('--sheet', default=''); ap.add_argument('--out', default='')
a = ap.parse_args()
C = {**json.load(open(f'{HERE}/fighters.json'))['_default'], **json.load(open(f'{HERE}/fighters.json')).get(a.name, {})}
rng = np.random.default_rng(7)

# ---- the original, stood up: feet on y = 0, height 1, facing +z
sc = trimesh.load(a.src, process=False)
hi = sc.to_geometry() if isinstance(sc, trimesh.Scene) else sc
mat = hi.visual.material
img = getattr(mat, 'baseColorTexture', None) or getattr(mat, 'image', None)
tex = np.asarray(img.convert('RGB'), dtype=np.float32)
V, F, UV = np.asarray(hi.vertices, float), np.asarray(hi.faces), np.asarray(hi.visual.uv, float)
t = np.radians(C['turn']); c, s = np.cos(t), np.sin(t)
V = np.stack([V[:, 0] * c + V[:, 2] * s, V[:, 1], -V[:, 0] * s + V[:, 2] * c], 1)
H = np.ptp(V[:, 1]); V = (V - [0, V[:, 1].min(), 0]) / H
feet = np.sort(V[V[:, 1] < 0.05][:, 0]); g = np.argmax(np.diff(feet))
V[:, 0] -= (np.median(feet[:g + 1]) + np.median(feet[g + 1:])) / 2
body = V[(V[:, 1] > 0.5) & (V[:, 1] < 0.7) & (abs(V[:, 0]) < 0.1)]
V[:, 2] -= (body[:, 2].min() + body[:, 2].max()) / 2

# ---- colour samples all over it
tri = V[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(fn, axis=1); fn /= ar[:, None] + 1e-12
n = 1500000; pick = rng.choice(len(F), n, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(n)), rng.random(n)
bc = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
sp = (tri[pick] * bc[:, :, None]).sum(1); suv = (UV[F[pick]] * bc[:, :, None]).sum(1); th, tw = tex.shape[:2]
scol = tex[np.clip((1 - suv[:, 1] % 1) * (th - 1), 0, th - 1).astype(int), np.clip(suv[:, 0] % 1 * (tw - 1), 0, tw - 1).astype(int)]
sn = fn[pick]; tree = cKDTree(sp)

# ---- low-poly
low = trimesh.Trimesh(V, F, process=False); low.merge_vertices(merge_tex=True, merge_norm=True)
lv, lf = fast_simplification.simplify(np.asarray(low.vertices, np.float32), np.asarray(low.faces), target_count=C['tris'], agg=5)
low = trimesh.Trimesh(lv, lf, process=True); parts = low.split(only_watertight=False)
if len(parts) > 1:
    tot = sum(p.area for p in parts); low = trimesh.util.concatenate([p for p in parts if p.area >= tot * C['keep']])
lv, lf = np.asarray(low.vertices, float), np.asarray(low.faces)
vn = np.asarray(trimesh.Trimesh(lv, lf, process=False).vertex_normals)

# ---- new atlas, repainted
T = C['tex']; atlas = xatlas.Atlas(); atlas.add_mesh(lv.astype(np.float32), lf.astype(np.uint32))
co = xatlas.ChartOptions(); co.max_iterations = 2
po = xatlas.PackOptions(); po.resolution = T; po.padding = 3; po.bilinear = True
atlas.generate(chart_options=co, pack_options=po); vmap, nf, nuv = atlas[0]; nv, nn = lv[vmap], vn[vmap]
out = np.zeros((T, T, 3), np.float32); pos = np.zeros((T, T, 3), np.float32); done = np.zeros((T, T), bool)
lt = nv[nf]; ln = np.cross(lt[:, 1] - lt[:, 0], lt[:, 2] - lt[:, 0]); ln /= np.linalg.norm(ln, axis=1, keepdims=True) + 1e-12
P, N, XY = [], [], []
for f in range(len(nf)):
    u = nuv[nf[f]] * T; mn = np.clip(np.floor(u.min(0)).astype(int) - 1, 0, T - 1); mx = np.clip(np.ceil(u.max(0)).astype(int) + 1, 0, T - 1)
    xs, ys = np.meshgrid(np.arange(mn[0], mx[0] + 1), np.arange(mn[1], mx[1] + 1)); q = np.stack([xs.ravel() + .5, ys.ravel() + .5], 1)
    d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
    if abs(d) < 1e-9: continue
    w0 = ((u[1, 1] - u[2, 1]) * (q[:, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (q[:, 1] - u[2, 1])) / d
    w1 = ((u[2, 1] - u[0, 1]) * (q[:, 0] - u[2, 0]) + (u[0, 0] - u[2, 0]) * (q[:, 1] - u[2, 1])) / d
    w = np.stack([w0, w1, 1 - w0 - w1], 1); ok = (w >= -0.35).all(1)
    if not ok.any(): continue
    w = np.clip(w[ok], 0, 1); w /= w.sum(1, keepdims=True)
    P.append((lt[f][None] * w[:, :, None]).sum(1)); N.append(np.repeat(ln[f][None], len(w), 0)); XY.append(q[ok].astype(int))
P, N, XY = np.concatenate(P), np.concatenate(N), np.concatenate(XY)
dist, idx = tree.query(P, k=6, workers=-1); agree = (sn[idx] * N[:, None]).sum(2)
best = idx[np.arange(len(P)), (dist / (dist[:, :1] + 1e-6) - 1 + np.where(agree > .1, 0, 4)).argmin(1)]
iy, ix = T - 1 - XY[:, 1], XY[:, 0]; out[iy, ix] = scol[best]; pos[iy, ix] = P; done[iy, ix] = True
near = ndimage.distance_transform_edt(~done, return_distances=False, return_indices=True); out, pos = out[near[0], near[1]], pos[near[0], near[1]]

if C['gain'] != 1 or C['lift']: out = out * C['gain'] + C['lift']  # for one painted too dark to read on a dark street
# ---- what may change colour: each rule is a hue band (degrees), least saturation and value, and a height band
hsv = np.asarray(Image.fromarray(out.clip(0, 255).astype(np.uint8)).convert('HSV')).astype(np.float32); hue, sat, val = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
def band(rules):
    m = np.zeros((T, T), np.float32)
    for r in rules:
        lo, hi_ = r['hue']; inb = (hue >= lo) & (hue <= hi_) if lo <= hi_ else (hue >= lo) | (hue <= hi_)
        k = inb & (sat >= r.get('sat', .3)) & (sat <= r.get('satMax', 1)) & (val >= r.get('val', 0)) & (val <= r.get('valMax', 1))
        y0, y1 = r.get('y', [0, 2]); k &= (pos[..., 1] >= y0) & (pos[..., 1] <= y1) & (abs(pos[..., 0]) <= r.get('x', 9))
        m = np.maximum(m, k)
    return ndimage.gaussian_filter(ndimage.median_filter(m, 3), .7)
glow = band(C['glow'])
# TRELLIS paints light as darkness: visors, eyes and lit trim come out black or grey. 'lit' boxes put them back: every
# texel inside the box (x, y, z ranges, model units) that passes its colour test is painted white-hot and marked lit
for r in C['lit']:
    k = np.ones((T, T), bool)
    for ax_, key in enumerate('xyz'):
        if key in r: q = pos[..., ax_]; k &= ((abs(q) if key == 'x' and not r.get('side') else q) >= r[key][0]) & ((abs(q) if key == 'x' and not r.get('side') else q) <= r[key][1])
    k &= (val <= r.get('valMax', 1)) & (val >= r.get('val', 0)) & (sat >= r.get('sat', 0)) & (sat <= r.get('satMax', 1))
    if 'hue' in r: k &= (hue >= r['hue'][0]) & (hue <= r['hue'][1])
    if 'disc' in r:  # round lenses, one each side: a dark rim with a lit middle, crisp however the paint came out
        rr = np.hypot(abs(pos[..., 0]) - r['disc'][0], pos[..., 1] - r['disc'][1]); 
        if r.get('rim') != 'none': out[k & (rr < r['disc'][2] * 1.42)] = r.get('rim', [30, 24, 34])
        k &= rr < r['disc'][2]
    k = ndimage.binary_closing(k, iterations=2); out[k] = out[k] if r.get('paint') == 'keep' else r.get('paint', [235, 235, 235]); glow = np.maximum(glow, ndimage.gaussian_filter(k.astype(np.float32), .7)) if r.get('glow', 1) else glow
coat = band(C['coat']) * (1 - glow); skin = band(C['skin']) * (1 - glow) * (1 - coat)
mask = (np.stack([coat, glow, skin], -1) * 255).clip(0, 255).astype(np.uint8)
lum = out @ [.2126, .7152, .0722]; coatL = float((lum * coat).sum() / max(coat.sum(), 1) / 255) if coat.sum() > 50 else .3

# ---- bones: joints in the front view, for the viewer's right (+x: the model's left arm) and left
J = C['joints']; Z = C['z']
def pt(k, sgn):
    x, y = J[k + ('L' if sgn > 0 else 'R')] if k + ('L' if sgn > 0 else 'R') in J else J[k]
    return np.array([sgn * abs(x), y, Z.get(k, 0)])
B = [('hips', [0, J['hip'][1], 0], [0, J['waist'], 0]), ('chest', [0, J['waist'], 0], [0, J['shoulder'][1], 0]), ('head', [0, J['neck'], Z.get('neck', 0)], [0, 1, Z.get('neck', 0)])]
for tag, sg in (('F', -1), ('B', 1)):  # the model's right side is the one nearer the camera when it faces right
    B += [('armU' + tag, pt('shoulder', sg), pt('elbow', sg)), ('armL' + tag, pt('elbow', sg), pt('fist', sg))]
for tag, sg in (('F', -1), ('B', 1)):
    B += [('thigh' + tag, pt('hip', sg), pt('knee', sg)), ('shin' + tag, pt('knee', sg), pt('ankle', sg)), ('foot' + tag, pt('ankle', sg), pt('ankle', sg) + [0, -.05, .1])]
ID = {b[0]: i for i, b in enumerate(B)}; A0 = np.array([b[1] for b in B], float); A1 = np.array([b[2] for b in B], float)

# weights, by hand-made rules rather than plain distance: an arm is whatever is joined to a fist without passing the
# shoulder line, a leg whatever hangs below the hip on its own side
smooth = lambda lo, hi_, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - lo) / max(hi_ - lo, 1e-6), 0, 1))
m = len(lv); b0 = np.zeros(m, int); b1 = np.zeros(m, int); w1 = np.zeros(m)
nbr = [[] for _ in range(m)]
for f in lf:
    for e in range(3): nbr[f[e]].append(f[(e + 1) % 3]); nbr[f[(e + 1) % 3]].append(f[e])
arm = np.zeros(m, int)
for sg in (-1, 1):
    sh, el, fi = pt('shoulder', sg), pt('elbow', sg), pt('fist', sg); ax2 = (el - sh)[:2]; ax2 /= np.linalg.norm(ax2)
    line = C['armLine']  # how far past the shoulder joint, along the arm, the arm starts
    along = (lv[:, :2] - sh[:2]) @ ax2
    segd = np.full(m, 9.)
    for p, q in ((sh, el), (el, fi)):
        d2 = (q - p)[:2]; tt = np.clip(((lv[:, :2] - p[:2]) @ d2) / (d2 @ d2), 0, 1.6 if q is fi else 1); segd = np.minimum(segd, np.linalg.norm(lv[:, :2] - p[:2] - tt[:, None] * d2, axis=1))
    can = (lv[:, 0] * sg > C['armIn']) & (along > line) & (segd < C['armR'])
    can &= ~((lv[:, 1] < el[1] - .04) & (lv[:, 0] * sg < abs(fi[0]) - C['handR']))  # beside the hand is a thigh, not more arm
    st = list(np.where(can & (np.linalg.norm(lv[:, :2] - fi[:2], axis=1) < .07))[0]); seen = set(st)
    while st:
        v = st.pop(); arm[v] = sg
        for q in nbr[v]:
            if q not in seen and can[q]: seen.add(q); st.append(q)
    # a hem or a pocket that happened to be beside the fist isn't joined to the upper arm: give it back
    left = set(np.where(arm == sg)[0])
    while left:
        st = [left.pop()]; piece = list(st)
        while st:
            for q in nbr[st.pop()]:
                if q in left: left.discard(q); st.append(q); piece.append(q)
        if min(along[v] for v in piece) > np.linalg.norm((el - sh)[:2]): arm[piece] = 0
# islands the arm cut off from the body (a thumb, a spike on a bracer) go with the arm, or they'd be left behind as spikes
comp = np.full(m, -1); sizes = []
for v0 in range(m):
    if arm[v0] or comp[v0] >= 0: continue
    st = [v0]; comp[v0] = len(sizes); k = 0
    while st:
        v = st.pop(); k += 1
        for q in nbr[v]:
            if not arm[q] and comp[q] < 0: comp[q] = len(sizes); st.append(q)
    sizes.append(k)
body_id = int(np.argmax(sizes))
for ci, k in enumerate(sizes):
    vs = np.where(comp == ci)[0]
    if ci != body_id and k < 150 and any(arm[q] for v in vs for q in nbr[v]): arm[vs] = -1 if lv[vs, 0].mean() < 0 else 1
for i, p in enumerate(lv):
    if arm[i]:
        sg = arm[i]; tag = 'F' if sg < 0 else 'B'; sh, el, fi = pt('shoulder', sg), pt('elbow', sg), pt('fist', sg)
        u = (el - sh)[:2]; u /= np.linalg.norm(u); v = (fi - el)[:2]; v /= np.linalg.norm(v); mid = u + v; mid /= np.linalg.norm(mid)
        e = smooth(-C['softE'], C['softE'], (p[:2] - el[:2]) @ mid); s0 = smooth(C['armLine'], C['armLine'] + C['softS'], (p[:2] - sh[:2]) @ u)
        if s0 < 1: b0[i], b1[i], w1[i] = ID['chest'], ID['armU' + tag], s0
        else: b0[i], b1[i], w1[i] = ID['armU' + tag], ID['armL' + tag], e
        continue
    x, y, z = p
    if y > J['neck'] - C['softN'] and (abs(x) < C['headR'] or (y > C['headY'][0] and abs(x) < C['headY'][1])):  # headY: above this, wider still (horns, hats)
        b0[i], b1[i], w1[i] = ID['chest'], ID['head'], smooth(C['headZ'], C['headZ'] + .04, z) if C['headZ'] > -1 else smooth(J['neck'] - C['softN'], J['neck'] + C['softN'], y); continue
    hy = J['hip'][1]
    if y < hy + C['softH']:
        tag = 'F' if x < 0 else 'B'; kn, an = J['knee'][1], J['ankle'][1]
        if y > hy - C['softH']: b0[i], b1[i], w1[i] = ID['hips'], ID['thigh' + tag], (1 - smooth(hy - C['softH'], hy + C['softH'], y)) * smooth(0, .025, abs(x))
        elif y > (kn + an) / 2: b0[i], b1[i], w1[i] = ID['thigh' + tag], ID['shin' + tag], 1 - smooth(kn - .04, kn + .04, y)
        else: b0[i], b1[i], w1[i] = ID['shin' + tag], ID['foot' + tag], 1 - smooth(an - .025, an + .025, y)
        # cloth hanging clear of the leg (a coat's skirt, a cape) mostly keeps with the hips and sways a little with the stride
        sg = -1 if x < 0 else 1; ha, ka, aa = pt('hip', sg), pt('knee', sg), pt('ankle', sg); lo_, hi__ = (ka, ha) if y > ka[1] else (aa, ka)
        cx = lo_ + (hi__ - lo_) * np.clip((y - lo_[1]) / (hi__[1] - lo_[1]), 0, 1); far = np.hypot(x - cx[0], z - cx[2])
        cl = smooth(C['legR'], C['legR'] * 1.35, far) if y > C['hem'] else 0
        if cl > .5: b0[i], b1[i], w1[i] = ID['hips'], ID['thigh' + tag], .3 * (1 - smooth(hy - .1, hy + C['softH'], y))
        continue
    b0[i], b1[i], w1[i] = ID['hips'], ID['chest'], smooth(J['waist'] - .05, J['waist'] + .05, y)
hipish = {ID[k] for k in ID if k[:4] in ('hips', 'thig', 'shin', 'foot')}; armish = {ID[k] for k in ID if k.startswith('arm')}
seams = sum(1 for v in range(m) for q in nbr[v] if arm[v] and b0[q] in hipish) // 2
if seams > 0: print(f'  ! {seams} edges join an arm to a leg or hip: they will stretch. Look at the sheet; armR, handR and armIn narrow the arm')
# where a sleeve touched the coat, TRELLIS joined them, and a raised arm would pull a sheet of cloth along. Snip every
# triangle that spans the two anywhere but at the shoulder itself
grip = np.where(arm != 0, w1 * np.isin(b1, list(armish)) + (1 - w1) * np.isin(b0, list(armish)), 0.)
fa = arm[lf]; span_ = (fa != 0).any(1) & (fa == 0).any(1); drop = np.zeros(len(lf), bool)
for fi_ in np.where(span_)[0]:
    vs = lf[fi_]; drop[fi_] = max(grip[v] for v in vs) > .55
if drop.sum(): print(f'  snipped {int(drop.sum())} triangles between arms and body')
# the cut leaves the armpit open on both sides. Follow each side's new edge and close it with a fan, in the cloth's own colour
open_ = lambda fs: {(int(p), int(q)) for f in fs for p, q in ((f[0], f[1]), (f[1], f[2]), (f[2], f[0]))}
now = open_(lf[~drop]); was = open_(lf); cut = [(p, q) for p, q in now if (q, p) not in now and (q, p) in was]
side = lambda e: arm[e[0]] != 0 and arm[e[1]] != 0  # an edge with one end on each belongs with the body: it is at the soft shoulder
nf = nf[~drop]; b0, b1, w1 = b0[vmap], b1[vmap], w1[vmap]
first = np.full(m, -1); first[vmap[::-1]] = np.arange(len(vmap))[::-1]
texel = lambda q: (T - 1 - np.clip((q[1] * T).astype(int), 0, T - 1), np.clip((q[0] * T).astype(int), 0, T - 1))
link = {}
for p, q in cut: link.setdefault(p, []).append((p, q)); link.setdefault(q, []).append((p, q))
seen, addV, addN, addU, addB, addF, caps = set(), [], [], [], [], [], 0
for e0 in cut:
    if e0 in seen: continue
    seen.add(e0); st = [e0]; ring = [e0]
    while st:
        for v in st.pop():
            for e in link[v]:
                if e not in seen and side(e) == side(e0): seen.add(e); st.append(e); ring.append(e)
    if len(ring) < 2: continue
    ends = {}  # where the run of edges stops short of a loop (at the shoulder), join its ends
    for p, q in ring: ends[p] = ends.get(p, 0) - 1; ends[q] = ends.get(q, 0) + 1
    outs, ins = [v for v in ends for _ in range(max(0, ends[v]))], [v for v in ends for _ in range(max(0, -ends[v]))]
    for v in outs: k = min(ins, key=lambda u: np.linalg.norm(lv[u] - lv[v])); ins.remove(k); ring.append((v, k))
    vs = list(dict.fromkeys(v for e in ring for v in e)); fs_ = first[vs]; c = lv[vs].mean(0)
    cols = np.array([out[texel(nuv[i])] for i in fs_]); lit_ = np.array([glow[texel(nuv[i])] for i in fs_])
    pick_ = fs_[(np.abs(cols - np.median(cols, 0)).sum(1) + lit_ * 999).argmin()]; mid_ = fs_[np.linalg.norm(lv[vs] - c, axis=1).argmin()]
    tri_ = np.array([[lv[q], lv[p], c] for p, q in ring]); nm = np.cross(tri_[:, 1] - tri_[:, 0], tri_[:, 2] - tri_[:, 0]).sum(0); nm /= np.linalg.norm(nm) + 1e-9
    base = len(nv) + len(addV); at = {v: base + i for i, v in enumerate(vs)}
    for v, i in zip(vs, fs_): addV.append(lv[v]); addB.append((b0[i], b1[i], w1[i]))
    addV.append(c); addB.append((b0[mid_], b1[mid_], w1[mid_])); addN += [nm] * (len(vs) + 1); addU += [nuv[pick_]] * (len(vs) + 1)
    addF += [[at[q], at[p], base + len(vs)] for p, q in ring]; caps += 1
if caps:
    nv, nn, nuv, nf = np.concatenate([nv, addV]), np.concatenate([nn, addN]), np.concatenate([nuv, addU]), np.concatenate([nf, np.array(addF, nf.dtype)])
    b0, b1, w1 = np.concatenate([b0, [q[0] for q in addB]]), np.concatenate([b1, [q[1] for q in addB]]), np.concatenate([w1, [q[2] for q in addB]])
    print(f'  closed {caps} openings with {len(addF)} triangles')

# ---- write. The game's fighters face +x: (x, y, z) -> (z, y, -x)
tog = lambda q: np.stack([q[:, 2], q[:, 1], -q[:, 0]], 1)
gv, gn = tog(nv), tog(nn); span = float(abs(gv).max())
arrs = {'pos': (gv / span * 32767).round().astype('<i2'), 'nor': (gn * 127).round().astype('i1'), 'uv': (np.clip(nuv, 0, 1) * 65535).round().astype('<u2'),
        'bone': np.stack([b0, b1, (w1 * 255).round().astype(int), 0 * b0], 1).astype('u1'), 'idx': nf.astype('<u2')}
arrs['nor'] = np.concatenate([arrs['nor'], np.zeros((len(gn), 1), 'i1')], 1); arrs['pos'] = np.concatenate([arrs['pos'], np.zeros((len(gv), 1), '<i2')], 1)
def webp(im, q): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
blobs = {k: v.tobytes() for k, v in arrs.items()}
blobs['map'] = webp(Image.fromarray(out.clip(0, 255).astype(np.uint8)), 84); blobs['mask'] = webp(Image.fromarray(mask).resize((T // 2, T // 2), Image.BOX), 70)
head = {'name': a.name, 'verts': len(nv), 'tris': len(nf), 'span': round(span, 5), 'coatL': round(coatL, 4), 'bones': [[b[0], *[round(float(v), 4) for v in tog(np.array([b[1], b[2]], float)).ravel()]] for b in B], 'parts': {}}
off = 0
for k, v in blobs.items(): head['parts'][k] = [off, len(v)]; off += len(v) + (-len(v) % 4)
hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4)
dst = a.out or f'{HERE}/../../models/{a.name}.ccm'; os.makedirs(os.path.dirname(dst), exist_ok=True)
with open(dst, 'wb') as fo:
    fo.write(b'CCM1' + struct.pack('<I', len(hj)) + hj)
    for v in blobs.values(): fo.write(v + b'\0' * (-len(v) % 4))
print(f"{a.name}: {len(F)} -> {len(nf)} triangles, {len(nv)} points, {os.path.getsize(dst) / 1024:.0f} KB (map {len(blobs['map']) / 1024:.0f}); arm points {int((arm < 0).sum())}/{int((arm > 0).sum())}; coat {coat.mean():.2f} glow {glow.mean():.3f} skin {skin.mean():.2f} coatL {coatL:.2f}")

if a.sheet:  # front, side and back as shaded point clouds; the front again coloured by bone; joints on top
    S = 760; ims = []
    hue_of = np.array([[90, 90, 90], [200, 200, 60], [240, 240, 240], [255, 60, 60], [255, 170, 60], [60, 90, 255], [60, 200, 255], [200, 60, 200], [255, 140, 255], [120, 40, 120], [40, 160, 60], [140, 255, 140], [20, 90, 30]], float)
    lowtree = cKDTree(lv); sb0 = np.empty(m, int); sb1 = np.empty(m, int); sw = np.empty(m); k_ = len(vmap); sb0[vmap], sb1[vmap], sw[vmap] = b0[:k_], b1[:k_], w1[:k_]
    _, nr = lowtree.query(sp[:500000]); bcol = hue_of[sb0[nr]] * (1 - sw[nr])[:, None] + hue_of[sb1[nr]] * sw[nr][:, None]
    for view, col in (('front', scol[:500000]), ('front', bcol), ('side', scol[:500000]), ('back', scol[:500000])):
        q, nrm = sp[:500000], sn[:500000]
        X, D, L = {'front': (q[:, 0], q[:, 2], nrm[:, 2]), 'side': (-q[:, 2], q[:, 0], nrm[:, 0]), 'back': (-q[:, 0], -q[:, 2], -nrm[:, 2])}[view]
        px, py = (S / 2 + X * S * .9).astype(int), (S * .96 - q[:, 1] * S * .92).astype(int); ok = (L > 0) & (px > 0) & (px < S - 1) & (py > 0) & (py < S - 1); o = np.argsort(D[ok])
        im = np.full((S, S, 3), 40, np.uint8); c2 = (col[ok][o] * (.45 + .55 * L[ok][o])[:, None]).clip(0, 255).astype(np.uint8)
        for dx in (0, 1):
            for dy in (0, 1): im[py[ok][o] + dy - 1, px[ok][o] + dx - 1] = c2
        im = Image.fromarray(im); dr = ImageDraw.Draw(im)
        for k in range(0, 11):
            yy = S * .96 - k / 10 * S * .92; dr.line([0, yy, S, yy], fill=(90, 90, 90)); dr.text((2, yy - 11), f'{k / 10:.1f}', fill='white')
            for sg in (-1, 1): xx = S / 2 + sg * k / 10 * S * .9; dr.line([xx, S - 8, xx, S], fill='white')
        if view == 'front':
            for k in range(-4, 5): xx = S / 2 + k / 10 * S * .9; dr.line([xx, 0, xx, S], fill=(70, 70, 70)); dr.text((xx + 2, 0), f'{k / 10:.1f}', fill='white')
            for i, b in enumerate(B): p0, p1 = [(S / 2 + v[0] * S * .9, S * .96 - v[1] * S * .92) for v in (A0[i], A1[i])]; dr.line([p0, p1], fill='yellow', width=2); dr.ellipse([p0[0] - 4, p0[1] - 4, p0[0] + 4, p0[1] + 4], outline='red', width=2)
        ims.append(im)
    ims.append(Image.fromarray(out.clip(0, 255).astype(np.uint8)).resize((S // 2, S // 2))); ims.append(Image.fromarray(mask).resize((S // 2, S // 2)))
    sh = Image.new('RGB', (S * 4 + S // 2, S)); [sh.paste(im, (i * S, 0)) for i, im in enumerate(ims[:4])]; sh.paste(ims[4], (S * 4, 0)); sh.paste(ims[5], (S * 4, S // 2)); sh.save(a.sheet, quality=88)
