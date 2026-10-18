import { describe, it, expect } from "vitest";
import { toolLabel } from "./toolLabels";

describe("toolLabel", () => {
  it("치수 변경", () => {
    expect(toolLabel("set_parameter", { name: "D", value: 55 })).toBe("⚙ 치수 변경: D → 55");
  });

  it("형상 추가는 이름, 없으면 타입", () => {
    expect(toolLabel("add_feature", { feature: { name: "고리", type: "box" } })).toBe("＋ 형상 추가: 고리");
    expect(toolLabel("add_feature", { feature: { type: "box" } })).toBe("＋ 형상 추가: box");
  });

  it("형상 수정·삭제·모델 다시 쓰기", () => {
    expect(toolLabel("update_feature", { id: "hook" })).toBe("✎ 형상 수정: hook");
    expect(toolLabel("delete_feature", { id: "hook" })).toBe("－ 형상 삭제: hook");
    expect(toolLabel("write_model", {})).toBe("↻ 모델 다시 쓰기");
  });

  it("조회 도구와 모르는 도구는 숨긴다", () => {
    for (const name of ["get_model", "validate", "screenshot", "unknown"]) expect(toolLabel(name, {})).toBeNull();
  });

  it("input 모양이 이상해도 던지지 않는다", () => {
    expect(toolLabel("set_parameter", null)).toBe("⚙ 치수 변경: ? → ?");
    expect(toolLabel("add_feature", "x")).toBe("＋ 형상 추가: ?");
    expect(toolLabel("update_feature", { id: {} })).toBe("✎ 형상 수정: ?");
  });
});
