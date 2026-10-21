// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ShowcaseBar, type ShowcaseBarProps } from "./ShowcaseBar";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const roots: Root[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.innerHTML = "";
});

function setup(props: Partial<ShowcaseBarProps> = {}) {
  const calls: string[] = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() =>
    root.render(
      <ShowcaseBar
        turntable={false}
        onToggleTurntable={() => calls.push("turntable")}
        onView={(v) => calls.push(`view:${v}`)}
        compare={null}
        onToggleCompare={() => calls.push("compare")}
        layer={null}
        height={25}
        onToggleLayer={() => calls.push("layer")}
        onLayerRatio={(r) => calls.push(`ratio:${r}`)}
        {...props}
      />,
    ),
  );
  const btn = (label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(label))!;
  return { host, calls, btn };
}

describe("ShowcaseBar", () => {
  it("회전·시점·비교·적층 버튼이 콜백을 부른다", () => {
    const { calls, btn } = setup();
    act(() => btn("회전").click());
    act(() => btn("정면").click());
    act(() => btn("위").click());
    act(() => btn("옆").click());
    act(() => btn("아이소").click());
    act(() => btn("비교").click());
    act(() => btn("적층").click());
    expect(calls).toEqual(["turntable", "view:front", "view:top", "view:side", "view:iso", "compare", "layer"]);
  });

  it("켜진 상태를 aria-pressed로 보여준다", () => {
    const { btn } = setup({ turntable: true, compare: { label: "#3 (14:02)" }, layer: { playing: true, ratio: 0.5 } });
    expect(btn("회전").getAttribute("aria-pressed")).toBe("true");
    expect(btn("비교").getAttribute("aria-pressed")).toBe("true");
    expect(btn("■").getAttribute("aria-pressed")).toBe("true");
  });

  it("비교 중이면 대상과 상태를 보여준다", () => {
    expect(setup({ compare: { label: "#3 (14:02)" } }).host.textContent).toContain("#3 (14:02) 과 비교 중");
    expect(setup({ compare: { label: "#3", status: "불러오는 중…" } }).host.textContent).toContain("불러오는 중…");
  });

  it("적층 중이면 슬라이더와 현재 높이를 보여주고, 슬라이더가 비율을 바꾼다", () => {
    const { host, calls } = setup({ layer: { playing: false, ratio: 0.5 }, height: 25 });
    expect(host.textContent).toContain("12.5 / 25.0 mm");
    const slider = host.querySelector<HTMLInputElement>("input[type=range]")!;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(slider, "0.25");
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(calls).toEqual(["ratio:0.25"]);
  });

  it("적층이 꺼져 있으면 슬라이더가 없다", () => {
    expect(setup().host.querySelector("input[type=range]")).toBeNull();
  });
});
