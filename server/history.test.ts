import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync, appendFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { HistoryStore, MAX_ENTRIES } from "./history";

let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "3designer-history-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("HistoryStore", () => {
  it("기록을 최신순 메타로 돌려주고 텍스트는 get으로 읽는다", () => {
    const h = new HistoryStore(root);
    h.record("a.3d.json", "v1", "open", "처음 상태");
    h.record("a.3d.json", "v2", "chat", "바닥 넓혀줘");
    const list = h.list("a.3d.json");
    expect(list.map((e) => [e.id, e.source, e.label])).toEqual([
      [2, "chat", "바닥 넓혀줘"],
      [1, "open", "처음 상태"],
    ]);
    expect(list[0]).not.toHaveProperty("text");
    expect(typeof list[0].time).toBe("string");
    expect(h.get("a.3d.json", 1)).toBe("v1");
    expect(h.get("a.3d.json", 9)).toBeNull();
  });

  it("직전과 같은 텍스트는 기록하지 않는다", () => {
    const h = new HistoryStore(root);
    expect(h.record("a.3d.json", "v1", "open", "처음 상태")).toBe(true);
    expect(h.record("a.3d.json", "v1", "external", "외부 수정")).toBe(false);
    expect(h.list("a.3d.json")).toHaveLength(1);
  });

  it("라벨은 60자로 자른다", () => {
    const h = new HistoryStore(root);
    h.record("a.3d.json", "v1", "chat", "가".repeat(100));
    expect(h.list("a.3d.json")[0].label).toBe("가".repeat(59) + "…");
  });

  it(`파일당 ${MAX_ENTRIES}개까지만 남기고 번호는 계속 이어 간다`, () => {
    const h = new HistoryStore(root);
    for (let i = 1; i <= MAX_ENTRIES + 5; i++) h.record("a.3d.json", `v${i}`, "ui", "직접 수정");
    const list = h.list("a.3d.json");
    expect(list).toHaveLength(MAX_ENTRIES);
    expect(list[0].id).toBe(MAX_ENTRIES + 5);
    expect(list.at(-1)!.id).toBe(6);
    h.record("a.3d.json", "next", "ui", "직접 수정");
    expect(h.list("a.3d.json")[0].id).toBe(MAX_ENTRIES + 6);
  });

  it("새 인스턴스에서도 남아 있고, 하위 폴더 모델은 같은 구조로 저장된다", () => {
    new HistoryStore(root).record("ark/body.3d.json", "v1", "open", "처음 상태");
    const file = join(root, ".3designer", "history", "ark", "body.3d.json.jsonl");
    expect(readFileSync(file, "utf8")).toContain('"v1"');
    expect(new HistoryStore(root).get("ark/body.3d.json", 1)).toBe("v1");
  });

  it("깨진 줄은 건너뛴다", () => {
    const h = new HistoryStore(root);
    h.record("a.3d.json", "v1", "open", "처음 상태");
    appendFileSync(join(root, ".3designer", "history", "a.3d.json.jsonl"), "{깨짐\n");
    h.record("a.3d.json", "v2", "ui", "직접 수정");
    expect(new HistoryStore(root).list("a.3d.json").map((e) => e.id)).toEqual([2, 1]);
  });

  it("기록이 없으면 빈 목록", () => {
    expect(new HistoryStore(root).list("none.3d.json")).toEqual([]);
  });
});
