너는 3Designer 레포에서 Warp로 시작된 비대화형 세션이다. 사용자가 **부품별 소개 영상 녹화**를 지시했다(이번 요청에서 녹화 명시). 결과는 `examples/fume-fan-case/recordings/showcase-status.md`에 시각과 함께 적는다. 다른 프로세스를 pkill하지 않는다. 프린터·Bambu Studio는 건드리지 않는다(출력 중). 커밋하지 않는다.

화면: 3Designer 뷰어(http://localhost:5173/, 서버는 이미 떠 있음)가 **탭 없는 Chrome 앱 창**으로 왼쪽 반 화면 {0, 30, 1504, 1692}에 있다(Chrome 창 중 URL이 localhost:5173이고 탭·주소창이 없는 창). 없거나 위치가 다르면 `open -na "Google Chrome" --args --app=http://localhost:5173/` 후 osascript로 bounds {0, 30, 1504, 1692}. 일반 탭 창(같은 URL)은 건드리지 말고, 앱 창을 맨 앞에.
1. `screencapture -x /tmp/s.png`로 화면 확인, /tmp/clicker 확인(없으면 `.claude/skills/printing-with-bambu-x2d/scripts/clicker.swift` 빌드). 뷰어를 새로 고침(Cmd-R)해 지운 옛 파일(fume-fan-hood)이 아니라 파일 목록에 fume-fan-case / duct / funnel / stand 4개가 보이는지 확인.
2. 녹화(3번의 시험 뒤에 켠다): 앱 창 제목줄(30pt) 아래만 — `mkfifo /tmp/sc.fifo; (sleep 100000 > /tmp/sc.fifo &) ; nohup screencapture -v -x -R0,60,1504,1632 examples/fume-fan-case/recordings/11-showcase-<HHMM>.mov < /tmp/sc.fifo > /dev/null 2>&1 & disown` 처럼 stdin을 열어 둔 채 띄운다(stdin이 닫히면 바로 끝남). pid 기록. 녹화 중에는 다른 창이 왼쪽 반을 덮지 않게(Warp는 오른쪽 반).
3. **녹화를 켜기 전에** 파일 전환이 되는지 먼저 시험한다: 파일 목록에서 fume-fan-duct를 클릭하고 화면 위 헤더의 모델 이름이 `fume-fan-duct`로, 크기 표시가 64.6 × 64.6 × 51.3으로 바뀌는지 캡처로 확인. 안 바뀌면 더블클릭·이름 텍스트 클릭 등으로 바꾸는 방법을 찾는다. (이전 시도: 같은 모델만 계속 보였음 — 사용자 지적.)
   그다음 녹화를 켜고 **따로 있는 부품부터, 마지막에 합친 모습**: fume-fan-duct → fume-fan-funnel → fume-fan-stand → fume-fan-case(조립). 각 부품: 클릭 → 헤더 이름이 그 부품으로 바뀐 것을 캡처로 확인(안 바뀌면 녹화 중이라도 다시 클릭) → "아이소" → "촬영 모드" 켜기(회전) 12초 → 끄기. 조립은 15초, 그 뒤 "▶ 적층"이 있으면 한 번(최대 15초).
   - 클릭 좌표는 캡처로 확인해서 정한다. 채팅 입력란에 아무것도 입력하지 않는다. 파라미터·피처를 바꾸지 않는다(모델 파일 수정 금지 — 바뀌면 되돌림).
4. 끝나면 `kill -INT <pid>`로 녹화 종료, 파일 길이(초)와 크기를 status에. 녹화가 중간에 끊겼으면 새 파일로 이어 찍고 적는다(이 세션 안에서만, 끝나면 다시 켜지 않음).
5. 마지막 stdout에 status 내용.
