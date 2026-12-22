"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { stageDpr, useLowPower } from "@/lib/hooks/use-low-power";
import { OrbitControls, useTexture } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { assetUrl } from "@/lib/asset";
import { EARTH_DAYMAP_TEXTURE } from "@/lib/solar-data";

/**
 * Quả địa cầu của trang khí hậu: ảnh ngày Blue Marble (qua bản đồ ngày 2K
 * dựng từ dữ liệu NASA — xem meta.json), lớp nhuộm nhiệt độ theo giá trị
 * trung bình toàn cầu của năm đồng hồ, lớp vùng khí hậu Köppen của Beck
 * et al. (màu của chính tác giả, đại dương trong suốt) và hai chỏm băng
 * co giãn theo diện tích băng biển thật của năm đang xem.
 */

/*
 * Texture bề mặt dùng chung với trang Hệ Mặt Trời (Solar System Scope,
 * CC BY 4.0, qua Wikimedia): bề mặt chi tiết châu Phi/châu Âu, không chữ
 * trên đĩa — thay bản R2 cũ có chữ năm (Linh chốt 2026-12-22). Lớp dữ liệu
 * khí hậu (nhuộm nhiệt, Köppen, chỏm băng) giữ nguyên phía trên.
 */
const DAYMAP_URL = EARTH_DAYMAP_TEXTURE;
const KOPPEN_URL = assetUrl("climate/koppen-present-2048.webp");

/** Màu nhuộm theo độ ấm so với 1880–1900: lạnh xanh → ấm vàng → nóng đỏ. */
function tintFor(anomaly: number): { color: THREE.Color; opacity: number } {
  const stops: [number, [number, number, number]][] = [
    [-0.4, [0.22, 0.62, 0.98]], // #38bdf8
    [0.4, [0.98, 0.8, 0.35]],
    [1.2, [0.98, 0.45, 0.3]],
    [2.5, [0.94, 0.27, 0.27]], // #ef4444
    [4.4, [0.85, 0.15, 0.2]],
  ];
  const v = Math.max(stops[0][0], Math.min(stops[stops.length - 1][0], anomaly));
  let i = 0;
  while (i < stops.length - 2 && v > stops[i + 1][0]) i++;
  const [v0, c0] = stops[i];
  const [v1, c1] = stops[i + 1];
  const t = (v - v0) / (v1 - v0);
  const color = new THREE.Color(
    c0[0] + (c1[0] - c0[0]) * t,
    c0[1] + (c1[1] - c0[1]) * t,
    c0[2] + (c1[2] - c0[2]) * t,
  );
  // Độ mờ giữ THẤP có chủ ý: nhuộm đặc hơn thì đỏ đè lên xanh đại dương
  // thành tím bùn (đã thấy ở bản dựng thử) — lớp này phải là một hơi ấm
  // phủ lên hành tinh, không phải thay màu hành tinh.
  return { color, opacity: THREE.MathUtils.clamp(0.05 + Math.abs(anomaly) * 0.09, 0.04, 0.4) };
}

function Earth({
  tempVsPI,
  showTemp,
  showKoppen,
  showIce,
  capNorthTheta,
  capSouthTheta,
  autoRotate,
  spin,
}: {
  tempVsPI: number | null;
  showTemp: boolean;
  showKoppen: boolean;
  showIce: boolean;
  capNorthTheta: number;
  capSouthTheta: number;
  autoRotate: boolean;
  spin: React.MutableRefObject<boolean>;
}) {
  const group = useRef<THREE.Group>(null);
  const koppenMat = useRef<THREE.MeshBasicMaterial>(null);
  const [daymap, koppen] = useTexture([DAYMAP_URL, KOPPEN_URL]);

  useMemo(() => {
    for (const tex of [daymap, koppen]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  }, [daymap, koppen]);

  const tint = useMemo(
    () => (tempVsPI === null ? null : tintFor(tempVsPI)),
    [tempVsPI],
  );

  useFrame((_, delta) => {
    if (group.current && autoRotate && spin.current) {
      group.current.rotation.y += delta * 0.05;
    }
    if (koppenMat.current) {
      const target = showKoppen ? 0.96 : 0;
      koppenMat.current.opacity = THREE.MathUtils.damp(
        koppenMat.current.opacity,
        target,
        6,
        delta,
      );
    }
  });

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial map={daymap} roughness={1} metalness={0} />
      </mesh>

      {showTemp && tint && (
        <mesh>
          <sphereGeometry args={[1.003, 64, 64]} />
          <meshBasicMaterial
            color={tint.color}
            transparent
            opacity={tint.opacity}
            depthWrite={false}
          />
        </mesh>
      )}

      <mesh>
        <sphereGeometry args={[1.006, 64, 64]} />
        <meshBasicMaterial
          ref={koppenMat}
          map={koppen}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {showIce && (
        <>
          <mesh>
            <sphereGeometry args={[1.004, 48, 16, 0, Math.PI * 2, 0, capNorthTheta]} />
            <meshStandardMaterial color="#eaf6ff" roughness={0.65} />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]}>
            <sphereGeometry args={[1.004, 48, 16, 0, Math.PI * 2, 0, capSouthTheta]} />
            <meshStandardMaterial color="#eaf6ff" roughness={0.65} />
          </mesh>
        </>
      )}
    </group>
  );
}

/**
 * Tỉ lệ đường kính đĩa địa cầu so với cạnh NHỎ hơn của khung hình. 0,88 →
 * chừa lề ≈6% mỗi phía ở cả hai chiều.
 */
const FIT_FRACTION = 0.88;

/** Trần khoảng cách camera: phải đủ xa để CameraFit vừa cả sân khấu hẹp. */
const MAX_DISTANCE = 4.8;

/**
 * Đóng khung quả cầu theo cạnh hẹp hơn của canvas.
 *
 * Trước đây camera đứng yên ở khoảng cách cố định với fov dọc 42°: đĩa luôn
 * chiếm ~93% CHIỀU CAO canvas, bất kể chiều rộng. Sân khấu địa cầu là cột
 * 1.25fr nhưng chiều cao lại do cột phải (nội dung chương) quyết định, nên
 * ở nhiều cỡ cửa sổ sân khấu hẹp hơn mức đó — đĩa tràn ngang và bị
 * overflow-hidden của sân khấu cắt mất hai bên. CameraFit đặt lại khoảng
 * cách camera mỗi khi canvas đổi kích thước (và lúc dựng) sao cho toàn bộ
 * đĩa lọt vào cả hai chiều với lề đều, giữ nguyên hướng nhìn hiện tại.
 */
function CameraFit({
  controls,
  fitDistanceRef,
}: {
  controls: React.RefObject<OrbitControlsImpl | null>;
  /** Khoảng cách đóng khung hiện tại — nút đặt lại góc nhìn dùng lại. */
  fitDistanceRef: React.MutableRefObject<number>;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const halfVertical = THREE.MathUtils.degToRad(cam.fov) / 2;
    const halfHorizontal = Math.atan(
      Math.tan(halfVertical) * (size.width / size.height),
    );
    const halfFit = Math.min(halfVertical, halfHorizontal);
    const alpha = Math.atan(FIT_FRACTION * Math.tan(halfFit));
    const distance = THREE.MathUtils.clamp(
      1 / Math.sin(alpha),
      1.55,
      MAX_DISTANCE,
    );
    fitDistanceRef.current = distance;
    const target = controls.current?.target ?? new THREE.Vector3();
    const direction = cam.position.clone().sub(target).normalize();
    cam.position.copy(target).addScaledVector(direction, distance);
    cam.updateProjectionMatrix();
    controls.current?.update();
  }, [camera, size, controls, fitDistanceRef]);

  return null;
}

export function GlobeScene(props: {
  tempVsPI: number | null;
  showTemp: boolean;
  showKoppen: boolean;
  showIce: boolean;
  capNorthTheta: number;
  capSouthTheta: number;
  autoRotate: boolean;
  /** Tăng để đưa camera về hướng nhà (TOOL-09: lối về khi lạc góc). */
  resetSignal?: number;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const lowPower = useLowPower();
  // PERF-10: ngoài viewport/tab ẩn thì dừng vòng lặp render.
  const sceneLoop = useSceneFrameloop();
  const fitDistanceRef = useRef(2.9);
  const cameraRef = useRef<THREE.Camera | null>(null);

  // Đặt lại góc nhìn: giữ khoảng cách đóng khung hiện tại (CameraFit
  // đã tính theo bề ngang sân khấu), chỉ trả hướng nhìn về nhà —
  // controls.reset() trần sẽ về khoảng cách khởi tạo và có thể tràn
  // đĩa ở sân khấu hẹp.
  useEffect(() => {
    if (!props.resetSignal) return;
    const cam = cameraRef.current;
    if (!cam) return;
    const target = controls.current?.target ?? new THREE.Vector3();
    const home = new THREE.Vector3(0, 0.6, 2.9).normalize();
    cam.position.copy(target).addScaledVector(home, fitDistanceRef.current);
    controls.current?.update();
  }, [props.resetSignal]);
  const spin = useRef(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleStart = () => {
    spin.current = false;
    if (idleTimer.current) clearTimeout(idleTimer.current);
  };
  const handleEnd = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      spin.current = true;
    }, 2500);
  };

  return (
    <SceneErrorBoundary name="earth-climate">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: [0, 0.6, 2.9], fov: 42 }}
        onCreated={({ camera }) => {
          cameraRef.current = camera;
        }}
        dpr={stageDpr(lowPower)}
        gl={{ antialias: true }}
      >
        <ambientLight intensity={1.15} />
        <directionalLight position={[5, 3, 5]} intensity={1.1} />
        <Suspense fallback={null}>
          <Earth {...props} spin={spin} />
        </Suspense>
        <CameraFit controls={controls} fitDistanceRef={fitDistanceRef} />
        <OrbitControls
          ref={controls}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.55}
          zoomSpeed={0.55}
          minDistance={1.55}
          maxDistance={MAX_DISTANCE}
          onStart={handleStart}
          onEnd={handleEnd}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
