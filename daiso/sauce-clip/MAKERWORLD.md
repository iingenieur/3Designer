# MakerWorld 업로드 초안: 소스 클립

> `[ ]`로 표시한 값은 출력해서 확인한 뒤 채웁니다. 확인 전에는 글에서 빼거나 "테스트 중"으로 둡니다.

## 업로드 전 확인 (출력 후)

- [ ] 우리 집 냉장고 도어 칸 벽 두께: [ ] mm (1.2~6.3 범위인지)
- [ ] 얇은 칸과 두꺼운 칸에 같은 클립이 둘 다 물리는지
- [ ] 와사비·연겨자 튜브가 튜브형 컵에 들어가는지 (뚜껑 지름 [ ] mm)
- [ ] 문을 세게 닫아도 떨어지지 않는지
- [ ] 20번 끼웠다 뺐을 때 판스프링 다리가 하얗게 질리거나 금 가지 않는지
- [ ] 슬라이서 출력 시간 / 무게: 튜브형 [ ]분 [ ]g, 파우치형 [ ]분 [ ]g

## 사진 목록

1. **대표 사진**: 냉장고 도어 칸에 끼운 클립 + 튜브 소스 (정면, 밝게)
2. 측면: 판스프링 다리가 비스듬히 기운 모습 (원리가 보이게)
3. 얇은 칸 / 두꺼운 칸에 같은 클립을 끼운 사진 2장 나란히
4. 파우치형에 파우치 소스를 꽂은 사진
5. 베드 위 출력물 (서포트 없음을 보여 주기)

## 메타 정보

- **카테고리**: Household > Kitchen
- **태그**: fridge, refrigerator, sauce holder, tube holder, wasabi, compliant, spring clip, kitchen organizer, no support, PETG
- **라이선스**: CC BY-NC-SA 4.0 (권장. 상업 판매를 막고 개조는 허용)
- **재질**: PETG

---

## English

### Title

Spring-Clip Fridge Door Sauce Holder — Fits Any Shelf Wall 1.2–6.3 mm

### Summary (one line)

A compliant leaf-spring clip that grips fridge door shelves of almost any thickness. No supports, no hardware.

### Description

Most clip-on sauce holders have a fixed gap. If your fridge shelf is a little thicker, it won't go on; if it's thinner, it falls off when you close the door.

This one uses a **leaf spring** instead of a fixed gap. The outer leg is a thin 1.6 mm spring angled 9° inward, so the gap is 1.2 mm at the tip and about 6.3 mm at the root. Slide it onto any shelf wall in that range and the leg flexes to clamp it.

**Two versions**

- **Tube**: holds sauce tubes (wasabi, mustard) cap-down. Inner diameter 28 mm, with a 12 mm drain/cap hole in the bottom.
- **Pouch**: a 46 × 16 mm slot for flat sauce packets, with drain slots.

**Print settings**

- Material: **PETG** recommended. The spring flexes about 1.2% at full opening, which PETG handles for repeated use. PLA is close to its limit and gets brittle in the fridge.
- Orientation: as provided (cup bottom on the bed). **No supports.**
- Walls: 2 or more (the spring leg is solid with 2 walls). Infill doesn't matter.
- Approx. [ ] g / [ ] min each.

**Tested on**

- [ ] (fridge model / shelf thickness)

**Customize**

The model is parametric. Change `gapMin` (tip gap) and `flexAngle` (leg angle) to shift the clamping range: root gap ≈ `gapMin + H·tan(flexAngle)`. Change `tubeD` for wider caps.

---

## 한국어

### 제목

판스프링 냉장고 소스 홀더: 칸 두께 1.2~6.3mm 어디든 끼워지는 클립

### 한 줄 요약

두께가 달라도 다리가 휘면서 잡는 판스프링 클립입니다. 서포트·부품 없이 출력됩니다.

### 본문

시중 소스 홀더는 클립 틈이 정해져 있습니다. 다이소 소스홀더 리뷰에도 "앞쪽이 두꺼워서 안 끼워진다", "억지로 끼우면 부러질 것 같다", "건드리면 잘 떨어진다"는 불만이 반복됩니다.

이 클립은 정해진 틈 대신 **판스프링**을 씁니다.

- 바깥 다리를 1.6mm 판스프링으로 만들고 안쪽으로 9° 기울였습니다.
- 끝의 틈은 1.2mm, 뿌리의 틈은 약 6.3mm입니다.
- 그 사이 어떤 두께의 칸이든 다리가 휘면서 눌러 잡습니다.

**두 가지 컵**

- **튜브형**: 와사비·연겨자 튜브를 뚜껑이 아래로 가게 세웁니다. 안지름 28mm, 바닥에 Ø12 구멍(물빠짐 겸 뚜껑 자리)이 있습니다.
- **파우치형**: 납작한 소스 파우치용 46×16mm 칸입니다. 바닥에 물빠짐 슬롯이 있습니다.

**출력 설정**

- 재질: **PETG**를 권장합니다. 다리가 최대로 벌어질 때 변형률이 약 1.2%라 PETG는 반복해서 견딥니다. PLA는 한계에 가깝고 냉장고에서 잘 깨집니다.
- 방향: 파일 그대로(컵 바닥이 베드). **서포트는 필요 없습니다.**
- 벽 2겹 이상이면 됩니다. 인필은 상관없습니다.
- 개당 약 [ ]g, [ ]분.

**테스트한 냉장고**

- [ ]

**치수 바꾸기**

파라메트릭 모델입니다. `gapMin`(끝 틈)과 `flexAngle`(다리 기울기)로 잡는 범위를 바꿉니다(뿌리 틈 ≈ `gapMin + H·tan(flexAngle)`). 뚜껑이 큰 튜브는 `tubeD`를 키웁니다.
