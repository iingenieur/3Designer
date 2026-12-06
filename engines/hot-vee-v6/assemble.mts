// 120° hot-vee V6 assembly preview. Usage (repo root): npx tsx engines/hot-vee-v6/assemble.mts [crankDeg]
// Order keeps every part's cut features on parts placed earlier that later parts refill:
// banks -> pistons -> rods -> flywheel -> bearing plates -> base -> hole cheeks -> pin cheeks -> hex links -> end shafts -> wrist pins.
import { writeFileSync } from "node:fs";
import { loadPart, place, euler, type V3 } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const P = (n: string) => loadPart(`${DIR}hv6-${n}.3d.json`);
const [cheekPin, cheekHole, hexLink, endShaft] = ["cheek-pin", "cheek-hole", "hex-link", "end-shaft"].map(P);
const [rod, piston, wristpin, bank, bulkhead, flywheel, base] = ["rod", "piston", "wristpin", "bank", "bulkhead", "flywheel", "base"].map(P);

const TH = (Number(process.argv[2] ?? 30) * Math.PI) / 180;
const r = 14, L = 48, ZC = 34, W = 5, HA = (60 * Math.PI) / 180;
const PX = [-34, 0, 34], PH = [0, 120, 240].map((d) => (d * Math.PI) / 180);
type Vec = [number, number, number];
const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sc = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const frame = (ex: Vec, ey: Vec, ez: Vec) => [[ex[0], ey[0], ez[0]], [ex[1], ey[1], ez[1]], [ex[2], ey[2], ez[2]]];
const rotx = (t: number) => [[1, 0, 0], [0, Math.cos(t), -Math.sin(t)], [0, Math.sin(t), Math.cos(t)]];
const mul = (a: number[][], b: number[][]) => a.map((row) => b[0].map((_, j) => row.reduce((s, _, k) => s + row[k] * b[k][j], 0)));
const R = (m: number[][]): V3 => euler(m);
const X: Vec = [1, 0, 0], AX: Vec = [0, 0, ZC];
const sa = Math.sin(HA), ca = Math.cos(HA);
const BANKS = [
  { tag: "R", name: "오른쪽", a: [0, sa, ca] as Vec, t: [0, ca, -sa] as Vec, xo: 3.5, ex: [1, 0, 0] as Vec },
  { tag: "L", name: "왼쪽", a: [0, -sa, ca] as Vec, t: [0, ca, sa] as Vec, xo: -3.5, ex: [-1, 0, 0] as Vec },
];
const er = (k: number): Vec => [0, Math.cos(TH + PH[k]), Math.sin(TH + PH[k])];
const pinPos = (k: number): Vec => add([PX[k], 0, ZC], sc(er(k), r));
const lift = (v: Vec, k: number): [string, string, string] => v.map((c) => (Math.abs(c) < 1e-9 ? "" : `${(c * k).toFixed(3)}*explode`)) as [string, string, string];

const feats: any[] = [];
for (const b of BANKS)
  feats.push(...place(bank, `bank${b.tag}`, `${b.name} 뱅크`, R(frame(b.ex, cross(b.a, b.ex), b.a)), add(AX, sc(b.a, 40)), lift(b.a, 70)));
const kin = BANKS.flatMap((b) => [0, 1, 2].map((i) => {
  const p = pinPos(i), q: Vec = [0, p[1], p[2] - ZC];
  const s = dot(q, b.a) + Math.sqrt(L * L - dot(q, b.t) ** 2);
  return { b, i, p, w: add(add(AX, sc(b.a, s)), [PX[i] + b.xo, 0, 0]) as Vec };
}));
for (const { b, i, w } of kin)
  feats.push(...place(piston, `pis${b.tag}${i + 1}`, `피스톤 ${b.tag}${i + 1}`, R(frame(X, cross(sc(b.a, -1), X), sc(b.a, -1))), add(w, sc(b.a, 13)), lift(b.a, 40)));
for (const { b, i, p, w } of kin) {
  const d: Vec = [0, w[1] - p[1], w[2] - p[2]], n = Math.hypot(d[1], d[2]), u: Vec = [0, d[1] / n, d[2] / n];
  feats.push(...place(rod, `rod${b.tag}${i + 1}`, `커넥팅로드 ${b.tag}${i + 1}`, R(frame(u, cross(X, u), X)), add(p, [b.xo - 3, 0, 0])));
}
feats.push(...place(flywheel, "fly", "플라이휠", R(mul(rotx(TH), frame([0, -1, 0], [0, 0, 1], [-1, 0, 0]))), [-61, 0, ZC], ["-10*explode", "", ""]));
for (const [x0, nm] of [[-54, "앞"], [48, "뒤"]] as const)
  feats.push(...place(bulkhead, `bh${x0 < 0 ? "F" : "R"}`, `${nm} 베어링판`, R(frame([0, 1, 0], [0, 0, 1], [1, 0, 0])), [x0, 0, 4]));
feats.push(...place(base, "base", "받침판 + 서보 브래킷", [0, 0, 0], [0, 0, 0], ["", "", "-15*explode"]));
// crank: cheek local +X (pin side) -> e_r, local Z -> +X
for (let k = 0; k < 3; k++)
  feats.push(...place(cheekHole, `chH${k + 1}`, `크랭크 암 (구멍) ${k + 1}`, R(frame(er(k), cross(X, er(k)), X)), [PX[k] + 7, 0, ZC]));
for (let k = 0; k < 3; k++)
  feats.push(...place(cheekPin, `chP${k + 1}`, `크랭크 암 (핀) ${k + 1}`, R(frame(er(k), cross(X, er(k)), X)), [PX[k] - 7 - W, 0, ZC]));
// hex links: local hex vertex on +Y -> e_r of the throw on their left
for (let k = 0; k < 2; k++)
  { const m = rotx(TH + PH[k] + Math.PI / 6); // link origin is on its flat bottom; its hex centre sits 5 mm above
    feats.push(...place(hexLink, `link${k + 1}`, `육각 연결 저널 ${k + 1}`, R(m), [PX[k] + 7, -m[1][2] * 5, ZC - m[2][2] * 5])); }
// end shafts: local Z -> outward; front points -X, rear points +X
feats.push(...place(endShaft, "shaftF", "앞 끝 축", R(mul(rotx(TH), frame([0, -1, 0], [0, 0, 1], [-1, 0, 0]))), [PX[0] - 7, 0, ZC]));
feats.push(...place(endShaft, "shaftR", "뒤 끝 축", R(mul(rotx(TH + PH[2]), frame([0, 1, 0], [0, 0, 1], [1, 0, 0]))), [PX[2] + 7, 0, ZC]));
for (const { b, i, w } of kin)
  feats.push(...place(wristpin, `wp${b.tag}${i + 1}`, `피스톤 핀 ${b.tag}${i + 1}`, R(frame([0, 1, 0], [0, 0, 1], X)), add(w, [-13.5, 0, 0]), lift(b.a, 40)));

writeFileSync(DIR + "hv6-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features: feats }, null, 1) + "\n");
console.log("assembly features", feats.length, "→ hv6-assembly.3d.json");
