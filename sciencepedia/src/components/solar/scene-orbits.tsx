"use client";

import { useMemo } from "react";
import * as THREE from "three";


/** Điểm trên quỹ đạo tại góc `angle`, đã tính lệch tâm và nghiêng. */
export function orbitPoint(
  semiMajor: number,
  eccentricity: number,
  inclinationRad: number,
  angle: number,
): THREE.Vector3 {
  const semiMinor = semiMajor * Math.sqrt(1 - eccentricity * eccentricity);
  // Dịch theo trục lớn để tiêu điểm — chỗ Mặt Trời đứng — về gốc toạ độ
  const focus = semiMajor * eccentricity;

  const x = Math.cos(angle) * semiMajor - focus;
  const z = Math.sin(angle) * semiMinor;

  // Xoay quanh trục x: mặt phẳng quỹ đạo nghiêng so với mặt phẳng hoàng đạo
  return new THREE.Vector3(
    x,
    -z * Math.sin(inclinationRad),
    z * Math.cos(inclinationRad),
  );
}

/**
 * Vành quỹ đạo, vẽ bằng ống mảnh chạy dọc đường elip.
 *
 * Dùng `TubeGeometry` chứ không `<line>` vì cùng lý do đã ghi ở quỹ đạo Mặt
 * Trời quanh Ngân Hà: WebGL ghim `linewidth` ở 1 pixel trên gần hết trình
 * duyệt, nên đường kẻ không dày lên khi phóng to và biến mất khi thu nhỏ.
 */
export function OrbitPath({
  semiMajor,
  eccentricity,
  inclinationDeg,
  color = "#94a3b8",
  opacity = 0.25,
}: {
  semiMajor: number;
  eccentricity: number;
  inclinationDeg: number;
  color?: string;
  opacity?: number;
}) {
  const geometry = useMemo(() => {
    const inclination = THREE.MathUtils.degToRad(inclinationDeg);
    const points: THREE.Vector3[] = [];
    for (let i = 0; i < 240; i += 1) {
      points.push(
        orbitPoint(
          semiMajor,
          eccentricity,
          inclination,
          (i / 240) * Math.PI * 2,
        ),
      );
    }
    const curve = new THREE.CatmullRomCurve3(points, true, "centripetal");
    // Bề rộng tỉ lệ với bán kính: quỹ đạo ngoài xa hơn nên trông mảnh hơn nếu
    // mọi vành cùng một bề rộng tuyệt đối.
    return new THREE.TubeGeometry(
      curve,
      240,
      Math.max(0.012, semiMajor * 0.0016),
      6,
      true,
    );
  }, [semiMajor, eccentricity, inclinationDeg]);

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
      />
    </mesh>
  );
}

/**
 * Mặt phẳng hoàng đạo — mặt phẳng quỹ đạo Trái Đất, mốc để đo mọi độ nghiêng.
 *
 * Vẽ bằng vài vòng tròn đồng tâm chứ không phải một mặt đĩa trong suốt: đĩa
 * trong suốt cộng dồn qua nhiều lớp sẽ thành một màn sữa che mất chính các
 * hành tinh, còn vòng tròn thì để lộ mọi thứ bên trong nó.
 */
export function EclipticPlane({ radius }: { radius: number }) {
  const rings = useMemo(
    () => [0.25, 0.5, 0.75, 1].map((k) => radius * k),
    [radius],
  );

  return (
    <group>
      {rings.map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r - 0.03, r + 0.03, 128]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}

