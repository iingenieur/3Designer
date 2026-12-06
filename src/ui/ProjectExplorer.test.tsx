// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { ProjectExplorer, formatSize, formatVolume } from "./ProjectExplorer";
import type { CatalogPart, CatalogProject } from "../../server/protocol";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const roots: Root[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.innerHTML = "";
});

function part(path: string, extra: Partial<CatalogPart> = {}): CatalogPart {
  const segments = path.split("/");
  return {
    path,
    name: segments.at(-1)!.replace(/\.3d\.json$/, ""),
    group: segments.slice(1, -1).join("/"),
    updatedAt: "2026-11-20T00:00:00.000Z",
    hasStl: false,
    analysis: { size: [92, 63, 27], volume: 22910, errors: 0, thumb: null },
    ...extra,
  };
}

const PROJECTS: CatalogProject[] = [
  {
    name: "fan",
    description: "흄 팬 케이스",
    updatedAt: "2026-11-20T00:00:00.000Z",
    parts: [part("fan/fan-case.3d.json", { hasStl: true }), part("fan/test/fit.3d.json", { analysis: { size: null, volume: null, errors: 2, thumb: null } })],
  },
  { name: "pi-case", description: null, updatedAt: "2026-11-19T00:00:00.000Z", parts: [part("pi-case/pi-case-base.3d.json", { analysis: null })] },
];

function setup(current: string | null) {
  const opened: string[] = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<ProjectExplorer projects={PROJECTS} current={current} onOpen={(p) => opened.push(p)} />));
  return { host, opened };
}

const click = (el: Element | null) => act(() => (el as HTMLElement).click());
const paths = (host: HTMLElement) => [...host.querySelectorAll("[data-path]")].map((e) => e.getAttribute("data-path"));

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("ProjectExplorer", () => {
  it("열린 파일이 없으면 프로젝트 카드 목록, 카드를 누르면 그 프로젝트의 부품", () => {
    const { host, opened } = setup(null);
    const cards = [...host.querySelectorAll("[data-project]")];
    expect(cards.map((c) => c.getAttribute("data-project"))).toEqual(["fan", "pi-case"]);
    expect(cards[0].textContent).toContain("부품 2");
    expect(cards[0].textContent).toContain("⚠ 2");
    expect(cards[0].querySelector("[data-description]")?.textContent).toBe("흄 팬 케이스");

    click(cards[0]);
    expect(paths(host)).toEqual(["fan/fan-case.3d.json", "fan/test/fit.3d.json"]);
    expect(host.textContent).toContain("📁 test"); // 하위 폴더 묶음
    expect(host.textContent).toContain("92×63×27 mm · 22.9 cm³");
    expect(host.textContent).toContain("형상 없음");
    click(host.querySelector('[data-path="fan/fan-case.3d.json"]'));
    expect(opened).toEqual(["fan/fan-case.3d.json"]);

    click([...host.querySelectorAll("button")].find((b) => b.textContent?.includes("모든 프로젝트"))!);
    expect(host.querySelectorAll("[data-project]")).toHaveLength(2);
  });

  it("열린 파일의 프로젝트로 바로 들어가고 그 부품을 강조한다", () => {
    const { host } = setup("pi-case/pi-case-base.3d.json");
    const row = host.querySelector('[data-path="pi-case/pi-case-base.3d.json"]')!;
    expect(row.getAttribute("aria-selected")).toBe("true");
    expect(row.textContent).toContain("평가 중…");
  });

  it("검색과 오류만 필터는 모든 프로젝트를 가로지른다", () => {
    const { host } = setup("pi-case/pi-case-base.3d.json");
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    type(input, "fit");
    expect(paths(host)).toEqual(["fan/test/fit.3d.json"]);
    type(input, "흄"); // 프로젝트 설명도 찾는다
    expect(paths(host)).toEqual(["fan/fan-case.3d.json", "fan/test/fit.3d.json"]);
    type(input, "");
    click([...host.querySelectorAll("button")].find((b) => b.textContent?.includes("오류만"))!);
    expect(paths(host)).toEqual(["fan/test/fit.3d.json"]);
  });
});

describe("formatters", () => {
  it("크기와 부피", () => {
    expect(formatSize([92, 63.25, 27])).toBe("92×63.3×27 mm");
    expect(formatVolume(950.4)).toBe("950 mm³");
    expect(formatVolume(22910)).toBe("22.9 cm³");
  });
});
