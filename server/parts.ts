import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { query, type Options, type SDKMessage } from "@anthropic-ai/claude-agent-sdk";

export type RunQuery = (args: { prompt: string; options: Options }) => AsyncIterable<SDKMessage>;
import { validatePart, type Measurements } from "./validate";
import { exportStl } from "./exportStl";
import { writeFileAtomic } from "./atomicWrite";
import { errorMessage } from "../src/kernel/errors";

export type PartStatus = "designing" | "needs_input" | "review" | "approved" | "failed";

/** 질문 왕복이 이 횟수에 이르면 더 묻지 말고 가정으로 진행하게 한다 */
export const MAX_ROUNDS = 3;
/** ready라고 했는데 검증에 실패하면 오류를 넣어 다시 시키는 횟수 */
const MAX_FIXES = 2;

export const PART_ID = /^[a-z0-9][a-z0-9-]*$/;

const QuestionSchema = z.object({
  id: z.string().describe("짧은 영문 id. 예: q1"),
  ask: z.string().describe("질문 한 문장"),
  why: z.string().describe("이 답이 설계의 무엇을 정하는지"),
  default: z.string().optional().describe("답이 없을 때 쓸 값. 있으면 요청 쪽이 '기본값으로'라고만 답할 수 있다"),
  blocking: z.boolean().describe("답 없이는 설계를 진행할 수 없으면 true"),
  needsHuman: z.boolean().describe("요청 쪽 에이전트가 문서로 알 수 없고 사용자 판단이 필요하면 true"),
});
const DecisionSchema = z.object({
  item: z.string().describe("정한 것. 예: 리프트 높이"),
  value: z.string().describe("값. 예: 8mm (변수 liftH)"),
  basis: z.enum(["request", "project", "answer", "assumption"]).describe("근거: 요청문 / 프로젝트 문서·코드 / 질문 답변 / 가정"),
  note: z.string().optional().describe("근거 위치(파일 경로)나 가정의 이유"),
});
/** 설계 에이전트가 매 차례 끝에 돌려주는 구조화 출력 */
const TurnSchema = z.object({
  status: z.enum(["needs_input", "ready"]).describe("질문이 있으면 needs_input, 모델을 다 썼으면 ready"),
  message: z.string().describe("요청 쪽에 전하는 요약 (한국어 몇 문장)"),
  questions: z.array(QuestionSchema).describe("needs_input일 때 질문들. ready면 빈 배열"),
  decisions: z.array(DecisionSchema).describe("지금까지 정한 치수와 근거 전체"),
});
type Turn = z.infer<typeof TurnSchema>;
/** CLI의 --json-schema 검사기는 zod가 붙이는 draft 2020-12 $schema 키를 모른다 */
const { $schema: _, ...TURN_JSON_SCHEMA } = z.toJSONSchema(TurnSchema);
export type PartQuestion = z.infer<typeof QuestionSchema>;
export type PartDecision = z.infer<typeof DecisionSchema>;

export interface PartState {
  partId: string;
  status: PartStatus;
  request: string;
  context: string[];
  sessionId?: string;
  /** needs_input으로 돌려준 횟수 */
  rounds: number;
  message: string;
  questions: PartQuestion[];
  decisions: PartDecision[];
  model: string;
  stl: string | null;
  measurements: Measurements | null;
  warnings: string[];
  error?: string;
  updatedAt: string;
}

const SYSTEM_APPEND = `
너는 3Designer의 부품 설계 에이전트다. 다른 프로젝트의 에이전트가 필요한 부품을 요청한다. 너는 설계를 맡고, 요청 쪽은 용도와 제약을 안다.
- 묻기 전에 찾는다. 요청 프로젝트의 문서·코드(Read/Grep/Glob)를 먼저 읽고, 거기서 알 수 없는 것만 질문한다.
- 설계를 좌우하는 값(맞물리는 부품 치수, 하중, 동작 범위)을 모르면 추측하지 말고 needs_input으로 질문한다. 사소한 값은 가정하고 decisions에 basis "assumption"으로 적는다.
- 질문에는 가능하면 default를 붙인다. 재료·외관·예산처럼 사람이 정할 것은 needsHuman: true.
- 모델은 지정된 모델 파일에만 3designer MCP 도구로 쓴다(새 파일은 write_model). 다른 파일은 쓰지 않는다.
- 치수는 parameters 변수로 둔다. 이 레포 CLAUDE.md의 3D 프린팅 규칙(바닥 Z=0, 벽 1.2mm 이상, 볼트 구멍 여유, 오버행)을 따른다.
- ready는 모델을 쓰고 도구 응답의 ok가 true일 때만 답한다. message에는 크기(mm)와 주의할 점을 적는다.
- decisions에는 지금까지 정한 주요 치수 전체를 근거와 함께 적는다.`;

function now(): string {
  return new Date().toISOString();
}

/**
 * 다른 프로젝트가 요청한 부품을 설계한다. 부품마다 `<프로젝트>/cad/parts/<partId>/`에 상태·대화·모델·STL을 두고,
 * 한 차례(요청, 답변, 피드백)마다 Agent SDK로 3Designer 에이전트를 돌린다. 세션은 state.json의 sessionId로 이어 간다.
 */
export class PartDesk {
  private readonly busy = new Set<string>();
  private readonly projectRoot: string;
  private readonly repoRoot: string;
  private readonly runQuery: RunQuery;

  constructor(opts: { projectRoot: string; repoRoot: string; runQuery?: RunQuery }) {
    this.projectRoot = opts.projectRoot;
    this.repoRoot = opts.repoRoot;
    this.runQuery = opts.runQuery ?? query;
  }

  private dir(partId: string): string {
    if (!PART_ID.test(partId)) throw new Error(`partId는 소문자·숫자·하이픈만 씁니다: ${partId}`);
    return join(this.projectRoot, "cad", "parts", partId);
  }

  private save(state: PartState): PartState {
    state.updatedAt = now();
    writeFileAtomic(join(this.dir(state.partId), "state.json"), JSON.stringify(state, null, 2) + "\n");
    return state;
  }

  private log(partId: string, entry: Record<string, unknown>): void {
    appendFileSync(join(this.dir(partId), "thread.jsonl"), JSON.stringify({ at: now(), ...entry }) + "\n");
  }

  get(partId: string): PartState {
    const file = join(this.dir(partId), "state.json");
    if (!existsSync(file)) throw new Error(`요청한 적 없는 부품입니다: ${partId}`);
    return JSON.parse(readFileSync(file, "utf8")) as PartState;
  }

  list(): Pick<PartState, "partId" | "status" | "updatedAt">[] {
    const root = join(this.projectRoot, "cad", "parts");
    if (!existsSync(root)) return [];
    return readdirSync(root)
      .filter((name) => PART_ID.test(name) && existsSync(join(root, name, "state.json")))
      .map((name) => {
        const { partId, status, updatedAt } = this.get(name);
        return { partId, status, updatedAt };
      });
  }

  async request(partId: string, request: string, context: string[] = [], signal?: AbortSignal): Promise<PartState> {
    const dir = this.dir(partId);
    if (existsSync(join(dir, "state.json"))) throw new Error(`이미 있는 부품입니다: ${partId}. answer_part로 이어 가세요.`);
    mkdirSync(dir, { recursive: true });
    const state = this.save({
      partId,
      status: "designing",
      request,
      context,
      rounds: 0,
      message: "",
      questions: [],
      decisions: [],
      model: join(dir, `${partId}.3d.json`),
      stl: null,
      measurements: null,
      warnings: [],
      updatedAt: now(),
    });
    this.log(partId, { from: "requester", kind: "request", request, context });
    const header = [
      `[부품 요청] ${partId}`,
      `요청 프로젝트(읽기 전용): ${this.projectRoot}`,
      `모델 파일(여기에만 쓴다): ${state.model}`,
    ];
    if (context.length) header.push(`먼저 볼 파일: ${context.join(", ")}`);
    const prompt = [...header, "", request].join("\n");
    return this.turn(state, prompt, signal);
  }

  /** 질문에 답하거나(answers), 검토 뒤 수정을 요청하거나(feedback), 실패한 부품을 다시 시도한다. */
  async answer(
    partId: string,
    input: { answers?: Record<string, string>; feedback?: string },
    signal?: AbortSignal,
  ): Promise<PartState> {
    const state = this.get(partId);
    if (state.status === "approved") throw new Error(`이미 승인된 부품입니다: ${partId}`);
    const answers = Object.entries(input.answers ?? {});
    if (answers.length === 0 && !input.feedback) throw new Error("answers나 feedback 중 하나는 있어야 합니다.");
    this.log(partId, { from: "requester", kind: "answer", answers: input.answers, feedback: input.feedback });
    const lines: string[] = [];
    if (answers.length) {
      lines.push("[답변]");
      for (const [id, a] of answers) {
        const q = state.questions.find((x) => x.id === id);
        lines.push(`- ${id}${q ? ` (${q.ask})` : ""}: ${a}`);
      }
    }
    if (input.feedback) lines.push("[검토 의견]", input.feedback);
    if (state.status === "failed" && state.error) lines.push("", `(직전 실패: ${state.error})`);
    if (state.rounds >= MAX_ROUNDS) {
      lines.push("", "질문 왕복이 한도에 이르렀다. 더 묻지 말고 남은 것은 가정해 decisions에 적은 뒤 ready로 마무리하라.");
    }
    return this.turn(state, lines.join("\n"), signal);
  }

  approve(partId: string): PartState {
    const state = this.get(partId);
    if (state.status !== "review") throw new Error(`검토 중인 부품만 승인할 수 있습니다 (지금: ${state.status})`);
    if (this.busy.has(partId)) throw new Error(`설계 중입니다: ${partId}`);
    this.log(partId, { from: "requester", kind: "approve" });
    state.status = "approved";
    return this.save(state);
  }

  /** 에이전트를 한 차례 돌리고 결과(질문 / 검증된 모델)를 상태로 남긴다. */
  private async turn(state: PartState, prompt: string, signal?: AbortSignal): Promise<PartState> {
    const { partId } = state;
    if (this.busy.has(partId)) throw new Error(`설계 중입니다: ${partId}. 끝난 뒤 다시 보내 주세요.`);
    this.busy.add(partId);
    state.status = "designing";
    state.error = undefined;
    this.save(state);
    try {
      for (let fix = 0; ; fix++) {
        const turn = await this.runAgent(state, prompt, signal);
        state.message = turn.message;
        state.decisions = turn.decisions;
        this.log(partId, { from: "designer", kind: turn.status, message: turn.message, questions: turn.questions });
        if (turn.status === "needs_input" && turn.questions.length > 0) {
          state.status = "needs_input";
          state.questions = turn.questions;
          state.rounds++;
          return this.save(state);
        }
        const problem = await this.check(state);
        if (!problem) {
          state.status = "review";
          state.questions = [];
          this.writeDecisions(state);
          return this.save(state);
        }
        this.log(partId, { from: "system", kind: "check", problem });
        if (fix >= MAX_FIXES) throw new Error(`모델 검증 실패: ${problem}`);
        prompt = `[서버 검증 실패] ${problem}\n모델 파일(${state.model})을 고친 뒤 다시 답하라.`;
      }
    } catch (e) {
      state.status = "failed";
      state.error = errorMessage(e);
      this.log(partId, { from: "system", kind: "failed", error: state.error });
      return this.save(state);
    } finally {
      this.busy.delete(partId);
    }
  }

  /** 모델을 검증하고 STL을 내보낸다. 문제가 있으면 설명을 돌려준다. */
  private async check(state: PartState): Promise<string | null> {
    if (!existsSync(state.model)) return `모델 파일이 없습니다: ${state.model}`;
    const text = readFileSync(state.model, "utf8");
    const result = await validatePart(text);
    state.measurements = result.measurements;
    state.warnings = result.warnings;
    if (!result.ok) return JSON.stringify({ schema: result.schema, features: result.features, warnings: result.warnings });
    const stl = state.model.replace(/\.3d\.json$/, ".stl");
    await exportStl(text, stl);
    state.stl = stl;
    return null;
  }

  private writeDecisions(state: PartState): void {
    const basis = { request: "요청", project: "프로젝트", answer: "답변", assumption: "**가정**" } as const;
    const lines = [
      `# ${state.partId}`,
      "",
      state.message,
      "",
      "| 항목 | 값 | 근거 | 비고 |",
      "|---|---|---|---|",
      ...state.decisions.map((d) => `| ${d.item} | ${d.value} | ${basis[d.basis]} | ${d.note ?? ""} |`),
      "",
    ];
    if (state.measurements) lines.push(`크기: ${state.measurements.size.join(" × ")} mm, 부피 ${state.measurements.volume} mm³`, "");
    writeFileAtomic(join(this.dir(state.partId), "decisions.md"), lines.join("\n"));
  }

  private async runAgent(state: PartState, prompt: string, signal?: AbortSignal): Promise<Turn> {
    const abort = new AbortController();
    const onAbort = () => abort.abort();
    signal?.addEventListener("abort", onAbort);
    const env: Record<string, string | undefined> = { ...process.env };
    delete env.CLAUDECODE; // 요청 쪽 Claude Code 안에서 떠도 중첩 실행으로 오인되지 않게
    const options: Options = {
      cwd: this.repoRoot,
      additionalDirectories: [this.projectRoot],
      env,
      tools: ["Read", "Grep", "Glob"],
      mcpServers: { "3designer": { type: "stdio", command: "node", args: ["--import", "tsx", "server/mcp.ts"] } },
      strictMcpConfig: true,
      allowedTools: ["Read", "Grep", "Glob", "mcp__3designer__*"],
      permissionMode: "dontAsk",
      settingSources: ["project"],
      systemPrompt: { type: "preset", preset: "claude_code", append: SYSTEM_APPEND },
      outputFormat: { type: "json_schema", schema: TURN_JSON_SCHEMA },
      abortController: abort,
      resume: state.sessionId,
    };
    try {
      for await (const m of this.runQuery({ prompt, options })) {
        if (m.type !== "result") continue;
        state.sessionId = m.session_id;
        this.save(state);
        if (m.subtype !== "success") throw new Error(`설계 에이전트 실패: ${m.subtype}`);
        if (m.is_error) throw new Error(`설계 에이전트 실패: ${m.result}`);
        const parsed = TurnSchema.safeParse(m.structured_output);
        if (!parsed.success) throw new Error(`설계 에이전트 응답 형식 오류: ${parsed.error.message}`);
        // result 뒤에도 SDK 프로세스는 한동안 살아 있다. 기다리지 않고 빠져나가 정리(return)한다.
        return parsed.data;
      }
      throw new Error("설계 에이전트가 결과 없이 끝났습니다");
    } finally {
      signal?.removeEventListener("abort", onAbort);
    }
  }
}
