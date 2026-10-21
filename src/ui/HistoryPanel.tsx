import type { HistoryEntry, HistorySource } from "../../server/protocol";

const ICONS: Record<HistorySource, string> = {
  open: "📄",
  chat: "💬",
  ui: "✋",
  external: "✎",
  restore: "↺",
};

export interface HistoryPanelProps {
  /** 최신순 */
  entries: HistoryEntry[];
  /** 지금 비교 중인 버전 id */
  comparing: number | null;
  onCompare: (id: number) => void;
  onRestore: (id: number) => void;
}

function hhmm(iso: string): string {
  return new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
}

/** 현재 모델의 변경 이력. 맨 위가 지금 상태이고, 그 아래 버전들과 비교하거나 되돌릴 수 있다. */
export function HistoryPanel({ entries, comparing, onCompare, onRestore }: HistoryPanelProps) {
  if (entries.length === 0) return <p style={{ color: "#888", margin: 12, fontSize: 13 }}>아직 변경 이력이 없습니다</p>;
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: "4px 0", fontSize: 13 }}>
      {entries.map((e, i) => (
        <li
          key={e.id}
          data-id={e.id}
          aria-current={e.id === comparing}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            padding: "4px 8px",
            background: e.id === comparing ? "#fff1e0" : undefined,
          }}
        >
          <span>{ICONS[e.source]}</span>
          <span style={{ color: "#999", fontVariantNumeric: "tabular-nums" }}>#{e.id}</span>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={e.label}>
            {e.label}
          </span>
          <span style={{ color: "#999", fontVariantNumeric: "tabular-nums" }}>{hhmm(e.time)}</span>
          {i === 0 ? (
            <span style={{ fontSize: 11, color: "#2f6fed" }}>현재</span>
          ) : (
            <>
              <button onClick={() => onCompare(e.id)} style={{ fontSize: 11 }}>
                비교
              </button>
              <button onClick={() => onRestore(e.id)} style={{ fontSize: 11 }}>
                되돌리기
              </button>
            </>
          )}
        </li>
      ))}
    </ol>
  );
}
