// @vitest-environment jsdom
import { describe, it, expect, beforeAll, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { FileExplorer, buildTree } from "./FileExplorer";

beforeAll(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

const roots: Root[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.innerHTML = "";
});

const FILES = ["ark/ark-body.3d.json", "ark/ark-lid.3d.json", "ark/parts/ring.3d.json", "phone-stand.3d.json", "bit-holder.3d.json"];

describe("buildTree", () => {
  it("폴더를 먼저, 그다음 파일을 이름순으로 중첩한다", () => {
    const tree = buildTree(FILES);
    expect(tree.map((n) => n.name)).toEqual(["ark", "bit-holder.3d.json", "phone-stand.3d.json"]);
    const ark = tree[0];
    expect(ark.kind).toBe("folder");
    if (ark.kind !== "folder") return;
    expect(ark.children.map((n) => n.name)).toEqual(["parts", "ark-body.3d.json", "ark-lid.3d.json"]);
    expect(ark.path).toBe("ark");
    const ring = ark.children[0].kind === "folder" ? ark.children[0].children[0] : null;
    expect(ring?.path).toBe("ark/parts/ring.3d.json");
  });
});

function setup(current: string | null) {
  const opened: string[] = [];
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => root.render(<FileExplorer files={FILES} current={current} onOpen={(p) => opened.push(p)} />));
  return { host, opened };
}

const byText = (host: HTMLElement, text: string) =>
  [...host.querySelectorAll<HTMLElement>("[role=treeitem]")].find((el) => el.dataset.path === text);

describe("FileExplorer", () => {
  it("현재 파일의 상위 폴더는 펼치고 나머지는 접는다", () => {
    const { host } = setup("ark/ark-body.3d.json");
    expect(byText(host, "ark/ark-body.3d.json")).toBeTruthy();
    expect(byText(host, "ark/parts/ring.3d.json")).toBeUndefined();
    expect(byText(host, "ark/ark-body.3d.json")!.getAttribute("aria-selected")).toBe("true");
  });

  it("폴더를 눌러 접고 펼친다", () => {
    const { host } = setup(null);
    expect(byText(host, "ark/ark-body.3d.json")).toBeUndefined();
    act(() => byText(host, "ark")!.click());
    expect(byText(host, "ark/ark-body.3d.json")).toBeTruthy();
    act(() => byText(host, "ark")!.click());
    expect(byText(host, "ark/ark-body.3d.json")).toBeUndefined();
  });

  it("파일을 누르면 연다. 이름과 확장자를 나눠 보여준다", () => {
    const { host, opened } = setup(null);
    const item = byText(host, "phone-stand.3d.json")!;
    expect(item.textContent).toContain("phone-stand");
    expect(item.querySelector("[data-ext]")?.textContent).toBe(".3d.json");
    act(() => item.click());
    expect(opened).toEqual(["phone-stand.3d.json"]);
  });

  it("목록이 비어 있으면 안내 문구", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    roots.push(root);
    act(() => root.render(<FileExplorer files={[]} current={null} onOpen={() => {}} />));
    expect(host.textContent).toContain("모델 파일이 없습니다");
  });
});
