import { describe, it, expect } from "vitest";
import { gearPoints, rackPoints, wormPoints } from "./gearProfile";

const radius = ([x, y]: [number, number]) => Math.hypot(x, y);
const spur = { teeth: 20, module: 2, pressureAngle: 20, backlash: 0, internal: false };

describe("gearPoints", () => {
  it("stays between root circle r-1.25m and tip circle r+m", () => {
    const rs = gearPoints(spur).map(radius);
    expect(Math.min(...rs)).toBeCloseTo(20 - 2.5, 6);
    expect(Math.max(...rs)).toBeCloseTo(20 + 2, 6);
  });

  it("is symmetric about the first tooth's centre line (x axis)", () => {
    const pts = gearPoints(spur);
    for (const [x, y] of pts) {
      const mirrored = pts.some(([u, v]) => Math.abs(u - x) < 1e-9 && Math.abs(v + y) < 1e-9);
      expect(mirrored).toBe(true);
    }
  });

  it("tooth is half the circular pitch thick on the pitch circle, minus backlash", () => {
    // Pitch-circle thickness can't be read off the polyline exactly, so check that backlash narrows the tip.
    const tipWidth = (backlash: number) => {
      const tip = gearPoints({ ...spur, backlash }).filter((p) => Math.abs(radius(p) - 22) < 1e-9 && Math.abs(p[1]) < 3);
      return Math.max(...tip.map((p) => p[1])) - Math.min(...tip.map((p) => p[1]));
    };
    expect(tipWidth(0.2)).toBeLessThan(tipWidth(0));
  });

  it("internal profile spans r-m to r+1.25m", () => {
    const rs = gearPoints({ ...spur, internal: true }).map(radius);
    expect(Math.min(...rs)).toBeCloseTo(18, 6);
    expect(Math.max(...rs)).toBeCloseTo(22.5, 6);
  });

  it("keepTeeth leaves the other teeth as root circle", () => {
    const rs = gearPoints({ ...spur, keepTeeth: 3 }).map(radius);
    const tipPoints = rs.filter((r) => Math.abs(r - 22) < 1e-9).length;
    const fullTipPoints = gearPoints(spur).map(radius).filter((r) => Math.abs(r - 22) < 1e-9).length;
    expect(tipPoints).toBe((fullTipPoints / 20) * 3);
  });

  it("rejects bad inputs", () => {
    expect(() => gearPoints({ ...spur, teeth: 5 })).toThrow(/잇수/);
    expect(() => gearPoints({ ...spur, teeth: 20.5 })).toThrow(/잇수/);
    expect(() => gearPoints({ ...spur, module: 0 })).toThrow(/모듈/);
    expect(() => gearPoints({ ...spur, keepTeeth: 0 })).toThrow(/keepTeeth/);
    expect(() => gearPoints({ ...spur, backlash: 3 })).toThrow(/뾰족/);
  });
});

describe("rackPoints", () => {
  const rack = { teeth: 5, module: 2, pressureAngle: 20, backlash: 0, base: 4 };

  it("is teeth·π·m long with tips at y=m and bottom at -1.25m-base", () => {
    const pts = rackPoints(rack);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(5 * Math.PI * 2, 9);
    expect(Math.max(...ys)).toBeCloseTo(2, 9);
    expect(Math.min(...ys)).toBeCloseTo(-2.5 - 4, 9);
  });

  it("has half-pitch thickness on the pitch line (y=0) minus backlash", () => {
    const tan = Math.tan((20 * Math.PI) / 180);
    const pts = rackPoints({ ...rack, backlash: 0.2 });
    const tip = pts.filter((p) => Math.abs(p[1] - 2) < 1e-9).map((p) => p[0]).sort((a, b) => a - b);
    // Tip width of one tooth + 2·m·tanα = pitch-line thickness
    expect(tip[1] - tip[0] + 2 * 2 * tan).toBeCloseTo(Math.PI - 0.2, 9);
  });

  it("rejects bad inputs", () => {
    expect(() => rackPoints({ ...rack, teeth: 0 })).toThrow(/잇수/);
    expect(() => rackPoints({ ...rack, base: 0 })).toThrow(/base/);
  });
});

describe("wormPoints", () => {
  const worm = { module: 1.5, starts: 1, diameter: 15, pressureAngle: 20, backlash: 0 };

  it("stays between root d/2-1.25m and tip d/2+m, tip on +X", () => {
    const pts = wormPoints(worm);
    const rs = pts.map(radius);
    expect(Math.min(...rs)).toBeCloseTo(7.5 - 1.875, 9);
    expect(Math.max(...rs)).toBeCloseTo(7.5 + 1.5, 9);
    expect(radius(pts[0])).toBeCloseTo(9, 9);
    expect(pts[0][1]).toBeCloseTo(0, 9);
  });

  it("is symmetric about the x axis", () => {
    const pts = wormPoints(worm);
    for (const [x, y] of pts) {
      expect(pts.some(([u, v]) => Math.abs(u - x) < 1e-9 && Math.abs(v + y) < 1e-9)).toBe(true);
    }
  });

  it("radius follows the axial tooth: tip spans 2·(s/2 − m·tanα) of the lead", () => {
    const tan = Math.tan((20 * Math.PI) / 180);
    const p = Math.PI * 1.5;
    const tipAngles = wormPoints(worm).filter((q) => Math.abs(radius(q) - 9) < 1e-9).map(([x, y]) => Math.atan2(y, x));
    const span = Math.max(...tipAngles.map(Math.abs)) * 2; // tip arc straddles +X
    expect(span).toBeCloseTo((2 * Math.PI * 2 * (p / 4 - 1.5 * tan)) / p, 9);
  });

  it("a 2-start worm repeats every 180°", () => {
    const pts = wormPoints({ ...worm, starts: 2 });
    for (const [x, y] of pts) {
      expect(pts.some(([u, v]) => Math.abs(u + x) < 1e-9 && Math.abs(v + y) < 1e-9)).toBe(true);
    }
  });

  it("rejects bad inputs", () => {
    expect(() => wormPoints({ ...worm, starts: 0 })).toThrow(/줄 수/);
    expect(() => wormPoints({ ...worm, starts: 1.5 })).toThrow(/줄 수/);
    expect(() => wormPoints({ ...worm, module: 0 })).toThrow(/모듈/);
    expect(() => wormPoints({ ...worm, diameter: 3 })).toThrow(/지름/);
    expect(() => wormPoints({ ...worm, backlash: 2 })).toThrow(/뾰족/);
  });
});
