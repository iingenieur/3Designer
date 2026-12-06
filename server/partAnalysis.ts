import { measureVolume } from "replicad";
import { resolvePart } from "../src/model/resolve";
import { evaluateFeatures } from "../src/kernel/evaluate";
import { initKernelForNode } from "../src/kernel/node";
import { isFatalKernelError } from "../src/kernel/errors";
import { parsePart } from "./validate";
import { renderThumbnail } from "./thumbnail";
import type { PartAnalysis } from "./protocol";

const round1 = (v: number) => Math.round(v * 10) / 10;
const MESH_OPTIONS = { tolerance: 0.1, angularTolerance: 0.4 };

/**
 * Evaluates a model file's text for the explorer: size, volume, error count and a thumbnail.
 * Fatal kernel errors are rethrown so the caller can restart the process.
 */
export async function analyzePart(text: string): Promise<PartAnalysis> {
  const { part, schema } = parsePart(text);
  if (!part) return { size: null, volume: null, errors: schema.length, thumb: null };
  if (part.features.length === 0) return { size: null, volume: null, errors: 0, thumb: null };
  await initKernelForNode();
  const { resolved, errors: exprErrors } = resolvePart(part);
  const { shape, errors: kernelErrors } = evaluateFeatures(resolved);
  const errors = exprErrors.length + kernelErrors.length;
  if (!shape) return { size: null, volume: null, errors, thumb: null };
  try {
    const volume = measureVolume(shape);
    if (volume <= 0) return { size: null, volume: null, errors, thumb: null };
    const [min, max] = shape.boundingBox.bounds;
    const mesh = shape.mesh(MESH_OPTIONS);
    const png = renderThumbnail({ positions: mesh.vertices, indices: mesh.triangles });
    return {
      size: [round1(max[0] - min[0]), round1(max[1] - min[1]), round1(max[2] - min[2])],
      volume: round1(volume),
      errors,
      thumb: png ? `data:image/png;base64,${png.toString("base64")}` : null,
    };
  } catch (e) {
    if (isFatalKernelError(e)) throw e;
    return { size: null, volume: null, errors: errors + 1, thumb: null };
  } finally {
    shape.delete();
  }
}
