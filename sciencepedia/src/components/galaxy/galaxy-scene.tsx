"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { OrbitControls, Stars } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { createSmoothDelta } from "@/lib/three/smooth-delta";
import { SceneLabel } from "@/lib/three/scene-label";
import {
  fitGalaxyFraming,
  GALAXY_COMPACT_DIRECTION,
  GALAXY_DEFAULT_DIRECTION,
  GALAXY_SIDE_DIRECTION,
  GALAXY_TOP_DIRECTION,
  galaxyOverlayBottomPx,
} from "@/components/galaxy/galaxy-framing";
import { useRadialSprite, type GradientStop } from "@/lib/three/sprites";
import {
  useBarGeometry,
  useBulgeGeometry,
  useDiskGeometry,
  useDustGeometry,
  useHaloGeometry,
  useNebulaGeometry,
} from "@/components/galaxy/galaxy-geometry";
import {
  DISK_RADIUS,
  GALAXY_FEATURES,
  GALAXY_OBJECTS,
  LABEL_HEIGHT,
  SUN_ANGLE,
  SUN_RADIUS_UNITS,
  SUN_VERTICAL_UNITS,
  sunOrbitHeight,
  sunOrbitPosition,
  TOUR_STOPS,
  galacticToScene,
} from "@/lib/galaxy-data";
import {
  TargetTracker,
  type ZoomTargetRef,
  type ZoomTargetWorldRef,
} from "@/components/zoom/target-tracker";
import {
  CenterTargetRig,
  type CenterTargetRef,
} from "@/components/zoom/center-target-rig";

/** EMA delta riêng của họ cảnh này — xem lib/three/smooth-delta. */
const smoothDelta = createSmoothDelta();

export type { CameraView, GalaxySettings } from "./galaxy-settings";
import type { CameraView, GalaxySettings } from "./galaxy-settings";
import {
  TOUR_ARC_LIFT,
  tourCameraPosition,
  tourHomeRotation,
  tourStopMarker,
} from "./galaxy-tour";

/**
 * Ba góc máy đặt sẵn. "free" không ép vị trí — người xem tự xoay, phóng to và
 * rê (giữ chuột phải hoặc hai ngón) tuỳ ý.
 *
 * Vị trí camera cho "top" và "side" được lerp tới chứ không đặt đột ngột: nhảy
 * cắt làm mất hoàn toàn cảm giác không gian, còn chuyển động mượt cho người
 * xem thấy đĩa xoay từ mặt phẳng ngang sang nhìn thẳng xuống.
 */
const VIEW_DIRECTIONS: Record<Exclude<CameraView, "free">, THREE.Vector3> = {
  top: GALAXY_TOP_DIRECTION,
  side: GALAXY_SIDE_DIRECTION,
};

/**
 * Nhịp chuyển động mặc định ở tốc độ 1× — Linh yêu cầu chậm lại
 * 2026-12-15 ("tốc độ quay cần chậm lại") để nhãn đọc được khi đang trôi.
 *
 * Trước: đĩa quay 0,035 rad/s (2,0°/s, một vòng ~180 giây) và vệt sáng
 * quỹ đạo chạy 0,048 vòng/s (một vòng ~21 giây). Nay: đĩa 0,016 rad/s
 * (0,92°/s, một vòng ~393 giây) và Mặt Trời đi hết quỹ đạo trong
 * ~62 giây, dao động lên xuống mỗi ~16 giây. Thanh trượt Tốc độ
 * (0,1–5×) vẫn nhân cả hai nhịp như cũ. Chỉ cảnh Ngân Hà đổi; Hệ Mặt
 * Trời và Vũ Trụ giữ hằng số riêng của chúng.
 */
const GALAXY_ROTATION_RAD_PER_SEC = 0.016;
const SUN_LAPS_PER_SEC = 0.016;

/**
 * Sprite tròn mềm dùng chung cho mọi lớp điểm.
 *
 * Mặc định `pointsMaterial` vẽ mỗi điểm thành một hình vuông đặc — với hàng
 * chục nghìn điểm thì kết quả trông như nhiễu hạt chứ không ra sao. Một
 * gradient tròn mờ dần ở rìa cho mỗi điểm một quầng sáng nhỏ, và khi cộng dồn
 * theo kiểu additive thì các vùng dày đặc tự sáng lên thành mảng liền.
 */
const STAR_SPRITE_SIZE = 64;
const STAR_STOPS: readonly GradientStop[] = [
  [0, "rgba(255,255,255,1)"],
  [0.2, "rgba(255,255,255,0.75)"],
  [0.45, "rgba(255,255,255,0.22)"],
  [1, "rgba(255,255,255,0)"],
];

/** Quầng sáng khuếch tán của đĩa — lấp khoảng trống giữa các điểm sao. */
const HAZE_SPRITE_SIZE = 256;
const HAZE_STOPS: readonly GradientStop[] = [
  [0, "rgba(255,226,178,0.55)"],
  [0.12, "rgba(255,206,150,0.30)"],
  [0.35, "rgba(176,190,255,0.13)"],
  [0.7, "rgba(120,150,255,0.05)"],
  [1, "rgba(0,0,0,0)"],
];

/**
 * Shader điểm sao dùng chung cho mọi lớp hạt của thiên hà.
 *
 * Vì sao không dùng `pointsMaterial`: cỡ điểm của nó đồng nhất cho cả lớp và
 * sprite texture bị phóng to thành vệt mờ khi bay gần, thu nhỏ thành hạt
 * răng cưa khi ở xa. Shader này cho mỗi sao một cỡ riêng (`aSize`), co giãn
 * đúng phối cảnh nhưng kẹp trần/sàn theo pixel thật (nhân dpr) nên sao sáng
 * có quầng mềm mà không bao giờ thành đốm khổng lồ, sao mờ không biến mất.
 * Lõi + quầng tính bằng hàm mũ trong fragment — không cần texture, không
 * cần bloom hậu kỳ (đắt trên di động); độ sáng cộng dồn tự tạo quầng ở
 * vùng dày đặc.
 */
const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  varying vec3 vColor;
  uniform float uScale;
  uniform float uPixelRatio;
  uniform float uMaxPoint;
  void main() {
    vColor = color;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float px = aSize * uScale / max(0.1, -mv.z);
    gl_PointSize = clamp(px, 1.0, uMaxPoint) * uPixelRatio;
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  uniform float uOpacity;
  uniform float uSoftness;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-d * d * mix(7.0, 2.4, uSoftness));
    float glow = exp(-d * d * mix(2.6, 1.1, uSoftness)) * mix(0.32, 0.75, uSoftness);
    float alpha = (core + glow) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

function useStarMaterial({
  opacity,
  softness = 0,
  maxPoint = 42,
  blending = THREE.AdditiveBlending,
}: {
  opacity: number;
  softness?: number;
  maxPoint?: number;
  blending?: THREE.Blending;
}) {
  const size = useThree((state) => state.size);
  const viewport = useThree((state) => state.viewport);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        uniforms: {
          uScale: { value: 600 },
          uPixelRatio: { value: 1 },
          uMaxPoint: { value: maxPoint },
          uOpacity: { value: opacity },
          uSoftness: { value: softness },
        },
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending,
      }),
    [blending, maxPoint, opacity, softness],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    // uScale: pixel trên một đơn vị cảnh ở khoảng cách 1 — theo chiều cao
    // khung và fov, cập nhật khi đổi kích thước/dpr.
    material.uniforms.uScale.value =
      size.height / (2 * Math.tan(THREE.MathUtils.degToRad(45 / 2)));
    material.uniforms.uPixelRatio.value = viewport.dpr;
  }, [material, size.height, viewport.dpr]);
  return material;
}

function StarLayer({
  geometry,
  opacity,
  softness = 0,
  maxPoint = 42,
  blending,
  renderOrder = 0,
}: {
  geometry: THREE.BufferGeometry;
  opacity: number;
  softness?: number;
  maxPoint?: number;
  blending?: THREE.Blending;
  renderOrder?: number;
}) {
  const material = useStarMaterial({ opacity, softness, maxPoint, blending });
  return (
    <points
      geometry={geometry}
      material={material}
      renderOrder={renderOrder}
      frustumCulled={false}
    />
  );
}

function Galaxy({
  settings,
  onSelect,
  locale,
  lowPower,
  compact = false,
  tourStep = 0,
  targetRef,
  worldRef,
}: {
  settings: GalaxySettings;
  onSelect: (id: string | null) => void;
  locale: string;
  lowPower: boolean;
  /** Chặng chuyến bay hiện tại — nhãn chỉ đích đọc từ đây. */
  tourStep?: number;
  /** Tầng điện thoại: thưa hạt vừa + ẩn nhãn phụ (xem useCompactStage). */
  compact?: boolean;
  /** Hành trình thu phóng: neo bám Mặt Trời. */
  targetRef?: ZoomTargetRef;
  worldRef?: ZoomTargetWorldRef;
}) {
  const group = useRef<THREE.Group>(null);
  const sprite = useRadialSprite(STAR_SPRITE_SIZE, STAR_STOPS);
  const haze = useRadialSprite(HAZE_SPRITE_SIZE, HAZE_STOPS);

  /**
   * Ba lớp: nhiều sao mờ nhỏ, ít sao vừa, rất ít sao sáng to.
   *
   * `lowPower` chia thưa mật độ chứ không bỏ lớp nào. Đây là phân bố ngẫu
   * nhiên nên thưa đi thì đĩa nhạt hơn mà **hình xoắn vẫn đúng** — bỏ hẳn một
   * lớp thì mất dải sáng của lớp đó và thiên hà đổi dáng, tức người xem trên
   * điện thoại nhìn thấy một vật khác.
   *
   * Hạt cộng dồn tính tiền theo số điểm ảnh bị tô, không theo số đỉnh,
   * nên ~104.000 hạt phủ chồng lên nhau là chỗ đắt nhất của cảnh này trên GPU di
   * động — đắt hơn nhiều so với `dpr`.
   */
  // Lớp hạt mờ + bụi + tinh vân hoãn sau khung đầu: sinh hạt đồng bộ
  // của riêng lớp mờ chiếm hơn nửa thời gian dựng hình, mà khung đầu
  // chỉ cần đĩa vừa/sáng + thanh + phình là đã ra dáng thiên hà. Lớp
  // hoãn sinh + gắn vào sau ~60ms, người xem thấy mô hình trước, mật
  // độ đầy đủ ngay sau đó thay vì màn đen chờ trọn gói.
  const [deferred, setDeferred] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setDeferred(true), 60);
    return () => window.clearTimeout(id);
  }, []);

  // Ba tầng mật độ: máy yếu ~42k hạt, điện thoại thường ~58k, còn lại
  // ~102k. Điện thoại mạnh trước đây rơi vào tầng đầy đủ (lowPower chỉ
  // bật ở máy ≤4 nhân/RAM ≤4GB) nên khung đầu chậm và GPU tô chồng
  // hạt ở DPR 2 — ảnh máy thật Linh 2026-12-21.
  const tier = lowPower ? 0 : compact ? 1 : 2;
  const pick = (low: number, mid: number, full: number) =>
    tier === 0 ? low : tier === 1 ? mid : full;
  const faint = useDiskGeometry(pick(20_000, 28_000, 52_000), 1.15, 1001, 0.046, deferred);
  const medium = useDiskGeometry(pick(7_000, 9_000, 16_000), 0.9, 1002, 0.072);
  const bright = useDiskGeometry(pick(1_400, 1_800, 3_200), 0.72, 1003, 0.11);
  const bar = useBarGeometry(pick(5_000, 7_000, 12_000));
  const bulgeOuter = useBulgeGeometry(pick(4_000, 5_000, 9_000), false);
  const bulgeInner = useBulgeGeometry(pick(2_400, 3_000, 5_500), true);
  const nebulae = useNebulaGeometry(pick(220, 300, 450), deferred);
  const dust = useDustGeometry(pick(1_600, 2_200, 3_500), deferred);
  const halo = useHaloGeometry(pick(320, 450, 700));

  /**
   * Pha quỹ đạo của Mặt Trời, đếm bằng vòng kể từ vị trí nhà. Một nguồn
   * duy nhất cho chấm sáng, vệt sáng và nhãn: ba thứ đọc cùng một pha
   * thì không bao giờ lệch nhau, và nhãn đi cùng Mặt Trời thay vì tự
   * nhấp nhô riêng. Chỉ tiến khi đang phát — tạm dừng là cả hệ đứng yên,
   * thanh trượt Tốc độ nhân cả đĩa quay lẫn quỹ đạo.
   */
  const sunPhase = useRef(0);

  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    if (settings.tour) {
      /* Chuyến bay ngắm toạ độ chưa quay (TOUR_STOPS) nên đĩa phải
         trượt về góc nhà và Mặt Trời về vị trí nhà, nếu không camera
         ngắm một điểm còn chủ thể nằm ở điểm khác (góc quay tích luỹ
         trước khi bấm bay là tuỳ ý). Trượt mượt cùng nhịp bay 2,6s
         của TourRig thay vì nhảy cắt. */
      const k = Math.min(1, delta * 1.6);
      group.current.rotation.y +=
        (tourHomeRotation(group.current.rotation.y) -
          group.current.rotation.y) *
        k;
      const phaseHome = Math.round(sunPhase.current);
      sunPhase.current += (phaseHome - sunPhase.current) * k;
      return;
    }
    if (!settings.playing) return;
    // Delta đã mượt như trang Vũ trụ/Hệ Mặt Trời: delta thô làm nhãn
    // neo theo mốc rung theo nhịp khung hình.
    const dt = smoothDelta(delta, clock.elapsedTime);
    group.current.rotation.y -=
      dt * GALAXY_ROTATION_RAD_PER_SEC * settings.speed;
    sunPhase.current =
      (sunPhase.current + dt * SUN_LAPS_PER_SEC * settings.speed) % 1;
  });

  const sun = GALAXY_FEATURES.find((feature) => feature.id === "sun");

  return (
    <group ref={group}>
      {/* Quầng khuếch tán nằm dưới các lớp sao, cho đĩa có nền sáng liền mạch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[DISK_RADIUS * 2.7, DISK_RADIUS * 2.7]} />
        <meshBasicMaterial
          map={haze}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      {deferred && <StarLayer geometry={faint} opacity={0.62} />}
      <StarLayer geometry={medium} opacity={0.68} />
      <StarLayer geometry={bright} opacity={0.95} maxPoint={64} />
      <StarLayer geometry={bar} opacity={0.62} />
      <StarLayer geometry={bulgeOuter} opacity={0.72} />
      <StarLayer geometry={bulgeInner} opacity={0.9} />
      <StarLayer geometry={halo} opacity={0.45} />

      {/* Tinh vân phát xạ mềm trong nhánh — dưới lớp bụi */}
      {deferred && (
        <StarLayer
          geometry={nebulae}
        opacity={0.1}
        softness={1}
        maxPoint={190}
          renderOrder={2}
        />
      )}
      {/* Vệt bụi tối che sáng phía sau: blending thường, vẽ sau sao/tinh vân */}
      {deferred && (
        <StarLayer
          geometry={dust}
        opacity={0.07}
        softness={1}
        maxPoint={150}
        blending={THREE.NormalBlending}
          renderOrder={3}
        />
      )}

      {/*
       * Sagittarius A*: hố đen KHÔNG phải một ngôi sao phát sáng khổng lồ.
       * Ở thang này (1 đơn vị = 5.000 năm ánh sáng) chân trời sự kiện nhỏ
       * hơn một pixel hàng triệu lần; thứ nhìn thấy được là đám sao dày đặc
       * của phần phình quanh nó. Nên ở đây chỉ có một chấm tối rất nhỏ với
       * quầng bồi tụ ấm, tiết chế — độ sáng của lõi đến từ hai lớp sao phần
       * phình, không phải từ một quả cầu sáng nhân tạo.
       */}
      <mesh
        onClick={() => onSelect("core")}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "auto")}
      >
        <sphereGeometry args={[0.55, 12, 12]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
      <sprite scale={[0.85, 0.85, 0.85]}>
        <spriteMaterial
          map={sprite}
          color="#ffb45e"
          transparent
          opacity={0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh>
        <sphereGeometry args={[0.045, 20, 20]} />
        <meshBasicMaterial color="#050505" />
      </mesh>
      {/* Vòng bồi tụ mỏng nghiêng — gợi ý, không phải ảnh chụp vòng thật */}
      <mesh rotation={[Math.PI / 2.6, 0, 0.4]}>
        <ringGeometry args={[0.07, 0.13, 48]} />
        <meshBasicMaterial
          color="#ffd9a0"
          transparent
          opacity={0.75}
          side={THREE.DoubleSide}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>

      {settings.showObjects && (
        <GalaxyObjects
          sprite={sprite}
          onSelect={onSelect}
          locale={locale}
          showLabels={settings.showLabels}
          compact={compact}
        />
      )}

      {/* Mặt phẳng khoa học độc lập với công tắc Mặt Trời: tắt Mặt
          Trời mà bật khoa học vẫn phải thấy mặt phẳng + biên độ. */}
      {settings.scientific && <GalacticPlane />}

      {settings.showSun && sun && (
        <>
          <SunOrbit phaseRef={sunPhase} />
          <SunMarker
            sprite={sprite}
            playing={settings.playing}
            onSelect={onSelect}
            phaseRef={sunPhase}
            targetRef={targetRef}
            worldRef={worldRef}
          />
        </>
      )}

      {/* Trong chuyến bay nhãn chỉ đích thay nhãn mốc thường: hai
          nhãn cùng tên (Sagittarius, Sagittarius A*) chồng nhau chỉ
          làm rối, và nhãn đích mới là nhãn có đường chỉ đúng điểm. */}
      {settings.showLabels &&
        !settings.tour &&
        GALAXY_FEATURES.filter((feature) => feature.id !== "sun").map(
          (feature) => (
            <SceneLabel
              key={feature.id}
              position={[
                Math.cos(feature.angle) * feature.radius,
                feature.id === "core" ? 0.9 : 0.35,
                Math.sin(feature.angle) * feature.radius,
              ]}
              scale={compact ? 0.72 : 0.9}
              zIndexRange={[20, 0]}
            >
              <button
                type="button"
                onClick={() => onSelect(feature.id)}
                onPointerOver={() => (document.body.style.cursor = "pointer")}
                onPointerOut={() => (document.body.style.cursor = "auto")}
                className="max-lg:min-h-11 inline-flex items-center rounded-full border border-white/25 bg-black/55 px-2.5 py-1 text-meta font-medium whitespace-nowrap transition-colors hover:border-white/70 sm:px-3 sm:py-1.5 sm:text-xs"
                style={{ color: feature.color }}
              >
                {locale === "en" ? feature.nameEn : feature.name}
              </button>
            </SceneLabel>
          ),
        )}

      {/* B14: nhãn Mặt Trời theo công tắc Mặt Trời — tắt Mặt Trời thì
          nhãn không được lơ lửng một mình trên đĩa. */}
      {settings.showLabels && !settings.tour && settings.showSun && sun && (
        <SunLabel
          compact={compact}
          phaseRef={sunPhase}
          color={sun.color}
          name={locale === "en" ? sun.nameEn : sun.name}
          onSelect={onSelect}
        />
      )}

      {settings.tour && TOUR_STOPS[tourStep] && (
        <TourStopMarker
          stop={TOUR_STOPS[tourStep]}
          locale={locale}
          compact={compact}
        />
      )}
    </group>
  );
}

/**
 * Nhãn chỉ đích của chặng chuyến bay hiện tại (Linh 2026-12-22:
 * "khi đến đâu phải có text chỉ vào đó"): vòng ngắm nằm trên mặt
 * phẳng đĩa quanh đúng điểm đích, đường chỉ đứng nối vòng lên nhãn
 * tên chặng. Nằm trong nhóm đĩa nên thừa hưởng vòng quay — đĩa đã
 * trượt về góc nhà khi bay (xem useFrame ở Galaxy) nên vòng, nhãn và
 * điểm camera ngắm trùng nhau. Hiện bất kể công tắc nhãn chung.
 */
function TourStopMarker({
  stop,
  locale,
  compact = false,
}: {
  stop: (typeof TOUR_STOPS)[number];
  locale: string;
  compact?: boolean;
}) {
  const marker = tourStopMarker(stop);
  const [x, y, z] = stop.target;
  return (
    <group position={[x, y, z]}>
      {/* Vòng ngắm quanh chủ thể đích */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
        <ringGeometry
          args={[marker.ringRadius - 0.035, marker.ringRadius + 0.035, 96]}
        />
        <meshBasicMaterial
          color={marker.color}
          transparent
          opacity={0.9}
          side={THREE.DoubleSide}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      {/* Chấm tâm: đầu đường chỉ chạm đúng điểm đích */}
      <mesh renderOrder={10}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial
          color={marker.color}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      {/* Đường chỉ từ điểm đích lên nhãn */}
      <mesh position={[0, marker.labelHeight / 2, 0]} renderOrder={10}>
        <cylinderGeometry args={[0.016, 0.016, marker.labelHeight, 6]} />
        <meshBasicMaterial
          color={marker.color}
          transparent
          opacity={0.85}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      <SceneLabel
        position={[0, marker.labelHeight, 0]}
        scale={compact ? 0.8 : 1}
        zIndexRange={[30, 0]}
      >
        <span
          className="inline-flex items-center rounded-full border bg-black/70 px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
          style={{ color: marker.color, borderColor: marker.color }}
        >
          {locale === "en" ? stop.nameEn : stop.name}
        </span>
      </SceneLabel>
    </group>
  );
}

/**
 * Tinh vân và cụm sao cầu có thật, đặt đúng vị trí thiên hà.
 *
 * Không phải trang trí: mỗi thiên thể được quy từ khoảng cách thật tới Mặt
 * Trời và toạ độ thiên hà, nên tinh vân Lạp Hộ dính sát Mặt Trời còn M13 nằm
 * hẳn trên mặt phẳng đĩa — đúng như trên bầu trời. Chúng cũng phá vỡ sự đều
 * đặn của các nhánh, thứ khiến mô hình trước đây trông phẳng.
 */
function GalaxyObjects({
  sprite,
  onSelect,
  locale,
  showLabels,
  compact = false,
}: {
  sprite: THREE.Texture;
  onSelect: (id: string) => void;
  locale: string;
  /** Nhãn bấm được cho tinh vân/cụm sao (B14) — theo công tắc nhãn chung. */
  showLabels: boolean;
  /** Điện thoại: nhãn phụ nhỏ lại; lớp này mặc định tắt ở trang. */
  compact?: boolean;
}) {
  return (
    <group>
      {GALAXY_OBJECTS.map((object) => {
        const position = galacticToScene(object.distanceLy, object.l, object.b);
        const isNebula = object.kind === "nebula";
        return (
          <group key={object.id} position={position}>
            {/*
             * Vùng chạm VÔ HÌNH, lớn hơn hẳn chấm sáng.
             *
             * Sprite chỉ 0,5–0,85 đơn vị cảnh, tức vài pixel trên màn hình ở
             * mức thu nhỏ mặc định. Đặt sự kiện lên chính sprite thì gần như
             * không bao giờ trúng — người xem rê chuột không thấy đổi con trỏ,
             * bấm không ra thông tin, và kết luận là tính năng hỏng.
             *
             * `opacity={0}` chứ không `visible={false}`: raycaster bỏ qua vật
             * thể ẩn, nên ẩn đi là mất luôn vùng chạm. Trong suốt thì vẫn bắt
             * được tia. `depthWrite={false}` để nó không che thứ phía sau.
             */}
            <mesh
              onClick={() => onSelect(object.id)}
              onPointerOver={() => (document.body.style.cursor = "pointer")}
              onPointerOut={() => (document.body.style.cursor = "auto")}
            >
              <sphereGeometry args={[isNebula ? 1.4 : 1.1, 12, 12]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>

            <sprite scale={isNebula ? [0.85, 0.85, 0.85] : [0.5, 0.5, 0.5]}>
              <spriteMaterial
                map={sprite}
                color={object.color}
                transparent
                opacity={isNebula ? 0.75 : 0.9}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>

            {/* B14: lối vào chạm được + đọc được tên. Trước đây tinh
                vân/cụm sao chỉ là chấm sáng không nhãn với vùng chạm
                vô hình — trên điện thoại không có hover để khám phá,
                nên coi như không tồn tại. Nhãn nhỏ hơn nhãn nhánh,
                theo cùng công tắc nhãn; tắt nhãn thì vùng chạm vô
                hình vẫn còn cho chuột. */}
            {showLabels && (
              <SceneLabel
                position={[0, 0.42, 0]}
                scale={compact ? 0.6 : 0.75}
                zIndexRange={[20, 0]}
              >
                <button
                  type="button"
                  onClick={() => onSelect(object.id)}
                  onPointerOver={() => (document.body.style.cursor = "pointer")}
                  onPointerOut={() => (document.body.style.cursor = "auto")}
                  className="max-lg:min-h-11 inline-flex items-center rounded-full border border-white/20 bg-black/60 px-2.5 py-1 text-meta font-medium whitespace-nowrap transition-colors hover:border-white/60"
                  style={{ color: object.color }}
                >
                  {locale === "en" ? object.nameEn : object.name}
                </button>
              </SceneLabel>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Màu quỹ đạo: hổ phách, tách hẳn khỏi dải xanh–trắng của đĩa sao. */
const ORBIT_COLOR = "#ffb347";

/** Bề rộng vành quỹ đạo trong không gian cảnh — 0,035 đơn vị ≈ 175 năm ánh sáng. */
const ORBIT_WIDTH = 0.035;

/**
 * Quỹ đạo Mặt Trời quanh tâm Ngân Hà — một đường xoắn ba chiều, không phải
 * một vòng tròn phẳng.
 *
 * ## Vì sao không còn là vòng tròn
 *
 * Đĩa thiên hà kéo Mặt Trời về mặt phẳng của nó mỗi khi Mặt Trời trôi lên hay
 * xuống, nên chuyển động thật là vòng quanh tâm CỘNG dao động lên xuống xuyên
 * qua đĩa. Vẽ thành vòng tròn phẳng là dạy sai một điều mà chính mô hình này
 * sinh ra để dạy đúng.
 *
 * ## Vì sao là ống chứ không phải đường kẻ
 *
 * WebGL ghim `linewidth` ở 1 pixel trên gần như mọi trình duyệt, nên `<line>`
 * vừa mảnh như sợi tóc vừa không dày lên khi phóng to — bay vào trong đĩa thì
 * nó biến mất. `TubeGeometry` có bề dày thật trong không gian cảnh nên co giãn
 * cùng thiên hà.
 *
 * ## Chiều sâu đọc bằng màu
 *
 * Màu đỉnh chạy theo độ cao: đoạn nằm trên mặt phẳng ngả vàng ấm, đoạn nằm
 * dưới ngả lam lạnh, chỗ cắt qua mặt phẳng thì nhạt nhất. Nhờ vậy nhìn từ trên
 * xuống — góc mà mọi độ cao chồng lên nhau — vẫn đọc được đoạn nào đang ở trên,
 * đoạn nào đang ở dưới.
 */
function SunOrbit({
  phaseRef,
}: {
  /** Pha quỹ đạo dùng chung với chấm Mặt Trời và nhãn — xem Galaxy. */
  phaseRef: React.RefObject<number>;
}) {
  const head = useRef<THREE.Group>(null);
  const trail = useRef<THREE.Group>(null);

  /** Đường xoắn: bán kính không đổi, độ cao theo hàm sin của góc. */
  const curve = useMemo(() => {
    const points: THREE.Vector3[] = [];
    const steps = 480;
    for (let i = 0; i < steps; i += 1) {
      const angle = (i / steps) * Math.PI * 2;
      points.push(
        new THREE.Vector3(
          Math.cos(angle) * SUN_RADIUS_UNITS,
          sunOrbitHeight(angle),
          Math.sin(angle) * SUN_RADIUS_UNITS,
        ),
      );
    }
    return new THREE.CatmullRomCurve3(points, true, "centripetal");
  }, []);

  const geometry = useMemo(() => {
    const tube = new THREE.TubeGeometry(curve, 480, ORBIT_WIDTH / 2, 8, true);

    /*
     * Tô màu theo độ cao của từng đỉnh. Vật liệu cộng dồn nên "mờ đi" nghĩa là
     * kéo màu về đen, không phải hạ alpha — xem chú thích ở `useOrbitArcGeometry`.
     */
    const position = tube.getAttribute("position");
    const colors = new Float32Array(position.count * 3);
    const above = new THREE.Color(ORBIT_COLOR);
    const below = new THREE.Color("#5eb3ff");
    const mid = new THREE.Color("#cfd8e3");
    const scratch = new THREE.Color();

    for (let i = 0; i < position.count; i += 1) {
      const t = THREE.MathUtils.clamp(
        position.getY(i) / SUN_VERTICAL_UNITS,
        -1,
        1,
      );
      scratch.copy(mid).lerp(t >= 0 ? above : below, Math.abs(t));
      colors[i * 3] = scratch.r;
      colors[i * 3 + 1] = scratch.g;
      colors[i * 3 + 2] = scratch.b;
    }
    tube.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return tube;
  }, [curve]);

  const glowGeometry = useMemo(
    () => new THREE.TubeGeometry(curve, 240, ORBIT_WIDTH * 2.2, 8, true),
    [curve],
  );

  /*
   * Vệt sáng chạy: một chấm đầu cộng một chuỗi chấm mờ dần phía sau.
   *
   * Bản cũ quay cả một cung cắt sẵn quanh trục y, làm được vì vòng tròn phẳng
   * đối xứng quay hoàn toàn. Đường xoắn thì không: quay nó đi một góc bất kỳ
   * là nó rời khỏi chính mình. Nên vệt sáng phải đi DỌC đường cong, và cách rẻ
   * nhất là dời vị trí của vài chục chấm mỗi khung hình thay vì dựng lại hình
   * học.
   */
  const beads = useMemo(
    () => Array.from({ length: TRAIL_BEADS }, (_, i) => i / TRAIL_BEADS),
    [],
  );

  useFrame(() => {
    // Chấm đầu vệt sáng là chính Mặt Trời: cùng một pha, lệch góc nhà.
    const t = (SUN_ANGLE / (Math.PI * 2) + phaseRef.current) % 1;

    if (head.current) curve.getPointAt(t, head.current.position);

    if (trail.current) {
      trail.current.children.forEach((bead, i) => {
        const offset = (t - beads[i] * TRAIL_SPAN + 1) % 1;
        curve.getPointAt(offset, bead.position);
      });
    }
  });

  return (
    <group>
      {/* Quầng rộng mờ: cho đường một viền sáng thay vì mép răng cưa */}
      <mesh geometry={glowGeometry}>
        <meshBasicMaterial
          color={ORBIT_COLOR}
          transparent
          opacity={0.07}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </mesh>

      <mesh geometry={geometry}>
        <meshBasicMaterial
          vertexColors
          transparent
          opacity={0.8}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      <group ref={trail}>
        {beads.map((fraction, i) => (
          <mesh key={fraction}>
            <sphereGeometry args={[ORBIT_WIDTH * 0.9, 8, 8]} />
            <meshBasicMaterial
              color={ORBIT_COLOR}
              transparent
              opacity={0.5 * (1 - i / TRAIL_BEADS)}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>

      <group ref={head}>
        <mesh>
          <sphereGeometry args={[ORBIT_WIDTH * 1.6, 12, 12]} />
          <meshBasicMaterial color="#fff2cc" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

/** Số chấm trong vệt sáng đuổi theo chấm đầu. */
const TRAIL_BEADS = 26;

/** Vệt sáng dài bao nhiêu phần của cả vòng. */
const TRAIL_SPAN = 0.16;

/**
 * Mặt phẳng thiên hà và hai mặt biên độ — chỉ hiện ở chế độ khoa học.
 *
 * Không có một mặt phẳng để so, đường xoắn chỉ là một đường cong đẹp; người
 * xem không có gì để biết nó đang dao động QUANH cái gì. Đĩa trong suốt + lưới vòng/nan xanh và hai vòng biên độ hồng đủ đậm để
 * bật/tắt khác rõ ngay trên sân khấu.
 */
function GalacticPlane() {
  const radii = useMemo(
    () => [0.45, 0.7, 1, 1.25].map((k) => SUN_RADIUS_UNITS * k),
    [],
  );
  const spokes = useMemo(
    () => Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2),
    [],
  );
  const outer = SUN_RADIUS_UNITS * 1.25;

  return (
    <group>
      {/* Đĩa mặt phẳng trong suốt: bật khoa học là thấy ngay một mặt
          phẳng xanh phủ đĩa sao, không còn vòng mảnh chìm trong sao
          (Linh 2026-12-18: bật/tắt trông như nhau). */}
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[outer, 96]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.07}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {radii.map((radius) => (
        <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius - 0.02, radius + 0.02, 160]} />
          <meshBasicMaterial
            color="#7dd3fc"
            transparent
            opacity={radius === SUN_RADIUS_UNITS ? 0.85 : 0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Nan lưới hướng tâm: đọc được mặt phẳng cả khi nhìn ngang */}
      {spokes.map((angle) => (
        <mesh
          key={angle}
          position={[
            Math.cos(angle) * (outer / 2),
            0,
            Math.sin(angle) * (outer / 2),
          ]}
          rotation={[0, -angle, Math.PI / 2]}
        >
          <cylinderGeometry args={[0.012, 0.012, outer, 6]} />
          <meshBasicMaterial
            color="#7dd3fc"
            transparent
            opacity={0.35}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Hai mặt biên độ: đỉnh trên và đáy dưới của dao động */}
      {[SUN_VERTICAL_UNITS, -SUN_VERTICAL_UNITS].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[SUN_RADIUS_UNITS - 0.025, SUN_RADIUS_UNITS + 0.025, 160]}
          />
          <meshBasicMaterial
            color="#f9a8d4"
            transparent
            opacity={0.8}
            side={THREE.DoubleSide}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* Trụ đứng nối hai mặt biên độ ở bán kính Mặt Trời */}
      {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((angle) => (
        <mesh
          key={angle}
          position={[
            Math.cos(angle) * SUN_RADIUS_UNITS,
            0,
            Math.sin(angle) * SUN_RADIUS_UNITS,
          ]}
        >
          <cylinderGeometry
            args={[0.014, 0.014, SUN_VERTICAL_UNITS * 2, 6]}
          />
          <meshBasicMaterial
            color="#f9a8d4"
            transparent
            opacity={0.55}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Nhãn Mặt Trời, neo phía trên chấm sáng và đi cùng nó dọc quỹ đạo.
 *
 * Neo đọc cùng một pha với chấm sáng nên nhãn dao động lên xuống CÙNG
 * Mặt Trời — chuyển động thật của vật thể — chứ không tự nhấp nhô riêng
 * vì co giãn phân số (xem SceneLabel).
 */
function SunLabel({
  compact = false,
  phaseRef,
  color,
  name,
  onSelect,
}: {
  compact?: boolean;
  phaseRef: React.RefObject<number>;
  color: string;
  name: string;
  onSelect: (id: string) => void;
}) {
  const anchor = useRef<THREE.Group>(null);

  useFrame(() => {
    const [x, y, z] = sunOrbitPosition(phaseRef.current);
    anchor.current?.position.set(x, y + LABEL_HEIGHT, z);
  });

  const [homeX, homeY, homeZ] = sunOrbitPosition(0);
  return (
    <group ref={anchor} position={[homeX, homeY + LABEL_HEIGHT, homeZ]}>
      <SceneLabel scale={compact ? 0.72 : 0.9} zIndexRange={[20, 0]}>
        <button
          type="button"
          onClick={() => onSelect("sun")}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "auto")}
          className="max-lg:min-h-11 inline-flex items-center rounded-full border border-yellow-300/70 bg-yellow-300/20 px-2.5 py-1 text-meta font-medium whitespace-nowrap transition-colors hover:border-yellow-200 sm:px-3 sm:py-1.5 sm:text-xs"
          style={{ color }}
        >
          {"☀ "}
          {name}
        </button>
      </SceneLabel>
    </group>
  );
}

/**
 * Đánh dấu vị trí Mặt Trời.
 *
 * Chỉ một chấm sáng thì lẫn hẳn vào hàng chục nghìn chấm sáng khác, còn nhãn
 * treo lơ lửng phía trên lại khiến người xem tưởng Mặt Trời nằm ở chỗ cái nhãn.
 * Nên ở đây có ba thứ cùng lúc: một đường dẫn nối nhãn xuống đúng vị trí, một
 * vòng sáng đập nhịp, và quầng vàng quanh chấm.
 */
function SunMarker({
  sprite,
  playing,
  onSelect,
  phaseRef,
  targetRef,
  worldRef,
}: {
  sprite: THREE.Texture;
  /** B15: tạm dừng thì vòng xung cũng đứng yên, không đập theo đồng hồ. */
  playing: boolean;
  onSelect: (id: string) => void;
  /** Pha quỹ đạo dùng chung — chấm sáng chạy dọc đường xoắn đã vẽ. */
  phaseRef: React.RefObject<number>;
  /** Hành trình thu phóng: neo đặt trong nhóm này, thừa hưởng vòng quay
      của đĩa nên luôn bám đúng Mặt Trời trên màn hình. */
  targetRef?: ZoomTargetRef;
  worldRef?: ZoomTargetWorldRef;
}) {
  const ring = useRef<THREE.Mesh>(null);
  const marker = useRef<THREE.Group>(null);
  /** Pha xung tích luỹ chỉ khi đang phát — đóng băng khi tạm dừng (B15). */
  const pulsePhase = useRef(0);
  const sun = GALAXY_FEATURES.find((feature) => feature.id === "sun");

  useFrame((_, delta) => {
    // Hệ Mặt Trời thật sự di chuyển dọc quỹ đạo: quay quanh tâm và dao
    // động lên xuống xuyên qua đĩa bụi, 4 lần mỗi vòng, biên độ phóng
    // đại ×3 như chú thích chế độ khoa học đã ghi.
    marker.current?.position.set(...sunOrbitPosition(phaseRef.current));
    if (!ring.current) return;
    // Nhịp đập 2 giây: to dần rồi mờ đi, lặp lại. Pha tích luỹ theo
    // delta và chỉ khi đang phát — trước đây đọc clock.elapsedTime nên
    // tạm dừng đĩa đứng yên mà vòng xung vẫn đập (B15).
    if (playing) pulsePhase.current = (pulsePhase.current + delta / 2) % 1;
    const phase = pulsePhase.current;
    const scale = 1 + phase * 2.6;
    ring.current.scale.setScalar(scale);
    const material = ring.current.material as THREE.Material;
    material.opacity = 0.55 * (1 - phase);
  });

  if (!sun) return null;

  return (
    <group ref={marker} position={sunOrbitPosition(0)}>
      {targetRef && <TargetTracker targetRef={targetRef} worldRef={worldRef} />}
      {/* Đường dẫn từ nhãn xuống đúng vị trí trong đĩa */}
      <mesh position={[0, LABEL_HEIGHT / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, LABEL_HEIGHT, 6]} />
        <meshBasicMaterial color="#fde047" transparent opacity={0.45} />
      </mesh>

      {/* Vòng sáng đập nhịp */}
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.26, 48]} />
        <meshBasicMaterial
          color="#fde047"
          transparent
          opacity={0.5}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      <mesh
        onClick={() => onSelect("sun")}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "auto")}
      >
        <sphereGeometry args={[0.1, 20, 20]} />
        <meshBasicMaterial color="#fff8c4" toneMapped={false} />
      </mesh>

      <sprite scale={[1.1, 1.1, 1.1]}>
        <spriteMaterial
          map={sprite}
          color="#ffe066"
          transparent
          opacity={0.85}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

/**
 * Khung hình vừa đĩa + đưa camera về góc đặt sẵn khi đổi chế độ.
 *
 * Khoảng cách và độ dịch tâm hình lấy từ fitGalaxyFraming (xem
 * galaxy-framing): đĩa trọn trong vùng phía trên thanh điều khiển ở
 * góc mặc định và cả hai góc đặt sẵn, mọi tỉ lệ khung. Người xem tự
 * xoay/phóng to sau đó thì rig không can thiệp nữa.
 *
 * Chuyển động được nội suy dần thay vì nhảy cắt: nhìn thấy đĩa nghiêng dần từ
 * mặt phẳng ngang lên thẳng đứng chính là thứ cho biết đây là vật thể ba chiều
 * chứ không phải một tấm ảnh. Khi tới đủ gần đích thì ngừng ép, trả quyền điều
 * khiển lại cho người xem.
 */
function FramingRig({
  view,
  playing,
  controls,
}: {
  view: CameraView;
  /** B15: tạm dừng đóng băng cả chuyển cảnh camera tới góc đặt sẵn. */
  playing: boolean;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const settled = useRef(true);
  const previous = useRef<CameraView>(view);
  const initialized = useRef(false);
  const fittedPosition = useRef<THREE.Vector3 | null>(null);
  const shift = useRef(0);
  const targetShift = useRef(0);

  if (previous.current !== view) {
    previous.current = view;
    settled.current = view === "free";
  }

  const framingFor = (direction: THREE.Vector3) =>
    fitGalaxyFraming({
      direction,
      stageWidthPx: size.width,
      stageHeightPx: size.height,
      overlayBottomPx: galaxyOverlayBottomPx(size.width),
      margin: size.width < 640 ? 0.015 : undefined,
    });

  const applyShift = () => {
    const persp = camera as THREE.PerspectiveCamera;
    persp.setViewOffset(
      size.width,
      size.height,
      0,
      (shift.current * size.height) / 2,
      size.width,
      size.height,
    );
    persp.updateProjectionMatrix();
  };

  /*
   * Khung hình ban đầu + khi sân khấu đổi cỡ (xoay máy, fullscreen):
   * đặt camera ở khoảng cách vừa đĩa theo hướng của góc đang chọn và
   * dịch tâm hình lên trên thanh điều khiển. Chỉ đặt lại vị trí khi
   * camera còn ở đúng chỗ khung hình lần trước — người xem đã tự xoay
   * hay phóng to thì đổi cỡ khung không giành lại quyền điều khiển,
   * chỉ độ dịch tâm được cập nhật theo thanh điều khiển mới.
   */
  useLayoutEffect(() => {
    const direction =
      view === "free"
        ? size.width < 640
          ? GALAXY_COMPACT_DIRECTION
          : GALAXY_DEFAULT_DIRECTION
        : VIEW_DIRECTIONS[view];
    const framing = framingFor(direction);
    targetShift.current = framing.shiftNdc;
    if (!initialized.current) {
      shift.current = framing.shiftNdc;
      camera.position
        .copy(direction)
        .normalize()
        .multiplyScalar(framing.distance);
      fittedPosition.current = camera.position.clone();
      initialized.current = true;
    } else if (
      settled.current &&
      fittedPosition.current &&
      camera.position.distanceTo(fittedPosition.current) < 0.01
    ) {
      camera.position
        .copy(direction)
        .normalize()
        .multiplyScalar(framing.distance);
      fittedPosition.current = camera.position.clone();
      shift.current = framing.shiftNdc;
    }
    applyShift();
    // framingFor/applyShift đọc size + camera hiện tại; chạy lại khi cỡ đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height]);

  useEffect(
    () => () => {
      (camera as THREE.PerspectiveCamera).clearViewOffset();
      camera.updateProjectionMatrix();
    },
    [camera],
  );

  useFrame((_, delta) => {
    // B15: đang tạm dừng thì camera không tự lerp tiếp — bấm phát lại
    // thì chuyển cảnh đi tiếp từ đúng chỗ đã đóng băng.
    if (!playing || settled.current || view === "free") return;

    const direction = VIEW_DIRECTIONS[view];
    const framing = framingFor(direction);
    targetShift.current = framing.shiftNdc;
    const target = direction
      .clone()
      .normalize()
      .multiplyScalar(framing.distance);
    const step = Math.min(1, delta * 2.4);
    camera.position.lerp(target, step);
    shift.current += (targetShift.current - shift.current) * step;
    applyShift();
    controls.current?.target.lerp(new THREE.Vector3(0, 0, 0), step);
    controls.current?.update();

    if (camera.position.distanceTo(target) < 0.15) {
      camera.position.copy(target);
      fittedPosition.current = camera.position.clone();
      shift.current = targetShift.current;
      applyShift();
      settled.current = true;
    }
  });

  return null;
}

/**
 * Chuyến bay tự động qua các chặng trong TOUR_STOPS.
 *
 * Camera bay tới từng chặng rồi dừng lại vài giây trước khi đi tiếp. Trong
 * lúc bay, thiên hà được yêu cầu ngừng quay: bám theo một mục tiêu đang tự
 * chuyển động vừa khó nhìn vừa không cần thiết.
 */
function TourRig({
  active,
  controls,
  onStep,
  onEnd,
}: {
  active: boolean;
  controls: React.RefObject<OrbitControlsImpl | null>;
  onStep: (index: number) => void;
  onEnd: () => void;
}) {
  const index = useRef(0);
  const dwell = useRef(0);
  const running = useRef(false);
  const legT = useRef(1);
  const fromPos = useMemo(() => new THREE.Vector3(), []);
  const fromTarget = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ camera }, delta) => {
    if (!active) {
      if (running.current) {
        running.current = false;
        index.current = 0;
        dwell.current = 0;
        legT.current = 1;
      }
      return;
    }

    if (!running.current) {
      running.current = true;
      index.current = 0;
      dwell.current = 0;
      legT.current = 0;
      fromPos.copy(camera.position);
      fromTarget.copy(controls.current?.target ?? new THREE.Vector3());
      onStep(0);
    }

    const stop = TOUR_STOPS[index.current];
    if (!stop) return;

    target.set(...stop.target);
    desired.set(...tourCameraPosition(stop));

    /* Bay theo cung nâng trên mặt phẳng đĩa (Linh 2026-12-22): nội suy
     * thẳng giữa hai chặng cắt xuyên đĩa sao và lao sát chủ thể; cung
     * sin nâng đường bay lên, ease hai đầu cho chuyển cảnh mượt. */
    legT.current = Math.min(1, legT.current + delta / 2.6);
    const t = legT.current;
    const ease = t * t * (3 - 2 * t);
    pos.lerpVectors(fromPos, desired, ease);
    pos.y += Math.sin(Math.PI * t) * TOUR_ARC_LIFT;
    camera.position.copy(pos);
    look.lerpVectors(fromTarget, target, ease);
    controls.current?.target.copy(look);
    controls.current?.update();

    if (t >= 1) {
      dwell.current += delta;
      if (dwell.current > 3.2) {
        dwell.current = 0;
        index.current += 1;
        if (index.current >= TOUR_STOPS.length) {
          running.current = false;
          onEnd();
        } else {
          legT.current = 0;
          fromPos.copy(camera.position);
          fromTarget.copy(target);
          onStep(index.current);
        }
      }
    }
  });

  return null;
}

export function GalaxyScene({
  settings,
  onSelect,
  locale,
  tourStep = 0,
  onTourStep,
  onTourEnd,
  interactive = true,
  transparent = false,
  lowPower = false,
  compact = false,
  targetRef,
  centerRef,
}: {
  settings: GalaxySettings;
  onSelect: (id: string | null) => void;
  locale: string;
  /** Chặng chuyến bay hiện tại, để nhãn chỉ đích đổi theo chặng. */
  tourStep?: number;
  onTourStep: (index: number) => void;
  onTourEnd: () => void;
  /**
   * Cho phép xoay/thu phóng bằng chuột. Tắt ở những chỗ thiên hà chỉ là hình
   * minh hoạ — `OrbitControls` bắt sự kiện `wheel` trên canvas, nên để bật
   * trong một khối trang trí sẽ khiến người đọc đưa con trỏ qua đó rồi cuộn mà
   * trang đứng im. Lỗi đó rất khó đoán ra nguyên nhân.
   */
  interactive?: boolean;
  /**
   * Bỏ nền đen của cảnh để canvas hoà vào nền phía sau. Trang Ngân Hà cần nền
   * đen riêng; hero thì đã có nền vũ trụ của nó và một hình chữ nhật đen đè lên
   * sẽ lộ mép.
   */
  transparent?: boolean;
  /**
   * Hạ chi phí dựng hình cho màn hình nhỏ: thưa hạt, bớt sao nền, ghim `dpr`.
   * Không đổi bố cục cảnh — xem chú thích ở `Galaxy`.
   */
  lowPower?: boolean;
  /** Tầng điện thoại (useCompactStage): hạt thưa vừa, DPR 1,5, ẩn nhãn phụ. */
  compact?: boolean;
  /** Hành trình thu phóng: hộp nhận toạ độ màn hình của Mặt Trời mỗi khung. */
  targetRef?: ZoomTargetRef;
  /** Hành trình thu phóng: hộp lệnh trượt camera đưa Mặt Trời về giữa khung. */
  centerRef?: CenterTargetRef;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  // PERF-10: ngoài viewport/tab ẩn thì dừng vòng lặp render.
  const sceneLoop = useSceneFrameloop();
  const targetWorldRef = useRef<THREE.Vector3 | null>(null);

  return (
    <SceneErrorBoundary name="milky-way">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        /**
         * Đo khung bằng offsetWidth/offsetHeight thay vì getBoundingClientRect().
         *
         * Hành trình thu phóng đặt `transform: scale` lên đúng div bọc canvas để
         * hoà mờ giữa hai cấp. getBoundingClientRect() tính cả transform, nên lúc
         * mount canvas đo được kích thước đã bị thu nhỏ rồi giữ nguyên cỡ đó —
         * kết quả là cảnh 3D nằm gọn ở góc trên trái, chừa hai dải đen. offsetSize
         * đọc kích thước bố cục thật, không bị transform làm sai.
         */
        resize={{ offsetSize: true }}
        camera={{ position: [0, 13, 16], fov: 45, near: 0.05, far: 420 }}
        dpr={lowPower ? [1, 1.25] : compact ? [1, 1.5] : [1, 2]}
        gl={{
          // Hạt shader đã mềm sẵn; khử răng cưa ở DPR 1,5 trên điện
          // thoại tốn băng thông GPU mà gần như không thấy khác.
          antialias: !compact && !lowPower,
          alpha: transparent,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl }) => {
          // Cùng phơi sáng với cảnh Hệ Mặt Trời (PR #395) để hai cảnh
          // đọc như một hệ hình ảnh.
          gl.toneMappingExposure = 1.12;
        }}
        onPointerMissed={() => onSelect(null)}
      >
        {!transparent && <color attach="background" args={["#03050c"]} />}

        {/* Nền sao xa, cho cảm giác chiều sâu — giống trang Hệ Mặt Trời */}
        <Stars
          radius={90}
          depth={60}
          count={lowPower ? 1200 : compact ? 1600 : 2600}
          factor={3}
          saturation={0}
          fade
          // B15: sao nền cũng dừng khi tạm dừng (speed 0 đóng băng
          // shader twinkle của drei), không chỉ đĩa quay.
          speed={settings.playing ? 0.2 : 0}
        />

        <Galaxy
          settings={settings}
          onSelect={onSelect}
          locale={locale}
          lowPower={lowPower}
          compact={compact}
          tourStep={tourStep}
          targetRef={targetRef}
          worldRef={targetWorldRef}
        />

        {centerRef && (
          <CenterTargetRig centerRef={centerRef} worldRef={targetWorldRef} />
        )}

        {/* Tour giành quyền điều khiển camera; CameraRig nhường lại khi tour bật */}
        {settings.tour ? (
          <TourRig
            active
            controls={controls}
            onStep={onTourStep}
            onEnd={onTourEnd}
          />
        ) : (
          <FramingRig
            view={settings.view}
            playing={settings.playing}
            controls={controls}
          />
        )}

        {/* Rê được bằng chuột phải hoặc hai ngón: không có nó thì thiên hà luôn
            nằm giữa khung và người xem không bao giờ bay vào trong đĩa được. */}
        {interactive && (
          <OrbitControls
            ref={controls}
            makeDefault
            enablePan
            enableDamping
            dampingFactor={0.06}
            minDistance={1.5}
            maxDistance={90}
            zoomSpeed={0.8}
            rotateSpeed={0.55}
            panSpeed={0.7}
            touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          />
        )}
      </Canvas>
    </SceneErrorBoundary>
  );
}
