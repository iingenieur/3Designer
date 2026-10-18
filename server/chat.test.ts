import { describe, it, expect } from "vitest";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { ChatSession, type RunQuery } from "./chat";
import type { ServerMessage } from "./protocol";

const textStart = { type: "stream_event", event: { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } } };
const delta = (text: string) => ({ type: "stream_event", event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } } });
const toolUse = (name: string, input: unknown) => ({
  type: "assistant",
  message: { content: [{ type: "tool_use", id: "t1", name, input }] },
});
const result = (extra: Record<string, unknown> = {}) => ({ type: "result", subtype: "success", is_error: false, result: "ok", session_id: "s1", ...extra });

/** 받은 인자를 기록하고 주어진 메시지를 흘리는 가짜 SDK */
function fake(...runs: unknown[][]) {
  const calls: { prompt: string; options: Options }[] = [];
  const runQuery: RunQuery = (args) => {
    calls.push(args);
    const messages = runs[calls.length - 1] ?? [];
    return (async function* () {
      for (const m of messages) {
        if (m instanceof Error) throw m;
        yield m as SDKMessage;
      }
    })();
  };
  return { calls, runQuery };
}

function setup(...runs: unknown[][]) {
  const events: ServerMessage[] = [];
  const { calls, runQuery } = fake(...runs);
  const chat = new ChatSession({ repoRoot: "/repo", port: 5174, emit: (m) => events.push(m), runQuery });
  return { chat, events, calls };
}

describe("ChatSession", () => {
  it("글자 조각·도구 호출·완료를 프로토콜 메시지로 바꾼다", async () => {
    const { chat, events } = setup([
      { type: "system", subtype: "init" },
      textStart,
      delta("바닥을 "),
      delta("넓힐게요."),
      toolUse("mcp__3designer__set_parameter", { name: "D", value: 55 }),
      { type: "user", message: { content: [] } },
      textStart,
      delta("완료"),
      result(),
    ]);
    await chat.send("바닥 넓혀줘", "/repo/examples/a.3d.json");
    expect(events).toEqual([
      { kind: "chatDelta", text: "바닥을 " },
      { kind: "chatDelta", text: "넓힐게요." },
      { kind: "chatTool", name: "set_parameter", input: { name: "D", value: 55 } },
      { kind: "chatDelta", text: "\n\n" },
      { kind: "chatDelta", text: "완료" },
      { kind: "chatDone" },
    ]);
  });

  it("도구는 3designer만, 셸·파일 도구는 끄고 레포 설정만 읽는다", async () => {
    const { chat, calls } = setup([result()]);
    await chat.send("안녕", "/repo/examples/a.3d.json");
    const { prompt, options } = calls[0];
    expect(prompt).toContain("안녕");
    expect(prompt).toContain("/repo/examples/a.3d.json");
    expect(options).toMatchObject({
      cwd: "/repo",
      tools: [],
      strictMcpConfig: true,
      allowedTools: ["mcp__3designer__*"],
      permissionMode: "dontAsk",
      settingSources: ["project"],
      includePartialMessages: true,
      mcpServers: { "3designer": { type: "stdio", command: "node", args: ["--import", "tsx", "server/mcp.ts"] } },
    });
    expect(options.systemPrompt).toMatchObject({ type: "preset", preset: "claude_code" });
    expect(options.env?.CLAUDECODE).toBeUndefined();
    expect(options.env?.PORT).toBe("5174");
    expect(options.resume).toBeUndefined();
    expect(options.abortController).toBeInstanceOf(AbortController);
  });

  it("다음 요청은 이전 세션을 이어 간다", async () => {
    const { chat, calls } = setup([result({ session_id: "abc" })], [result({ session_id: "abc" })]);
    await chat.send("하나", "/m");
    await chat.send("둘", "/m");
    expect(calls[1].options.resume).toBe("abc");
  });

  it("reset하면 세션을 버린다", async () => {
    const { chat, calls } = setup([result({ session_id: "abc" })], [result()]);
    await chat.send("하나", "/m");
    chat.reset();
    await chat.send("둘", "/m");
    expect(calls[1].options.resume).toBeUndefined();
  });

  it("result를 받으면 SDK가 끝나기를 기다리지 않고 바로 다음 요청을 받는다", async () => {
    const events: ServerMessage[] = [];
    let busyAtDone: boolean | undefined;
    let chat!: ChatSession;
    let closed = false;
    chat = new ChatSession({
      repoRoot: "/repo",
      port: 5174,
      emit: (m) => {
        events.push(m);
        if (m.kind === "chatDone") busyAtDone = chat.busy;
      },
      runQuery: () =>
        (async function* () {
          try {
            yield result() as SDKMessage;
            await new Promise(() => {}); // 실제 SDK처럼 result 뒤에도 프로세스가 바로 끝나지 않는다
          } finally {
            closed = true;
          }
        })(),
    });
    await chat.send("하나", "/m");
    expect(busyAtDone).toBe(false);
    expect(closed).toBe(true);
    expect(events).toEqual([{ kind: "chatDone" }]);
  });

  it("실패한 result는 chatError", async () => {
    const { chat, events } = setup([result({ subtype: "error_max_turns", is_error: true, result: undefined })]);
    await chat.send("x", "/m");
    expect(events).toEqual([{ kind: "chatError", message: "error_max_turns" }]);
  });

  it("is_error인 success는 result 텍스트로 알린다", async () => {
    const { chat, events } = setup([result({ is_error: true, result: "Prompt is too long" })]);
    await chat.send("x", "/m");
    expect(events).toEqual([{ kind: "chatError", message: "Prompt is too long" }]);
  });

  it("인증 오류는 로그인 안내로 바꾼다", async () => {
    const { chat, events } = setup([result({ is_error: true, result: "Invalid API key · Please run /login" })], [new Error("Not logged in")]);
    await chat.send("x", "/m");
    await chat.send("y", "/m");
    const login = "Claude Code 로그인이 필요합니다. 터미널에서 claude를 실행해 로그인하세요.";
    expect(events).toEqual([
      { kind: "chatError", message: login },
      { kind: "chatError", message: login },
    ]);
  });

  it("SDK가 던지면 chatError", async () => {
    const { chat, events } = setup([delta("a"), new Error("spawn ENOENT")]);
    await chat.send("x", "/m");
    expect(events.at(-1)).toEqual({ kind: "chatError", message: "Claude Code 실행 실패: spawn ENOENT" });
    expect(chat.busy).toBe(false);
  });

  it("result 없이 끝나면 끊긴 것으로 본다", async () => {
    const { chat, events } = setup([delta("a")]);
    await chat.send("x", "/m");
    expect(events.at(-1)).toEqual({ kind: "chatError", message: "답변이 중간에 끊겼습니다" });
  });

  it("답변 중에 온 요청은 거절한다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const events: ServerMessage[] = [];
    let count = 0;
    const chat = new ChatSession({
      repoRoot: "/repo",
      port: 5174,
      emit: (m) => events.push(m),
      runQuery: () => {
        count++;
        return (async function* () {
          await gate;
          yield result() as SDKMessage;
        })();
      },
    });
    const first = chat.send("하나", "/m");
    expect(chat.busy).toBe(true);
    await chat.send("둘", "/m");
    expect(count).toBe(1);
    expect(events).toEqual([{ kind: "chatError", message: "이전 답변이 끝난 뒤 다시 보내 주세요" }]);
    release();
    await first;
    expect(events.at(-1)).toEqual({ kind: "chatDone" });
  });

  it("reset으로 중단한 답변은 이후 이벤트를 보내지 않는다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const events: ServerMessage[] = [];
    let signal: AbortSignal | undefined;
    const chat = new ChatSession({
      repoRoot: "/repo",
      port: 5174,
      emit: (m) => events.push(m),
      runQuery: ({ options }) => {
        signal = options.abortController?.signal;
        return (async function* () {
          await gate;
          yield delta("늦은 글자") as SDKMessage;
          throw new Error("aborted");
        })();
      },
    });
    const pending = chat.send("하나", "/m");
    chat.reset();
    expect(signal?.aborted).toBe(true);
    expect(chat.busy).toBe(false);
    release();
    await pending;
    expect(events).toEqual([]);
  });
});
