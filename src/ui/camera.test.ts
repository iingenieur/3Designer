import { describe, it, expect } from "vitest";
import { presetCamera, easeOut, type Bounds } from "./camera";

const box: Bounds = [
  [-40, -20, 0],
  [40, 20, 30],
];

describe("presetCamera", () => {
  it("bounds 중심을 바라본다", () => {
    expect(presetCamera(box, "iso", 45).target).toEqual([0, 0, 15]);
  });

  it("정면은 -Y, 위는 +Z, 옆은 +X 쪽에서 본다", () => {
    const front = presetCamera(box, "front", 45).position;
    expect(front[0]).toBeCloseTo(0);
    expect(front[1]).toBeLessThan(-20);
    expect(front[2]).toBeCloseTo(15);
    const top = presetCamera(box, "top", 45).position;
    expect(top[2]).toBeGreaterThan(30);
    const side = presetCamera(box, "side", 45).position;
    expect(side[0]).toBeGreaterThan(40);
  });

  it("거리는 크기에 비례한다", () => {
    const big: Bounds = [
      [-80, -40, 0],
      [80, 40, 60],
    ];
    const dist = (b: Bounds) => {
      const { position: p, target: t } = presetCamera(b, "iso", 45);
      return Math.hypot(p[0] - t[0], p[1] - t[1], p[2] - t[2]);
    };
    expect(dist(big)).toBeCloseTo(dist(box) * 2);
  });

  it("크기가 0이어도 거리가 있다", () => {
    const { position, target } = presetCamera([[1, 1, 1], [1, 1, 1]], "front", 45);
    expect(Math.hypot(position[0] - target[0], position[1] - target[1], position[2] - target[2])).toBeGreaterThan(0);
  });
});

describe("easeOut", () => {
  it("0→0, 1→1, 범위 밖은 자른다, 앞쪽이 빠르다", () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(2)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
  });
});
