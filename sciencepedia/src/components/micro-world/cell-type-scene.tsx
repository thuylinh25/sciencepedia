"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { boxFitDistance, pointsFitDistance } from "@/lib/camera-fit";
import { PartModel, type GroupBounds, type PartBoundsMap } from "./part-model";

/** Hướng nhìn nhà: khớp góc đã kiểm chứng khi render ảnh thẻ của mô hình. */
const HOME_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

/**
 * Camera tự khớp khung theo kích thước THẬT của mô hình (đo từ hình học lúc
 * nạp): các mô hình tế bào người đã được chuẩn hoá về tâm gốc toạ độ và cạnh
 * dài nhất = 8, nhưng tỉ lệ các trục khác nhau hẳn (sợi cơ nằm dài, hồng
 * cầu dẹt), nên vị trí nhà tính từ bán kính bao thay vì số cứng.
 */
/** Tốc độ tự xoay thủ công: ~10°/giây — đủ chậm để ngắm, đủ nhanh để
 * nhận ra ngay là mô hình đang xoay (bản cũ dùng autoRotate của
 * OrbitControls: tốc độ tính theo SỐ KHUNG HÌNH chứ không theo thời
 * gian, lại bị vòng bay-về-nhà nuốt mất khi đích chưa xoá — đo thật trên
 * production 2026-12-04: đứng yên hoàn toàn sau 40 giây). */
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

  // Người dùng bắt đầu kéo là đích bay bị huỷ ngay và tự xoay tạm dừng:
  // trước đây rig cứ kéo camera về đích trong lúc người dùng kéo, tạo
  // cảm giác mô hình "không xoay được" ở những lần kéo đầu tiên.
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

  // Khoảng cách khớp khung theo hình chiếu thật tại tỉ lệ khung hiện
  // tại. Hệ số cầu bao bên dưới được tinh chỉnh trên canvas desktop khổ
  // ngang; sang canvas mobile khổ dọc nó cắt mô hình ở hai bên (audit
  // 2026-12-08: 27/27 trang tràn khung). Chỉ lấy max() — không bao giờ
  // lại gần hơn khung hình đã duyệt, chỉ lùi thêm khi mô hình thật sự
  // không lọt khung. Ưu tiên đám điểm đỉnh (hình chiếu thật); hộp bao
  // phồng ở góc rỗng nên chỉ là dự phòng.
  const fitFor = (b: GroupBounds, dir: THREE.Vector3) => {
    const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 38;
    const aspect = size.width / Math.max(size.height, 1);
    return b.points && b.points.length >= 3
      ? pointsFitDistance({
          points: b.points,
          pivot: b.center,
          dir,
          fovDeg,
          aspect,
        })
      : boxFitDistance({
          size: b.size,
          center: b.center,
          pivot: b.center,
          dir,
          fovDeg,
          aspect,
        });
  };

  const flyHome = (h: GroupBounds) => {
    // Mô hình thuôn dài (elongation > 4, vd tinh trùng) gần như lấp đầy
    // đường kính cầu bao khi nằm chéo — hệ số 2.05 sẽ cắt mất đầu đuôi
    // (QA preview tinh trùng 2026-12-04: chót đuôi bị cắt ở mép phải).
    // Các mô hình này lùi về hệ số vừa khít cầu bao; mô hình gọn giữ
    // nguyên khung hình đã duyệt.
    const factor = (h.elongation ?? 1) > 4 ? 3.1 : 2.05;
    const heuristic = THREE.MathUtils.clamp(h.radius * factor, 3.5, 30);
    const dist = THREE.MathUtils.clamp(
      Math.max(heuristic, fitFor(h, HOME_DIR)),
      3.5,
      44,
    );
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
    const hadFocus = lastFocus.current !== null;
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const dist = THREE.MathUtils.clamp(
        Math.max(focus.radius * 3.2, fitFor(focus, dir)),
        1.2,
        44,
      );
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    } else if (hadFocus && home) {
      // Bỏ chọn một phần: bay về khung toàn cảnh mặc định. Thiếu nhánh
      // này, camera đứng yên ở cự ly gần của phần vừa chọn (Linh báo
      // 2026-12-04 trên trang tế bào trứng: bỏ chọn xong mô hình vẫn to,
      // không về kích thước ban đầu).
      flyHome(home);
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

export function CellTypeScene({
  url,
  partIds,
  accentById,
  selected,
  autoRotate,
  homeSignal,
  onSelect,
  modelRotationY,
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  autoRotate: boolean;
  homeSignal: number;
  onSelect: (id: string | null) => void;
  /** Xoay Y ban đầu (rad) của mô hình — xem `detailAngle` trong registry hub */
  modelRotationY?: number;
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
          modelRotationY={modelRotationY}
        />
      </Suspense>
      <OrbitControls
        ref={controls}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={1}
        maxDistance={44}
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
