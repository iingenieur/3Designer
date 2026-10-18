import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { ChatTurn } from "../state/store";

export interface ChatPanelProps {
  turns: ChatTurn[];
  busy: boolean;
  /** 서버 연결이 없어 보낼 수 없음 */
  disabled: boolean;
  /** 촬영 모드: 글자를 키운다 */
  large: boolean;
  onSend: (text: string) => void;
  onReset: () => void;
}

/** 웹 채팅. 메시지는 서버가 Claude Code로 처리하고, 모델이 바뀌면 3D 뷰가 따라 바뀐다. */
export function ChatPanel({ turns, busy, disabled, large, onSend, onReset }: ChatPanelProps) {
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const fontSize = large ? 18 : 15;
  const last = turns.at(-1);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [turns]);

  function submit() {
    const text = draft.trim();
    if (!text || busy || disabled) return;
    onSend(text);
    setDraft("");
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // 한글 조합 중 Enter는 글자 확정이다
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    submit();
  }

  return (
    <section style={{ display: "flex", flexDirection: "column", height: "100%", fontSize }}>
      <div style={{ display: "flex", alignItems: "center", padding: "8px 12px", borderBottom: "1px solid #ddd" }}>
        <b style={{ flex: 1 }}>채팅</b>
        <button onClick={onReset} disabled={turns.length === 0} style={{ fontSize: 12 }}>
          새 대화
        </button>
      </div>
      <div style={{ flex: 1, overflow: "auto", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {turns.length === 0 && <p style={{ color: "#888", margin: 0 }}>어떻게 바꿔 볼까요? 예: "바닥을 더 넓게 해줘"</p>}
        {turns.map((t, i) =>
          t.role === "user" ? (
            <div
              key={i}
              style={{ alignSelf: "flex-end", maxWidth: "85%", background: "#2f6fed", color: "#fff", padding: "8px 12px", borderRadius: 12, whiteSpace: "pre-wrap" }}
            >
              {t.text}
            </div>
          ) : (
            <div key={i} style={{ alignSelf: "flex-start", maxWidth: "92%", display: "flex", flexDirection: "column", gap: 6 }}>
              {t.tools.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                  {t.tools.map((label, j) => (
                    <span key={j} style={{ fontSize: "0.8em", background: "#eef3ff", color: "#2f4a8a", padding: "2px 8px", borderRadius: 10 }}>
                      {label}
                    </span>
                  ))}
                </div>
              )}
              {t.text && <div style={{ background: "#f3f3f3", padding: "8px 12px", borderRadius: 12, whiteSpace: "pre-wrap" }}>{t.text}</div>}
              {busy && t === last && !t.text && <span style={{ color: "#888" }}>생각 중…</span>}
              {t.error && <span style={{ color: "#cf1322", fontSize: "0.85em" }}>{t.error}</span>}
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>
      <div style={{ borderTop: "1px solid #ddd", padding: 8 }}>
        <textarea
          aria-label="채팅 입력"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={onKeyDown}
          disabled={busy || disabled}
          placeholder={disabled ? "서버에 연결되지 않았습니다" : "메시지를 입력하고 Enter"}
          rows={3}
          style={{ width: "100%", boxSizing: "border-box", resize: "none", fontSize, fontFamily: "inherit", padding: 8 }}
        />
      </div>
    </section>
  );
}
