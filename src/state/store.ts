import { create } from "zustand";
import { PartSchema, type Part } from "../model/schema";
import * as edit from "../model/edit";
import { resolvePart, type FeatureError } from "../model/resolve";
import { KernelClient } from "../kernel/client";
import type { MeshData } from "../kernel/protocol";
import { Connection, type ConnectionStatus } from "./connection";
import { prepareMatcher, isCurrentState, captureScreenshot, waitFor } from "./screenshot";
import { toolLabel } from "../ui/toolLabels";
import type { ViewPreset } from "../ui/camera";
import type { HistoryEntry } from "../../server/protocol";

export interface SchemaError {
  path: string;
  message: string;
}

/** 채팅 한 턴. assistant 턴의 tools는 화면에 보일 도구 호출 라벨. */
export interface ChatTurn {
  role: "user" | "assistant";
  text: string;
  tools: string[];
  error?: string;
}

/** 이력의 한 버전과 비교 중인 상태. mesh가 null이면 아직 평가 중이거나 실패(error). */
export interface CompareState {
  id: number;
  label: string;
  mesh: MeshData | null;
  error?: string;
}

/** 적층 미리보기. ratio는 바닥(0)~꼭대기(1) 클리핑 높이. */
export interface LayerState {
  playing: boolean;
  ratio: number;
}

const FILMING_KEY = "3designer.filming";

function loadFilming(): boolean {
  try {
    return localStorage.getItem(FILMING_KEY) === "1";
  } catch {
    return false;
  }
}

interface State {
  part: Part | null;
  mesh: MeshData | null;
  /** mesh(와 featureErrors)를 만든 평가의 입력 모델. part는 바뀌었지만 평가가 아직이면 part와 다르다. */
  meshPart: Part | null;
  featureErrors: FeatureError[];
  schemaErrors: SchemaError[];
  kernelStatus: "loading" | "ready" | "busy" | "error";
  /** 커널 워커 자체의 오류(초기화 실패, 재시작 포기). 상태가 error일 때만 의미 있다. */
  kernelError: string | null;
  /** 마지막 STL 내보내기 실패 메시지. 다음 내보내기에 성공하면 지워진다. */
  exportError: string | null;
  /** 파일 서버(ws://…:5174)와의 연결 상태 */
  connection: ConnectionStatus;
  /** 서버가 감시 중인 모델 파일의 절대 경로. 아직 받지 못했으면 null. */
  filePath: string | null;
  /** 감시 파일과 같은 폴더의 모델 파일 이름 목록 (서버가 보내 준다) */
  files: string[];
  /** 같은 폴더의 다른 모델을 연다. 서버가 감시 대상을 바꾸고 새 file 메시지를 보낸다. */
  openFile: (name: string) => void;
  /** 피처 트리에서 선택된 피처. 없으면 null. */
  selectedFeatureId: string | null;
  /** 파일 내용(JSON 문자열)을 받아 검증·평가한다. */
  loadJson: (text: string) => void;
  select: (id: string | null) => void;
  setParameter: (name: string, value: number) => void;
  updateFeature: (id: string, patch: edit.FeaturePatch) => void;
  moveFeature: (id: string, toIndex: number) => void;
  deleteFeature: (id: string) => void;
  toggleSuppressed: (id: string) => void;
  /** STL 바이너리를 돌려준다. 실패하면 exportError를 채우고 null. */
  exportSTL: () => Promise<ArrayBuffer | null>;
  /** 웹 채팅 대화 */
  chat: ChatTurn[];
  /** 답변을 기다리는 중 */
  chatBusy: boolean;
  /** 촬영 모드: 개발용 패널과 상태 표시를 숨긴다 */
  filming: boolean;
  sendChat: (text: string) => void;
  resetChat: () => void;
  setFilming: (on: boolean) => void;
  /** 서버의 모델 루트(files 메시지의 dir). files는 이 기준 상대 경로다. */
  rootDir: string | null;
  /** 현재 모델의 이력, 최신순 */
  history: HistoryEntry[];
  compare: CompareState | null;
  /** id 버전과 비교한다. "previous"면 바로 이전 버전. */
  requestCompare: (id: number | "previous") => void;
  clearCompare: () => void;
  /** 현재 모델을 이력의 그 버전으로 되돌린다 */
  restoreVersion: (id: number) => void;
  /** 회전 보기 */
  turntable: boolean;
  setTurntable: (on: boolean) => void;
  /** 카메라 프리셋 요청. seq가 바뀔 때마다 뷰포트가 그 시점으로 이동한다. */
  viewRequest: { view: ViewPreset; seq: number } | null;
  requestView: (view: ViewPreset) => void;
  /** 같은 파일에서 형상이 바뀔 때마다 증가 (변경 강조 연출용) */
  meshRevision: number;
  layer: LayerState | null;
  /** null이면 적층 미리보기를 끈다 */
  setLayer: (layer: LayerState | null) => void;
  /** 왼쪽 위 섹션 */
  explorerOpen: boolean;
  explorerTab: "files" | "history";
  setExplorer: (patch: { open?: boolean; tab?: "files" | "history" }) => void;
}

let evaluationSeq = 0;
let compareSeq = 0;
let viewSeq = 0;
/** 다음 평가 결과가 나오면 카메라를 모델에 맞춘다 (처음 로드·파일 전환) */
let fitPending = true;
/** 스크린샷 요청 뒤 파일의 모델이 화면에 반영되기를 기다리는 최대 시간 */
const SCREENSHOT_WAIT_MS = 8000;
/** 숨은 탭에서는 requestAnimationFrame이 돌지 않으므로 이 시간 뒤엔 그냥 캡처한다 */
const FRAME_FALLBACK_MS = 100;
/** 클라이언트가 마지막으로 보고한 워커 상태가 error인지. evaluate()가 busy→ready로 덮어쓰지 않게 한다. */
let kernelFailed = false;

export const useStore = create<State>((set, get) => {
  const kernel = new KernelClient((status, message) => {
    kernelFailed = status === "error";
    set({ kernelStatus: status, kernelError: message ?? null });
    if (status !== "ready") return;
    // 재시작에 성공했으면 마지막 평가가 메시를 못 만들었거나 커널 오류로 끝난 모델을 다시 평가한다
    const { part, mesh, featureErrors } = get();
    if (part && (mesh === null || featureErrors.some((e) => e.featureId === "*"))) void evaluate(part);
  });

  const connection = new Connection(
    (m) => {
      switch (m.kind) {
        case "file":
          if (m.path !== get().filePath) {
            // 다른 파츠를 열었다: 비교·적층을 끄고 새 모델에 카메라를 맞춘다
            fitPending = true;
            compareSeq++;
            set({ compare: null, layer: null });
          }
          set({ filePath: m.path });
          get().loadJson(m.text);
          break;
        case "history":
          set({ history: m.entries });
          break;
        case "historyVersion":
          void evaluateCompare(m.id, m.text);
          break;
        case "fileError":
          set({ schemaErrors: [{ path: "", message: m.message }] });
          reportErrors();
          break;
        case "files":
          set({ files: m.files, rootDir: m.dir });
          break;
        case "screenshotRequest":
          void handleScreenshot(m.id, m.text);
          break;
        case "chatDelta":
          updateLastAnswer((t) => ({ ...t, text: t.text + m.text }));
          break;
        case "chatTool": {
          const label = toolLabel(m.name, m.input);
          if (label) updateLastAnswer((t) => ({ ...t, tools: [...t.tools, label] }));
          break;
        }
        case "chatDone":
          set({ chatBusy: false });
          break;
        case "chatError":
          updateLastAnswer((t) => ({ ...t, error: m.message }));
          set({ chatBusy: false });
          break;
        // screenshot / screenshotFailed는 에이전트에게만 가므로 뷰어는 받지 않는다
      }
    },
    (status) => {
      // 역할을 알려야 서버가 스크린샷 요청을 보낸다. socket.onopen 안에서 불리므로 바로 보낼 수 있다.
      if (status === "open") connection.send({ kind: "hello", role: "viewer" });
      // 끊기면 진행 중인 답변은 받을 수 없다
      if (status === "closed" && get().chatBusy) {
        updateLastAnswer((t) => ({ ...t, error: "서버 연결이 끊겼습니다" }));
        set({ chatBusy: false });
      }
      set({ connection: status });
    },
  );

  /** 마지막 assistant 턴을 바꾼다. 없으면(새 대화 뒤 늦게 온 메시지) 무시한다. */
  function updateLastAnswer(fn: (t: ChatTurn) => ChatTurn) {
    const chat = get().chat;
    const last = chat.at(-1);
    if (last?.role !== "assistant") return;
    set({ chat: [...chat.slice(0, -1), fn(last)] });
  }

  const SAVE_DEBOUNCE_MS = 300;
  let saveTimer: ReturnType<typeof setTimeout> | null = null;

  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      if (saveTimer) clearTimeout(saveTimer);
      kernel.terminate();
      connection.close();
    });
  }

  /**
   * 현재 오류를 서버에 보내 `<파일>.errors.json`에 기록하게 한다. 둘 다 빈 배열이면 성공.
   * 스키마 오류가 있으면 화면의 featureErrors는 이전 성공 모델의 것이므로 파일에는 빈 배열로 쓴다 (상태는 표시용으로 유지).
   */
  function reportErrors() {
    const { schemaErrors, featureErrors } = get();
    const features = schemaErrors.length > 0 ? [] : featureErrors;
    connection.send({ kind: "errors", errors: { schema: schemaErrors, features } });
  }

  async function evaluate(part: Part) {
    const seq = ++evaluationSeq;
    const { resolved, errors: exprErrors } = resolvePart(part);
    // 워커가 죽은(또는 포기한) 상태면 busy로 바꾸지 않는다. 요청은 재시작을 기다리거나 즉시 거부된다.
    if (!kernelFailed) set({ kernelStatus: "busy" });
    try {
      const { mesh, errors: kernelErrors } = await kernel.evaluate(resolved);
      if (seq !== evaluationSeq) return; // 더 새로운 평가가 있으면 버린다
      const hadMesh = get().mesh !== null;
      set({ mesh, meshPart: part, featureErrors: [...exprErrors, ...kernelErrors], kernelStatus: kernelFailed ? "error" : "ready" });
      if (mesh && fitPending) {
        fitPending = false;
        get().requestView("iso");
      } else if (mesh && hadMesh) {
        set({ meshRevision: get().meshRevision + 1 });
      }
      reportErrors();
    } catch (e) {
      if (seq !== evaluationSeq) return;
      set({
        meshPart: part,
        featureErrors: [...exprErrors, { featureId: "*", stage: "kernel", message: e instanceof Error ? e.message : String(e) }],
        // 클라이언트가 워커 오류를 보고한 상태면 그대로 둔다
        kernelStatus: kernelFailed ? "error" : "ready",
      });
      reportErrors();
    }
  }

  /** 비교용 버전 텍스트를 메인 평가와 따로 평가한다. 그 사이 비교 대상이 바뀌었으면 버린다. */
  async function evaluateCompare(id: number, text: string) {
    const current = get().compare;
    if (!current || current.id !== id) return;
    const seq = ++compareSeq;
    const fail = (error: string) => {
      if (seq === compareSeq) set({ compare: { ...current, mesh: null, error } });
    };
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return fail("이 버전은 파일 형식이 깨져 있습니다");
    }
    const parsed = PartSchema.safeParse(raw);
    if (!parsed.success) return fail("이 버전은 모델 형식 오류가 있습니다");
    try {
      const { mesh } = await kernel.evaluate(resolvePart(parsed.data).resolved);
      if (seq !== compareSeq) return;
      if (!mesh) return fail("이 버전은 형상을 만들 수 없습니다");
      set({ compare: { ...current, mesh } });
    } catch (e) {
      fail(e instanceof Error ? e.message : String(e));
    }
  }

  /**
   * 서버의 스크린샷 요청. 파일 텍스트의 모델로 만든 메시가 화면에 있을 때까지(최대 8초) 기다렸다가 찍는다.
   * 판정은 isCurrentState: "busy가 아님"이 아니라 "메시가 그 모델의 것"(meshPart)을 본다 —
   * loadJson/applyEdit는 set({part}) 뒤에야 busy로 바꾸므로 그 사이 통지에서 옛 메시를 찍을 수 있기 때문이다.
   * 커널이 error(워커 죽음)면 화면의 메시를 믿을 수 없으니 기다리지 않고 바로 실패로 답한다.
   * 파일에 스키마 오류가 있으면 뷰어가 마지막 성공 모델을 유지하므로 타임아웃으로 끝난다.
   */
  async function handleScreenshot(id: number, text: string | undefined) {
    const matches = prepareMatcher(text);
    const verdict = () => isCurrentState(get(), matches);
    const settled = await waitFor(() => verdict() !== "wait", (cb) => useStore.subscribe(cb), SCREENSHOT_WAIT_MS);
    const state = settled ? verdict() : "timeout";
    if (state === "fail") {
      connection.send({ kind: "screenshotFailed", id, message: `커널 오류로 뷰어가 모델을 그리지 못했습니다: ${kernelFailureMessage()}` });
      return;
    }
    if (state !== "ready") {
      connection.send({
        kind: "screenshotFailed",
        id,
        message: `뷰어가 ${SCREENSHOT_WAIT_MS / 1000}초 안에 이 모델을 반영하지 못했습니다. 파일이 그 사이 UI에서 바뀌었거나 스키마 오류가 있을 수 있으니 get_model로 다시 읽고 재시도하세요.`,
      });
      return;
    }
    // React가 새 메시를 씬에 커밋할 프레임을 한 번 기다린다. 숨은 탭에서는 rAF가 멈추므로 타이머로도 깨운다.
    await nextFrame();
    try {
      connection.send({ kind: "screenshot", id, dataUrl: captureScreenshot() });
    } catch (e) {
      connection.send({ kind: "screenshotFailed", id, message: e instanceof Error ? e.message : String(e) });
    }
  }

  /** isCurrentState가 fail인 이유: 워커가 죽었으면 kernelError, 아니면 마지막 평가의 커널 예외(featureId "*") 문구 */
  function kernelFailureMessage(): string {
    const { kernelStatus, kernelError, featureErrors } = get();
    if (kernelStatus === "error") return kernelError ?? "알 수 없는 오류";
    const failure = featureErrors.find((e) => e.featureId === "*");
    return failure?.message ?? "알 수 없는 오류";
  }

  function nextFrame(): Promise<void> {
    if (typeof requestAnimationFrame !== "function") return Promise.resolve();
    return new Promise((resolve) => {
      const frame = requestAnimationFrame(() => {
        clearTimeout(timer);
        resolve();
      });
      const timer = setTimeout(() => {
        cancelAnimationFrame(frame);
        resolve();
      }, FRAME_FALLBACK_MS);
    });
  }

  /**
   * UI 편집을 적용한다: 즉시 재평가하고, 300ms 디바운스로 서버에 저장한다.
   *
   * 저장 정책: 항상 "UI가 지금 보여주는 모델"을 저장한다. 타이머는 편집 시점의 값이 아니라
   * 발화 시점의 get().part를 보내고, 그 사이 외부 파일 수정(file 메시지)이 도착하면
   * loadJson이 타이머를 취소한다. 즉 외부 수정이 먼저 화면에 반영되면 그쪽이 이기고,
   * 디스크와 화면이 어긋나는 일은 없다.
   *
   * 저장 형식: compactPart로 기본값을 빼고 키 순서를 정리한 뒤 보낸다. 서버는 2칸 들여쓰기로
   * 다시 쓰므로 예제처럼 피처 한 줄짜리 레이아웃은 저장 후 바뀐다 (값은 그대로).
   */
  function applyEdit(next: Part) {
    set({ part: next });
    void evaluate(next);
    scheduleSave();
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = null;
      const part = get().part;
      if (part) connection.send({ kind: "save", part: edit.compactPart(part) });
    }, SAVE_DEBOUNCE_MS);
  }

  /** 현재 part에 순수 편집 함수를 적용한다. 모델이 없으면 아무것도 하지 않는다. */
  function editPart(fn: (part: Part) => Part) {
    const part = get().part;
    if (!part) return;
    const next = fn(part);
    if (next !== part) applyEdit(next);
  }

  return {
    part: null,
    mesh: null,
    meshPart: null,
    featureErrors: [],
    schemaErrors: [],
    kernelStatus: "loading",
    kernelError: null,
    exportError: null,
    connection: "connecting",
    filePath: null,
    files: [],
    selectedFeatureId: null,
    chat: [],
    chatBusy: false,
    filming: loadFilming(),
    rootDir: null,
    history: [],
    compare: null,
    turntable: false,
    viewRequest: null,
    meshRevision: 0,
    layer: null,
    explorerOpen: true,
    explorerTab: "files",

    requestCompare(which) {
      const history = get().history;
      const entry = which === "previous" ? history[1] : history.find((e) => e.id === which);
      compareSeq++;
      if (!entry) {
        set({ compare: { id: -1, label: "", mesh: null, error: "비교할 이전 버전이 없습니다" } });
        return;
      }
      const time = new Date(entry.time).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });
      set({ compare: { id: entry.id, label: `#${entry.id} (${time})`, mesh: null } });
      connection.send({ kind: "historyGet", id: entry.id });
    },

    clearCompare() {
      compareSeq++;
      set({ compare: null });
    },

    restoreVersion(id) {
      connection.send({ kind: "historyRestore", id });
    },

    setTurntable(on) {
      set({ turntable: on });
    },

    requestView(view) {
      set({ viewRequest: { view, seq: ++viewSeq } });
    },

    setLayer(layer) {
      set({ layer });
    },

    setExplorer({ open, tab }) {
      set({ explorerOpen: open ?? get().explorerOpen, explorerTab: tab ?? get().explorerTab });
    },

    sendChat(text) {
      const trimmed = text.trim();
      if (!trimmed || get().chatBusy || get().connection !== "open") return;
      set({
        chat: [...get().chat, { role: "user", text: trimmed, tools: [] }, { role: "assistant", text: "", tools: [] }],
        chatBusy: true,
      });
      connection.send({ kind: "chat", text: trimmed });
    },

    resetChat() {
      set({ chat: [], chatBusy: false });
      connection.send({ kind: "chatReset" });
    },

    setFilming(on) {
      set({ filming: on });
      try {
        localStorage.setItem(FILMING_KEY, on ? "1" : "0");
      } catch {
        // 저장소를 못 쓰면 이번 탭에서만 유지
      }
    },

    openFile(name) {
      const { rootDir, filePath } = get();
      if (rootDir && filePath && filePath === `${rootDir}/${name}`) return;
      // 선택을 비운다 — 새 파일에는 같은 id가 없을 수 있다. 예약된 저장은 이전 파일 것이므로 취소한다.
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      set({ selectedFeatureId: null });
      connection.send({ kind: "open", file: name });
    },

    loadJson(text) {
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch (e) {
        set({ schemaErrors: [{ path: "", message: `JSON 문법 오류: ${String(e)}` }] });
        reportErrors();
        return;
      }
      const result = PartSchema.safeParse(raw);
      if (!result.success) {
        set({
          schemaErrors: result.error.issues.map((i) => ({
            path: i.path.map(String).join("."),
            message: i.message,
          })),
        });
        reportErrors();
        return; // 마지막 성공 모델(part, mesh)은 유지한다
      }
      // 외부 파일이 도착했으니 화면이 그것을 보여준다. 예약된 저장은 옛 편집이므로 취소한다 (저장 정책은 applyEdit 참고)
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      // 외부에서 파일이 바뀌어도 같은 id가 남아 있으면 선택을 유지한다
      const selected = get().selectedFeatureId;
      const stillExists = selected !== null && result.data.features.some((f) => f.id === selected);
      set({ part: result.data, schemaErrors: [], selectedFeatureId: stillExists ? selected : null });
      void evaluate(result.data);
    },

    select(id) {
      set({ selectedFeatureId: id });
    },
    setParameter(name, value) {
      editPart((part) => edit.setParameter(part, name, value));
    },
    updateFeature(id, patch) {
      editPart((part) => edit.updateFeature(part, id, patch));
    },
    moveFeature(id, toIndex) {
      editPart((part) => edit.moveFeature(part, id, toIndex));
    },
    deleteFeature(id) {
      editPart((part) => edit.deleteFeature(part, id));
      if (get().selectedFeatureId === id) set({ selectedFeatureId: null });
    },
    toggleSuppressed(id) {
      editPart((part) => edit.toggleSuppressed(part, id));
    },

    async exportSTL() {
      const part = get().part;
      if (!part) return null;
      try {
        const { resolved } = resolvePart(part);
        const { data, errors } = await kernel.exportSTL(resolved);
        // 피처 오류가 있어도 나머지로 만든 형상을 내려받게 하되, 경고는 남긴다
        set({ exportError: errors.length > 0 ? `피처 오류가 있는 상태로 내보냈습니다 (${errors.length}개)` : null });
        return data;
      } catch (e) {
        set({ exportError: e instanceof Error ? e.message : String(e) });
        return null;
      }
    },
  };
});
