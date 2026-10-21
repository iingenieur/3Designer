/** 인벌류트 기어·랙 단면의 꼭짓점 목록 (원점 중심, mm). 커널 없이 계산만 한다. */

export type Point2 = [number, number];

export interface GearSpec {
  teeth: number;
  module: number;
  /** 도(deg) */
  pressureAngle: number;
  /** 피치원에서 이 두께를 줄이는 양 (mm). 내접이면 이 사이를 넓힌다 */
  backlash: number;
  /** true면 내접 기어(링 기어)를 파낼 단면: 이 사이 모양을 그린다 */
  internal: boolean;
  /** 앞에서부터 이만큼만 이를 남기고 나머지는 이뿌리 원으로 둔다 (간헐 기어) */
  keepTeeth?: number;
}

export interface RackSpec {
  teeth: number;
  module: number;
  pressureAngle: number;
  backlash: number;
  /** 이뿌리 아래 몸통 두께 */
  base: number;
}

export interface WormSpec {
  /** 축 방향 모듈 (= 웜 휠의 정면 모듈) */
  module: number;
  /** 줄 수 */
  starts: number;
  /** 피치원 지름 */
  diameter: number;
  pressureAngle: number;
  /** 피치선에서 축 방향 이 두께를 줄이는 양 (mm) */
  backlash: number;
}

const FLANK_STEPS = 6;
const WORM_STEPS = 64;
const ARC_STEPS = 3;
const rad = Math.PI / 180;
const inv = (a: number) => Math.tan(a) - a;
const polar = (r: number, a: number): Point2 => [r * Math.cos(a), r * Math.sin(a)];

/**
 * 기어 단면. 외접: 이끝원 r+m, 이뿌리원 r-1.25m.
 * 내접: 링 기어를 cut으로 파낼 모양이라 바깥이 r+1.25m(링의 이뿌리), 안쪽이 r-m(링의 이끝)이고 피치원 두께가 이 사이 폭이다.
 * 기초원 아래 이뿌리 쪽 옆면은 반지름 방향 직선으로 근사한다 (언더컷은 그리지 않는다).
 */
export function gearPoints(spec: GearSpec): Point2[] {
  const { teeth: z, module: m, internal } = spec;
  if (!Number.isInteger(z) || z < 6) throw new Error(`기어 잇수는 6 이상의 정수여야 합니다 (현재: ${z})`);
  if (!(m > 0)) throw new Error(`기어 모듈은 0보다 커야 합니다 (현재: ${m})`);
  const keep = spec.keepTeeth ?? z;
  if (!Number.isInteger(keep) || keep < 1 || keep > z) throw new Error(`keepTeeth는 1~${z} 정수여야 합니다 (현재: ${keep})`);

  const alpha = spec.pressureAngle * rad;
  const r = (m * z) / 2;
  const rb = r * Math.cos(alpha);
  const rOut = internal ? r + 1.25 * m : r + m;
  const rIn = internal ? r - m : r - 1.25 * m;
  if (rIn <= 0) throw new Error(`잇수가 너무 적어 이뿌리원이 0 이하입니다 (잇수 ${z})`);
  const thickness = (Math.PI * m) / 2 + (internal ? spec.backlash : -spec.backlash);
  const psi = thickness / (2 * r);

  // 이 중심선에서 옆면까지의 각도 (반지름 R에서)
  const flank = (R: number) => psi + inv(alpha) - inv(Math.acos(Math.min(1, rb / Math.max(R, rb))));
  const half = Math.PI / z;
  if (flank(rOut) <= 0) throw new Error(`이끝이 뾰족해집니다. 잇수를 늘리거나 백래시를 줄이세요 (잇수 ${z})`);
  if (flank(rIn) >= half) throw new Error(`이뿌리에서 이가 서로 겹칩니다. 백래시를 늘리세요 (잇수 ${z})`);

  const radii: number[] = [];
  const r0 = Math.max(rIn, Math.min(rb, rOut));
  if (rIn < r0) radii.push(rIn);
  for (let i = 0; i <= FLANK_STEPS; i++) radii.push(r0 + ((rOut - r0) * i) / FLANK_STEPS);

  const pts: Point2[] = [];
  for (let k = 0; k < z; k++) {
    const c = (2 * Math.PI * k) / z;
    if (k < keep) {
      for (const R of radii) pts.push(polar(R, c - flank(R)));
      for (let i = 1; i < ARC_STEPS; i++) pts.push(polar(rOut, c - flank(rOut) + (2 * flank(rOut) * i) / ARC_STEPS));
      for (const R of [...radii].reverse()) pts.push(polar(R, c + flank(R)));
    } else {
      pts.push(polar(rIn, c - half / 2), polar(rIn, c + half / 2));
    }
    // 다음 이까지 이뿌리 원호
    const from = c + (k < keep ? flank(rIn) : half / 2);
    const next = c + 2 * half;
    const to = next - ((k + 1) % z < keep ? flank(rIn) : half / 2);
    for (let i = 1; i < ARC_STEPS; i++) pts.push(polar(rIn, from + ((to - from) * i) / ARC_STEPS));
  }
  return pts;
}

/**
 * 랙 단면. 이는 +Y 방향, 피치선이 y=0, X 방향 가운데 정렬. 길이 = teeth·π·m.
 * 이끝 y=m, 이뿌리 y=-1.25m, 바닥 y=-1.25m-base.
 */
export function rackPoints(spec: RackSpec): Point2[] {
  const { teeth: n, module: m } = spec;
  if (!Number.isInteger(n) || n < 1) throw new Error(`랙 잇수는 1 이상의 정수여야 합니다 (현재: ${n})`);
  if (!(m > 0)) throw new Error(`랙 모듈은 0보다 커야 합니다 (현재: ${m})`);
  if (!(spec.base > 0)) throw new Error(`랙 base는 0보다 커야 합니다 (현재: ${spec.base})`);
  const p = Math.PI * m;
  const s = p / 2 - spec.backlash;
  const t = Math.tan(spec.pressureAngle * rad);
  const yTip = m, yRoot = -1.25 * m, yBot = yRoot - spec.base;
  const hw = (y: number) => s / 2 - y * t;
  if (hw(yTip) <= 0) throw new Error("랙 이끝이 뾰족해집니다. 백래시나 압력각을 줄이세요");
  if (hw(yRoot) >= p / 2) throw new Error("랙 이뿌리에서 이가 서로 겹칩니다. 백래시를 늘리세요");
  const L = n * p;
  const pts: Point2[] = [[-L / 2, yBot], [L / 2, yBot], [L / 2, yRoot]];
  for (let k = n - 1; k >= 0; k--) {
    const x = (k - (n - 1) / 2) * p;
    pts.push([x + hw(yRoot), yRoot], [x + hw(yTip), yTip], [x - hw(yTip), yTip], [x - hw(yRoot), yRoot]);
  }
  pts.push([-L / 2, yRoot]);
  return pts;
}

/**
 * 웜(아르키메데스) 단면: 축 방향 사다리꼴 이를 나선면으로 만들었을 때 z=0 평면에서 자른 모양.
 * 반지름 R(θ) = 축 방향 이 모양 r(z)에서 z = −L·θ/2π (L = 리드 = 줄 수·π·m). 첫 이 중심선이 +X.
 * 이 단면을 twist = +360·높이/L 로 돌출하면 오른나사 웜, 음수면 왼나사 웜이 된다.
 */
export function wormPoints(spec: WormSpec): Point2[] {
  const { module: m, starts: n, diameter: d } = spec;
  if (!Number.isInteger(n) || n < 1) throw new Error(`웜 줄 수는 1 이상의 정수여야 합니다 (현재: ${n})`);
  if (!(m > 0)) throw new Error(`웜 모듈은 0보다 커야 합니다 (현재: ${m})`);
  const r1 = d / 2, rTip = r1 + m, rRoot = r1 - 1.25 * m;
  if (!(rRoot > 0)) throw new Error(`웜 지름이 너무 작습니다. 이뿌리 지름 d−2.5m이 0보다 커야 합니다 (현재 d: ${d})`);
  const p = Math.PI * m;
  const s = p / 2 - spec.backlash;
  const t = Math.tan(spec.pressureAngle * rad);
  const zTip = s / 2 - m * t, zRoot = s / 2 + 1.25 * m * t;
  if (zTip <= 0) throw new Error("웜 이끝이 뾰족해집니다. 백래시나 압력각을 줄이세요");
  if (zRoot >= p / 2) throw new Error("웜 이뿌리에서 이가 서로 겹칩니다. 백래시를 늘리세요");
  // Axial tooth profile over one pitch, tooth centred on z=0.
  const rAxial = (z: number) => {
    const u = Math.abs(z);
    return u <= zTip ? rTip : u >= zRoot ? rRoot : r1 + (s / 2 - u) / t;
  };
  // One pitch of axial positions u∈[0,p), with the flank corners as exact samples.
  const us = new Set<number>();
  for (let i = 0; i < WORM_STEPS; i++) us.add((p * i) / WORM_STEPS);
  for (const c of [zTip, zRoot, p - zRoot, p - zTip]) us.add(c);
  const pitchUs = [...us].sort((a, b) => a - b);
  const L = n * p;
  const pts: Point2[] = [];
  for (let k = 0; k < n; k++) {
    for (const u of pitchUs) {
      const z = u > p / 2 ? p - u : u; // axial distance to the nearest tooth centre, z = −u (mod p)
      pts.push(polar(rAxial(z), (2 * Math.PI * (k * p + u)) / L));
    }
  }
  return pts;
}
