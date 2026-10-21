import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listModels, resolveModel, pickInitialModel } from "./modelDir";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "3designer-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("listModels", () => {
  it("lists *.3d.json basenames sorted, ignoring errors files and other files", () => {
    writeFileSync(join(dir, "b.3d.json"), "{}");
    writeFileSync(join(dir, "a.3d.json"), "{}");
    writeFileSync(join(dir, "a.3d.errors.json"), "{}");
    writeFileSync(join(dir, "notes.json"), "{}");
    writeFileSync(join(dir, "part.stl"), "");
    mkdirSync(join(dir, "sub.3d.json")); // 디렉터리는 제외
    expect(listModels(dir)).toEqual(["a.3d.json", "b.3d.json"]);
  });

  it("includes models in subfolders as relative paths, up to depth 3", () => {
    writeFileSync(join(dir, "top.3d.json"), "{}");
    mkdirSync(join(dir, "ark", "a", "b", "c"), { recursive: true });
    writeFileSync(join(dir, "ark", "body.3d.json"), "{}");
    writeFileSync(join(dir, "ark", "a", "b", "deep.3d.json"), "{}");
    writeFileSync(join(dir, "ark", "a", "b", "c", "too-deep.3d.json"), "{}");
    expect(listModels(dir)).toEqual(["ark/a/b/deep.3d.json", "ark/body.3d.json", "top.3d.json"]);
  });

  it("skips hidden folders and node_modules", () => {
    mkdirSync(join(dir, ".3designer"));
    mkdirSync(join(dir, "node_modules"));
    writeFileSync(join(dir, ".3designer", "h.3d.json"), "{}");
    writeFileSync(join(dir, "node_modules", "n.3d.json"), "{}");
    writeFileSync(join(dir, "a.3d.json"), "{}");
    expect(listModels(dir)).toEqual(["a.3d.json"]);
  });

  it("returns [] for a missing directory", () => {
    expect(listModels(join(dir, "nope"))).toEqual([]);
  });
});

describe("resolveModel", () => {
  it("resolves a listed relative path to an absolute path", () => {
    writeFileSync(join(dir, "a.3d.json"), "{}");
    mkdirSync(join(dir, "sub"));
    writeFileSync(join(dir, "sub", "b.3d.json"), "{}");
    expect(resolveModel(dir, "a.3d.json")).toBe(join(dir, "a.3d.json"));
    expect(resolveModel(dir, "sub/b.3d.json")).toBe(join(dir, "sub", "b.3d.json"));
  });

  it("rejects names that are not listed models (traversal, wrong suffix, missing)", () => {
    writeFileSync(join(dir, "a.3d.json"), "{}");
    writeFileSync(join(dir, "x.json"), "{}");
    expect(resolveModel(dir, "../a.3d.json")).toBeNull();
    expect(resolveModel(dir, "sub/a.3d.json")).toBeNull();
    expect(resolveModel(dir, join(dir, "a.3d.json"))).toBeNull();
    expect(resolveModel(dir, "x.json")).toBeNull();
    expect(resolveModel(dir, "missing.3d.json")).toBeNull();
    expect(resolveModel(dir, "")).toBeNull();
  });
});

describe("pickInitialModel", () => {
  it("returns a model file path as is", () => {
    const p = join(dir, "a.3d.json");
    writeFileSync(p, "{}");
    expect(pickInitialModel(p)).toBe(p);
  });

  it("picks the first model in a directory", () => {
    writeFileSync(join(dir, "b.3d.json"), "{}");
    writeFileSync(join(dir, "a.3d.json"), "{}");
    expect(pickInitialModel(dir)).toBe(join(dir, "a.3d.json"));
  });

  it("prefers a top-level model over subfolder models", () => {
    mkdirSync(join(dir, "ark"));
    writeFileSync(join(dir, "ark", "a.3d.json"), "{}");
    writeFileSync(join(dir, "z.3d.json"), "{}");
    expect(pickInitialModel(dir)).toBe(join(dir, "z.3d.json"));
  });

  it("falls back to a subfolder model", () => {
    mkdirSync(join(dir, "ark"));
    writeFileSync(join(dir, "ark", "a.3d.json"), "{}");
    expect(pickInitialModel(dir)).toBe(join(dir, "ark", "a.3d.json"));
  });

  it("returns null for an empty directory or a missing path", () => {
    expect(pickInitialModel(dir)).toBeNull();
    expect(pickInitialModel(join(dir, "nope.3d.json"))).toBeNull();
  });
});
