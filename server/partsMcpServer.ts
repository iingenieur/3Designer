import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { PART_ID, type PartDesk, type PartState } from "./parts";
import { errorMessage } from "../src/kernel/errors";

const INSTRUCTIONS = `3Designer에 3D 프린팅 부품 설계를 맡긴다. 설계는 3Designer 에이전트가 하고, 이쪽은 용도·제약을 알려 주고 질문에 답한다.
1. request_part로 요청한다. 맞물리는 부품, 치수 제약, 볼트 규격, 동작 범위를 아는 만큼 적고 참고할 파일 경로를 context에 넣는다. 수 분 걸린다.
2. status가 needs_input이면 questions에 답한다. 이 프로젝트 문서·코드로 답할 수 있으면 직접 답하고, needsHuman이거나 확실하지 않으면 사용자에게 물어본다. 추측으로 답하지 않는다. default를 받아들이려면 그 값을 그대로 답한다. answer_part의 answers는 {질문 id: 답}.
3. status가 review면 measurements·decisions·warnings를 사용자에게 보여 주고 맞물림·크기를 확인한다. basis가 assumption인 결정은 특히 짚는다. 고칠 점은 answer_part의 feedback으로, 괜찮으면 approve_part.
4. failed면 error를 보고 answer_part(feedback)로 다시 시도하거나 사용자에게 알린다.
파일은 cad/parts/<partId>/ 아래 (state.json, thread.jsonl, 모델 .3d.json, .stl, decisions.md).`;

const partIdArg = z.string().regex(PART_ID).describe("부품 id. 소문자·숫자·하이픈. 예: lift-cam");

/** 요청 쪽에 보여 줄 필드만. sessionId 같은 내부 값은 뺀다. */
function view(s: PartState) {
  const { sessionId: _s, request: _r, context: _c, ...rest } = s;
  return rest;
}

function text(value: unknown): CallToolResult {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 1) }] };
}

async function run(fn: () => Promise<unknown> | unknown): Promise<CallToolResult> {
  try {
    return text(await fn());
  } catch (e) {
    return { ...text({ message: errorMessage(e) }), isError: true };
  }
}

/** 다른 프로젝트의 Claude Code가 3Designer에 부품을 요청하는 MCP 서버 */
export function createPartsMcpServer(desk: PartDesk): McpServer {
  const server = new McpServer({ name: "3designer-parts", version: "0.1.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "request_part",
    {
      description:
        "새 부품 설계를 3Designer 에이전트에 맡기고 첫 차례가 끝날 때까지 기다린다(수 분). " +
        "결과 status: needs_input(questions에 답하기) / review(검토) / failed.",
      inputSchema: {
        partId: partIdArg,
        request: z.string().describe("필요한 부품 설명: 용도, 맞물리는 부품, 치수 제약, 볼트 규격, 하중·동작 범위"),
        context: z.array(z.string()).optional().describe("설계자가 먼저 읽을 이 프로젝트의 파일 경로(절대 경로 권장)"),
      },
    },
    ({ partId, request, context }, extra) =>
      run(async () => view(await desk.request(partId, request, context, extra.signal))),
  );

  server.registerTool(
    "answer_part",
    {
      description:
        "질문에 답하거나(answers), 검토 뒤 수정을 요청하거나(feedback), 실패한 부품을 다시 시도한다. 다음 차례가 끝날 때까지 기다린다.",
      inputSchema: {
        partId: partIdArg,
        answers: z.record(z.string(), z.string()).optional().describe('{질문 id: 답}. 예: {"q1": "8mm"}'),
        feedback: z.string().optional().describe("검토 의견이나 추가 지시"),
      },
    },
    ({ partId, answers, feedback }, extra) =>
      run(async () => view(await desk.answer(partId, { answers, feedback }, extra.signal))),
  );

  server.registerTool(
    "approve_part",
    {
      description: "검토(review)가 끝난 부품을 확정한다. 사용자가 확인한 뒤에만 부른다.",
      inputSchema: { partId: partIdArg },
    },
    ({ partId }) => run(() => view(desk.approve(partId))),
  );

  server.registerTool(
    "get_part",
    {
      description: "부품 상태를 본다. partId를 생략하면 이 프로젝트의 부품 목록.",
      inputSchema: { partId: partIdArg.optional() },
      annotations: { readOnlyHint: true },
    },
    ({ partId }) => run(() => (partId ? view(desk.get(partId)) : desk.list())),
  );

  return server;
}
