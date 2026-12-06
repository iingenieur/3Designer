import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Options, SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { PartDesk, MAX_ROUNDS } from "./parts";
import { createPartsMcpServer } from "./partsMcpServer";
import type { RunQuery } from "./parts";

const BOX_LID = fileURLToPath(new URL("../examples/box-lid/box-lid.3d.json", import.meta.url));

type Step = (args: { prompt: string; options: Options }) => unknown;
const result = (structured_output: unknown, extra: Record<string, unknown> = {}) => ({
  type: "result",
  subtype: "success",
  is_error: false,
  result: "",
  session_id: "s1",
  structured_output,
  ...extra,
});
const ask = (questions: unknown[] = [{ id: "q1", ask: "리프트 높이?", why: "캠 편심", default: "8mm", blocking: true, needsHuman: false }]) =>
  result({ status: "needs_input", message: "질문이 있습니다", questions, decisions: [] });
const ready = { status: "ready", message: "60×40×5mm 뚜껑", questions: [], decisions: [{ item: "폭", value: "60mm", basis: "request" }] };

let project: string;
let calls: { prompt: string; options: Options }[];

/** 차례마다 step 하나를 실행해(파일 쓰기 등 에이전트 흉내) 그 반환 메시지를 흘리는 가짜 SDK */
function desk(...steps: Step[]) {
  calls = [];
  const runQuery: RunQuery = (args) => {
    calls.push(args);
    const step = steps[calls.length - 1];
    return (async function* () {
      yield { type: "system", subtype: "init" } as unknown as SDKMessage;
      if (step) yield step(args) as SDKMessage;
    })();
  };
  return new PartDesk({ projectRoot: project, repoRoot: "/repo", runQuery });
}
const dir = (id: string) => join(project, "cad", "parts", id);
const modelOf = (id: string) => join(dir(id), `${id}.3d.json`);
/** 에이전트가 모델을 쓰고 ready로 답하는 차례 */
const writeAndReady: Step = () => {
  copyFileSync(BOX_LID, modelOf("lid"));
  return result(ready);
};

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "3designer-parts-"));
});
afterEach(() => {
  rmSync(project, { recursive: true, force: true });
});

describe("PartDesk", () => {
  it("요청 → 질문 → 답변 → 검토 → 승인, 파일이 남는다", async () => {
    const d = desk(() => ask(), writeAndReady);
    const first = await d.request("lid", "60×40 상자 뚜껑", ["/p/README.md"]);
    expect(first.status).toBe("needs_input");
    expect(first.questions[0].id).toBe("q1");
    expect(calls[0].prompt).toContain("[부품 요청] lid");
    expect(calls[0].prompt).toContain(modelOf("lid"));
    expect(calls[0].prompt).toContain("/p/README.md");
    expect(calls[0].options.additionalDirectories).toEqual([project]);
    expect(calls[0].options.cwd).toBe("/repo");
    expect(calls[0].options.resume).toBeUndefined();

    const second = await d.answer("lid", { answers: { q1: "8mm" } });
    expect(calls[1].options.resume).toBe("s1");
    expect(calls[1].prompt).toContain("q1 (리프트 높이?): 8mm");
    expect(second.status).toBe("review");
    expect(second.measurements?.size).toEqual([60, 40, 5]);
    expect(second.stl && readFileSync(second.stl).length).toBeGreaterThan(84);
    expect(readFileSync(join(dir("lid"), "decisions.md"), "utf8")).toContain("| 폭 | 60mm | 요청 |");

    expect(d.approve("lid").status).toBe("approved");
    const thread = readFileSync(join(dir("lid"), "thread.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l).kind);
    expect(thread).toEqual(["request", "needs_input", "answer", "ready", "approve"]);
    expect(d.list()).toEqual([{ partId: "lid", status: "approved", updatedAt: expect.any(String) }]);
  });

  it("ready인데 모델이 없으면 오류를 넣어 다시 시키고, 고치면 검토로 간다", async () => {
    const d = desk(() => result(ready), writeAndReady);
    const state = await d.request("lid", "뚜껑");
    expect(calls[1].prompt).toContain("[서버 검증 실패] 모델 파일이 없습니다");
    expect(state.status).toBe("review");
  });

  it("검증 실패가 계속되면 failed, 같은 partId로 다시 시도할 수 있다", async () => {
    const broken: Step = () => {
      writeFileSync(modelOf("lid"), JSON.stringify({ version: 1, units: "mm", parameters: {}, features: [{ id: "a", type: "box", size: ["nope", 1, 1] }] }));
      return result(ready);
    };
    const d = desk(broken, broken, broken, writeAndReady);
    const failed = await d.request("lid", "뚜껑");
    expect(failed.status).toBe("failed");
    expect(failed.error).toContain("모델 검증 실패");
    const retried = await d.answer("lid", { feedback: "다시" });
    expect(calls[3].prompt).toContain("(직전 실패: 모델 검증 실패");
    expect(retried.status).toBe("review");
  });

  it("에이전트 오류·형식 오류는 failed", async () => {
    const d = desk(() => ({ ...result(null), subtype: "error_max_turns" }));
    expect((await d.request("a", "x")).error).toContain("error_max_turns");
    const d2 = desk(() => result({ status: "ready" }));
    expect((await d2.request("b", "x")).error).toContain("응답 형식 오류");
  });

  it("질문 왕복이 한도에 이르면 가정으로 마무리하라고 지시한다", async () => {
    const d = desk(...Array.from({ length: MAX_ROUNDS + 1 }, () => () => ask()));
    await d.request("lid", "뚜껑");
    for (let i = 1; i < MAX_ROUNDS; i++) await d.answer("lid", { answers: { q1: "기본값" } });
    expect(calls.at(-1)?.prompt).not.toContain("한도");
    await d.answer("lid", { answers: { q1: "기본값" } });
    expect(calls.at(-1)?.prompt).toContain("한도");
  });

  it("잘못된 사용은 거부한다", async () => {
    const d = desk(() => ask());
    await expect(d.request("Bad_Id", "x")).rejects.toThrow("partId");
    await d.request("lid", "x");
    await expect(d.request("lid", "x")).rejects.toThrow("이미 있는 부품");
    await expect(d.answer("lid", {})).rejects.toThrow("answers나 feedback");
    expect(() => d.approve("lid")).toThrow("검토 중인 부품만");
    expect(() => d.get("nope")).toThrow("요청한 적 없는");
  });

  it("같은 부품을 동시에 돌리지 않는다", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    calls = [];
    const runQuery: RunQuery = (args) => {
      calls.push(args);
      return (async function* () {
        await gate;
        yield ask() as unknown as SDKMessage;
      })();
    };
    const d = new PartDesk({ projectRoot: project, repoRoot: "/repo", runQuery });
    const first = d.request("lid", "x");
    await new Promise((r) => setTimeout(r, 0));
    expect(d.get("lid").status).toBe("designing");
    await expect(d.answer("lid", { feedback: "y" })).rejects.toThrow("설계 중");
    release();
    expect((await first).status).toBe("needs_input");
  });
});

describe("부품 요청 MCP 서버", () => {
  it("도구 4개, 상태에서 내부 값을 숨긴다", async () => {
    const server = createPartsMcpServer(desk(() => ask()));
    const [a, b] = InMemoryTransport.createLinkedPair();
    await server.connect(a);
    const client = new Client({ name: "test", version: "0" });
    await client.connect(b);
    expect((await client.listTools()).tools.map((t) => t.name).sort()).toEqual(["answer_part", "approve_part", "get_part", "request_part"]);
    expect(client.getInstructions()).toContain("needs_input");

    const res = await client.callTool({ name: "request_part", arguments: { partId: "lid", request: "뚜껑" } });
    const body = JSON.parse((res.content as { text: string }[])[0].text);
    expect(body.status).toBe("needs_input");
    expect(body.sessionId).toBeUndefined();

    const bad = await client.callTool({ name: "approve_part", arguments: { partId: "lid" } });
    expect(bad.isError).toBe(true);
    expect(existsSync(join(dir("lid"), "state.json"))).toBe(true);
    await client.close();
  });
});
