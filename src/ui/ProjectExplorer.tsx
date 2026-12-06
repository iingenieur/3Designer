import { useEffect, useMemo, useState, type CSSProperties } from "react";
import type { CatalogPart, CatalogProject } from "../../server/protocol";

export interface ProjectExplorerProps {
  projects: CatalogProject[];
  /** 지금 열린 파일의 모델 루트 기준 상대 경로 */
  current: string | null;
  onOpen: (path: string) => void;
}

/** `pi-case/pi-case-base.3d.json` → `pi-case`, 루트에 바로 있으면 "" */
export function projectOf(path: string): string {
  const i = path.indexOf("/");
  return i < 0 ? "" : path.slice(0, i);
}

export const projectLabel = (name: string) => name || "루트";

export function formatSize(size: [number, number, number]): string {
  return `${size.map((v) => +v.toFixed(1)).join("×")} mm`;
}

/** mm³ → 1000 이상이면 cm³ */
export function formatVolume(mm3: number): string {
  return mm3 >= 1000 ? `${(mm3 / 1000).toFixed(1)} cm³` : `${Math.round(mm3)} mm³`;
}

function formatDate(iso: string): string {
  return iso ? new Date(iso).toLocaleDateString("ko-KR", { month: "short", day: "numeric" }) : "";
}

const errorCount = (parts: CatalogPart[]) => parts.reduce((n, p) => n + (p.analysis?.errors ?? 0), 0);

function matches(part: CatalogPart, project: CatalogProject, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return [part.name, part.path, project.name, project.description ?? ""].some((s) => s.toLowerCase().includes(q));
}

/**
 * 모델 루트를 프로젝트(최상위 폴더) 단위로 보여 준다. 처음엔 프로젝트 카드 목록, 카드를 누르면 그 프로젝트의 부품 목록.
 * 검색어나 "오류만"이 켜지면 모든 프로젝트를 가로질러 맞는 부품만 프로젝트별로 묶어 보여 준다.
 */
export function ProjectExplorer({ projects, current, onOpen }: ProjectExplorerProps) {
  const [query, setQuery] = useState("");
  const [errorsOnly, setErrorsOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(() => (current !== null ? projectOf(current) : null));

  // 다른 곳(MCP 등)에서 열린 파일이 바뀌면 그 프로젝트로 들어간다
  useEffect(() => {
    if (current !== null) setSelected(projectOf(current));
  }, [current]);

  const filtering = query.trim() !== "" || errorsOnly;
  const results = useMemo(
    () =>
      projects
        .map((project) => ({
          project,
          parts: project.parts.filter((p) => matches(p, project, query.trim()) && (!errorsOnly || (p.analysis?.errors ?? 0) > 0)),
        }))
        .filter((r) => r.parts.length > 0),
    [projects, query, errorsOnly],
  );
  const project = selected !== null ? projects.find((p) => p.name === selected) : undefined;

  if (projects.length === 0) return <p style={{ color: "#888", margin: 12, fontSize: 13 }}>모델 파일이 없습니다</p>;

  return (
    <div style={{ fontSize: 13 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", padding: "8px 8px 4px", position: "sticky", top: 0, background: "#fff", zIndex: 1 }}>
        <input
          type="search"
          placeholder="부품·프로젝트 검색"
          aria-label="부품 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{ flex: 1, minWidth: 0, padding: "4px 8px", border: "1px solid #ccc", borderRadius: 6, fontSize: 13 }}
        />
        <button aria-pressed={errorsOnly} onClick={() => setErrorsOnly(!errorsOnly)} style={chip(errorsOnly, "#cf1322")} title="오류가 있는 부품만">
          ⚠ 오류만
        </button>
      </div>

      {filtering ? (
        results.length === 0 ? (
          <p style={{ color: "#888", margin: 12 }}>맞는 부품이 없습니다</p>
        ) : (
          results.map(({ project: p, parts }) => (
            <div key={p.name} data-project={p.name}>
              <div style={sectionHeading}>📁 {projectLabel(p.name)}</div>
              {parts.map((part) => (
                <PartRow key={part.path} part={part} selected={part.path === current} onOpen={onOpen} />
              ))}
            </div>
          ))
        )
      ) : project ? (
        <ProjectDetail project={project} current={current} onOpen={onOpen} onBack={() => setSelected(null)} />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 8 }}>
          {projects.map((p) => (
            <ProjectCard key={p.name} project={p} active={current !== null && projectOf(current) === p.name} onSelect={() => setSelected(p.name)} />
          ))}
        </div>
      )}
    </div>
  );
}

function ProjectCard({ project, active, onSelect }: { project: CatalogProject; active: boolean; onSelect: () => void }) {
  const errors = errorCount(project.parts);
  const thumbs = project.parts.slice(0, 4);
  return (
    <div
      role="button"
      tabIndex={0}
      data-project={project.name}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect()}
      style={{ border: `1px solid ${active ? "#9db4f0" : "#e3e3e3"}`, borderRadius: 8, padding: 8, cursor: "pointer", background: active ? "#f5f8ff" : "#fff" }}
    >
      <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
        <b style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{projectLabel(project.name)}</b>
        <span style={{ flex: 1 }} />
        {errors > 0 && <span style={badge("#cf1322")}>⚠ {errors}</span>}
        <span style={{ color: "#888", fontSize: 12, whiteSpace: "nowrap" }}>
          부품 {project.parts.length} · {formatDate(project.updatedAt)}
        </span>
      </div>
      {project.description && (
        <p data-description style={{ margin: "4px 0 0", color: "#555", fontSize: 12, lineHeight: 1.4, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
          {project.description}
        </p>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, marginTop: 6 }}>
        {thumbs.map((part, i) => (
          <div key={part.path} style={{ position: "relative" }}>
            <Thumb part={part} />
            {i === 3 && project.parts.length > 4 && (
              <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(255,255,255,0.7)", borderRadius: 6, fontWeight: 600, color: "#555" }}>
                +{project.parts.length - 4}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ProjectDetail({ project, current, onOpen, onBack }: { project: CatalogProject; current: string | null; onOpen: (path: string) => void; onBack: () => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, CatalogPart[]>();
    for (const part of project.parts) map.set(part.group, [...(map.get(part.group) ?? []), part]);
    return [...map].sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b)));
  }, [project]);
  const errors = errorCount(project.parts);
  const stl = project.parts.filter((p) => p.hasStl).length;
  return (
    <div>
      <div style={{ padding: "4px 8px 8px", borderBottom: "1px solid #eee" }}>
        <button onClick={onBack} style={{ border: "none", background: "none", padding: 0, color: "#3a5ccc", cursor: "pointer", fontSize: 12 }}>
          ← 모든 프로젝트
        </button>
        <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>📁 {projectLabel(project.name)}</div>
        {project.description && <p style={{ margin: "4px 0 0", color: "#555", fontSize: 12, lineHeight: 1.45 }}>{project.description}</p>}
        <div style={{ marginTop: 6, color: "#888", fontSize: 12 }}>
          부품 {project.parts.length} · STL {stl}
          {errors > 0 && <span style={{ color: "#cf1322" }}> · 오류 {errors}</span>} · {formatDate(project.updatedAt)} 수정
        </div>
      </div>
      {groups.map(([group, parts]) => (
        <div key={group}>
          {group && <div style={sectionHeading}>📁 {group}</div>}
          {parts.map((part) => (
            <PartRow key={part.path} part={part} selected={part.path === current} onOpen={onOpen} />
          ))}
        </div>
      ))}
    </div>
  );
}

function PartRow({ part, selected, onOpen }: { part: CatalogPart; selected: boolean; onOpen: (path: string) => void }) {
  const a = part.analysis;
  const meta = !a ? "평가 중…" : a.size && a.volume !== null ? `${formatSize(a.size)} · ${formatVolume(a.volume)}` : "형상 없음";
  return (
    <div
      role="option"
      aria-selected={selected}
      data-path={part.path}
      onClick={() => onOpen(part.path)}
      style={{ display: "flex", gap: 8, alignItems: "center", padding: "4px 8px", cursor: "pointer", background: selected ? "#e4ecff" : undefined }}
    >
      <div style={{ width: 44, flexShrink: 0 }}>
        <Thumb part={part} />
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontWeight: selected ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{part.name}</div>
        <div style={{ color: "#888", fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{meta}</div>
      </div>
      {a && a.errors > 0 && <span style={badge("#cf1322")}>⚠ {a.errors}</span>}
      {part.hasStl && <span style={badge("#389e0d")}>STL</span>}
    </div>
  );
}

function Thumb({ part }: { part: CatalogPart }) {
  const thumb = part.analysis?.thumb;
  return (
    <div style={{ aspectRatio: "1", borderRadius: 6, background: "#f3f5fa", display: "grid", placeItems: "center", overflow: "hidden", color: "#bbb", fontSize: 11 }}>
      {thumb ? <img src={thumb} alt={part.name} style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : part.analysis ? "—" : "…"}
    </div>
  );
}

const sectionHeading: CSSProperties = { padding: "8px 8px 2px", fontSize: 11, fontWeight: 600, color: "#888" };

function badge(color: string): CSSProperties {
  return { flexShrink: 0, fontSize: 10, fontWeight: 600, color, border: `1px solid ${color}55`, borderRadius: 4, padding: "0 4px" };
}

function chip(active: boolean, color: string): CSSProperties {
  return {
    flexShrink: 0,
    fontSize: 12,
    padding: "3px 8px",
    borderRadius: 6,
    cursor: "pointer",
    border: `1px solid ${active ? color : "#ccc"}`,
    background: active ? `${color}12` : "#fff",
    color: active ? color : "#555",
  };
}
