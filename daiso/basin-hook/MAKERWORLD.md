# MakerWorld 업로드 초안: 대야 걸이 (Z-클립 레일)

> `[ ]`로 표시한 값은 출력해서 확인한 뒤 채웁니다. 확인 전에는 글에서 빼거나 "테스트 중"으로 둡니다.

## 업로드 전 확인 (출력 후)

- [ ] 걸이를 레일에 위에서 떨어뜨려 넣을 때 "툭" 들어가는지 (공차 `clr` 0.3: 빡빡하면 0.4, 헐거우면 0.2)
- [ ] 우리 집 대야 테두리가 걸이 끝 턱에 걸리는지 (테두리 두께 [ ] mm, 높이 [ ] mm)
- [ ] 곡면 대야를 걸었을 때 두 갈래 받침에서 흔들리지 않는지
- [ ] 버틴 하중: 물 채운 대야 또는 추 [ ] kg (나사 고정 / 접착 패드 각각)
- [ ] 슬라이서 출력 시간 / 무게: 레일 [ ]분 [ ]g, 걸이 [ ]분 [ ]g

## 사진 목록

1. **대표 사진**: 벽에 대야를 건 모습
2. 걸이를 레일 위로 들어 올린 모습 (레일의 홈이 보이게) → 끼우는 원리
3. 곡면 대야 테두리가 두 갈래 받침 두 점에 닿는 클로즈업
4. 하중 테스트 사진 (추·물병 등을 건 모습과 무게 표시)
5. 베드 위 출력물: 옆면 단면을 눕혀 출력한 모습 (결 방향 설명용)

## 메타 정보

- **카테고리**: Household > Bathroom
- **태그**: wall hook, basin hanger, z-clip, french cleat, bathroom organizer, laundry tub, no support, PETG
- **라이선스**: CC BY-NC-SA 4.0
- **재질**: PETG
- **부품**: 레일 1 + 걸이 1. 나사 2개(Ø4 이하, 선택) 또는 양면 접착 패드

---

## English

### Title

Z-Clip Basin Hanger — Drop-In Wall Rail That Sits Tighter Under Load

### Summary (one line)

A two-part French-cleat style hanger for basins and tubs: the heavier the load, the deeper it seats. No supports.

### Description

Typical two-piece plastic basin hooks press the hook into the base. All the weight goes through that press-fit, so the hook works loose and eventually snaps.

This design uses a **Z-clip (French cleat) rail** instead.

- The wall rail has an **upward-open groove**. Drop the hanger's tongue into it from above. That's it.
- **Load pushes it deeper.** The basin's weight drives the tongue to the bottom of the groove. The tipping moment is taken at two places: the rail lip holds the tongue at the top, and a bearing ledge supports the front plate at the bottom. There is no force pulling the joint apart.
- Lift the hanger and it comes right off, so you can take it down to clean or swap it.

**Two-prong support**

A 16 mm gap splits the front lip into two prongs, so curved basin rims touch at two points and don't wobble.

**Print orientation matters**

Both parts print lying on their side profile, 40 mm wide. The basin's weight bends the hanger arm *within* the layer planes, never pulling layers apart. Same size, much stiffer than an injection-molded part that relies on a press-fit.

**Print settings**

- Material: **PETG** (bathroom humidity).
- Orientation: as provided. **No supports.**
- Approx. rail [ ] g, hanger [ ] g.

**Mounting**

Two Ø4.2 screw holes in the lower part of the rail. The hanger covers the screw heads. Double-sided adhesive pads also work for light basins.

**Tested load**

- [ ] kg (screws), [ ] kg (adhesive pads)

**Customize**

Parametric: `armL` (arm length) and `hookH` (lip height) to fit your basin rim. For large basins increase `W` (width) and `armT` (arm thickness). Keep `W` the same in both files.

---

## 한국어

### 제목

Z-클립 대야 걸이: 위에서 툭 끼우고, 무거울수록 더 단단해지는 벽 레일

### 한 줄 요약

걸쇠(Z-클립) 레일 방식의 2피스 대야 걸이입니다. 하중이 걸릴수록 더 깊이 앉습니다. 서포트가 필요 없습니다.

### 본문

흔한 2피스 대야 걸이는 걸이를 본체에 끼우는 구조입니다. 무게가 끼움부에 몰려서, 다이소 대야 걸이 리뷰에도 "걸이가 자꾸 떨어지더니 부러졌다", "곡선 대야는 덜렁인다"는 불만이 나옵니다.

이 걸이는 **걸쇠 레일(Z-클립)**을 씁니다.

- 벽 레일 위쪽에 **위로 열린 홈**이 있습니다. 걸이의 혀를 위에서 떨어뜨려 넣으면 끝입니다.
- **무거울수록 더 깊이 앉습니다.**
  - 대야 무게가 혀를 홈 바닥으로 누릅니다.
  - 앞으로 넘어지려는 힘은 두 곳이 받습니다. 위쪽은 레일 앞턱이 혀를, 아래쪽은 받침턱이 앞판을 받칩니다.
  - 끼움부가 빠지는 방향의 힘이 생기지 않습니다.
- 들어 올리면 바로 빠지므로 떼어서 씻을 수 있습니다.

**두 갈래 받침**

끝 턱 가운데를 16mm 잘라 받침을 두 갈래로 만들었습니다. 대야 테두리가 곡선이어도 두 점에서 닿아 흔들리지 않습니다.

**출력 방향이 강도를 좌우합니다**

두 부품 모두 옆면 단면을 베드에 눕혀 폭 40mm로 쌓습니다. 대야 무게는 걸이 팔을 층 평면 안에서 휘게 하므로, 층이 벌어지는 약한 방향으로는 힘이 걸리지 않습니다.

**출력 설정**

- 재질: **PETG** (욕실 습기)
- 방향: 파일 그대로. **서포트는 필요 없습니다.**
- 약 레일 [ ]g, 걸이 [ ]g

**설치**

레일 아래쪽에 Ø4.2 나사 구멍 2개가 있습니다. 걸이가 위에 덮여서 나사 머리가 보이지 않습니다. 가벼운 대야는 양면 접착 패드만으로도 됩니다.

**테스트 하중**

- 나사 고정 [ ]kg, 접착 패드 [ ]kg

**치수 바꾸기**

파라메트릭 모델입니다. 대야 테두리에 맞춰 `armL`(팔 길이)과 `hookH`(끝 턱 높이)를 바꿉니다. 큰 대야는 `W`(폭)와 `armT`(팔 두께)를 키웁니다. 두 파일의 `W`는 같아야 합니다.
