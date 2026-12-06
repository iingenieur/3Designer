import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Catalog, firstParagraph, type Analyze } from "./catalog";
import type { PartAnalysis } from "./protocol";

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "3designer-catalog-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function put(rel: string, text = "{}") {
  mkdirSync(join(root, rel, ".."), { recursive: true });
  writeFileSync(join(root, rel), text);
}

const fake = (errors = 0): PartAnalysis => ({ size: [1, 2, 3], volume: 6, errors, thumb: null });

describe("firstParagraph", () => {
  it("제목·코드·표를 건너뛰고 첫 문단을 한 줄로", () => {
    const md = "# 제목\n\n```\ncode\n```\n\n| a | b |\n\n라즈베리파이 **케이스**\n[본체](x.md)와 뚜껑.\n\n둘째 문단";
    expect(firstParagraph(md)).toBe("라즈베리파이 케이스 본체와 뚜껑.");
  });

  it("문단이 없으면 null, 길면 자른다", () => {
    expect(firstParagraph("# 제목만\n")).toBeNull();
    expect(firstParagraph("가".repeat(500))!.length).toBe(200);
  });
});

describe("Catalog", () => {
  it("최상위 폴더별로 묶고 하위 폴더는 group, 루트 모델은 이름 없는 프로젝트로 맨 뒤에", () => {
    put("pi-case/pi-case-lid.3d.json");
    put("pi-case/pi-case-base.3d.json");
    put("pi-case/pi-case-base.stl", "solid");
    put("pi-case/README.md", "# Pi 케이스\n\n본체와 뚜껑 한 쌍.");
    put("fan/test/fit.3d.json");
    put("loose.3d.json");
    const catalog = new Catalog(root, async () => fake(), () => {});
    const projects = catalog.projects();
    expect(projects.map((p) => p.name)).toEqual(["fan", "pi-case", ""]);
    const pi = projects[1];
    expect(pi.description).toBe("본체와 뚜껑 한 쌍.");
    expect(pi.parts.map((p) => [p.name, p.group, p.hasStl])).toEqual([
      ["pi-case-base", "", true],
      ["pi-case-lid", "", false],
    ]);
    expect(projects[0].parts[0]).toMatchObject({ path: "fan/test/fit.3d.json", group: "test" });
    expect(projects[2].parts[0]).toMatchObject({ path: "loose.3d.json", group: "" });
  });

  it("평가는 백그라운드로 하나씩, 끝나면 알리고 내용 해시로 디스크에 캐시한다", async () => {
    put("a/x.3d.json", '{"v":1}');
    put("a/y.3d.json", '{"v":1}'); // 같은 내용 → 한 번만 평가
    const analyze = vi.fn<Analyze>(async () => fake(2));
    const onAnalyzed = vi.fn();
    const catalog = new Catalog(root, analyze, onAnalyzed);
    expect(catalog.projects()[0].parts.map((p) => p.analysis)).toEqual([null, null]);
    await vi.waitFor(() => expect(onAnalyzed).toHaveBeenCalled());
    expect(analyze).toHaveBeenCalledTimes(1);
    expect(catalog.projects()[0].parts.map((p) => p.analysis?.errors)).toEqual([2, 2]);

    // 새 인스턴스(서버 재시작)는 디스크 캐시를 읽고 다시 평가하지 않는다
    const again = vi.fn<Analyze>(async () => fake());
    expect(new Catalog(root, again, () => {}).projects()[0].parts[0].analysis?.errors).toBe(2);
    expect(again).not.toHaveBeenCalled();
  });

  it("내용이 바뀌면 다시 평가하고, 평가 실패는 오류 1개로 보이되 디스크에 남기지 않는다", async () => {
    put("a/x.3d.json", '{"v":1}');
    const onAnalyzed = vi.fn();
    const catalog = new Catalog(root, async () => Promise.reject(new Error("boom")), onAnalyzed);
    vi.spyOn(console, "error").mockImplementation(() => {});
    catalog.projects();
    await vi.waitFor(() => expect(onAnalyzed).toHaveBeenCalledTimes(1));
    expect(catalog.projects()[0].parts[0].analysis).toEqual({ size: null, volume: null, errors: 1, thumb: null });

    put("a/x.3d.json", '{"v":2}');
    expect(catalog.projects()[0].parts[0].analysis).toBeNull();
    await vi.waitFor(() => expect(onAnalyzed).toHaveBeenCalledTimes(2));

    const fresh = vi.fn<Analyze>(async () => fake());
    new Catalog(root, fresh, () => {}).projects();
    expect(fresh).toHaveBeenCalled(); // 실패한 해시는 캐시에 없다
  });
});
