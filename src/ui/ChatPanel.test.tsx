// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ChatPanel, type ChatPanelProps } from "./ChatPanel";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // jsdom에는 없다
  Element.prototype.scrollIntoView = () => {};
});

const roots: Root[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.innerHTML = "";
});

function setup(props: Partial<ChatPanelProps> = {}) {
  const sent: string[] = [];
  let resets = 0;
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <ChatPanel
        turns={[]}
        busy={false}
        disabled={false}
        large={false}
        onSend={(t) => sent.push(t)}
        onReset={() => resets++}
        {...props}
      />,
    ),
  );
  const textarea = host.querySelector("textarea")!;
  return { host, textarea, sent, resets: () => resets };
}

function type(textarea: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  act(() => {
    setter.call(textarea, value);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function pressEnter(textarea: HTMLTextAreaElement, init: KeyboardEventInit = {}) {
  act(() => {
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true, ...init }));
  });
}

describe("ChatPanel", () => {
  it("턴·도구 칩·오류를 보여준다", () => {
    const { host } = setup({
      turns: [
        { role: "user", text: "바닥 넓혀줘", tools: [] },
        { role: "assistant", text: "넓혔어요", tools: ["⚙ 치수 변경: D → 55"], error: "답변이 중간에 끊겼습니다" },
      ],
    });
    expect(host.textContent).toContain("바닥 넓혀줘");
    expect(host.textContent).toContain("넓혔어요");
    expect(host.textContent).toContain("⚙ 치수 변경: D → 55");
    expect(host.textContent).toContain("답변이 중간에 끊겼습니다");
  });

  it("Enter로 보내고 입력창을 비운다", () => {
    const { textarea, sent } = setup();
    type(textarea, "  고리를 두껍게  ");
    pressEnter(textarea);
    expect(sent).toEqual(["고리를 두껍게"]);
    expect(textarea.value).toBe("");
  });

  it("Shift+Enter와 한글 조합 중 Enter는 보내지 않는다", () => {
    const { textarea, sent } = setup();
    type(textarea, "고리");
    pressEnter(textarea, { shiftKey: true });
    pressEnter(textarea, { isComposing: true });
    expect(sent).toEqual([]);
  });

  it("빈 입력은 보내지 않는다", () => {
    const { textarea, sent } = setup();
    type(textarea, "   ");
    pressEnter(textarea);
    expect(sent).toEqual([]);
  });

  it("답변 중이면 입력을 잠그고 생각 중을 보여준다", () => {
    const { host, textarea } = setup({ busy: true, turns: [{ role: "user", text: "a", tools: [] }, { role: "assistant", text: "", tools: [] }] });
    expect(textarea.disabled).toBe(true);
    expect(host.textContent).toContain("생각 중…");
  });

  it("연결이 없으면 입력을 잠근다", () => {
    const { textarea } = setup({ disabled: true });
    expect(textarea.disabled).toBe(true);
  });

  it("새 대화 버튼", () => {
    const { host, resets } = setup({ turns: [{ role: "user", text: "a", tools: [] }] });
    const button = [...host.querySelectorAll("button")].find((b) => b.textContent === "새 대화")!;
    act(() => button.click());
    expect(resets()).toBe(1);
  });
});
