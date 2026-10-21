# 다이소헌터 3D

다이소 플라스틱 생활용품 중 리뷰에서 불만이 반복되는 제품을 골라, **기구 구조를 바꿔** 3D 프린트용으로 다시 설계합니다. 프로젝트마다 폴더 하나를 씁니다.

| 프로젝트 | 원본 | 기구 변경 | 부품 |
|---|---|---|---|
| [shower-holder](shower-holder/DESIGN.md) | 각도 조절 흡착 샤워기 걸이 | 마찰 힌지 → **핀 인덱싱 로제트** (15° 단위 잠금, M5 볼트) | 받침, 거치대 |
| [sauce-clip](sauce-clip/DESIGN.md) | 소스홀더 5개입 | 고정 틈 클립 → **판스프링 클립** (벽 두께 1.2~6.3mm 자동 대응) | 튜브형, 파우치형 |
| [basin-hook](basin-hook/DESIGN.md) | 대야 걸이 후크 | 끼움식 2피스 → **걸쇠 레일(Z-클립) + 두 갈래 받침** | 벽 레일, 걸이 |

## 폴더 구성

```
daiso/
├── <프로젝트>/
│   ├── DESIGN.md              리뷰 불만 → 기구 변경 → 출력 → 실측 → 영상 포인트
│   ├── <부품>.3d.json         파라메트릭 모델 (출력 자세 그대로)
│   ├── <부품>.drawing.svg     3각법 3면도 + 외곽 치수 + 파라미터 표
│   ├── <프로젝트>-assembly.3d.json   조립 미리보기 (있으면, 자동 생성)
│   └── assemble.mts           조립 미리보기 생성 스크립트
└── tools/
    ├── drawing.mts            3면도 SVG 생성
    └── place.mts              조립 배치 도우미
```

## 명령 (저장소 루트에서)

```bash
npm start -- daiso/                          # 뷰어로 열기
npx tsx daiso/shower-holder/assemble.mts     # 조립 미리보기 다시 만들기
npx tsx daiso/tools/drawing.mts "daiso/sauce-clip/sauce-clip-tube.3d.json::소스 클립 — 튜브형"   # 도면 다시 그리기
```

부품 파라미터를 바꾸면 조립 미리보기와 도면은 자동으로 갱신되지 않습니다. 위 명령으로 다시 만듭니다.
