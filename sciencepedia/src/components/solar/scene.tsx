"use client";

import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { OrbitControls, Stars } from "@react-three/drei";
import * as THREE from "three";

import {

  type ZoomTargetRef,

} from "@/components/zoom/target-tracker";
import {
  CenterTargetRig,
  type CenterTargetRef,
} from "@/components/zoom/center-target-rig";
import {

  PLANETS,
  SUN,

  educationalOrbit,

  realScaleOrbit,

} from "@/lib/solar-data";

import { AsteroidBelt, KuiperBelt, OortShell } from "./scene-belts";
import { OuterWorlds, PlanetBody, Sun } from "./scene-bodies";
import { OrbitPath } from "./scene-orbits";
import {
  FocusCameraRig,
  type BodyRegistry,
  type RegisterBody,
} from "./camera-rig";

import type { SceneSettings } from "./scene-shared";

export type { SceneSettings };
export function SolarScene({
  settings,
  selectedId,
  tourTargetId = null,
  onSelect,
  locale,
  longitudes,
  interactive = true,
  transparent = false,
  cameraDistance,
  lowPower = false,
  targetRef,
  centerRef,
}: {
  settings: SceneSettings;
  selectedId: string | null;
  /** Hành tinh đích của chuyến bay: nhãn tên có đường chỉ chạm thân. */
  tourTargetId?: string | null;
  onSelect: (id: string | null) => void;
  locale: string;
  /**
   * Cho phép xoay/thu phóng bằng chuột. Tắt ở những chỗ cảnh chỉ là hình minh
   * hoạ — OrbitControls bắt sự kiện wheel trên canvas, nên để bật trong một
   * khối trang trí giữa trang sẽ khiến người đọc đưa con trỏ qua đó rồi cuộn
   * mà trang đứng im. Lỗi đó rất khó đoán ra nguyên nhân.
   */
  interactive?: boolean;
  /**
   * Bỏ nền đen của cảnh để canvas hoà vào nền phía sau. Trang Hệ Mặt Trời cần
   * nền đen riêng; khối giới thiệu ở trang chủ đã có nền vũ trụ của nó và một
   * hình chữ nhật đen đè lên sẽ lộ mép.
   */
  transparent?: boolean;
  /**
   * Đẩy camera ra xa để cả đĩa lọt khung. Mặc định (không truyền) giữ nguyên
   * góc máy của trang /solar-system.
   *
   * Cần cho khối xem trước ở trang chủ: khung ở đó hẹp hơn nhiều, và ở khoảng
   * cách mặc định thì quỹ đạo ngoài chạy ra khỏi mép canvas — hành tinh đi qua
   * đó bị **cắt cụt theo một đường thẳng đứng**, trông như lỗi render.
   */
  cameraDistance?: number;
  /**
   * Hạ chi phí dựng hình cho màn hình nhỏ.
   *
   * Điện thoại có mật độ điểm ảnh cao nhất nhưng GPU yếu nhất, nên `dpr` 2 ở
   * đó là dựng gấp bốn số điểm ảnh trên phần cứng kém gấp mấy lần — đúng tổ hợp
   * làm cảnh tụt khung hình và máy nóng lên. Ghim `dpr` 1.25 và giảm số sao là
   * hai chỗ đắt nhất, trong khi hình dạng cảnh không đổi.
   *
   * KHÔNG bớt hành tinh hay bỏ texture: người xem trên điện thoại phải thấy
   * cùng một Hệ Mặt Trời với người xem trên máy tính, chỉ khác độ mịn.
   */
  lowPower?: boolean;
  /** Kinh độ hoàng đạo thật theo id hành tinh, nếu lấy được từ JPL Horizons */
  longitudes?: Record<string, number>;
  /** Hành trình thu phóng: hộp nhận toạ độ màn hình của Trái Đất mỗi khung. */
  targetRef?: ZoomTargetRef;
  /** Hành trình thu phóng: hộp lệnh trượt camera đưa Trái Đất về giữa khung. */
  centerRef?: CenterTargetRef;
}) {
  const targetWorldRef = useRef<THREE.Vector3 | null>(null);
  // PERF-10: ngoài viewport/tab ẩn thì dừng vòng lặp render.
  const sceneLoop = useSceneFrameloop();
  // Sổ đăng ký thân hành tinh cho rig camera bay tới khi chọn.
  const bodyRegistryRef = useRef<BodyRegistry>(new Map());
  const registerBody: RegisterBody = (id, object, frameRadius) => {
    if (object) bodyRegistryRef.current.set(id, { object, frameRadius });
    else bodyRegistryRef.current.delete(id);
  };
  const sunRadius = settings.realScale ? 2.2 : SUN.displayRadius;

  return (
    <SceneErrorBoundary name="solar-system">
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
        camera={{
          position: cameraDistance
            ? [0, cameraDistance * 0.5, cameraDistance]
            : [0, 26, 52],
          fov: 45,
          near: 0.1,
          far: 2000,
        }}
        dpr={lowPower ? [1, 1.25] : [1, 2]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: transparent,
        }}
        onCreated={({ gl }) => {
          // ACES là mặc định của R3F; nâng phơi sáng nhẹ để texture 8k không
          // bị nén xám ở vùng sáng trung, thay vì tăng sáng đèn (dễ cháy).
          gl.toneMappingExposure = 1.12;
        }}
        onPointerMissed={() => onSelect(null)}
      >
        {!transparent && <color attach="background" args={["#05070f"]} />}
        {/* Ánh lấp rất nhẹ: mặt đêm không đen chết nhưng vẫn đọc là mặt đêm.
            0,28 cũ cộng với nắng suy giảm làm cả cảnh phẳng và nhợt. */}
        <hemisphereLight args={["#bcd3ff", "#1a140d", 0.22]} />

        {/* Lớp sao chạy ở MỌI trường hợp, kể cả khung trong suốt.

            Từng bị tắt khi `transparent` để trị một mảng sáng cạnh thẳng ở mép
            canvas. Chẩn đoán đó sai: mảng sáng đến từ nền đục và mặt nạ toả
            tròn, cả hai đã gỡ. Tắt lớp sao chỉ làm khối mất hết chiều sâu — đã
            bị báo "mất hết hiệu ứng ngôi sao xung quanh".

            `fade` bật sẵn nên sao ở xa mờ dần, không tạo cạnh cứng. */}
        <Stars
          radius={220}
          depth={70}
          count={lowPower ? 1800 : 6500}
          factor={3.4}
          saturation={0.25}
          fade
          speed={0.4}
        />

        <Sun radius={sunRadius} />

        <AsteroidBelt settings={settings} locale={locale} lowPower={lowPower} />
        <KuiperBelt settings={settings} locale={locale} lowPower={lowPower} />
        <OortShell settings={settings} locale={locale} />

        {settings.showDwarfs && (
          <OuterWorlds settings={settings} locale={locale} onSelect={onSelect} registerBody={registerBody} />
        )}

        {PLANETS.map((planet) => (
          <group key={planet.id}>
            {settings.showOrbits && (
              <OrbitPath
                semiMajor={
                  settings.realScale
                    ? realScaleOrbit(planet)
                    : educationalOrbit(planet)
                }
                eccentricity={planet.eccentricity}
                inclinationDeg={planet.inclinationDeg}
              />
            )}
            <PlanetBody
              planet={planet}
              settings={settings}
              selected={selectedId === planet.id}
              tourTarget={tourTargetId === planet.id}
              onSelect={onSelect}
              locale={locale}
              realLongitude={longitudes?.[planet.id]}
              registerBody={registerBody}
              targetRef={planet.id === "earth" ? targetRef : undefined}
              worldRef={planet.id === "earth" ? targetWorldRef : undefined}
            />
          </group>
        ))}

        {centerRef && (
          <CenterTargetRig centerRef={centerRef} worldRef={targetWorldRef} />
        )}

        {interactive && (
          <FocusCameraRig
            selectedId={selectedId}
            registry={bodyRegistryRef}
            defaultPosition={
              cameraDistance
                ? [0, cameraDistance * 0.5, cameraDistance]
                : [0, 26, 52]
            }
          />
        )}

        {interactive && (
          <OrbitControls
            /* makeDefault để rig trượt camera (và các rig sau này) lấy được
               điều khiển qua state — trước đây không chỗ nào cần nên chưa đặt;
               không component nào trong cây Hệ Mặt Trời đọc state.controls. */
            makeDefault
            enablePan
            enableDamping
            dampingFactor={0.06}
            minDistance={8}
            maxDistance={220}
            maxPolarAngle={Math.PI * 0.85}
            touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
          />
        )}
      </Canvas>
    </SceneErrorBoundary>
  );
}

export default SolarScene;

