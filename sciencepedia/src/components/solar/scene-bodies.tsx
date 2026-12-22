"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { SceneLabel } from "@/lib/three/scene-label";
import * as THREE from "three";

import { useProgressiveTexture } from "@/components/solar/use-progressive-texture";
import {
  TargetTracker,
  type ZoomTargetRef,
  type ZoomTargetWorldRef,
} from "@/components/zoom/target-tracker";
import {

  SUN,

  DWARF_PLANETS,
  educationalOrbit,
  educationalOrbitAu,
  MOONS,
  NAMED_ASTEROIDS,

  realScaleOrbit,
  realScaleRadius,
  SATURN_RING_TEXTURE,
  type Planet,
} from "@/lib/solar-data";
import {
  BASE_TIME_RATE,
  smoothDelta,
  type SceneSettings,
} from "./scene-shared";
import { OrbitPath, orbitPoint } from "./scene-orbits";
import type { RegisterBody } from "./camera-rig";

// ------------------------------------------------------------------ Mặt Trời

export function Sun({ radius }: { radius: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const map = useProgressiveTexture(SUN.texture);

  useFrame((state, delta) => {
    if (ref.current)
      ref.current.rotation.y +=
        smoothDelta(delta, state.clock.elapsedTime) * 0.05;
  });

  return (
    <group>
      <mesh ref={ref}>
        <sphereGeometry args={[radius, 64, 64]} />
        <meshBasicMaterial
          key={map ? "textured" : "flat"}
          map={map}
          color={map ? "#ffffff" : SUN.color}
          toneMapped={false}
        />
      </mesh>

      {/* Quầng sáng: hai lớp cầu trong suốt, rẻ hơn nhiều so với bloom pass */}
      <mesh scale={1.18}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial
          color="#ffd166"
          transparent
          opacity={0.18}
          side={THREE.BackSide}
        />
      </mesh>
      <mesh scale={1.45}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial
          color="#ff9e2c"
          transparent
          opacity={0.07}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Ánh nắng KHÔNG suy giảm theo khoảng cách (decay=0).

          Bán kính quỹ đạo trong cảnh đã nén (căn bậc hai / log), nên suy
          giảm vật lý 1/r² cho tỉ lệ chiếu sáng 76 lần giữa Sao Thuỷ và Sao
          Hải Vương (đo được 122 → 1,6 ở cường độ cũ 6000/decay 2): hành
          tinh trong cháy trắng, hành tinh ngoài xám phẳng — đúng phàn nàn
          "nhợt, phẳng" 2026-12-14. Nắng thật ở thang nén này phải coi như
          đều; chênh lệch ngày/đêm trên từng quả cầu vẫn giữ nguyên. */}
      <pointLight intensity={2.6} distance={0} decay={0} color="#fff2d0" />
    </group>
  );
}

// ------------------------------------------------------------------ Quỹ đạo

/**
 * Vòng quỹ đạo. Dùng <primitive> với THREE.Line vì thẻ <line> của R3F trùng tên
 * với phần tử SVG <line> và bị TypeScript hiểu nhầm.
 * Đối tượng được memo hoá — nếu tạo mới mỗi lần render, R3F sẽ gắn lại liên tục.
 */
/* ══════════════════════════════════════════════════ Quỹ đạo elip và nghiêng

   Ba đại lượng quyết định hình một quỹ đạo trong cảnh này:

   · bán trục lớn  — đã có, từ `educationalOrbit` hoặc `realScaleOrbit`
   · độ lệch tâm   — kéo vòng tròn thành elip và đẩy Mặt Trời khỏi tâm
   · độ nghiêng    — xoay cả mặt phẳng quỹ đạo quanh trục x

   ## Vì sao Mặt Trời không ở tâm elip

   Nó ở TIÊU ĐIỂM. Đó là định luật Kepler thứ nhất, và nó là toàn bộ lý do
   khoảng cách tới Mặt Trời thay đổi trong một vòng. Vẽ elip mà đặt Mặt Trời
   vào tâm thì có hình elip nhưng mất đúng cái ý nghĩa của nó: mọi điểm trên
   quỹ đạo vẫn cách đều, và người xem không hiểu vì sao lại phải vẽ elip.

   Khoảng cách từ tâm elip tới tiêu điểm là c = a·e, nên dịch cả quỹ đạo đi
   một đoạn c theo trục lớn là Mặt Trời rơi đúng vào tiêu điểm.

   ## Độ nghiêng nhỏ nhưng không bỏ được

   Tám hành tinh nghiêng dưới 7°, nhìn từ trên xuống gần như không thấy. Nhưng
   nghiêng cảnh đi một chút là thấy ngay các quỹ đạo không nằm trong cùng một
   mặt phẳng — và đó là lý do nhật thực không xảy ra mỗi tháng. Hành tinh lùn
   thì không cần nghiêng cảnh cũng thấy: Eris 44°. */


/**
 * Vành đai có dải alpha thật (Sao Thổ) hoặc màu phẳng (Sao Thiên Vương).
 *
 * `RingGeometry` trải UV theo mặt phẳng xy, nên dán thẳng dải alpha ngang
 * sẽ cho vệt thẳng chứ không phải vòng đồng tâm. Phải viết lại uv.x thành
 * tỉ lệ bán kính (0 ở mép trong, 1 ở mép ngoài) — dải alpha của Solar
 * System Scope chính là độ đục theo khoảng cách từ tâm, khe Cassini nằm
 * sẵn trong đó. Chưa nạp xong ảnh thì giữ màu phẳng cũ.
 */
function RingBand({
  radius,
  ring,
  map,
}: {
  radius: number;
  ring: { inner: number; outer: number; color: string; opacity: number };
  map: THREE.Texture | null;
}) {
  const geometry = useMemo(() => {
    const inner = radius * ring.inner;
    const outer = radius * ring.outer;
    const geo = new THREE.RingGeometry(inner, outer, 160, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    return geo;
  }, [radius, ring.inner, ring.outer]);

  return (
    <mesh geometry={geometry} rotation={[Math.PI / 2, 0, 0]}>
      <meshBasicMaterial
        key={map ? "ring-textured" : "ring-flat"}
        map={map}
        color={ring.color}
        transparent
        opacity={map ? 1 : ring.opacity}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

/** Hành tinh có quầng khí quyển nhìn thấy được ở rìa đĩa. */
const ATMOSPHERE: Record<string, string> = {
  earth: "#4da3ff",
  venus: "#e8c07a",
};

/**
 * Quầng sáng rìa khí quyển: vỏ cầu lớn hơn hành tinh 2,5%, độ sáng theo
 * Fresnel (mạnh nhất ở rìa đĩa, tắt ở tâm) cộng dồn — rẻ hơn bloom và
 * không cần hậu kỳ. Chỉ là gợi ý thị giác của lớp khí, không phải mô hình
 * tán xạ; màu lấy theo khí quyển thật (xanh Trái Đất, vàng kem Sao Kim).
 */
function AtmosphereRim({ radius, color }: { radius: number; color: string }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) } },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vView = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: `
          uniform vec3 uColor;
          varying vec3 vNormal;
          varying vec3 vView;
          void main() {
            float rim = pow(1.0 - abs(dot(normalize(vNormal), normalize(vView))), 3.0);
            gl_FragColor = vec4(uColor, rim * 0.55);
          }`,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    [color],
  );
  return (
    <mesh material={material} scale={1.025}>
      <sphereGeometry args={[radius, 48, 48]} />
    </mesh>
  );
}

// ------------------------------------------------------------------ Hành tinh

export function PlanetBody({
  planet,
  settings,
  selected,
  tourTarget = false,
  onSelect,
  locale,
  realLongitude,
  targetRef,
  worldRef,
  registerBody,
}: {
  planet: Planet;
  settings: SceneSettings;
  selected: boolean;
  /** Đích chuyến bay hiện tại: nhãn lớn hơn, đường chỉ chạm đỉnh thân. */
  tourTarget?: boolean;
  onSelect: (id: string) => void;
  locale: string;
  /** Hành trình thu phóng: chỉ Trái Đất nhận hộp này — neo nằm trong nhóm
      thân nên bám theo hành tinh trên quỹ đạo. */
  targetRef?: ZoomTargetRef;
  worldRef?: ZoomTargetWorldRef;
  /** Kinh độ hoàng đạo thật lấy từ JPL Horizons, radian; undefined thì dùng góc tượng trưng */
  realLongitude?: number;
  /** Đăng ký thân hành tinh cho rig camera bay tới khi được chọn. */
  registerBody?: RegisterBody;
}) {
  const orbitRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Mesh>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  // Bản đồ bề mặt về tới đâu thay tới đó; trước khi có thì dùng màu phẳng.
  const map = useProgressiveTexture(planet.texture);
  // Dải alpha vành đai chỉ Sao Thổ có; hành tinh khác truyền null, hook
  // không nạp gì. Vành Sao Thiên Vương giữ màu phẳng như cũ.
  const ringMap = useProgressiveTexture(
    planet.id === "saturn" ? SATURN_RING_TEXTURE : null,
  );

  const orbitRadius = settings.realScale
    ? realScaleOrbit(planet)
    : educationalOrbit(planet);
  const radius = settings.realScale
    ? realScaleRadius(planet)
    : planet.displayRadius;

  /**
   * Góc xuất phát trên quỹ đạo.
   *
   * Có dữ liệu Horizons thì dùng kinh độ hoàng đạo thật, nên cấu hình các hành
   * tinh trong cảnh khớp với bầu trời hôm nay. Không có thì quay lại góc suy ra
   * từ id — cố định để các hành tinh không chồng lên nhau, nhưng không mang ý
   * nghĩa vật lý nào.
   */
  const startAngle = useMemo(() => {
    if (realLongitude !== undefined) return realLongitude;
    return (
      ([...planet.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
        360) *
      (Math.PI / 180)
    );
  }, [planet.id, realLongitude]);

  /*
   * Góc trên quỹ đạo, giữ trong ref chứ không trong state: nó đổi mỗi khung
   * hình, và một state đổi 60 lần mỗi giây sẽ render lại cả cây React 60 lần
   * mỗi giây để vẽ đúng thứ mà three.js đã vẽ xong.
   */
  const angleRef = useRef(startAngle);
  const bodyRef = useRef<THREE.Group>(null);

  /*
   * Vị trí khởi tạo và góc nghiêng trục phải là tham chiếu ỔN ĐỊNH.
   *
   * `position={orbitPoint(...)}` tạo Vector3 mới mỗi lần render, và
   * R3F áp lại mọi prop đổi tham chiếu — hành tinh bị đặt về vị trí
   * xuất phát ở mỗi lần component render lại (texture nạp xong,
   * chọn hành tinh, gạt công tắc). Đang chạy thì useFrame ghi đè
   * trước khung vẽ kế nên không thấy; đang tạm dừng thì hành tinh
   * nhảy hẳn về điểm xuất phát và đứng đó. Mảng `rotation` mới mỗi
   * render cũng reset góc tự quay về 0 theo cùng cơ chế.
   */
  const initialPosition = useMemo(
    () =>
      orbitPoint(
        orbitRadius,
        planet.eccentricity,
        THREE.MathUtils.degToRad(planet.inclinationDeg),
        startAngle,
      ),
    [orbitRadius, planet.eccentricity, planet.inclinationDeg, startAngle],
  );
  const tiltRotation = useMemo<[number, number, number]>(
    () => [0, 0, THREE.MathUtils.degToRad(planet.axialTilt)],
    [planet.axialTilt],
  );

  useFrame((state, delta) => {
    if (!settings.playing) return;
    const step =
      smoothDelta(delta, state.clock.elapsedTime) *
      settings.speed *
      BASE_TIME_RATE;

    angleRef.current += step * planet.orbitSpeed * 0.28;

    /*
     * Đặt vị trí thay vì xoay một nhóm cha.
     *
     * Cách cũ để hành tinh ở khoảng cách cố định rồi xoay cả nhóm quanh trục
     * y — chỉ vẽ được vòng tròn. Quỹ đạo elip có bán kính đổi theo góc, và
     * quỹ đạo nghiêng còn có cả thành phần theo trục y, nên vị trí phải tính
     * từng khung.
     */
    if (bodyRef.current) {
      bodyRef.current.position.copy(
        orbitPoint(
          orbitRadius,
          planet.eccentricity,
          THREE.MathUtils.degToRad(planet.inclinationDeg),
          angleRef.current,
        ),
      );
    }

    if (spinRef.current) {
      spinRef.current.rotation.y += step * planet.spinSpeed * 0.6;
    }
  });

  /*
   * Occlusion nhãn (TOOL-11): nhãn Html không có chiều sâu nên hành
   * tinh phía sau Mặt Trời vẫn hiện tên xuyên qua đĩa nắng — đọc sai
   * vị trí. Mỗi khung, kiểm tra đoạn camera→hành tinh có đi qua đĩa
   * Mặt Trời (tâm gốc toạ độ) không; có thì mờ nhãn xuống 12% thay vì
   * ẩn hẳn, để người xem vẫn lần được hành tinh sắp ló ra. Chạy cả
   * khi tạm dừng vì camera vẫn xoay được. Toán thuần, không raycast
   * vào cảnh — một phép chiếu vector cho mỗi hành tinh.
   */
  useFrame((state, delta) => {
    const label = labelRef.current;
    const body = bodyRef.current;
    if (!label || !body) return;
    const cam = state.camera.position;
    const planetPos = body.position;
    const dx = planetPos.x - cam.x;
    const dy = planetPos.y - cam.y;
    const dz = planetPos.z - cam.z;
    const lenSq = dx * dx + dy * dy + dz * dz;
    const t = lenSq > 0 ? -(cam.x * dx + cam.y * dy + cam.z * dz) / lenSq : 0;
    let occluded = false;
    if (t > 0 && t < 1) {
      const cx = cam.x + dx * t;
      const cy = cam.y + dy * t;
      const cz = cam.z + dz * t;
      const sunRadius = settings.realScale ? 2.2 : SUN.displayRadius;
      occluded =
        cx * cx + cy * cy + cz * cz < (sunRadius * 1.15) ** 2;
    }
    const target = occluded ? 0.12 : 1;
    const current = Number(label.style.opacity || 1);
    const next = THREE.MathUtils.damp(current, target, 10, delta);
    label.style.opacity = String(next);
  });

  const moons = MOONS.filter((moon) => moon.planetId === planet.id);

  // Đăng ký cho rig camera: khung hình phải chứa cả vành đai nếu có.
  const frameRadius = planet.ring ? radius * planet.ring.outer : radius;
  useEffect(() => {
    registerBody?.(planet.id, bodyRef.current, frameRadius);
    return () => registerBody?.(planet.id, null, 0);
  }, [registerBody, planet.id, frameRadius]);

  return (
    <group ref={orbitRef}>
      <group ref={bodyRef} position={initialPosition}>
        {targetRef && <TargetTracker targetRef={targetRef} worldRef={worldRef} />}
        {settings.showMoons &&
          moons.map((moon, index) => (
            <MoonBody
              key={moon.id}
              moon={moon}
              planetRadius={radius}
              planetRealRadiusKm={planet.realRadiusKm}
              index={index}
              settings={settings}
              locale={locale}
            />
          ))}

        {/*
          Nghiêng trục ở nhóm CHA, tự quay ở mesh con — không gộp hai góc
          vào một Euler.

          Bản cũ đặt rotation=[0,0,tilt] trên chính mesh rồi cộng
          rotation.y mỗi khung. Euler XYZ của three.js nhân Ry·Rz, nên cực
          hành tinh không đứng yên mà đảo quanh trục y thành một hình nón
          nửa góc bằng độ nghiêng: cực Sao Thổ quét 53° trong 23 giây, Sao
          Thiên Vương 164° — quả cầu trông như nhấp nhô/lăn trong vành đai
          đứng yên (Linh báo 2026-12-14, sau khi PR #388 chữa phần nhịp
          khung hình). Tách hai tầng thì cực cố định trong không gian và
          hành tinh quay quanh đúng trục nghiêng của nó, cùng cách
          globe-scene.tsx đã làm. Vành đai nằm trong nhóm nghiêng nên mặt
          phẳng vành luôn là mặt phẳng xích đạo.
        */}
        <group rotation={tiltRotation}>
          <mesh
            ref={spinRef}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(planet.id);
            }}
            onPointerOver={() => (document.body.style.cursor = "pointer")}
            onPointerOut={() => (document.body.style.cursor = "auto")}
          >
            <sphereGeometry args={[radius, 64, 64]} />
            <meshStandardMaterial
              key={map ? "textured" : "flat"}
              map={map}
              color={map ? "#ffffff" : planet.color}
              emissive={planet.emissive ?? "#000000"}
              emissiveIntensity={planet.emissive ? 0.1 : 0}
              roughness={0.95}
              metalness={0}
            />
          </mesh>

          {ATMOSPHERE[planet.id] && (
            <AtmosphereRim radius={radius} color={ATMOSPHERE[planet.id]} />
          )}

          {/* Vành đai (Sao Thổ, Sao Thiên Vương) — mặt phẳng xích đạo */}
          {planet.ring && (
            <RingBand
              radius={radius}
              ring={planet.ring}
              map={ringMap}
            />
          )}
        </group>

        {/* Vòng sáng đánh dấu hành tinh đang chọn */}
        {selected && (
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <ringGeometry args={[radius * 1.5, radius * 1.62, 64]} />
            <meshBasicMaterial color="#ffd166" side={THREE.DoubleSide} />
          </mesh>
        )}

        {/* Nhãn trong cảnh KHÔNG dùng backdrop-blur: mỗi nhãn là một
            lớp DOM di chuyển mỗi khung hình, và ~20 lớp blur trên
            canvas WebGL là chi phí compositing đủ làm nhịp khung
            hình gãy — một phần của lỗi rung lắc 2026-12-14. Nền đen
            mờ đục hơn một nấc bù lại độ đọc. */}
        {tourTarget ? (
          <SceneLabel
            position={[0, radius, 0]}
            scale={1}
            zIndexRange={[30, 20]}
            wrapperClass="pointer-events-none"
          >
            <span className="flex -translate-y-full flex-col items-center">
              <span className="rounded-full border border-amber-300/60 bg-black/75 px-2.5 py-1 text-xs font-semibold whitespace-nowrap text-white">
                {locale === "en" ? planet.nameEn : planet.name}
              </span>
              <span aria-hidden className="h-12 w-px bg-amber-300/90" />
              <span
                aria-hidden
                className="size-1.5 rounded-full bg-amber-300"
              />
            </span>
          </SceneLabel>
        ) : (
          settings.showLabels && (
            <SceneLabel
              position={[0, radius + 0.55, 0]}
              scale={0.7}
              wrapperClass="pointer-events-none"
            >
              <span
                ref={labelRef}
                className="rounded-full bg-black/65 px-2 py-0.5 text-meta font-medium whitespace-nowrap text-white"
              >
                {locale === "en" ? planet.nameEn : planet.name}
              </span>
            </SceneLabel>
          )
        )}
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ Cảnh


/**
 * Một vệ tinh, quay quanh hành tinh mẹ.
 *
 * ## Bán kính quỹ đạo phải nén, và nén rất mạnh
 *
 * Quỹ đạo Mặt Trăng rộng 384.400 km trong khi Trái Đất bán kính 6.371 km —
 * tỉ lệ 60:1. Vẽ đúng tỉ lệ đó thì ở cỡ Trái Đất trong cảnh này, Mặt Trăng
 * nằm cách xa hơn cả khoảng cách tới Sao Kim, và bốn vệ tinh của Sao Mộc
 * trải rộng hơn cả vành đai tiểu hành tinh.
 *
 * Nén bằng logarit của tỉ lệ thật giữ được THỨ TỰ — Io trong cùng, Callisto
 * ngoài cùng, đúng như thực tế — trong khi kéo cả bốn về khoảng 3 tới 5 lần
 * bán kính hành tinh. Cái mất là tỉ lệ khoảng cách; cái giữ là cấu trúc, và
 * ở khung hình này thì chỉ giữ được một trong hai.
 */
export function MoonBody({
  moon,
  planetRadius,
  planetRealRadiusKm,
  index,
  settings,
  locale,
}: {
  moon: (typeof MOONS)[number];
  planetRadius: number;
  planetRealRadiusKm: number;
  index: number;
  settings: SceneSettings;
  locale: string;
}) {
  const group = useRef<THREE.Group>(null);
  const angle = useRef((index * Math.PI * 2) / 3);

  const orbit =
    planetRadius *
    (2 + Math.log10(moon.orbitKm / planetRealRadiusKm) * 1.6);

  // Bán kính vẽ theo tỉ lệ thật so với hành tinh, nhưng có sàn để vệ tinh
  // nhỏ nhất không teo thành vô hình.
  const size = Math.max(
    planetRadius * 0.09,
    planetRadius * (moon.realRadiusKm / planetRealRadiusKm) * 0.6,
  );

  useFrame((state, delta) => {
    if (!settings.playing || !group.current) return;
    /*
     * Dấu của `periodDays` mang thông tin: Triton âm vì nó nghịch hành, quay
     * ngược chiều Sao Hải Vương tự quay. Chia cho chu kỳ nên dấu đi thẳng vào
     * chiều quay, không cần xử lý riêng.
     */
    angle.current +=
      (smoothDelta(delta, state.clock.elapsedTime) *
        settings.speed *
        BASE_TIME_RATE *
        2.2) /
      moon.periodDays;
    group.current.position.set(
      Math.cos(angle.current) * orbit,
      0,
      Math.sin(angle.current) * orbit,
    );
  });

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[size, 16, 16]} />
        <meshStandardMaterial color={moon.color} roughness={0.9} />
      </mesh>

      {settings.showLabels && (
        <SceneLabel scale={0.8} zIndexRange={[8, 0]}>
          <span className="rounded-full bg-black/65 px-1.5 py-0.5 text-meta whitespace-nowrap text-white/80">
            {locale === "en" ? moon.nameEn : moon.name}
          </span>
        </SceneLabel>
      )}
    </group>
  );
}

/**
 * Hành tinh lùn và ba tiểu hành tinh có tên.
 *
 * Chúng đứng yên chứ không chuyển động: chu kỳ của Eris là 558 năm, và ở tốc
 * độ mà Trái Đất đi hết một vòng trong vài giây thì Eris nhích được vài phần
 * nghìn độ — chuyển động không quan sát được, chỉ tốn thêm phép tính mỗi
 * khung hình.
 *
 * Vẽ chúng nhỏ và có nhãn chứ không theo tỉ lệ: Sao Diêm Vương bán kính 1.188
 * km, ở cùng tỉ lệ với Trái Đất thì nó nhỏ hơn một điểm ảnh.
 */
export function OuterWorlds({
  settings,
  locale,
  onSelect,
  registerBody,
}: {
  settings: SceneSettings;
  locale: string;
  onSelect: (id: string) => void;
  registerBody?: RegisterBody;
}) {
  const place = (au: number, eccentricity: number, inclinationDeg: number, seed: string) => {
    const semiMajor = settings.realScale
      ? auToRealScaleSafe(au)
      : educationalOrbitAu(au);
    const angle =
      (([...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 360) *
        Math.PI) /
      180;
    return {
      semiMajor,
      position: orbitPoint(
        semiMajor,
        eccentricity,
        THREE.MathUtils.degToRad(inclinationDeg),
        angle,
      ),
    };
  };

  return (
    <group>
      {DWARF_PLANETS.map((world) => {
        const { semiMajor, position } = place(
          world.au,
          world.eccentricity,
          world.inclinationDeg,
          world.id,
        );
        return (
          <group key={world.id}>
            {settings.showOrbits && (
              <OrbitPath
                semiMajor={semiMajor}
                eccentricity={world.eccentricity}
                inclinationDeg={world.inclinationDeg}
                color={world.color}
                opacity={0.18}
              />
            )}
            <group
              position={position}
              ref={(node) => {
                registerBody?.(world.id, node, 0.22);
              }}
            >
              <mesh
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(world.id);
                }}
                onPointerOver={() => (document.body.style.cursor = "pointer")}
                onPointerOut={() => (document.body.style.cursor = "auto")}
              >
                <sphereGeometry args={[0.22, 20, 20]} />
                <meshStandardMaterial color={world.color} roughness={0.9} />
              </mesh>

              {settings.showLabels && (
                <SceneLabel scale={1} zIndexRange={[9, 0]}>
                  <span className="rounded-full bg-black/65 px-2 py-0.5 text-meta whitespace-nowrap text-white/85">
                    {locale === "en" ? world.nameEn : world.name}
                  </span>
                </SceneLabel>
              )}
            </group>
          </group>
        );
      })}

      {NAMED_ASTEROIDS.map((asteroid) => {
        const { position } = place(asteroid.au, 0.08, 8, asteroid.id);
        return (
          <group key={asteroid.id} position={position}>
            <mesh>
              <sphereGeometry args={[0.1, 12, 12]} />
              <meshStandardMaterial color="#cbbda6" roughness={1} />
            </mesh>
            {settings.showLabels && (
              <SceneLabel scale={0.85} zIndexRange={[8, 0]}>
                <span className="rounded-full bg-black/65 px-1.5 py-0.5 text-meta whitespace-nowrap text-white/75">
                  {locale === "en" ? asteroid.nameEn : asteroid.name}
                </span>
              </SceneLabel>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Bọc `auToRealScale` vì hàm đó không được xuất ra ngoài solar-data. */
function auToRealScaleSafe(au: number): number {
  return 6 + Math.log10(au + 1) * 46;
}

