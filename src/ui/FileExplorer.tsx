import { useEffect, useMemo, useState } from "react";

const EXT = ".3d.json";

export type TreeNode = { kind: "file"; name: string; path: string } | { kind: "folder"; name: string; path: string; children: TreeNode[] };

/** `/` 구분 상대 경로 목록을 폴더 트리로 만든다. 폴더 먼저, 각각 이름순. */
export function buildTree(files: string[]): TreeNode[] {
  const root: TreeNode[] = [];
  for (const file of files) {
    const parts = file.split("/");
    let level = root;
    parts.forEach((name, i) => {
      const path = parts.slice(0, i + 1).join("/");
      if (i === parts.length - 1) {
        level.push({ kind: "file", name, path });
        return;
      }
      let folder = level.find((n): n is Extract<TreeNode, { kind: "folder" }> => n.kind === "folder" && n.name === name);
      if (!folder) {
        folder = { kind: "folder", name, path, children: [] };
        level.push(folder);
      }
      level = folder.children;
    });
  }
  const sort = (nodes: TreeNode[]): TreeNode[] =>
    nodes
      .map((n) => (n.kind === "folder" ? { ...n, children: sort(n.children) } : n))
      .sort((a, b) => (a.kind !== b.kind ? (a.kind === "folder" ? -1 : 1) : a.name.localeCompare(b.name)));
  return sort(root);
}

/** `ark/parts/x.3d.json` → `["ark", "ark/parts"]` */
function ancestors(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, i) => parts.slice(0, i + 1).join("/"));
}

export interface FileExplorerProps {
  /** 루트 기준 상대 경로 */
  files: string[];
  /** 지금 열린 파일의 상대 경로 */
  current: string | null;
  onOpen: (path: string) => void;
}

/** 모델 루트의 폴더 트리. 파일 이름과 확장자를 나눠 보여준다. */
export function FileExplorer({ files, current, onOpen }: FileExplorerProps) {
  const tree = useMemo(() => buildTree(files), [files]);
  const [open, setOpen] = useState<Set<string>>(() => new Set(current ? ancestors(current) : []));

  // 다른 곳(채팅 등)에서 파일이 바뀌어도 그 폴더가 보이게 펼친다
  useEffect(() => {
    if (current) setOpen((prev) => new Set([...prev, ...ancestors(current)]));
  }, [current]);

  function toggle(path: string) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  function render(nodes: TreeNode[], depth: number): React.ReactNode {
    return nodes.map((node) => {
      const indent = { paddingLeft: 8 + depth * 14 };
      if (node.kind === "folder") {
        const expanded = open.has(node.path);
        return (
          <div key={node.path}>
            <div role="treeitem" aria-expanded={expanded} data-path={node.path} onClick={() => toggle(node.path)} style={{ ...row, ...indent }}>
              <span style={{ width: 12, color: "#888" }}>{expanded ? "▾" : "▸"}</span>📁 {node.name}
            </div>
            {expanded && render(node.children, depth + 1)}
          </div>
        );
      }
      const selected = node.path === current;
      const base = node.name.endsWith(EXT) ? node.name.slice(0, -EXT.length) : node.name;
      return (
        <div
          key={node.path}
          role="treeitem"
          aria-selected={selected}
          data-path={node.path}
          onClick={() => onOpen(node.path)}
          style={{ ...row, ...indent, background: selected ? "#e4ecff" : undefined, fontWeight: selected ? 600 : 400 }}
        >
          <span style={{ width: 12 }} />
          <span style={{ color: "#5b7bd5" }}>◆</span>
          <span>{base}</span>
          {base !== node.name && (
            <span data-ext style={{ color: "#999", fontWeight: 400 }}>
              {EXT}
            </span>
          )}
        </div>
      );
    });
  }

  if (files.length === 0) return <p style={{ color: "#888", margin: 12, fontSize: 13 }}>모델 파일이 없습니다</p>;
  return (
    <div role="tree" style={{ padding: "4px 0", fontSize: 13 }}>
      {render(tree, 0)}
    </div>
  );
}

const row: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "3px 8px",
  cursor: "pointer",
  whiteSpace: "nowrap",
  userSelect: "none",
};
