// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HistoryPanel } from "./HistoryPanel";
import type { HistoryEntry } from "../../server/protocol";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const roots: Root[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.innerHTML = "";
});

const ENTRIES: HistoryEntry[] = [
  { id: 3, time: "2026-10-18T05:02:00.000Z", label: "폰이 흔들린대", source: "chat" },
  { id: 2, time: "2026-10-18T05:01:00.000Z", label: "직접 수정", source: "ui" },
  { id: 1, time: "2026-10-18T05:00:00.000Z", label: "열었을 때", source: "open" },
];

function setup(entries: HistoryEntry[], comparing: number | null = null) {
  const compared: number[] = [];
  const restored: number[] = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(<HistoryPanel entries={entries} comparing={comparing} onCompare={(id) => compared.push(id)} onRestore={(id) => restored.push(id)} />),
  );
  return { host, compared, restored };
}

const button = (host: HTMLElement, id: number, name: string) =>
  [...host.querySelectorAll<HTMLElement>(`[data-id="${id}"] button`)].find((b) => b.textContent === name)!;

describe("HistoryPanel", () => {
  it("항목을 번호·라벨·출처 아이콘과 함께 최신순으로 보여준다", () => {
    const { host } = setup(ENTRIES);
    const rows = [...host.querySelectorAll<HTMLElement>("[data-id]")];
    expect(rows.map((r) => r.dataset.id)).toEqual(["3", "2", "1"]);
    expect(rows[0].textContent).toContain("💬");
    expect(rows[0].textContent).toContain("폰이 흔들린대");
    expect(rows[0].textContent).toContain("#3");
    expect(rows[1].textContent).toContain("✋");
  });

  it("최신 항목은 현재 상태라 비교·되돌리기 버튼이 없다", () => {
    const { host } = setup(ENTRIES);
    expect(host.querySelector('[data-id="3"] button')).toBeNull();
    expect(host.querySelector('[data-id="3"]')!.textContent).toContain("현재");
  });

  it("비교·되돌리기 콜백", () => {
    const { host, compared, restored } = setup(ENTRIES);
    act(() => button(host, 2, "비교").click());
    act(() => button(host, 1, "되돌리기").click());
    expect(compared).toEqual([2]);
    expect(restored).toEqual([1]);
  });

  it("비교 중인 항목을 표시한다", () => {
    const { host } = setup(ENTRIES, 2);
    expect(host.querySelector('[data-id="2"]')!.getAttribute("aria-current")).toBe("true");
  });

  it("비어 있으면 안내 문구", () => {
    const { host } = setup([]);
    expect(host.textContent).toContain("아직 변경 이력이 없습니다");
  });
});
