"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import { stageDpr, useLowPower } from "@/lib/hooks/use-low-power";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";

import type { ChemElement } from "@/lib/periodic-table/elements";
import { ELECTRON_COLOR, NEUTRON_COLOR, PROTON_COLOR } from "./atom-colors";
import { InvalidateOnRender } from "@/lib/three/invalidate-on-render";

export type AtomMode = "bohr" | "quantum";

/** Vị trí cầu Fibonacci — hạt nhân bó chặt, đều và rẻ để tính. */
function clusterPositions(count: number, radius: number): [number, number, number][] {
  // Một hạt duy nhất (hydro) phải nằm đúng tâm, không lệch lên cực của cầu.
  if (count <= 1) return [[0, 0, 0]];
  const pts: [number, number, number][] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / Math.max(1, count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const jitter = 0.82 + ((i * 37) % 10) / 55;
    pts.push([
      Math.cos(theta) * r * radius * jitter,
      y * radius * jitter,
      Math.sin(theta) * r * radius * jitter,
    ]);
  }
  return pts;
}

function Nucleus({ protons, neutrons }: { protons: number; neutrons: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { positions, colors } = useMemo(() => {
    const total = protons + neutrons;
    const radius = 0.34 * Math.cbrt(Math.max(total, 1)) + 0.15;
    const all = clusterPositions(total, radius);
    const cols: THREE.Color[] = [];
    const protonColor = new THREE.Color(PROTON_COLOR);
    const neutronColor = new THREE.Color(NEUTRON_COLOR);
    // Xen kẽ proton/neutron theo tỉ lệ để hạt nhân trông trộn đều.
    const order: boolean[] = [];
    let p = protons;
    let n = neutrons;
    while (p + n > 0) {
      if (p > 0 && (n === 0 || p / (p + n) >= protons / Math.max(1, total) - 0.01)) {
        order.push(true);
        p--;
      } else {
        order.push(false);
        n--;
      }
    }
    const positions = all.map((pos, i) => {
      cols.push(order[i] ? protonColor : neutronColor);
      return pos;
    });
    return { positions, colors: cols };
  }, [protons, neutrons]);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const count = positions.length;
  return (
    <instancedMesh
      key={count}
      ref={mesh}
      args={[undefined, undefined, count]}
      onUpdate={(self) => {
        positions.forEach((pos, i) => {
          dummy.position.set(pos[0], pos[1], pos[2]);
          dummy.updateMatrix();
          self.setMatrixAt(i, dummy.matrix);
          self.setColorAt(i, colors[i]);
        });
        self.instanceMatrix.needsUpdate = true;
        if (self.instanceColor) self.instanceColor.needsUpdate = true;
      }}
    >
      <sphereGeometry args={[0.21, 12, 12]} />
      <meshStandardMaterial roughness={0.35} metalness={0.1} />
    </instancedMesh>
  );
}

function BohrShell({
  radius,
  count,
  speed,
  tilt,
  playing,
}: {
  radius: number;
  count: number;
  speed: number;
  tilt: [number, number, number];
  playing: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (playing && group.current) group.current.rotation.y += delta * speed;
  });
  const electrons = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => {
        const a = (2 * Math.PI * i) / count;
        return [Math.cos(a) * radius, 0, Math.sin(a) * radius] as [number, number, number];
      }),
    [count, radius],
  );
  return (
    <group rotation={tilt}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.012, 8, 96]} />
        <meshBasicMaterial color={ELECTRON_COLOR} transparent opacity={0.35} />
      </mesh>
      <group ref={group}>
        {electrons.map((pos, i) => (
          <mesh key={i} position={pos}>
            <sphereGeometry args={[0.085, 10, 10]} />
            <meshStandardMaterial color={ELECTRON_COLOR} emissive="#0369a1" emissiveIntensity={0.7} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function QuantumShell({
  radius,
  count,
  playing,
}: {
  radius: number;
  count: number;
  playing: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (playing && group.current) {
      group.current.rotation.y += delta * 0.25;
      group.current.rotation.x += delta * 0.07;
    }
  });
  const points = useMemo(
    () =>
      Array.from({ length: count }).map((_, i) => {
        // Phân bố xác định (không dùng Math.random để tránh nhấp nháy khi render lại).
        const seed = Math.sin(i * 127.1 + radius * 311.7) * 43758.5453;
        const frac = (x: number) => x - Math.floor(x);
        const theta = frac(seed) * Math.PI * 2;
        const phi = Math.acos(2 * frac(seed * 1.3) - 1);
        const rr = radius * (0.82 + 0.36 * frac(seed * 1.7));
        return [
          rr * Math.sin(phi) * Math.cos(theta),
          rr * Math.cos(phi) * 0.82,
          rr * Math.sin(phi) * Math.sin(theta),
        ] as [number, number, number];
      }),
    [count, radius],
  );
  return (
    <group ref={group}>
      <mesh scale={[1, 0.82, 1]}>
        <sphereGeometry args={[radius, 32, 32]} />
        <meshBasicMaterial color={ELECTRON_COLOR} transparent opacity={0.05} depthWrite={false} />
      </mesh>
      {points.map((pos, i) => (
        <mesh key={i} position={pos}>
          <sphereGeometry args={[0.06, 8, 8]} />
          <meshBasicMaterial color="#7dd3fc" transparent opacity={0.85} />
        </mesh>
      ))}
    </group>
  );
}

export function AtomScene({
  element,
  mode,
  playing,
  spin,
}: {
  element: ChemElement;
  mode: AtomMode;
  playing: boolean;
  spin: boolean;
}) {
  const protons = element.number;
  const lowPower = useLowPower();
  const neutrons = Math.max(0, Math.round(element.mass) - element.number);
  const shells = element.shells;
  const maxRadius = 1.7 + (shells.length - 1) * 0.95;

  // Đóng khung theo cầu bao quanh mô hình: khoảng cách camera tỉ lệ với bán
  // kính vỏ ngoài (dist = R / tan(fov/2), chừa lề ~12% — tính cả việc phối
  // cảnh làm phía gần của vòng nghiêng trông lớn hơn) thay cho công thức
  // cộng hằng số cũ — nguyên tử ít vỏ không bị bé xíu, nhiều vỏ không tràn.
  // Bohr: vòng ngoài + electron (0,085) + ống torus. Lượng tử: điểm mây nhô
  // tới 1,18× bán kính vỏ (xem QuantumShell) + hạt điểm.
  const FOV = 45;
  const fitRadius = mode === "quantum" ? maxRadius * 1.18 + 0.08 : maxRadius + 0.1;
  const fitDist =
    (fitRadius / Math.tan(THREE.MathUtils.degToRad(FOV / 2))) * 1.12;
  // Giữ góc nhìn chếch xuống ~15° như trước, nhưng đặt ở khoảng cách vừa tính.
  const camPos: [number, number, number] = [0, fitDist * 0.27, fitDist * 0.963];
  // PERF-10: nhịp nền như cũ (demand khi tĩnh), ngoài viewport/tab ẩn thì never.
  const sceneLoop = useSceneFrameloop(!playing && !spin ? "demand" : "always");

  return (
    <SceneErrorBoundary name="atom">
      <Canvas
        /* P2-7: dừng electron + tắt tự xoay thì cảnh tĩnh — demand,
           tương tác/đổi nguyên tố vẽ lại qua InvalidateOnRender +
           sự kiện change của OrbitControls. */
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        camera={{ position: camPos, fov: FOV }}
        dpr={stageDpr(lowPower)}
        gl={{ antialias: true }}
        style={{ background: "radial-gradient(circle at 50% 45%, #0b1530 0%, #020617 70%)" }}
      >
        <InvalidateOnRender />
        <ambientLight intensity={0.75} />
        <pointLight position={[6, 6, 6]} intensity={60} />
        <pointLight position={[-6, -3, -4]} intensity={25} color={ELECTRON_COLOR} />
        <Nucleus protons={protons} neutrons={neutrons} />
        {mode === "bohr"
          ? shells.map((count, i) => (
              <BohrShell
                key={i}
                radius={1.7 + i * 0.95}
                count={count}
                speed={0.9 / (i + 1)}
                tilt={[i * 0.16, 0, i * 0.1]}
                playing={playing}
              />
            ))
          : shells.map((count, i) => (
              <QuantumShell
                key={i}
                radius={1.7 + i * 0.95}
                count={count}
                playing={playing}
              />
            ))}
        <OrbitControls
          enablePan={false}
          minDistance={2.5}
          maxDistance={fitDist * 1.8}
          autoRotate={spin}
          autoRotateSpeed={1.1}
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}
