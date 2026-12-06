너는 3Designer 레포에서 Warp로 시작된 비대화형 세션이다. 출력은 이미 프린터에서 돌고 있다(작업 `fume-fan-case.gcode`, 15:11 전송, 예상 완료 18:51). **화면 녹화는 하지 않는다**(사용자가 중지 요청). 다른 프로세스를 pkill하지 않는다. 결과는 `examples/fume-fan-case/print/send-status.md` 끝에 이어 적는다.
1. Bambu Studio Device 탭에서 상태 확인. 아직 출력 중이면 10분마다 확인하며 기다린다(최대 60분). Studio 창은 확인할 때만 잠깐 앞으로 가져오고, 사용자가 다른 창을 쓰고 있으면 그 위로 오래 띄워 두지 않는다.
2. Finished가 되면 카메라 영역을 `examples/fume-fan-case/recordings/30-camera-<HHMM>-done.jpg`로 저장하고 보이는 상태(들뜸, 실 엉킴, 깔때기 플랜지 처짐, 받침 컵)를 적는다.
3. 타임랩스: Device → Storage → Internal → 가장 최근 썸네일 → Download → ~/Downloads의 새 video_*.mp4를 `examples/fume-fan-case/recordings/40-timelapse.mp4`로 옮긴다.
4. 실패(스파게티 등)가 보이면 적고 끝낸다. 커밋하지 않는다. 마지막 stdout에 적은 내용을 그대로.
