import { writeFileSync } from "node:fs";
import { parsePart } from "./validate";
import { resolvePart } from "../src/model/resolve";
import { evaluateFeatures } from "../src/kernel/evaluate";
import { initKernelForNode } from "../src/kernel/node";
import { shapeToSTL } from "../src/kernel/toMesh";

/** 모델(JSON 텍스트)을 커널로 평가해 바이너리 STL로 쓴다. 오류가 있으면 던진다. 반환값은 바이트 수. */
export async function exportStl(modelText: string, outPath: string): Promise<number> {
  const { part, schema } = parsePart(modelText);
  if (!part) throw new Error(`스키마 오류: ${JSON.stringify(schema)}`);
  await initKernelForNode();
  const { resolved, errors } = resolvePart(part);
  const { shape, errors: kernelErrors } = evaluateFeatures(resolved);
  if (errors.length || kernelErrors.length || !shape) {
    shape?.delete();
    throw new Error(`피처 오류: ${JSON.stringify([...errors, ...kernelErrors])}`);
  }
  try {
    const buf = Buffer.from(await shapeToSTL(shape));
    writeFileSync(outPath, buf);
    return buf.length;
  } finally {
    shape.delete();
  }
}
