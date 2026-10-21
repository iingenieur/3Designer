# 3Designer 쇼케이스 뷰어 설계·구현 계획

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** "다이소헌터 3D" 촬영에서 볼거리를 늘린다. 하위 폴더까지 보이는 파일 탐색기, 변경 이력과 되돌리기, 이전 버전과의 비교, 회전 보기, 시점 프리셋, 변경 강조 연출, 프린트 적층 미리보기.

**Architecture:** 서버는 모델 루트(`npm start`에 준 폴더) 아래 `*.3d.json`을 재귀로 찾아 상대 경로 목록을 보내고, 모델 파일이 바뀔 때마다 버전을 `<루트>/.3designer/history/`에 JSONL로 남긴다. 뷰어는 왼쪽 열 위쪽에 [파일 | 이력] 탭 섹션을 두고(아래는 채팅), 3D 뷰 하단에 떠 있는 쇼케이스 툴바를 둔다. 비교는 이력의 한 버전을 뷰어 커널로 따로 평가해 반투명 고스트로 겹친다. 회전·시점·적층·강조는 모두 뷰어 안의 표시 효과이고 모델 파일을 바꾸지 않는다.

**Tech Stack:** 기존 스택만 (three 클리핑 평면, drei OrbitControls `autoRotate`, `@react-three/fiber` `useFrame`). 새 의존성 없음.

이전 계획: `docs/plans/2026-10-18-3designer-web-chat.md`.

---

## 화면

```
┌ 3Designer ─ 부피·크기 ─────────────────────── [🎬 촬영 모드] [STL] ┐
│ ┌ [📁 파일 | 🕘 이력]  ▾ ┐ ┌──────────── 3D 뷰 ────────────┐ ┌ 트리 ┐ │
│ │ ▾ 📁 ark               │ │                                │ │      │ │
│ │     ark-body  .3d.json │ │   (비교 중이면 이전 버전 고스트)  │ │      │ │
│ │   phone-stand .3d.json │ │                                │ │      │ │
│ ├ 채팅 ──────────────────┤ │                                │ │      │ │
│ │ …                      │ │ [⟳ 회전][정면 위 옆 아이소][⇆ 비교][▶ 적층 ━━●━] │ │
│ └────────────────────────┘ └────────────────────────────────┘ └──────┘ │
```

- 위쪽 섹션은 접을 수 있다(헤더의 ▾). 펼쳤을 때 높이는 왼쪽 열의 최대 40%, 넘치면 스크롤. 촬영 모드에서도 보인다(파츠를 넘겨 가며 보여주는 장면에 쓰기 위해).
- 헤더의 모델 드롭다운은 없앤다(탐색기가 대신한다).
- 쇼케이스 툴바는 촬영 모드에서도 보인다.

## 설계 결정

### 1. 파일 탐색기

- 서버 `listModels(root)`가 하위 폴더까지 찾는다: 최대 깊이 3, `.`으로 시작하는 폴더와 `node_modules`는 건너뜀. 결과는 `/` 구분 상대 경로 정렬 목록 (`ark/ark-body.3d.json`, `phone-stand.3d.json`).
- `resolveModel(root, rel)`: 목록에 있는 상대 경로만 받는다. `..`·절대 경로·백슬래시는 목록에 없으므로 자연히 거부. 결과 절대 경로가 루트 밖이면 null (이중 안전장치).
- `files` 메시지 모양은 그대로(`dir`, `files`)이고 `files`가 상대 경로가 된다. `open`의 `file`도 상대 경로.
- 폴더 감시는 `depth: 3`으로 넓힌다.
- 뷰어 `FileExplorer`: 상대 경로 목록을 트리로 만든다(순수 함수 `buildTree`, 폴더 먼저·이름순). 폴더는 접고 펼친다(현재 파일의 상위 폴더는 자동 펼침). 파일은 `이름` + 회색 `.3d.json`. 현재 파일은 굵게·배경 강조. 현재 파일 판정은 `filePath`가 `dir + "/" + rel`과 같은지.

### 2. 변경 이력

- 저장: `<루트>/.3designer/history/<상대경로>.jsonl` (예: `.3designer/history/ark/ark-body.3d.json.jsonl`). 한 줄 = `{ id, time, label, source, text }`. `.gitignore`에 `.3designer/` 추가.
  - `id`: 파일 안에서 1부터 증가하는 번호. `time`: ISO 문자열.
  - `source`: `"open"`(처음 연 상태) / `"chat"` / `"ui"` / `"external"` / `"restore"`.
  - `label`: chat이면 그 채팅 입력(60자 자름), ui면 "직접 수정", external이면 "외부 수정", restore면 "#3으로 되돌림", open이면 "처음 상태".
- 기록 시점: 파일을 열 때 마지막 기록과 내용이 다르면 `open` 버전. 디스크 변경 감지 때(채팅·외부 수정), UI 저장이 실제로 썼을 때. 직전 버전과 텍스트가 같으면 기록하지 않는다. 파일당 최대 200개(넘으면 오래된 것부터 버리고 파일을 다시 쓴다).
- 채팅 출처 판정: 변경이 감지될 때 `ChatSession`이 답변 중이면 `source: "chat"`, label은 그 요청 텍스트. 아니면 external.
- 서버 모듈 `server/history.ts` `HistoryStore`(루트를 받음): `list(rel)`(텍스트 없이 메타만, 최신순), `get(rel, id)`, `record(rel, text, source, label)`. 저장 실패는 로그만 남기고 편집을 막지 않는다.
- 프로토콜:
  - 서버 → `{ kind: "history"; file: string; entries: { id; time; label; source }[] }` — 연결 직후, 파일 전환, 기록마다.
  - 클라 → `{ kind: "historyGet"; id }` → 서버 → `{ kind: "historyVersion"; id; text }` (비교용).
  - 클라 → `{ kind: "historyRestore"; id }` → 서버가 그 텍스트를 모델 파일에 쓰고(`source: "restore"`로 기록) 모두에게 `file`을 보낸다. 대상은 항상 현재 감시 파일.
- 뷰어 `HistoryPanel`: 최신순 목록(시각 `HH:mm`, label, 출처 아이콘 💬/✋/↺/📄). 항목마다 [비교] [되돌리기]. 되돌리기는 확인 없이 바로 실행(되돌린 것도 이력에 남아 다시 되돌릴 수 있으므로).

### 3. 이전 버전 비교

- 스토어 `compare: { id: number; mesh: MeshData | null } | null`. [⇆ 비교] 버튼은 "현재 바로 이전 버전"(이력 두 번째 항목)과 비교를 켜고 끈다. 이력 패널의 [비교]는 그 버전으로 켠다.
- 켜면 `historyGet` → 받은 텍스트를 파싱·해석해 **별도 평가**(`kernel.evaluate`, 메인 `evaluationSeq`와 무관한 비교 전용 seq)로 메시를 만든다. 스키마 오류면 비교 실패 메시지.
- 표시: 현재 모델은 그대로, 이전 버전은 주황 반투명(`opacity 0.35`, `depthWrite false`) + 주황 엣지. 툴바에 "#3 (14:02) 과 비교 중" 표시.
- 파일을 바꾸면(다른 파츠 열기) 비교를 끈다.

### 4. 회전 보기

- [⟳ 회전] 토글 → OrbitControls `autoRotate`(`autoRotateSpeed 2`, 약 30초에 한 바퀴). 사용자가 드래그해도 계속 돈다. 상태는 스토어 `turntable`.

### 5. 시점 프리셋

- [정면][위][옆][아이소]: 모델 bounds 중심을 바라보고, bounds 대각선 길이에 맞춘 거리로 카메라가 0.6초 동안 부드럽게 이동(`useFrame`에서 위치·타깃 보간, ease-out).
- 방향 (Z-up): 정면 `(0,-1,0)`, 위 `(0,-0.001,1)`, 옆 `(1,0,0)`, 아이소 `(1,-1,0.8)`. 거리 = `대각선 / (2·tan(fov/2)) · 1.3`.
- 계산은 순수 함수 `presetCamera(bounds, view, fov)` → `{ position, target }`.
- 다른 파일을 열면 자동으로 아이소 프리셋으로 맞춘다(파츠마다 크기가 달라서).

### 6. 변경 강조 연출

- 같은 파일에서 메시가 바뀌면(파일 전환·최초 로드 제외) 0.8초 동안 emissive를 노랑(`#ffcc33`)에서 0으로 줄인다. 스토어 `meshRevision`(같은 파일에서 바뀔 때만 증가)을 Model이 보고 시작 시각을 기록.

### 7. 프린트 적층 미리보기

- [▶ 적층] → 바닥(Z=minZ)부터 꼭대기까지 클리핑 높이를 5초 동안 올린다. 재생 중 버튼은 [■]. 옆 슬라이더(0~100%)로 직접 조절도 가능. 100%가 되거나 [■]이면 클리핑 해제.
- 구현: `THREE.Plane(new Vector3(0,0,-1), h)`를 모델 재질의 `clippingPlanes`에, `gl.localClippingEnabled = true`. 잘린 단면이 비어 보이지 않게 뒷면을 주황(`side: BackSide`, `#ff9d4d`) 메시로 한 번 더 그린다(뒷면이 단면처럼 보이는 표준 기법). 엣지 선도 같은 평면으로 자른다.
- 현재 높이를 툴바에 `12.4 / 25.0 mm`로 표시.
- 실제 슬라이서 레이어(G-code)가 아니라 높이로 자른 연출이다.

### 상태 정리 (`src/state/store.ts` 추가)

`history: HistoryEntry[]`, `compare`, `turntable: boolean`, `viewRequest: { view; seq } | null`(프리셋 요청), `meshRevision: number`, `layer: { playing: boolean; ratio: number } | null`, `explorerOpen: boolean`, `explorerTab: "files" | "history"` 와 각 setter, `requestCompare(id | "previous")`, `clearCompare()`, `restoreVersion(id)`.

## 파일

- 새 파일: `server/history.ts`(+test), `src/ui/FileExplorer.tsx`(+test, `buildTree` 포함), `src/ui/HistoryPanel.tsx`(+test), `src/ui/ShowcaseBar.tsx`(+test), `src/ui/camera.ts`(+test, `presetCamera`·`easeOut`)
- 수정: `server/modelDir.ts`(+test), `server/index.ts`, `server/protocol.ts`, `server/chat.ts`(답변 중 요청 텍스트 노출), `src/state/store.ts`, `src/ui/Viewport.tsx`, `src/App.tsx`, `.gitignore`, `README.md`, `CLAUDE.md`

---

## Task 1: 재귀 모델 목록 (TDD)

`server/modelDir.test.ts`에 추가: 하위 폴더 파일이 `sub/x.3d.json`으로 나온다, 깊이 4는 빠진다, `.hidden/`·`node_modules/`는 빠진다, `resolveModel(root, "sub/x.3d.json")` 성공, `"../x.3d.json"`·`"/abs"`·목록에 없는 경로는 null. 기존 테스트 중 "경로 구분자가 섞인 이름 거부" 기대는 "목록에 없는 경로 거부"로 바꾼다. 구현 후 `pickInitialModel`이 폴더를 받으면 목록의 첫 항목(하위 폴더 포함 정렬 순).

## Task 2: HistoryStore (TDD)

`server/history.test.ts`(임시 폴더): record → list 최신순 메타, 같은 텍스트 연속 기록 무시, 200개 상한, `get`으로 텍스트, 재시작(새 인스턴스)해도 남아 있음, 하위 폴더 경로 파일 생성, 손상된 줄은 건너뜀.

## Task 3: 서버 연결

- `protocol.ts`에 `history`·`historyVersion`·`historyGet`·`historyRestore` 추가.
- `chat.ts`: `get currentRequest(): string | null`.
- `index.ts`: 상대 경로 기반 open, `openFile` 때 `open` 기록 + `history` 전송, `onDiskChange`에서 chat/external 기록, `save`가 썼으면 ui 기록, `historyGet`/`historyRestore` 처리, 폴더 감시 depth 3.
- `npm run typecheck`, `npm test`.

## Task 4: 카메라 계산 (TDD)

`src/ui/camera.ts`: `presetCamera(bounds, view, fovDeg)`와 `easeOut(t)`. 테스트: 타깃이 bounds 중심, 정면이면 카메라가 −Y 쪽, 거리가 대각선에 비례, 퇴화 bounds(크기 0)에서도 거리 > 0.

## Task 5: 스토어

위 상태와 동작을 추가한다. `history`/`historyVersion` 메시지 처리, 비교 전용 평가, `file` 메시지에서 경로가 같으면 `meshRevision` 증가·다르면 비교 해제와 아이소 프리셋 요청.

## Task 6: FileExplorer·HistoryPanel (TDD, jsdom)

- `buildTree` 단위 테스트(폴더 먼저, 중첩).
- FileExplorer: 폴더 접기/펼치기, 현재 파일 상위 폴더 자동 펼침, 클릭 시 `onOpen(rel)`, 확장자 분리 표시.
- HistoryPanel: 항목 렌더, [비교]/[되돌리기] 콜백, 비어 있으면 안내 문구.
- 둘 다 ChatPanel처럼 props 전용.

## Task 7: ShowcaseBar와 Viewport (ShowcaseBar는 TDD)

- ShowcaseBar(props 전용): 버튼 상태(aria-pressed), 적층 슬라이더, 비교 라벨. jsdom 테스트로 콜백 확인.
- Viewport: `CameraRig`(viewRequest 처리, OrbitControls ref의 target 보간), `autoRotate`, 강조 펄스, 비교 고스트 모델, 클리핑과 뒷면 단면, `localClippingEnabled`. 레이어 재생은 `useFrame`에서 ratio 증가.

## Task 8: App 배치·문서·확인

- 왼쪽 열: [파일|이력] 섹션(접기) + ChatPanel. 헤더 드롭다운 제거. 뷰 영역에 ShowcaseBar 오버레이.
- `.gitignore`, README(탐색기·이력·쇼케이스 툴바), CLAUDE.md(새 모듈 한 줄씩).
- `npm test`, `npm run typecheck`, `npm run build`.
- 수동(헤드리스 Chrome + 실제 서비스): `ark/` 파츠 열기, 채팅으로 치수 변경 → 강조 펄스·이력 항목(💬) 생김 → [⇆ 비교] 고스트 → [되돌리기] → 회전·프리셋·적층 스크린샷. 확인용 변경은 git으로 되돌린다.
