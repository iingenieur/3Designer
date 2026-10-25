# 3Designer 부품 요청 (다른 레포 → 3Designer 에이전트)

**Goal:** 다른 프로젝트(첫 사용처: PodNook)의 Claude Code 세션이 "이런 부품이 필요하다"고 요청하면, 3Designer 규칙을 가진 별도 에이전트가 부품을 설계한다. 모르는 점은 요청한 쪽에 질문하고, 답을 받아 이어 가고, 요청한 쪽이 확인(승인)하면 끝난다.

**역할 분리:** 요청 쪽은 *무엇이 필요한지*(용도, 맞물리는 부품, 제약)만 말한다. 설계 판단(치수 변수화, 벽 두께, 공차, 오버행)은 3Designer 에이전트가 이 레포의 `CLAUDE.md`·스키마·스킬로 내린다.

## 구성

- `server/partsMcp.ts`: stdio 진입점. `--project <요청 프로젝트 루트>`(절대 경로) 필수.
- `server/partsMcpServer.ts`: MCP 도구 4개.
- `server/parts.ts`: `PartDesk`. 부품별 상태를 파일로 두고 Agent SDK로 설계 에이전트를 돌린다.
- `server/exportStl.ts`: 모델 → 바이너리 STL.

요청 프로젝트의 `.mcp.json`:

```json
{ "mcpServers": { "3designer-parts": {
  "command": "<3Designer>/node_modules/.bin/tsx",
  "args": ["<3Designer>/server/partsMcp.ts", "--project", "<프로젝트 루트>"] } } }
```

## 도구

| 도구 | 하는 일 | 돌려주는 것 |
|---|---|---|
| `request_part(partId, request, context?)` | 새 부품 설계 시작 | 상태(`needs_input` 또는 `review`) |
| `answer_part(partId, answers?, feedback?)` | 질문에 답하기 / 검토 후 수정 요청 | 같은 형태 |
| `approve_part(partId)` | 검토 끝, 확정 | `approved` |
| `get_part(partId?)` | 상태 조회. 생략하면 목록 | |

`request_part`, `answer_part`는 설계 에이전트의 한 차례 작업이 끝날 때까지 기다린다(수 분). MCP 도구 호출은 기본적으로 시간 제한이 없다.

## 상태

```
request_part → needs_input ⇄ answer_part(answers)
             → review      → answer_part(feedback) → review …
                           → approve_part → approved
             (실패하면 failed: 같은 partId로 answer_part를 보내 다시 시도할 수 있다)
```

- `needs_input`: `questions[]` = `{ id, ask, why, default?, blocking, needsHuman }`. `needsHuman`은 요청 쪽 에이전트가 추측하지 말고 사용자에게 물어야 하는 질문이다.
- `review`: 모델이 검증을 통과했고 STL이 나왔다. `measurements`, `warnings`, `decisions[]`(근거 `request|project|answer|assumption`), `message`.
- 질문 왕복이 3회를 넘으면 에이전트에게 더 묻지 말고 가정을 적은 채 진행하도록 지시한다.

## 파일 (요청 프로젝트 안)

```
<프로젝트>/cad/parts/<partId>/
  state.json        상태, 세션 id, 질문, 결과 요약
  thread.jsonl      요청·질문·답변·피드백 전체 (시간순)
  <partId>.3d.json  모델 (3Designer 뷰어로 열 수 있다)
  <partId>.stl      review 때마다 다시 내보낸다
  decisions.md      확정 치수와 근거
```

## 설계 에이전트 실행

- `cwd`: 3Designer 루트, `settingSources: ["project"]` → 이 레포 `CLAUDE.md`와 스킬.
- 도구: 내장 `Read`/`Grep`/`Glob` + `mcp__3designer__*`. `additionalDirectories: [프로젝트 루트]`. 쓰기는 MCP 도구로 지정된 모델 파일에만.
- **묻기 전에 찾는다**: 요청 프로젝트 문서·코드를 먼저 읽고, 찾지 못한 것만 질문한다.
- `outputFormat: json_schema`로 매 차례 `{ status, message, questions, decisions }`를 받는다.
- 세션: `state.json`의 `sessionId`로 `resume`. MCP 서버를 다시 띄워도 이어 간다.
- 서버 검증: `ready`라고 답하면 모델을 `validatePart`로 검증한다. 실패하면 오류를 넣어 최대 2번 다시 시킨다. 통과하면 STL을 내보내고 `review`.
- 한 partId에는 한 번에 하나의 실행만.
