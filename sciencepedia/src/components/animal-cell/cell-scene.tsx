"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, useProgress } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { Loader2 } from "lucide-react";

import { boxFitDistance, pointsFitDistance } from "@/lib/camera-fit";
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
/** Tốc độ tự xoay thủ công: ~10°/giây — xem ghi chú tương tự ở
 * cell-type-scene.tsx (autoRotate của OrbitControls tính theo số khung
 * hình và bị vòng bay-về đích nuốt mất; đo thật trên production
 * 2026-12-04: mô hình đứng yên hoàn toàn). */
const SPIN_RAD_PER_SEC = 0.1;
const UP_AXIS = new THREE.Vector3(0, 1, 0);

function CameraRig({
  home,
  focus,
  homeSignal,
  spin,
  controls,
}: {
  home: GroupBounds | null;
  focus: GroupBounds | null;
  homeSignal: number;
  spin: boolean;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera, size } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  );
  const lastHome = useRef(homeSignal);
  const lastHomeBounds = useRef<GroupBounds | null>(null);
  const lastFocus = useRef<GroupBounds | null>(null);
  const interacting = useRef(false);
  const attachedTo = useRef<OrbitControlsImpl | null>(null);

  // Người dùng bắt đầu kéo là đích bay bị huỷ ngay và tự xoay tạm dừng —
  // trước đây rig cứ kéo camera về đích trong lúc kéo, tạo cảm giác mô
  // hình "không xoay được" ở những lần kéo đầu tiên.
  if (controls.current && attachedTo.current !== controls.current) {
    attachedTo.current = controls.current;
    const c = controls.current;
    c.addEventListener("start", () => {
      interacting.current = true;
      goal.current = null;
    });
    c.addEventListener("end", () => {
      interacting.current = false;
    });
  }

  // Khớp khung theo hình chiếu thật (đám điểm đỉnh; hộp bao là dự
  // phòng) tại tỉ lệ khung hiện tại, quanh một pivot cho trước.
  const fitFor = (b: GroupBounds, pivot: THREE.Vector3, dir: THREE.Vector3) => {
    const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 38;
    const aspect = size.width / Math.max(size.height, 1);
    return b.points && b.points.length >= 3
      ? pointsFitDistance({ points: b.points, pivot, dir, fovDeg, aspect })
      : boxFitDistance({
          size: b.size,
          center: b.center,
          pivot,
          dir,
          fovDeg,
          aspect,
        });
  };

  // Đích "về nhà": giữ nguyên hướng + tâm ngắm đã duyệt, nhưng khoảng
  // cách lấy max(cự ly nhà cố định, cự ly khớp hình chiếu thật tại tỉ
  // lệ khung hiện tại). Cự ly cố định được căn trên canvas desktop khổ
  // ngang — sang mobile khổ dọc tế bào tràn hai bên (audit 2026-12-08).
  const homeGoal = () => {
    const dir = HOME_POSITION.clone().sub(HOME_TARGET).normalize();
    let dist = HOME_POSITION.distanceTo(HOME_TARGET);
    if (home) {
      dist = Math.max(dist, fitFor(home, HOME_TARGET, dir));
    }
    return {
      pos: HOME_TARGET.clone().add(
        dir.multiplyScalar(THREE.MathUtils.clamp(dist, 3, 40)),
      ),
      target: HOME_TARGET.clone(),
    };
  };

  if (home && home !== lastHomeBounds.current) {
    lastHomeBounds.current = home;
    goal.current = homeGoal();
  }
  if (homeSignal !== lastHome.current) {
    lastHome.current = homeSignal;
    goal.current = homeGoal();
  }
  if (focus !== lastFocus.current) {
    const hadFocus = lastFocus.current !== null;
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const fit = fitFor(focus, focus.center, dir);
      const dist = THREE.MathUtils.clamp(
        Math.max(focus.radius * 3.2, fit),
        1.6,
        40,
      );
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    } else if (hadFocus) {
      // Bỏ chọn một bào quan: bay về khung toàn cảnh mặc định (cùng đích
      // với nút "Về toàn cảnh") — thiếu nhánh này camera đứng yên ở cự
      // ly gần sau khi bỏ chọn (Linh báo 2026-12-04).
      goal.current = homeGoal();
    }
  }

  useFrame((_, delta) => {
    const ctrl = controls.current;
    if (!ctrl) return;
    if (goal.current) {
      const k = 1 - Math.exp(-delta * 3.2);
      camera.position.lerp(goal.current.pos, k);
      ctrl.target.lerp(goal.current.target, k);
      ctrl.update();
      if (camera.position.distanceTo(goal.current.pos) < 0.03) {
        goal.current = null;
      }
      return;
    }
    if (spin && !interacting.current) {
      const offset = camera.position
        .clone()
        .sub(ctrl.target)
        .applyAxisAngle(UP_AXIS, delta * SPIN_RAD_PER_SEC);
      camera.position.copy(ctrl.target).add(offset);
      ctrl.update();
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
        minDistance={1.2}
        maxDistance={40}
        target={HOME_TARGET.toArray()}
      />
      <CameraRig
        home={bounds.__all ?? null}
        focus={selected ? (bounds[selected] ?? null) : null}
        homeSignal={homeSignal}
        spin={autoRotate && !selected}
        controls={controls}
      />
    </Canvas>
  );
}
