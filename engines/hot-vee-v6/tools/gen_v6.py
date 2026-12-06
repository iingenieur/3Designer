"""120-degree 'hot-vee' V6 (Ferrari F163 / 296 GTB style, 88x82 mm -> 1/3 scale) parts for 3Designer.
Global frame: crank axis along X at z = ZC (= 4 + AX), banks at +-60 deg from vertical in the YZ plane.
Crank is modular: per throw a pin cheek + a hole cheek (printed flat), hex links between throws, two end shafts.
"""
import json, os, sys, shutil
OUT, V8 = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
def save(name, params, feats):
    json.dump({"version": 1, "units": "mm", "parameters": params, "features": feats},
              open(os.path.join(OUT, f"hv6-{name}.3d.json"), "w"), ensure_ascii=False, indent=1)
def F(fid, name, typ, **kw):
    d = {"id": fid, "type": typ, "name": name}; d.update(kw); return d

# reused unchanged from the flat-plane V8 (same 1/3 bore x stroke)
for p in ("piston", "rod", "wristpin", "flywheel"):
    shutil.copy(os.path.join(V8, f"fpv8-{p}.3d.json"), os.path.join(OUT, f"hv6-{p}.3d.json"))

HA = 60                       # half bank angle (120 deg vee)
PX = [-34, 0, 34]             # crank pin centres
CR = dict(r=14, W=5, PN=14, pinD=12, hexAF=10, hexClear=0.4, webW=42, webH=22)

# ---- crank cheek with pin (web flat on the bed, pin standing up through the gap and the other cheek)
save("cheek-pin", CR, [
    F("web", "크랭크 암", "extrude", plane="XY", height="W",
      profile={"kind": "rect", "width": "webW", "height": "webH", "cornerRadius": 8}, transform={"position": [1, 0, 0]}),
    F("pin", "크랭크 핀", "cylinder", radius="pinD/2", height="W + PN + W", transform={"position": ["r", 0, 0]}),
    F("hex", "육각 저널 구멍 (꼭짓점이 핀 쪽)", "extrude", plane="XY", height="W", op="cut",
      profile={"kind": "polygon", "sides": 6, "radius": "(hexAF + hexClear)/2/cos(30)"}),
    F("mark", "위상 표시 홈", "box", size=[3, 1.2, 1], op="cut", transform={"position": ["-r - 2", 0, "W - 1"]}),
])
# ---- crank cheek with pin hole (glued onto the pin after the rods are on)
save("cheek-hole", CR, [
    F("web", "크랭크 암", "extrude", plane="XY", height="W",
      profile={"kind": "rect", "width": "webW", "height": "webH", "cornerRadius": 8}, transform={"position": [1, 0, 0]}),
    F("pinhole", "크랭크 핀 구멍", "cylinder", radius="pinD/2 + 0.1", height="W", op="cut", transform={"position": ["r", 0, 0]}),
    F("hex", "육각 저널 구멍 (꼭짓점이 핀 쪽)", "extrude", plane="XY", height="W", op="cut",
      profile={"kind": "polygon", "sides": 6, "radius": "(hexAF + hexClear)/2/cos(30)"}),
])
# ---- hex link (journal between two throws), printed lying on a flat face
save("hex-link", {"hexAF": 10, "len": 20}, [
    F("bar", "육각 연결 저널", "extrude", plane="YZ", height="len",
      profile={"kind": "polygon", "sides": 6, "radius": "hexAF/2/cos(30)"}, transform={"rotation": [30, 0, 0], "position": [0, 0, "hexAF/2"]}),
])
# ---- end shaft: hex into the outer cheek, round part runs in the bearing plate (front one carries the flywheel)
save("end-shaft", {"hexAF": 10, "W": 5, "d": 12, "len": 18.5}, [
    F("hex", "육각 끝", "extrude", plane="XY", height="W", profile={"kind": "polygon", "sides": 6, "radius": "hexAF/2/cos(30)"}),
    F("round", "베어링 축", "cylinder", radius="d/2", height="len", transform={"position": [0, 0, "W"]}),
])

# ---- cylinder bank: 3 sleeves (same file both banks; left bank turned 180 about its axis)
bf = [F("plate", "뱅크 판", "box", size=[108, 40, 3])]
for i, x in enumerate(PX):
    bf.append(F(f"sleeve{i+1}", f"실린더 {i+1}", "cylinder", radius="sleeveID/2 + wall", height="H", transform={"position": [f"{x} + 3.5", 0, 0]}))
for i, x in enumerate(PX):
    bf.append(F(f"bore{i+1}", f"보어 {i+1}", "cylinder", radius="sleeveID/2", height="H", op="cut", transform={"position": [f"{x} + 3.5", 0, 0]}))
save("bank", {"sleeveID": 29.6, "wall": 1.5, "H": 38}, bf)

# ---- bearing plate (printed flat; local x = global Y, local y = height above base top)
import math
sa, ca = math.sin(math.radians(HA)), math.cos(math.radians(HA))
bh = [F("foot", "발", "box", size=[96, 8, "T"], transform={"position": [0, 4, 0]}),
      F("post", "기둥", "box", size=[28, "AX", "T"], transform={"position": [0, "AX/2", 0]}),
      F("hub", "베어링 보스", "cylinder", radius=12, height="T", transform={"position": [0, "AX", 0]})]
for s, nm in ((1, "오른쪽"), (-1, "왼쪽")):
    bh.append(F(f"arm_{nm}", f"뱅크 받침 ({nm})", "box", size=[40, 6, "T"],
                transform={"rotation": [0, 0, -HA * s], "position": [round(s * 37 * sa, 4), f"AX + {37 * ca:.4f}", 0]}))
    bh.append(F(f"strut_{nm}", f"받침 지지대 ({nm})", "box", size=[10, 34, "T"],
                transform={"rotation": [0, 0, -HA * s], "position": [round(s * 18 * sa, 4), f"AX + {18 * ca:.4f}", 0]}))
    # brace from the foot end up to the low end of the arm
    lo = (s * (37 * sa + 20 * ca), 30 + 37 * ca - 20 * sa)
    fx, fy = s * 40, 4
    L = math.hypot(lo[0] - fx, lo[1] - fy); ang = math.degrees(math.atan2(lo[0] - fx, lo[1] - fy))
    bh.append(F(f"brace_{nm}", f"발 보강 ({nm})", "box", size=[8, round(L + 6, 2), "T"],
                transform={"rotation": [0, 0, round(-ang, 3)], "position": [round((lo[0] + fx) / 2, 3), round((lo[1] + fy) / 2 - 3, 3), 0]}))
bh.append(F("bearing", "크랭크 축 구멍", "cylinder", radius="hole/2", height="T", op="cut", transform={"position": [0, "AX", 0]}))
bh.append(F("trimfoot", "발 아래 정리", "box", size=[140, 20, "T"], op="cut", transform={"position": [0, -10, 0]}))
save("bulkhead", {"T": 6, "AX": 30, "hole": 12.5}, bh)

# ---- base with servo bracket
save("base", {"ZC": 34, "brX": -85, "bodyL": 40.7, "bodyW": 20, "shaftFromEnd": 10.2, "holeSpan": 49.5, "holeGap": 10, "holeD": 4.2}, [
    F("plate", "받침판", "box", size=[160, 160, 4], transform={"position": [-16, 0, 0]}),
    F("bracket", "서보 브래킷", "box", size=[4, 60, 80], transform={"position": ["brX", 0, 0]}),
    F("gusset", "브래킷 보강", "box", size=[16, 6, 30], transform={"position": ["brX + 10", 27, 0]}),
    F("gusset2", "브래킷 보강 2", "box", size=[16, 6, 30], transform={"position": ["brX + 10", -27, 0]}),
    F("cutout", "서보 몸통 구멍", "box", size=[8, "bodyW + 0.6", "bodyL + 0.6"], op="cut",
      transform={"position": ["brX", 0, "ZC - shaftFromEnd - 0.3"]}),
    F("screw1", "서보 나사 구멍", "cylinder", radius="holeD/2", height=10, op="cut",
      transform={"rotation": [0, 90, 0], "position": ["brX - 5", "-holeGap/2", "ZC - shaftFromEnd + bodyL/2 - holeSpan/2"]},
      pattern={"pattern": "linear", "count": 2, "spacing": "holeGap", "direction": "Y"}),
    F("screw2", "서보 나사 구멍 (위)", "cylinder", radius="holeD/2", height=10, op="cut",
      transform={"rotation": [0, 90, 0], "position": ["brX - 5", "-holeGap/2", "ZC - shaftFromEnd + bodyL/2 + holeSpan/2"]},
      pattern={"pattern": "linear", "count": 2, "spacing": "holeGap", "direction": "Y"}),
    F("mark_f", "앞 베어링판 자리", "box", size=[6.6, 98, 1], op="cut", transform={"position": [-51, 0, 3]}),
    F("mark_r", "뒤 베어링판 자리", "box", size=[6.6, 98, 1], op="cut", transform={"position": [51, 0, 3]}),
])
print("ok")
