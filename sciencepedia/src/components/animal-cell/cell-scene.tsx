"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useProgress } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { Loader2 } from "lucide-react";

import { CellModel, type CellBoundsMap, type GroupBounds } from "./cell-model";

/** Vị trí nhà: khớp khung hình đã kiểm chứng khi dựng ảnh thẻ của mô hình. */
const HOME_TARGET = new THREE.Vector3(-0.28, -0.1, 0.3);
const HOME_POSITION = new THREE.Vector3(5.7, 5.0, 8.2);

/**
 * Bay camera tới bào quan được chọn: giữ nguyên hướng nhìn hiện tại, chỉ
 * thay tâm quay và khoảng cách theo kích thước thật của nhóm mesh (đo từ
 * hình học lúc nạp, không phải số đoán). Bay xong thì thả tay — người dùng
 * xoay tự do quanh tâm mới.
 */
function CameraRig({
  focus,
  homeSignal,
  controls,
}: {
  focus: GroupBounds | null;
  homeSignal: number;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  );
  const lastHome = useRef(homeSignal);
  const lastFocus = useRef<GroupBounds | null>(null);

  if (homeSignal !== lastHome.current) {
    lastHome.current = homeSignal;
    goal.current = { pos: HOME_POSITION.clone(), target: HOME_TARGET.clone() };
  }
  if (focus !== lastFocus.current) {
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const dist = THREE.MathUtils.clamp(focus.radius * 3.2, 1.6, 8);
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

/** Lớp phủ tiến độ tải — skeleton theo đúng cam kết giao diện đã duyệt. */
export function CellLoaderOverlay({ label }: { label: string }) {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-[#030817]">
      <div className="w-56 space-y-3">
        <div className="h-3 w-3/4 animate-pulse rounded bg-white/15" />
        <div className="h-3 w-full animate-pulse rounded bg-white/10" />
        <div className="h-3 w-2/3 animate-pulse rounded bg-white/10" />
        <p className="flex items-center gap-2 pt-2 text-sm text-white/60">
          <Loader2 className="size-4 animate-spin" />
          {label} {Math.round(progress)}%
        </p>
      </div>
    </div>
  );
}

export function CellScene({
  url,
  selected,
  autoRotate,
  homeSignal,
  onSelect,
}: {
  url: string;
  selected: string | null;
  autoRotate: boolean;
  homeSignal: number;
  onSelect: (id: string | null) => void;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [bounds, setBounds] = useState<CellBoundsMap>({});

  return (
    <Canvas
      camera={{
        position: HOME_POSITION.toArray(),
        fov: 38,
        near: 0.1,
        far: 120,
      }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={["#030817"]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 7, 3]} intensity={2.2} />
      <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#88aaff" />
      <Suspense fallback={null}>
        <CellModel
          url={url}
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
        minDistance={1.2}
        maxDistance={22}
        target={HOME_TARGET.toArray()}
      />
      <CameraRig
        focus={selected ? (bounds[selected] ?? null) : null}
        homeSignal={homeSignal}
        controls={controls}
      />
    </Canvas>
  );
}
