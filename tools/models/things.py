"""Turns a raw TRELLIS.2 model into a weapon, a machine or a beast (models/<name>.ccm). Fighters have their own, bake.py.

    python tools/models/things.py raw.glb katana --sheet s.jpg        # reads tools/models/things.json for katana

Same idea as bake.py: weld, simplify, unwrap again, and repaint each texel from the nearest point of the original that
faces the same way. What differs is how the thing is stood up and what moves:

  turn, tilt, roll   degrees about the upright, the sideways and the toward-you line, in that order, applied to the raw
                     model so that it faces +x with y up. A weapon points along +x with its back edge up
  size               'height': 1 unit is its height, its lowest point at y = 0. 'long': the same, but 1 unit is
                     its length along x (vehicles). 'length', for a weapon: its length along x, measured from the butt end
  grip               for a weapon: the point (x, y, z, in those units, from its butt end) the hand closes on, moved to 0
  sat, gain, lift    less or more colour, brighter or darker, for one that TRELLIS painted off its concept art
  bones              what moves: a list of {id, of, a, b, box (or several), soft}. A point starts on the first bone. Each later bone
                     takes, from the bone it hangs 'of', the points inside its box, blending in over 'soft' along a -> b.
                     With "cut": 1 it is cut free instead, for a part that turns or slides (a box may be a 'disc': x, y, radius).
                     A triangle comes along when all three corners are inside
  lit, coat          colour rules as in fighters.json: what glows (k: how much; paint or dye: in what colour), and what the
                     game may recolour

The file is the same CCM1 the fighters use, with "thing": 1 in its header."""
import argparse, io, json, os, struct
import numpy as np, trimesh, xatlas, fast_simplification
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('name'); ap.add_argument('--sheet', default=''); ap.add_argument('--out', default=''); ap.add_argument('--look', action='store_true', help='only draw the sheet')
a = ap.parse_args(); A = json.load(open(f'{HERE}/things.json')); C = {**A['_default'], **A.get(a.name, {})}; rng = np.random.default_rng(7)

# ---- the original, stood up
sc = trimesh.load(a.src, process=False); hi = sc.to_geometry() if isinstance(sc, trimesh.Scene) else sc
mat = hi.visual.material; img = getattr(mat, 'baseColorTexture', None) or getattr(mat, 'image', None)
tex = np.asarray(img.convert('RGB'), dtype=np.float32); V, F, UV = np.asarray(hi.vertices, float), np.asarray(hi.faces), np.asarray(hi.visual.uv, float)
def rot(ax, deg):
    c, s = np.cos(np.radians(deg)), np.sin(np.radians(deg)); m = np.eye(3); i, j = [(1, 2), (2, 0), (0, 1)][ax]; m[i, i] = m[j, j] = c; m[i, j], m[j, i] = -s, s; return m
V = V @ (rot(2, C['roll']) @ rot(0, C['tilt']) @ rot(1, C['turn'])).T
if C.get('straighten'):  # lay its long axis exactly along x
    for _ in range(3):
        q = V - V.mean(0); w, e = np.linalg.eigh(np.cov(q[:: max(1, len(q) // 20000)].T)); d = e[:, 2] * np.sign(e[0, 2])
        V = V @ rot(2, -np.degrees(np.arctan2(d[1], d[0]))).T; V = V @ rot(1, np.degrees(np.arctan2(d[2], np.hypot(d[0], d[1])))).T
lo, up = V.min(0), V.max(0)
if C['size'] == 'height': V = (V - [(lo[0] + up[0]) / 2, lo[1], (lo[2] + up[2]) / 2]) / (up[1] - lo[1])
elif C['size'] == 'long': V = (V - [(lo[0] + up[0]) / 2, lo[1], (lo[2] + up[2]) / 2]) / (up[0] - lo[0])
else: V = (V - [lo[0], (lo[1] + up[1]) / 2, (lo[2] + up[2]) / 2]) / (up[0] - lo[0])
G = list(C['grip'])
for i in (1, 2):  # 'auto': the middle of the handle where the fist closes, however far off the middle a blade puts it
    if G[i] == 'auto': q = V[abs(V[:, 0] - G[0]) < .03][:, i]; G[i] = float(q.min() + q.max()) / 2
V = (V - np.array(G, float)) * ([1, 1, C['thick']] if C['size'] == 'long' else [1, C['thick'], C['thick']])

# ---- colour samples all over it
tri = V[F]; fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(fn, axis=1); fn /= ar[:, None] + 1e-12
n = 1200000; pick = rng.choice(len(F), n, p=ar / ar.sum()); r1, r2 = np.sqrt(rng.random(n)), rng.random(n); bc = np.stack([1 - r1, r1 * (1 - r2), r1 * r2], 1)
sp = (tri[pick] * bc[:, :, None]).sum(1); suv = (UV[F[pick]] * bc[:, :, None]).sum(1); th, tw = tex.shape[:2]
scol = tex[np.clip((1 - suv[:, 1] % 1) * (th - 1), 0, th - 1).astype(int), np.clip(suv[:, 0] % 1 * (tw - 1), 0, tw - 1).astype(int)]; sn = fn[pick]

def views(col, extra=None):
    S = 620; q, nr, ims = sp[:400000], sn[:400000], []; c0 = (q.min(0) + q.max(0)) / 2; k = S * .9 / np.ptp(q, 0).max()
    for nm, X, Y, D, L in (('from the right (+z)', q[:, 0], q[:, 1], q[:, 2], nr[:, 2]), ('from the front (+x)', -q[:, 2], q[:, 1], q[:, 0], nr[:, 0]), ('from above', q[:, 0], -q[:, 2], q[:, 1], nr[:, 1]), ('from the left (-z)', -q[:, 0], q[:, 1], -q[:, 2], -nr[:, 2])):
        ax = {'from the right (+z)': (0, 1, 1), 'from the front (+x)': (2, 1, -1), 'from above': (0, 2, 1), 'from the left (-z)': (0, 1, -1)}[nm]
        cx = c0[ax[0]] * ax[2]; cy = c0[ax[1]] * (-1 if ax[1] == 2 else 1)
        px, py = (S / 2 + (X - cx) * k).astype(int), (S / 2 - (Y - cy) * k).astype(int); ok = (L > 0) & (px > 0) & (px < S - 1) & (py > 0) & (py < S - 1); o = np.argsort(D[ok]); im = np.full((S, S, 3), 42, np.uint8)
        c2 = (col[:400000][ok][o] * (.5 + .5 * L[ok][o])[:, None]).clip(0, 255).astype(np.uint8)
        for dx in (0, 1):
            for dy in (0, 1): im[py[ok][o] + dy - 1, px[ok][o] + dx - 1] = c2
        im = Image.fromarray(im); dr = ImageDraw.Draw(im); dr.text((4, 4), nm, fill='white')
        for t in np.arange(-20, 20.1) * (.1 if np.ptp(q, 0).max() < 1.6 else .5):
            t = round(float(t), 1); x_, y_ = S / 2 + (t * ax[2] - cx) * k, S / 2 - (t * (-1 if ax[1] == 2 else 1) - cy) * k
            if 0 < x_ < S: dr.line([x_, 0, x_, S], fill=(74, 74, 84)); dr.text((x_ + 2, S - 13), f'{t:g}', fill='white')
            if 0 < y_ < S: dr.line([0, y_, S, y_], fill=(74, 74, 84)); dr.text((2, y_ + 1), f'{t:g}', fill='white')
        if extra and ax[0] != 0 or extra and ax[1] == 1:
            for b in extra:
                p0, p1 = [(S / 2 + (v[ax[0]] * ax[2] - cx) * k, S / 2 - (v[ax[1]] - cy) * k) for v in (b[1], b[2])]; dr.line([p0, p1], fill='yellow', width=2); dr.ellipse([p0[0] - 4, p0[1] - 4, p0[0] + 4, p0[1] + 4], outline='red', width=2)
        ims.append(im)
    s = Image.new('RGB', (S * 4, S)); [s.paste(im, (i * S, 0)) for i, im in enumerate(ims)]; return s
if a.look: views(scol).save(a.sheet, quality=88); print(a.name, 'span', np.round(V.min(0), 3), np.round(V.max(0), 3)); raise SystemExit
tree = cKDTree(sp)

# ---- low-poly
low = trimesh.Trimesh(V, F, process=False); low.merge_vertices(merge_tex=True, merge_norm=True)
lv, lf = fast_simplification.simplify(np.asarray(low.vertices, np.float32), np.asarray(low.faces), target_count=C['tris'], agg=5)
low = trimesh.Trimesh(lv, lf, process=True); parts = low.split(only_watertight=False)
if len(parts) > 1: tot = sum(p.area for p in parts); low = trimesh.util.concatenate([p for p in parts if p.area >= tot * C['keep']])
lv, lf = np.asarray(low.vertices, float), np.asarray(low.faces); vn = np.asarray(trimesh.Trimesh(lv, lf, process=False).vertex_normals)

# ---- parts that are cut free ("cut": 1): wheels, forks, a turret's head. Each triangle goes wholly to one part, so nothing
# stretches however far the part turns or slides
def inside(p, bx):
    k = np.ones(len(p), bool)
    for ax, key in enumerate('xyz'):
        if key in bx: k &= (p[:, ax] >= bx[key][0]) & (p[:, ax] <= bx[key][1])
    if 'disc' in bx: k &= np.hypot(p[:, 0] - bx['disc'][0], p[:, 1] - bx['disc'][1]) <= bx['disc'][2]
    return k
anywhere = lambda p, b: np.any([inside(p, bx) for bx in (b['box'] if isinstance(b['box'], list) else [b['box']])], 0)
cut_of = np.zeros(len(lv), int)
for i, b in enumerate(C['bones']):
    if not b.get('cut'): continue
    mine = anywhere(lv, b)[lf].all(1) & (cut_of[lf].max(1) == 0); vs = np.unique(lf[mine]); new = np.full(len(lv), -1); new[vs] = len(lv) + np.arange(len(vs))
    lf = lf.copy(); lf[mine] = new[lf[mine]]; lv, vn, cut_of = np.concatenate([lv, lv[vs]]), np.concatenate([vn, vn[vs]]), np.concatenate([cut_of, np.full(len(vs), i)])
if cut_of.any(): used, inv = np.unique(lf, return_inverse=True); lf = inv.reshape(lf.shape); lv, vn, cut_of = lv[used], vn[used], cut_of[used]

# ---- new atlas, repainted
T = C['tex']; atlas = xatlas.Atlas(); atlas.add_mesh(lv.astype(np.float32), lf.astype(np.uint32)); co = xatlas.ChartOptions(); co.max_iterations = 2
po = xatlas.PackOptions(); po.resolution = T; po.padding = 3 if T > 256 else 2; po.bilinear = True; atlas.generate(chart_options=co, pack_options=po); vmap, nf, nuv = atlas[0]; nv, nn = lv[vmap], vn[vmap]
out = np.zeros((T, T, 3), np.float32); pos = np.zeros((T, T, 3), np.float32); done = np.zeros((T, T), bool)
lt = nv[nf]; ln = np.cross(lt[:, 1] - lt[:, 0], lt[:, 2] - lt[:, 0]); ln /= np.linalg.norm(ln, axis=1, keepdims=True) + 1e-12; P, N, XY, IN = [], [], [], []
for f in range(len(nf)):
    u = nuv[nf[f]] * T; mn = np.clip(np.floor(u.min(0)).astype(int) - 1, 0, T - 1); mx = np.clip(np.ceil(u.max(0)).astype(int) + 1, 0, T - 1)
    xs, ys = np.meshgrid(np.arange(mn[0], mx[0] + 1), np.arange(mn[1], mx[1] + 1)); q = np.stack([xs.ravel() + .5, ys.ravel() + .5], 1)
    d = (u[1, 1] - u[2, 1]) * (u[0, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (u[0, 1] - u[2, 1])
    if abs(d) < 1e-9: continue
    w0 = ((u[1, 1] - u[2, 1]) * (q[:, 0] - u[2, 0]) + (u[2, 0] - u[1, 0]) * (q[:, 1] - u[2, 1])) / d; w1_ = ((u[2, 1] - u[0, 1]) * (q[:, 0] - u[2, 0]) + (u[0, 0] - u[2, 0]) * (q[:, 1] - u[2, 1])) / d
    w = np.stack([w0, w1_, 1 - w0 - w1_], 1); ok = (w >= -0.35).all(1)
    if not ok.any(): continue
    IN.append((w[ok] >= -1e-6).all(1)); w = np.clip(w[ok], 0, 1); w /= w.sum(1, keepdims=True); P.append((lt[f][None] * w[:, :, None]).sum(1)); N.append(np.repeat(ln[f][None], len(w), 0)); XY.append(q[ok].astype(int))
late = np.argsort(np.concatenate(IN), kind='stable')  # the spill past a triangle's edge goes down first, so it never covers its neighbour
P, N, XY = np.concatenate(P)[late], np.concatenate(N)[late], np.concatenate(XY)[late]; dist, idx = tree.query(P, k=6, workers=-1); agree = (sn[idx] * N[:, None]).sum(2)
best = idx[np.arange(len(P)), (dist / (dist[:, :1] + 1e-6) - 1 + np.where(agree > .1, 0, 4)).argmin(1)]
iy, ix = T - 1 - XY[:, 1], XY[:, 0]; out[iy, ix] = scol[best]; pos[iy, ix] = P; done[iy, ix] = True
near = ndimage.distance_transform_edt(~done, return_distances=False, return_indices=True); out, pos = out[near[0], near[1]], pos[near[0], near[1]]
if C['sat'] != 1: grey = (out @ [.3, .59, .11])[..., None]; out = grey + (out - grey) * C['sat']
if C['gain'] != 1 or C['lift']: out = out * C['gain'] + C['lift']

# ---- what glows (its own painted colour, or 'paint'), what may be dyed
hsv = np.asarray(Image.fromarray(out.clip(0, 255).astype(np.uint8)).convert('HSV')).astype(np.float32); hue, sat, val = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
def rule(r):
    k = np.ones((T, T), bool)
    if 'hue' in r: l, h = r['hue']; k &= (hue >= l) & (hue <= h) if l <= h else (hue >= l) | (hue <= h)
    k &= (sat >= r.get('sat', 0)) & (sat <= r.get('satMax', 1)) & (val >= r.get('val', 0)) & (val <= r.get('valMax', 1))
    if 'oval' in r: cy, cz, ry, rz = r['oval']; k &= ((pos[..., 1] - cy) / ry) ** 2 + ((pos[..., 2] - cz) / rz) ** 2 < 1  # a crisp window
    for i, key in enumerate('xyz'):
        if key + 'Bars' in r: p_, w_ = r[key + 'Bars']; k &= (pos[..., i] % p_) < w_  # slats: every p_, w_ thick
        if key in r: q = abs(pos[..., i]) if key == 'z' and not r.get('side') else pos[..., i]; k &= (q >= r[key][0]) & (q <= r[key][1])
    return k
glow = np.zeros((T, T), np.float32); coat = np.zeros((T, T), np.float32)
for r in C['lit']:
    k = rule(r); k = ndimage.binary_closing(k, iterations=1) if r.get('close', 1) else k
    if 'paint' in r: out[k] = r['paint']
    if 'dye' in r and k.any(): l_ = out[k] @ [.3, .59, .11]; out[k] = np.array(r['dye'], np.float32) * np.clip(l_ / l_.mean(), .45, 1.35)[:, None]  # a new colour, the same shading
    glow = np.maximum(glow, ndimage.gaussian_filter(k.astype(np.float32), .6) * r.get('k', 1))
for r in C['coat']: coat = np.maximum(coat, ndimage.gaussian_filter(ndimage.median_filter(rule(r).astype(np.float32), 3), .7))
coat *= 1 - glow; mask = (np.stack([coat, glow, 0 * glow], -1) * 255).clip(0, 255).astype(np.uint8); lum = out @ [.2126, .7152, .0722]; coatL = float((lum * coat).sum() / max(coat.sum(), 1) / 255) if coat.sum() > 50 else .3

# ---- what moves
B = [(b['id'], np.array(b['a'], float), np.array(b['b'], float)) for b in C['bones']]; ID = {b[0]: i for i, b in enumerate(B)}; m = len(lv); b0, b1, w1 = np.zeros(m, int), np.zeros(m, int), np.zeros(m)
smooth = lambda x: (lambda q: q * q * (3 - 2 * q))(np.clip(x, 0, 1))
for i, b in enumerate(C['bones']):
    if not i: continue
    if b.get('cut'): b0[cut_of == i], b1[cut_of == i], w1[cut_of == i] = i, i, 0; continue
    of = ID[b['of']]; d = B[i][2] - B[i][1]; d /= np.linalg.norm(d); s = b.get('soft', .03); al = (lv - B[i][1]) @ np.array(b.get('along', d), float); on = np.ones(m, bool)
    on &= anywhere(lv, b) & (cut_of == 0)
    full = np.where(w1 > .5, b1, b0); on &= (full == of) & (al > -s); w = smooth((al + s) / (2 * s))
    on &= w > w1 * (b1 != of)  # never undo a blend already made nearer the joint
    b0[on], b1[on], w1[on] = of, i, w[on]
b0, b1, w1 = b0[vmap], b1[vmap], w1[vmap]

# ---- write
span = float(abs(nv).max()); arrs = {'pos': np.concatenate([(nv / span * 32767).round().astype('<i2'), np.zeros((len(nv), 1), '<i2')], 1), 'nor': np.concatenate([(nn * 127).round().astype('i1'), np.zeros((len(nn), 1), 'i1')], 1),
        'uv': (np.clip(nuv, 0, 1) * 65535).round().astype('<u2'), 'bone': np.stack([b0, b1, (w1 * 255).round().astype(int), 0 * b0], 1).astype('u1'), 'idx': nf.astype('<u2')}
def webp(im, q): b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6); return b.getvalue()
blobs = {k: v.tobytes() for k, v in arrs.items()}; blobs['map'] = webp(Image.fromarray(out.clip(0, 255).astype(np.uint8)), 84); blobs['mask'] = webp(Image.fromarray(mask).resize((T // 2, T // 2), Image.BOX), 70)
head = {'name': a.name, 'thing': 1, 'reach': round(float(nv[:, 0].max()), 4), 'verts': len(nv), 'tris': len(nf), 'span': round(span, 5), 'coatL': round(coatL, 4), 'bones': [[b[0], *[round(float(v), 4) for v in (*b[1], *b[2])]] for b in B], 'parts': {}}; off = 0
for k, v in blobs.items(): head['parts'][k] = [off, len(v)]; off += len(v) + (-len(v) % 4)
hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4); dst = a.out or f'{HERE}/../../models/{a.name}.ccm'
with open(dst, 'wb') as fo:
    fo.write(b'CCM1' + struct.pack('<I', len(hj)) + hj)
    for v in blobs.values(): fo.write(v + b'\0' * (-len(v) % 4))
print(f"{a.name}: {len(F)} -> {len(nf)} triangles, {len(nv)} points, {os.path.getsize(dst) / 1024:.0f} KB; glow {glow.mean():.3f} coat {coat.mean():.2f}; from {np.round(nv.min(0), 2)} to {np.round(nv.max(0), 2)}")
if a.sheet:
    pal = np.array([[150, 150, 150], [255, 80, 80], [80, 200, 255], [255, 200, 60], [120, 255, 120], [220, 100, 255], [255, 140, 40], [60, 90, 255], [255, 255, 255], [40, 170, 90], [200, 60, 140], [120, 90, 40], [0, 220, 200]], float)
    t0 = cKDTree(nv); _, nr = t0.query(sp[:400000]); bcol = pal[b0[nr]] * (1 - w1[nr])[:, None] + pal[b1[nr]] * w1[nr][:, None]
    s1 = views(scol); s2 = views(np.concatenate([bcol, scol[400000:]]), B) if len(B) > 1 else None; s = Image.new('RGB', (s1.width + 620, s1.height * (2 if s2 else 1))); s.paste(s1, (0, 0)); s.paste(Image.fromarray(out.clip(0, 255).astype(np.uint8)).resize((310, 310)), (s1.width, 0)); s.paste(Image.fromarray(mask).resize((310, 310)), (s1.width + 310, 0))
    if s2: s.paste(s2, (0, s1.height))
    s.save(a.sheet, quality=88)
