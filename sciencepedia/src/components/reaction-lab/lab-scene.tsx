"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

import type { ChemElement } from "@/lib/periodic-table/elements";
import { ELEMENT_BY_SYMBOL } from "@/lib/periodic-table/elements";
import { orbitFitDistance, spheresBox } from "@/lib/camera-fit";
import { InvalidateOnRender } from "@/lib/three/invalidate-on-render";
import type { Vec3Like } from "@/lib/camera-fit";
import type { ReactionId } from "@/lib/reaction-lab/reactions";
import type { BondOrder } from "@/lib/reaction-lab/build";
import {
  chargeSuperscriptOffsetPx,
  ionLabelVisibility,
  projectedRadiusPx,
} from "@/lib/reaction-lab/label-occlusion";
import type { OccluderSphere } from "@/lib/reaction-lab/label-occlusion";

/**
 * Sân khấu 3D của Reaction Lab.
 *
 * Mọi cảnh đều dựng thủ tục (cầu + trụ) từ dữ kiện thật: số electron từng lớp
 * lấy từ `elements.shells` của bộ dữ kiện nguyên tố, góc H–O–H 104,5° là số
 * đo cấu trúc thật. Các cảnh "morph" giữ nguyên số nguyên tử hai phía — đúng
 * phương trình cân bằng: nguyên tử chỉ đổi vị trí và bạn liên kết.
 *
 * Gỉ sắt cố ý KHÔNG phải cảnh morph phân tử: sản phẩm là một lớp gỉ xốp phủ
 * dần lên thanh sắt, vì gỉ thật (Fe₂O₃·xH₂O) không có "một phân tử gỉ".
 */

export const ELEMENT_COLORS: Record<string, string> = {
  H: "#E8EDF7",
  O: "#F0563F",
  Na: "#AB5CF2",
  Cl: "#3ECF5A",
  C: "#8B93A7",
  N: "#5B8DEF",
  Fe: "#E06633",
  Mg: "#7FB069",
  Zn: "#7D80B0",
};

const ATOM_RADIUS: Record<string, number> = {
  H: 0.3,
  O: 0.52,
  Na: 0.5,
  Cl: 0.52,
  C: 0.44,
  N: 0.48,
  Fe: 0.5,
  Mg: 0.5,
  Zn: 0.5,
};

function radiusOf(symbol: string): number {
  return ATOM_RADIUS[symbol] ?? 0.42;
}

function colorOf(symbol: string): string {
  return ELEMENT_COLORS[symbol] ?? "#94a3b8";
}

/** Nhãn chữ tối trên nền sáng (H) / sáng trên nền tối (còn lại). */
function labelColorOf(symbol: string): string {
  return symbol === "H" ? "#33415C" : "#ffffff";
}

type Vec3 = [number, number, number];

function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/** Góc nửa của H–O–H: 104,5° / 2 — số đo cấu trúc thật của phân tử nước. */
const WATER_HALF_ANGLE = (104.5 / 2) * (Math.PI / 180);
const BOND_LENGTH = 1.05;

function waterHydrogens(origin: Vec3): [Vec3, Vec3] {
  const dx = Math.sin(WATER_HALF_ANGLE) * BOND_LENGTH;
  const dy = Math.cos(WATER_HALF_ANGLE) * BOND_LENGTH;
  return [
    [origin[0] - dx, origin[1] + dy, origin[2]],
    [origin[0] + dx, origin[1] + dy, origin[2]],
  ];
}

/**
 * Như `waterHydrogens` nhưng mặt phẳng phân tử xoay quanh trục Y một
 * góc yaw — hai H tách nhau cả theo chiều sâu. Dùng cho các cảnh bài
 * học: camera tự xoay trong lúc người học đọc từng bước, nên bố cục
 * phẳng (mọi nguyên tử cùng mặt phẳng z) sẽ tới phương vị nhìn ngang
 * và các phân tử chiếu chồng thành từng cục nhãn đôi (ảnh kiểm
 * production 2026-12-12, điện phân bước 5). Xoay mặt phẳng phân tử +
 * rải tâm phân tử theo chiều sâu giữ cảnh đọc được ở mọi phương vị.
 */
function waterHydrogensYaw(origin: Vec3, yawDeg: number): [Vec3, Vec3] {
  const dx = Math.sin(WATER_HALF_ANGLE) * BOND_LENGTH;
  const dy = Math.cos(WATER_HALF_ANGLE) * BOND_LENGTH;
  const yaw = (yawDeg * Math.PI) / 180;
  const ox = dx * Math.cos(yaw);
  const oz = dx * Math.sin(yaw);
  return [
    [origin[0] - ox, origin[1] + dy, origin[2] - oz],
    [origin[0] + ox, origin[1] + dy, origin[2] + oz],
  ];
}

/** Cặp nguyên tử quanh một tâm, trục liên kết chéo trong không gian
 * (lệch cả x, y, z) — không phương vị nào chiếu hai nguyên tử trùng
 * hẳn lên nhau như trục nằm ngang thuần tuý. */
function diagonalPair(center: Vec3, half: Vec3): [Vec3, Vec3] {
  return [
    [center[0] - half[0], center[1] - half[1], center[2] - half[2]],
    [center[0] + half[0], center[1] + half[1], center[2] + half[2]],
  ];
}

/* ------------------------------------------------------------------ */
/*  Khối nguyên tử cơ bản                                              */
/* ------------------------------------------------------------------ */

function SymbolLabel({
  symbol,
  position,
  small,
  spanRef,
}: {
  symbol: string;
  position: Vec3;
  small?: boolean;
  /** Cảnh mạng ion dùng để mờ nhãn khi ion bị cầu phía trước che
   * (nhãn Html là DOM, không có kiểm tra độ sâu). */
  spanRef?: (el: HTMLSpanElement | null) => void;
}) {
  return (
    <Html position={position} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
      <span
        ref={spanRef}
        style={{
          color: labelColorOf(symbol),
          fontWeight: 800,
          fontSize: small ? 11 : 13,
          textShadow:
            symbol === "H" ? "none" : "0 1px 3px rgba(0,0,0,.55)",
          userSelect: "none",
          lineHeight: 1,
        }}
      >
        {symbol}
      </span>
    </Html>
  );
}

function AtomBall({
  symbol,
  position,
  showLabel,
  opacity = 1,
  labelSpanRef,
}: {
  symbol: string;
  position: Vec3;
  showLabel: boolean;
  opacity?: number;
  labelSpanRef?: (el: HTMLSpanElement | null) => void;
}) {
  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[radiusOf(symbol), 28, 28]} />
        <meshStandardMaterial
          color={colorOf(symbol)}
          roughness={0.32}
          metalness={0.08}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>
      {showLabel && (
        <SymbolLabel symbol={symbol} position={[0, 0, 0]} spanRef={labelSpanRef} />
      )}
    </group>
  );
}

/** Liên kết dạng trụ giữa hai điểm; order 2 vẽ hai trụ song song. */
function Bond({
  from,
  to,
  order = 1,
  opacity = 1,
  color = "#C7D2E8",
}: {
  from: Vec3;
  to: Vec3;
  order?: number;
  opacity?: number;
  color?: string;
}) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from);
    const b = new THREE.Vector3(...to);
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const dir = b.clone().sub(a);
    const length = dir.length();
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    return { position: mid, quaternion, length };
  }, [from, to]);

  const offsets = order === 2 ? [-0.09, 0.09] : order === 3 ? [-0.13, 0, 0.13] : [0];
  // Trục phụ để dời các trụ của liên kết bội sang hai bên.
  const side = useMemo(() => {
    const dir = new THREE.Vector3(...to).sub(new THREE.Vector3(...from)).normalize();
    const s = new THREE.Vector3(0, 0, 1).cross(dir);
    return s.lengthSq() < 0.01 ? new THREE.Vector3(1, 0, 0) : s.normalize();
  }, [from, to]);

  return (
    <group position={position} quaternion={quaternion}>
      {offsets.map((off) => (
        <mesh
          key={off}
          position={[side.x * off, 0, side.z * off]}
        >
          <cylinderGeometry args={[0.075, 0.075, length, 10]} />
          <meshStandardMaterial
            color={color}
            roughness={0.45}
            transparent={opacity < 1}
            opacity={opacity}
          />
        </mesh>
      ))}
    </group>
  );
}

/** Nguyên tử đầy đủ lớp electron (dùng cho bước 1–2 của bài nước). */
function AtomFigure({
  element,
  position,
  highlightValence,
  showElectrons,
  showLabel,
  reducedMotion,
}: {
  element: ChemElement;
  position: Vec3;
  highlightValence: boolean;
  showElectrons: boolean;
  showLabel: boolean;
  reducedMotion: boolean;
}) {
  const shellsRef = useRef<(THREE.Group | null)[]>([]);
  const nucleusRadius = 0.34 + element.number * 0.012;

  useFrame((state, delta) => {
    if (reducedMotion) return;
    shellsRef.current.forEach((group, i) => {
      if (group) group.rotation.z += delta * (0.55 - i * 0.12);
    });
    void state;
  });

  return (
    <group position={position}>
      <mesh>
        <sphereGeometry args={[nucleusRadius, 32, 32]} />
        <meshStandardMaterial color={colorOf(element.symbol)} roughness={0.3} />
      </mesh>
      {showLabel && <SymbolLabel symbol={element.symbol} position={[0, 0, 0]} />}
      {showElectrons &&
        element.shells.map((count, shellIdx) => {
          const shellRadius = nucleusRadius + 0.34 + shellIdx * 0.3;
          const isValence = shellIdx === element.shells.length - 1;
          return (
            <group
              key={shellIdx}
              ref={(g) => {
                shellsRef.current[shellIdx] = g;
              }}
              rotation={[0.35 + shellIdx * 0.22, shellIdx * 0.5, 0]}
            >
              {Array.from({ length: count }, (_, i) => {
                const angle = (i / count) * Math.PI * 2;
                return (
                  <mesh
                    key={i}
                    position={[
                      Math.cos(angle) * shellRadius,
                      Math.sin(angle) * shellRadius,
                      0,
                    ]}
                  >
                    <sphereGeometry args={[0.05, 10, 10]} />
                    <meshStandardMaterial
                      color={isValence && highlightValence ? "#FFD84D" : "#7DD3FC"}
                      emissive={isValence && highlightValence ? "#8a6d00" : "#0b3a4a"}
                      roughness={0.4}
                    />
                  </mesh>
                );
              })}
            </group>
          );
        })}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Cảnh morph: nguyên tử di chuyển từ phía chất tham gia sang sản phẩm */
/* ------------------------------------------------------------------ */

interface MorphAtom {
  symbol: string;
  from: Vec3;
  to: Vec3;
}

interface MorphBond {
  a: number;
  b: number;
  order?: number;
  side: "reactant" | "product";
}

function MorphScene({
  atoms,
  bonds,
  progressRef,
  showElectrons,
  showLabels,
}: {
  atoms: MorphAtom[];
  bonds: MorphBond[];
  progressRef: React.MutableRefObject<number>;
  showElectrons: boolean;
  showLabels: boolean;
}) {
  const groupRefs = useRef<(THREE.Group | null)[]>([]);

  useFrame(() => {
    const p = easeInOut(THREE.MathUtils.clamp(progressRef.current, 0, 1));
    atoms.forEach((atom, i) => {
      const g = groupRefs.current[i];
      if (g) g.position.set(...lerp3(atom.from, atom.to, p));
    });
  });

  // Mỗi liên kết tự nội suy hai đầu mút của nó theo cùng progress chung
  // (xem MorphBondMesh), nên liên kết luôn bám đúng hai nguyên tử đang morph.
  return (
    <group>
      {atoms.map((atom, i) => (
        <group
          key={i}
          ref={(g) => {
            groupRefs.current[i] = g;
          }}
          position={atom.from}
        >
          <mesh>
            <sphereGeometry args={[radiusOf(atom.symbol), 28, 28]} />
            <meshStandardMaterial color={colorOf(atom.symbol)} roughness={0.32} />
          </mesh>
          {showLabels && <SymbolLabel symbol={atom.symbol} position={[0, 0, 0]} />}
        </group>
      ))}
      {bonds.map((bond, i) => (
        <MorphBondMesh key={i} bond={bond} atoms={atoms} progressRef={progressRef} />
      ))}
      {showElectrons && <SharedPairs atoms={atoms} bonds={bonds} progressRef={progressRef} />}
    </group>
  );
}

/** Một liên kết trong cảnh morph — tự nội suy hai đầu theo progress chung. */
function MorphBondMesh({
  bond,
  atoms,
  progressRef,
}: {
  bond: MorphBond;
  atoms: MorphAtom[];
  progressRef: React.MutableRefObject<number>;
}) {
  const inner = useRef<THREE.Group>(null);
  // Một material dùng chung cho mọi trụ của liên kết (đơn/đôi/ba) để cả
  // liên kết mờ dần đồng đều theo progress.
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#C7D2E8",
        roughness: 0.45,
        transparent: true,
      }),
    [],
  );

  useFrame(() => {
    const g = inner.current;
    if (!g) return;
    const p = easeInOut(THREE.MathUtils.clamp(progressRef.current, 0, 1));
    const a = lerp3(atoms[bond.a].from, atoms[bond.a].to, p);
    const b = lerp3(atoms[bond.b].from, atoms[bond.b].to, p);
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const dir = vb.clone().sub(va);
    g.position.copy(mid);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    g.scale.set(1, dir.length(), 1);
    const target =
      bond.side === "reactant"
        ? THREE.MathUtils.clamp(1 - p * 1.7, 0, 1)
        : THREE.MathUtils.clamp((p - 0.45) * 2.4, 0, 1);
    g.visible = target > 0.02;
    material.opacity = target;
  });

  const order = bond.order ?? 1;
  const offsets = order === 2 ? [-0.09, 0.09] : order === 3 ? [-0.13, 0, 0.13] : [0];
  return (
    <group ref={inner}>
      {offsets.map((off) => (
        <mesh key={off} position={[off, 0, 0]} material={material}>
          <cylinderGeometry args={[0.075, 0.075, 1, 10]} />
        </mesh>
      ))}
    </group>
  );
}

/** Cặp electron dùng chung (chấm vàng) xuất hiện giữa các liên kết sản phẩm cộng hoá trị. */
function SharedPairs({
  atoms,
  bonds,
  progressRef,
}: {
  atoms: MorphAtom[];
  bonds: MorphBond[];
  progressRef: React.MutableRefObject<number>;
}) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const productBonds = bonds.filter((b) => b.side === "product");

  useFrame(() => {
    const p = easeInOut(THREE.MathUtils.clamp(progressRef.current, 0, 1));
    const visible = THREE.MathUtils.clamp((p - 0.55) * 2.6, 0, 1);
    productBonds.forEach((bond, i) => {
      const g = refs.current[i];
      if (!g) return;
      const a = lerp3(atoms[bond.a].from, atoms[bond.a].to, p);
      const b = lerp3(atoms[bond.b].from, atoms[bond.b].to, p);
      const mid: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      g.position.set(...mid);
      g.visible = visible > 0.03;
      g.scale.setScalar(Math.max(visible, 0.001));
    });
  });

  return (
    <group>
      {productBonds.map((_, i) => (
        <group
          key={i}
          ref={(g) => {
            refs.current[i] = g;
          }}
        >
          <mesh position={[0, 0.13, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.13, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" roughness={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Hộp đường morph: hợp nhất AABB của mọi trạng thái hoạt cảnh        */
/* ------------------------------------------------------------------ */

/** Chuyển kết quả thuần của `spheresBox` sang THREE.Box3. */
function boxFromSpheres(
  spheres: { center: Vec3Like; radius: number }[],
): THREE.Box3 | null {
  const b = spheresBox(spheres);
  if (!b) return null;
  return new THREE.Box3(
    new THREE.Vector3(b.min.x, b.min.y, b.min.z),
    new THREE.Vector3(b.max.x, b.max.y, b.max.z),
  );
}

/**
 * Hộp đường đi của một cảnh morph: hợp nhất hộp (đã cộng bán kính
 * nguyên tử + đệm 0,05) tại điểm đầu và điểm cuối của mọi nguyên tử.
 * Nguyên tử lerp thẳng nên đoạn di chuyển nằm trọn trong hợp nhất
 * này; trụ liên kết (bán kính 0,075, lệch tối đa 0,09 ở liên kết đôi)
 * và chấm cặp electron dùng chung (lệch 0,185 quanh trung điểm) đều
 * nhỏ hơn bán kính nguyên tử nhỏ nhất (H = 0,3) nên cũng nằm gọn
 * trong hộp. Rig dùng hộp này để khớp khung ĐÚNG ngay từ khung hình
 * đầu của hoạt cảnh.
 */
function morphPathBox(atoms: MorphAtom[]): THREE.Box3 {
  const spheres: { center: Vec3Like; radius: number }[] = [];
  for (const atom of atoms) {
    const r = radiusOf(atom.symbol) + 0.05;
    spheres.push(
      { center: { x: atom.from[0], y: atom.from[1], z: atom.from[2] }, radius: r },
      { center: { x: atom.to[0], y: atom.to[1], z: atom.to[2] }, radius: r },
    );
  }
  return boxFromSpheres(spheres) ?? new THREE.Box3();
}

/* ------------------------------------------------------------------ */
/*  Định nghĩa các cảnh morph theo phương trình cân bằng               */
/* ------------------------------------------------------------------ */

function waterMorphWith(
  m1: Vec3,
  m2: Vec3,
): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // 2H₂ + O₂ → 2H₂O. Nguyên tử: H×4 (0-3), O×2 (4-5).
  const [m1h1, m1h2] = waterHydrogens(m1);
  const [m2h1, m2h2] = waterHydrogens(m2);
  const atoms: MorphAtom[] = [
    { symbol: "H", from: [-2.75, 0.85, 0], to: m1h1 },
    { symbol: "H", from: [-2.15, 0.85, 0], to: m1h2 },
    { symbol: "H", from: [-2.75, -1.0, 0.3], to: m2h1 },
    { symbol: "H", from: [-2.15, -1.0, 0.3], to: m2h2 },
    { symbol: "O", from: [1.55, 0.1, 0], to: m1 },
    { symbol: "O", from: [2.2, 0.1, 0], to: m2 },
  ];
  const bonds: MorphBond[] = [
    { a: 0, b: 1, side: "reactant" },
    { a: 2, b: 3, side: "reactant" },
    { a: 4, b: 5, order: 2, side: "reactant" },
    { a: 4, b: 0, side: "product" },
    { a: 4, b: 1, side: "product" },
    { a: 5, b: 2, side: "product" },
    { a: 5, b: 3, side: "product" },
  ];
  return { atoms, bonds };
}

function waterMorph(): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  return waterMorphWith([-1.05, -0.1, 0], [1.35, 0.25, -0.4]);
}

/**
 * Bản morph riêng cho bước 5 (phương trình cân bằng) của bài học.
 * Cùng phía chất tham gia như bản sandbox, nhưng hai phân tử nước
 * sản phẩm đặt ĐỐI XỨNG hai bên, cùng mặt phẳng z = 0, tâm O cách
 * nhau 3,1 (bản sandbox: 2,44, lệch sâu −0,4 và lệch cao 0,35). Cặp
 * sản phẩm của bản sandbox tách bạch ở phương vị nhà — nơi ảnh kiểm
 * sandbox được chụp — nhưng vì khoảng tách nằm gần như dọc trục
 * nhìn, khi camera tự xoay trong lúc người học đi qua 5 bước, hai
 * phân tử liên tục tới phương vị chiếu chồng thành một cụm giữa
 * khung (2 O + 4 H trong cùng một cụm — ảnh kiểm production
 * 2026-12-09). Bố cục đối xứng đồng phẳng giãn rộng này giữ hai
 * phân tử đọc tách bạch ở phương vị nhà và dải phương vị quanh nó.
 */
function waterEquationMorph(): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  return waterMorphWith([-1.55, -0.05, 0], [1.55, 0.05, 0]);
}

function co2Morph(lesson = false): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // C + O₂ → CO₂. Nguyên tử: C (0), O×2 (1-2). Bản bài học nghiêng
  // trục O=C=O chéo trong không gian (vẫn thẳng 180°) để camera tự
  // xoay tới phương vị ngang không chiếu ba nguyên tử thành một cục.
  const [o1, o2] = lesson
    ? diagonalPair([0, 0, 0], [1.0, 0.42, 0.48])
    : ([[-1.18, 0, 0], [1.18, 0, 0]] as [Vec3, Vec3]);
  const [r1, r2] = lesson
    ? diagonalPair([1.7, 0.55, -0.5], [0.26, 0.2, 0.17])
    : ([[1.35, 0.55, 0], [2.0, 0.55, 0]] as [Vec3, Vec3]);
  const atoms: MorphAtom[] = [
    { symbol: "C", from: lesson ? [-1.9, -0.2, 0.5] : [-1.9, -0.2, 0], to: [0, 0, 0] },
    { symbol: "O", from: r1, to: o1 },
    { symbol: "O", from: r2, to: o2 },
  ];
  const bonds: MorphBond[] = [
    { a: 1, b: 2, order: 2, side: "reactant" },
    { a: 0, b: 1, order: 2, side: "product" },
    { a: 0, b: 2, order: 2, side: "product" },
  ];
  return { atoms, bonds };
}

function ammoniaMorph(lesson = false): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // N₂ + 3H₂ → 2NH₃. Nguyên tử: N×2 (0-1), H×6 (2-7). Bản bài học
  // rải hai phân tử NH₃ theo chiều sâu ngược nhau để phương vị ngang
  // không chiếu chúng chồng lên nhau.
  const n1: Vec3 = lesson ? [-1.25, 0.55, -0.75] : [-0.95, 0.35, 0];
  const n2: Vec3 = lesson ? [1.25, -0.55, 0.75] : [1.25, -0.3, 0.3];
  const hAround = (c: Vec3): Vec3[] =>
    [90, 210, 330].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return [c[0] + Math.cos(a) * 0.88, c[1] - 0.4, c[2] + Math.sin(a) * 0.88] as Vec3;
    });
  const [a1, a2, a3] = hAround(n1);
  const [b1, b2, b3] = hAround(n2);
  const atoms: MorphAtom[] = [
    { symbol: "N", from: [-2.5, 0.9, 0], to: n1 },
    { symbol: "N", from: [-1.85, 0.9, 0], to: n2 },
    { symbol: "H", from: [0.6, 1.15, lesson ? 0.55 : 0], to: a1 },
    { symbol: "H", from: [1.2, 1.15, lesson ? 0.55 : 0], to: a2 },
    { symbol: "H", from: [2.15, 1.15, lesson ? -0.55 : 0], to: a3 },
    { symbol: "H", from: [2.75, 1.15, lesson ? -0.55 : 0], to: b1 },
    { symbol: "H", from: [0.6, -1.15, lesson ? -0.4 : 0.2], to: b2 },
    { symbol: "H", from: [1.2, -1.15, lesson ? -0.4 : 0.2], to: b3 },
  ];
  const bonds: MorphBond[] = [
    { a: 0, b: 1, order: 3, side: "reactant" },
    { a: 2, b: 3, side: "reactant" },
    { a: 4, b: 5, side: "reactant" },
    { a: 6, b: 7, side: "reactant" },
    { a: 0, b: 2, side: "product" },
    { a: 0, b: 3, side: "product" },
    { a: 0, b: 4, side: "product" },
    { a: 1, b: 5, side: "product" },
    { a: 1, b: 6, side: "product" },
    { a: 1, b: 7, side: "product" },
  ];
  return { atoms, bonds };
}

function methaneMorph(lesson = false): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // CH₄ + 2O₂ → CO₂ + 2H₂O. Nguyên tử: C (0), H×4 (1-4), O×4 (5-8).
  // CH₄ tứ diện đều: 4 đỉnh (±1,±1,±1) với số dấu trừ chẵn, góc
  // H–C–H đúng 109,5°. Sản phẩm: CO₂ thẳng hàng bên trái, hai H₂O
  // gấp khúc 104,5° xếp dọc bên phải.
  const cFrom: Vec3 = [-2.35, 0, 0];
  const tetra: Vec3[] = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ].map(([x, y, z]) => {
    const n = 0.95 / Math.sqrt(3);
    return [cFrom[0] + x * n, cFrom[1] + y * n, cFrom[2] + z * n] as Vec3;
  });
  // Bản bài học: ba phân tử sản phẩm rải theo chiều sâu + mặt phẳng
  // nước xoay yaw + trục CO₂ chéo, để phương vị ngang không chiếu
  // CO₂ chồng lên H₂O (bố cục phẳng của sandbox chỉ đọc tốt quanh
  // phương vị nhà).
  const co2C: Vec3 = lesson ? [-1.85, 0.7, -0.6] : [-1.75, 0.55, 0];
  const w1: Vec3 = lesson ? [1.55, 0.95, 0.7] : [1.55, 0.8, 0];
  const w2: Vec3 = lesson ? [1.55, -0.95, -0.6] : [1.55, -0.95, 0.25];
  const [w1h1, w1h2] = lesson ? waterHydrogensYaw(w1, 35) : waterHydrogens(w1);
  const [w2h1, w2h2] = lesson ? waterHydrogensYaw(w2, -35) : waterHydrogens(w2);
  const [co2o1, co2o2] = lesson
    ? diagonalPair(co2C, [1.0, 0.42, 0.48])
    : ([
        [co2C[0] - 1.18, co2C[1], 0],
        [co2C[0] + 1.18, co2C[1], 0],
      ] as [Vec3, Vec3]);
  const [r1, r2] = lesson
    ? diagonalPair([0.85, 1.15, 0.55], [0.26, 0.2, 0.17])
    : ([[0.55, 1.15, 0], [1.2, 1.15, 0]] as [Vec3, Vec3]);
  const [r3, r4] = lesson
    ? diagonalPair([0.85, -1.15, -0.45], [0.26, 0.2, 0.17])
    : ([[0.55, -1.15, 0.2], [1.2, -1.15, 0.2]] as [Vec3, Vec3]);
  const atoms: MorphAtom[] = [
    { symbol: "C", from: cFrom, to: co2C },
    { symbol: "H", from: tetra[0], to: w1h1 },
    { symbol: "H", from: tetra[1], to: w1h2 },
    { symbol: "H", from: tetra[2], to: w2h1 },
    { symbol: "H", from: tetra[3], to: w2h2 },
    { symbol: "O", from: r1, to: co2o1 },
    { symbol: "O", from: r2, to: co2o2 },
    { symbol: "O", from: r3, to: w1 },
    { symbol: "O", from: r4, to: w2 },
  ];
  const bonds: MorphBond[] = [
    { a: 0, b: 1, side: "reactant" },
    { a: 0, b: 2, side: "reactant" },
    { a: 0, b: 3, side: "reactant" },
    { a: 0, b: 4, side: "reactant" },
    { a: 5, b: 6, order: 2, side: "reactant" },
    { a: 7, b: 8, order: 2, side: "reactant" },
    { a: 0, b: 5, order: 2, side: "product" },
    { a: 0, b: 6, order: 2, side: "product" },
    { a: 7, b: 1, side: "product" },
    { a: 7, b: 2, side: "product" },
    { a: 8, b: 3, side: "product" },
    { a: 8, b: 4, side: "product" },
  ];
  return { atoms, bonds };
}

function electrolysisMorph(lesson = false): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // 2H₂O → 2H₂ + O₂ — chiều ngược của waterMorph: hai phân tử nước
  // đối xứng hai bên tách thành hai cặp H₂ (trái) và một cặp O₂ (phải).
  // Nguyên tử: H×4 (0-3), O×2 (4-5).
  // Bản bài học rải mọi phân tử theo chiều sâu + trục liên kết chéo:
  // bố cục phẳng của sandbox đọc tốt ở phương vị nhà (đã kiểm chứng),
  // nhưng camera bài học tự xoay suốt 5 bước nên tới bước 5 cảnh đã
  // ở phương vị ngang — ba phân tử sản phẩm chiếu thành ba cục nhãn
  // đôi chồng nhau, không đọc ra phương trình (ảnh kiểm production
  // 2026-12-12). Tâm phân tử lệch sâu ngược nhau + trục chéo giữ ba
  // phân tử tách bạch ở mọi phương vị.
  const m1: Vec3 = lesson ? [-1.7, 0.2, 0.85] : [-1.55, -0.05, 0];
  const m2: Vec3 = lesson ? [1.7, -0.2, -0.85] : [1.55, 0.05, 0];
  const [m1h1, m1h2] = lesson ? waterHydrogensYaw(m1, 40) : waterHydrogens(m1);
  const [m2h1, m2h2] = lesson ? waterHydrogensYaw(m2, -40) : waterHydrogens(m2);
  const [h2a1, h2a2] = lesson
    ? diagonalPair([-2.4, 1.1, 0.95], [0.24, 0.2, 0.18])
    : ([[-2.75, 0.85, 0], [-2.15, 0.85, 0]] as [Vec3, Vec3]);
  const [h2b1, h2b2] = lesson
    ? diagonalPair([-2.4, -1.05, -0.95], [0.24, -0.2, -0.18])
    : ([[-2.75, -1.0, 0.3], [-2.15, -1.0, 0.3]] as [Vec3, Vec3]);
  const [o2a, o2b] = lesson
    ? diagonalPair([2.0, 0, 0], [0.28, 0.22, 0.2])
    : ([[1.55, 0.1, 0], [2.2, 0.1, 0]] as [Vec3, Vec3]);
  const atoms: MorphAtom[] = [
    { symbol: "H", from: m1h1, to: h2a1 },
    { symbol: "H", from: m1h2, to: h2a2 },
    { symbol: "H", from: m2h1, to: h2b1 },
    { symbol: "H", from: m2h2, to: h2b2 },
    { symbol: "O", from: m1, to: o2a },
    { symbol: "O", from: m2, to: o2b },
  ];
  const bonds: MorphBond[] = [
    { a: 4, b: 0, side: "reactant" },
    { a: 4, b: 1, side: "reactant" },
    { a: 5, b: 2, side: "reactant" },
    { a: 5, b: 3, side: "reactant" },
    { a: 0, b: 1, side: "product" },
    { a: 2, b: 3, side: "product" },
    { a: 4, b: 5, order: 2, side: "product" },
  ];
  return { atoms, bonds };
}

function zincAcidMorph(lesson = false): { atoms: MorphAtom[]; bonds: MorphBond[] } {
  // Zn + 2HCl → ZnCl₂ + H₂. Nguyên tử: Zn (0), H×2 (1-2), Cl×2 (3-4).
  // CẢNH ĐƠN GIẢN HOÁ (gắn nhãn ở giao diện): trong dung dịch thật chỉ
  // có ion Zn²⁺, H⁺, Cl⁻ tách rời — ở đây vẽ phân tử HCl và một cụm
  // ZnCl₂ để đếm nguyên tử, chú thích dưới cảnh nói rõ điều đó.
  // Bản bài học rải chiều sâu + trục H–H chéo như các cảnh bài học khác.
  const [h1, h2] = lesson
    ? diagonalPair([1.95, 0.8, -0.65], [0.24, 0.2, 0.18])
    : ([[1.65, 0.95, 0], [2.25, 0.95, 0]] as [Vec3, Vec3]);
  const atoms: MorphAtom[] = [
    { symbol: "Zn", from: [-2.45, 0, lesson ? 0.4 : 0], to: [-1.15, -0.1, lesson ? 0.55 : 0] },
    { symbol: "H", from: [0.35, 0.9, lesson ? 0.6 : 0], to: h1 },
    { symbol: "H", from: [0.35, -0.9, lesson ? -0.5 : 0.2], to: h2 },
    { symbol: "Cl", from: [1.25, 0.9, lesson ? 0.6 : 0], to: [-2.25, 0.55, lesson ? 0.75 : 0] },
    { symbol: "Cl", from: [1.25, -0.9, lesson ? -0.5 : 0.2], to: [-0.05, -0.75, lesson ? 0.35 : 0.15] },
  ];
  const bonds: MorphBond[] = [
    { a: 1, b: 3, side: "reactant" },
    { a: 2, b: 4, side: "reactant" },
    { a: 0, b: 3, side: "product" },
    { a: 0, b: 4, side: "product" },
    { a: 1, b: 2, side: "product" },
  ];
  return { atoms, bonds };
}

/* ------------------------------------------------------------------ */
/*  Cảnh mạng ion (muối ăn, magie oxit): chuyển electron + mạng      */
/* ------------------------------------------------------------------ */

/**
 * Cấu hình một cảnh mạng ion: 2 nguyên tử kim loại nhường electron cho
 * một phân tử đôi phi kim, rồi 4 ion trượt vào khối mạng 2×2×2.
 * Muối ăn: Na → Cl, 1 electron mỗi phía, ion 1+/1−.
 * Magie oxit: Mg → O, 2 electron mỗi phía, ion 2+/2−, mạng kiểu muối
 * ăn (halite) — không bao giờ vẽ "phân tử MgO" rời.
 */
interface IonicConfig {
  cation: string;
  anion: string;
  cationCharge: string;
  anionCharge: string;
  /** Bậc liên kết của phân tử đôi phi kim (Cl–Cl đơn, O=O đôi). */
  anionBondOrder: number;
  /** Đường bay electron bị chuyển (cation → anion), kèm độ cao cung. */
  electronPaths: { from: Vec3; to: Vec3; arc: number }[];
}

const SALT_CONFIG: IonicConfig = {
  cation: "Na",
  anion: "Cl",
  cationCharge: "+",
  anionCharge: "−",
  anionBondOrder: 1,
  electronPaths: [
    { from: [-2.0, 0.85, 0], to: [1.35, 0.5, 0], arc: 0.3 },
    { from: [-2.0, -0.85, 0], to: [2.05, 0.2, 0], arc: 0.3 },
  ],
};

const MGO_CONFIG: IonicConfig = {
  cation: "Mg",
  anion: "O",
  cationCharge: "2+",
  anionCharge: "2−",
  anionBondOrder: 2,
  // Mỗi Mg nhường 2 electron cho một O: 4 electron bay, hai cung cao
  // thấp khác nhau để đọc được là hai electron riêng.
  electronPaths: [
    { from: [-2.0, 0.97, 0], to: [1.35, 0.62, 0], arc: 0.3 },
    { from: [-2.0, 0.73, 0], to: [1.35, 0.38, 0], arc: 0.55 },
    { from: [-2.0, -0.73, 0], to: [2.05, 0.32, 0], arc: 0.55 },
    { from: [-2.0, -0.97, 0], to: [2.05, 0.08, 0], arc: 0.3 },
  ],
};

/** Các mốc then chốt của cảnh mạng ion — nguồn sự thật duy nhất cho
 * cả hoạt cảnh trong IonicLatticeScene lẫn hộp đường đi
 * `ionicPathBox`. Hai cảnh muối/MgO dùng chung hình học mốc. */
const IONIC_CATION_FROM: Vec3[] = [
  [-2.5, 0.85, 0],
  [-2.5, -0.85, 0],
];
const IONIC_ANION_FROM: Vec3[] = [
  [1.55, 0.35, 0],
  [2.25, 0.35, 0],
];
/** Vị trí cặp ion giữa đường (thứ tự: cation1, cation2, anion1,
 * anion2) — sau giai đoạn tiến lại, trước khi trượt vào vị trí mạng. */
const IONIC_PAIR_POS: Vec3[] = [
  [-0.55, 0.42, 0],
  [0.62, -0.42, 0],
  [0.28, 0.42, 0],
  [1.45, -0.42, 0],
];

function ionicLatticePoints(config: IonicConfig): { symbol: string; pos: Vec3 }[] {
  const pts: { symbol: string; pos: Vec3 }[] = [];
  // Khoảng cách mạng phải ≥ tổng bán kính hai ion kề nhau (Na 0,50 +
  // Cl 0,52; Mg 0,50 + O 0,52) thì khối mới đọc được là mạng tinh thể
  // thay vì một cục dính.
  const s = 1.06;
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 2; j++)
      for (let k = 0; k < 2; k++)
        pts.push({
          symbol: (i + j + k) % 2 === 0 ? config.cation : config.anion,
          pos: [(i - 0.5) * s + 0.4, (j - 0.5) * s, (k - 0.5) * s],
        });
  return pts;
}

/**
 * Hộp đường đi của cảnh mạng ion: 4 ion gốc tại cả ba mốc (điểm đầu →
 * vị trí cặp → vị trí mạng), 4 ion mạng phụ, và đường bay electron
 * gồm cả ĐỈNH CUNG (điểm giữa nhô lên theo độ cao cung của từng
 * electron — cực trị mà hợp nhất hai trạng thái yên bỏ sót, xem test
 * của `spheresBox`).
 */
function ionicPathBox(config: IonicConfig): THREE.Box3 {
  const spheres: { center: Vec3Like; radius: number }[] = [];
  const push = (pos: Vec3, symbol: string) =>
    spheres.push({
      center: { x: pos[0], y: pos[1], z: pos[2] },
      radius: radiusOf(symbol) + 0.05,
    });
  const lattice = ionicLatticePoints(config);
  const cationIdx = lattice
    .map((l, i) => (l.symbol === config.cation ? i : -1))
    .filter((i) => i >= 0);
  const anionIdx = lattice
    .map((l, i) => (l.symbol === config.anion ? i : -1))
    .filter((i) => i >= 0);
  push(IONIC_CATION_FROM[0], config.cation);
  push(IONIC_PAIR_POS[0], config.cation);
  push(lattice[cationIdx[0]].pos, config.cation);
  push(IONIC_CATION_FROM[1], config.cation);
  push(IONIC_PAIR_POS[1], config.cation);
  push(lattice[cationIdx[1]].pos, config.cation);
  push(IONIC_ANION_FROM[0], config.anion);
  push(IONIC_PAIR_POS[2], config.anion);
  push(lattice[anionIdx[0]].pos, config.anion);
  push(IONIC_ANION_FROM[1], config.anion);
  push(IONIC_PAIR_POS[3], config.anion);
  push(lattice[anionIdx[1]].pos, config.anion);
  for (const pt of lattice) push(pt.pos, pt.symbol);
  for (const p of config.electronPaths) {
    const r = 0.07 + 0.05;
    spheres.push(
      { center: { x: p.from[0], y: p.from[1], z: p.from[2] }, radius: r },
      { center: { x: p.to[0], y: p.to[1], z: p.to[2] }, radius: r },
      {
        center: {
          x: (p.from[0] + p.to[0]) / 2,
          y: (p.from[1] + p.to[1]) / 2 + p.arc,
          z: (p.from[2] + p.to[2]) / 2,
        },
        radius: r,
      },
    );
  }
  return boxFromSpheres(spheres) ?? new THREE.Box3();
}

function IonicLatticeScene({
  config,
  progressRef,
  showElectrons,
  showLabels,
  latticeCaption,
}: {
  config: IonicConfig;
  progressRef: React.MutableRefObject<number>;
  showElectrons: boolean;
  showLabels: boolean;
  latticeCaption: string;
}) {
  const cation1 = useRef<THREE.Group>(null);
  const cation2 = useRef<THREE.Group>(null);
  const anion1 = useRef<THREE.Group>(null);
  const anion2 = useRef<THREE.Group>(null);
  const electronRefs = useRef<(THREE.Mesh | null)[]>([]);
  const latticeRef = useRef<THREE.Group>(null);
  const pairRef = useRef<THREE.Group>(null);
  // Span nhãn để mờ/ẩn theo che khuất (xem applyLabelOcclusion).
  const heroSymbolSpans = useRef<(HTMLSpanElement | null)[]>([]);
  const heroChargeSpans = useRef<(HTMLSpanElement | null)[]>([]);
  const extraSymbolSpans = useRef<(HTMLSpanElement | null)[]>([]);
  const extraChargeSpans = useRef<(HTMLSpanElement | null)[]>([]);
  const [phase, setPhase] = useState(0);

  const lattice = useMemo(() => ionicLatticePoints(config), [config]);
  // 4 ion gốc chiếm 4 vị trí mạng đúng ký hiệu của chúng; 4 vị trí còn lại
  // hiện dần sau (sự lặp lại của mạng tinh thể).
  const { cationTargets, anionTargets, usedLatticeIdx } = useMemo(() => {
    const cation = lattice
      .map((l, i) => (l.symbol === config.cation ? i : -1))
      .filter((i) => i >= 0);
    const anion = lattice
      .map((l, i) => (l.symbol === config.anion ? i : -1))
      .filter((i) => i >= 0);
    return {
      cationTargets: cation,
      anionTargets: anion,
      usedLatticeIdx: new Set([cation[0], cation[1], anion[0], anion[1]]),
    };
  }, [lattice, config]);

  /**
   * Nhãn Html là DOM chiếu lên màn hình, không có kiểm tra độ sâu:
   * trong khối mạng 2×2×2, nhãn ion lớp sau in xuyên qua cầu lớp
   * trước (cầu trước mang hai nhãn, nhãn điện tích nhập vào nhau).
   * Mỗi khung hình, mờ/ẩn nhãn nào bị cầu phía trước che.
   */
  const applyLabelOcclusion = (
    cameraPos: Vec3,
    latticeFade: number,
    fovDeg: number,
    viewportHeightPx: number,
  ) => {
    const heroGroups = [cation1.current, cation2.current, anion1.current, anion2.current];
    const heroSymbols = [config.cation, config.cation, config.anion, config.anion];
    const spheres: (OccluderSphere & { key: string })[] = [];
    heroGroups.forEach((g, i) => {
      if (!g) return;
      spheres.push({
        key: `hero${i}`,
        center: [g.position.x, g.position.y, g.position.z],
        radius: radiusOf(heroSymbols[i]),
      });
    });
    // Ion mạng phụ chỉ che khi khối mạng đã bắt đầu hiện; trước đó
    // chúng vô hình, tính vào sẽ ẩn oan nhãn ion gốc đang tiến lại.
    if (latticeFade > 0) {
      lattice.forEach((pt, i) => {
        if (usedLatticeIdx.has(i)) return;
        spheres.push({ key: `extra${i}`, center: pt.pos, radius: radiusOf(pt.symbol) });
      });
    }
    const setSpan = (el: HTMLSpanElement | null, v: number) => {
      if (!el) return;
      el.style.opacity = String(v);
      el.style.visibility = v <= 0.01 ? "hidden" : "visible";
    };
    // Nhãn điện tích neo tại tâm ion rồi lệch trong KHÔNG GIAN MÀN
    // HÌNH lên-phải khoảng một bán kính cầu đã chiếu (dấu mũ đánh
    // máy). Neo 3D cố định [0,48; 0,48] của bản trước quay ra sau
    // hình chiếu cầu khi camera tự xoay nên dấu +/− lớp trước bị
    // chính cầu của nó che mờ — hai vòng tăng tương phản/độ lệch
    // không cứu được (ảnh kiểm production 2026-12-12). Neo màn hình
    // không thể nấp sau cầu ở bất kỳ phương vị nào; độ mờ vẫn theo
    // che khuất của chính ion nên lớp sau không xuyên qua lớp trước.
    const placeCharge = (
      el: HTMLSpanElement | null,
      center: Vec3,
      symbol: string,
      v: number,
    ) => {
      setSpan(el, v);
      if (!el) return;
      const distance = Math.hypot(
        center[0] - cameraPos[0],
        center[1] - cameraPos[1],
        center[2] - cameraPos[2],
      );
      const offset = chargeSuperscriptOffsetPx(
        projectedRadiusPx(radiusOf(symbol), distance, fovDeg, viewportHeightPx),
      );
      el.style.transform = `translate(${offset.x.toFixed(1)}px, ${offset.y.toFixed(1)}px)`;
    };
    heroGroups.forEach((g, i) => {
      if (!g) return;
      const center: Vec3 = [g.position.x, g.position.y, g.position.z];
      const others = spheres.filter((s) => s.key !== `hero${i}`);
      const vis = ionLabelVisibility(cameraPos, center, others);
      setSpan(heroSymbolSpans.current[i], vis.symbol);
      placeCharge(heroChargeSpans.current[i], center, heroSymbols[i], vis.charge);
    });
    lattice.forEach((pt, i) => {
      if (usedLatticeIdx.has(i)) return;
      const others = spheres.filter((s) => s.key !== `extra${i}`);
      // Ion mạng phụ cũng mang nhãn điện tích như ion gốc — trước đây
      // chỉ 4 ion gốc có nhãn điện tích nên ion Na lớp trước (ion phụ)
      // không hề có dấu "+" (ảnh kiểm production 2026-12-12). Cùng
      // logic che khuất + nhân độ mờ khối mạng: nhãn hiện dần cùng cầu.
      const vis = ionLabelVisibility(cameraPos, pt.pos, others);
      setSpan(extraSymbolSpans.current[i], vis.symbol * latticeFade);
      placeCharge(
        extraChargeSpans.current[i],
        pt.pos,
        pt.symbol,
        vis.charge * latticeFade,
      );
    });
  };

  useFrame((state) => {
    const p = easeInOut(THREE.MathUtils.clamp(progressRef.current, 0, 1));
    // Giai đoạn 1 (p<0.55): cation tiến lại phân tử đôi anion; electron
    // bay ở p∈[0.25,0.6]. Giai đoạn 2 (p≥0.55): cặp ion trượt vào vị
    // trí mạng, ion phụ hiện ra.
    const approach = THREE.MathUtils.clamp(p / 0.55, 0, 1);
    const settle = THREE.MathUtils.clamp((p - 0.55) / 0.45, 0, 1);
    const setGroup = (
      g: THREE.Group | null,
      from: Vec3,
      pairPos: Vec3,
      latticePos: Vec3,
    ) => {
      if (!g) return;
      const mid = lerp3(from, pairPos, approach);
      const end = lerp3(mid, latticePos, settle);
      g.position.set(...end);
    };
    setGroup(cation1.current, IONIC_CATION_FROM[0], IONIC_PAIR_POS[0], lattice[cationTargets[0]].pos);
    setGroup(cation2.current, IONIC_CATION_FROM[1], IONIC_PAIR_POS[1], lattice[cationTargets[1]].pos);
    setGroup(anion1.current, IONIC_ANION_FROM[0], IONIC_PAIR_POS[2], lattice[anionTargets[0]].pos);
    setGroup(anion2.current, IONIC_ANION_FROM[1], IONIC_PAIR_POS[3], lattice[anionTargets[1]].pos);

    config.electronPaths.forEach((path, i) => {
      const mesh = electronRefs.current[i];
      if (!mesh) return;
      const t = THREE.MathUtils.clamp((p - 0.25) / 0.35, 0, 1);
      const pos = lerp3(path.from, path.to, easeInOut(t));
      mesh.position.set(pos[0], pos[1] + Math.sin(t * Math.PI) * path.arc, pos[2]);
      // Electron chỉ hiện trong lúc bay; khi ion đã vào mạng thì ẩn đi —
      // để chấm vàng lơ lửng cạnh khối mạng trông như hạt lạ.
      mesh.visible = showElectrons && p > 0.2 && p < 0.85;
    });

    const latticeFade = THREE.MathUtils.clamp((settle - 0.25) * 1.8, 0, 1);
    if (latticeRef.current) {
      latticeRef.current.visible = settle > 0.25;
      latticeRef.current.traverse((obj) => {
        const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
        if (mat && "opacity" in mat) {
          mat.transparent = true;
          mat.opacity = latticeFade;
        }
      });
    }
    // Liên kết của phân tử đôi anion chỉ còn đúng khi hai anion chưa
    // tách ra (đầu giai đoạn 1).
    if (pairRef.current) pairRef.current.visible = p < 0.3;
    const ph = p >= 1 ? 2 : p > 0.55 ? 1 : 0;
    if (ph !== phase) setPhase(ph);
    applyLabelOcclusion(
      [state.camera.position.x, state.camera.position.y, state.camera.position.z],
      latticeFade,
      (state.camera as THREE.PerspectiveCamera).fov ?? 40,
      state.size.height,
    );
  });

  const heroIon = (
    symbol: string,
    ref: React.RefObject<THREE.Group | null>,
    from: Vec3,
    charge: string,
    index: number,
  ) => (
    <group ref={ref} position={from}>
      <mesh>
        <sphereGeometry args={[radiusOf(symbol), 28, 28]} />
        <meshStandardMaterial color={colorOf(symbol)} roughness={0.3} />
      </mesh>
      {showLabels && (
        <SymbolLabel
          symbol={symbol}
          position={[0, 0, 0]}
          spanRef={(el) => {
            heroSymbolSpans.current[index] = el;
          }}
        />
      )}
      {phase >= 1 && (
        <Html position={[0, 0, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <span
            ref={(el) => {
              heroChargeSpans.current[index] = el;
            }}
            style={{
              display: "inline-block",
              // Vị trí đầu trước khung hình đầu tiên; sau đó
              // applyLabelOcclusion đặt lại theo bán kính đã chiếu.
              transform: "translate(30px, -30px)",
              color: "#FFD84D",
              fontWeight: 900,
              fontSize: 16,
              // Viền tối quanh chữ: nhãn điện tích vàng trên cầu tím/xanh
              // (Na⁺ trên Na tím) từng nhạt tới mức khó đọc ở cỡ trang đầy
              // đủ, nhất là khi mờ dần theo che khuất (báo 2026-12-12).
              textShadow:
                "0 1px 2px rgba(0,0,0,.9), 0 0 7px rgba(0,0,0,.65)",
            }}
          >
            {charge}
          </span>
        </Html>
      )}
    </group>
  );

  return (
    <group>
      {heroIon(config.cation, cation1, IONIC_CATION_FROM[0], config.cationCharge, 0)}
      {heroIon(config.cation, cation2, IONIC_CATION_FROM[1], config.cationCharge, 1)}
      {heroIon(config.anion, anion1, IONIC_ANION_FROM[0], config.anionCharge, 2)}
      {heroIon(config.anion, anion2, IONIC_ANION_FROM[1], config.anionCharge, 3)}
      {/* Liên kết của phân tử đôi anion (Cl–Cl đơn, O=O đôi), ẩn khi
          electron đã chuyển và hai anion tách ra. */}
      <group ref={pairRef}>
        <Bond
          from={IONIC_ANION_FROM[0]}
          to={IONIC_ANION_FROM[1]}
          order={config.anionBondOrder}
          opacity={0.9}
        />
      </group>
      {config.electronPaths.map((_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            electronRefs.current[i] = m;
          }}
        >
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" />
        </mesh>
      ))}
      <group ref={latticeRef}>
        {lattice.map((pt, i) =>
          usedLatticeIdx.has(i) ? null : (
            <group key={i}>
              <AtomBall
                symbol={pt.symbol}
                position={pt.pos}
                showLabel={showLabels}
                labelSpanRef={(el) => {
                  extraSymbolSpans.current[i] = el;
                }}
              />
              {phase >= 1 && (
                <Html
                  position={pt.pos}
                  center
                  zIndexRange={[10, 0]}
                  style={{ pointerEvents: "none" }}
                >
                  <span
                    ref={(el) => {
                      extraChargeSpans.current[i] = el;
                    }}
                    style={{
                      display: "inline-block",
                      transform: "translate(30px, -30px)",
                      color: "#FFD84D",
                      fontWeight: 900,
                      fontSize: 16,
                      textShadow:
                        "0 1px 2px rgba(0,0,0,.9), 0 0 7px rgba(0,0,0,.65)",
                    }}
                  >
                    {pt.symbol === config.cation
                      ? config.cationCharge
                      : config.anionCharge}
                  </span>
                </Html>
              )}
            </group>
          ),
        )}
      </group>
      {phase === 2 && (
        <Html position={[0.4, -1.55, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <span
            style={{
              color: "#A5F3FC",
              fontSize: 12,
              whiteSpace: "nowrap",
              background: "rgba(4,8,20,.75)",
              padding: "4px 10px",
              borderRadius: 999,
            }}
          >
            {latticeCaption}
          </span>
        </Html>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Cảnh gỉ sắt: lớp gỉ phủ dần lên thanh sắt                          */
/* ------------------------------------------------------------------ */

/** Vị trí các phân tử lơ lửng của cảnh gỉ — nguồn sự thật duy nhất
 * cho cả RustScene lẫn hộp đường đi `rustPathBox`. */
const RUST_O2_A: Vec3 = [-1.5, 1.35, 0.2];
const RUST_O2_B: Vec3 = [1.7, 1.3, -0.2];
const RUST_H2O_POS: Vec3 = [0.1, 1.5, 0.5];
/** Kích thước đầy đủ của thanh sắt (boxGeometry trong RustScene). */
const RUST_BAR_SIZE: Vec3 = [3.3, 0.55, 1.15];

function rustBlobPoints(): { pos: Vec3; scale: number; delay: number }[] {
  const pts: { pos: Vec3; scale: number; delay: number }[] = [];
  const rand = (seed: number) => {
    const x = Math.sin(seed * 127.1) * 43758.5453;
    return x - Math.floor(x);
  };
  for (let i = 0; i < 16; i++) {
    pts.push({
      pos: [-1.45 + rand(i + 1) * 2.9, 0.32 + rand(i + 40) * 0.1, -0.42 + rand(i + 80) * 0.84],
      scale: 0.16 + rand(i + 120) * 0.2,
      delay: rand(i + 200) * 0.55,
    });
  }
  return pts;
}

/**
 * Hộp đường đi của cảnh gỉ: thanh sắt + mọi blob gỉ ở cỡ TỐI ĐA
 * (blob chỉ lớn dần tới cỡ này nên trạng thái yên cuối là cực trị)
 * + hai phân tử O₂ và phân tử H₂O lơ lửng phía trên.
 */
function rustPathBox(): THREE.Box3 {
  const spheres: { center: Vec3Like; radius: number }[] = [];
  const push = (pos: Vec3, radius: number) =>
    spheres.push({
      center: { x: pos[0], y: pos[1], z: pos[2] },
      radius: radius + 0.05,
    });
  for (const o2 of [RUST_O2_A, RUST_O2_B]) {
    push(o2, radiusOf("O"));
    push([o2[0] + 0.62, o2[1], o2[2]], radiusOf("O"));
  }
  push(RUST_H2O_POS, radiusOf("O"));
  for (const h of waterHydrogens(RUST_H2O_POS)) push(h, radiusOf("H"));
  for (const blob of rustBlobPoints()) push(blob.pos, blob.scale);
  const box = boxFromSpheres(spheres) ?? new THREE.Box3();
  box.union(
    new THREE.Box3(
      new THREE.Vector3(
        -RUST_BAR_SIZE[0] / 2,
        -RUST_BAR_SIZE[1] / 2,
        -RUST_BAR_SIZE[2] / 2,
      ),
      new THREE.Vector3(
        RUST_BAR_SIZE[0] / 2,
        RUST_BAR_SIZE[1] / 2,
        RUST_BAR_SIZE[2] / 2,
      ),
    ),
  );
  return box;
}

function RustScene({
  progressRef,
  showLabels,
  rustCaption,
}: {
  progressRef: React.MutableRefObject<number>;
  showLabels: boolean;
  rustCaption: string;
}) {
  const blobsRef = useRef<(THREE.Mesh | null)[]>([]);
  const [done, setDone] = useState(false);

  const blobs = useMemo(() => rustBlobPoints(), []);

  useFrame(() => {
    const p = easeInOut(THREE.MathUtils.clamp(progressRef.current, 0, 1));
    blobs.forEach((blob, i) => {
      const mesh = blobsRef.current[i];
      if (!mesh) return;
      const local = THREE.MathUtils.clamp((p - blob.delay) / (1 - blob.delay), 0, 1);
      const s = Math.max(local * blob.scale, 0.001);
      mesh.scale.set(s, s * 0.55, s);
      mesh.visible = local > 0.02;
    });
    if (p >= 1 && !done) setDone(true);
    if (p < 1 && done) setDone(false);
  });

  const o2a = RUST_O2_A;
  const o2b = RUST_O2_B;
  const h2oPos = RUST_H2O_POS;
  const [hh1, hh2] = waterHydrogens(h2oPos);

  return (
    <group>
      {/* Thanh sắt */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={RUST_BAR_SIZE} />
        <meshStandardMaterial color="#9AA3B2" metalness={0.85} roughness={0.38} />
      </mesh>
      {showLabels && (
        <Html position={[0, -0.62, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <span style={{ color: "#E8EDF7", fontSize: 12, fontWeight: 700 }}>Fe</span>
        </Html>
      )}
      {/* Lớp gỉ */}
      {blobs.map((blob, i) => (
        <mesh
          key={i}
          ref={(m) => {
            blobsRef.current[i] = m;
          }}
          position={blob.pos}
        >
          <sphereGeometry args={[1, 14, 12]} />
          <meshStandardMaterial color="#A44A1B" roughness={0.95} metalness={0.02} />
        </mesh>
      ))}
      {/* O₂ và H₂O lơ lửng phía trên — hai điều kiện cần để gỉ */}
      <AtomBall symbol="O" position={o2a} showLabel={showLabels} />
      <AtomBall symbol="O" position={[o2a[0] + 0.62, o2a[1], o2a[2]]} showLabel={showLabels} />
      <Bond from={o2a} to={[o2a[0] + 0.62, o2a[1], o2a[2]]} order={2} />
      <AtomBall symbol="O" position={o2b} showLabel={showLabels} />
      <AtomBall symbol="O" position={[o2b[0] + 0.62, o2b[1], o2b[2]]} showLabel={showLabels} />
      <Bond from={o2b} to={[o2b[0] + 0.62, o2b[1], o2b[2]]} order={2} />
      <AtomBall symbol="O" position={h2oPos} showLabel={showLabels} />
      <AtomBall symbol="H" position={hh1} showLabel={showLabels} />
      <AtomBall symbol="H" position={hh2} showLabel={showLabels} />
      <Bond from={h2oPos} to={hh1} />
      <Bond from={h2oPos} to={hh2} />
      {done && (
        <Html position={[0, -1.5, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
          <span
            style={{
              color: "#FDE68A",
              fontSize: 12,
              whiteSpace: "nowrap",
              background: "rgba(4,8,20,.75)",
              padding: "4px 10px",
              borderRadius: 999,
            }}
          >
            {rustCaption}
          </span>
        </Html>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Các cảnh của bài nước                                              */
/* ------------------------------------------------------------------ */

function LessonBondingScene({
  showElectrons,
  showLabels,
  reducedMotion,
}: {
  showElectrons: boolean;
  showLabels: boolean;
  reducedMotion: boolean;
}) {
  const h1 = useRef<THREE.Group>(null);
  const h2 = useRef<THREE.Group>(null);
  const pair1 = useRef<THREE.Group>(null);
  const pair2 = useRef<THREE.Group>(null);
  const oPos: Vec3 = [0, -0.15, 0];
  const [t1, t2] = waterHydrogens(oPos);
  const from1: Vec3 = [-2.3, 1.15, 0];
  const from2: Vec3 = [2.3, 1.15, 0];

  useFrame((state) => {
    // Chu kỳ: 0→1 trong 3,2s, giữ 1,4s, lặp. Reduced motion: đứng ở trạng thái đã liên kết.
    const t = reducedMotion ? 1 : Math.min((state.clock.elapsedTime % 4.6) / 3.2, 1);
    const p = easeInOut(t);
    if (h1.current) h1.current.position.set(...lerp3(from1, t1, p));
    if (h2.current) h2.current.position.set(...lerp3(from2, t2, p));
    const pairVisible = p > 0.72;
    if (pair1.current) {
      pair1.current.visible = showElectrons && pairVisible;
      pair1.current.position.set((oPos[0] + t1[0]) / 2, (oPos[1] + t1[1]) / 2, 0);
    }
    if (pair2.current) {
      pair2.current.visible = showElectrons && pairVisible;
      pair2.current.position.set((oPos[0] + t2[0]) / 2, (oPos[1] + t2[1]) / 2, 0);
    }
  });

  const pair = (ref: React.RefObject<THREE.Group | null>) => (
    <group ref={ref}>
      <mesh position={[0, 0.12, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" />
      </mesh>
      <mesh position={[0, -0.12, 0]}>
        <sphereGeometry args={[0.055, 10, 10]} />
        <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" />
      </mesh>
    </group>
  );

  return (
    <group>
      <AtomBall symbol="O" position={oPos} showLabel={showLabels} />
      <group ref={h1} position={from1}>
        <mesh>
          <sphereGeometry args={[radiusOf("H"), 24, 24]} />
          <meshStandardMaterial color={colorOf("H")} roughness={0.32} />
        </mesh>
        {showLabels && <SymbolLabel symbol="H" position={[0, 0, 0]} />}
      </group>
      <group ref={h2} position={from2}>
        <mesh>
          <sphereGeometry args={[radiusOf("H"), 24, 24]} />
          <meshStandardMaterial color={colorOf("H")} roughness={0.32} />
        </mesh>
        {showLabels && <SymbolLabel symbol="H" position={[0, 0, 0]} />}
      </group>
      {pair(pair1)}
      {pair(pair2)}
    </group>
  );
}

function LessonMoleculeScene({
  showLabels,
  hbondLabel,
  angleLabel,
}: {
  showLabels: boolean;
  hbondLabel: string;
  angleLabel: string;
}) {
  // Vị trí là hằng số của cảnh — memo hoá để các useMemo vẽ cung/liên kết
  // phía dưới không phải tính lại mỗi render.
  const { o1, h1, h2, o2, h2a, h2b } = useMemo(() => {
    const o1: Vec3 = [-1.15, -0.2, 0];
    const [h1, h2] = waterHydrogens(o1);
    // Phân tử thứ hai xoay để H của nó hướng về O của phân tử đầu.
    const o2: Vec3 = [1.55, 0.75, -0.3];
    const h2a: Vec3 = [o2[0] - 0.28, o2[1] - 1.0, o2[2]];
    const h2b: Vec3 = [o2[0] + 0.95, o2[1] - 0.42, o2[2]];
    return { o1, h1, h2, o2, h2a, h2b };
  }, []);

  const arc = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const a = -WATER_HALF_ANGLE + (i / 24) * WATER_HALF_ANGLE * 2;
      pts.push(
        new THREE.Vector3(
          o1[0] + Math.sin(a) * 0.62,
          o1[1] + Math.cos(a) * 0.62,
          o1[2],
        ),
      );
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    return new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: "#FFD84D", transparent: true, opacity: 0.9 }),
    );
  }, [o1]);

  const hbond = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(...h2),
      new THREE.Vector3(...h2a),
    ]);
    const line = new THREE.Line(
      geo,
      new THREE.LineDashedMaterial({ color: "#7DD3FC", dashSize: 0.12, gapSize: 0.09 }),
    );
    line.computeLineDistances();
    return line;
  }, [h2, h2a]);

  return (
    <group>
      <AtomBall symbol="O" position={o1} showLabel={showLabels} />
      <AtomBall symbol="H" position={h1} showLabel={showLabels} />
      <AtomBall symbol="H" position={h2} showLabel={showLabels} />
      <Bond from={o1} to={h1} />
      <Bond from={o1} to={h2} />
      <primitive object={arc} />
      <Html position={[o1[0], o1[1] + 0.95, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span style={{ color: "#FFD84D", fontWeight: 800, fontSize: 13 }}>{angleLabel}</span>
      </Html>
      <AtomBall symbol="O" position={o2} showLabel={showLabels} />
      <AtomBall symbol="H" position={h2a} showLabel={showLabels} />
      <AtomBall symbol="H" position={h2b} showLabel={showLabels} />
      <Bond from={o2} to={h2a} />
      <Bond from={o2} to={h2b} />
      <primitive object={hbond} />
      <Html
        position={[(h2[0] + h2a[0]) / 2, (h2[1] + h2a[1]) / 2 + 0.42, 0]}
        center
        zIndexRange={[10, 0]}
        style={{ pointerEvents: "none" }}
      >
        <span
          style={{
            color: "#A5F3FC",
            fontSize: 11,
            whiteSpace: "nowrap",
            background: "rgba(4,8,20,.75)",
            padding: "3px 8px",
            borderRadius: 999,
          }}
        >
          {hbondLabel}
        </span>
      </Html>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Cảnh cấu trúc đứng yên cho bước 4 của bài CO₂ / NH₃ / metan        */
/* ------------------------------------------------------------------ */

/** CO₂ ở trạng thái cuối: thẳng hàng O=C=O, góc 180° — vị trí lấy đúng
 *  từ đầu "to" của co2Morph để hai cảnh khớp nhau. */
function CO2ProductScene({
  showLabels,
  angleLabel,
}: {
  showLabels: boolean;
  angleLabel: string;
}) {
  const c: Vec3 = [0, 0, 0];
  // Trục O=C=O nghiêng chéo (vẫn thẳng 180°) để camera tự xoay tới
  // phương vị ngang không chiếu ba nguyên tử thành một cục.
  const [o1, o2] = diagonalPair(c, [1.0, 0.42, 0.48]);
  return (
    <group>
      <AtomBall symbol="C" position={c} showLabel={showLabels} />
      <AtomBall symbol="O" position={o1} showLabel={showLabels} />
      <AtomBall symbol="O" position={o2} showLabel={showLabels} />
      <Bond from={c} to={o1} order={2} />
      <Bond from={c} to={o2} order={2} />
      <Html position={[0, 0.85, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span style={{ color: "#FFD84D", fontWeight: 800, fontSize: 13 }}>{angleLabel}</span>
      </Html>
    </group>
  );
}

/** NH₃ ở trạng thái cuối: tháp tam giác, cặp electron tự do của nitơ hiện
 *  rõ phía trên đỉnh và góc H–N–H ~107°. Vị trí H lấy theo hình học của
 *  ammoniaMorph (tam giác dưới nitơ, lệch xuống 0,42). */
function NH3ProductScene({
  showElectrons,
  showLabels,
  angleLabel,
  lonePairLabel,
}: {
  showElectrons: boolean;
  showLabels: boolean;
  angleLabel: string;
  lonePairLabel: string;
}) {
  const n: Vec3 = [0, 0.35, 0];
  const hydrogens: Vec3[] = [90, 210, 330].map((deg) => {
    const a = (deg * Math.PI) / 180;
    return [Math.cos(a) * 0.88, n[1] - 0.42, Math.sin(a) * 0.88] as Vec3;
  });
  return (
    <group>
      <AtomBall symbol="N" position={n} showLabel={showLabels} />
      {hydrogens.map((h, i) => (
        <group key={i}>
          <AtomBall symbol="H" position={h} showLabel={showLabels} />
          <Bond from={n} to={h} />
        </group>
      ))}
      {showElectrons && (
        <group>
          <mesh position={[0, n[1] + 0.68, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" roughness={0.35} />
          </mesh>
          <mesh position={[0, n[1] + 0.44, 0]}>
            <sphereGeometry args={[0.055, 10, 10]} />
            <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" roughness={0.35} />
          </mesh>
          <Html position={[0, n[1] + 1.05, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
            <span
              style={{
                color: "#A5F3FC",
                fontSize: 11,
                whiteSpace: "nowrap",
                background: "rgba(4,8,20,.75)",
                padding: "3px 8px",
                borderRadius: 999,
              }}
            >
              {lonePairLabel}
            </span>
          </Html>
        </group>
      )}
      <Html position={[1.15, -0.15, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span style={{ color: "#FFD84D", fontWeight: 800, fontSize: 13 }}>{angleLabel}</span>
      </Html>
    </group>
  );
}

/** CH₄ ở trạng thái tĩnh: tứ diện đều, góc H–C–H 109,5° — hình học lấy
 *  đúng từ phía chất tham gia của methaneMorph (4 đỉnh (±1,±1,±1)). */
function MethaneStructureScene({
  showLabels,
  angleLabel,
}: {
  showLabels: boolean;
  angleLabel: string;
}) {
  const c: Vec3 = [0, 0, 0];
  const hydrogens: Vec3[] = [
    [1, 1, 1],
    [1, -1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
  ].map(([x, y, z]) => {
    const n = 0.95 / Math.sqrt(3);
    return [x * n, y * n, z * n] as Vec3;
  });
  return (
    <group>
      <AtomBall symbol="C" position={c} showLabel={showLabels} />
      {hydrogens.map((h, i) => (
        <group key={i}>
          <AtomBall symbol="H" position={h} showLabel={showLabels} />
          <Bond from={c} to={h} />
        </group>
      ))}
      <Html position={[0, 1.35, 0]} center zIndexRange={[10, 0]} style={{ pointerEvents: "none" }}>
        <span style={{ color: "#FFD84D", fontWeight: 800, fontSize: 13 }}>{angleLabel}</span>
      </Html>
    </group>
  );
}

/** Nguyên tử thả tự do trong sandbox khi chưa khớp phản ứng. */
function IdleAtoms({
  counts,
  showLabels,
}: {
  counts: Record<string, number>;
  showLabels: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const atoms = useMemo(() => {
    const list: { symbol: string; pos: Vec3; phase: number }[] = [];
    const symbols = Object.keys(counts).filter((s) => counts[s] > 0);
    let idx = 0;
    for (const symbol of symbols) {
      for (let i = 0; i < counts[symbol]; i++) {
        const angle = idx * 2.39996; // góc vàng — rải đều kiểu hoa hướng dương
        const r = 0.55 * Math.sqrt(idx + 1);
        list.push({
          symbol,
          pos: [Math.cos(angle) * r, Math.sin(angle) * r * 0.72, ((idx % 3) - 1) * 0.35],
          phase: idx * 0.7,
        });
        idx++;
      }
    }
    return list.slice(0, 30);
  }, [counts]);

  useFrame((state) => {
    if (!group.current) return;
    group.current.children.forEach((child, i) => {
      const atom = atoms[i];
      if (!atom) return;
      child.position.y = atom.pos[1] + Math.sin(state.clock.elapsedTime * 0.9 + atom.phase) * 0.07;
    });
  });

  return (
    <group ref={group}>
      {atoms.map((atom, i) => (
        <group key={i} position={atom.pos}>
          <AtomBall symbol={atom.symbol} position={[0, 0, 0]} showLabel={showLabels} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Cảnh ghép phân tử (Build the Molecule — P2)                        */
/* ------------------------------------------------------------------ */

export interface BuildAtomView {
  id: number;
  symbol: string;
  position: Vec3;
  /** Số liên kết tối đa (sức chứa hoá trị) — để vẽ chấm hoá trị. */
  capacity: number;
  /** Tổng bậc liên kết đã dùng tại nguyên tử này. */
  used: number;
}

export interface BuildBondView {
  a: number;
  b: number;
  order: BondOrder;
}

/**
 * Workspace ghép phân tử: nguyên tử nằm trong mặt phẳng z của chính nó,
 * kéo để sắp xếp, chạm để chọn/nối (xử lý chạm ở component cha qua
 * onBuildAtomTap). Vị trí đích do cha quản; ở đây mỗi nhóm nguyên tử trượt
 * (lerp) về vị trí đích — nguyên tử đang bị kéo thì bám đích ngay lập tức
 * để liên kết không bị lệch khỏi đầu mút.
 */
function BuildScene({
  atoms,
  bonds,
  selectedId,
  refusedId,
  completed,
  badges,
  showLabels,
  onAtomTap,
  onAtomMove,
}: {
  atoms: BuildAtomView[];
  bonds: BuildBondView[];
  selectedId: number | null;
  refusedId: number | null;
  completed: boolean;
  badges: { atomId: number; text: string }[];
  showLabels: boolean;
  onAtomTap: (id: number) => void;
  onAtomMove: (id: number, position: Vec3) => void;
}) {
  const groupRefs = useRef(new Map<number, THREE.Group>());
  const targetsRef = useRef(new Map<number, Vec3>());
  targetsRef.current = new Map(atoms.map((a) => [a.id, a.position] as const));
  const dragRef = useRef<{ id: number; planeZ: number } | null>(null);
  const pendingPos = useRef<Vec3 | null>(null);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const invalidate = useThree((s) => s.invalidate);

  // Kéo nguyên tử: chiếu tia chuột/chạm lên mặt phẳng z của nguyên tử đó.
  useEffect(() => {
    const raycaster = new THREE.Raycaster();
    const onMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const rect = gl.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(ndc, camera);
      const { origin, direction } = raycaster.ray;
      if (Math.abs(direction.z) < 1e-6) return;
      const t = (drag.planeZ - origin.z) / direction.z;
      if (t < 0) return;
      const point = origin.clone().add(direction.clone().multiplyScalar(t));
      pendingPos.current = [
        THREE.MathUtils.clamp(point.x, -3.4, 3.4),
        THREE.MathUtils.clamp(point.y, -2.2, 2.2),
        drag.planeZ,
      ];
      // P2-7 demand: pointermove nằm ngoài Canvas nên phải tự xin
      // khung để useFrame tiêu thụ vị trí kéo mới.
      invalidate();
    };
    const onUp = () => {
      if (dragRef.current) {
        dragRef.current = null;
        pendingPos.current = null;
        if (controls) controls.enabled = true;
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [camera, gl, controls, invalidate]);

  useFrame((state, delta) => {
    if (dragRef.current && pendingPos.current) {
      onAtomMove(dragRef.current.id, pendingPos.current);
    }
    const k = 1 - Math.exp(-14 * delta);
    let settling = false;
    for (const atom of atoms) {
      const group = groupRefs.current.get(atom.id);
      const target = targetsRef.current.get(atom.id);
      if (!group || !target) continue;
      if (dragRef.current?.id === atom.id) {
        group.position.set(...target);
      } else {
        group.position.lerp(new THREE.Vector3(...target), k);
        if (group.position.distanceTo(new THREE.Vector3(...target)) > 0.001) {
          settling = true;
        }
      }
    }
    // P2-7 demand: nguyên tử còn đang trượt về đích (snap sau khi thả
    // hoặc thêm mới) thì xin khung tiếp theo.
    if (settling) state.invalidate();
  });

  const positionOf = (id: number): Vec3 =>
    targetsRef.current.get(id) ?? [0, 0, 0];

  // Vòng sáng vàng quanh cấu trúc khi hoàn thành (như mockup khung 3).
  const centroid = useMemo<Vec3>(() => {
    if (atoms.length === 0) return [0, 0, 0];
    const sum = atoms.reduce<Vec3>(
      (acc, a) => [acc[0] + a.position[0], acc[1] + a.position[1], acc[2] + a.position[2]],
      [0, 0, 0],
    );
    return [sum[0] / atoms.length, sum[1] / atoms.length, sum[2] / atoms.length];
  }, [atoms]);
  const glowRadius = useMemo(() => {
    if (atoms.length === 0) return 1;
    let max = 0;
    for (const a of atoms) {
      const d = Math.hypot(
        a.position[0] - centroid[0],
        a.position[1] - centroid[1],
        a.position[2] - centroid[2],
      );
      max = Math.max(max, d);
    }
    return max + radiusOf(atoms[0].symbol) + 0.45;
  }, [atoms, centroid]);

  return (
    <group>
      {bonds.map((bond) => (
        <Bond
          key={`${bond.a}-${bond.b}`}
          from={positionOf(bond.a)}
          to={positionOf(bond.b)}
          order={bond.order}
        />
      ))}
      {atoms.map((atom) => {
        const r = radiusOf(atom.symbol);
        const isSelected = atom.id === selectedId;
        const isRefused = atom.id === refusedId;
        const badge = badges.find((b) => b.atomId === atom.id);
        return (
          <group
            key={atom.id}
            ref={(g) => {
              if (g) groupRefs.current.set(atom.id, g);
              else groupRefs.current.delete(atom.id);
            }}
            position={atom.position}
          >
            <mesh
              onPointerDown={(e) => {
                e.stopPropagation();
                dragRef.current = { id: atom.id, planeZ: atom.position[2] };
                if (controls) controls.enabled = false;
              }}
              onClick={(e) => {
                e.stopPropagation();
                if (e.delta <= 6) onAtomTap(atom.id);
              }}
            >
              <sphereGeometry args={[r, 28, 28]} />
              <meshStandardMaterial color={colorOf(atom.symbol)} roughness={0.32} metalness={0.08} />
            </mesh>
            {showLabels && <SymbolLabel symbol={atom.symbol} position={[0, 0, 0]} />}
            {/* Chấm hoá trị quanh nguyên tử: vàng đặc = đã dùng, vòng nét = còn trống. */}
            {Array.from({ length: atom.capacity }, (_, i) => {
              const angle = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(atom.capacity, 1);
              const dotPos: Vec3 = [
                Math.cos(angle) * (r + 0.21),
                Math.sin(angle) * (r + 0.21),
                0,
              ];
              const filled = i < atom.used;
              return (
                <mesh key={i} position={dotPos}>
                  <sphereGeometry args={[0.055, 10, 10]} />
                  {filled ? (
                    <meshStandardMaterial color="#FFD84D" emissive="#8a6d00" roughness={0.35} />
                  ) : (
                    <meshStandardMaterial
                      color="#FFD84D"
                      wireframe
                      transparent
                      opacity={0.85}
                      roughness={0.35}
                    />
                  )}
                </mesh>
              );
            })}
            {isSelected && (
              <mesh>
                <torusGeometry args={[r + 0.14, 0.022, 10, 48]} />
                <meshBasicMaterial color="#22D3EE" />
              </mesh>
            )}
            {isRefused && (
              <mesh>
                <torusGeometry args={[r + 0.2, 0.028, 10, 48]} />
                <meshBasicMaterial color="#F87171" />
              </mesh>
            )}
            {showLabels && badge && (
              <Html
                position={[0, -(r + 0.5), 0]}
                center
                zIndexRange={[10, 0]}
                style={{ pointerEvents: "none" }}
              >
                <span
                  style={{
                    color: "#FFE9A8",
                    fontSize: 11,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                    background: "rgba(255,216,77,.13)",
                    border: "1px solid rgba(255,216,77,.55)",
                    padding: "3px 9px",
                    borderRadius: 999,
                  }}
                >
                  {badge.text}
                </span>
              </Html>
            )}
          </group>
        );
      })}
      {completed && atoms.length > 0 && (
        <mesh position={centroid}>
          <torusGeometry args={[glowRadius, 0.016, 8, 72]} />
          <meshBasicMaterial color="#FFD84D" transparent opacity={0.4} />
        </mesh>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  Sân khấu chính                                                     */
/* ------------------------------------------------------------------ */

export type StageSpec =
  | { kind: "empty" }
  | { kind: "lesson-atoms"; elements: [string, string]; highlightValence: boolean }
  | { kind: "lesson-bonding" }
  | { kind: "lesson-molecule" }
  | { kind: "lesson-equation"; runId: number }
  /** Bước hình thành liên kết (loop) / phương trình của các bài học
   *  ngoài nước: dùng lại nguyên cảnh của phản ứng trong sandbox. */
  | { kind: "lesson-reaction"; reactionId: ReactionId; runId: number; loop: boolean }
  /** Bước cấu trúc sản phẩm: cảnh sản phẩm đứng yên ở trạng thái cuối. */
  | { kind: "lesson-product"; reactionId: ReactionId }
  | { kind: "idle"; counts: Record<string, number> }
  | { kind: "reaction"; reactionId: ReactionId; runId: number }
  | {
      kind: "build";
      atoms: BuildAtomView[];
      bonds: BuildBondView[];
      selectedId: number | null;
      refusedId: number | null;
      completed: boolean;
      badges: { atomId: number; text: string }[];
    };

export function LabScene({
  stage,
  showElectrons,
  showLabels,
  reducedMotion,
  resetSignal,
  hbondLabel,
  latticeCaption,
  mgoLatticeCaption,
  electrolysisCaption,
  zincCaption,
  rustCaption,
  angleLabel,
  co2AngleLabel,
  nh3AngleLabel,
  ch4AngleLabel,
  lonePairLabel,
  onBuildAtomTap,
  onBuildAtomMove,
}: {
  stage: StageSpec;
  showElectrons: boolean;
  showLabels: boolean;
  reducedMotion: boolean;
  resetSignal: number;
  hbondLabel: string;
  latticeCaption: string;
  mgoLatticeCaption: string;
  electrolysisCaption: string;
  zincCaption: string;
  rustCaption: string;
  angleLabel: string;
  co2AngleLabel: string;
  nh3AngleLabel: string;
  ch4AngleLabel: string;
  lonePairLabel: string;
  onBuildAtomTap?: (id: number) => void;
  onBuildAtomMove?: (id: number, position: Vec3) => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const sceneGroupRef = useRef<THREE.Group>(null);
  const progressRef = useRef(0);
  // Cảnh cấu trúc sản phẩm (bước 4 bài học) luôn ở trạng thái cuối.
  const fullProgressRef = useRef(1);

  // Phản ứng mà cảnh hiện tại đang diễn — sandbox và các bước bài học
  // dùng chung một cảnh cho mỗi phản ứng để hai nơi không bao giờ lệch.
  const sceneReactionId: ReactionId | null =
    stage.kind === "reaction" ||
    stage.kind === "lesson-reaction" ||
    stage.kind === "lesson-product"
      ? stage.reactionId
      : null;

  // Mỗi lần đổi cảnh morph / bấm chạy lại: progress về 0 (hoặc 1 nếu reduced motion).
  const morphKey =
    stage.kind === "reaction"
      ? `reaction-${stage.reactionId}-${stage.runId}`
      : stage.kind === "lesson-reaction"
        ? `lesson-reaction-${stage.reactionId}-${stage.runId}`
        : stage.kind === "lesson-equation"
          ? `lesson-eq-${stage.runId}`
          : null;
  useEffect(() => {
    if (morphKey) progressRef.current = reducedMotion ? 1 : 0;
  }, [morphKey, reducedMotion]);

  // Khoá nhận diện cảnh cho rig khớp khung: đổi cảnh (kể cả thêm/bớt
  // nguyên tử ở sandbox) là rig đo lại hộp bao và khớp lại camera.
  const fitKey =
    stage.kind === "reaction"
      ? `reaction-${stage.reactionId}-${stage.runId}`
      : stage.kind === "lesson-reaction"
        ? `lesson-reaction-${stage.reactionId}-${stage.runId}`
        : stage.kind === "lesson-product"
          ? `lesson-product-${stage.reactionId}`
          : stage.kind === "lesson-atoms"
            ? `lesson-atoms-${stage.elements.join("-")}`
            : stage.kind === "lesson-equation"
              ? `lesson-eq-${stage.runId}`
              : stage.kind === "idle"
                ? `idle-${JSON.stringify(stage.counts)}`
                : stage.kind === "build"
                  ? // Cảnh build thay đổi theo từng thao tác của người học
                    // (thêm/bớt nguyên tử, nối liên kết, snap khi hoàn thành)
                    // — khoá phải đổi theo để rig khớp lại khung, như idle.
                    `build-${stage.atoms.map((a) => a.id).join(",")}-${stage.bonds
                      .map((b) => `${b.a}:${b.b}:${b.order}`)
                      .join(",")}`
                  : stage.kind;
  const isMorphStage =
    stage.kind === "reaction" ||
    stage.kind === "lesson-equation" ||
    stage.kind === "lesson-reaction";
  // Chú thích dạng Html (không có hình học nên Box3 không thấy) treo dưới
  // cảnh muối/MgO/gỉ/điện phân/kẽm — điểm neo cộng thêm vào hộp bao để chú thích không bị
  // khung khớp cắt mất. Áp cho cả sandbox lẫn các bước bài học diễn
  // cùng cảnh đó, để khung hình không nhảy giữa các bước.
  const extraFitPoints: Vec3[] =
    sceneReactionId === "salt" || sceneReactionId === "magnesium"
      ? [[0.4, -1.85, 0]]
      : sceneReactionId === "rust"
        ? [[0, -1.85, 0]]
        : sceneReactionId === "electrolysis" || sceneReactionId === "zinc-acid"
          ? [[0, -2.15, 0]]
          : [];

  // Dữ kiện morph của cảnh hiện tại (null nếu cảnh không phải morph)
  // và hộp đường đi tương ứng — tính một lần cho mỗi cảnh để rig khớp
  // khung phủ toàn bộ hoạt cảnh ngay từ khung hình đầu. Bước cấu trúc
  // sản phẩm của điện phân/kẽm dùng chính cảnh morph ở trạng thái cuối;
  // CO₂/NH₃/metan có cảnh cấu trúc riêng nên không cần morph ở bước đó.
  const morph = useMemo(() => {
    if (stage.kind === "lesson-equation") return waterEquationMorph();
    if (!sceneReactionId) return null;
    if (
      stage.kind === "lesson-product" &&
      sceneReactionId !== "electrolysis" &&
      sceneReactionId !== "zinc-acid"
    ) {
      return null;
    }
    // Các bước bài học dùng bố cục rải chiều sâu (camera tự xoay suốt
    // bài học nên bố cục phẳng của sandbox sẽ chiếu chồng ở phương vị
    // ngang); sandbox giữ nguyên bố cục đã kiểm chứng ở phương vị nhà.
    const lesson =
      stage.kind === "lesson-reaction" || stage.kind === "lesson-product";
    if (sceneReactionId === "water") return waterMorph();
    if (sceneReactionId === "carbon-dioxide") return co2Morph(lesson);
    if (sceneReactionId === "ammonia") return ammoniaMorph(lesson);
    if (sceneReactionId === "methane-combustion") return methaneMorph(lesson);
    if (sceneReactionId === "electrolysis") return electrolysisMorph(lesson);
    if (sceneReactionId === "zinc-acid") return zincAcidMorph(lesson);
    return null;
  }, [stage, sceneReactionId]);
  const pathBox = useMemo(() => {
    if (morph) return morphPathBox(morph.atoms);
    if (sceneReactionId === "salt") return ionicPathBox(SALT_CONFIG);
    if (sceneReactionId === "magnesium") return ionicPathBox(MGO_CONFIG);
    if (sceneReactionId === "rust") return rustPathBox();
    return null;
  }, [morph, sceneReactionId]);

  const firstAtom =
    stage.kind === "lesson-atoms"
      ? ELEMENT_BY_SYMBOL.get(stage.elements[0])
      : undefined;
  const secondAtom =
    stage.kind === "lesson-atoms"
      ? ELEMENT_BY_SYMBOL.get(stage.elements[1])
      : undefined;
  // Vị trí hai nguyên tử nhân vật ở bước 1–2: bài nước giữ nguyên bố cục
  // gốc; các bài khác giãn theo bán kính lớp electron ngoài cùng để
  // nguyên tử lớn (Fe, Zn — 4 lớp) không chồng lớp electron lên nhau.
  const atomPositions: [Vec3, Vec3] =
    firstAtom && secondAtom
      ? firstAtom.symbol === "O" && secondAtom.symbol === "H"
        ? [
            [-1.35, 0, 0],
            [1.65, 0.35, 0],
          ]
        : (() => {
            const extent = (el: ChemElement) =>
              0.34 + el.number * 0.012 + 0.34 + (el.shells.length - 1) * 0.3 + 0.06;
            const e1 = extent(firstAtom);
            const e2 = extent(secondAtom);
            const total = e1 + e2 + 0.7;
            return [
              [-total / 2 + e1, 0, 0],
              [total / 2 - e2, 0.35, 0],
            ] as [Vec3, Vec3];
          })()
      : [
          [-1.35, 0, 0],
          [1.65, 0.35, 0],
        ];

  return (
    <SceneErrorBoundary name="reaction-lab">
      <Canvas
        /* P2-7: demand khi cảnh thật sự tĩnh — reduced motion (không
           tự xoay, morph đứng ở trạng thái cuối) hoặc chế độ Build
           (không tự xoay; kéo/snap tự invalidate, xem BuildScene).
           Các cảnh còn lại có hoạt cảnh liên tục nên always. */
        frameloop={reducedMotion || stage.kind === "build" ? "demand" : "always"}
        camera={{ position: [0, 0.7, 7.4], fov: 40 }}
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <InvalidateOnRender />
        <ambientLight intensity={0.75} />
        <directionalLight position={[5, 6, 4]} intensity={1.6} />
        <directionalLight position={[-4, -2, -3]} intensity={0.35} color="#7DD3FC" />
        <ProgressDriver
          progressRef={progressRef}
          active={morphKey !== null}
          loop={
            stage.kind === "lesson-reaction" && stage.loop && !reducedMotion
          }
        />
        <group ref={sceneGroupRef}>
          {stage.kind === "lesson-atoms" && firstAtom && secondAtom && (
            <group>
              <AtomFigure
                element={firstAtom}
                position={atomPositions[0]}
                highlightValence={stage.highlightValence}
                showElectrons={showElectrons}
                showLabel={showLabels}
                reducedMotion={reducedMotion}
              />
              <AtomFigure
                element={secondAtom}
                position={atomPositions[1]}
                highlightValence={stage.highlightValence}
                showElectrons={showElectrons}
                showLabel={showLabels}
                reducedMotion={reducedMotion}
              />
            </group>
          )}
          {stage.kind === "lesson-bonding" && (
            <LessonBondingScene
              showElectrons={showElectrons}
              showLabels={showLabels}
              reducedMotion={reducedMotion}
            />
          )}
          {stage.kind === "lesson-molecule" && (
            <LessonMoleculeScene
              showLabels={showLabels}
              hbondLabel={hbondLabel}
              angleLabel={angleLabel}
            />
          )}
          {morph && (
            <MorphScene
              {...morph}
              progressRef={
                stage.kind === "lesson-product" ? fullProgressRef : progressRef
              }
              showElectrons={showElectrons}
              showLabels={showLabels}
            />
          )}
          {stage.kind === "idle" && <IdleAtoms counts={stage.counts} showLabels={showLabels} />}
          {(sceneReactionId === "salt" || sceneReactionId === "magnesium") && (
            <IonicLatticeScene
              config={sceneReactionId === "salt" ? SALT_CONFIG : MGO_CONFIG}
              progressRef={
                stage.kind === "lesson-product" ? fullProgressRef : progressRef
              }
              showElectrons={showElectrons}
              showLabels={showLabels}
              latticeCaption={
                sceneReactionId === "salt" ? latticeCaption : mgoLatticeCaption
              }
            />
          )}
          {/* Chú thích trung thực dưới cảnh điện phân / kẽm + axit: Html
              không có hình học nên điểm neo đã cộng vào extraFitPoints. */}
          {(sceneReactionId === "electrolysis" ||
            sceneReactionId === "zinc-acid") && (
            <Html
              position={[0, -1.9, 0]}
              center
              zIndexRange={[10, 0]}
              style={{ pointerEvents: "none" }}
            >
              <span
                style={{
                  color:
                    sceneReactionId === "electrolysis" ? "#A5F3FC" : "#FDE68A",
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  background: "rgba(4,8,20,.75)",
                  padding: "4px 10px",
                  borderRadius: 999,
                }}
              >
                {sceneReactionId === "electrolysis"
                  ? electrolysisCaption
                  : zincCaption}
              </span>
            </Html>
          )}
          {sceneReactionId === "rust" && (
            <RustScene
              progressRef={
                stage.kind === "lesson-product" ? fullProgressRef : progressRef
              }
              showLabels={showLabels}
              rustCaption={rustCaption}
            />
          )}
          {stage.kind === "lesson-product" &&
            stage.reactionId === "carbon-dioxide" && (
              <CO2ProductScene showLabels={showLabels} angleLabel={co2AngleLabel} />
            )}
          {stage.kind === "lesson-product" && stage.reactionId === "ammonia" && (
            <NH3ProductScene
              showElectrons={showElectrons}
              showLabels={showLabels}
              angleLabel={nh3AngleLabel}
              lonePairLabel={lonePairLabel}
            />
          )}
          {stage.kind === "lesson-product" &&
            stage.reactionId === "methane-combustion" && (
              <MethaneStructureScene
                showLabels={showLabels}
                angleLabel={ch4AngleLabel}
              />
            )}
          {stage.kind === "build" && (
            <BuildScene
              atoms={stage.atoms}
              bonds={stage.bonds}
              selectedId={stage.selectedId}
              refusedId={stage.refusedId}
              completed={stage.completed}
              badges={stage.badges}
              showLabels={showLabels}
              onAtomTap={onBuildAtomTap ?? (() => {})}
              onAtomMove={onBuildAtomMove ?? (() => {})}
            />
          )}
        </group>
        <SceneFitRig
          sceneRef={sceneGroupRef}
          controlsRef={controlsRef}
          fitKey={fitKey}
          isMorph={isMorphStage}
          progressRef={progressRef}
          resetSignal={resetSignal}
          extraPoints={extraFitPoints}
          pathBox={pathBox}
        />
        <OrbitControls
          ref={controlsRef}
          enablePan={false}
          minDistance={4}
          maxDistance={11}
          autoRotate={!reducedMotion && stage.kind !== "build"}
          autoRotateSpeed={0.55}
          makeDefault
        />
      </Canvas>
    </SceneErrorBoundary>
  );
}

/** Hướng camera "nhà" ban đầu của Lab — nút Đặt lại gốc quay về đây. */
const HOME_DIR = new THREE.Vector3(0, 0.7, 7.4).normalize();

/**
 * Rig khớp khung theo hộp bao THẬT của cảnh đang hiện.
 *
 * Trước đây camera đứng cố định ở [0, 0.7, 7.4] với maxDistance 11 — cự
 * ly đó chỉ vừa một phân tử đơn; cảnh hai phân tử (2H₂O) hay đầu morph
 * phía chất tham gia rộng hơn khung ở hầu hết tỉ lệ canvas nên mô hình
 * bị cắt hai mép (chủ sở hữu báo 2026-12-09). Rig này, theo đúng mẫu
 * CameraRig của model-viewer:
 *
 * - Đo `Box3` trực tiếp trên nhóm cảnh, gộp liên tục suốt hoạt cảnh
 *   morph → hộp hợp nhất phủ cả phía chất tham gia lẫn sản phẩm (vị trí
 *   nội suy luôn nằm giữa hai đầu mút nên hộp hai đầu phủ mọi trạng
 *   thái trung gian).
 * - Với cảnh morph, hộp hợp nhất được MỒI sẵn bằng hộp đường đi tính
 *   từ dữ kiện cảnh (`morphPathBox`/`ionicPathBox`/`rustPathBox`) —
 *   bản đầu của rig chỉ áp fit của khung hình đầu (phía chất tham
 *   gia) rồi chờ morph xong mới áp hộp hợp nhất, nên suốt ~3,4s morph
 *   các cực trị chỉ xuất hiện muộn (đỉnh phía sản phẩm, đỉnh cung
 *   electron, mạng tinh thể) nằm ngoài khung đã khớp và mô hình bị
 *   cắt giữa hoạt cảnh (báo 2026-12-09). Nay fit có hiệu lực từ khung
 *   hình đầu tiên cho toàn bộ đường đi.
 * - `applyFit` đẩy camera ra ngay (snap theo hướng nhìn) nếu nó đang
 *   gần hơn cự ly khớp, và một sàn cự ly được ép MỖI khung hình theo
 *   hộp đã khớp ở hướng nhìn hiện tại — đường bay lerp cắt cung và
 *   autoRotate không còn đường nào kéo camera vào vùng bị cắt giữa
 *   hai lần áp fit.
 * - Khớp lại khi cảnh yên (morph xong / cảnh tĩnh sau ~0,4s) bằng hộp
 *   hợp nhất đã đo (phòng khi hình học thật vượt hộp đường đi), và
 *   khớp lại khi canvas đổi kích thước.
 * - Khoảng cách lấy từ `orbitFitDistance` — max trên 12 phương vị — để
 *   khung giữ đúng trong lúc autoRotate xoay qua mọi góc, không chỉ ở
 *   hướng nhìn lúc tính.
 * - Người dùng kéo/xoay là rig thả tay ngay (sự kiện "start" của
 *   OrbitControls); nút Đặt lại gốc bay về khung nhà đã khớp thay vì
 *   vị trí cứng cũ.
 */
function SceneFitRig({
  sceneRef,
  controlsRef,
  fitKey,
  isMorph,
  progressRef,
  resetSignal,
  extraPoints,
  pathBox,
}: {
  sceneRef: React.RefObject<THREE.Group | null>;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  fitKey: string;
  isMorph: boolean;
  progressRef: React.MutableRefObject<number>;
  resetSignal: number;
  extraPoints: Vec3[];
  /** Hộp đường đi tính sẵn từ dữ kiện cảnh morph (null với cảnh tĩnh). */
  pathBox: THREE.Box3 | null;
}) {
  const { camera, size } = useThree();
  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(
    null,
  );
  const unionBox = useRef<THREE.Box3 | null>(null);
  const lastBox = useRef<THREE.Box3 | null>(null);
  /** Hộp của lần áp fit gần nhất — căn cứ cho sàn cự ly mỗi khung. */
  const fittedBox = useRef<THREE.Box3 | null>(null);
  const tmpBox = useRef(new THREE.Box3());
  const seenKey = useRef<string | null>(null);
  const stageStart = useRef(0);
  const initialFit = useRef(false);
  const settled = useRef(false);
  const userDrove = useRef(false);
  const attachedTo = useRef<OrbitControlsImpl | null>(null);
  const lastSize = useRef<{ w: number; h: number } | null>(null);
  const lastReset = useRef(resetSignal);

  const currentDir = (): THREE.Vector3 => {
    const target = controlsRef.current?.target ?? new THREE.Vector3();
    const dir = camera.position.clone().sub(target);
    return dir.lengthSq() > 1e-6 ? dir.normalize() : HOME_DIR.clone();
  };

  const applyFit = (box: THREE.Box3, dir: THREE.Vector3) => {
    const center = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    if (sz.lengthSq() === 0) return;
    const fovDeg = (camera as THREE.PerspectiveCamera).fov ?? 40;
    const aspect = size.width / Math.max(size.height, 1);
    const dist = orbitFitDistance({
      size: sz,
      center,
      pivot: center,
      dir,
      fovDeg,
      aspect,
      margin: 1.12,
    });
    fittedBox.current = box.clone();
    goal.current = {
      pos: center.clone().add(dir.clone().multiplyScalar(dist)),
      target: center,
    };
    // Không bao giờ để camera ở gần hơn cự ly vừa khớp: nếu nó đang
    // gần hơn (vừa đổi cảnh từ một khung hình nhỏ, hoặc hộp vừa lớn
    // lên), đẩy thẳng ra theo hướng nhìn hiện tại ngay trong lần áp
    // fit này. Chỉ lerp thì đường bay cắt cung sẽ đi qua vùng bị cắt
    // suốt gần một giây đầu của hoạt cảnh.
    const rel = camera.position.clone().sub(center);
    const relLen = rel.length();
    if (relLen > 1e-6 && relLen < dist) {
      camera.position.copy(center).add(rel.setLength(dist));
    }
    // Trần zoom-out phải nới theo cự ly khớp — trần cứng 11 cũ thấp hơn
    // cự ly cần cho cảnh rộng ở khung hẹp, controls sẽ tự kẹp camera
    // lại vào vùng bị cắt.
    const ctrl = controlsRef.current;
    if (ctrl) {
      ctrl.maxDistance = Math.max(11, dist * 1.5);
      ctrl.minDistance = Math.min(4, Math.max(1.2, dist * 0.35));
    }
  };

  useFrame((state, delta) => {
    const ctrl = controlsRef.current;
    // Người dùng bắt đầu kéo là rig thả tay ngay (mẫu model-viewer).
    if (ctrl && attachedTo.current !== ctrl) {
      attachedTo.current = ctrl;
      ctrl.addEventListener("start", () => {
        userDrove.current = true;
        goal.current = null;
      });
    }

    if (seenKey.current !== fitKey) {
      seenKey.current = fitKey;
      unionBox.current = null;
      lastBox.current = null;
      fittedBox.current = null;
      initialFit.current = false;
      settled.current = false;
      userDrove.current = false;
      stageStart.current = state.clock.elapsedTime;
      // Cảnh morph: mồi hộp hợp nhất bằng hộp đường đi và khớp khung
      // NGAY — không chờ đo được trạng thái cuối của hoạt cảnh.
      if (pathBox) {
        unionBox.current = pathBox.clone();
        for (const p of extraPoints) {
          unionBox.current.expandByPoint(new THREE.Vector3(...p));
        }
        initialFit.current = true;
        applyFit(unionBox.current, currentDir());
      }
    }

    const group = sceneRef.current;
    if (group && !settled.current && !userDrove.current) {
      tmpBox.current.setFromObject(group);
      if (!tmpBox.current.isEmpty()) {
        if (!unionBox.current) {
          unionBox.current = tmpBox.current.clone();
          for (const p of extraPoints) {
            unionBox.current.expandByPoint(new THREE.Vector3(...p));
          }
          if (!initialFit.current) {
            initialFit.current = true;
            applyFit(unionBox.current, currentDir());
          }
        } else {
          unionBox.current.union(tmpBox.current);
        }
        // Hình học thật vượt hộp đã khớp (trạng thái giữa morph nhô
        // ra ngoài hộp đường đi dự tính, hình học hiện muộn…) → khớp
        // lại ngay giữa hoạt cảnh thay vì chờ tới khi cảnh yên.
        if (
          fittedBox.current &&
          !fittedBox.current.containsBox(unionBox.current)
        ) {
          applyFit(unionBox.current, currentDir());
        }
        const elapsed = state.clock.elapsedTime - stageStart.current;
        const morphDone = !isMorph || progressRef.current >= 1;
        if ((morphDone && elapsed > 0.4) || elapsed > 4.5) {
          settled.current = true;
          lastBox.current = unionBox.current.clone();
          applyFit(unionBox.current, currentDir());
        }
      }
    }

    // Canvas đổi kích thước (xoay máy, đổi chế độ làm cột trái co lại…)
    // → khớp lại theo hộp đã đo ở tỉ lệ khung mới.
    if (!lastSize.current) {
      lastSize.current = { w: size.width, h: size.height };
    } else if (
      size.width !== lastSize.current.w ||
      size.height !== lastSize.current.h
    ) {
      lastSize.current = { w: size.width, h: size.height };
      const box = lastBox.current ?? unionBox.current;
      if (box && !userDrove.current) applyFit(box, currentDir());
    }

    // Đặt lại gốc: bay về khung nhà ĐÃ KHỚP của cảnh hiện tại.
    if (resetSignal !== lastReset.current) {
      lastReset.current = resetSignal;
      const box = lastBox.current ?? unionBox.current;
      if (box) {
        userDrove.current = false;
        applyFit(box, HOME_DIR.clone());
      }
    }

    if (ctrl && goal.current) {
      const k = 1 - Math.exp(-delta * 3.2);
      camera.position.lerp(goal.current.pos, k);
      ctrl.target.lerp(goal.current.target, k);
      ctrl.update();
      if (camera.position.distanceTo(goal.current.pos) < 0.03) {
        goal.current = null;
      }
    }

    // P2-7 demand: rig còn đang đo hộp/khớp khung hoặc bay tới đích
    // thì xin khung tiếp theo; yên hẳn mới để Canvas ngủ.
    if (
      goal.current ||
      (!settled.current &&
        !userDrove.current &&
        state.clock.elapsedTime - stageStart.current < 5)
    ) {
      state.invalidate();
    }

    // Sàn cự ly mỗi khung hình: hướng nhìn đổi liên tục (autoRotate)
    // và đường lerp cắt cung đều có thể kéo camera vào trong vùng bị
    // cắt giữa hai lần áp fit — ép cự ly tối thiểu theo hộp đã khớp
    // ở hướng nhìn hiện tại. Người dùng đã tự lái (userDrove) thì rig
    // không can thiệp, như mọi hành vi còn lại của rig.
    if (ctrl && fittedBox.current && !userDrove.current) {
      const target = ctrl.target;
      const rel = camera.position.clone().sub(target);
      const dNow = rel.length();
      if (dNow > 1e-6) {
        const fb = fittedBox.current;
        const need = orbitFitDistance({
          size: fb.getSize(new THREE.Vector3()),
          center: fb.getCenter(new THREE.Vector3()),
          pivot: target,
          dir: rel.normalize(),
          fovDeg: (camera as THREE.PerspectiveCamera).fov ?? 40,
          aspect: size.width / Math.max(size.height, 1),
          margin: 1.12,
        });
        if (dNow < need - 1e-4) {
          camera.position.copy(target).add(rel.multiplyScalar(need));
        }
      }
    }
  });

  return null;
}

/**
 * Đẩy progress của cảnh morph từ 0 → 1 trong ~3,4 giây. Ở bước hình
 * thành liên kết của bài học (loop), cảnh chạy vòng lặp như cảnh liên
 * kết của bài nước: 3,4s hoạt cảnh + 1,4s giữ trạng thái cuối rồi lặp
 * — người học xem lại được khoảnh khắc liên kết hình thành mà không
 * cần nút chạy lại. Reduced motion thì loop bị tắt ở phía gọi và
 * progress đứng ở 1.
 */
function ProgressDriver({
  progressRef,
  active,
  loop = false,
}: {
  progressRef: React.MutableRefObject<number>;
  active: boolean;
  loop?: boolean;
}) {
  const cycleRef = useRef(0);
  const wasLooping = useRef(false);
  useFrame((_, delta) => {
    if (!active) return;
    // Vào bước vòng lặp là chu kỳ bắt đầu lại từ đầu cảnh.
    if (loop && !wasLooping.current) cycleRef.current = 0;
    wasLooping.current = loop;
    if (!loop) {
      if (progressRef.current < 1) {
        progressRef.current = Math.min(1, progressRef.current + delta / 3.4);
      }
      return;
    }
    cycleRef.current = (cycleRef.current + delta) % 4.8;
    progressRef.current = Math.min(cycleRef.current / 3.4, 1);
  });
  return null;
}
