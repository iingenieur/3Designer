"""Assemble the flat-plane V8 at crank angle theta, check clearances over a full turn, render.
usage: python3 assemble.py <part_dir> <out_prefix> [theta ...]
"""
import struct, sys, math, json, numpy as np
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection

PD, OUTP = sys.argv[1], sys.argv[2]
thetas = [float(t) for t in sys.argv[3:]] or [0.0]
dims = json.load(open(__file__.rsplit('/', 1)[0] + '/dims.json'))
D, PX, SIGN = dims['D'], dims['PX'], dims['SIGN']
r, L, ZC = D['r'], D['L'], 34.0
S45 = math.sqrt(0.5)
BANKS = {'R': (np.array([0, S45, S45]), np.array([0, S45, -S45]), +3.5),
         'L': (np.array([0, -S45, S45]), np.array([0, S45, S45]), -3.5)}   # axis a, lateral t, x offset
AXIS = np.array([0, 0, ZC])

def read(name):
    d = open(f"{PD}/fpv8-{name}.stl", 'rb').read(); n = struct.unpack('<I', d[80:84])[0]
    a = np.frombuffer(d[84:84 + n * 50], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
    return a['v'].reshape(-1, 3, 3).astype(float)
M = {k: read(k) for k in ['crank-half', 'rod', 'piston', 'bank', 'bulkhead', 'flywheel', 'base', 'wristpin']}

def rotx(t):
    c, s = math.cos(t), math.sin(t); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def frame(ex, ey, ez):  # columns = images of local x, y, z
    return np.column_stack([ex, ey, ez])
def tf(tri, R, t): return tri @ R.T + t

def pin_pos(i, th):
    s = SIGN[i]; return AXIS + rotx(th) @ np.array([0, s * r, 0]) + np.array([PX[i], 0, 0])
def piston_s(p, a, t):
    q = p - AXIS; return q @ a + math.sqrt(L * L - (q @ t) ** 2)

def assembly(th):
    parts = []
    R = rotx(th)
    parts.append((tf(M['crank-half'], R, AXIS), 'crank'))
    parts.append((tf(M['crank-half'], R @ rotx(math.pi), AXIS), 'crank'))
    fw = frame(np.array([0, 1, 0]), np.array([0, 0, 1]), np.array([-1, 0, 0]))
    parts.append((tf(M['flywheel'], rotx(th) @ fw, AXIS + np.array([-88, 0, 0])), 'fly'))
    bh = frame(np.array([0, 1, 0]), np.array([0, 0, 1]), np.array([1, 0, 0]))
    for x0 in (-81, 75): parts.append((tf(M['bulkhead'], bh, np.array([x0, 0, 4])), 'frame'))
    parts.append((M['base'], 'base'))
    for k, (a, t, xo) in BANKS.items():
        Rb = frame(np.array([1, 0, 0]) * (1 if k == 'R' else -1), np.cross(a, np.array([1, 0, 0]) * (1 if k == 'R' else -1)), a)
        parts.append((tf(M['bank'], Rb, AXIS + 40 * a), 'bank'))
        for i in range(4):
            p = pin_pos(i, th); s = piston_s(p, a, t); w = AXIS + s * a + np.array([PX[i] + xo, 0, 0])
            u = (w - p); u[0] = 0; u /= np.linalg.norm(u); v = np.cross(np.array([1, 0, 0]), u)
            parts.append((tf(M['rod'], frame(u, v, np.array([1, 0, 0])), p + np.array([xo - 3, 0, 0]) - np.array([0, 0, 0]) * 0), 'rod'))
            Rp = frame(np.array([1, 0, 0]), np.cross(-a, np.array([1, 0, 0])), -a)
            parts.append((tf(M['piston'], Rp, w + 13 * a), 'piston'))
    return parts

# fix rod x: rod local z 0..6 maps to world x from (PX+xo-3)..(PX+xo+3); p already has x = PX
# ---- clearance sweep
res = {'plate_hole_margin': 1e9, 'skirt_vs_crank': 1e9, 'rod_vs_other_piston': 1e9, 'crown_tdc': 0, 'crown_bdc': 1e9}
for deg in range(0, 360, 2):
    th = math.radians(deg)
    for k, (a, t, xo) in BANKS.items():
        for i in range(4):
            p = pin_pos(i, th); q = p - AXIS; s = piston_s(p, a, t)
            res['crown_tdc'] = max(res['crown_tdc'], s + 13); res['crown_bdc'] = min(res['crown_bdc'], s + 13)
            res['skirt_vs_crank'] = min(res['skirt_vs_crank'], (s - 7) - 23)
            # rod centreline lateral offset at the plate (radial 40..43), half-width 5.5 near the small end
            pa, pt = q @ a, q @ t
            for rad in (40, 43):
                if pa < rad < s:
                    e = pt * (s - rad) / (s - pa)
                    res['plate_hole_margin'] = min(res['plate_hole_margin'], 14.8 - (abs(e) + 5.5))
            # this rod's points (lateral e along the other bank's axis) must stay under 27 while near the crank
            res['rod_vs_other_piston'] = min(res['rod_vs_other_piston'], 27 - (abs(pt) + 11))
print(json.dumps({k: round(v, 2) for k, v in res.items()}))

# ---- shaking forces (per unit reciprocating mass * r * w^2), flat-plane vs cross-plane
def shaking(phases):
    out = []
    for deg in range(0, 360, 1):
        th = math.radians(deg); F = np.zeros(2)
        for ph in phases:
            for a_ang in (math.radians(45), math.radians(-45)):
                ang = th + math.radians(ph) - a_ang  # crank angle measured from this bank's axis
                lam = r / L
                acc = math.cos(ang) + lam * math.cos(2 * ang)   # primary + secondary
                F += acc * np.array([math.sin(a_ang), math.cos(a_ang)])
        out.append(F)
    out = np.array(out); return np.abs(out).max(0)
print('flat-plane  max |Fy|,|Fz| =', shaking([0, 180, 180, 0]).round(3))
print('cross-plane max |Fy|,|Fz| =', shaking([0, 90, 270, 180]).round(3))

COL = {'crank': (.62, .63, .66), 'fly': (.75, .2, .15), 'frame': (.25, .27, .3), 'base': (.85, .86, .88),
       'bank': (.8, .1, .08), 'rod': (.55, .56, .6), 'piston': (.8, .8, .82)}
light = np.array([.3, -.5, .8]); light /= np.linalg.norm(light)
for th in thetas:
    for tag, (el, az) in {'iso': (24, -55), 'front': (4, 180)}.items():
        fig = plt.figure(figsize=(9, 7), dpi=130); ax = fig.add_subplot(111, projection='3d')
        allv = []
        for tri, kind in assembly(math.radians(th)):
            if kind in __import__('os').environ.get('HIDE', '').split(','): continue
            n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            sh = np.clip(n @ light, 0, 1) * .65 + .35; c = COL[kind]
            ax.add_collection3d(Poly3DCollection(tri, facecolors=np.stack([c[0]*sh, c[1]*sh, c[2]*sh, np.ones_like(sh)], 1), edgecolor='none'))
            allv.append(tri.reshape(-1, 3))
        allv = np.concatenate(allv); mn, mx = allv.min(0), allv.max(0); cc = (mn + mx) / 2; rr = (mx - mn).max() / 2
        ax.set_xlim(cc[0]-rr, cc[0]+rr); ax.set_ylim(cc[1]-rr, cc[1]+rr); ax.set_zlim(cc[2]-rr, cc[2]+rr)
        ax.set_box_aspect((1, 1, 1)); ax.view_init(el, az); ax.set_axis_off(); fig.tight_layout()
        fig.savefig(f"{OUTP}-{int(th)}-{tag}.png"); plt.close(fig)
