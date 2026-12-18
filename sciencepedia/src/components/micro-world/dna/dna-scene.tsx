"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { detailDpr, useLowPower } from "@/lib/hooks/use-low-power";
import {
  AUTO_ROTATE_RAD_PER_SEC,
  AUTO_ROTATE_RESUME_DELAY_MS,
} from "@/lib/hooks/use-auto-rotate";
import { Html, OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

import { boxFitDistance, pointsFitDistance } from "@/lib/camera-fit";
import { InvalidateOnRender } from "@/lib/three/invalidate-on-render";
import { assetUrl } from "@/lib/asset";
import { modelAssetKey } from "@/lib/glb-assets";
import {
  HOTSPOTS,
  INTRO_STEPS,
  type DnaFocus,
  type Hotspot,
} from "@/lib/cell/dna-experience";
import type {
  GroupBounds,
  PartBoundsMap,
} from "@/components/model-viewer/part-model";
import { DnaModel } from "./dna-model";

const HOME_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
const UP_AXIS = new THREE.Vector3(0, 1, 0);

const INTRO_MODEL_URLS = {
  cell: assetUrl(modelAssetKey("animal-cell")),
  nucleosome: assetUrl(modelAssetKey("nucleosome")),
  dna: assetUrl(modelAssetKey("dna")),
} as const;

/** Bộ máy bay camera mở rộng từ cell-type-scene: ngoài bay-về-nhà và
 * bay-tới-focus còn có góc nhìn đặt sẵn (hướng tùy ý) và cú “lặn” khám phá
 * (bay gần vào theo tín hiệu). */
function CameraRig({
  home,
  focus,
  focusDistScale = 1,
  homeSignal,
  preset,
  exploreSignal,
  spin,
  controls,
}: {
  home: GroupBounds | null;
  focus: GroupBounds | null;
  /** Hệ số nới khoảng cách bay-tới-focus: focus càng nhỏ (một base) càng
   * phải lùi xa hơn hệ số chung, nếu không camera dí sát mất ngữ cảnh. */
  focusDistScale?: number;
  homeSignal: number;
  preset: { dir: [number, number, number]; nonce: number } | null;
  exploreSignal: number;
  spin: boolean;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera, size } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const lastHome = useRef(homeSignal);
  const lastHomeBounds = useRef<GroupBounds | null>(null);
  const lastFocus = useRef<GroupBounds | null>(null);
  const lastPreset = useRef(0);
  const lastExplore = useRef(exploreSignal);
  const homeDist = useRef(12);
  const interacting = useRef(false);
  // DELTA-C3: thả tay ra không quay lại ngay — chờ 4s rảnh để người
  // xem kịp ngắm góc vừa kéo tới (trước đây quay tiếp tức thì, nhãn
  // đi lạc khỏi chỗ vừa đặt).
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

  const fitFor = (b: GroupBounds, dir: THREE.Vector3) => {
    const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 38;
    const aspect = size.width / Math.max(size.height, 1);
    return b.points && b.points.length >= 3
      ? pointsFitDistance({ points: b.points, pivot: b.center, dir, fovDeg, aspect })
      : boxFitDistance({ size: b.size, center: b.center, pivot: b.center, dir, fovDeg, aspect });
  };

  const flyHome = (h: GroupBounds) => {
    const factor = (h.elongation ?? 1) > 4 ? 3.1 : 2.05;
    const heuristic = THREE.MathUtils.clamp(h.radius * factor, 3.5, 30);
    const dist = THREE.MathUtils.clamp(Math.max(heuristic, fitFor(h, HOME_DIR)), 3.5, 44);
    homeDist.current = dist;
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
  if (preset && preset.nonce !== lastPreset.current) {
    lastPreset.current = preset.nonce;
    if (home) {
      const dir = new THREE.Vector3(...preset.dir);
      const dist = Math.max(homeDist.current, fitFor(home, dir));
      goal.current = {
        pos: home.center.clone().add(dir.multiplyScalar(dist)),
        target: home.center.clone(),
      };
    }
  }
  if (exploreSignal !== lastExplore.current) {
    lastExplore.current = exploreSignal;
    if (home) {
      goal.current = {
        pos: home.center.clone().add(HOME_DIR.clone().multiplyScalar(homeDist.current * 0.52)),
        target: home.center.clone(),
      };
    }
  }
  if (focus !== lastFocus.current) {
    const hadFocus = lastFocus.current !== null;
    lastFocus.current = focus;
    if (focus) {
      const dir = camera.position.clone().sub(focus.center).normalize();
      const dist = THREE.MathUtils.clamp(
        Math.max(focus.radius * 3.2, fitFor(focus, dir)) * focusDistScale,
        1.2,
        44,
      );
      goal.current = {
        pos: focus.center.clone().add(dir.multiplyScalar(dist)),
        target: focus.center.clone(),
      };
    } else if (hadFocus && home) {
      flyHome(home);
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
        // P2-7 demand: còn đang bay tới đích thì xin khung tiếp theo.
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

/** Mô hình “khách” của intro (tế bào động vật, nucleosome): chỉ cần nạp,
 * đo khung bao toàn thể + node được chỉ tên (vd `nucleus`) để camera bay
 * tới; không tương tác. */
function IntroModel({
  url,
  focusNode,
  onBounds,
}: {
  url: string;
  focusNode?: string;
  onBounds: (bounds: PartBoundsMap) => void;
}) {
  const gltf = useLoader(GLTFLoader, url, (loader) => {
    loader.setMeshoptDecoder(MeshoptDecoder);
  });
  const scene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const bounds: PartBoundsMap = {};
    const all = new THREE.Box3().setFromObject(root);
    const allSize = all.getSize(new THREE.Vector3());
    const dims = [allSize.x, allSize.y, allSize.z].sort((a, b) => b - a);
    bounds.__all = {
      center: all.getCenter(new THREE.Vector3()),
      radius: allSize.length() / 2,
      size: allSize.clone(),
      elongation: dims[1] > 0 ? dims[0] / dims[1] : 1,
    };
    if (focusNode) {
      const node = root.getObjectByName(focusNode);
      if (node) {
        const box = new THREE.Box3().setFromObject(node);
        const s = box.getSize(new THREE.Vector3());
        bounds[focusNode] = {
          center: box.getCenter(new THREE.Vector3()),
          radius: Math.max(s.length() / 2, 0.35),
          size: s,
        };
      }
    }
    queueMicrotask(() => onBounds(bounds));
    return root;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gltf]);
  return <primitive object={scene} />;
}

function HotspotMarker({
  hotspot,
  index,
  bounds,
  labelsOn,
  active,
  locale,
  onSelect,
}: {
  hotspot: Hotspot;
  index: number;
  bounds: GroupBounds;
  labelsOn: boolean;
  active: boolean;
  locale: string;
  onSelect: (h: Hotspot) => void;
}) {
  return (
    <Html position={bounds.center} center zIndexRange={[30, 0]} wrapperClass="dna-hotspot-wrap">
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          // Chặn sự kiện nổi lên gốc sự kiện của R3F: nếu không, cú bấm vào
          // chấm neo sẽ bị R3F đọc thành bấm-trúng-mesh ở phía sau (hoặc
          // pointer-missed) và ghi đè/xoá lựa chọn của chính hotspot này.
          e.stopPropagation();
          onSelect(hotspot);
        }}
        aria-label={locale === "en" ? hotspot.title.en : hotspot.title.vi}
        className={
          "flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border backdrop-blur-glass transition-all " +
          (active
            ? "border-amber-300 bg-amber-400/90 text-stage-bg shadow-[0_0_18px_rgba(251,191,36,0.55)]"
            : "border-white/40 bg-stage-bg/70 text-white hover:border-amber-200 hover:bg-stage-panel/85")
        }
        style={{ padding: labelsOn ? "6px 12px 6px 6px" : "6px" }}
      >
        <span
          className={
            "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold " +
            (active ? "bg-stage-bg text-amber-300" : "bg-amber-400 text-stage-bg")
          }
        >
          {index + 1}
        </span>
        {labelsOn && (
          <span className="pr-1 text-xs font-medium whitespace-nowrap">
            {locale === "en" ? hotspot.title.en : hotspot.title.vi}
          </span>
        )}
      </button>
    </Html>
  );
}

export function DnaScene({
  mode,
  introStep,
  dnaUrl,
  focus,
  focusKey,
  showBases,
  showBackbone,
  showHbonds,
  autoRotate,
  homeSignal,
  preset,
  exploreSignal,
  started,
  labelsOn,
  activeHotspotId,
  locale,
  onPickMesh,
  onClearFocus,
  onHotspot,
  onIntroReady,
}: {
  mode: "main" | "intro";
  introStep: number;
  dnaUrl: string;
  focus: DnaFocus | null;
  focusKey: string | null;
  showBases: boolean;
  showBackbone: boolean;
  showHbonds: boolean;
  autoRotate: boolean;
  homeSignal: number;
  preset: { dir: [number, number, number]; nonce: number } | null;
  exploreSignal: number;
  started: boolean;
  labelsOn: boolean;
  activeHotspotId: string | null;
  locale: string;
  onPickMesh: (key: string) => void;
  onClearFocus: () => void;
  onHotspot: (h: Hotspot) => void;
  /** Intro: gọi khi mô hình của nhịp hiện tại đã nạp xong (đã có bounds) —
   * nhịp chỉ bắt đầu tính giờ từ lúc này, để chú thích không chạy trước
   * hình trên máy/mạng chậm. */
  onIntroReady?: () => void;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const lowPower = useLowPower();
  const [bounds, setBounds] = useState<PartBoundsMap>({});

  // Nạp trước cả 3 mô hình intro ngay khi intro bắt đầu — các nhịp sau
  // không phải chờ tải nữa.
  useEffect(() => {
    if (mode !== "intro") return;
    for (const u of [INTRO_MODEL_URLS.cell, INTRO_MODEL_URLS.nucleosome, dnaUrl]) {
      useLoader.preload(GLTFLoader, u, (loader) => {
        (loader as GLTFLoader).setMeshoptDecoder(MeshoptDecoder);
      });
    }
  }, [mode, dnaUrl]);

  // PERF-10: nhịp nền như cũ (demand khi tĩnh), ngoài viewport/tab ẩn thì never.
  const sceneLoop = useSceneFrameloop(
    mode === "main" && !(autoRotate && !focus) ? "demand" : "always",
  );
  const step = INTRO_STEPS[introStep] ?? INTRO_STEPS[0];
  const introFocus =
    mode === "intro" && step.focusNode ? (bounds[step.focusNode] ?? null) : null;
  const mainFocus = focus && focusKey ? (bounds[focusKey] ?? null) : null;

  return (
    <SceneErrorBoundary name="dna">
      <Canvas
        /* P2-7: cảnh chính không tự xoay (tắt xoay hoặc đang focus)
           thì demand; intro điện ảnh luôn always. Rig camera tự
           invalidate trong lúc bay tới đích (xem CameraRig). */
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: [9, 6.5, 11.5], fov: 38, near: 0.1, far: 160 }}
        dpr={detailDpr(lowPower)}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl }) => {
          // ACES mặc định R3F; phơi sáng 1,12 như Hệ Mặt Trời/Ngân Hà
          // để vùng sáng trung không bị nén xám (đợt nét 2026-12-17).
          gl.toneMappingExposure = 1.12;
        }}
        onPointerMissed={() => {
          if (mode === "main") onClearFocus();
        }}
      >
        <InvalidateOnRender />
        <color attach="background" args={["#030817"]} />
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 7, 3]} intensity={2.2} />
        <directionalLight position={[-5, 3, -4]} intensity={0.9} color="#88aaff" />
        <Suspense fallback={null}>
          {mode === "intro" ? (
            <IntroModel
              key={`${step.model}-${step.focusNode ?? ""}`}
              url={step.model === "dna" ? dnaUrl : INTRO_MODEL_URLS[step.model]}
              focusNode={step.focusNode}
              onBounds={(b) => {
                setBounds(b);
                onIntroReady?.();
              }}
            />
          ) : (
            <>
              <DnaModel
                url={dnaUrl}
                focus={focus}
                showBases={showBases}
                showBackbone={showBackbone}
                showHbonds={showHbonds}
                onPickMesh={onPickMesh}
                onBounds={setBounds}
              />
              {started &&
                HOTSPOTS.map((h, i) => {
                  const b = bounds[h.anchorKey];
                  if (!b) return null;
                  return (
                    <HotspotMarker
                      key={h.id}
                      hotspot={h}
                      index={i}
                      bounds={b}
                      labelsOn={labelsOn}
                      active={activeHotspotId === h.id}
                      locale={locale}
                      onSelect={onHotspot}
                    />
                  );
                })}
            </>
          )}
        </Suspense>
        <OrbitControls
          ref={controls}
          makeDefault
          enableDamping
          dampingFactor={0.08}
          minDistance={1}
          maxDistance={44}
          enabled={mode === "main"}
        />
        <CameraRig
          home={bounds.__all ?? null}
          focus={mode === "intro" ? introFocus : mainFocus}
          focusDistScale={
            focus?.kind === "base" ? 1.9 : focus?.kind === "pair" ? 1.4 : 1
          }
          homeSignal={homeSignal}
          preset={mode === "main" ? preset : null}
          exploreSignal={exploreSignal}
          spin={autoRotate && !focus && mode === "main"}
          controls={controls}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
