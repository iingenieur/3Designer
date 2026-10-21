// 대야 걸이 조립 미리보기 생성: 벽에 붙인 자세(부품 좌표 Y = 위 → 조립 Z)로 놓는다. explode로 걸이를 위로 빼 보인다.
// 사용법(저장소 루트): npx tsx daiso/basin-hook/assemble.mts
import { writeFileSync } from "node:fs";
import { loadPart, place } from "../tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const rail = loadPart(DIR + "basin-hook-rail.3d.json");
const hanger = loadPart(DIR + "basin-hook-hanger.3d.json");
// Rx(90): (x, y, z) → (x, -z, y). 부품 폭 W가 -Y로 가므로 +W/2 해서 가운데를 맞춘다
const W = rail.parameters.W;
const features = [
  ...place(rail, "rail", "레일", [90, 0, 0], [0, W / 2, 0]),
  ...place(hanger, "hanger", "걸이", [90, 0, 0], [0, W / 2, 0], ["", "", "25*explode"]),
];
writeFileSync(DIR + "basin-hook-assembly.3d.json",
  JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features }, null, 1) + "\n");
console.log("조립 미리보기 피처", features.length, "개 → basin-hook-assembly.3d.json");
