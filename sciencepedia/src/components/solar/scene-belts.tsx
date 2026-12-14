"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";

import {
  ASTEROID_BELT,

  beltRadii,
  KUIPER_BELT,
  kuiperRadii,
  OORT_CLOUD,

} from "@/lib/solar-data";
import {
  BASE_TIME_RATE,
  smoothDelta,
  type SceneSettings,
} from "./scene-shared";

/**
 * Vành đai tiểu hành tinh, giữa Sao Hoả và Sao Mộc.
 *
 * Vẽ bằng điểm chứ không bằng một vòng đặc: vành đai thật là những vật thể
 * rời rạc cách nhau hàng trăm nghìn kilômét, và một vòng liền mạch sẽ dạy sai
 * đúng cái điều dễ hiểu sai nhất về nó — phim ảnh hay vẽ nó dày đặc tới mức
 * phải lách qua.
 *
 * Ba chi tiết được giữ đúng:
 *
 * 1. **Khe Kirkwood.** Mật độ bị khoét ở những bán kính cộng hưởng với Sao
 *    Mộc. Đây là thứ đáng nhớ nhất về vành đai, và nó miễn phí về mặt vẽ.
 * 2. **Dày theo phương đứng.** Vành đai không phẳng như tờ giấy; quỹ đạo
 *    nghiêng tới hơn 20°, nên các điểm được rắc lệch khỏi mặt phẳng hoàng đạo.
 * 3. **Quay chậm hơn hành tinh trong.** Càng xa Mặt Trời càng chậm, nên vành
 *    đai quay chậm hơn Sao Hoả và nhanh hơn Sao Mộc.
 */
export function AsteroidBelt({
  settings,
  locale,
  lowPower,
}: {
  settings: SceneSettings;
  locale: string;
  lowPower: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const [inner, outer] = beltRadii(settings.realScale);
  const count = lowPower ? 1100 : 2600;

  const geometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const base = new THREE.Color(ASTEROID_BELT.color);
    const span = ASTEROID_BELT.outerAu - ASTEROID_BELT.innerAu;

    // Bác bỏ theo mật độ: gieo ngẫu nhiên rồi loại điểm rơi vào khe Kirkwood.
    const keep = (au: number) => {
      for (const gap of ASTEROID_BELT.kirkwoodGaps) {
        const d = Math.abs(au - gap.au) / gap.width;
        if (d < 1 && Math.random() > d * d * 0.55) return false;
      }
      return true;
    };

    let guard = 0;
    while (positions.length < count * 3 && guard < count * 40) {
      guard += 1;
      const au = ASTEROID_BELT.innerAu + Math.random() * span;
      if (!keep(au)) continue;

      const t = (au - ASTEROID_BELT.innerAu) / span;
      const radius = inner + t * (outer - inner);
      const angle = Math.random() * Math.PI * 2;
      // Dày theo phương đứng, tỉ lệ với bán kính — vành đai là cái đĩa dày.
      const y = (Math.random() + Math.random() - 1) * (outer - inner) * 0.16;

      positions.push(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );
      const dim = 0.55 + Math.random() * 0.65;
      colors.push(base.r * dim, base.g * dim, base.b * dim);
    }

    const buffer = new THREE.BufferGeometry();
    buffer.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    buffer.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return buffer;
  }, [inner, outer, count]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame((state, delta) => {
    if (!group.current || !settings.playing) return;
    group.current.rotation.y +=
      smoothDelta(delta, state.clock.elapsedTime) *
      0.045 *
      settings.speed *
      BASE_TIME_RATE;
  });

  return (
    <group ref={group}>
      <points geometry={geometry}>
        <pointsMaterial
          size={settings.realScale ? 0.16 : 0.12}
          vertexColors
          sizeAttenuation
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </points>

      {settings.showLabels && (
        <Html
          position={[0, 0, outer + (outer - inner) * 0.42]}
          center
          distanceFactor={22}
          occlude={false}
          wrapperClass="pointer-events-none"
        >
          <span className="rounded-full bg-black/65 px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-white">
            {locale === "en" ? ASTEROID_BELT.nameEn : ASTEROID_BELT.name}
          </span>
        </Html>
      )}
    </group>
  );
}


/**
 * Vành đai Kuiper.
 *
 * Thiếu nó thì mô hình dạy rằng Hệ Mặt Trời kết thúc ở Sao Hải Vương. Sao Hải
 * Vương chỉ là hành tinh ngoài cùng, không phải mép ngoài — ngoài quỹ đạo nó
 * còn một vành vật thể băng giá rộng 20 AU, và Sao Diêm Vương nằm trong đó.
 *
 * Mật độ dồn về vùng cộng hưởng 2:3 ở 39,4 AU, nơi Sao Hải Vương khoá các
 * "plutino" lại. Vành đai Kuiper dẹt hơn vành đai tiểu hành tinh nhiều nhưng
 * độ nghiêng quỹ đạo lại tản rộng hơn, nên bề dày theo phương đứng ở đây lớn
 * hơn tỉ lệ với bề rộng.
 */
export function KuiperBelt({
  settings,
  locale,
  lowPower,
}: {
  settings: SceneSettings;
  locale: string;
  lowPower: boolean;
}) {
  const [inner, outer] = kuiperRadii(settings.realScale);
  const count = lowPower ? 900 : 2200;

  const geometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    const base = new THREE.Color(KUIPER_BELT.color);
    const span = KUIPER_BELT.outerAu - KUIPER_BELT.innerAu;

    for (let i = 0; i < count; i += 1) {
      /*
       * Một phần ba số vật thể dồn quanh cộng hưởng 2:3, phần còn lại rải
       * đều. Rải đều hết thì vành trông như một cái đĩa trơn, mà điều đáng
       * nói nhất về vành đai Kuiper là nó có cấu trúc.
       */
      const au =
        Math.random() < 0.34
          ? KUIPER_BELT.resonanceAu + (Math.random() + Math.random() - 1) * 1.6
          : KUIPER_BELT.innerAu + Math.random() * span;

      const t = (au - KUIPER_BELT.innerAu) / span;
      const radius = inner + t * (outer - inner);
      const angle = Math.random() * Math.PI * 2;
      const y = (Math.random() + Math.random() - 1) * (outer - inner) * 0.22;

      positions.push(
        Math.cos(angle) * radius,
        y,
        Math.sin(angle) * radius,
      );
      const dim = 0.45 + Math.random() * 0.55;
      colors.push(base.r * dim, base.g * dim, base.b * dim);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, [inner, outer, count]);

  return (
    <group>
      <points geometry={geometry}>
        <pointsMaterial
          size={settings.realScale ? 0.2 : 0.15}
          sizeAttenuation
          vertexColors
          transparent
          opacity={0.75}
          depthWrite={false}
        />
      </points>

      {settings.showLabels && (
        <Html
          position={[0, 0, outer * 1.04]}
          center
          distanceFactor={60}
          zIndexRange={[6, 0]}
        >
          <span className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] whitespace-nowrap text-slate-300">
            {locale === "en" ? KUIPER_BELT.nameEn : KUIPER_BELT.name}
          </span>
        </Html>
      )}
    </group>
  );
}

/**
 * Đám mây Oort — vỏ cầu theo sơ đồ, KHÔNG theo tỉ lệ.
 *
 * Đây là chỗ duy nhất trong cảnh mà tỉ lệ bị phá vỡ có chủ ý. Rìa trong của
 * đám mây Oort ở khoảng 2.000 AU; ngay cả với phép nén căn bậc hai nó đã rơi
 * ra 500 đơn vị cảnh, và rìa ngoài 100.000 AU thì ra 3.540 — xa gấp 45 lần
 * vành đai Kuiper, đủ để mọi thứ còn lại co về một chấm.
 *
 * Nên nó được vẽ như một vỏ mờ ngay ngoài vành đai Kuiper, và nhãn phải nói
 * đúng khoảng cách thật. Một sơ đồ có ghi chú thì trung thực; một sơ đồ không
 * ghi chú mới là nói dối.
 */
export function OortShell({
  settings,
  locale,
}: {
  settings: SceneSettings;
  locale: string;
}) {
  const [, kuiperOuter] = kuiperRadii(settings.realScale);
  const radius = kuiperOuter * 1.22;

  return (
    <group>
      <mesh>
        <sphereGeometry args={[radius, 24, 16]} />
        <meshBasicMaterial
          color={OORT_CLOUD.color}
          wireframe
          transparent
          opacity={0.07}
          depthWrite={false}
        />
      </mesh>

      {settings.showLabels && (
        <Html
          position={[0, radius * 0.62, 0]}
          center
          distanceFactor={60}
          zIndexRange={[6, 0]}
        >
          <span className="rounded-full bg-slate-900/70 px-2 py-0.5 text-[10px] whitespace-nowrap text-slate-300">
            {locale === "en" ? OORT_CLOUD.nameEn : OORT_CLOUD.name} ·{" "}
            {OORT_CLOUD.innerAu.toLocaleString(locale)}–
            {OORT_CLOUD.outerAu.toLocaleString(locale)} AU
          </span>
        </Html>
      )}
    </group>
  );
}

