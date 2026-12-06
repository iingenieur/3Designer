import fs from "node:fs";
const out = process.argv[2];
const P = {
  headW: 57, headR: 23.5, headT: 38, fitClr: 0.4,
  handleD: 27, handleL: 95, handleClr: 0.5, slotW: 29,
  filterW: 60, filterT: 10, filterClr: 0.3,
  wall: 2, rearT: 2, gridBar: 2, gridPitch: 10, gridT: 2,
  funA: 40, funH: 32, funT: 2, flangeT: 2, skirtT: 1.6, skirtH: 8, skirtClr: 0.25,
  tilt: 30, baseT: 5, baseFront: 100, baseBack: 45, baseWidth: 110,
  cupL: 35, cupWall: 2.4, floorZ: 11, holeD: 16, winW: 14,
};
// derived expressions (strings)
const pocketW = "(headW + 2*fitClr)", pocketR = "(headR + fitClr)";
const pocketL = "(headT + 2*fitClr)";            // fan pocket depth
const filterPW = "(filterW + 2*filterClr)", filterPL = "(filterT + 0.5)";
const bodyW = `(${filterPW} + 2*wall)`, bodyR = "(2 + wall)";
const bodyL = `(rearT + ${pocketL} + ${filterPL})`;
const headZ = `(rearT + fitClr + headT/2)`;   // head centre along axis (duct frame)
const mouthIn = "(headW + 2*funH*tan(funA))";
const mouthOut = `(${mouthIn} + 2*funT/cos(funA))`;
const Yc0 = "(headW/2 + funT/(2*cos(funA)) + funH*tan(funA))";
const S = 300;

const duct = [
  { id: "ductBody", type: "extrude", name: "[덕트] 외곽", profile: { kind: "rect", width: bodyW, height: bodyW, cornerRadius: bodyR }, height: bodyL },
  { id: "fanPocket", type: "extrude", name: "[덕트] 선풍기 헤드 자리", op: "cut", profile: { kind: "rect", width: pocketW, height: pocketW, cornerRadius: pocketR }, offset: "rearT", height: `${pocketL} + 0.01` },
  { id: "filterPocket", type: "extrude", name: "[덕트] 활성탄 필터 자리", op: "cut", profile: { kind: "rect", width: filterPW, height: filterPW, cornerRadius: 2 }, offset: `rearT + ${pocketL}`, height: `${filterPL} + 0.01` },
  { id: "rearOpen", type: "extrude", name: "[덕트] 뒤 배기구", op: "cut", profile: { kind: "rect", width: `${pocketW} - 6`, height: `${pocketW} - 6`, cornerRadius: `${pocketR} - 3` }, offset: -1, height: "rearT + 2" },
  { id: "rearBarX", type: "box", name: "[덕트] 배기 격자 가로", size: [`${pocketW} - 4`, "gridBar", "rearT"], transform: { position: [0, "-2*gridPitch", 0] }, pattern: { pattern: "linear", count: 5, spacing: "gridPitch", direction: "Y" } },
  { id: "rearBarY", type: "box", name: "[덕트] 배기 격자 세로", size: ["gridBar", `${pocketW} - 4`, "rearT"], transform: { position: ["-2*gridPitch", 0, 0] }, pattern: { pattern: "linear", count: 5, spacing: "gridPitch", direction: "X" } },
  { id: "slotRound", type: "box", name: "[덕트] 손잡이 홈 (사각 끝)", op: "cut", size: ["slotW", "slotW",  `${bodyW}/2 + 0.1 - 20`], transform: { position: [0, -20, headZ], rotation: [90, 0, 0] } },
  { id: "slotStraight", type: "box", name: "[덕트] 손잡이 홈 (앞으로 열림)", op: "cut", size: ["slotW", `${bodyW}/2 + 0.1 - 20`, `${bodyL} - ${headZ} + 0.01`], transform: { position: [0, `-(20 + ${bodyW}/2 + 0.1)/2`, headZ] } },
];

const fp = (sgn) => `${sgn}(${Yc0} + 2*tan(funA))`;
const hsPos = (sgn) => `${sgn}(${Yc0} + 2*tan(funA) + (funT/2 - ${S / 2})*cos(funA) + ${S / 2}*sin(funA))`;
const hsZ = `-2 + (funT/2 - ${S / 2})*sin(funA) - ${S / 2}*cos(funA)`;
const plateL = "(funH + 4)/cos(funA)";
const funnel = [
  { id: "plateYp", type: "box", name: "[깔때기] 벽 +Y", size: [`${mouthOut} + 10`, "funT", plateL], transform: { position: [0, fp(""), -2], rotation: ["funA", 0, 0] } },
  { id: "plateYn", type: "box", name: "[깔때기] 벽 -Y", size: [`${mouthOut} + 10`, "funT", plateL], transform: { position: [0, fp("-"), -2], rotation: ["-funA", 0, 0] } },
  { id: "plateXp", type: "box", name: "[깔때기] 벽 +X", size: ["funT", `${mouthOut} + 10`, plateL], transform: { position: [fp(""), 0, -2], rotation: [0, "-funA", 0] } },
  { id: "plateXn", type: "box", name: "[깔때기] 벽 -X", size: ["funT", `${mouthOut} + 10`, plateL], transform: { position: [fp("-"), 0, -2], rotation: [0, "funA", 0] } },
  { id: "clipZ", type: "box", name: "[깔때기] 높이 자르기", op: "intersect", size: [S, S, "funH"] },
  { id: "clipYp", type: "box", name: "[깔때기] 모서리 다듬기 +Y", op: "intersect", size: [S, S, S], transform: { position: [0, hsPos(""), hsZ], rotation: ["funA", 0, 0] } },
  { id: "clipYn", type: "box", name: "[깔때기] 모서리 다듬기 -Y", op: "intersect", size: [S, S, S], transform: { position: [0, hsPos("-"), hsZ], rotation: ["-funA", 0, 0] } },
  { id: "clipXp", type: "box", name: "[깔때기] 모서리 다듬기 +X", op: "intersect", size: [S, S, S], transform: { position: [hsPos(""), 0, hsZ], rotation: [0, "-funA", 0] } },
  { id: "clipXn", type: "box", name: "[깔때기] 모서리 다듬기 -X", op: "intersect", size: [S, S, S], transform: { position: [hsPos("-"), 0, hsZ], rotation: [0, "funA", 0] } },
  { id: "guardX", type: "box", name: "[깔때기] 손가락 보호 격자 가로", size: [`${mouthIn} + 2*funT`, "gridBar", "gridT"], transform: { position: [0, "-5*gridPitch", 0] }, pattern: { pattern: "linear", count: 11, spacing: "gridPitch", direction: "Y" } },
  { id: "guardY", type: "box", name: "[깔때기] 손가락 보호 격자 세로", size: ["gridBar", `${mouthIn} + 2*funT`, "gridT"], transform: { position: ["-5*gridPitch", 0, 0] }, pattern: { pattern: "linear", count: 11, spacing: "gridPitch", direction: "X" } },
  { id: "flange", type: "extrude", name: "[깔때기] 덕트 결합 플랜지", profile: { kind: "rect", width: `${bodyW} + 2*skirtClr + 2*skirtT`, height: `${bodyW} + 2*skirtClr + 2*skirtT`, cornerRadius: `${bodyR} + skirtClr + skirtT` }, offset: "funH", height: "flangeT + skirtH" },
  { id: "skirtIn", type: "extrude", name: "[깔때기] 덕트 끼움 홈", op: "cut", profile: { kind: "rect", width: `${bodyW} + 2*skirtClr`, height: `${bodyW} + 2*skirtClr`, cornerRadius: `${bodyR} + skirtClr` }, offset: "funH + flangeT", height: "skirtH + 1" },
  { id: "throat", type: "extrude", name: "[깔때기] 목 (필터 누름 테)", op: "cut", profile: { kind: "rect", width: "headW", height: "headW" }, offset: "funH - 1", height: "flangeT + 2" },
];
const tongue = { id: "tongue", type: "box", name: "[깔때기] 손잡이 홈 막음 혀",
  size: ["slotW - 0.6", `(${bodyW}/2 + skirtClr + 0.4) - (${filterPW}/2 + 0.2)`, `${bodyL} - ${headZ} - slotW/2 - 1`],
  transform: { position: [0, `-((${bodyW}/2 + skirtClr + 0.4) + (${filterPW}/2 + 0.2))/2`, "funH + flangeT"] } };
funnel.push(tongue);

const cupR = "(handleD/2 + handleClr + cupWall)", boreR = "(handleD/2 + handleClr)";
const along = (d) => [`(${d})*sin(tilt)`, 0, `floorZ + (${d})*cos(tilt)`];
const stand = [
  { id: "base", type: "extrude", name: "[받침] 바닥판", profile: { kind: "rect", width: "baseFront + baseBack", height: "baseWidth", cornerRadius: 12 }, height: "baseT", transform: { position: ["(baseFront - baseBack)/2", 0, 0] } },
  { id: "cup", type: "box", name: "[받침] 손잡이 컵 (사각)", size: [`2*${cupR}`, `2*${cupR}`, "cupL + 25"], transform: { position: along("-25"), rotation: [0, "tilt", 0] } },
  { id: "clipBed", type: "box", name: "[받침] 바닥 아래 자르기", op: "cut", size: [400, 400, 60], transform: { position: [0, 0, -60] } },
  { id: "bore", type: "box", name: "[받침] 손잡이 구멍 (사각 27 + 여유)", op: "cut", size: [`2*${boreR}`, `2*${boreR}`, "cupL + 5"], transform: { position: along("0"), rotation: [0, "tilt", 0] } },
  { id: "drain", type: "cylinder", name: "[받침] 바닥 관통 구멍", op: "cut", radius: "holeD/2", height: 45, transform: { position: along("-44"), rotation: [0, "tilt", 0] } },
  { id: "window", type: "box", name: "[받침] 컵 옆 창 (버튼·단자용)", op: "cut", size: ["winW", `${cupR} + 2`, "cupL"],
    transform: { position: [`6*sin(tilt)`, `(${cupR} + 2)/2`, `floorZ + 6*cos(tilt)`], rotation: [0, "tilt", 0] } },
];

const fan = [
  { id: "fanHead", type: "extrude", name: "[선풍기 더미] 헤드", profile: { kind: "rect", width: "headW", height: "headW", cornerRadius: "headR" }, offset: "rearT + fitClr", height: "headT" },
  { id: "fanHandle", type: "box", name: "[선풍기 더미] 손잡이 (사각 27)", size: ["handleD", "handleD", "headW/2 + handleL"], transform: { position: [0, 0, headZ], rotation: [90, 0, 0] } },
];

// ---------- numeric evaluation for the assembly ----------
const d2r = Math.PI / 180;
const fns = { sin: (x) => Math.sin(x * d2r), cos: (x) => Math.cos(x * d2r), tan: (x) => Math.tan(x * d2r), sqrt: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max };
const ev = (e) => typeof e === "number" ? e : Function(...Object.keys(P), ...Object.keys(fns), `return (${e.replace(/\^/g, "**")});`)(...Object.values(P), ...Object.values(fns));
const rx = (a) => [[1, 0, 0], [0, Math.cos(a), -Math.sin(a)], [0, Math.sin(a), Math.cos(a)]];
const ry = (a) => [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
const rz = (a) => [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], [0, 0, 1]];
const mul = (A, B) => A.map((r, i) => B[0].map((_, j) => r.reduce((s, _, k) => s + A[i][k] * B[k][j], 0)));
const mv = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const add = (a, b) => a.map((x, i) => x + b[i]);
const sc = (a, s) => a.map((x) => x * s);
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const deepEval = (o) => Array.isArray(o) ? o.map(deepEval) : o && typeof o === "object" ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, ["id", "name", "type", "op", "kind", "direction", "plane", "edges"].includes(k) || (k === "pattern" && typeof v === "string") ? v : deepEval(v)])) : typeof o === "string" ? r4(ev(o)) : o;
function place(feats, R, t, prefixId) {
  return feats.map((f0) => {
    const f = deepEval(f0);
    const tr = f.transform ?? {};
    const [a, b, c] = (tr.rotation ?? [0, 0, 0]).map((x) => x * d2r);
    const Rl = mul(rz(c), mul(ry(b), rx(a)));
    const Rt = mul(R, Rl);
    const pos = add(mv(R, tr.position ?? [0, 0, 0]), t);
    const ey = -Math.asin(Math.max(-1, Math.min(1, Rt[2][0])));
    const ex = Math.atan2(Rt[2][1], Rt[2][2]), ez = Math.atan2(Rt[1][0], Rt[0][0]);
    return { ...f, id: prefixId + f.id, transform: { position: pos.map(r4), rotation: [ex, ey, ez].map((x) => r4(x / d2r)) } };
  });
}
const t = P.tilt * d2r;
const u = [Math.sin(t), 0, Math.cos(t)], fw = [Math.cos(t), 0, -Math.sin(t)];
const cols = (X, Y, Z) => [[X[0], Y[0], Z[0]], [X[1], Y[1], Z[1]], [X[2], Y[2], Z[2]]];
const Rd = cols([0, 1, 0], u, fw);
const Rf = cols([0, -1, 0], u, sc(fw, -1));
const A = [0, 0, P.floorZ];
const Hc = add(A, sc(u, P.handleL + P.headW / 2));
const Bo = add(Hc, sc(fw, -ev(headZ)));
const Fo = add(Bo, sc(fw, ev(bodyL) + P.funH + P.flangeT + 0.05)); // 0.05 preview gap
const asm = [
  ...place(funnel.filter((f) => f.id !== "tongue"), Rf, Fo, "f_"),
  ...place(duct, Rd, Bo, "d_"),
  ...place(stand, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0, 0, 0], "s_"),
  ...place([tongue], Rf, Fo, "f_"),
  ...place(fan, Rd, Bo, "x_"),
];
const doc = (features, params = P) => JSON.stringify({ version: 1, units: "mm", parameters: params, features }, null, 2) + "\n";
fs.writeFileSync(`${out}/fume-fan-duct.3d.json`, doc(duct));
fs.writeFileSync(`${out}/fume-fan-funnel.3d.json`, doc(funnel));
fs.writeFileSync(`${out}/fume-fan-stand.3d.json`, doc(stand));
fs.writeFileSync(`${out}/fume-fan-case.3d.json`, doc(asm, {}));
console.log(JSON.stringify({ Hc, Bo, Fo, bodyL: ev(bodyL), mouthOut: ev(mouthOut), mouthIn: ev(mouthIn) }));
