# MakerWorld 업로드 초안: 샤워기 걸이 (핀 인덱싱)

> `[ ]`로 표시한 값은 출력해서 확인한 뒤 채웁니다. 확인 전에는 글에서 빼거나 "테스트 중"으로 둡니다.

## 준비물

- M5×25 볼트 1개 (손으로 돌리려면 나비볼트나 손잡이 볼트)
- M5 너트 1개
- 나사 2개(Ø4 이하) 또는 양면 접착 패드

## 업로드 전 확인 (출력 후)

- [ ] 핀이 구멍에 맞는지 (빡빡하면 `holeD` +0.1, 헐거우면 −0.1)
- [ ] M5 너트가 받침 육각 홈에 끼워지는지
- [ ] 우리 집 샤워기 손잡이 목 지름 [ ] mm → `gripD`, 호스 지름 [ ] mm → `hoseSlot`
- [ ] 샤워기를 걸고 0° / 45°에서 각도가 내려가지 않는지
- [ ] 물을 세게 틀어도 샤워기가 돌아가지 않는지
- [ ] 샤워기 무게 [ ] g, 버틴 시간 [ ]
- [ ] 슬라이서 출력 시간 / 무게: 받침 [ ]분 [ ]g, 거치대 [ ]분 [ ]g

## 사진 목록

1. **대표 사진**: 벽에 붙여 샤워기를 건 모습
2. 분해 사진: 받침(구멍 24개) / 거치대(핀 6개) / 볼트·너트를 나란히
3. 같은 걸이로 각도 2개(0°, 45°)를 찍은 사진
4. (가능하면) 원본 마찰 힌지 걸이가 처진 모습과 나란히
5. 베드 위 출력물

## 메타 정보

- **카테고리**: Household > Bathroom
- **태그**: shower head holder, adjustable, shower bracket, indexing, rosette, bathroom, PETG
- **라이선스**: CC BY-NC-SA 4.0
- **재질**: PETG

---

## English

### Title

Shower Head Holder That Never Droops — Pin-Indexed Angle Lock (15° Steps)

### Summary (one line)

Replaces the friction hinge with a pin-and-hole rosette, so a heavy shower head can't slowly tilt down. One M5 bolt.

### Description

Adjustable shower holders usually hold their angle with friction. With a heavy head, or after a few months, they slowly droop. The spring falls out, and the head spins when the water pressure is high.

This holder **locks the angle mechanically**.

- The base disc has **24 holes** at 15° spacing. The cradle disc has **6 pins** at 60° spacing.
- One M5 bolt clamps the discs together, the pins drop into the holes, and the angle is locked. No friction to wear out, no spring to lose.
- To change the angle, loosen the bolt half a turn, pull the disc out, rotate it, and tighten again. **15° steps.**

**Load check**

With a 300 g head on a 150 mm arm, the torque is about 0.44 N·m. Six pins on a 15 mm radius share it: about 5 N and 1 MPa shear per pin, a small fraction of PETG's interlayer strength.

**Cradle**

A front-open U-plate. The tapered neck of the handle wedges into it. The plate is 12 mm thick for a long contact length. Set `hoseSlot` (default 15.5 mm) and `gripD` (default 22 mm) to match your shower.

**Hardware**

- 1× M5×25 bolt (a wing or knob bolt lets you adjust by hand)
- 1× M5 nut (sits in a hex pocket on the base)
- Wall plate 40 × 70 mm: two Ø4.2 screw holes (52 mm apart), or adhesive pads

**Print settings**

- Material: **PETG** (humidity and hot water; avoid PLA).
- Base: wall plate on the bed. Cradle: disc on the bed, pins up. **No supports** in most cases. If the Ø22 handle hole sags, enable tree supports.
- 4 walls, 30%+ infill. The pins are small columns, so wall count sets their strength.
- Approx. base [ ] g, cradle [ ] g.

**Tested with**

- [ ] (shower head weight, angles tested)

---

## 한국어

### 제목

절대 안 처지는 샤워기 걸이: 핀으로 각도를 잠그는 15° 인덱싱

### 한 줄 요약

마찰 힌지 대신 핀-구멍 원판으로 각도를 잠가서 무거운 샤워기도 내려가지 않습니다. M5 볼트 하나로 조립합니다.

### 본문

각도 조절 샤워기 걸이는 대부분 마찰로 각도를 버팁니다. 다이소 각도 조절 샤워기 걸이 리뷰에도 이런 불만이 반복됩니다.

- "샤워기가 무거우면 저절로 내려온다"
- "스프링이 빠져서 각도 조절이 안 된다"
- "수압이 세면 샤워기가 돌아간다"

이 걸이는 **각도를 기계적으로 잠급니다**.

- 받침 원판에는 **구멍 24개**(15° 간격), 거치대 원판에는 **핀 6개**(60° 간격)가 있습니다.
- M5 볼트로 두 원판을 조이면 핀이 구멍에 들어가 각도가 잠깁니다. 마찰에 기대지 않고, 빠질 스프링도 없습니다.
- 각도를 바꿀 때는 볼트를 반 바퀴 풀고 돌린 뒤 다시 조입니다. **15° 단위**입니다.

**하중 계산**

샤워기 300g, 팔 150mm 기준으로 회전력은 약 0.44 N·m입니다. 반지름 15mm의 핀 6개가 나눠 받아 핀 하나에 약 5N, 전단 응력 약 1MPa입니다. PETG 층간 강도의 수십 분의 1입니다.

**거치판**

앞으로 열린 U자 판에 손잡이의 원뿔 부분이 쐐기처럼 박힙니다. 판 두께는 12mm입니다. 우리 집 샤워기에 맞춰 `hoseSlot`(기본 15.5mm)과 `gripD`(기본 22mm)를 바꿉니다.

**준비물**

- M5×25 볼트 1개 (나비볼트면 손으로 조절)
- M5 너트 1개 (받침의 육각 홈에 끼움)
- 벽 판 40×70mm: 나사 구멍 2개(Ø4.2, 간격 52mm) 또는 접착 패드

**출력 설정**

- 재질: **PETG** (습기와 더운 물 때문에 PLA는 피합니다)
- 받침은 벽 판을, 거치대는 원판을 베드에 둡니다(핀이 위로). 대개 **서포트가 필요 없습니다**. Ø22 손잡이 구멍 윗부분이 처지면 트리 서포트를 켭니다.
- 벽 4겹, 인필 30% 이상. 핀은 작은 기둥이라 벽 수가 강도를 좌우합니다.
- 약 받침 [ ]g, 거치대 [ ]g

**테스트**

- [ ] (샤워기 무게, 테스트한 각도)
