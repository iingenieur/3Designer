// Flat-plane V8 assembly preview. Usage (repo root): npx tsx engines/flat-plane-v8/assemble.mts [crankDeg]
// Parts are placed in an order where each part's cut features only touch parts placed before it
// and are filled again by later parts (banks -> pistons -> rods -> flywheel -> bulkheads -> base -> crank -> pins).
import { writeFileSync } from "node:fs";
import { loadPart, place, euler, type V3 } from "../../daiso/tools/place.mts";
import type { Part } from "../../src/model/schema";

const DIR = new URL(".", import.meta.url).pathname;
const P = (n: string) => loadPart(`${DIR}fpv8-${n}.3d.json`);
const crankHalf = P("crank-half"), rod = P("rod"), piston = P("piston"), wristpin = P("wristpin");
const bank = P("bank"), bulkhead = P("bulkhead"), flywheel = P("flywheel"), base = P("base");

const TH = ((Number(process.argv[2] ?? 30) * Math.PI) / 180);
const D = crankHalf.parameters as Record<string, number>;
const r = D.r, L = D.L, ZC = 34, S = Math.SQRT1_2;
const PX = [-51, -17, 17, 51], SIGN = [1, -1, -1, 1];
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
  { tag: "R", name: "오른쪽", a: [0, S, S] as Vec, t: [0, S, -S] as Vec, xo: 3.5, ex: [1, 0, 0] as Vec },
  { tag: "L", name: "왼쪽", a: [0, -S, S] as Vec, t: [0, S, S] as Vec, xo: -3.5, ex: [-1, 0, 0] as Vec },
];
const pinPos = (i: number): Vec => [PX[i], SIGN[i] * r * Math.cos(TH), ZC + SIGN[i] * r * Math.sin(TH)];

const lift = (v: Vec, k: number): [string, string, string] => v.map((c) => (Math.abs(c) < 1e-9 ? "" : `${(c * k).toFixed(3)}*explode`)) as [string, string, string];
const feats: any[] = [];
for (const b of BANKS)
  feats.push(...place(bank, `bank${b.tag}`, `${b.name} 뱅크`, R(frame(b.ex, cross(b.a, b.ex), b.a)), add(AX, sc(b.a, 40)), lift(b.a, 70)));
const kin = BANKS.flatMap((b) => [0, 1, 2, 3].map((i) => {
  const p = pinPos(i), q: Vec = [0, p[1], p[2] - ZC];
  const s = dot(q, b.a) + Math.sqrt(L * L - dot(q, b.t) ** 2);
  const w = add(add(AX, sc(b.a, s)), [PX[i] + b.xo, 0, 0]);
  return { b, i, p, w };
}));
for (const { b, i, w } of kin)
  feats.push(...place(piston, `pis${b.tag}${i + 1}`, `피스톤 ${b.tag}${i + 1}`, R(frame(X, cross(sc(b.a, -1), X), sc(b.a, -1))), add(w, sc(b.a, 13)), lift(b.a, 40)));
for (const { b, i, p, w } of kin) {
  const d: Vec = [0, w[1] - p[1], w[2] - p[2]], n = Math.hypot(d[1], d[2]), u: Vec = [0, d[1] / n, d[2] / n];
  feats.push(...place(rod, `rod${b.tag}${i + 1}`, `커넥팅로드 ${b.tag}${i + 1}`, R(frame(u, cross(X, u), X)), add(p, [b.xo - 3, 0, 0])));
}
feats.push(...place(flywheel, "fly", "플라이휠", R(mul(rotx(TH), frame([0, -1, 0], [0, 0, 1], [-1, 0, 0]))), [-88, 0, ZC], ["-10*explode", "", ""]));
for (const [x0, nm] of [[-81, "앞"], [75, "뒤"]] as const)
  feats.push(...place(bulkhead, `bh${x0 < 0 ? "F" : "R"}`, `${nm} 베어링판`, R(frame([0, 1, 0], [0, 0, 1], [1, 0, 0])), [x0, 0, 4]));
feats.push(...place(base, "base", "받침판 + 서보 브래킷", [0, 0, 0], [0, 0, 0], ["", "", "-15*explode"]));
// Full crank = crank-half features without the half cut and dowel holes.
const crankFull: Part = { ...crankHalf, features: crankHalf.features.filter((f: any) => f.id !== "half" && !f.id.startsWith("dowel")) } as Part;
feats.push(...place(crankFull, "crank", "크랭크축 (플랫플레인)", R(rotx(TH)), AX));
for (const { b, i, w } of kin)
  feats.push(...place(wristpin, `wp${b.tag}${i + 1}`, `피스톤 핀 ${b.tag}${i + 1}`, R(frame([0, 1, 0], [0, 0, 1], X)), add(w, [-13.5, 0, 0]), lift(b.a, 40)));

writeFileSync(DIR + "fpv8-assembly.3d.json",
  JSON.stringify({ version: 1, units: "mm", parameters: { explode: 0 }, features: feats }, null, 1) + "\n");
console.log("assembly features", feats.length, "crank", (TH * 180) / Math.PI, "deg → fpv8-assembly.3d.json");
