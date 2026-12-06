import { dirname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { watch, type FSWatcher } from "chokidar";
import { WebSocketServer, WebSocket } from "ws";
import { ProjectFile } from "./projectFile";
import { ScreenshotRelay, type Send } from "./relay";
import { listModels, resolveModel, pickInitialModel } from "./modelDir";
import { HistoryStore } from "./history";
import { Catalog, createProcessAnalyzer } from "./catalog";
import type { ClientMessage, HistorySource, ServerMessage } from "./protocol";

const PORT = Number(process.env.PORT ?? 5174);
const arg = process.argv[2];
if (!arg) {
  console.error("사용법: npm run serve -- <모델파일.3d.json 또는 모델 폴더>");
  process.exit(1);
}
const initial = pickInitialModel(arg);
if (!initial) {
  console.error(`모델 파일이 없습니다: ${arg} (*.3d.json 파일 또는 그런 파일이 든 폴더를 주세요)`);
  process.exit(1);
}

/** 모델 루트. 뷰어는 이 폴더(와 하위 폴더) 안의 모델만 골라 열 수 있다. 폴더를 주면 그 폴더, 파일을 주면 그 파일의 폴더. */
const dir = initial === resolve(arg) ? dirname(initial) : resolve(arg);
let file = new ProjectFile(initial);
let fileWatcher: FSWatcher | null = null;
const relay = new ScreenshotRelay();
const history = new HistoryStore(dir);
const catalog = new Catalog(dir, createProcessAnalyzer(fileURLToPath(new URL("..", import.meta.url))), () => scheduleCatalog());
const wss = new WebSocketServer({
  port: PORT,
  // 다른 사이트의 페이지가 로컬 파일 서버에 붙지 못하게 한다. 브라우저가 보내는 Origin만 검사하고, 없으면(비브라우저 클라이언트) 통과.
  verifyClient: ({ origin }: { origin: string }) => !origin || origin.startsWith("http://localhost:") || origin.startsWith("http://127.0.0.1:"),
});

wss.on("error", (e: NodeJS.ErrnoException) => {
  if (e.code === "EADDRINUSE") {
    console.error(`포트 ${PORT}가 이미 사용 중입니다. 다른 3Designer 서버가 떠 있는지 확인하거나 PORT=<번호>로 서버를, VITE_WS_PORT=<번호>로 뷰어를 실행하세요.`);
  } else {
    console.error(`서버 오류: ${e.message}`);
  }
  process.exit(1);
});

function broadcast(message: ServerMessage) {
  const text = JSON.stringify(message);
  for (const client of wss.clients) if (client.readyState === WebSocket.OPEN) client.send(text);
}

/** 파일 내용을 한 클라이언트에, 또는 모두에게 보낸다. 에이전트도 경로를 알아야 하므로 역할을 가리지 않는다. */
function sendFile(to?: Send) {
  let message: ServerMessage;
  try {
    message = { kind: "file", path: file.path, text: file.read() };
  } catch (e) {
    message = { kind: "fileError", message: String(e) };
  }
  if (to) to(message);
  else broadcast(message);
}

/** 루트 기준 `/` 구분 상대 경로 (이력 파일 이름과 files 목록이 쓰는 형식) */
function relOf(path: string): string {
  return relative(dir, path).split(sep).join("/");
}

function sendHistory(to?: Send) {
  const message: ServerMessage = { kind: "history", file: relOf(file.path), entries: history.list(relOf(file.path)) };
  if (to) to(message);
  else broadcast(message);
}

/** 현재 파일 내용을 새 이력으로 남긴다. 실패해도 편집은 막지 않는다. */
function recordVersion(text: string, source: HistorySource, label: string) {
  try {
    if (history.record(relOf(file.path), text, source, label)) sendHistory();
  } catch (e) {
    console.error(`이력 저장 실패: ${String(e)}`);
  }
}

function sendCatalog(to?: Send) {
  const message: ServerMessage = { kind: "catalog", projects: catalog.projects() };
  if (to) to(message);
  else broadcast(message);
}

/** 연속된 변경·평가 완료를 모아 한 번만 다시 보낸다 */
let catalogTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleCatalog() {
  if (catalogTimer) return;
  catalogTimer = setTimeout(() => {
    catalogTimer = null;
    sendCatalog();
  }, 300);
}

function sendFiles(to?: Send) {
  const message: ServerMessage = { kind: "files", dir, files: listModels(dir) };
  if (to) to(message);
  else broadcast(message);
}

/** 디스크 변경을 브라우저에 전달한다. 에디터가 파일을 통째로 바꿔치기하면 change 대신 unlink+add가 올 수 있어 add도 듣는다. */
function onDiskChange() {
  let text: string;
  try {
    text = file.read();
  } catch {
    return;
  }
  if (file.isOwnContent(text)) return; // UI 편집이 되돌아온 것
  console.log("파일 변경 감지 → 브라우저에 전송");
  broadcast({ kind: "file", path: file.path, text });
  recordVersion(text, "external", "외부 수정");
}

/** 감시 대상을 바꾼다. 이전 파일의 감시를 멈추고 새 파일을 감시하며, 모두에게 새 내용을 보낸다. */
function openFile(path: string) {
  void fileWatcher?.close();
  file = new ProjectFile(path);
  fileWatcher = watch(path, { ignoreInitial: true, awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 50 } })
    .on("change", onDiskChange)
    .on("add", onDiskChange);
  try {
    recordVersion(file.read(), "open", "열었을 때");
  } catch {
    // 읽을 수 없는 파일은 fileError로 알린다
  }
  sendHistory();
}

wss.on("connection", (socket) => {
  // 연결마다 하나뿐인 send 함수. 중계기가 이것으로 연결을 식별하므로 다시 만들지 않는다.
  const send: Send = (m) => {
    if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
  };
  sendFile(send);
  sendFiles(send);
  sendCatalog(send);
  sendHistory(send);
  socket.on("message", (raw) => {
    let message: ClientMessage;
    try {
      message = JSON.parse(String(raw)) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message !== "object") return; // null, 숫자 같은 비객체 JSON
    switch (message.kind) {
      case "hello":
        if (message.role === "viewer") {
          relay.addViewer(send);
          console.log("뷰어 연결");
        } else if (message.role === "agent") {
          console.log("에이전트 연결");
        }
        break;
      case "save":
        if (file.write(message.part)) {
          console.log("저장됨 (UI 편집)");
          recordVersion(file.read(), "ui", "직접 수정");
        }
        break;
      case "errors":
        file.writeErrors(message.errors);
        break;
      case "open": {
        const path = typeof message.file === "string" ? resolveModel(dir, message.file) : null;
        if (!path) {
          console.log(`열 수 없는 모델 이름: ${String(message.file)}`);
          break;
        }
        if (path === file.path) break;
        openFile(path);
        console.log(`모델 전환: ${path}`);
        sendFile();
        break;
      }
      case "historyGet": {
        const text = history.get(relOf(file.path), Number(message.id));
        if (text !== null) send({ kind: "historyVersion", id: Number(message.id), text });
        break;
      }
      case "historyRestore": {
        const id = Number(message.id);
        const text = history.get(relOf(file.path), id);
        if (text === null) break;
        try {
          // 저장된 텍스트는 그 시점의 파일 그대로이므로 파싱해 다시 쓴다 (서버 쓰기 형식으로 통일)
          if (file.write(JSON.parse(text))) {
            console.log(`이력 #${id}으로 되돌림`);
            recordVersion(file.read(), "restore", `#${id}으로 되돌림`);
            sendFile();
          }
        } catch (e) {
          console.error(`되돌리기 실패: ${String(e)}`);
        }
        break;
      }
      case "screenshotRequest":
        relay.request(send, message.id, message.text);
        break;
      case "screenshot":
        relay.resolve(send, message.id, message.dataUrl);
        break;
      case "screenshotFailed":
        relay.reject(send, message.id, message.message);
        break;
      // 알 수 없는 kind는 무시
    }
  });
  socket.on("close", () => {
    relay.removeClient(send);
  });
});

openFile(initial);

// 폴더에 모델이 생기거나 사라지면 목록을 다시 보낸다. 열린 파일의 내용 변경은 파일 감시가 맡고,
// 탐색기(카탈로그)는 모든 모델·STL·설명 문서의 변경을 따라간다.
const catalogFile = (p: string) => /\.(3d\.json|stl|md)$/.test(p);
watch(dir, { ignoreInitial: true, depth: 3, ignored: (p) => /[\\/](\.[^\\/]+|node_modules)([\\/]|$)/.test(p.slice(dir.length)) })
  .on("add", (p) => {
    if (p.endsWith(".3d.json")) sendFiles();
    if (catalogFile(p)) scheduleCatalog();
  })
  .on("change", (p) => catalogFile(p) && scheduleCatalog())
  .on("unlink", (p) => {
    if (p.endsWith(".3d.json")) sendFiles();
    if (catalogFile(p)) scheduleCatalog();
  });

wss.on("listening", () => {
  catalog.projects(); // 뷰어가 붙기 전에 썸네일·치수 평가를 시작한다
  console.log(`3Designer 서버: ws://localhost:${PORT}  감시 중: ${file.path}  (폴더 모델 ${listModels(dir).length}개)`);
});
