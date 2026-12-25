"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { stageDpr, useLowPower } from "@/lib/hooks/use-low-power";
import { OrbitControls, useTexture } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";

import { assetUrl } from "@/lib/asset";
import { EARTH_DAYMAP_TEXTURE } from "@/lib/solar-data";
import { tintFor } from "@/lib/climate/tint";

/**
 * Quả địa cầu của trang khí hậu: ảnh ngày Blue Marble (qua bản đồ ngày 2K
 * dựng từ dữ liệu NASA — xem meta.json), lớp nhuộm nhiệt độ theo giá trị
 * trung bình toàn cầu của năm đồng hồ, lớp vùng khí hậu Köppen của Beck
 * et al. (màu của chính tác giả, đại dương trong suốt) và hai chỏm băng
 * co giãn theo diện tích băng biển thật của năm đang xem.
 */

/*
 * Texture bề mặt dùng chung với trang Hệ Mặt Trời (Solar System Scope,
 * CC BY 4.0, qua Wikimedia): bề mặt chi tiết châu Phi/châu Âu, không chữ
 * trên đĩa — thay bản R2 cũ có chữ năm (Linh chốt 2026-12-22). Lớp dữ liệu
 * khí hậu (nhuộm nhiệt, Köppen, chỏm băng) giữ nguyên phía trên.
 */
const DAYMAP_URL = EARTH_DAYMAP_TEXTURE;
/**
 * Lớp nhuộm nhiệt đổi SẮC của bề mặt mà giữ độ sáng tối gốc. Bản cũ là một
 * vỏ cầu màu phẳng phủ mờ lên trên: biển thẫm bị nâng thành xám, quả cầu
 * nhợt và mất tương phản (chủ sản phẩm báo 2026-12-25). `uTint.w` là độ đậm.
 */
const TINT_FRAGMENT = /* glsl */ `
#include <map_fragment>
{
  float surface = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float tintLuma = max(dot(uTint.rgb, vec3(0.2126, 0.7152, 0.0722)), 0.08);
  vec3 hue = uTint.rgb * min((surface + 0.012) / tintLuma, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, hue, uTint.w);
}`;

/** Viền khí quyển: sáng sát mép đĩa, tắt dần ra ngoài. Trang trí, không phải dữ liệu. */
const AIR_VERTEX = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vPositionView;
void main() {
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vPositionView = view.xyz;
  gl_Position = projectionMatrix * view;
}`;
const AIR_FRAGMENT = /* glsl */ `
varying vec3 vNormalView;
varying vec3 vPositionView;
uniform float uInner;
void main() {
  float facing = abs(dot(normalize(vNormalView), normalize(vPositionView)));
  float glow = uInner > 0.5 ? pow(1.0 - facing, 3.0) * 0.75 : pow(smoothstep(0.0, 0.42, facing), 2.0) * 0.6;
  gl_FragColor = vec4(vec3(0.3, 0.6, 1.0) * glow, glow);
}`;

const KOPPEN_URL = assetUrl("climate/koppen-present-2048.webp");

function Earth({
  tempVsPI,
  showTemp,
  showKoppen,
  showIce,
  capNorthTheta,
  capSouthTheta,
  autoRotate,
  spin,
}: {
  tempVsPI: number | null;
  showTemp: boolean;
  showKoppen: boolean;
  showIce: boolean;
  capNorthTheta: number;
  capSouthTheta: number;
  autoRotate: boolean;
  spin: React.MutableRefObject<boolean>;
}) {
  const group = useRef<THREE.Group>(null);
  const koppenMat = useRef<THREE.MeshBasicMaterial>(null);
  const [daymap, koppen] = useTexture([DAYMAP_URL, KOPPEN_URL]);

  useMemo(() => {
    for (const tex of [daymap, koppen]) {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
  }, [daymap, koppen]);

  const tint = useMemo(() => {
    if (tempVsPI === null) return null;
    const { rgb, opacity } = tintFor(tempVsPI);
    return { color: new THREE.Color(...rgb), opacity };
  }, [tempVsPI]);

  const tintUniform = useMemo(() => ({ value: new THREE.Vector4(1, 1, 1, 0) }), []);
  useEffect(() => {
    if (showTemp && tint) {
      tintUniform.value.set(tint.color.r, tint.color.g, tint.color.b, tint.opacity);
    } else {
      tintUniform.value.w = 0;
    }
  }, [showTemp, tint, tintUniform]);
  const applyTint = useMemo<THREE.Material["onBeforeCompile"]>(
    () => (shader) => {
      shader.uniforms.uTint = tintUniform;
      shader.fragmentShader = `uniform vec4 uTint;\n${shader.fragmentShader.replace("#include <map_fragment>", TINT_FRAGMENT)}`;
    },
    [tintUniform],
  );
  const airUniforms = useMemo(() => [{ uInner: { value: 1 } }, { uInner: { value: 0 } }], []);

  useFrame((_, delta) => {
    if (group.current && autoRotate && spin.current) {
      group.current.rotation.y += delta * 0.05;
    }
    if (koppenMat.current) {
      const target = showKoppen ? 0.96 : 0;
      koppenMat.current.opacity = THREE.MathUtils.damp(
        koppenMat.current.opacity,
        target,
        6,
        delta,
      );
    }
  });

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[1, 64, 64]} />
        <meshStandardMaterial
          map={daymap}
          roughness={1}
          metalness={0}
          onBeforeCompile={applyTint}
        />
      </mesh>

      <mesh>
        <sphereGeometry args={[1.006, 64, 64]} />
        <meshBasicMaterial
          ref={koppenMat}
          map={koppen}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {showIce && (
        <>
          <mesh>
            <sphereGeometry args={[1.004, 48, 16, 0, Math.PI * 2, 0, capNorthTheta]} />
            <meshStandardMaterial color="#eaf6ff" roughness={0.65} />
          </mesh>
          <mesh rotation={[Math.PI, 0, 0]}>
            <sphereGeometry args={[1.004, 48, 16, 0, Math.PI * 2, 0, capSouthTheta]} />
            <meshStandardMaterial color="#eaf6ff" roughness={0.65} />
          </mesh>
        </>
      )}

      {airUniforms.map((uniforms, i) => (
        <mesh key={i} renderOrder={2}>
          <sphereGeometry args={[i === 0 ? 1.008 : 1.09, 64, 64]} />
          <shaderMaterial
            vertexShader={AIR_VERTEX}
            fragmentShader={AIR_FRAGMENT}
            uniforms={uniforms}
            side={i === 0 ? THREE.FrontSide : THREE.BackSide}
            blending={THREE.AdditiveBlending}
            transparent
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Tỉ lệ đường kính đĩa địa cầu so với cạnh NHỎ hơn của khung hình. 0,88 →
 * chừa lề ≈6% mỗi phía ở cả hai chiều.
 */
const FIT_FRACTION = 0.88;

/** Trần khoảng cách camera: phải đủ xa để CameraFit vừa cả sân khấu hẹp. */
const MAX_DISTANCE = 4.8;

/**
 * Đóng khung quả cầu theo cạnh hẹp hơn của canvas.
 *
 * Trước đây camera đứng yên ở khoảng cách cố định với fov dọc 42°: đĩa luôn
 * chiếm ~93% CHIỀU CAO canvas, bất kể chiều rộng. Sân khấu địa cầu là cột
 * 1.25fr nhưng chiều cao lại do cột phải (nội dung chương) quyết định, nên
 * ở nhiều cỡ cửa sổ sân khấu hẹp hơn mức đó — đĩa tràn ngang và bị
 * overflow-hidden của sân khấu cắt mất hai bên. CameraFit đặt lại khoảng
 * cách camera mỗi khi canvas đổi kích thước (và lúc dựng) sao cho toàn bộ
 * đĩa lọt vào cả hai chiều với lề đều, giữ nguyên hướng nhìn hiện tại.
 */
function CameraFit({
  controls,
  fitDistanceRef,
}: {
  controls: React.RefObject<OrbitControlsImpl | null>;
  /** Khoảng cách đóng khung hiện tại — nút đặt lại góc nhìn dùng lại. */
  fitDistanceRef: React.MutableRefObject<number>;
}) {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);

  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const halfVertical = THREE.MathUtils.degToRad(cam.fov) / 2;
    const halfHorizontal = Math.atan(
      Math.tan(halfVertical) * (size.width / size.height),
    );
    const halfFit = Math.min(halfVertical, halfHorizontal);
    const alpha = Math.atan(FIT_FRACTION * Math.tan(halfFit));
    const distance = THREE.MathUtils.clamp(
      1 / Math.sin(alpha),
      1.55,
      MAX_DISTANCE,
    );
    fitDistanceRef.current = distance;
    const target = controls.current?.target ?? new THREE.Vector3();
    const direction = cam.position.clone().sub(target).normalize();
    cam.position.copy(target).addScaledVector(direction, distance);
    cam.updateProjectionMatrix();
    controls.current?.update();
  }, [camera, size, controls, fitDistanceRef]);

  return null;
}

export function GlobeScene(props: {
  tempVsPI: number | null;
  showTemp: boolean;
  showKoppen: boolean;
  showIce: boolean;
  capNorthTheta: number;
  capSouthTheta: number;
  autoRotate: boolean;
  /** Tăng để đưa camera về hướng nhà (TOOL-09: lối về khi lạc góc). */
  resetSignal?: number;
}) {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const lowPower = useLowPower();
  // PERF-10: ngoài viewport/tab ẩn thì dừng vòng lặp render.
  const sceneLoop = useSceneFrameloop();
  const fitDistanceRef = useRef(2.9);
  const cameraRef = useRef<THREE.Camera | null>(null);

  // Đặt lại góc nhìn: giữ khoảng cách đóng khung hiện tại (CameraFit
  // đã tính theo bề ngang sân khấu), chỉ trả hướng nhìn về nhà —
  // controls.reset() trần sẽ về khoảng cách khởi tạo và có thể tràn
  // đĩa ở sân khấu hẹp.
  useEffect(() => {
    if (!props.resetSignal) return;
    const cam = cameraRef.current;
    if (!cam) return;
    const target = controls.current?.target ?? new THREE.Vector3();
    const home = new THREE.Vector3(0, 0.6, 2.9).normalize();
    cam.position.copy(target).addScaledVector(home, fitDistanceRef.current);
    controls.current?.update();
  }, [props.resetSignal]);
  const spin = useRef(true);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleStart = () => {
    spin.current = false;
    if (idleTimer.current) clearTimeout(idleTimer.current);
  };
  const handleEnd = () => {
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      spin.current = true;
    }, 2500);
  };

  return (
    <SceneErrorBoundary name="earth-climate">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: [0, 0.6, 2.9], fov: 42 }}
        onCreated={({ camera }) => {
          cameraRef.current = camera;
        }}
        dpr={stageDpr(lowPower)}
        gl={{ antialias: true }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[5, 3, 5]} intensity={2.9} />
        <Suspense fallback={null}>
          <Earth {...props} spin={spin} />
        </Suspense>
        <CameraFit controls={controls} fitDistanceRef={fitDistanceRef} />
        <OrbitControls
          ref={controls}
          enablePan={false}
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.55}
          zoomSpeed={0.55}
          minDistance={1.55}
          maxDistance={MAX_DISTANCE}
          onStart={handleStart}
          onEnd={handleEnd}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
