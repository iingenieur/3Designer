# Flat-12 (180-deg V12) clearance sweep and shaking forces/couples.
import math, numpy as np
r, L = 7.1, 32
PH = [0, 120, 240, 240, 120, 0]; XS = [-70, -42, -14, 14, 42, 70]
a = {1: np.array([1.0, 0.0]), -1: np.array([-1.0, 0.0])}; t = {1: np.array([0.0, -1.0]), -1: np.array([0.0, 1.0])}
WEB_R = math.hypot(14.1 + 1, 9) - (7 - 7 / math.sqrt(2))   # rounded web corner radius from the axis (approx.)
BIG_R = r + math.hypot(10, 3)   # split rod: cap ears reach 10 mm sideways, 3 mm along the rod
worst = dict(skirt_vs_crank=1e9, plate_hole=1e9, crown_tdc=0, crown_bdc=1e9)
for deg in range(0, 360, 2):
    for ph in PH:
        th = math.radians(deg + ph); p = r * np.array([math.cos(th), math.sin(th)])
        for k in (1, -1):
            s = p @ a[k] + math.sqrt(L * L - (p @ t[k]) ** 2)
            worst['crown_tdc'] = max(worst['crown_tdc'], s + 10); worst['crown_bdc'] = min(worst['crown_bdc'], s + 10)
            worst['skirt_vs_crank'] = min(worst['skirt_vs_crank'], (s - 6) - max(WEB_R, BIG_R))
            for rad in (28, 30.5):
                if p @ a[k] < rad < s:
                    e = (p @ t[k]) * (s - rad) / (s - p @ a[k])
                    worst['plate_hole'] = min(worst['plate_hole'], 11.8 - abs(e) - 4.5)
print({k: round(v, 2) for k, v in worst.items()}, 'web radius', round(WEB_R, 1))
lam = r / L; Fm = np.zeros(2); Mm = np.zeros(2)
for deg in range(360):
    F = np.zeros(2); M = np.zeros(2)
    for ph, x in zip(PH, XS):
        for k in (1, -1):
            ang_b = math.radians(90 * k); ang = math.radians(deg + ph) - ang_b
            f = (math.cos(ang) + lam * math.cos(2 * ang)) * np.array([math.sin(ang_b), math.cos(ang_b)])
            F += f; M += x * f
    Fm = np.maximum(Fm, abs(F)); Mm = np.maximum(Mm, abs(M))
print('flat-12 force', Fm.round(4), 'couple/pitch', (Mm / 28).round(4))
