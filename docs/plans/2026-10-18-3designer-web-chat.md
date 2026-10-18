# 3Designer 웹 채팅 설계·구현 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 터미널 없이 브라우저 뷰어 안의 채팅 패널에서 자연어로 모델을 고친다. "다이소헌터 3D" 촬영용으로, 화면에 터미널·개발 용어가 보이지 않게 한다.

**Architecture:** 감시 서버(`server/index.ts`)가 뷰어의 `chat` 메시지를 받아 **Claude Agent SDK `query()`**로 Claude Code를 실행한다. Claude Code는 기존 3designer MCP 서버만 도구로 쓰고, 모델 파일을 고치면 기존 파일 감시 → `file` 메시지 → 뷰어 재평가 경로로 3D 뷰가 바뀐다. 서버는 SDK 메시지를 `chatDelta`(답변 글자)·`chatTool`(도구 호출)·`chatDone`·`chatError`로 바꿔 같은 WebSocket으로 보낸다. 파일은 여전히 유일한 진실의 원천이다.

**Tech Stack:** 기존 스택 + `@anthropic-ai/claude-agent-sdk` 0.3.302 (peer: `@modelcontextprotocol/sdk ^1.29`, `zod ^4` — 이미 있음).

**범위:** 본인 Mac에서 촬영용으로만 쓴다. 배포·다중 사용자·API 키 경로는 다루지 않는다.

---

## 사전 검증된 사실 (2026-10-18, 스크래치 폴더에서 직접 실행해 확인)

- `query({ prompt, options })`가 `ANTHROPIC_API_KEY` 없이 로그인된 Claude 구독으로 동작한다. `system:init` 메시지의 `apiKeySource: 'none'`, `model: 'claude-opus-5-5'`.
- 옵션 조합 `tools: []`(내장 도구 전부 끔) + `mcpServers: { "3designer": { type: "stdio", command: "node", args: ["--import", "tsx", "server/mcp.ts"] } }` + `strictMcpConfig: true` + `allowedTools: ["mcp__3designer__*"]` + `permissionMode: "dontAsk"` + `cwd: <레포 루트>` → init의 `tools`가 `mcp__3designer__*` 8개뿐이고 `mcp_servers: [{ name: "3designer", status: "connected" }]`.
- "flange의 parameters 이름" 요청 → `tool_use mcp__3designer__get_model {"path": …}` 한 번 → `result:success` "D, H, bossH, boltPCD". 왕복 약 8초.
- `includePartialMessages: true`면 `stream_event`(Anthropic 스트림 이벤트: `content_block_start`/`content_block_delta`/`message_stop` …)가 온다. 텍스트는 `event.delta.type === "text_delta"`의 `event.delta.text`. 완성된 `assistant` 메시지에는 `tool_use` 블록(`name`, 완성된 `input`)이 들어 있다. 마지막에 `result`(`subtype`, `is_error`, `result`, `session_id`).
- 받은 메시지 종류: `system:init`, `system:status`, `rate_limit_event`, `stream_event:*`, `assistant`, `user`(도구 결과), `result:success`.
- 사용자 셸의 `claude`는 `CLAUDECODE`를 지우는 alias다. Claude Code 안에서 `npm start`를 띄우면 `CLAUDECODE`가 상속되므로 SDK에 넘기는 `env`에서 지운다.
- `settingSources`는 생략하면 user 설정까지 모두 읽는다. `["project"]`여야 레포 `CLAUDE.md`(MCP 사용 규칙)가 들어가고 사용자 전역 설정(플러그인·훅)은 빠진다.
- 이어서 대화하기: `options.resume = <이전 result의 session_id>`.

## 설계 결정

- **도구 제한**: 내장 도구는 모두 끄고(`tools: []`) 3designer MCP 도구만 허용한다. 웹 채팅에서는 셸·파일 접근이 없다. `permissionMode: "dontAsk"`라 허용 목록 밖 도구는 묻지 않고 거부된다.
- **세션**: 서버 프로세스에 대화 하나. 응답의 `session_id`를 기억해 다음 요청에 `resume`. "새 대화"(`chatReset`)는 진행 중인 요청을 중단하고 세션 id를 버린다. 모델 파일을 바꿔도(`open`) 세션은 유지하되, 매 요청 프롬프트에 현재 감시 파일 경로를 덧붙인다.
- **동시성**: 한 번에 한 요청. 진행 중에 `chat`이 오면 `chatError: "이전 답변이 끝난 뒤 다시 보내 주세요"`.
- **시스템 프롬프트**: `{ type: "preset", preset: "claude_code", append }`. append 내용: 일반인 시청자가 보는 화면이니 전문용어·도구 이름·파일 경로 없이 짧은 한국어로 답한다, 변경 뒤에는 바뀐 치수와 크기·부피를 한 줄로 알려 준다, 모델 파일은 감시 중인 파일(경로 생략)만 다룬다.
- **표시용 도구 라벨은 뷰어가 만든다** (`src/ui/toolLabels.ts`). 서버는 도구 이름(`mcp__3designer__` 접두어 제거)과 input을 그대로 보낸다. 조회 도구(`get_model`, `validate`, `screenshot`)는 라벨 `null` → 화면에 안 보임.
  - `set_parameter` → `⚙ 치수 변경: {name} → {value}`
  - `add_feature` → `＋ 형상 추가: {feature.name ?? feature.type}`
  - `update_feature` → `✎ 형상 수정: {id}`
  - `delete_feature` → `－ 형상 삭제: {id}`
  - `write_model` → `↻ 모델 다시 쓰기`
- **보내는 대상**: 채팅 이벤트는 viewer 역할 연결 모두에 보낸다(탭을 두 개 열어도 같은 대화). 에이전트(MCP) 연결은 받지 않는다.
- **촬영 모드**: 뷰어 상태 `filming`(기본 false, `localStorage` 기억). 켜면 오른쪽 트리/인스펙터·커널 상태·서버 상태 표시를 숨기고 채팅 글자를 키운다(15px → 18px).
- **SDK 주입**: `ChatSession`은 생성자에서 `runQuery`(기본 SDK `query`)를 받는다. 테스트는 가짜 async generator로 SDK 메시지를 흘려 프로토콜 변환을 검증한다. 실제 SDK 호출은 수동 확인(Task 7)으로만 한다.

## 프로토콜 추가 (`server/protocol.ts`)

```ts
// ServerMessage
| { kind: "chatDelta"; text: string }                 // 답변 글자 조각. 같은 답변 안에서 이어 붙인다
| { kind: "chatTool"; name: string; input: unknown }  // 도구 호출 (접두어 뗀 이름)
| { kind: "chatDone" }                                // 답변 끝
| { kind: "chatError"; message: string }              // 실패. 이 답변도 끝난 것으로 본다
// ClientMessage
| { kind: "chat"; text: string }
| { kind: "chatReset" }
```

## 파일

- 새 파일: `server/chat.ts`, `server/chat.test.ts`, `src/ui/toolLabels.ts`, `src/ui/toolLabels.test.ts`, `src/ui/ChatPanel.tsx`, `src/ui/ChatPanel.test.tsx`
- 수정: `package.json`, `server/protocol.ts`, `server/index.ts`, `src/state/store.ts`, `src/App.tsx`, `README.md`, `CLAUDE.md`

---

## Task 1: 의존성과 프로토콜

1. `npm install @anthropic-ai/claude-agent-sdk@0.3.302`
2. `server/protocol.ts`에 위 메시지 타입과 JSDoc 주석 추가.
3. `npm run typecheck` 통과 확인.

## Task 2: 도구 라벨 (TDD)

`src/ui/toolLabels.ts`: `export function toolLabel(name: string, input: unknown): string | null`.

테스트(`toolLabels.test.ts`) 먼저:
- `set_parameter {name:"D", value:55}` → `"⚙ 치수 변경: D → 55"`
- `add_feature {feature:{name:"고리", type:"box"}}` → `"＋ 형상 추가: 고리"`, name 없으면 type
- `update_feature {id:"hook"}` / `delete_feature {id:"hook"}` / `write_model {}` 라벨
- `get_model`, `validate`, `screenshot`, 모르는 이름 → `null`
- input이 객체가 아니거나 필드가 없어도 throw하지 않는다 (`"⚙ 치수 변경: ?"` 같은 대체 문자)

## Task 3: ChatSession (TDD)

`server/chat.ts`:

```ts
export type RunQuery = (args: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;
export class ChatSession {
  constructor(opts: { repoRoot: string; port: number; emit: (m: ServerMessage) => void; runQuery?: RunQuery });
  get busy(): boolean;
  /** modelPath는 지금 감시 중인 파일. 프롬프트 끝에 "(현재 모델: …)"로 붙는다 */
  send(text: string, modelPath: string): Promise<void>;
  reset(): void;
}
```

변환 규칙:
- `stream_event` + `content_block_delta` + `text_delta` → `chatDelta`
- 한 답변 안에서 두 번째 이후 텍스트 블록이 시작되면(`content_block_start`, `content_block.type === "text"`, 이미 글자를 보낸 적 있음) 먼저 `chatDelta "\n\n"`
- `assistant` 메시지의 `tool_use` 블록 → `chatTool { name: 접두어 제거, input }`
- `result`: `session_id` 저장. `is_error`이거나 `subtype !== "success"`면 `chatError(result 텍스트 또는 subtype)`, 아니면 `chatDone`
- iterator가 throw → `chatError("Claude Code 실행 실패: …")`. 메시지에 login/auth/API key가 있으면 `"Claude Code 로그인이 필요합니다. 터미널에서 claude를 실행해 로그인하세요."`
- `result` 없이 끝나면 `chatError("답변이 중간에 끊겼습니다")`
- busy 중 `send` → 즉시 `chatError("이전 답변이 끝난 뒤 다시 보내 주세요")`, runQuery 호출 안 함
- `reset()` → `AbortController.abort()`, session id 삭제. 중단된 요청은 이벤트를 더 보내지 않는다(요청마다 세대 번호로 무시)

넘기는 옵션(테스트에서 가짜 runQuery가 받은 options로 검증): `cwd: repoRoot`, `tools: []`, `mcpServers.3designer`, `strictMcpConfig: true`, `allowedTools: ["mcp__3designer__*"]`, `permissionMode: "dontAsk"`, `settingSources: ["project"]`, `includePartialMessages: true`, `systemPrompt.append` 포함, `env`에 `CLAUDECODE` 없음, `env.PORT`는 서버 포트, 두 번째 요청에 `resume`.

## Task 4: 서버 연결

`server/index.ts`:
- `ChatSession` 생성. `repoRoot`는 `fileURLToPath(new URL("..", import.meta.url))`. `emit`은 viewer 연결 집합에 보낸다(hello viewer 때 집합에 추가, close 때 제거).
- `case "chat"`: `typeof text === "string" && text.trim()`일 때 `void chat.send(text, file.path)`.
- `case "chatReset"`: `chat.reset()`.
- `npm run typecheck`, `npm test` 통과.

## Task 5: 스토어

`src/state/store.ts`에 추가:

```ts
interface ChatTurn { role: "user" | "assistant"; text: string; tools: string[]; error?: string }
chat: ChatTurn[]; chatBusy: boolean; filming: boolean;
sendChat(text: string): void;   // user 턴 + 빈 assistant 턴 추가, busy=true, connection.send
resetChat(): void;              // chat 비우고 busy=false, chatReset 전송
setFilming(on: boolean): void;  // localStorage("3designer.filming") try/catch
```

메시지 처리: `chatDelta` → 마지막 assistant 턴 text에 이어 붙임. `chatTool` → `toolLabel`이 null이 아니면 tools에 추가. `chatDone` → busy=false. `chatError` → 마지막 assistant 턴 error, busy=false. 연결이 `closed`가 되면 busy=false, 진행 중인 턴에 error "서버 연결이 끊겼습니다".

## Task 6: ChatPanel과 레이아웃 (TDD)

`src/ui/ChatPanel.tsx`: 표시 전용(props: `turns`, `busy`, `disabled`, `large`, `onSend`, `onReset`). 스토어는 import 시 Worker·WebSocket을 만들어 jsdom에서 못 쓰므로 App이 연결한다. 턴 목록(사용자 오른쪽 말풍선, 답변 왼쪽 + 도구 칩 + 오류 빨간 글씨), 응답 중 "생각 중…" 표시, 새 턴이 오면 아래로 스크롤, 하단 textarea(Enter 전송, Shift+Enter 줄바꿈, IME 조합 중 Enter 무시 `e.nativeEvent.isComposing`), busy·연결 끊김이면 입력 잠금, "새 대화" 버튼.

테스트(`ChatPanel.test.tsx`, jsdom, NumField 테스트 방식): props로 턴·칩·오류 렌더, Enter가 `sendChat` 호출, 조합 중 Enter는 무시, busy면 textarea disabled.

`src/App.tsx`: 본문을 `[ChatPanel 380px][Viewport][aside]`로. 헤더에 `🎬 촬영 모드` 토글. `filming`이면 aside·커널/서버 상태 숨김, ChatPanel 글자 크기 키움.

## Task 7: 문서와 수동 확인

- README "웹 채팅" 절: 사전 조건(`claude` 로그인), 쓸 수 있는 것(3designer 도구만), 촬영 모드.
- CLAUDE.md 개발 절에 `server/chat.ts` 한 줄.
- `npm test`, `npm run typecheck`, `npm run build`.
- 수동: `npm start -- examples/phone-stand.3d.json` → 브라우저 채팅에 "받침 두께를 2mm 더 두껍게 해줘" → 칩 표시, 3D 뷰 갱신, 답변에 치수 한 줄. 이어서 "방금 거 원래대로" → resume으로 맥락 유지 확인. "새 대화" 후 맥락 끊김 확인. 촬영 모드 화면 확인.
