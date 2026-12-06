"""Ferrari 312T 'flat-12' (Tipo 015: 180-deg V12, 80 x 49.6 mm, 112 mm rods) at 1/3.5 scale, for 3Designer.
Global frame: crank axis along X at z = ZC = 28, banks horizontal (+Y right, -Y left), base top z = 4.
Crank: 3 two-throw segments (axis = local Z, printed standing with tree supports) joined by hex pegs.
Pin phases like an inline-6: 0,120,240,240,120,0 (front to rear).
"""
import json, os, sys, math
OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True)
def save(name, params, feats):
    json.dump({"version": 1, "units": "mm", "parameters": params, "features": feats},
              open(os.path.join(OUT, f"f12-{name}.3d.json"), "w"), ensure_ascii=False, indent=1)
def F(fid, name, typ, **kw):
    d = {"id": fid, "type": typ, "name": name}; d.update(kw); return d

CR = dict(r=7.1, jD=10, pinD=10, W=5, PN=12, webW=28.2, webH=18, pegAF=5, sockAF=5.4, sockDepth=4.5)

def throw(tag, z_pin, phi):
    """pin + two webs for one throw, crank axis = local Z, pin direction at angle phi from +X."""
    c, s = math.cos(math.radians(phi)), math.sin(math.radians(phi))
    out = [F(f"pin{tag}", f"크랭크 핀 {tag} ({phi}°)", "cylinder", radius="pinD/2", height="PN + 2",
             transform={"position": [round(7.1 * c, 4), round(7.1 * s, 4), z_pin - 7]})]
    for k, z0 in (("a", z_pin - 6 - 5), ("b", z_pin + 6)):
        out.append(F(f"web{tag}{k}", f"크랭크 암 {tag}{k}", "extrude", plane="XY", height="W",
                     profile={"kind": "rect", "width": "webW", "height": "webH", "cornerRadius": 7},
                     transform={"rotation": [0, 0, phi], "position": [round(c, 4), round(s, 4), z0]}))
    return out

def hexprism(fid, name, af, z0, h, op="add"):
    return F(fid, name, "extrude", plane="XY", height=h, op=op, profile={"kind": "polygon", "sides": 6, "radius": f"{af}/2/cos(30)"},
             transform={"position": [0, 0, z0]})

# end segment: z=0 is the outer stub end (flywheel / rear end), pins at z 29.5 and 57.5, joint at z 71.5 with a hex peg on top
def end_segment(name, phases, label):
    f = [F("journal", "저널 + 끝 축", "cylinder", radius="jD/2", height=71.5)]
    f += throw("1", 29.5, phases[0]) + throw("2", 57.5, phases[1])
    f.append(hexprism("peg", "육각 맞춤 핀", "pegAF", 71.5, 4))
    save(name, CR, f)
end_segment("crank-front", (0, 120), "앞")
end_segment("crank-rear", (0, 240), "뒤")     # mirrored in the assembly -> (0, 120) seen from the front
# middle segment: z=0 at the front joint, pins at 14 and 42 (both 240), sockets at both ends
mid = [F("journal", "저널", "cylinder", radius="jD/2", height=56)]
mid += throw("1", 14, 240) + throw("2", 42, 240)
mid.append(hexprism("sockA", "육각 구멍 (아래)", "sockAF", 0, "sockDepth", op="cut"))
mid.append(hexprism("sockB", "육각 구멍 (위)", "sockAF", "56 - sockDepth", "sockDepth", op="cut"))
save("crank-mid", CR, mid)

# connecting rod / piston / wrist pin (scaled Tipo 015)
# split connecting rod (cap + body, two M2 x 6 screws) so it can go onto the one-piece crank pins
RODP = {"L": 32, "T": 5, "bigR": 8.5, "bigHole": 10.5, "smallR": 4.5, "smallHole": 3.9, "shank": 6,
        "earW": 20, "earT": 3, "screwY": 8.6, "tapD": 1.8, "clearD": 2.3}
save("rod", RODP, [
    F("big", "큰 끝", "cylinder", radius="bigR", height="T"),
    F("ear", "캡 맞댐 귀", "box", size=["earT", "earW", "T"], transform={"position": ["earT/2", 0, 0]}),
    F("shank", "몸통", "box", size=["L", "shank", "T"], transform={"position": ["L/2", 0, 0]}),
    F("small", "작은 끝", "cylinder", radius="smallR", height="T", transform={"position": ["L", 0, 0]}),
    F("capside", "캡 쪽 잘라내기", "box", size=[20, 30, "T"], op="cut", transform={"position": [-10, 0, 0]}),
    F("bigbore", "크랭크 핀 구멍", "cylinder", radius="bigHole/2", height="T", op="cut"),
    F("smallbore", "피스톤 핀 구멍", "cylinder", radius="smallHole/2", height="T", op="cut", transform={"position": ["L", 0, 0]}),
    F("tap", "M2 나사 구멍 (탭)", "cylinder", radius="tapD/2", height=5, op="cut",
      transform={"rotation": [0, 90, 0], "position": [0, "-screwY", "T/2"]}, pattern={"pattern": "linear", "count": 2, "spacing": "2*screwY", "direction": "Y"}),
])
save("rod-cap", RODP, [
    F("big", "큰 끝 캡", "cylinder", radius="bigR", height="T"),
    F("ear", "캡 맞댐 귀", "box", size=["earT", "earW", "T"], transform={"position": ["-earT/2", 0, 0]}),
    F("rodside", "몸통 쪽 잘라내기", "box", size=[20, 30, "T"], op="cut", transform={"position": [10, 0, 0]}),
    F("bigbore", "크랭크 핀 구멍", "cylinder", radius="bigHole/2", height="T", op="cut"),
    F("clear", "M2 나사 구멍", "cylinder", radius="clearD/2", height="earT + 0.2", op="cut",
      transform={"rotation": [0, 90, 0], "position": ["-earT - 0.1", "-screwY", "T/2"]}, pattern={"pattern": "linear", "count": 2, "spacing": "2*screwY", "direction": "Y"}),
])
save("piston", {"D": 23, "H": 16, "crown": 5, "slotW": 6, "pinZ": 10, "pinHole": 3.6}, [
    F("body", "피스톤", "cylinder", radius="D/2", height="H"),
    F("slot", "커넥팅로드 홈", "box", size=["slotW", "D + 2", "H - crown"], op="cut", transform={"position": [0, 0, "crown"]}),
    F("pinhole", "피스톤 핀 구멍", "cylinder", radius="pinHole/2", height="D + 2", op="cut",
      transform={"rotation": [0, 90, 0], "position": ["-(D+2)/2", 0, "pinZ"]}),
])
save("wristpin", {"d": 3.5, "len": 22}, [F("pin", "피스톤 핀", "cylinder", radius="d/2", height="len")])

# cylinder bank: 6 sleeves; same file both sides (left bank turned 180 deg about its axis)
PX = [-70, -42, -14, 14, 42, 70]
bf = [F("plate", "뱅크 판", "box", size=[190, 30, 2.5])]
for i, x in enumerate(PX):
    bf.append(F(f"sleeve{i+1}", f"실린더 {i+1}", "cylinder", radius="ID/2 + wall", height="H", transform={"position": [f"{x} + 3", 0, 0]}))
for i, x in enumerate(PX):
    bf.append(F(f"bore{i+1}", f"보어 {i+1}", "cylinder", radius="ID/2", height="H", op="cut", transform={"position": [f"{x} + 3", 0, 0]}))
save("bank", {"ID": 23.6, "wall": 1.4, "H": 23}, bf)

# bearing plate (printed flat; local x = global Y, local y = height above base top); banks bolt to the vertical arms
save("bulkhead", {"T": 6, "AX": 24, "hole": 10.5}, [
    F("foot", "발", "box", size=[70, 8, "T"], transform={"position": [0, 4, 0]}),
    F("post", "기둥", "box", size=[20, "AX", "T"], transform={"position": [0, "AX/2", 0]}),
    F("hub", "베어링 보스", "cylinder", radius=10, height="T", transform={"position": [0, "AX", 0]}),
    F("strut", "가로 지지대", "box", size=[56, 8, "T"], transform={"position": [0, "AX - 4", 0]}),
    F("armR", "뱅크 받침 (오른쪽)", "box", size=[6, "AX + 16", "T"], transform={"position": [25, "(AX + 16)/2", 0]}),
    F("armL", "뱅크 받침 (왼쪽)", "box", size=[6, "AX + 16", "T"], transform={"position": [-25, "(AX + 16)/2", 0]}),
    F("bearing", "크랭크 축 구멍", "cylinder", radius="hole/2", height="T", op="cut", transform={"position": [0, "AX", 0]}),
])

# flywheel (smaller than the V8 one so it clears the base)
save("flywheel", {"D": 40, "T": 6, "bore": 10.2, "boreDepth": 3.5, "horn": 21, "hornDepth": 2.5}, [
    F("disc", "플라이휠", "cylinder", radius="D/2", height="T"),
    F("bore", "크랭크 축 구멍", "cylinder", radius="bore/2", height="boreDepth", op="cut"),
    F("horn", "서보 혼 자리", "cylinder", radius="horn/2", height="hornDepth", op="cut", transform={"position": [0, 0, "T - hornDepth"]}),
    F("holes", "경량 구멍", "cylinder", radius=3.2, height="T", op="cut", pattern={"pattern": "circular", "count": 6, "diameter": 30}),
])

# base with servo bracket
save("base", {"ZC": 28, "brX": -120, "bodyL": 40.7, "bodyW": 20, "shaftFromEnd": 10.2, "holeSpan": 49.5, "holeGap": 10, "holeD": 4.2}, [
    F("plate", "받침판", "box", size=[230, 120, 4], transform={"position": [-15, 0, 0]}),
    F("bracket", "서보 브래킷", "box", size=[4, 60, 72], transform={"position": ["brX", 0, 0]}),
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
    F("mark_f", "앞 베어링판 자리", "box", size=[6.6, 72, 1], op="cut", transform={"position": [-92, 0, 3]}),
    F("mark_r", "뒤 베어링판 자리", "box", size=[6.6, 72, 1], op="cut", transform={"position": [92, 0, 3]}),
])
print("ok")
