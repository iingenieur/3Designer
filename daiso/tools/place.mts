// 부품 피처를 조립 좌표로 옮겨 뷰어용 조립 미리보기 피처로 만든다 (examples/ark/assemble.mts와 같은 방식).
import { readFileSync } from "node:fs";
import { parsePart } from "../../server/validate";
import { resolvePart } from "../../src/model/resolve";
import type { Part } from "../../src/model/schema";

export type V3 = [number, number, number];
type M3 = number[][];
const rad = Math.PI / 180;

export function loadPart(path: string): Part {
  const { part, schema } = parsePart(readFileSync(path, "utf8"));
  if (!part) throw new Error(`${path}: ${JSON.stringify(schema)}`);
  return part;
}

/** X→Y→Z 순서 회전(도)의 행렬 = Rz·Ry·Rx */
export function rotM([rx, ry, rz]: V3): M3 {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(rx * rad), Math.sin(rx * rad), Math.cos(ry * rad), Math.sin(ry * rad), Math.cos(rz * rad), Math.sin(rz * rad)];
  const Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]], Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  return mul(Rz, mul(Ry, Rx));
}
export const mul = (a: M3, b: M3): M3 => a.map((r, i) => b[0].map((_, j) => r.reduce((s, _, k) => s + a[i][k] * b[k][j], 0)));
export const mulMV = (m: M3, v: number[]) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const round = (x: number) => Math.round(x * 1e4) / 1e4 + 0;

/** 회전 행렬 → X→Y→Z 오일러 각(도) */
export function euler(m: M3): V3 {
  const ry = -Math.asin(Math.max(-1, Math.min(1, m[2][0])));
  let rx: number, rz: number;
  if (Math.abs(m[2][0]) < 0.999999) { rx = Math.atan2(m[2][1], m[2][2]); rz = Math.atan2(m[1][0], m[0][0]); }
  else { rx = Math.atan2(-m[1][2], m[1][1]); rz = 0; }
  return [round(rx / rad), round(ry / rad), round(rz / rad)];
}

/** 수식이 다 풀린 부품 피처. 모서리 가공(chamfer/fillet)은 바디 전체 기준이라 조립에서 뺀다. */
export function resolvedFeatures(part: Part): any[] {
  return (resolvePart(part).resolved.features as any[]).filter((f) => f.type !== "chamfer" && f.type !== "fillet");
}

/**
 * 부품을 회전 rot(도) 후 pos만큼 옮겨 놓는다. offset은 위치 성분에 덧붙일 수식(분해 애니메이션 등).
 * hole 피처는 회전을 무시하므로 회전 배치에는 쓰지 않는다.
 */
export function place(part: Part, tag: string, label: string, rot: V3, pos: V3, offset: [string, string, string] = ["", "", ""]): any[] {
  const Rp = rotM(rot);
  return resolvedFeatures(part).map((f) => {
    if (f.type === "hole") throw new Error(`${tag}/${f.id}: hole 피처는 조립 배치에 쓸 수 없습니다`);
    const tf = f.transform ?? {};
    const num = mulMV(Rp, (tf.position ?? [0, 0, 0]) as number[]).map((x, i) => round(x + pos[i]));
    const position = num.map((x, i) => (offset[i] ? `${x} + ${offset[i]}` : x));
    return { ...f, id: `${tag}_${f.id}`, name: `[${label}] ${f.name ?? f.id}`, transform: { rotation: euler(mul(Rp, rotM((tf.rotation ?? [0, 0, 0]) as V3))), position } };
  });
}
