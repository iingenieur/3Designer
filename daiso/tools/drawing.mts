// 부품 파일을 3각법 3면도 SVG(정면·평면·우측면 + 외곽 치수 + 파라미터 표)로 그린다.
// 사용법(저장소 루트): npx tsx daiso/tools/drawing.mts "<파일.3d.json>::<도면 제목>" ...
// 결과: 같은 폴더의 <파일>.drawing.svg
import { readFileSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { drawProjection, type Drawing } from "replicad";
import { parsePart } from "../../server/validate";
import { resolvePart } from "../../src/model/resolve";
import { evaluateFeatures } from "../../src/kernel/evaluate";
import { initKernelForNode } from "../../src/kernel/node";

type Box = { x0: number; y0: number; x1: number; y1: number };
const SCALES = [3, 2, 1.5, 1, 0.75, 0.5];
const AREA = { w: 300, h: 230 }; // 뷰 3개가 들어갈 영역(도면 단위)
const GAP = 28;
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

function bounds(d: Drawing): Box {
  const [[x0, y0], [x1, y1]] = d.boundingBox.bounds;
  return { x0, y0, x1, y1 };
}

function paths(d: Drawing): string[] {
  return (d.toSVGPaths() as (string | string[])[]).flat();
}

/** 화살표 양끝 치수선. (x1,y1)→(x2,y2)는 도면 좌표, 글자는 실제 mm */
function dim(x1: number, y1: number, x2: number, y2: number, text: string, vertical: boolean): string {
  const tx = (x1 + x2) / 2, ty = (y1 + y2) / 2;
  const label = vertical
    ? `<text x="${tx - 3}" y="${ty}" transform="rotate(-90 ${tx - 3} ${ty})" text-anchor="middle" class="dim">${text}</text>`
    : `<text x="${tx}" y="${ty - 2.5}" text-anchor="middle" class="dim">${text}</text>`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="dl" marker-start="url(#a)" marker-end="url(#a)"/>${label}`;
}

function sheet(title: string, file: string, part: { parameters: Record<string, number> }, views: Record<"front" | "top" | "right", { visible: Drawing; hidden: Drawing }>): string {
  const b = { front: bounds(views.front.visible), top: bounds(views.top.visible), right: bounds(views.right.visible) };
  const W = (k: keyof typeof b) => b[k].x1 - b[k].x0, H = (k: keyof typeof b) => b[k].y1 - b[k].y0;
  const totalW = (s: number) => (W("front") + W("right")) * s + GAP;
  const totalH = (s: number) => (H("top") + H("front")) * s + GAP;
  const s = SCALES.find((k) => totalW(k) <= AREA.w && totalH(k) <= AREA.h) ?? SCALES[SCALES.length - 1];
  const left = 30, topY = 30;
  // 3각법: 평면도는 정면도 위, 우측면도는 정면도 오른쪽
  const pos = {
    top: { X: left, Y: topY },
    front: { X: left, Y: topY + H("top") * s + GAP },
    right: { X: left + W("front") * s + GAP, Y: topY + H("top") * s + GAP },
  };
  const out: string[] = [];
  const names = { front: "정면도", top: "평면도", right: "우측면도" };
  for (const k of ["front", "top", "right"] as const) {
    const { X, Y } = pos[k];
    const bx = b[k];
    // 도면 y는 위가 +, SVG 경로는 이미 y가 뒤집혀 있다
    const tf = `translate(${X - bx.x0 * s} ${Y + bx.y1 * s}) scale(${s})`;
    out.push(`<g transform="${tf}">${paths(views[k].hidden).map((d) => `<path d="${d}" class="hid"/>`).join("")}${paths(views[k].visible).map((d) => `<path d="${d}" class="vis"/>`).join("")}</g>`);
    const w = W(k) * s, h = H(k) * s;
    out.push(`<text x="${X}" y="${Y - 6}" class="vl">${names[k]}</text>`);
    // 외곽 치수: 가로는 아래, 세로는 왼쪽 (우측면도 세로는 정면도와 같아 생략)
    out.push(dim(X, Y + h + 9, X + w, Y + h + 9, f1(W(k)), false));
    if (k !== "right") out.push(dim(X - 9, Y + h, X - 9, Y, f1(H(k)), true));
  }
  const used = { w: left + totalW(s) + 20, h: topY + totalH(s) + 30 };
  const params = Object.entries(part.parameters);
  const tableX = Math.max(used.w, 250), rowH = 6.2;
  const sheetW = tableX + 116, sheetH = Math.max(used.h, 40 + params.length * rowH + 60, 210);
  const table = params.map(([k, v], i) => `<text x="${tableX + 4}" y="${44 + i * rowH}" class="pk">${esc(k)}</text><text x="${tableX + 98}" y="${44 + i * rowH}" text-anchor="end" class="pv">${v}</text>`).join("");
  const tb = sheetH - 34;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheetW} ${sheetH}" width="${sheetW * 4}" height="${sheetH * 4}" font-family="Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif">
<defs><marker id="a" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="#2f6fed"/></marker></defs>
<style>.vis{fill:none;stroke:#1f2d4d;stroke-width:0.45px;vector-effect:non-scaling-stroke;stroke-linejoin:round}.hid{fill:none;stroke:#9aa6bf;stroke-width:0.3px;stroke-dasharray:1.6 1.2;vector-effect:non-scaling-stroke}.dl{stroke:#2f6fed;stroke-width:0.3px}.dim{font-size:4.2px;fill:#2f6fed}.vl{font-size:4.6px;fill:#555;font-weight:600}.pk{font-size:3.8px;fill:#333;font-family:ui-monospace,Menlo,monospace}.pv{font-size:3.8px;fill:#333;font-family:ui-monospace,Menlo,monospace}.t{font-size:7px;font-weight:700;fill:#1f2d4d}.s{font-size:3.8px;fill:#555}</style>
<rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="#fff"/>
<rect x="6" y="6" width="${sheetW - 12}" height="${sheetH - 12}" fill="none" stroke="#1f2d4d" stroke-width="0.6"/>
${out.join("\n")}
<rect x="${tableX}" y="30" width="102" height="${params.length * rowH + 10}" fill="#f6f8fc" stroke="#dde3ee" stroke-width="0.3"/>
<text x="${tableX + 4}" y="36.5" class="vl">파라미터 (mm · 도)</text>
${table}
<rect x="${tableX}" y="${tb}" width="102" height="22" fill="#fff" stroke="#1f2d4d" stroke-width="0.4"/>
<text x="${tableX + 4}" y="${tb + 9}" class="t">${esc(title)}</text>
<text x="${tableX + 4}" y="${tb + 16}" class="s">${esc(file)} · 척도 ${s}:1 · 3각법 · 단위 mm</text>
</svg>
`;
}

await initKernelForNode();
for (const arg of process.argv.slice(2)) {
  const [file, title = basename(arg)] = arg.split("::");
  const { part, schema } = parsePart(readFileSync(file, "utf8"));
  if (!part) throw new Error(`${file}: ${JSON.stringify(schema)}`);
  const { shape, errors } = evaluateFeatures(resolvePart(part).resolved);
  if (!shape || errors.length) throw new Error(`${file}: ${JSON.stringify(errors)}`);
  const views = {
    front: drawProjection(shape.clone(), "front"),
    // replicad의 "bottom"이 +Z에서 내려다본 평면도, "left"가 +X에서 본 우측면도다 (이름이 반대)
    top: drawProjection(shape.clone(), "bottom"),
    right: drawProjection(shape.clone(), "left"),
  };
  const out = file.replace(/\.3d\.json$/, ".drawing.svg");
  writeFileSync(out, sheet(title, basename(file), part, views));
  console.log("→", out);
}
process.exit(0);
