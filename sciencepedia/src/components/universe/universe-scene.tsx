"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { useLowPower } from "@/lib/hooks/use-low-power";
import { OrbitControls } from "@react-three/drei";
import { SceneLabel } from "@/lib/three/scene-label";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { buildCosmicWeb, voidDiameterMly } from "@/lib/cosmic-web";
import { createSmoothDelta } from "@/lib/three/smooth-delta";
import { InvalidateOnRender } from "@/lib/three/invalidate-on-render";
import {
  useCanvasTexture,
  useRadialSprite,
  type GradientStop,
} from "@/lib/three/sprites";
import {
  LANDMARK_SCALE,
  SHELL_SCALE,
  landmarkLabelY,
  shellLabelPos,
  useLabelDeclutter,
  useLabelSlots,
} from "@/components/universe/label-layout";

import {
  COSMIC_LANDMARKS,
  NODE_TIERS,
  UNIVERSE_SCALES,
  landmarkPosition,
} from "@/lib/universe-data";
import {
  UNIVERSE_JOURNEY_STOPS,
  journeyHomeRotation,
  journeyRegionMarker,
  journeyTarget,
} from "@/lib/universe-journey";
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

export type UniverseSettings = {
  playing: boolean;
  speed: number;
  /** Lớp sương dựng nên thân các sợi vật chất */
  showFilaments: boolean;
  /**
   * Chế độ khoa học: khoanh các khoảng rỗng lớn và ghi đường kính của chúng.
   */
  scientific: boolean;
  showScales: boolean;
  showLabels: boolean;
  /** Khoảng cách camera, do thanh tỉ lệ điều khiển */
  distance: number;
};

/**
 * Sprite tròn mềm — xem `radialSprite` ở `@/lib/three/sprites`.
 *
 * Các chặng màu ở đây KHÁC bản của galaxy-scene (0.22/0.5 so với 0.2/0.45).
 * Giữ nguyên chênh lệch đó: mạng vũ trụ thưa hơn đĩa thiên hà nhiều nên lõi
 * sprite phải đặc hơn một chút thì chấm mới đọc được khi đứng riêng lẻ.
 */
const STAR_SPRITE_SIZE = 64;
const STAR_STOPS: readonly GradientStop[] = [
  [0, "rgba(255,255,255,1)"],
  [0.22, "rgba(255,255,255,0.7)"],
  [0.5, "rgba(255,255,255,0.18)"],
  [1, "rgba(255,255,255,0)"],
];

/**
 * Vòng ngắm cho dấu "bạn đang ở đây".
 *
 * Chốt 2026-09-06. Sau khi sửa nhãn đè nhau thì lỗi còn lại lộ ra: nhãn đã
 * đọc được nhưng người xem vẫn không chỉ ra được Ngân Hà nằm ở chấm nào. Mốc
 * home trước đây chỉ là một sprite sáng hơn giữa hàng nghìn sprite sáng, cộng
 * một quầng ĐẬP NHỊP — mà quầng đập nhịp thì có lúc mờ gần hết, và đúng lúc
 * đó thì nó không đánh dấu gì cả.
 *
 * Vòng ngắm này tĩnh, không đập nhịp, và vẽ với `depthTest={false}` nên không
 * bị các thiên hà phía trước che. Một hình dạng KHÁC HẲN (vòng tròn có bốn
 * vạch chỉ vào tâm) đọc nhanh hơn nhiều so với "chấm sáng to hơn một chút".
 */
const RETICLE_SPRITE_SIZE = 256;
function drawReticle(ctx: CanvasRenderingContext2D, size: number) {
  const half = size / 2;
  ctx.strokeStyle = "#fde047";
  ctx.lineCap = "round";

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(half, half, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();

  // Bốn vạch chỉ vào tâm, chừa khe hở để không lấp mất chính cái chấm.
  ctx.lineWidth = 9;
  for (let i = 0; i < 4; i++) {
    const angle = i * (Math.PI / 2);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(half + cos * size * 0.45, half + sin * size * 0.45);
    ctx.lineTo(half + cos * size * 0.36, half + sin * size * 0.36);
    ctx.stroke();
  }
}


/**
 * Shader điểm dùng cho ba lớp hạt của mạng vũ trụ — cùng cách làm với
 * galaxy-scene (PR #440). `pointsMaterial` cũ cho mọi hạt một cỡ đồng nhất
 * và sprite mềm rộng: sợi thành vệt sương mờ, nút sáng cộng dồn thành đốm
 * trắng không lõi. Shader này cho từng hạt cỡ riêng (`aSize` từ
 * cosmic-web), co giãn đúng phối cảnh nhưng kẹp trần/sàn theo pixel thật
 * (nhân dpr, cập nhật khi resize) nên hạt sắc ở mọi mức phóng và trên màn
 * hình mật độ cao; lõi + quầng mũ trong fragment giữ nút sáng có tâm rõ
 * mà không cần bloom hậu kỳ.
 */
const POINT_VERTEX = /* glsl */ `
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

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  uniform float uOpacity;
  uniform float uSoftness;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = exp(-d * d * mix(8.0, 2.6, uSoftness));
    float glow = exp(-d * d * mix(2.8, 1.2, uSoftness)) * mix(0.25, 0.6, uSoftness);
    float alpha = (core + glow) * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(vColor * alpha, alpha);
  }
`;

function PointLayer({
  geometry,
  opacity,
  softness,
  maxPoint,
}: {
  geometry: THREE.BufferGeometry;
  opacity: number;
  softness: number;
  maxPoint: number;
}) {
  const size = useThree((state) => state.size);
  const viewport = useThree((state) => state.viewport);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: POINT_VERTEX,
        fragmentShader: POINT_FRAGMENT,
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
        blending: THREE.AdditiveBlending,
      }),
    [maxPoint, opacity, softness],
  );
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => {
    material.uniforms.uScale.value =
      size.height / (2 * Math.tan(THREE.MathUtils.degToRad(45 / 2)));
    material.uniforms.uPixelRatio.value = viewport.dpr;
  }, [material, size.height, viewport.dpr]);
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/**
 * Mạng vũ trụ. Toàn bộ phần dựng hình nằm ở `@/lib/cosmic-web`.
 *
 * Tách ra khỏi component vì nó là hình học thuần tuý, không đụng gì tới React
 * — và vì nó đủ dài để che khuất phần còn lại của file này nếu để lẫn vào.
 */
function useCosmicWeb() {
  return useMemo(() => buildCosmicWeb(), []);
}

/**
 * Các cấu trúc có thật, kèm dấu "bạn đang ở đây" ở gốc toạ độ.
 *
 * Mô hình trước mọi chấm sáng như nhau nên mắt không biết nhìn vào đâu. Ở đây
 * vị trí của chúng ta được đánh dấu bằng một vòng sáng đập nhịp ngay giữa, và
 * các mốc quen thuộc được gắn tên — đó là những điểm neo để đọc phần còn lại.
 */
/**
 * Giữ dấu "bạn đang ở đây" ở nguyên một cỡ trên màn hình, bất kể camera đứng
 * gần hay xa.
 *
 * Dấu này vốn có kích thước cố định trong không gian cảnh: quả cầu bán kính
 * 0,28 đơn vị cộng vòng ngắm 2,6. Ở tầm nhìn mặc định, cách chừng 55 đơn vị,
 * đó là một chấm nhỏ đúng ý. Nhưng bay vào tới 3–5 đơn vị — đúng việc người
 * xem sẽ làm để tìm xem Ngân Hà nằm ở đâu — thì cùng cái chấm đó phình thành
 * một khối trắng chiếm nửa khung, và nó che mất chính thứ nó đang chỉ.
 *
 * Cách chữa là cho tỉ lệ chạy tỉ lệ thuận với khoảng cách tới camera: hai đại
 * lượng triệt tiêu nhau trong phép chiếu phối cảnh, nên cỡ trên màn hình
 * không đổi. Chặn trên để ở khoảng cách rất xa nó không nở thành một đốm.
 *
 * Chỉ áp cho dấu home. Các mốc khác là thiên thể có vị trí và kích thước
 * tương đối với nhau; phóng to mà chúng không lớn lên thì mới là sai.
 */
function HomeMarkerScale({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const world = useRef(new THREE.Vector3());

  useFrame(({ camera }) => {
    if (!group.current) return;
    group.current.getWorldPosition(world.current);
    const distance = camera.position.distanceTo(world.current);
    // 1/55 giữ đúng cỡ mà tầm nhìn mặc định đang cho
    group.current.scale.setScalar(
      THREE.MathUtils.clamp(distance / 55, 0.06, 1.4),
    );
  });

  return <group ref={group}>{children}</group>;
}

function Landmarks({
  sprite,
  showLabels,
  hiddenLabels,
  locale,
  onSelect,
  destinationId = null,
  targetRef,
  worldRef,
}: {
  sprite: THREE.Texture;
  showLabels: boolean;
  /** Mốc đích của chặng du hành hiện tại: nhãn luôn hiện kèm đường chỉ. */
  destinationId?: string | null;
  /** Tính ở `Web` bằng `useLabelDeclutter`, chung với nhãn vỏ tỉ lệ. */
  hiddenLabels: Set<string>;
  locale: string;
  onSelect: (id: string) => void;
  /** Hành trình thu phóng: neo bám mốc "nhà" (vị trí của Ngân Hà). */
  targetRef?: ZoomTargetRef;
  worldRef?: ZoomTargetWorldRef;
}) {
  const pulse = useRef<THREE.Mesh>(null);
  const reticle = useCanvasTexture(RETICLE_SPRITE_SIZE, drawReticle);

  // Chỉ còn nhịp đập của dấu "bạn đang ở đây". Việc giãn nhãn đã chuyển lên
  // `Web` để nó nhìn thấy cả nhãn vỏ tỉ lệ — xem `useLabelDeclutter`.
  useFrame(({ clock }) => {
    if (!pulse.current) return;
    const phase = (clock.elapsedTime % 2.4) / 2.4;
    pulse.current.scale.setScalar(1 + phase * 3);
    (pulse.current.material as THREE.Material).opacity = 0.5 * (1 - phase);
  });

  return (
    <group>
      {COSMIC_LANDMARKS.map((landmark) => {
        const position = landmarkPosition(landmark);
        const home = landmark.tier === "home";
        /* Trong hành trình thu phóng (có targetRef), vòng bấm của hành
           trình ngồi đúng điểm nhà với đường kính 44px trên màn hình:
           nhãn "Ngân Hà" ở độ cao thường sẽ dính sát vào vòng đó, trông
           như hai điều khiển dính làm một (quét mobile 2026-12-08, L13).
           Nâng nhãn nhà thêm 0,5 đơn vị chỉ trong ngữ cảnh này — trang
           Vũ trụ độc lập giữ nguyên. */
        const labelY =
          landmarkLabelY(home) + (home && targetRef ? 0.5 : 0);
        const color =
          landmark.tier === "home"
            ? "#fde047"
            : NODE_TIERS[landmark.tier].color;
        const isDestination = landmark.id === destinationId;

        return (
          <group key={landmark.id} position={position}>
            {/* Neo cho hành trình thu phóng: mốc "nhà" chính là Ngân Hà,
                đích của cấp này. Neo là con của nhóm mốc nên thừa hưởng
                cả vòng quay của mạng vũ trụ. */}
            {home && targetRef && (
              <TargetTracker targetRef={targetRef} worldRef={worldRef} />
            )}
            {home && (
              <HomeMarkerScale>
                <mesh ref={pulse}>
                  <sphereGeometry args={[0.28, 20, 20]} />
                  <meshBasicMaterial
                    color="#fde047"
                    transparent
                    opacity={0.5}
                    depthWrite={false}
                    side={THREE.BackSide}
                  />
                </mesh>

                {/* Vòng ngắm tĩnh — thứ thật sự trả lời "Ngân Hà ở đâu".
                    depthTest tắt để thiên hà phía trước không che mất nó. */}
                <sprite scale={[2.6, 2.6, 2.6]} renderOrder={10}>
                  <spriteMaterial
                    map={reticle}
                    transparent
                    opacity={0.95}
                    depthWrite={false}
                    depthTest={false}
                  />
                </sprite>

                {/* Cuống nối chấm với nhãn. Không có nó thì cái nhãn chỉ là
                    một viên thuốc lơ lửng gần đó, không chỉ đích xác chấm nào. */}
                <mesh position={[0, labelY / 2 + 0.14, 0]} renderOrder={10}>
                  <cylinderGeometry
                    args={[0.014, 0.014, labelY - 0.28, 6]}
                  />
                  <meshBasicMaterial
                    color="#fde047"
                    transparent
                    opacity={0.7}
                    depthWrite={false}
                    depthTest={false}
                  />
                </mesh>
              </HomeMarkerScale>
            )}

            {/* Đích của chặng du hành (Linh 2026-12-22: đến đâu phải
                có text chỉ vào đó): vòng ngắm + đường chỉ nối nhãn
                xuống đúng mốc. Mốc nhà đã có vòng ngắm + cuống riêng
                ở trên nên không vẽ chồng. */}
            {isDestination && !home && (
              <>
                <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
                  <ringGeometry args={[0.62, 0.7, 64]} />
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.95}
                    side={THREE.DoubleSide}
                    depthWrite={false}
                    depthTest={false}
                    toneMapped={false}
                  />
                </mesh>
                <mesh position={[0, labelY / 2, 0]} renderOrder={10}>
                  <cylinderGeometry args={[0.016, 0.016, labelY, 6]} />
                  <meshBasicMaterial
                    color={color}
                    transparent
                    opacity={0.85}
                    depthWrite={false}
                    depthTest={false}
                    toneMapped={false}
                  />
                </mesh>
              </>
            )}

            <sprite
              scale={home ? [1.5, 1.5, 1.5] : [0.85, 0.85, 0.85]}
              onClick={() => onSelect(landmark.id)}
              onPointerOver={() => (document.body.style.cursor = "pointer")}
              onPointerOut={() => (document.body.style.cursor = "auto")}
            >
              <spriteMaterial
                map={sprite}
                color={color}
                transparent
                opacity={home ? 1 : 0.9}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>

            {(isDestination ||
              (showLabels && !hiddenLabels.has(landmark.id))) && (
              <SceneLabel
                position={[0, labelY, 0]}
                scale={LANDMARK_SCALE}
                zIndexRange={[20, 0]}
              >
                <button
                  type="button"
                  onClick={() => onSelect(landmark.id)}
                  className={
                    home
                      ? "max-lg:min-h-11 inline-flex items-center rounded-full border border-yellow-300/70 bg-yellow-300/20 px-2.5 py-1 text-meta font-semibold whitespace-nowrap"
                      : "max-lg:min-h-11 inline-flex items-center rounded-full border border-white/20 bg-black/70 px-2 py-0.5 text-meta font-medium whitespace-nowrap transition-colors hover:border-white/60"
                  }
                  style={{ color }}
                >
                  {home ? "⭐ " : ""}
                  {locale === "en" ? landmark.nameEn : landmark.name}
                </button>
              </SceneLabel>
            )}
          </group>
        );
      })}
    </group>
  );
}

function ScaleShells({
  showLabels,
  hiddenLabels,
  locale,
}: {
  showLabels: boolean;
  /** Cùng tập với nhãn mốc — vỏ tỉ lệ trước đây không tránh đè gì cả. */
  hiddenLabels: Set<string>;
  locale: string;
}) {
  return (
    <group>
      {UNIVERSE_SCALES.filter((scale) => scale.radius !== null).map((scale) => (
        <group key={scale.id}>
          <mesh>
            <sphereGeometry args={[scale.radius as number, 48, 32]} />
            <meshBasicMaterial
              color={scale.color}
              wireframe
              transparent
              opacity={0.16}
              depthWrite={false}
            />
          </mesh>
          {showLabels && !hiddenLabels.has(`shell-${scale.id}`) && (
            <SceneLabel
              position={shellLabelPos(scale.radius as number)}
              scale={SHELL_SCALE}
              zIndexRange={[20, 0]}
            >
              <span
                className="rounded-full border border-white/20 bg-black/70 px-2.5 py-1 text-meta font-medium whitespace-nowrap"
                style={{ color: scale.color }}
              >
                {locale === "en" ? scale.nameEn : scale.name}
              </span>
            </SceneLabel>
          )}
        </group>
      ))}
    </group>
  );
}

function Web({
  settings,
  locale,
  onSelect,
  journeyStep = null,
  journeyReducedMotion = false,
  targetRef,
  worldRef,
}: {
  settings: UniverseSettings;
  locale: string;
  onSelect: (id: string) => void;
  /** Chặng du hành hiện tại; null khi không du hành. */
  journeyStep?: number | null;
  /** Giảm chuyển động: mạng về góc nhà ngay, không trượt. */
  journeyReducedMotion?: boolean;
  targetRef?: ZoomTargetRef;
  worldRef?: ZoomTargetWorldRef;
}) {
  const group = useRef<THREE.Group>(null);
  const sprite = useRadialSprite(STAR_SPRITE_SIZE, STAR_STOPS);
  const web = useCosmicWeb();

  // Một lượt giãn nhãn cho CẢ mốc lẫn vỏ tỉ lệ. Phải nằm ở đây chứ không nằm
  // trong hai component con: hai lượt riêng thì không lượt nào biết lượt kia
  // đã chiếm chỗ nào, và đó chính là lỗi nhãn đè lên nhau.
  const labelSlots = useLabelSlots(locale, settings.showScales);
  const hiddenLabels = useLabelDeclutter(labelSlots, settings.showLabels);

  const journeyStop =
    journeyStep !== null ? UNIVERSE_JOURNEY_STOPS[journeyStep] : undefined;

  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    if (journeyStop) {
      /* Du hành ngắm toạ độ mốc chưa quay nên mạng phải trượt về góc
         nhà, nếu không camera + nhãn chỉ đích lệch khỏi mốc thật
         (góc quay tích luỹ trước chuyến đi là tuỳ ý). */
      const k = journeyReducedMotion ? 1 : Math.min(1, delta * 1.6);
      group.current.rotation.y +=
        (journeyHomeRotation(group.current.rotation.y) -
          group.current.rotation.y) *
        k;
      return;
    }
    if (!settings.playing) return;
    // Delta đã mượt: delta thô theo nhịp khung hình không đều làm cả
    // mạng quay bước ngắn/bước dài luân phiên, nhãn neo theo mốc
    // ("208 Mly", "Đám Coma") rung lắc lên xuống — Linh báo
    // 2026-12-14, cùng họ lỗi hành tinh Hệ Mặt Trời PR #388.
    group.current.rotation.y +=
      smoothDelta(delta, clock.elapsedTime) * 0.03 * settings.speed;
  });

  return (
    <group ref={group}>
      {/* ---------------------------------------------- Thân các sợi vật chất
          Lớp này KHÔNG phải đường nối. Trước đây chỗ này là `lineSegments`
          nối tâm hai nút, và một đường kẻ sáng giữa hai chấm thì người xem
          đọc ra là tuyến đường — là quan hệ giữa hai vật thể. Filament không
          phải đường nối mà là vật chất: một dải khí và vật chất tối dày hàng
          chục triệu năm ánh sáng, thiên hà nằm TRONG nó chứ không ở hai đầu.

          Nên nó được dựng bằng hàng nghìn hạt mờ chồng lấn. Mỗi hạt một mình
          gần như vô hình; hình chỉ hiện ra ở chỗ chúng chồng nhau, đúng cách
          các mô phỏng N-body được dựng ảnh. */}
      {settings.showFilaments && (
        <PointLayer geometry={web.filamentFog} opacity={0.15} softness={0.85} maxPoint={24} />
      )}

      <PointLayer geometry={web.galaxies} opacity={0.9} softness={0.12} maxPoint={13} />

      <PointLayer geometry={web.nodes} opacity={0.85} softness={0.35} maxPoint={30} />

      {settings.scientific && (
        <Voids voids={web.voids} showLabels={settings.showLabels} />
      )}

      {settings.showScales && (
        <ScaleShells
          showLabels={settings.showLabels}
          hiddenLabels={hiddenLabels}
          locale={locale}
        />
      )}

      <Landmarks
        sprite={sprite}
        showLabels={settings.showLabels}
        hiddenLabels={hiddenLabels}
        locale={locale}
        onSelect={onSelect}
        destinationId={journeyStop?.landmarkId ?? null}
        targetRef={targetRef}
        worldRef={worldRef}
      />

      {journeyStop && (
        <JourneyRegionMarker stop={journeyStop} locale={locale} />
      )}
    </group>
  );
}

/**
 * Nhãn chỉ đích cho chặng toàn cảnh không gắn mốc có tên (sợi vật
 * chất, toàn cảnh mạng vũ trụ): vòng lớn khoanh vùng quanh tâm cảnh
 * + đường chỉ lên nhãn tên chặng. Chặng có mốc trả null ở đây vì mốc
 * đích tự mang vòng ngắm + đường chỉ + nhãn (xem Landmarks).
 */
function JourneyRegionMarker({
  stop,
  locale,
}: {
  stop: (typeof UNIVERSE_JOURNEY_STOPS)[number];
  locale: string;
}) {
  const region = journeyRegionMarker(stop);
  if (!region) return null;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={10}>
        <ringGeometry
          args={[region.ringRadius - 0.06, region.ringRadius + 0.06, 128]}
        />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      <mesh position={[0, region.labelHeight / 2, 0]} renderOrder={10}>
        <cylinderGeometry args={[0.03, 0.03, region.labelHeight, 6]} />
        <meshBasicMaterial
          color="#7dd3fc"
          transparent
          opacity={0.7}
          depthWrite={false}
          depthTest={false}
          toneMapped={false}
        />
      </mesh>
      <SceneLabel
        position={[0, region.labelHeight, 0]}
        scale={1}
        zIndexRange={[30, 0]}
      >
        <span className="inline-flex items-center rounded-full border border-sky-300 bg-black/70 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-sky-300">
          {locale === "en" ? stop.nameEn : stop.name}
        </span>
      </SceneLabel>
    </group>
  );
}

/**
 * Khoanh các khoảng rỗng lớn — chỉ ở chế độ khoa học.
 *
 * Void là thứ khó thấy nhất trong mạng vũ trụ, vì mắt đọc chỗ SÁNG chứ không
 * đọc chỗ tối: người xem thấy sợi và nút, rồi kết luận phần còn lại là nền.
 * Nhưng phần còn lại mới chiếm gần hết thể tích, và đó là điều đáng nói nhất
 * về cấu trúc lớn.
 *
 * Vẽ bằng lưới cầu thưa thay vì mặt cầu trong suốt: mặt trong suốt cộng dồn
 * qua nhiều lớp sẽ thành một khối sữa che mất chính các sợi, còn lưới thì để
 * lộ mọi thứ bên trong nó.
 */
function Voids({
  voids,
  showLabels,
}: {
  voids: import("@/lib/cosmic-web").CosmicVoid[];
  showLabels: boolean;
}) {
  return (
    <group>
      {voids.map((cosmicVoid, index) => (
        <group
          key={index}
          position={[
            cosmicVoid.centre.x,
            cosmicVoid.centre.y,
            cosmicVoid.centre.z,
          ]}
        >
          {/* Lưới + vỏ mờ đủ đậm để bật khoa học khác rõ ngay
              (trước opacity 0,13 xám chìm trong sợi sao). */}
          <mesh>
            <sphereGeometry args={[cosmicVoid.radius, 24, 16]} />
            <meshBasicMaterial
              color="#a78bfa"
              wireframe
              transparent
              opacity={0.38}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[cosmicVoid.radius, 32, 24]} />
            <meshBasicMaterial
              color="#8b5cf6"
              transparent
              opacity={0.05}
              depthWrite={false}
            />
          </mesh>

          {showLabels && (
            <SceneLabel scale={SHELL_SCALE} zIndexRange={[8, 0]}>
              <span className="rounded-full bg-stage-panel/80 px-2 py-0.5 font-mono text-meta whitespace-nowrap text-stage-dim">
                {voidDiameterMly(cosmicVoid).toLocaleString()} Mly
              </span>
            </SceneLabel>
          )}
        </group>
      ))}
    </group>
  );
}

/**
 * Chuyến du hành qua vũ trụ: camera bay tới từng chặng trong
 * `UNIVERSE_JOURNEY_STOPS` rồi dừng đọc, cùng ngôn ngữ với TourRig của
 * trang Ngân Hà. Khác ở ba điểm theo brief: tạm dừng được (kể cả khi
 * người dùng tự kéo cảnh), thoát thì camera TRẢ VỀ vị trí trước chuyến
 * bay, và `prefers-reduced-motion` thì không bay — camera đặt thẳng vào
 * từng chặng, không tự chuyển chặng, người xem tự bấm tiếp/lùi.
 */
export type UniverseJourneySceneProps = {
  active: boolean;
  step: number;
  paused: boolean;
  reducedMotion: boolean;
  /** Hết thời gian dừng ở một chặng. */
  onAdvance: () => void;
  /** Người dùng tự kéo/phóng cảnh giữa chuyến bay. */
  onUserDrag: () => void;
};

function JourneyRig({
  journey,
  controls,
}: {
  journey: UniverseJourneySceneProps;
  controls: React.RefObject<OrbitControlsImpl | null>;
}) {
  const dwell = useRef(0);
  const lastStep = useRef(-1);
  const saved = useRef<{
    position: THREE.Vector3;
    target: THREE.Vector3;
  } | null>(null);
  const restoring = useRef(false);
  const target = useMemo(() => new THREE.Vector3(), []);
  const desired = useMemo(() => new THREE.Vector3(), []);
  const outward = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const { camera } = state;
    const orbit = controls.current;

    if (!journey.active) {
      // Thoát/kết thúc: trả camera về đúng chỗ trước chuyến bay rồi mới
      // trao quyền lại. Không có saved nghĩa là chưa từng bay.
      if (saved.current) {
        if (journey.reducedMotion) {
          camera.position.copy(saved.current.position);
          orbit?.target.copy(saved.current.target);
          orbit?.update();
          saved.current = null;
          restoring.current = false;
          return;
        }
        restoring.current = true;
        // P2-7 demand: đang trả camera về chỗ cũ thì xin khung tiếp.
        state.invalidate();
        const k = Math.min(1, delta * 1.6);
        camera.position.lerp(saved.current.position, k);
        orbit?.target.lerp(saved.current.target, k);
        orbit?.update();
        if (camera.position.distanceTo(saved.current.position) < 0.05) {
          camera.position.copy(saved.current.position);
          orbit?.target.copy(saved.current.target);
          orbit?.update();
          saved.current = null;
          restoring.current = false;
        }
      }
      dwell.current = 0;
      lastStep.current = -1;
      return;
    }

    if (!saved.current) {
      saved.current = {
        position: camera.position.clone(),
        target: orbit ? orbit.target.clone() : new THREE.Vector3(),
      };
      restoring.current = false;
    }

    // Tạm dừng (nút bấm hoặc người dùng tự kéo): rig buông camera hoàn
    // toàn, người xem xoay/phóng tự do; bấm tiếp tục thì bay tiếp.
    if (journey.paused) return;

    const stop = UNIVERSE_JOURNEY_STOPS[journey.step];
    if (!stop) return;
    if (lastStep.current !== journey.step) {
      lastStep.current = journey.step;
      dwell.current = 0;
    }

    target.set(...journeyTarget(stop));
    // Đứng lùi khỏi điểm ngắm: mốc xa gốc thì lùi theo hướng từ gốc ra
    // mốc; mốc gần gốc (Ngân Hà, Cụm địa phương) thì giữ hướng camera
    // hiện tại để không vung máy qua phía bên kia.
    outward.copy(target).setY(0);
    if (outward.lengthSq() < 1) {
      outward.copy(camera.position).sub(target).setY(0);
    }
    if (outward.lengthSq() < 1e-6) outward.set(0, 0, 1);
    outward.normalize().multiplyScalar(stop.distance);
    desired.copy(target).add(outward).setY(target.y + stop.height);

    if (journey.reducedMotion) {
      camera.position.copy(desired);
      orbit?.target.copy(target);
      orbit?.update();
      return;
    }

    camera.position.lerp(desired, Math.min(1, delta * 0.9));
    orbit?.target.lerp(target, Math.min(1, delta * 1.4));
    orbit?.update();

    if (camera.position.distanceTo(desired) < 0.4) {
      dwell.current += delta;
      // Lời dẫn dài hơn trang Ngân Hà (3,2s) nên dừng đọc lâu hơn.
      if (dwell.current > 5) {
        dwell.current = 0;
        journey.onAdvance();
      }
    }
  });

  return null;
}

/** Đưa camera về khoảng cách mà thanh tỉ lệ đang chọn. */
function ScaleRig({
  distance,
  enabled,
}: {
  distance: number;
  /** Tắt trong lúc du hành: JourneyRig giữ quyền camera. */
  enabled: boolean;
}) {
  const previous = useRef(distance);
  // Chỉ ép camera khi thanh tỉ lệ vừa đổi; xong thì trả quyền lại cho người xem
  const animating = useRef(false);

  if (!enabled) {
    // Nuốt thay đổi thanh tỉ lệ trong lúc du hành để lúc thoát, camera
    // trả về chỗ cũ chứ không bị thanh tỉ lệ giành mất.
    previous.current = distance;
    animating.current = false;
  } else if (previous.current !== distance) {
    previous.current = distance;
    animating.current = true;
  }

  useFrame((state, delta) => {
    const { camera } = state;
    if (!enabled || !animating.current) return;
    // P2-7 demand: còn đang trượt tới khoảng cách mới thì xin khung tiếp.
    state.invalidate();

    const current = camera.position.length();
    if (Math.abs(current - distance) < 0.05) {
      animating.current = false;
      return;
    }

    const next = THREE.MathUtils.lerp(
      current,
      distance,
      Math.min(1, delta * 2),
    );
    camera.position.setLength(next);
  });

  return null;
}

export function UniverseScene({
  settings,
  locale,
  onSelect,
  targetRef,
  centerRef,
  journey,
}: {
  settings: UniverseSettings;
  locale: string;
  onSelect?: (id: string) => void;
  /** Hành trình thu phóng: hộp nhận toạ độ màn hình của Ngân Hà mỗi khung. */
  targetRef?: ZoomTargetRef;
  /** Hành trình thu phóng: hộp lệnh trượt camera đưa Ngân Hà về giữa khung. */
  centerRef?: CenterTargetRef;
  /** Chuyến du hành qua vũ trụ; bỏ trống ở ngữ cảnh thu phóng. */
  journey?: UniverseJourneySceneProps;
}) {
  const targetWorldRef = useRef<THREE.Vector3 | null>(null);
  const lowPower = useLowPower();
  const controls = useRef<OrbitControlsImpl>(null);
  // PERF-10: nhịp nền như cũ (demand khi tạm dừng), ngoài viewport/tab ẩn thì never.
  const sceneLoop = useSceneFrameloop(
    !settings.playing && !journey?.active ? "demand" : "always",
  );
  return (
    <SceneErrorBoundary name="universe">
      <Canvas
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
        /* P2-7: tạm dừng quay + không du hành thì cảnh tĩnh — demand
           (nhịp đập dấu "bạn đang ở đây" cũng dừng theo, đúng nghĩa
           tạm dừng). Rig tỉ lệ/du hành tự invalidate khi còn bay. */
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: [0, 8, 26], fov: 45, near: 0.1, far: 400 }}
        dpr={lowPower ? [1, 1.25] : [1, 2]}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl }) => {
          // Cùng phơi sáng Hệ Mặt Trời/Ngân Hà để ba cảnh một hệ hình ảnh.
          gl.toneMappingExposure = 1.12;
        }}
      >
        <InvalidateOnRender />
        <color attach="background" args={["#02030a"]} />
        {/* Sương làm điểm ở xa chìm dần vào nền: không có nó thì mọi chấm sáng
            như nhau và cấu trúc trông phẳng như một mạng lưới hai chiều. */}
        <fog attach="fog" args={["#02030a", 14, 52]} />

        <Web
          settings={settings}
          locale={locale}
          onSelect={onSelect ?? (() => {})}
          journeyStep={journey?.active ? journey.step : null}
          journeyReducedMotion={journey?.reducedMotion ?? false}
          targetRef={targetRef}
          worldRef={targetWorldRef}
        />

        {centerRef && (
          <CenterTargetRig centerRef={centerRef} worldRef={targetWorldRef} />
        )}

        {journey && <JourneyRig journey={journey} controls={controls} />}

        <ScaleRig distance={settings.distance} enabled={!journey?.active} />

        {/* Khai báo thẳng thao tác chạm thay vì dựa vào mặc định: một ngón xoay,
            hai ngón vừa chụm để phóng to thu nhỏ vừa rê. Pan phải bật, nếu không
            thì cử chỉ hai ngón mặc định (DOLLY_PAN) bị vô hiệu một nửa. */}
        <OrbitControls
          ref={controls}
          makeDefault
          /* Người dùng tự kéo/phóng giữa chuyến du hành thì tạm dừng
             chuyến bay thay vì giành camera với rig. */
          onStart={() => {
            if (journey?.active && !journey.paused) journey.onUserDrag();
          }}
          enablePan
          enableZoom
          enableDamping
          dampingFactor={0.06}
          minDistance={2}
          maxDistance={70}
          zoomSpeed={0.8}
          rotateSpeed={0.5}
          panSpeed={0.7}
          touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
