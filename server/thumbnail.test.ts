import { describe, it, expect } from "vitest";
import { inflateSync } from "node:zlib";
import { renderThumbnail } from "./thumbnail";

/** Unit cube as 12 triangles */
function cube() {
  const positions = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1];
  const quads = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const indices = quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]);
  return { positions, indices };
}

/** Decodes our own encoder's output (filter 0, single IDAT) into RGBA rows. */
function decode(png: Buffer) {
  const width = png.readUInt32BE(16);
  const idatLen = png.readUInt32BE(33);
  const raw = inflateSync(png.subarray(41, 41 + idatLen));
  const alpha = (x: number, y: number) => raw[y * (width * 4 + 1) + 1 + x * 4 + 3];
  return { width, alpha };
}

describe("renderThumbnail", () => {
  it("PNG를 만들고 가운데는 불투명, 모서리는 투명", () => {
    const png = renderThumbnail(cube(), 64)!;
    expect(png.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const { width, alpha } = decode(png);
    expect(width).toBe(64);
    expect(alpha(32, 32)).toBe(255);
    expect(alpha(0, 0)).toBe(0);
  });

  it("빈 메시는 null", () => {
    expect(renderThumbnail({ positions: [], indices: [] })).toBeNull();
  });
});
