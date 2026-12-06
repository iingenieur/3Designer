"""Flat-plane V8 (Ferrari F154-style, 1/3 scale) parts for 3Designer.
Global frame: crank axis along X at z = ZC, banks at +-45 deg from vertical in the YZ plane, base top at z = 4.
"""
import json, os, sys
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def save(name, params, feats):
    json.dump({"version": 1, "units": "mm", "parameters": params, "features": feats},
              open(os.path.join(OUT, f"fpv8-{name}.3d.json"), "w"), ensure_ascii=False, indent=1)
def F(fid, name, typ, **kw):
    d = {"id": fid, "type": typ, "name": name}; d.update(kw); return d

# ---- shared dimensions (also used by assemble.py)
D = dict(r=14, L=48, pinD=12, jD=12, J=10, W=5, PN=14, pitch=34, rodT=6, bore=29, sleeveID=29.6, wall=1.5,
         d0=40, sleeveH=38, pistonH=20, pinFromCrown=13, wpD=4)
JX = [-68, -34, 0, 34, 68]; PX = [-51, -17, 17, 51]; SIGN = [1, -1, -1, 1]   # flat-plane: 0,180,180,0
FRONT_END, REAR_END = -91.5, 84

# ---- crank half (crank axis on X at z=0, throws in +-Y, lower half cut away -> flat bottom; print 2, glue)
cf = []
cf.append(F("journals", "메인 저널 + 앞뒤 축", "cylinder", radius="jD/2", height=REAR_END - FRONT_END,
            transform={"rotation": [0, 90, 0], "position": [FRONT_END, 0, 0]}))
for i, (x, s) in enumerate(zip(PX, SIGN)):
    cf.append(F(f"pin{i+1}", f"크랭크 핀 {i+1} ({'+' if s>0 else '−'}Y)", "cylinder", radius="pinD/2", height="PN + 2",
                transform={"rotation": [0, 90, 0], "position": [f"{x} - PN/2 - 1", f"{s}*r", 0]}))
    for k, side in enumerate((-1, 1)):
        x0 = f"{x} - PN/2 - W" if side < 0 else f"{x} + PN/2"
        cf.append(F(f"web{i+1}{'ab'[k]}", f"크랭크 암 {i+1}{'ab'[k]} (평형추 포함)", "extrude", plane="YZ", height="W",
                    profile={"kind": "rect", "width": "2*r + 14", "height": 22, "cornerRadius": 8},
                    transform={"position": [x0, f"{s}*1", 0]}))
cf.append(F("half", "아래 절반 자르기 (평평한 바닥)", "box", size=[300, 100, 30], op="cut", transform={"position": [0, 0, -30]}))
for i, (x, s) in enumerate(zip(PX, SIGN)):
    cf.append(F(f"dowel{i+1}", f"맞춤 핀 구멍 {i+1} (1.75 필라멘트)", "cylinder", radius=1.0, height=4, op="cut",
                transform={"position": [f"{x} - PN/2 - W/2", f"{-s}*12", 0]}))
save("crank-half", D, cf)

# ---- connecting rod (flat, big end at origin, small end at +X)
save("rod", {"L": 48, "T": 6, "bigR": 11, "bigHole": 12.5, "smallR": 5.5, "smallHole": 4.4, "shank": 7}, [
    F("big", "큰 끝", "cylinder", radius="bigR", height="T"),
    F("shank", "몸통", "box", size=["L", "shank", "T"], transform={"position": ["L/2", 0, 0]}),
    F("small", "작은 끝", "cylinder", radius="smallR", height="T", transform={"position": ["L", 0, 0]}),
    F("bigbore", "크랭크 핀 구멍", "cylinder", radius="bigHole/2", height="T", op="cut"),
    F("smallbore", "피스톤 핀 구멍", "cylinder", radius="smallHole/2", height="T", op="cut", transform={"position": ["L", 0, 0]}),
])

# ---- piston (crown down on the bed; rod slot open at the top; wrist pin along X)
save("piston", {"D": 29, "H": 20, "crown": 6, "slotW": 7, "pinZ": 13, "pinHole": 4.1}, [
    F("body", "피스톤", "cylinder", radius="D/2", height="H"),
    F("slot", "커넥팅로드 홈", "box", size=["slotW", "D + 2", "H - crown"], op="cut", transform={"position": [0, 0, "crown"]}),
    F("pinhole", "피스톤 핀 구멍", "cylinder", radius="pinHole/2", height="D + 2", op="cut",
      transform={"rotation": [0, 90, 0], "position": ["-(D+2)/2", 0, "pinZ"]}),
])
save("wristpin", {"d": 4, "len": 27}, [F("pin", "피스톤 핀", "cylinder", radius="d/2", height="len")])

# ---- cylinder bank (plate on the bed, 4 sleeves standing up; same file for both banks, left bank is rotated 180 about Z)
bf = [F("plate", "뱅크 판", "box", size=[162, 40, 3])]
for i, x in enumerate(PX):
    bf.append(F(f"sleeve{i+1}", f"실린더 {i+1}", "cylinder", radius="sleeveID/2 + wall", height="H",
                transform={"position": [f"{x} + 3.5", 0, 0]}))
for i, x in enumerate(PX):
    bf.append(F(f"bore{i+1}", f"보어 {i+1}", "cylinder", radius="sleeveID/2", height="H", op="cut",
                transform={"position": [f"{x} + 3.5", 0, 0]}))
save("bank", {"sleeveID": 29.6, "wall": 1.5, "H": 38}, bf)

# ---- bulkhead (printed flat; local x = global Y, local y = height above base top, thickness along local z)
c45 = 0.70710678
bh = [F("foot", "발", "box", size=[80, 8, "T"], transform={"position": [0, 4, 0]}),
      F("post", "기둥", "box", size=[28, "AX", "T"], transform={"position": [0, "AX/2", 0]}),
      F("hub", "베어링 보스", "cylinder", radius=12, height="T", transform={"position": [0, "AX", 0]})]
for s, nm in ((1, "오른쪽"), (-1, "왼쪽")):
    cx, cy = s * 37 * c45, f"AX + {37 * c45:.4f}"
    bh.append(F(f"arm_{nm}", f"뱅크 받침 ({nm})", "box", size=[40, 6, "T"],
                transform={"rotation": [0, 0, -45 * s], "position": [round(cx, 4), cy, 0]}))
    bh.append(F(f"strut_{nm}", f"받침 지지대 ({nm})", "box", size=[10, 34, "T"],
                transform={"rotation": [0, 0, -45 * s], "position": [round(s * 18 * c45, 4), f"AX + {18 * c45:.4f}", 0]}))
    bh.append(F(f"brace_{nm}", f"발 보강 ({nm})", "box", size=[8, 44, "T"],
                transform={"rotation": [0, 0, -25 * s], "position": [s * 30, 22, 0]}))
bh.append(F("bearing", "크랭크 축 구멍", "cylinder", radius="hole/2", height="T", op="cut", transform={"position": [0, "AX", 0]}))
bh.append(F("trimfoot", "발 아래 정리", "box", size=[120, 20, "T"], op="cut", transform={"position": [0, -10, 0]}))
save("bulkhead", {"T": 6, "AX": 30, "hole": 12.5}, bh)

# ---- flywheel + servo coupling (bore for the crank stub on the bottom, recess for the round servo horn on top)
save("flywheel", {"D": 44, "T": 6, "bore": 12.2, "boreDepth": 3.5, "horn": 21, "hornDepth": 2.5}, [
    F("disc", "플라이휠", "cylinder", radius="D/2", height="T"),
    F("bore", "크랭크 축 구멍", "cylinder", radius="bore/2", height="boreDepth", op="cut"),
    F("horn", "서보 혼 자리", "cylinder", radius="horn/2", height="hornDepth", op="cut", transform={"position": [0, 0, "T - hornDepth"]}),
    F("holes", "경량 구멍", "cylinder", radius=3.5, height="T", op="cut",
      pattern={"pattern": "circular", "count": 6, "diameter": 32, "startAngle": 0}),
])

# ---- base with servo bracket (continuous-rotation MG996R-size servo; shaft on the crank axis)
save("base", {"ZC": 34, "brX": -112, "bodyL": 40.7, "bodyW": 20, "shaftFromEnd": 10.2, "holeSpan": 49.5, "holeGap": 10, "holeD": 4.2}, [
    F("plate", "받침판", "box", size=[230, 100, 4], transform={"position": [-15, 0, 0]}),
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
    F("mark_f", "앞 베어링판 자리", "box", size=[6.6, 82, 1], op="cut", transform={"position": [-78, 0, 3]}),
    F("mark_r", "뒤 베어링판 자리", "box", size=[6.6, 82, 1], op="cut", transform={"position": [78, 0, 3]}),
])
json.dump(dict(D=D, JX=JX, PX=PX, SIGN=SIGN), open(os.path.join(OUT, "dims.json"), "w"))
print("ok")
