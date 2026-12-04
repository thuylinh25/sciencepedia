"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { PartModel, type GroupBounds, type PartBoundsMap } from "./part-model";

/** Hướng nhìn nhà: khớp góc đã kiểm chứng khi render ảnh thẻ của mô hình. */
const HOME_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

/**
 * Camera tự khớp khung theo kích thước THẬT của mô hình (đo từ hình học lúc
 * nạp): các mô hình tế bào người đã được chuẩn hoá về tâm gốc toạ độ và cạnh
 * dài nhất = 8, nhưng tỉ lệ các trục khác nhau hẳn (sợi cơ nằm dài, hồng
 * cầu dẹt), nên vị trí nhà tính từ bán kính bao thay vì số cứng.
 */
function CameraRig({
  home,
  focus,
  homeSignal,
  controls,
}: {
  home: GroupBounds | null;
  focus: GroupBounds | null;
  homeSignal: number;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  );
  const lastHome = useRef(homeSignal);
  const lastHomeBounds = useRef<GroupBounds | null>(null);
  const lastFocus = useRef<GroupBounds | null>(null);

  const flyHome = (h: GroupBounds) => {
    // Mô hình thuôn dài (elongation > 4, vd tinh trùng) gần như lấp đầy
    // đường kính cầu bao khi nằm chéo — hệ số 2.05 sẽ cắt mất đầu đuôi
    // (QA preview tinh trùng 2026-12-04: chót đuôi bị cắt ở mép phải).
    // Các mô hình này lùi về hệ số vừa khít cầu bao; mô hình gọn giữ
    // nguyên khung hình đã duyệt.
    const factor = (h.elongation ?? 1) > 4 ? 3.1 : 2.05;
    const dist = THREE.MathUtils.clamp(h.radius * factor, 3.5, 30);
    goal.current = {
      pos: h.center.clone().add(HOME_DIR.clone().multiplyScalar(dist)),
      target: h.center.clone(),
    };
  };

  if (home && home !== lastHomeBounds.current) {
    lastHomeBounds.current = home;
    flyHome(home);
  }
  if (homeSignal !== lastHome.current) {
    lastHome.current = homeSignal;
    if (home) flyHome(home);
  }
  if (focus !== lastFocus.current) {
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const dist = THREE.MathUtils.clamp(focus.radius * 3.2, 1.2, 10);
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    }
  }

  useFrame((_, delta) => {
    const ctrl = controls.current;
    if (!ctrl || !goal.current) return;
    const k = 1 - Math.exp(-delta * 3.2);
    camera.position.lerp(goal.current.pos, k);
    ctrl.target.lerp(goal.current.target, k);
    ctrl.update();
    if (camera.position.distanceTo(goal.current.pos) < 0.03) {
      goal.current = null;
    }
  });
  return null;
}

export function CellTypeScene({
  url,
  partIds,
  accentById,
  selected,
  autoRotate,
  homeSignal,
  onSelect,
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  autoRotate: boolean;
  homeSignal: number;
  onSelect: (id: string | null) => void;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [bounds, setBounds] = useState<PartBoundsMap>({});

  return (
    <Canvas
      camera={{ position: [9, 6.5, 11.5], fov: 38, near: 0.1, far: 160 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={["#030817"]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 7, 3]} intensity={2.2} />
      <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#88aaff" />
      <Suspense fallback={null}>
        <PartModel
          url={url}
          partIds={partIds}
          accentById={accentById}
          selected={selected}
          onSelect={onSelect}
          onBounds={setBounds}
        />
      </Suspense>
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        autoRotate={autoRotate && !selected}
        autoRotateSpeed={0.7}
        minDistance={1}
        maxDistance={34}
      />
      <CameraRig
        home={bounds.__all ?? null}
        focus={selected ? (bounds[selected] ?? null) : null}
        homeSignal={homeSignal}
        controls={controls}
      />
    </Canvas>
  );
}
