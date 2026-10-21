import { Viewport } from "./ui/Viewport";
import { ErrorBanner } from "./ui/ErrorBanner";
import { Toolbar } from "./ui/Toolbar";
import { FeatureTree } from "./ui/FeatureTree";
import { Inspector } from "./ui/Inspector";
import { ChatPanel } from "./ui/ChatPanel";
import { ExplorerSection, useCurrentRel } from "./ui/ExplorerSection";
import { ShowcaseBar } from "./ui/ShowcaseBar";
import { useStore } from "./state/store";

export function App() {
  const kernelStatus = useStore((s) => s.kernelStatus);
  const kernelError = useStore((s) => s.kernelError);
  const mesh = useStore((s) => s.mesh);
  const connection = useStore((s) => s.connection);
  const filePath = useStore((s) => s.filePath);
  const chat = useStore((s) => s.chat);
  const chatBusy = useStore((s) => s.chatBusy);
  const sendChat = useStore((s) => s.sendChat);
  const resetChat = useStore((s) => s.resetChat);
  const filming = useStore((s) => s.filming);
  const setFilming = useStore((s) => s.setFilming);
  const turntable = useStore((s) => s.turntable);
  const setTurntable = useStore((s) => s.setTurntable);
  const requestView = useStore((s) => s.requestView);
  const compare = useStore((s) => s.compare);
  const requestCompare = useStore((s) => s.requestCompare);
  const clearCompare = useStore((s) => s.clearCompare);
  const layer = useStore((s) => s.layer);
  const setLayer = useStore((s) => s.setLayer);
  // 탐색기 목록에 없는 파일(루트 밖)도 이름은 보이게 한다
  const fileName = useCurrentRel() ?? filePath?.split(/[\\/]/).pop();

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <header style={{ display: "flex", gap: 16, alignItems: "center", padding: "8px 12px", borderBottom: "1px solid #ddd" }}>
        <b>3Designer</b>
        {!filming && <span style={{ fontSize: 12, color: connection === "open" ? "#2a7" : "#c33" }}>서버: {connection}</span>}
        {fileName && <span style={{ fontSize: 13, fontWeight: 600 }}>{fileName.replace(/\.3d\.json$/, "")}</span>}
        {kernelStatus === "error" ? (
          <span style={{ fontSize: 12, color: "#cf1322" }}>커널 오류: {kernelError}</span>
        ) : (
          !filming && <span style={{ fontSize: 12, color: "#666" }}>커널: {kernelStatus}</span>
        )}
        {mesh && (
          <span style={{ fontSize: 12, color: "#666" }}>
            부피 {mesh.volume.toFixed(1)} mm³ · 크기{" "}
            {mesh.bounds[1].map((v, i) => (v - mesh.bounds[0][i]).toFixed(1)).join(" × ")} mm
          </span>
        )}
        <span style={{ flex: 1 }} />
        <button aria-pressed={filming} onClick={() => setFilming(!filming)} style={{ fontSize: 12, fontWeight: filming ? 700 : 400 }}>
          🎬 촬영 모드{filming ? " 켜짐" : ""}
        </button>
        <Toolbar />
      </header>
      <ErrorBanner />
      <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
        <aside style={{ width: 380, borderRight: "1px solid #ddd", minHeight: 0, display: "flex", flexDirection: "column" }}>
          <ExplorerSection />
          <div style={{ flex: 1, minHeight: 0 }}>
            <ChatPanel
              turns={chat}
              busy={chatBusy}
              disabled={connection !== "open"}
              large={filming}
              onSend={sendChat}
              onReset={resetChat}
            />
          </div>
        </aside>
        <div style={{ flex: 1, minWidth: 0, position: "relative" }}>
          <Viewport />
          {mesh && (
            <ShowcaseBar
              turntable={turntable}
              onToggleTurntable={() => setTurntable(!turntable)}
              onView={requestView}
              compare={
                compare && {
                  label: compare.label,
                  status: compare.error ?? (compare.mesh ? undefined : "이전 버전 불러오는 중…"),
                }
              }
              onToggleCompare={() => (compare ? clearCompare() : requestCompare("previous"))}
              layer={layer}
              height={mesh.bounds[1][2] - mesh.bounds[0][2]}
              onToggleLayer={() => setLayer(layer?.playing ? null : { playing: true, ratio: 0 })}
              onLayerRatio={(ratio) => setLayer({ playing: false, ratio })}
            />
          )}
        </div>
        {!filming && (
          <aside style={{ width: 320, borderLeft: "1px solid #ddd", overflow: "auto", display: "flex", flexDirection: "column" }}>
            <FeatureTree />
            <Inspector />
          </aside>
        )}
      </div>
    </div>
  );
}
