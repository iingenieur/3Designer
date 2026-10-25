/**
 * 다른 프로젝트의 Claude Code가 띄우는 부품 요청 MCP 서버 진입점.
 * 사용법: <3Designer>/node_modules/.bin/tsx <3Designer>/server/partsMcp.ts --project <요청 프로젝트 루트>
 */
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { PartDesk } from "./parts";
import { createPartsMcpServer } from "./partsMcpServer";

// stdout은 MCP 전송 전용이다. 어떤 로그도 stderr로.
console.log = console.info = console.debug = (...args: unknown[]) => console.error(...args);

const at = process.argv.indexOf("--project");
const project = at >= 0 ? process.argv[at + 1] : undefined;
if (!project) {
  console.error("사용법: partsMcp.ts --project <요청 프로젝트 루트>");
  process.exit(2);
}
const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const desk = new PartDesk({ projectRoot: resolve(project), repoRoot });

process.stdin.on("end", () => process.exit(0));
await createPartsMcpServer(desk).connect(new StdioServerTransport());
console.error(`3Designer 부품 요청 서버 시작 (프로젝트 ${resolve(project)})`);
