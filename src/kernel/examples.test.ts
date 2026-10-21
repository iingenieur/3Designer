import { describe, it, expect, beforeAll } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { measureVolume } from "replicad";
import { initKernelForNode } from "./node";
import { evaluateFeatures } from "./evaluate";
import { PartSchema } from "../model/schema";
import { resolvePart } from "../model/resolve";
import { listModels } from "../../server/modelDir";

const dir = fileURLToPath(new URL("../../examples", import.meta.url));

beforeAll(initKernelForNode);

describe("examples", () => {
  // 하위 폴더의 조립 프로젝트(ark/, pi-case/ …)까지. 이름은 examples 기준 상대 경로
  for (const file of listModels(dir)) {
    it(`${file} builds without errors and matches snapshot`, () => {
      const part = PartSchema.parse(JSON.parse(readFileSync(join(dir, file), "utf8")));
      const { resolved, errors: exprErrors } = resolvePart(part);
      expect(exprErrors).toEqual([]);
      const { shape, errors } = evaluateFeatures(resolved);
      expect(errors).toEqual([]);
      expect(shape).not.toBeNull();
      const [[x0, y0, z0], [x1, y1, z1]] = shape!.boundingBox.bounds;
      const summary = {
        volume: Number(measureVolume(shape!).toFixed(2)),
        size: [x1 - x0, y1 - y0, z1 - z0].map((v) => Number(v.toFixed(2))),
        faces: shape!.faces.length,
      };
      expect(summary).toMatchSnapshot();
    });
  }
});
