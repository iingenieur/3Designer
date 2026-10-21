// 샤워기 걸이 조립 미리보기 생성: 벽에 붙인 자세로 놓고, tilt(도) 파라미터로 거치대 각도를 바꿀 수 있게 한다.
// 사용법(저장소 루트): npx tsx daiso/shower-holder/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place, resolvedFeatures, rotM, euler, mul, mulMV, type V3 } from "../tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const base = loadPart(DIR + "shower-holder-base.3d.json");
const cradle = loadPart(DIR + "shower-holder-cradle.3d.json");
const B = base.parameters, C = cradle.parameters;
const axisY = B.plateT + B.discR + B.lift; // 벽에서 회전축까지 (조립 좌표 Y = 벽에서 나오는 방향)
const O = B.plateL / 2;                    // 판 아래 끝이 z=0에 오도록
const GAP = 0.3;                       // 원판 사이 틈 (맞닿는 면이 겹치면 불리언이 깨진다)

// 조립 좌표: X = 벽 가로(회전축), Y = 벽에서 앞으로, Z = 위. 받침 부품 좌표 (x, y, z) → (x, z, -y) + (0, 0, O) = Rx(-90)
const G: V3 = [-90, 0, 0];
const features = place(base, "base", "받침", G, [0, 0, O]);

// 거치대: 부품 좌표 (팔 = +X, 손잡이 축 = +Y, 회전축 = +Z) → 조립 좌표.
// 회전 = Rx(tilt-90)·Ry(-90) = 오일러 [90, tilt-180, -90] (모든 거치대 피처는 자체 회전이 없다)
// 위치 = (-pz + discT, py·sin(t) + px·cos(t) + axisY, -py·cos(t) + px·sin(t) + O), 분해 시 X로 밀려남
for (const f of resolvedFeatures(cradle)) {
  if (f.transform?.rotation) throw new Error(`cradle/${f.id}: 자체 회전이 있으면 이 식을 쓸 수 없습니다`);
  const [px, py, pz] = (f.transform?.position ?? [0, 0, 0]) as V3;
  features.push({
    ...f, id: `cradle_${f.id}`, name: `[거치대] ${f.name ?? f.id}`,
    transform: {
      rotation: [90, "tilt - 180", -90],
      position: [`${-pz + C.discT + GAP} + 25*explode`, `${py}*sin(tilt) + ${px}*cos(tilt) + ${axisY}`, `${-py}*cos(tilt) + ${px}*sin(tilt) + ${O}`],
    },
  });
}

// 표준 부품: M5×25 볼트(머리는 거치대 바깥면), 너트(받침 너트 홈)
const z = O, y = axisY;
features.push(
  { id: "bolt_head", type: "cylinder", name: "[볼트] M5 머리", radius: 4.25, height: 3.5,
    transform: { rotation: [0, 90, 0], position: [`${C.discT + GAP} + 50*explode`, y, z] } },
  { id: "bolt_shank", type: "cylinder", name: "[볼트] M5×25", radius: 2.5, height: 25,
    transform: { rotation: [0, -90, 0], position: [`${C.discT + GAP} + 50*explode`, y, z] } },
  { id: "nut", type: "extrude", name: "[너트] M5", profile: { kind: "polygon", sides: 6, radius: 4.6 }, height: 4,
    transform: { rotation: [0, 90, 0], position: [`${-B.discT} - 20*explode`, y, z] } },
);

// 오일러 식 자기 점검: tilt=30에서 [90, tilt-180, -90] == Rx(-60)·Ry(-90)
const t = 30, want = mul(rotM([t - 90, 0, 0]), rotM([0, -90, 0])), got = rotM([90, t - 180, -90]);
if (want.some((r, i) => r.some((v, j) => Math.abs(v - got[i][j]) > 1e-9))) throw new Error("오일러 변환 불일치");
void euler; void mulMV;

writeFileSync(DIR + "shower-holder-assembly.3d.json",
  JSON.stringify({ version: 1, units: "mm", parameters: { tilt: 15, explode: 0 }, features }, null, 1) + "\n");
console.log("조립 미리보기 피처", features.length, "개 → shower-holder-assembly.3d.json");
