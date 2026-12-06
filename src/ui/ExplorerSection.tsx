import type { CSSProperties } from "react";
import { useStore } from "../state/store";
import { ProjectExplorer } from "./ProjectExplorer";
import { HistoryPanel } from "./HistoryPanel";

/** 지금 열린 파일의 모델 루트 기준 상대 경로 */
export function useCurrentRel(): string | null {
  const filePath = useStore((s) => s.filePath);
  const rootDir = useStore((s) => s.rootDir);
  if (!filePath || !rootDir || !filePath.startsWith(rootDir + "/")) return null;
  return filePath.slice(rootDir.length + 1);
}

/** 왼쪽 열: [프로젝트 | 이력] 탭. 접을 수 있다. */
export function ExplorerSection() {
  const open = useStore((s) => s.explorerOpen);
  const tab = useStore((s) => s.explorerTab);
  const setExplorer = useStore((s) => s.setExplorer);
  const catalog = useStore((s) => s.catalog);
  const openFile = useStore((s) => s.openFile);
  const history = useStore((s) => s.history);
  const compare = useStore((s) => s.compare);
  const requestCompare = useStore((s) => s.requestCompare);
  const restoreVersion = useStore((s) => s.restoreVersion);
  const current = useCurrentRel();

  return (
    <section style={{ display: "flex", flexDirection: "column", flex: open ? 1 : undefined, minHeight: 0, borderBottom: "1px solid #ddd", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 8px", borderBottom: open ? "1px solid #eee" : undefined }}>
        <button style={tabStyle(tab === "files")} aria-pressed={tab === "files"} onClick={() => setExplorer({ tab: "files", open: true })}>
          📦 프로젝트
        </button>
        <button style={tabStyle(tab === "history")} aria-pressed={tab === "history"} onClick={() => setExplorer({ tab: "history", open: true })}>
          🕘 이력{history.length > 1 ? ` ${history.length}` : ""}
        </button>
        <span style={{ flex: 1 }} />
        <button aria-label={open ? "접기" : "펼치기"} onClick={() => setExplorer({ open: !open })} style={{ border: "none", background: "none", cursor: "pointer", color: "#666" }}>
          {open ? "▴" : "▾"}
        </button>
      </div>
      {open && (
        <div style={{ overflow: "auto", minHeight: 0 }}>
          {tab === "files" ? (
            <ProjectExplorer projects={catalog} current={current} onOpen={openFile} />
          ) : (
            <HistoryPanel entries={history} comparing={compare?.id ?? null} onCompare={requestCompare} onRestore={restoreVersion} />
          )}
        </div>
      )}
    </section>
  );
}

function tabStyle(active: boolean): CSSProperties {
  return {
    border: "none",
    borderRadius: 6,
    padding: "4px 10px",
    fontSize: 13,
    cursor: "pointer",
    background: active ? "#e4ecff" : "transparent",
    fontWeight: active ? 600 : 400,
  };
}
