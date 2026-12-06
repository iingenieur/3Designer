// Ferrari 312T-style flat-12 assembly preview. Usage (repo root): npx tsx engines/flat-12/assemble.mts [crankDeg]
// Order keeps every part's cut features on parts placed earlier that later parts refill.
import { writeFileSync } from "node:fs";
import { loadPart, place, euler, type V3 } from "../../daiso/tools/place.mts";

const DIR = new URL(".", import.meta.url).pathname;
const P = (n: string) => loadPart(`${DIR}f12-${n}.3d.json`);
const [crankF, crankM, crankR, rod, rodCap, piston, wristpin, bank, bulkhead, flywheel, base] =
  ["crank-front", "crank-mid", "crank-rear", "rod", "rod-cap", "piston", "wristpin", "bank", "bulkhead", "flywheel", "base"].map(P);
// In the merged preview the split-rod cut boxes would carve neighbouring parts: keep the rod whole and only the cap ears.
rod.features = rod.features.filter((f: any) => f.id !== "capside" && f.id !== "tap");
rodCap.features = rodCap.features.filter((f: any) => f.id === "ear");

const TH = (Number(process.argv[2] ?? 30) * Math.PI) / 180;
const r = 7.1, L = 32, ZC = 28;
const PX = [-70, -42, -14, 14, 42, 70], PH = [0, 120, 240, 240, 120, 0].map((d) => (d * Math.PI) / 180);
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
const BANKS = [
  { tag: "R", name: "오른쪽", a: [0, 1, 0] as Vec, t: [0, 0, -1] as Vec, xo: 3, ex: [1, 0, 0] as Vec },
  { tag: "L", name: "왼쪽", a: [0, -1, 0] as Vec, t: [0, 0, 1] as Vec, xo: -3, ex: [-1, 0, 0] as Vec },
];
const pinPos = (k: number): Vec => [PX[k], r * Math.cos(TH + PH[k]), ZC + r * Math.sin(TH + PH[k])];
const lift = (v: Vec, k: number): [string, string, string] => v.map((c) => (Math.abs(c) < 1e-9 ? "" : `${(c * k).toFixed(3)}*explode`)) as [string, string, string];

const feats: any[] = [];
for (const b of BANKS)
  feats.push(...place(bank, `bank${b.tag}`, `${b.name} 뱅크`, R(frame(b.ex, cross(b.a, b.ex), b.a)), add(AX, sc(b.a, 28)), lift(b.a, 50)));
const kin = BANKS.flatMap((b) => PX.map((_, i) => {
  const p = pinPos(i), q: Vec = [0, p[1], p[2] - ZC];
  const s = dot(q, b.a) + Math.sqrt(L * L - dot(q, b.t) ** 2);
  return { b, i, p, w: add(add(AX, sc(b.a, s)), [PX[i] + b.xo, 0, 0]) as Vec };
}));
for (const { b, i, w } of kin)
  feats.push(...place(piston, `pis${b.tag}${i + 1}`, `피스톤 ${b.tag}${i + 1}`, R(frame(X, cross(sc(b.a, -1), X), sc(b.a, -1))), add(w, sc(b.a, 10)), lift(b.a, 30)));
for (const { b, i, p, w } of kin) {
  const d: Vec = [0, w[1] - p[1], w[2] - p[2]], n = Math.hypot(d[1], d[2]), u: Vec = [0, d[1] / n, d[2] / n];
  feats.push(...place(rod, `rod${b.tag}${i + 1}`, `커넥팅로드 ${b.tag}${i + 1}`, R(frame(u, cross(X, u), X)), add(p, [b.xo - 2.5, 0, 0])));
  feats.push(...place(rodCap, `cap${b.tag}${i + 1}`, `로드 캡 ${b.tag}${i + 1}`, R(frame(u, cross(X, u), X)), add(p, [b.xo - 2.5, 0, 0])));
}
feats.push(...place(flywheel, "fly", "플라이휠", R(mul(rotx(TH), frame([0, -1, 0], [0, 0, 1], [-1, 0, 0]))), [-96, 0, ZC], ["-10*explode", "", ""]));
for (const [x0, nm] of [[-95, "앞"], [89, "뒤"]] as const)
  feats.push(...place(bulkhead, `bh${x0 < 0 ? "F" : "R"}`, `${nm} 베어링판`, R(frame([0, 1, 0], [0, 0, 1], [1, 0, 0])), [x0, 0, 4]));
feats.push(...place(base, "base", "받침판 + 서보 브래킷", [0, 0, 0], [0, 0, 0], ["", "", "-15*explode"]));
// crank segments: local Z = crank axis, local angle phi -> global angle (TH + phi) measured from +Y toward +Z
const fwd = mul(rotx(TH), frame([0, 1, 0], [0, 0, 1], [1, 0, 0]));
const back = mul(rotx(TH), frame([0, 1, 0], [0, 0, -1], [-1, 0, 0]));   // mirrored angle: phi -> -phi
feats.push(...place(crankM, "crankM", "크랭크 가운데 (240°·240°)", R(fwd), [-28, 0, ZC]));
feats.push(...place(crankF, "crankF", "크랭크 앞 (0°·120°)", R(fwd), [-99.5, 0, ZC]));
feats.push(...place(crankR, "crankR", "크랭크 뒤 (120°·0°)", R(back), [99.5, 0, ZC]));
for (const { b, i, w } of kin)
  feats.push(...place(wristpin, `wp${b.tag}${i + 1}`, `피스톤 핀 ${b.tag}${i + 1}`, R(frame([0, 1, 0], [0, 0, 1], X)), add(w, [-11, 0, 0]), lift(b.a, 30)));

writeFileSync(DIR + "f12-assembly.3d.json", JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features: feats }, null, 1) + "\n");
console.log("assembly features", feats.length, "→ f12-assembly.3d.json");
