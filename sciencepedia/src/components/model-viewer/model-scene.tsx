"use client";

import { Suspense, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { detailDpr, useLowPower } from "@/lib/hooks/use-low-power";
import {
  AUTO_ROTATE_RAD_PER_SEC,
  AUTO_ROTATE_RESUME_DELAY_MS,
} from "@/lib/hooks/use-auto-rotate";
import { Html, Line, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { boxFitDistance, pointsFitDistance } from "@/lib/camera-fit";
import {
  particleCount,
  resolveAccent,
  resolveEnvIntensity,
  resolveMotion,
  type ModelPresentation,
} from "./presentation";
import {
  AmbientParticles,
  applyRendererGrade,
  GentleMotion,
  LightingRig,
  MicroBackdrop,
  SceneEnvironment,
} from "./scene-kit";
import {
  PartModel,
  type GroupBounds,
  type PartBoundsMap,
  type SurfaceMarkersConfig,
} from "./part-model";

/** Hướng nhìn nhà khi khung nhà tính từ hộp bao: khớp góc đã kiểm chứng
 * khi render ảnh thẻ của các mô hình tế bào. */
const HOME_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();

/** Tự xoay thủ công theo thời gian thật (autoRotate của OrbitControls tính
 * theo SỐ KHUNG HÌNH chứ không theo thời gian, lại bị vòng bay-về đích
 * nuốt mất; đo thật trên production 2026-12-04: mô hình đứng yên hoàn
 * toàn). Tốc độ: AUTO_ROTATE_RAD_PER_SEC dùng chung. */
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * Cách khớp khung của một trang mô hình — điểm khác biệt duy nhất giữa
 * các trang dùng chung cảnh này:
 *
 * - Trang Tế bào động vật có khung nhà CỐ ĐỊNH đã kiểm chứng
 *   (`homeView`): đích nhà giữ nguyên hướng + tâm đó, khoảng cách lấy
 *   max(cự ly cố định, cự ly khớp hình chiếu thật) rồi kẹp `homeClamp`.
 * - Các trang loại tế bào không có `homeView`: khung nhà tính từ hộp
 *   bao thật của mô hình (hệ số theo độ thuôn dài, kẹp `homeClamp`).
 *
 * `focusClamp` kẹp khoảng cách khi bay tới phần được chọn; `camera` và
 * `controls` truyền thẳng xuống Canvas/OrbitControls.
 */
export type ModelFraming = {
  homeView?: {
    position: [number, number, number];
    target: [number, number, number];
  };
  focusClamp: [number, number];
  homeClamp: [number, number];
  camera: {
    position: [number, number, number];
    fov: number;
    near: number;
    far: number;
  };
  controls: {
    minDistance: number;
    maxDistance: number;
    target?: [number, number, number];
  };
};

/**
 * Bay camera tới phần được chọn: giữ nguyên hướng nhìn hiện tại, chỉ thay
 * tâm quay và khoảng cách theo kích thước thật của nhóm mesh (đo từ hình
 * học lúc nạp, không phải số đoán). Bay xong thì thả tay — người dùng xoay
 * tự do quanh tâm mới. Bỏ chọn thì bay về khung nhà.
 */
function CameraRig({
  home,
  focus,
  homeSignal,
  spin,
  controls,
  framing,
}: {
  home: GroupBounds | null;
  focus: GroupBounds | null;
  homeSignal: number;
  spin: boolean;
  controls: React.RefObject<OrbitControlsImpl | null>;
  framing: ModelFraming;
}) {
  const { camera, size } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  );
  const lastHome = useRef(homeSignal);
  const lastHomeBounds = useRef<GroupBounds | null>(null);
  const lastFocus = useRef<GroupBounds | null>(null);
  const interacting = useRef(false);
  // DELTA-C3: thả tay ra không quay lại ngay — chờ 4s rảnh để người
  // xem kịp ngắm góc vừa kéo tới (trước đây quay tiếp tức thì, nhãn
  // đi lạc khỏi chỗ vừa đặt).
  const resumeAt = useRef(0);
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
      resumeAt.current = performance.now() + AUTO_ROTATE_RESUME_DELAY_MS;
    });
  }

  // Khớp khung theo hình chiếu thật (đám điểm đỉnh; hộp bao là dự
  // phòng) tại tỉ lệ khung hiện tại, quanh một pivot cho trước. Hệ số
  // cầu bao cũ được tinh chỉnh trên canvas desktop khổ ngang; sang
  // mobile khổ dọc nó cắt mô hình ở hai bên (audit 2026-12-08). Chỉ lấy
  // max() với khung đã duyệt — không bao giờ lại gần hơn, chỉ lùi thêm
  // khi mô hình thật sự không lọt khung.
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

  // Đích "về nhà" theo kiểu khớp khung của trang; null khi chưa có hộp
  // bao mà trang lại cần hộp bao để tính khung.
  const homeGoal = (): { pos: THREE.Vector3; target: THREE.Vector3 } | null => {
    const [minD, maxD] = framing.homeClamp;
    if (framing.homeView) {
      const target = new THREE.Vector3(...framing.homeView.target);
      const position = new THREE.Vector3(...framing.homeView.position);
      const dir = position.clone().sub(target).normalize();
      let dist = position.distanceTo(target);
      if (home) {
        dist = Math.max(dist, fitFor(home, target, dir));
      }
      return {
        pos: target
          .clone()
          .add(dir.multiplyScalar(THREE.MathUtils.clamp(dist, minD, maxD))),
        target,
      };
    }
    if (!home) return null;
    // Mô hình thuôn dài (elongation > 4, vd tinh trùng) gần như lấp đầy
    // đường kính cầu bao khi nằm chéo — hệ số 2.05 sẽ cắt mất đầu đuôi
    // (QA preview tinh trùng 2026-12-04: chót đuôi bị cắt ở mép phải).
    // Các mô hình này lùi về hệ số vừa khít cầu bao; mô hình gọn giữ
    // nguyên khung hình đã duyệt.
    const factor = (home.elongation ?? 1) > 4 ? 3.1 : 2.05;
    const heuristic = THREE.MathUtils.clamp(home.radius * factor, 3.5, 30);
    const dist = THREE.MathUtils.clamp(
      Math.max(heuristic, fitFor(home, home.center, HOME_DIR)),
      minD,
      maxD,
    );
    return {
      pos: home.center.clone().add(HOME_DIR.clone().multiplyScalar(dist)),
      target: home.center.clone(),
    };
  };

  if (home && home !== lastHomeBounds.current) {
    lastHomeBounds.current = home;
    const g = homeGoal();
    if (g) goal.current = g;
  }
  if (homeSignal !== lastHome.current) {
    lastHome.current = homeSignal;
    const g = homeGoal();
    if (g) goal.current = g;
  }
  if (focus !== lastFocus.current) {
    const hadFocus = lastFocus.current !== null;
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const dist = THREE.MathUtils.clamp(
        Math.max(focus.radius * 3.2, fitFor(focus, focus.center, dir)),
        framing.focusClamp[0],
        framing.focusClamp[1],
      );
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    } else if (hadFocus) {
      // Bỏ chọn một phần: bay về khung toàn cảnh mặc định (cùng đích với
      // nút "Về toàn cảnh") — thiếu nhánh này camera đứng yên ở cự ly
      // gần sau khi bỏ chọn (Linh báo 2026-12-04).
      const g = homeGoal();
      if (g) goal.current = g;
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
    if (spin && !interacting.current && performance.now() >= resumeAt.current) {
      const offset = camera.position
        .clone()
        .sub(ctrl.target)
        .applyAxisAngle(UP_AXIS, delta * AUTO_ROTATE_RAD_PER_SEC);
      camera.position.copy(ctrl.target).add(offset);
      ctrl.update();
    }
  });
  return null;
}

/**
 * Nhãn minh họa trỏ thẳng vào bộ phận (Linh 2026-12-22, ATP
 * synthase): mỗi phần chính một nhãn nhỏ đặt ngoài mô hình theo
 * hướng từ tâm, đường chỉ mảnh chạm tâm hộp bao của phần. Vỏ
 * membrane/cytoplasm không nhãn mặc định — hộp bao của chúng là cả
 * mô hình, đường chỉ sẽ trỏ vào giữa không nói lên điều gì. Chọn
 * một phần thì chỉ nhãn phần đó hiện. Tối đa 7 nhãn để không che
 * mô hình; tên phần lấy từ registry (song ngữ ở trang).
 */
const LABEL_EXCLUDE = new Set(["membrane", "cytoplasm", "cell"]);

function PartLabels({
  bounds,
  partLabels,
  selected,
}: {
  bounds: PartBoundsMap;
  partLabels: Record<string, string>;
  selected: string | null;
}) {
  const all = bounds.__all;
  if (!all) return null;
  const ids = (selected ? [selected] : Object.keys(partLabels))
    .filter((id) => bounds[id] && partLabels[id])
    .filter((id) => selected || !LABEL_EXCLUDE.has(id))
    .slice(0, 7);
  return (
    <group>
      {ids.map((id) => {
        const b = bounds[id]!;
        const dir = b.center.clone().sub(all.center);
        if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
        dir.normalize();
        const labelPos = b.center
          .clone()
          .add(dir.multiplyScalar(b.radius + 0.7))
          .add(new THREE.Vector3(0, 0.35, 0));
        return (
          <group key={id}>
            <Line
              points={[b.center, labelPos]}
              color="#ffffff"
              transparent
              opacity={0.55}
              lineWidth={1}
            />
            <Html position={labelPos} center zIndexRange={[20, 0]}>
              <span className="pointer-events-none rounded-full border border-white/25 bg-black/60 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white/90">
                {partLabels[id]}
              </span>
            </Html>
          </group>
        );
      })}
    </group>
  );
}

/**
 * Cảnh 3D dùng chung cho mọi trang mô hình tách phần (Tế bào động vật +
 * các loại tế bào): nền, ánh sáng, điều khiển và rig camera là một; chỉ
 * `framing` khác nhau theo trang.
 */
export function ModelScene({
  url,
  partIds,
  accentById,
  selected,
  autoRotate,
  homeSignal,
  onSelect,
  modelRotationY,
  framing,
  surfaceMarkers,
  activeMarkerPartIds,
  partOpacity,
  selectablePartIds,
  presentation,
  partLabels,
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
  framing: ModelFraming;
  /** Dấu trình bày trên bề mặt (thụ thể lympho) — chuyển xuống PartModel. */
  surfaceMarkers?: SurfaceMarkersConfig;
  /** Nhóm dấu đang hiện theo chế độ — chuyển xuống PartModel. */
  activeMarkerPartIds?: string[];
  /** Độ mờ ghi đè theo phần — chuyển xuống PartModel. */
  partOpacity?: Record<string, number>;
  /** Phần bấm chọn được lúc này — chuyển xuống PartModel. */
  selectablePartIds?: string[];
  /** Trình bày theo nhóm mô hình (chuyển động thở/Brown, màu accent,
   *  cường độ môi trường) — mọi trường tuỳ chọn, mặc định an toàn;
   *  xem `presentation.ts` để nhóm registry khai cho phân tử/vi sinh. */
  presentation?: ModelPresentation;
  /** Tên hiển thị theo partId cho nhãn trỏ vào bộ phận; bỏ trống
   * thì không nhãn (trang tự có chú thích riêng). */
  partLabels?: Record<string, string>;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const lowPower = useLowPower();
  // PERF-10: ngoài viewport/tab ẩn thì dừng vòng lặp render.
  const sceneLoop = useSceneFrameloop();
  const [bounds, setBounds] = useState<PartBoundsMap>({});

  return (
    <SceneErrorBoundary name="model-viewer">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        resize={{ offsetSize: true }}
        camera={{
          position: framing.camera.position,
          fov: framing.camera.fov,
          near: framing.camera.near,
          far: framing.camera.far,
        }}
        dpr={detailDpr(lowPower)}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => applyRendererGrade(gl)}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={["#030817"]} />
        <MicroBackdrop accent={resolveAccent(presentation)} />
        <SceneEnvironment intensity={resolveEnvIntensity(presentation)} />
        <LightingRig />
        <AmbientParticles count={particleCount("detail", lowPower)} />
        <Suspense fallback={null}>
          <GentleMotion
            kind={resolveMotion(presentation)}
            active={autoRotate && !selected}
          >
            <PartModel
              url={url}
              partIds={partIds}
              accentById={accentById}
              selected={selected}
              onSelect={onSelect}
              onBounds={setBounds}
              modelRotationY={modelRotationY}
              surfaceMarkers={surfaceMarkers}
              activeMarkerPartIds={activeMarkerPartIds}
              partOpacity={partOpacity}
              selectablePartIds={selectablePartIds}
            />
          </GentleMotion>
        </Suspense>
        {partLabels ? (
          <PartLabels
            bounds={bounds}
            partLabels={partLabels}
            selected={selected}
          />
        ) : null}
        <OrbitControls
          ref={controls}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.85}
          zoomSpeed={0.9}
          panSpeed={0.8}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          minDistance={framing.controls.minDistance}
          maxDistance={framing.controls.maxDistance}
          target={framing.controls.target}
        />
        <CameraRig
          home={bounds.__all ?? null}
          focus={selected ? (bounds[selected] ?? null) : null}
          homeSignal={homeSignal}
          spin={autoRotate && !selected}
          controls={controls}
          framing={framing}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
