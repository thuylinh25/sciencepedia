"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { stageDpr, useLowPower } from "@/lib/hooks/use-low-power";
import { AUTO_ROTATE_RAD_PER_SEC } from "@/lib/hooks/use-auto-rotate";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useGltf } from "@/components/model-viewer/use-gltf";import { pointsOrbitFitDistance } from "@/lib/camera-fit";
import { enhanceModelMaterials } from "@/components/model-viewer/material-enhance";
import { particleCount } from "@/components/model-viewer/presentation";
import {
  AmbientParticles,
  applyRendererGrade,
  LightingRig,
} from "@/components/model-viewer/scene-kit";

/** Hướng nhìn nhà: khớp góc đã dùng render ảnh thẻ của các mô hình. */
const HOME_DIR = new THREE.Vector3(0.55, 0.42, 0.72).normalize();
/** Tự xoay trên thẻ theo tốc độ dùng chung AUTO_ROTATE_RAD_PER_SEC. */

function CardModel({
  url,
  initialRotationY,
  onReady,
}: {
  url: string;
  initialRotationY?: number;
  onReady: () => void;
}) {
  const gltf = useGltf(url);
  const { camera, controls } = useThree((s) => ({
    camera: s.camera,
    controls: s.controls as OrbitControlsImpl | null,
  }));
  const group = useRef<THREE.Group>(null);
  const interacting = useRef(false);
  const framed = useRef(false);
  const readyFrames = useRef(0);
  // Clone cây mô hình + nâng cấp vật liệu dùng chung như trang chi
  // tiết (thẻ và trang cùng diện mạo): KHÔNG sửa gltf.scene trong
  // cache loader — sửa trực tiếp sẽ rò sang trang chi tiết dùng
  // chung cache. Anisotropy kẹp 4 ở cỡ thẻ; vật liệu clone dispose
  // khi thẻ gỡ cảnh (cuộn khỏi hub), geometry/texture giữ cache.
  const maxAnisotropy = useThree((s) =>
    Math.min(4, s.gl.capabilities.getMaxAnisotropy()),
  );
  const { model, ownedMaterials } = useMemo(() => {
    const model = gltf.scene.clone(true);
    const ownedMaterials = enhanceModelMaterials(model, maxAnisotropy);
    return { model, ownedMaterials };
  }, [gltf, maxAnisotropy]);
  useEffect(
    () => () => {
      for (const mat of ownedMaterials) mat.dispose();
    },
    [ownedMaterials],
  );

  // Khớp khung theo kích thước THẬT đo từ hình học, cùng hệ số với
  // khung nhà của trang mô hình (2,05 / thuôn dài 3,1 — xem dna-scene).
  // Hệ số cũ 2,6/3,9 lùi camera xa hơn ảnh tĩnh của thẻ, nên khi lớp
  // 3D mờ dần phủ lên, mô hình trông như to rồi thu nhỏ ngay (Linh
  // báo 2026-12-18). Khung khớp ảnh tĩnh thì hai lớp cùng một cỡ.
  useEffect(() => {
    // Chờ OrbitControls: khi GLB đã nằm trong đệm (cuộn lại lần hai), hiệu
    // ứng này chạy trước lúc `controls` được đăng ký — khớp khung khi ấy là
    // camera ngắm gốc toạ độ thay vì tâm mô hình, thẻ hiện lệch cỡ, lệch chỗ.
    if (framed.current || !controls) return;
    framed.current = true;
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = size.length() / 2;
    const dims = [size.x, size.y, size.z].sort((a, b) => b - a);
    const elongation = dims[1] > 0 ? dims[0] / dims[1] : 1;
    const heuristic = radius * (elongation > 4 ? 3.1 : 2.05);
    // Hệ số cứng theo đường chéo hộp cắt mép trên/dưới của mô hình
    // cao/tròn (mạch gỗ, Golgi, lông hút rễ… — Linh báo ảnh thẻ
    // khuyết 2026-12-18): đo thêm hình chiếu thật của đám điểm đỉnh
    // trên vòng xoay Y của thẻ và chỉ lùi camera khi mô hình thật sự
    // tràn khung, mô hình vừa khung giữ nguyên cỡ khớp ảnh tĩnh.
    model.updateWorldMatrix(true, true);
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    let total = 0;
    for (const m of meshes) total += m.geometry.attributes.position.count;
    const stride = Math.max(1, Math.floor(total / 6000));
    const sampled: number[] = [];
    const v = new THREE.Vector3();
    for (const m of meshes) {
      const pos = m.geometry.attributes.position;
      for (let i = 0; i < pos.count; i += stride) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        sampled.push(v.x, v.y, v.z);
      }
    }
    const fit = pointsOrbitFitDistance({
      points: sampled,
      pivot: center,
      dir: HOME_DIR,
      fovDeg: 38,
      aspect: 8 / 5,
      margin: 1.09,
    });
    const dist = THREE.MathUtils.clamp(Math.max(heuristic, fit), 3.5, 40);
    camera.position.copy(center).add(HOME_DIR.clone().multiplyScalar(dist));
    controls.target.copy(center);
    controls.update();
    controls.addEventListener("start", () => {
      interacting.current = true;
    });
    controls.addEventListener("end", () => {
      interacting.current = false;
    });
    // Chưa báo sẵn sàng ở đây: khung hình đầu tiên có thể đã vẽ ở vị
    // trí camera mặc định của Canvas (xa/gần khác khung khớp) — báo
    // ngay lúc này là lớp 3D bắt đầu hiện trong lúc camera vừa nhảy.
    // useFrame dưới đây chờ hai khung đã vẽ ở khung khớp rồi mới báo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, controls]);

  useFrame((_, delta) => {
    // Chưa hiện thì chưa xoay: khung hình đầu người xem thấy phải đúng góc của
    // ảnh nền. Kẹp delta vì khung sau lúc giải mã GLB có thể dài cả giây.
    const revealed = readyFrames.current >= 2;
    if (group.current && revealed && !interacting.current) {
      group.current.rotation.y += Math.min(delta, 0.1) * AUTO_ROTATE_RAD_PER_SEC;
    }
    if (framed.current && readyFrames.current < 2) {
      readyFrames.current += 1;
      if (readyFrames.current === 2) onReady();
    }
  });

  return (
    <group ref={group} rotation={[0, initialRotationY ?? 0, 0]}>
      <primitive object={model} />
    </group>
  );
}

/**
 * Thẻ hub không được nuốt cuộn trang trên cảm ứng: OrbitControls đặt
 * `touch-action: none` lên canvas ngay khi dựng kể cả khi `enabled`
 * tắt, nên vùng thẻ chặn cuộn dọc trên điện thoại. Guard chạy sau
 * OrbitControls (đặt cuối trong Canvas) trả `pan-y` khi không tương
 * tác bằng chuột — chạm thẻ vẫn mở trang, cuộn trang đi qua thẻ.
 */
function TouchActionGuard({ interactive }: { interactive: boolean }) {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    gl.domElement.style.touchAction = interactive ? "none" : "pan-y";
  }, [gl, interactive]);
  return null;
}

/**
 * Khung 3D mini cho MỘT thẻ ở hub: tự xoay chậm, kéo chuột để xoay, không
 * zoom/pan (đây là thẻ điều hướng, không phải trang xem). Nền trong suốt —
 * ảnh tĩnh của thẻ nằm dưới sẽ xuyên qua cho tới khi mô hình sẵn sàng.
 */
export function HubCardScene({
  url,
  active,
  interactive,
  initialRotationY,
  onReady,
}: {
  url: string;
  /** Chỉ render khung hình khi thẻ đang (gần) trên màn hình */
  active: boolean;
  /** Chỉ bật kéo xoay cho con trỏ chuột — cảm ứng để dành cho cuộn trang */
  interactive: boolean;
  /** Góc xoay Y ban đầu của mô hình (rad) — xem `cardAngle` trong registry */
  initialRotationY?: number;
  onReady: () => void;
}) {
  const lowPower = useLowPower();
  // PERF-10: active của thẻ là nhịp nền; ngoài viewport/tab ẩn vẫn dừng hẳn.
  const sceneLoop = useSceneFrameloop(active ? "always" : "never");
  return (
    <SceneErrorBoundary name="hub-card" silent>
      <Canvas
        camera={{ position: [9, 6.5, 11.5], fov: 38, near: 0.1, far: 160 }}
        dpr={stageDpr(lowPower)}
        gl={{ antialias: true, alpha: true }}
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        onCreated={({ gl }) => applyRendererGrade(gl)}
      >
        {/* Cùng rig đèn + hạt với trang chi tiết; bỏ môi trường PMREM
            và cầu nền ở thẻ (nhiều canvas cùng sống — nền là gradient
            CSS ở hub-card-3d, hạt 72 điểm/1 draw call, máy yếu tắt). */}
        <LightingRig />
        <AmbientParticles
          count={particleCount("card", lowPower)}
          size={0.11}
          opacity={0.42}
        />
        <Suspense fallback={null}>
          <CardModel url={url} initialRotationY={initialRotationY} onReady={onReady} />
        </Suspense>
        <OrbitControls
          makeDefault
          enableDamping
          dampingFactor={0.08}
          rotateSpeed={0.85}
          enablePan={false}
          enableZoom={false}
          enabled={interactive}
        />
        <TouchActionGuard interactive={interactive} />
      </Canvas>
    </SceneErrorBoundary>
  );
}
