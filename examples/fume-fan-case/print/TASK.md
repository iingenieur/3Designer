너는 3Designer 레포(/Users/yehamkim/Documents/products/iingenieur/3Designer)에서 Warp 터미널로 시작된 비대화형 세션이다. 사용자가 출력과 **녹화**를 지시했다(이번 요청에서 녹화 명시). 결과는 `examples/fume-fan-case/print/send-status.md`에 시각과 함께 계속 적는다. 막히면 이유를 적고 멈춘다. 절차·함정은 `.claude/skills/printing-with-bambu-x2d/SKILL.md`("흐름 4. GUI 전송", "함정")와 그 `scripts/`(/tmp/clicker 있으면 그대로; 없으면 scripts/clicker.swift로 빌드). 지난 기록 `/Users/yehamkim/Documents/products/iingenieur/PodNook/cad/print/robot-v13-green/send-status.md`(Bambu Studio 2.9.1: Print plate만 눌러도 곧바로 클라우드 전송이 시작됐음)를 먼저 읽는다.

출력 파일: `examples/fume-fan-case/print/fume-fan-case.gcode.3mf` — 손선풍기 흡연기 케이스 3부품(덕트, 깔때기, 받침) 한 판, 서포트 없음. 프린터 Bambu Lab X2D `3DP-20P-078`. **초록 PLA, AMS A4**(격자 견본 A1 흰 / A2 검정 / A3 회색 / A4 초록). Timelapse 켬. CLI 3h 30m / 142.3 g, GUI 무게 120~170 g이면 정상. 초록(A4) 남은 양이 150 g보다 적어 보이면(AMS 잔량 표시) 보내지 말고 적고 끝낸다.

녹화 규칙(사용자: 뒤에 다른 화면이 나오면 안 됨):
- Bambu Studio 창만 녹화한다. 창을 왼쪽 반 화면 {0, 30, 1504, 1692}에 두고(osascript System Events로 position/size) 그 영역만 `screencapture -v -x -R0,30,1504,1662 <파일>`로 찍는다. 파일: `examples/fume-fan-case/recordings/20-print-send-<HHMM>.mov`. 반드시 `nohup … & disown`으로 띄우고 pid를 적어 둔 뒤, 확인할 때마다 살아 있는지 보고 죽었으면 새 파일로 다시 시작한다. 녹화 중에는 Studio 창을 앞에 두고 다른 창(Warp 포함)이 그 영역을 덮지 않게 한다(Warp는 오른쪽 반에).
- 녹화 구간: 파일 열기 직전부터 → 슬라이스 → 전송 → Device 탭에서 첫 층이 끝나 layer 3/…이 될 때까지. 그 뒤 `kill -INT <pid>`로 멈춘다(pkill -f 금지). 이후는 카메라 캡처와 프린터 타임랩스만.
- 다른 프로세스를 pkill하지 않는다. 프린터 파일을 지우지 않는다.

절차:
0. 이전 시도 `examples/fume-fan-case/print/send-status-attempt1-white.md`: 점검 통과(프린터 Idle, 베드 빔, AMS A1 흰 88 %, A2는 갈색으로 바뀜) 뒤 사용자가 색을 **초록**으로 바꿔 중단, 아무것도 보내지 않음. Studio가 열려 있을 수 있음(파일 없이). 초록 A4 남은 양을 Device 탭 AMS에서 확인.
1. `screencapture -x /tmp/t.png` 확인(안 되면 "화면 기록 권한 없음" 적고 끝). `/tmp/clicker 10 10` 시험(Esc).
2. Bambu Studio Device 탭: 프린터 Idle/Finished, 플레이트 끼워져 있고 비어 있는지(카메라). 아니면 적고 끝.
3. 녹화 시작(위 규칙). 열린 다른 파일 창은 저장 안 하고 닫고, `fume-fan-case.gcode.3mf`를 실행 파일 + 절대 경로로 연다. 업데이트·로그인 창은 Cancel/닫기(설치 안 함).
4. Slice plate → (경고 뜨면 Sync now) → 시간·무게를 status에.
5. **2.9.1 주의: Print plate를 누르기 전에** 화면 위쪽/오른쪽의 프린터 선택이 3DP-20P-078인지, 필라멘트 칩이 PLA / A4 초록인지(아니면 Prepare 쪽 필라멘트 슬롯을 A4로) 먼저 확인. Print plate 뒤 Send 창이 뜨면 프린터·A4 초록·Timelapse On 확인 후 Send. 이미 전송 중이면 적고 진행.
6. Device 탭에서 작업 `fume-fan-case.gcode` 확인. 첫 층 동안 카메라 캡처, layer 3에서 녹화 중지.
7. 이후 20분마다 진행률·층·온도를 status에. 25 %, 50 %, 75 %, 99 %, 완료 직후 카메라 영역을 `examples/fume-fan-case/recordings/30-camera-<HHMM>.jpg`로. 들뜸·실 엉킴·깔때기 플랜지 처짐·받침 컵 상태를 적는다. 4시간 20분이 지나도 안 끝나면 상태를 적고 끝낸다. 실패(스파게티, 떨어짐)가 보이면 Device 탭에서 일시정지하고 적고 끝낸다.
8. 완료되면 타임랩스: Device → Storage → Internal → 가장 최근 썸네일 → Download → ~/Downloads의 새 video_*.mp4를 `examples/fume-fan-case/recordings/40-timelapse.mp4`로 옮긴다.
9. 커밋하지 않는다. status 내용을 마지막 stdout에 그대로 적는다.
