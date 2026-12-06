# Clearance sweep (YZ section; X slabs of both banks overlap) and shaking forces/couples for V6 vs V8.
import math, numpy as np
r, L = 14, 48
def check(HA, PH, xo=3.5):
    a = {+1: np.array([math.sin(math.radians(HA)), math.cos(math.radians(HA))]), -1: np.array([-math.sin(math.radians(HA)), math.cos(math.radians(HA))])}
    t = {k: np.array([v[1], -v[0]]) for k, v in a.items()}
    worst = dict(rod_vs_other_piston=1e9, piston_vs_piston=1e9, skirt_vs_crank=1e9, plate_hole=1e9)
    for deg in range(0, 360, 2):
        for ph in PH:
            th = math.radians(deg + ph); p = r * np.array([math.cos(th), math.sin(th)])
            S = {}
            for k in (1, -1):
                S[k] = p @ a[k] + math.sqrt(L * L - (p @ t[k]) ** 2)
                worst['skirt_vs_crank'] = min(worst['skirt_vs_crank'], S[k] - 7 - 23)
                e = (p @ t[k]) * (S[k] - 40) / (S[k] - p @ a[k]) if S[k] > 40 else 0
                worst['plate_hole'] = min(worst['plate_hole'], 14.8 - abs(e) - 5.5)
            for k in (1, -1):
                o = -k; w = S[k] * a[k]
                # rod points (with half-width 11 near the pin, 5.5 near the wrist) vs the other piston body
                for u in np.linspace(0, 1, 25):
                    q = p + u * (w - p); hw = 11 * (1 - u) + 5.5 * u
                    ax_, lat = q @ a[o], abs(q @ t[o])
                    if S[o] - 7 - hw < ax_ < S[o] + 13 + hw:
                        worst['rod_vs_other_piston'] = min(worst['rod_vs_other_piston'], lat - 14.5 - hw)
                # piston k body corners vs piston o body (sample the skirt rim)
                for sgn in (-1, 1):
                    for along in (S[k] - 7, S[k] + 13):
                        q = along * a[k] + sgn * 14.5 * t[k]
                        ax_, lat = q @ a[o], abs(q @ t[o])
                        if S[o] - 7 < ax_ < S[o] + 13:
                            worst['piston_vs_piston'] = min(worst['piston_vs_piston'], lat - 14.5)
    return {k: round(v, 2) for k, v in worst.items()}
def shaking(HA, PH, XS):
    lam = r / L; Fm = np.zeros(2); Mm = np.zeros(2)
    for deg in range(360):
        F = np.zeros(2); M = np.zeros(2)
        for ph, x in zip(PH, XS):
            for k in (1, -1):
                ang_b = k * math.radians(HA); ang = math.radians(deg + ph) - ang_b
                acc = math.cos(ang) + lam * math.cos(2 * ang)
                f = acc * np.array([math.sin(ang_b), math.cos(ang_b)]); F += f; M += x * f
        Fm = np.maximum(Fm, abs(F)); Mm = np.maximum(Mm, abs(M))
    return Fm.round(3), (Mm / 34).round(3)
print('V6 120 clear', check(60, [0, 120, 240]))
print('V6 120 force (y,z), couple/pitch', shaking(60, [0, 120, 240], [-34, 0, 34]))
print('V8 flat force, couple/pitch', shaking(45, [0, 180, 180, 0], [-51, -17, 17, 51]))
print('V8 cross force, couple/pitch', shaking(45, [0, 90, 270, 180], [-51, -17, 17, 51]))
