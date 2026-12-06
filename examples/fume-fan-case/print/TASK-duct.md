너는 3Designer 레포에서 Warp로 시작된 비대화형 세션이다. 사용자가 덕트(duct, 헤드 자리) 출력을 지시했다. **화면 녹화는 하지 않는다.** 다른 프로세스를 pkill하지 않는다. 프린터 파일을 지우지 않는다. 커밋하지 않는다. 결과는 `examples/fume-fan-case/print/duct-status.md`에 시각과 함께. 절차·함정은 `.claude/skills/printing-with-bambu-x2d/SKILL.md`("흐름 4. GUI 전송", "함정"), /tmp/clicker(없으면 scripts/clicker.swift로 빌드). 지난 기록 `examples/fume-fan-case/print/send-status.md`를 먼저 읽는다(Bambu Studio 2.9.1, 창 배치, Send 창 동작).

출력 파일: `examples/fume-fan-case/print/fume-fan-duct-v2.gcode.3mf` — 흡연기 케이스 덕트 v2(헤드 자리 57.8 □ R23.9, 손잡이 홈 사각 29) 1개, 뒤 배기 격자를 베드에, 서포트 없음. 프린터 3DP-20P-078, **파랑 PLA AMS A4**. Timelapse 켬. CLI 52m 26s / 35.6 g, GUI 무게 28~45 g이면 정상.
0. 직전 출력: 받침 v2(fume-fan-stand-v2, 파랑 A4)가 끝났고 사용자가 꺼냄(`stand-status.md`). Send 창은 슬롯을 A3 회색으로 자동 선택했었음 → 칩을 눌러 **A4 파랑**으로 바꿔야 함. AMS: A1 흰, A2 갈색, A3 회색, A4 파랑.
1. 화면 캡처·클릭 시험. 2. Device 탭: 이전 작업(fume-fan-stand-v2) Finished, 플레이트 끼워져 있고 **비어 있는지**(카메라). 출력물이 남아 있거나 출력 중이면 보내지 말고 적고 끝.
3. 열린 다른 파일 창은 저장 안 하고 닫고 fume-fan-duct-v2.gcode.3mf를 실행 파일 + 절대 경로로 연다. 업데이트·로그인 창은 Cancel.
4. Slice → (경고면 Sync now). Print plate 누르기 전 프린터 3DP-20P-078·필라멘트 PLA/A4 파랑 확인. Send 창에서 프린터·A4 파랑·Timelapse 켬 확인 후 Send.
5. Device 탭에서 작업 확인, 첫 층과 완료 직후 카메라 영역을 `examples/fume-fan-case/recordings/32-duct-camera-<HHMM>.jpg`. 15분마다 진행률. 2시간이 지나도 안 끝나면 적고 끝.
5b. 완료되면 타임랩스: Device → Storage → Internal → 가장 최근 썸네일 → Download → ~/Downloads 새 video_*.mp4를 `examples/fume-fan-case/recordings/42-duct-timelapse.mp4`로.
6. 마지막 stdout에 status 내용.
