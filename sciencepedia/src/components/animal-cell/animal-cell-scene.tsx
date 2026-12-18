"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { detailDpr, useLowPower } from "@/lib/hooks/use-low-power";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  AUTO_ROTATE_RAD_PER_SEC,
  AUTO_ROTATE_RESUME_DELAY_MS,
} from "@/lib/hooks/use-auto-rotate";
import { boxFitDistance, pointsFitDistance } from "@/lib/camera-fit";
import { InvalidateOnRender } from "@/lib/three/invalidate-on-render";
import { SceneLabel } from "@/lib/three/scene-label";
import {
  PartModel,
  type GroupBounds,
  type PartBoundsMap,
} from "@/components/model-viewer/part-model";

/**
 * Cảnh 3D riêng của trang Tế bào động vật (đợt nâng hình Thế giới vi
 * mô 2026-12-18, nhóm B): cùng mô hình montanna + cùng cơ chế chọn
 * phần/khung bao của `PartModel` dùng chung, nhưng sân khấu riêng theo
 * chuẩn Hệ Mặt Trời / Synapse — phản xạ môi trường cục bộ
 * (RoomEnvironment, không tải mạng), rig đèn key/rim/fill mềm, nền
 * gradient khí quyển + sương xa, hạt lơ lửng trong môi trường ngoài
 * bào và nhịp "thở" rất nhẹ của toàn tế bào.
 *
 * Trung thực hình ảnh: hạt nền là trình bày không khí (như sao nền của
 * Hệ Mặt Trời), không phải cấu trúc sinh học; chuyển động thở chỉ là
 * dao động trình bày biên độ <1% — không thêm/bịa bào quan, không đổi
 * tỉ lệ hay vị trí tương đối của các phần trong mô hình gốc. Màng sinh
 * chất để trong mờ nhẹ (0,88) đúng bản chất màng lipid trong mờ, vẫn
 * bấm chọn được như cũ.
 */

const HOME_POSITION: [number, number, number] = [5.7, 5.0, 8.2];
const HOME_TARGET: [number, number, number] = [-0.28, -0.1, 0.3];
const UP_AXIS = new THREE.Vector3(0, 1, 0);

/** Số hạt môi trường ngoài bào — máy yếu thưa hơn (chuẩn lowPower). */
export const CELL_MOTE_COUNT = { full: 240, lowPower: 100 } as const;

/**
 * Bay camera về khung nhà cố định đã kiểm chứng / tới bào quan được
 * chọn — cùng công thức khớp khung theo hình chiếu thật của cảnh dùng
 * chung (`model-scene.tsx`), chỉ giữ nhánh khung nhà cố định của trang
 * này. Tự xoay theo thời gian thật, dừng khi kéo và chờ 4s sau khi
 * thả (DELTA-C3).
 */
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
  const resumeAt = useRef(0);
  const attachedTo = useRef<OrbitControlsImpl | null>(null);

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

  const fitFor = (b: GroupBounds, pivot: THREE.Vector3, dir: THREE.Vector3) => {
    const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 38;
    const aspect = size.width / Math.max(size.height, 1);
    return b.points && b.points.length >= 3
      ? pointsFitDistance({ points: b.points, pivot, dir, fovDeg, aspect })
      : boxFitDistance({ size: b.size, center: b.center, pivot, dir, fovDeg, aspect });
  };

  const homeGoal = () => {
    const target = new THREE.Vector3(...HOME_TARGET);
    const position = new THREE.Vector3(...HOME_POSITION);
    const dir = position.clone().sub(target).normalize();
    let dist = position.distanceTo(target);
    if (home) dist = Math.max(dist, fitFor(home, target, dir));
    return {
      pos: target
        .clone()
        .add(dir.multiplyScalar(THREE.MathUtils.clamp(dist, 3, 40))),
      target,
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
      const dist = THREE.MathUtils.clamp(
        Math.max(focus.radius * 3.2, fitFor(focus, focus.center, dir)),
        1.6,
        40,
      );
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    } else if (hadFocus) {
      goal.current = homeGoal();
    }
  }

  useFrame((state, delta) => {
    const ctrl = controls.current;
    if (!ctrl) return;
    if (goal.current) {
      const k = 1 - Math.exp(-delta * 3.2);
      camera.position.lerp(goal.current.pos, k);
      ctrl.target.lerp(goal.current.target, k);
      ctrl.update();
      if (camera.position.distanceTo(goal.current.pos) < 0.03) {
        goal.current = null;
      } else {
        state.invalidate();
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

/** Nền gradient khí quyển: cầu lớn mặt trong, shader rẻ (1 draw call),
 * quầng teal–tím lệch dưới tâm như ánh sáng xuyên môi trường lỏng. */
function AtmosphereBackdrop() {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec3 vP;
          void main() {
            vP = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vP;
          void main() {
            vec3 d = normalize(vP);
            vec3 base = mix(vec3(0.008, 0.016, 0.045), vec3(0.016, 0.05, 0.09), smoothstep(-0.7, 0.9, d.y));
            float glow = pow(max(0.0, 1.0 - length(d.xy - vec2(0.0, -0.18))), 3.0);
            base += vec3(0.02, 0.09, 0.10) * glow;
            float violet = pow(max(0.0, dot(d, normalize(vec3(-0.6, 0.35, -0.7)))), 4.0);
            base += vec3(0.05, 0.03, 0.10) * violet;
            gl_FragColor = vec4(base, 1.0);
          }
        `,
      }),
    [],
  );
  return (
    <mesh material={material} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[70, 32, 20]} />
    </mesh>
  );
}

/**
 * Hạt lơ lửng trong môi trường ngoài bào — trình bày không khí, không
 * phải cấu trúc sinh học (xem ghi chú đầu tệp). Một `Points` duy nhất
 * (1 draw call), trôi xoay rất chậm quanh tế bào; tắt khi giảm chuyển
 * động.
 */
function MediumMotes({ count, animate }: { count: number; animate: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    // Gieo xác định (không Math.random) để khung hình ổn định giữa các
    // lần render/remount — cùng hạt vàng tỉ lệ như sao nền các cảnh khác.
    let seed = 0x9e3779b9;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    for (let i = 0; i < count; i++) {
      const r = 8.5 + rand() * 8;
      const theta = rand() * Math.PI * 2;
      const y = rand() * 2 - 1;
      const ring = Math.sqrt(Math.max(0, 1 - y * y));
      positions[i * 3] = Math.cos(theta) * ring * r + HOME_TARGET[0];
      positions[i * 3 + 1] = y * r * 0.72 + HOME_TARGET[1];
      positions[i * 3 + 2] = Math.sin(theta) * ring * r + HOME_TARGET[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);

  useFrame((_, delta) => {
    if (!animate || !ref.current) return;
    ref.current.rotation.y += delta * 0.008;
  });

  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        color="#9fd8e8"
        size={0.055}
        sizeAttenuation
        transparent
        opacity={0.45}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/**
 * Nhịp thở trình bày của toàn tế bào: co giãn ±0,6% và trôi dọc ±0,03
 * đơn vị theo chu kỳ ~12s — gợi màng sống động mà không xê dịch tương
 * đối các bào quan. Tắt hẳn khi người dùng giảm chuyển động.
 */
function BreathingGroup({
  animate,
  children,
}: {
  animate: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    if (!animate) {
      g.scale.setScalar(1);
      g.position.y = 0;
      return;
    }
    const t = clock.elapsedTime;
    g.scale.setScalar(1 + Math.sin(t * 0.52) * 0.006);
    g.position.y = Math.sin(t * 0.34) * 0.03;
  });
  return <group ref={ref}>{children}</group>;
}

export function AnimalCellScene({
  url,
  partIds,
  accentById,
  selected,
  selectedLabel,
  autoRotate,
  homeSignal,
  onSelect,
}: {
  url: string;
  partIds: string[];
  accentById: Record<string, string>;
  selected: string | null;
  /** Tên bào quan đang chọn (đã bản địa hoá) cho nhãn neo trong cảnh. */
  selectedLabel: string | null;
  autoRotate: boolean;
  homeSignal: number;
  onSelect: (id: string | null) => void;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const lowPower = useLowPower();
  const reducedMotion = usePrefersReducedMotion();
  const [bounds, setBounds] = useState<PartBoundsMap>({});
  // PERF-10: ngoài viewport/tab ẩn thì dừng; tĩnh + giảm chuyển động
  // thì demand (rig camera tự invalidate khi bay).
  const sceneLoop = useSceneFrameloop(
    reducedMotion && !autoRotate ? "demand" : "always",
  );
  const focusBounds = selected ? (bounds[selected] ?? null) : null;

  return (
    <SceneErrorBoundary name="animal-cell">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: HOME_POSITION, fov: 38, near: 0.1, far: 160 }}
        dpr={detailDpr(lowPower)}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          // Phản xạ môi trường cục bộ như Synapse — bề mặt bào quan
          // hết vẻ nhựa phẳng, không tải mạng.
          const pmrem = new THREE.PMREMGenerator(gl);
          scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
          scene.environmentIntensity = 0.22;
          pmrem.dispose();
        }}
        onPointerMissed={() => onSelect(null)}
      >
        <InvalidateOnRender />
        <fog attach="fog" args={["#050b1c", 20, 52]} />
        <AtmosphereBackdrop />
        {/* Rig đèn mềm: bán cầu nền + key ấm + rim lạnh + fill hồng
            nhẹ từ dưới — chiều sâu như cảnh Synapse/Hệ Mặt Trời. */}
        <hemisphereLight args={["#cfe4ff", "#1c1426", 0.5]} />
        <directionalLight position={[5, 8, 4]} intensity={2.0} color="#fff1e0" />
        <directionalLight position={[-6, 3, -5]} intensity={1.15} color="#7fb0ff" />
        <pointLight position={[-4, -3.5, 5]} intensity={26} color="#ffd9c2" />
        <MediumMotes
          count={lowPower ? CELL_MOTE_COUNT.lowPower : CELL_MOTE_COUNT.full}
          animate={!reducedMotion}
        />
        <Suspense fallback={null}>
          <BreathingGroup animate={!reducedMotion}>
            <PartModel
              url={url}
              partIds={partIds}
              accentById={accentById}
              selected={selected}
              onSelect={onSelect}
              onBounds={setBounds}
              partOpacity={{ membrane: 0.88 }}
            />
          </BreathingGroup>
        </Suspense>
        {selected && selectedLabel && focusBounds && (
          <SceneLabel
            position={[
              focusBounds.center.x,
              focusBounds.center.y + focusBounds.radius * 0.72 + 0.35,
              focusBounds.center.z,
            ]}
            zIndexRange={[30, 0]}
          >
            <span className="pointer-events-none flex items-center gap-1.5 rounded-full border border-white/25 bg-stage-bg/75 px-3 py-1 text-xs font-semibold whitespace-nowrap text-white shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-glass">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: accentById[selected] ?? "#fff" }}
              />
              {selectedLabel}
            </span>
          </SceneLabel>
        )}
        <OrbitControls
          ref={controls}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={1.2}
          maxDistance={40}
          target={HOME_TARGET}
        />
        <CameraRig
          home={bounds.__all ?? null}
          focus={focusBounds}
          homeSignal={homeSignal}
          spin={autoRotate && !selected}
          controls={controls}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
