export type Vec3 = [number, number, number];
export type Bounds = [Vec3, Vec3];
export type ViewPreset = "front" | "top" | "side" | "iso";

/** 바라보는 방향의 반대(카메라가 놓이는 쪽). Z-up. 위에서 볼 때 up 벡터와 평행하지 않게 살짝 기울인다. */
const DIRECTIONS: Record<ViewPreset, Vec3> = {
  front: [0, -1, 0],
  top: [0, -0.001, 1],
  side: [1, 0, 0],
  iso: [1, -1, 0.8],
};
/** 화면에 꽉 차지 않게 두는 여유 */
const MARGIN = 1.3;
/** 크기가 0인 모델에도 쓸 최소 거리(mm) */
const MIN_SIZE = 10;

/** 모델 bounds 전체가 보이는 프리셋 시점. fov는 세로 시야각(도). */
export function presetCamera(bounds: Bounds, view: ViewPreset, fovDeg: number): { position: Vec3; target: Vec3 } {
  const [min, max] = bounds;
  const target: Vec3 = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
  const diagonal = Math.max(Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]), MIN_SIZE);
  const distance = (diagonal / (2 * Math.tan((fovDeg * Math.PI) / 360))) * MARGIN;
  const d = DIRECTIONS[view];
  const len = Math.hypot(...d);
  return { position: [0, 1, 2].map((i) => target[i] + (d[i] / len) * distance) as Vec3, target };
}

/** 0~1 진행률을 끝에서 느려지게 (cubic ease-out) */
export function easeOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return 1 - (1 - x) ** 3;
}
