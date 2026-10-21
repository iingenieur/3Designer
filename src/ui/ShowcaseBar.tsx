import type { CSSProperties } from "react";
import type { ViewPreset } from "./camera";
import type { LayerState } from "../state/store";

export interface ShowcaseBarProps {
  turntable: boolean;
  onToggleTurntable: () => void;
  onView: (view: ViewPreset) => void;
  /** 비교 중이면 대상 라벨과 상태(불러오는 중·오류). 꺼져 있으면 null. */
  compare: { label: string; status?: string } | null;
  onToggleCompare: () => void;
  layer: LayerState | null;
  /** 모델 높이(mm). 적층 높이 표시용 */
  height: number;
  /** 재생 중이면 멈추고(끄고), 아니면 처음부터 재생 */
  onToggleLayer: () => void;
  onLayerRatio: (ratio: number) => void;
}

const VIEWS: [ViewPreset, string][] = [
  ["front", "정면"],
  ["top", "위"],
  ["side", "옆"],
  ["iso", "아이소"],
];

/** 3D 뷰 하단에 떠 있는 촬영용 툴바. 모델 파일은 바꾸지 않고 보여주는 방식만 바꾼다. */
export function ShowcaseBar(props: ShowcaseBarProps) {
  const { turntable, compare, layer, height } = props;
  return (
    <div
      style={{
        position: "absolute",
        left: "50%",
        bottom: 16,
        transform: "translateX(-50%)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        pointerEvents: "none",
      }}
    >
      {(compare || layer) && (
        <div style={{ ...pill, pointerEvents: "auto", fontSize: 13, gap: 10 }}>
          {compare && (
            <span style={{ color: "#c25e00" }}>
              {compare.status ?? `${compare.label} 과 비교 중`}
            </span>
          )}
          {layer && (
            <>
              <input
                type="range"
                aria-label="적층 높이"
                min={0}
                max={1}
                step={0.001}
                value={layer.ratio}
                onChange={(e) => props.onLayerRatio(Number(e.target.value))}
                style={{ width: 180 }}
              />
              <span style={{ fontVariantNumeric: "tabular-nums", color: "#555" }}>
                {(layer.ratio * height).toFixed(1)} / {height.toFixed(1)} mm
              </span>
            </>
          )}
        </div>
      )}
      <div style={{ ...pill, pointerEvents: "auto" }}>
        <button aria-pressed={turntable} onClick={props.onToggleTurntable} style={button(turntable)}>
          ⟳ 회전
        </button>
        <span style={divider} />
        {VIEWS.map(([view, label]) => (
          <button key={view} onClick={() => props.onView(view)} style={button(false)}>
            {label}
          </button>
        ))}
        <span style={divider} />
        <button aria-pressed={compare !== null} onClick={props.onToggleCompare} style={button(compare !== null)}>
          ⇆ 비교
        </button>
        <button aria-pressed={layer?.playing ?? false} onClick={props.onToggleLayer} style={button(layer !== null)}>
          {layer?.playing ? "■ 멈춤" : "▶ 적층"}
        </button>
      </div>
    </div>
  );
}

const pill: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 4,
  padding: "6px 8px",
  background: "rgba(255,255,255,0.92)",
  border: "1px solid #dde3ee",
  borderRadius: 999,
  boxShadow: "0 2px 10px rgba(30,45,80,0.12)",
};

const divider: CSSProperties = { width: 1, height: 18, background: "#dde3ee", margin: "0 4px" };

function button(active: boolean): CSSProperties {
  return {
    border: "none",
    borderRadius: 999,
    padding: "5px 12px",
    fontSize: 13,
    cursor: "pointer",
    whiteSpace: "nowrap",
    flexShrink: 0,
    background: active ? "#2f6fed" : "transparent",
    color: active ? "#fff" : "#2a3550",
  };
}
