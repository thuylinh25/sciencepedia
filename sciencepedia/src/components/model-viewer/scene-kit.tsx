"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";
import {
  ambientParticles,
  motionTransform,
  type ModelMotionKind,
} from "./presentation";

/**
 * Bộ cảnh dùng chung cho Thế giới vi mô (nhóm A, 2026-12-18): rig ánh
 * sáng key/rim/fill, phản xạ môi trường thủ tục, nền gradient sâu,
 * hạt "dịch" quanh mô hình và chuyển động nhẹ — cùng công thức đã
 * kiểm chứng ở cảnh Synapse (RoomEnvironment cục bộ, không tải HDR
 * mạng; hào quang shader/sprite thay bloom) và Hệ Mặt Trời (ACES,
 * phơi sáng 1,12, hemisphere thay ambient phẳng).
 *
 * Ngân sách draw call cộng thêm: trang chi tiết +2 (nền + hạt), thẻ
 * hub +1 (hạt; nền là gradient CSS ở hub-card-3d). Đèn và môi trường
 * không tốn draw call; PMREM dựng một lần lúc mount trang chi tiết,
 * thẻ hub bỏ qua môi trường vì nhiều canvas cùng sống.
 */

/** ACES + phơi sáng + không gian màu đặt tường minh, không dựa mặc
 *  định của R3F (Synapse/Hệ Mặt Trời cùng 1,12). */
export function applyRendererGrade(gl: THREE.WebGLRenderer): void {
  gl.toneMapping = THREE.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.12;
  gl.outputColorSpace = THREE.SRGBColorSpace;
}

/**
 * Phản xạ môi trường thủ tục (RoomEnvironment qua PMREM, không tải
 * mạng, không thêm dependency): vật liệu physical hết vẻ nhựa phẳng.
 * Cường độ thấp (mặc định 0,35) để không rửa màu mô hình nguồn.
 * Texture dispose khi gỡ cảnh — trước đây cảnh Synapse để lại texture
 * môi trường cho GC ngữ cảnh; ở lõi dùng chung thì dọn tường minh.
 */
export function SceneEnvironment({ intensity }: { intensity: number }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    pmrem.dispose();
    return () => {
      if (scene.environment === env) scene.environment = null;
      env.dispose();
    };
  }, [gl, scene, intensity]);
  return null;
}

/**
 * Rig đèn dùng chung trang chi tiết + thẻ hub (thẻ và trang cùng một
 * diện mạo, chuyển cảnh không đổi tông): hemisphere trời/đất thay
 * ambient phẳng 0,85 cũ (mặt khuất không đen chết nhưng vẫn đọc là
 * khuất), key ấm, rim lạnh từ sau-trái tách viền khỏi nền, fill thấp
 * từ dưới-phải cho mặt bụng. Không bóng đổ: mô hình nổi trong dịch
 * không có mặt đất nhận bóng, bóng tự đổ trên GLB schematic tốn
 * shadow map mỗi canvas mà không thêm thông tin — chiều sâu lấy từ
 * rim + môi trường + hạt thị sai.
 */
export function LightingRig() {
  return (
    <>
      <hemisphereLight args={["#cdd9ff", "#1c1020", 0.55]} />
      <ambientLight intensity={0.22} />
      <directionalLight position={[6, 9, 7]} intensity={2.3} color="#fff2dd" />
      <directionalLight position={[-9, 3, -7]} intensity={1.25} color="#7fb2e5" />
      <directionalLight position={[4, -6, -5]} intensity={0.5} color="#88aaff" />
    </>
  );
}

/** Nền gradient sâu + quầng accent (công thức backdrop của Synapse):
 *  cầu BackSide bán kính 64 — trong far của mọi khung (120–160) và
 *  ngoài maxDistance (44) nên không bao giờ cắt qua mô hình. */
export function MicroBackdrop({ accent }: { accent: string }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { uAccent: { value: new THREE.Color(accent) } },
        vertexShader: `varying vec3 vP; void main(){ vP = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform vec3 uAccent; varying vec3 vP;
          void main(){ vec3 n = normalize(vP);
            float h = n.y * 0.5 + 0.5;
            vec3 deep = vec3(0.012,0.02,0.05);
            vec3 mid = vec3(0.03,0.055,0.13);
            vec3 c = mix(deep, mid, smoothstep(0.05,0.62,h));
            c += uAccent * pow(max(0.0, 1.0 - abs(n.x)), 3.0) * 0.10;
            c += uAccent * pow(max(0.0, n.y), 4.0) * 0.05;
            gl_FragColor = vec4(c, 1.0); }`,
      }),
    [accent],
  );
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh material={material} raycast={() => null} frustumCulled={false}>
      <sphereGeometry args={[64, 32, 16]} />
    </mesh>
  );
}

/**
 * Hạt môi trường: một draw call Points với shader riêng — chấm tròn
 * mềm, mờ dần khi trôi sát camera (PointsMaterial thường cho vệt
 * sáng khổng lồ khi hạt đi qua gần ống kính) và mờ ở xa. Trôi xoay
 * rất chậm như dịch quanh tiêu bản (Synapse: 0,004 rad/s).
 * Reduced-motion thì đứng yên (hạt là bối cảnh, không phải chuyển
 * động bắt buộc phải xem); ngoài viewport vòng lặp đã dừng PERF-10.
 */
export function AmbientParticles({
  count,
  size = 0.16,
  opacity = 0.5,
}: {
  count: number;
  /** Đường kính hạt theo đơn vị thế giới tại khoảng cách mô hình. */
  size?: number;
  opacity?: number;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const points = useRef<THREE.Points>(null);

  const { geometry, material } = useMemo(() => {
    const { positions, colors } = ambientParticles(count);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uSize: { value: size },
        uOpacity: { value: opacity },
        uScale: { value: 600 },
      },
      vertexShader: `attribute vec3 color; varying vec3 vColor; varying float vAlpha;
        uniform float uSize; uniform float uScale;
        void main(){ vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = -mv.z;
          vAlpha = smoothstep(2.5, 7.0, dist) * (1.0 - smoothstep(34.0, 58.0, dist));
          gl_PointSize = uSize * uScale / max(dist, 0.1);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vColor; varying float vAlpha;
        uniform float uOpacity;
        void main(){ float d = length(gl_PointCoord - 0.5);
          float falloff = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vColor, falloff * vAlpha * uOpacity); }`,
    });
    return { geometry, material };
  }, [count, size, opacity]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    if (!points.current) return;
    // Hệ số chiếu cho gl_PointSize (pixel thiết bị): chiều cao khung
    // × DPR × 0,5/tan(fov/2) — hạt giữ đúng cỡ thế giới ở mọi DPR.
    const camera = state.camera as THREE.PerspectiveCamera;
    const fovFactor = 0.5 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    material.uniforms.uScale.value =
      state.size.height * state.gl.getPixelRatio() * fovFactor;
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    points.current.rotation.y = t * 0.005;
    points.current.position.y = Math.sin(t * 0.08) * 0.12;
  });

  if (count === 0) return null;
  return (
    <points
      ref={points}
      geometry={geometry}
      material={material}
      raycast={() => null}
      frustumCulled={false}
    />
  );
}

/**
 * Chuyển động nhẹ bọc quanh mô hình (thở/Brown — xem presentation.ts).
 * Chỉ chạy khi `active` (tự xoay bật + chưa chọn phần); envelope mờ
 * dần 0↔1 trong ~1 giây nên bật/tắt không nhảy cỡ. Thời gian chỉ
 * tích luỹ khi đang chạy để pha không nhảy khi bật lại.
 */
export function GentleMotion({
  kind,
  active,
  children,
}: {
  kind: ModelMotionKind;
  active: boolean;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null);
  const phase = useRef(0);
  const envelope = useRef(0);

  useFrame((_, delta) => {
    const g = group.current;
    if (!g) return;
    const target = active && kind !== "still" ? 1 : 0;
    envelope.current = THREE.MathUtils.clamp(
      envelope.current + (target === 1 ? delta : -delta) * 0.9,
      0,
      1,
    );
    if (envelope.current > 0) phase.current += delta;
    const m = motionTransform(kind, phase.current, envelope.current);
    g.scale.setScalar(m.scale);
    g.position.set(...m.offset);
    g.rotation.set(...m.rotation);
  });

  return <group ref={group}>{children}</group>;
}
