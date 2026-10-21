import { query, type Options, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ServerMessage } from "./protocol";

export type RunQuery = (args: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;

const TOOL_PREFIX = "mcp__3designer__";
const LOGIN_MESSAGE = "Claude Code 로그인이 필요합니다. 터미널에서 claude를 실행해 로그인하세요.";

/** 촬영용: 화면을 보는 사람은 일반인 시청자다 */
const SYSTEM_APPEND = `
이 대화는 3Designer 웹 화면의 채팅창이다. 화면은 영상으로 촬영되고 시청자는 3D 프린팅·CAD를 모르는 일반인이다.
- 짧고 쉬운 한국어로 답한다. 도구 이름, 파일 경로, JSON, 피처 id 같은 개발 용어를 쓰지 않는다.
- 모델을 바꾼 뒤에는 무엇을 얼마나 바꿨는지와 전체 크기(가로×세로×높이 mm)를 한 줄로 알려 준다.
- 모델 도구의 path는 생략한다. 지금 화면에 열린 모델만 다룬다.`;

function isLoginError(text: string): boolean {
  return /not logged in|\/login|authenticat|api key/i.test(text);
}

/**
 * 뷰어 채팅 한 대화. 요청마다 Agent SDK로 Claude Code를 실행하고 응답을 chat* 메시지로 바꿔 emit한다.
 * Claude Code는 3designer MCP 도구만 쓴다. 한 번에 한 요청, 세션은 result의 session_id로 이어 간다.
 */
export class ChatSession {
  private sessionId: string | undefined;
  private abort: AbortController | null = null;
  private request: string | null = null;
  /** 요청 세대. reset으로 버린 요청의 늦은 메시지를 무시한다. */
  private generation = 0;
  private readonly repoRoot: string;
  private readonly port: number;
  private readonly emit: (m: ServerMessage) => void;
  private readonly runQuery: RunQuery;

  constructor(opts: { repoRoot: string; port: number; emit: (m: ServerMessage) => void; runQuery?: RunQuery }) {
    this.repoRoot = opts.repoRoot;
    this.port = opts.port;
    this.emit = opts.emit;
    this.runQuery = opts.runQuery ?? query;
  }

  get busy(): boolean {
    return this.abort !== null;
  }

  /** 지금 답변 중인 요청 텍스트. 답변 중이 아니면 null. 이 사이의 파일 변경은 이 요청 때문이다. */
  get currentRequest(): string | null {
    return this.abort ? this.request : null;
  }

  /** modelPath는 지금 감시 중인 모델 파일. 프롬프트에 덧붙인다. */
  async send(text: string, modelPath: string): Promise<void> {
    if (this.busy) {
      this.emit({ kind: "chatError", message: "이전 답변이 끝난 뒤 다시 보내 주세요" });
      return;
    }
    const generation = ++this.generation;
    const abort = new AbortController();
    this.abort = abort;
    this.request = text;
    const emit = (m: ServerMessage) => {
      if (generation === this.generation) this.emit(m);
    };

    const env: Record<string, string | undefined> = { ...process.env, PORT: String(this.port) };
    delete env.CLAUDECODE; // Claude Code 안에서 서버를 띄웠을 때 중첩 실행으로 오인되지 않게
    const options: Options = {
      cwd: this.repoRoot,
      env,
      tools: [],
      mcpServers: { "3designer": { type: "stdio", command: "node", args: ["--import", "tsx", "server/mcp.ts"] } },
      strictMcpConfig: true,
      allowedTools: [`${TOOL_PREFIX}*`],
      permissionMode: "dontAsk",
      settingSources: ["project"],
      includePartialMessages: true,
      systemPrompt: { type: "preset", preset: "claude_code", append: SYSTEM_APPEND },
      abortController: abort,
      resume: this.sessionId,
    };

    let sentText = false;
    /** 답변을 끝내는 마지막 메시지. busy를 푼 뒤에 보내야 클라이언트가 바로 다음 요청을 보낼 수 있다. */
    let final: ServerMessage = { kind: "chatError", message: "답변이 중간에 끊겼습니다" };
    try {
      for await (const m of this.runQuery({ prompt: `${text}\n\n(현재 모델: ${modelPath})`, options })) {
        if (generation !== this.generation) break;
        if (m.type === "stream_event") {
          const e = m.event;
          if (e.type === "content_block_start" && e.content_block.type === "text" && sentText) {
            emit({ kind: "chatDelta", text: "\n\n" });
          } else if (e.type === "content_block_delta" && e.delta.type === "text_delta") {
            sentText = true;
            emit({ kind: "chatDelta", text: e.delta.text });
          }
        } else if (m.type === "assistant") {
          for (const block of m.message.content) {
            if (block.type === "tool_use") {
              emit({ kind: "chatTool", name: block.name.replace(TOOL_PREFIX, ""), input: block.input });
            }
          }
        } else if (m.type === "result") {
          this.sessionId = m.session_id;
          const failure = m.subtype !== "success" ? m.subtype : m.is_error ? m.result : null;
          final = failure !== null ? { kind: "chatError", message: isLoginError(failure) ? LOGIN_MESSAGE : failure } : { kind: "chatDone" };
          // result 뒤에도 SDK 프로세스는 한동안 살아 있다. 기다리지 않고 빠져나가 정리(return)한다.
          break;
        }
      }
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      final = { kind: "chatError", message: isLoginError(message) ? LOGIN_MESSAGE : `Claude Code 실행 실패: ${message}` };
    } finally {
      if (this.abort === abort) this.abort = null;
    }
    emit(final);
  }

  /** 진행 중인 답변을 멈추고 대화 맥락을 버린다. */
  reset(): void {
    this.generation++;
    this.abort?.abort();
    this.abort = null;
    this.sessionId = undefined;
  }
}
