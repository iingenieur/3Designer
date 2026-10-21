import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Grid } from "@react-three/drei";
import * as THREE from "three";
import { useStore } from "../state/store";
import { registerCapture } from "../state/screenshot";
import type { MeshData } from "../kernel/protocol";
import { easeOut, presetCamera } from "./camera";

const FOV = 45;
/** 시점 프리셋 이동 시간(초) */
const VIEW_SECONDS = 0.6;
/** 변경 강조 펄스 시간(초) */
const PULSE_SECONDS = 0.8;
/** 적층 미리보기 바닥→꼭대기 시간(초) */
const LAYER_SECONDS = 5;
/** 클리핑을 끈 것과 같은 높이 */
const NO_CLIP = 1e9;

function useGeometries(mesh: MeshData | null) {
  const geometry = useMemo(() => {
    if (!mesh) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
    g.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
    return g;
  }, [mesh]);
  const edges = useMemo(() => {
    if (!mesh) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(mesh.edges, 3));
    return g;
  }, [mesh]);
  // 메시가 바뀌면 이전 지오메트리를 GPU에서 해제한다
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => edges?.dispose(), [edges]);
  return { geometry, edges };
}

/**
 * 현재 모델. 적층 미리보기는 z ≤ h만 남기는 클리핑 평면으로 자르고, 뒷면을 주황으로 한 번 더 그려
 * 잘린 단면이 속이 찬 것처럼 보이게 한다(닫힌 형상에서 뒷면은 앞면에 가려 평소엔 안 보인다).
 * 형상이 바뀌면(meshRevision) 잠깐 노랗게 빛난다.
 */
function Model({ clip }: { clip: THREE.Plane }) {
  const mesh = useStore((s) => s.mesh);
  const meshRevision = useStore((s) => s.meshRevision);
  const { geometry, edges } = useGeometries(mesh);
  const material = useRef<THREE.MeshStandardMaterial>(null);
  const pulseStart = useRef<number | null>(null);
  const clock = useThree((s) => s.clock);

  useEffect(() => {
    if (meshRevision > 0) pulseStart.current = clock.elapsedTime;
  }, [meshRevision, clock]);

  useFrame(({ clock }) => {
    if (!material.current || pulseStart.current === null) return;
    const t = (clock.elapsedTime - pulseStart.current) / PULSE_SECONDS;
    material.current.emissiveIntensity = t < 1 ? 0.9 * (1 - t) : 0;
    if (t >= 1) pulseStart.current = null;
  });

  if (!geometry || !edges) return null;
  return (
    <group>
      <mesh geometry={geometry}>
        <meshStandardMaterial ref={material} color="#8fb3ff" emissive="#ffcc33" emissiveIntensity={0} metalness={0.1} roughness={0.6} clippingPlanes={[clip]} />
      </mesh>
      <mesh geometry={geometry}>
        <meshBasicMaterial color="#ff9d4d" side={THREE.BackSide} clippingPlanes={[clip]} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial color="#1f2d4d" clippingPlanes={[clip]} />
      </lineSegments>
    </group>
  );
}

/** 비교 중인 이전 버전: 옅은 주황 채움 + 가려지지 않는 주황 윤곽선. 달라진 곳은 윤곽선이 현재 형상과 어긋나 보인다. */
function GhostModel() {
  const mesh = useStore((s) => s.compare?.mesh ?? null);
  const { geometry, edges } = useGeometries(mesh);
  if (!geometry || !edges) return null;
  return (
    <group renderOrder={1}>
      <mesh geometry={geometry}>
        <meshStandardMaterial color="#ff8a1f" transparent opacity={0.12} depthWrite={false} />
      </mesh>
      <lineSegments geometry={edges} renderOrder={2}>
        <lineBasicMaterial color="#ff6a00" transparent opacity={0.9} depthTest={false} />
      </lineSegments>
    </group>
  );
}

/** 적층 미리보기: 재생 중이면 높이를 올리고, 클리핑 평면 높이를 맞춘다. */
function LayerDriver({ clip }: { clip: THREE.Plane }) {
  useFrame((_, delta) => {
    const { layer, mesh, setLayer } = useStore.getState();
    if (!layer || !mesh) {
      clip.constant = NO_CLIP;
      return;
    }
    let ratio = layer.ratio;
    if (layer.playing) {
      ratio = Math.min(1, ratio + delta / LAYER_SECONDS);
      // 끝까지 쌓으면 미리보기를 끈다
      setLayer(ratio >= 1 ? null : { playing: true, ratio });
    }
    const [min, max] = mesh.bounds;
    // 평면 법선 (0,0,-1): -z + constant ≥ 0 인 쪽(z ≤ constant)을 남긴다
    clip.constant = min[2] + ratio * (max[2] - min[2]);
  });
  return null;
}

/** 시점 프리셋 요청을 받아 카메라와 회전 중심을 부드럽게 옮긴다. */
function CameraRig() {
  const viewRequest = useStore((s) => s.viewRequest);
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const anim = useRef<{ from: THREE.Vector3; to: THREE.Vector3; fromTarget: THREE.Vector3; toTarget: THREE.Vector3; t: number } | null>(null);

  useEffect(() => {
    const mesh = useStore.getState().mesh;
    if (!viewRequest || !mesh || !controls) return;
    const { position, target } = presetCamera(mesh.bounds, viewRequest.view, FOV);
    anim.current = {
      from: camera.position.clone(),
      to: new THREE.Vector3(...position),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(...target),
      t: 0,
    };
  }, [viewRequest, camera, controls]);

  useFrame((_, delta) => {
    const a = anim.current;
    if (!a || !controls) return;
    a.t = Math.min(1, a.t + delta / VIEW_SECONDS);
    const k = easeOut(a.t);
    camera.position.lerpVectors(a.from, a.to, k);
    controls.target.lerpVectors(a.fromTarget, a.toTarget, k);
    controls.update();
    if (a.t >= 1) anim.current = null;
  });
  return null;
}

/** 서버의 스크린샷 요청이 캔버스를 읽을 수 있게 캡처 함수를 등록한다. */
function ScreenshotBridge() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    // preserveDrawingBuffer 없이도 toDataURL 직전에 한 번 그리면 버퍼가 살아 있다
    registerCapture(() => {
      if (gl.getContext().isContextLost()) throw new Error("WebGL 컨텍스트가 손실되었습니다.");
      gl.render(scene, camera);
      return gl.domElement.toDataURL("image/png");
    });
    return () => registerCapture(null);
  }, [gl, scene, camera]);
  return null;
}

export function Viewport() {
  const turntable = useStore((s) => s.turntable);
  const clip = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), NO_CLIP), []);
  return (
    <Canvas
      camera={{ position: [80, -80, 60], up: [0, 0, 1], fov: FOV }}
      style={{ background: "#f4f6fa" }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
    >
      <ambientLight intensity={0.6} />
      <directionalLight position={[50, -50, 100]} intensity={1.2} />
      <directionalLight position={[-50, 50, 30]} intensity={0.4} />
      {/* Grid는 기본 XZ 평면이므로 Z-up 좌표계의 XY 평면으로 돌린다 */}
      <Grid args={[200, 200]} cellSize={10} sectionSize={50} rotation={[Math.PI / 2, 0, 0]} infiniteGrid />
      <axesHelper args={[20]} />
      <Model clip={clip} />
      <GhostModel />
      <LayerDriver clip={clip} />
      {/* 약 30초에 한 바퀴 */}
      <OrbitControls makeDefault autoRotate={turntable} autoRotateSpeed={2} />
      <CameraRig />
      <ScreenshotBridge />
    </Canvas>
  );
}
