"use client";

/**
 * Cảnh 3D synapse — thay hoạt hình SVG phẳng (mockup 2026-12-17)
 * bằng môi trường vi mô điện ảnh theo brief Linh 2026-12-18, cùng
 * chuẩn hình ảnh Hệ Mặt Trời: màng hữu cơ mờ xuyên sáng, ánh sáng
 * mềm + rim light, hạt instanced (túi chứa, chất dẫn truyền, Ca²⁺,
 * ion sau synapse), camera bay theo từng giai đoạn nhưng người xem
 * luôn giành quyền điều khiển được.
 *
 * Toàn bộ toán mô phỏng nằm ở `lib/synapse-sim.ts` (xác định, có
 * test); file này chỉ dựng hình và cập nhật ma trận instanced mỗi
 * khung từ `progressRef` — không setState trong vòng lặp render.
 * Nhãn dùng SceneLabel cỡ cố định (không distanceFactor — gây rung
 * chữ, xem lib/three/scene-label). Không thêm dependency: three +
 * R3F + drei sẵn có; hào quang bằng sprite gradient thay bloom.
 */

import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import { SceneLabel } from "@/lib/three/scene-label";
import { detailDpr } from "@/lib/hooks/use-low-power";
import { SceneErrorBoundary } from "@/components/tools/scene-error-boundary";
import { useSceneFrameloop } from "@/components/tools/shell-kit";
import {
  BOUTON,
  DOCKED_VESICLES,
  HOME_CAMERA,
  POST_FACE_X,
  PRE_FACE_X,
  SPINE,
  STAGE_CAMERAS,
  TOTAL_CHANNELS,
  TOTAL_RECEPTORS,
  TOTAL_VESICLES,
  actionPotentialT,
  calciumAt,
  calciumChannelOpen,
  channelSeeds,
  clamp,
  gradedPotential,
  impulseAxonGlow,
  impulseAxonT,
  ionFlow,
  lerp,
  mulberry32,
  neurotransmitterAt,
  particleSeeds,
  postsynapticIonAt,
  receptorActivation,
  receptorSeeds,
  vesicleDock,
  vesicleFuse,
  vesicleSeeds,
  type Vec3,
} from "@/lib/synapse-sim";

export type SynapseStructure =
  | "axon"
  | "bouton"
  | "vesicle"
  | "cleft"
  | "receptor"
  | "spine";

export interface SynapseLabels {
  axon: string;
  bouton: string;
  cleft: string;
  receptor: string;
  spine: string;
}

export interface CameraCommand {
  position: Vec3;
  target: Vec3;
  nonce: number;
}

/* ------------------------------------------------------------------ */
/* Hình học hữu cơ                                                    */
/* ------------------------------------------------------------------ */

/** Cầu bị biến dạng bằng nhiễu sin xác định — màng tế bào không tròn hoàn hảo. */
function organicSphere(
  radii: Vec3,
  seed: number,
  amp = 0.055,
  widthSeg = 64,
  heightSeg = 48,
): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, widthSeg, heightSeg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 3.1 + seed) * Math.sin(v.y * 2.7 + seed * 1.7) * 0.6 +
      Math.sin(v.z * 4.3 + seed * 0.6) * Math.sin(v.x * 2.2 - seed) * 0.4;
    const s = 1 + n * amp;
    pos.setXYZ(i, v.x * radii[0] * s, v.y * radii[1] * s, v.z * radii[2] * s);
  }
  geo.computeVertexNormals();
  return geo;
}

function tubeAlong(points: Vec3[], radius: number, segments = 72): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segments, radius, 24, false);
}

function curveOf(points: Vec3[]): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
}

/** Đoạn ống con của một đường cong (bao myelin giữa các eo Ranvier). */
function tubeSegment(
  curve: THREE.CatmullRomCurve3,
  t0: number,
  t1: number,
  radius: number,
): THREE.BufferGeometry {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 16; i++) pts.push(curve.getPoint(lerp(t0, t1, i / 16)));
  const sub = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(sub, 32, radius, 24, false);
  // Bo tròn hai đầu đoạn myelin bằng cầu dẹt cùng bán kính.
  const capA = new THREE.SphereGeometry(radius, 24, 16);
  capA.translate(pts[0].x, pts[0].y, pts[0].z);
  const capB = new THREE.SphereGeometry(radius, 24, 16);
  const end = pts[pts.length - 1];
  capB.translate(end.x, end.y, end.z);
  return mergeGeometries([tube, capA, capB]) ?? tube;
}

/** Ống trụ nối hai điểm — dựng thụ thể hình chữ Y, kênh ion. */
function strut(a: Vec3, b: Vec3, r: number): THREE.BufferGeometry {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(r, r * 0.85, len, 12, 1);
  geo.translate(0, len / 2, 0);
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.normalize(),
  );
  geo.applyQuaternion(quat);
  geo.translate(va.x, va.y, va.z);
  return geo;
}

/** Thụ thể: thân xuyên màng (+x) và hai cánh đón phân tử phía khe (−x). */
function receptorGeometry(): THREE.BufferGeometry {
  const parts = [
    strut([0.34, 0, 0], [-0.05, 0, 0], 0.085),
    strut([-0.05, 0, 0], [-0.34, 0.17, 0], 0.062),
    strut([-0.05, 0, 0], [-0.34, -0.17, 0], 0.062),
    strut([-0.05, 0, 0], [-0.3, 0, 0.15], 0.052),
  ];
  const merged = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return merged ?? new THREE.SphereGeometry(0.12, 12, 8);
}

/** Kênh Ca²⁺: vòng protein quanh lỗ xuyên màng. */
function channelGeometry(): THREE.BufferGeometry {
  const ring = new THREE.TorusGeometry(0.13, 0.075, 12, 24);
  ring.rotateY(Math.PI / 2);
  const pore = new THREE.CylinderGeometry(0.075, 0.075, 0.34, 16, 1, true);
  pore.rotateZ(Math.PI / 2);
  const merged = mergeGeometries([ring, pore]);
  ring.dispose();
  pore.dispose();
  return merged ?? ring;
}

function glowTexture(): THREE.Texture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,244,200,1)");
    g.addColorStop(0.35, "rgba(255,217,77,0.55)");
    g.addColorStop(1, "rgba(255,217,77,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}


/** Nhiễu vi mô xác định cho bump màng — bề mặt sinh học không trơn như nhựa. */
function membraneBumpTexture(): THREE.Texture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const rand = mulberry32(991);
    ctx.fillStyle = "#808080"; ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 5200; i++) {
      const g = 96 + Math.floor(rand() * 72);
      ctx.fillStyle = `rgb(${g},${g},${g})`;
      ctx.beginPath();
      ctx.arc(rand() * size, rand() * size, 0.6 + rand() * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  return tex;
}

/** Vỏ fresnel: viền sáng ở rìa bóng tạo chiều sâu như khí quyển hành tinh. */
function fresnelMaterial(color: string, power = 2.6, strength = 0.85): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: power }, uStrength: { value: strength } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uStrength;
      varying vec3 vN; varying vec3 vV;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), uPower);
        gl_FragColor = vec4(uColor, f * uStrength); }`,
  });
}

/** Nền gradient sâu thay màu phẳng + khối mờ lộ viền tròn. */
function backdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vP; void main(){ vP = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec3 vP;
      void main(){ float h = normalize(vP).y * 0.5 + 0.5;
        vec3 deep = vec3(0.012,0.02,0.05); vec3 mid = vec3(0.03,0.055,0.13);
        vec3 glow = vec3(0.10,0.07,0.16);
        vec3 c = mix(deep, mid, smoothstep(0.05,0.62,h));
        c += glow * pow(max(0.0, 1.0 - abs(normalize(vP).x)), 3.0) * 0.55;
        gl_FragColor = vec4(c, 1.0); }`,
  });
}

const AXON_POINTS: Vec3[] = [
  [-13, 3.9, -3.2],
  [-9.5, 3.0, -1.9],
  [-6.8, 2.0, -0.9],
  [-4.9, 1.25, -0.3],
  [-3.6, 0.7, 0],
];
const DENDRITE_POINTS: Vec3[] = [
  [3.6, -0.75, 0],
  [5.4, -1.35, 0.25],
  [7.6, -1.95, 0.6],
  [10.5, -2.5, 1.1],
  [13.5, -2.9, 1.7],
];

/* ------------------------------------------------------------------ */
/* Rig camera: bay điện ảnh tới góc máy lệnh, nhường khi người kéo   */
/* ------------------------------------------------------------------ */

function CameraRig({
  command,
  reducedMotion,
}: {
  command: CameraCommand | null;
  reducedMotion: boolean;
}) {
  const controls = useRef<OrbitControlsImpl>(null);
  const size = useThree((s) => s.size);
  const goal = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const flight = useRef<{ from: THREE.Vector3; fromTarget: THREE.Vector3; t: number; lift: number } | null>(null);
  const lastNonce = useRef(-1);

  useEffect(() => {
    if (!command || command.nonce === lastNonce.current) return;
    lastNonce.current = command.nonce;
    // Khung dọc hẹp (mobile): kéo camera ra xa theo tỉ lệ khung để
    // mô hình + nhãn hai bên không bị cắt (rà soát 21/12/2026).
    const aspect = size.height > 0 ? size.width / size.height : 1;
    const pull = aspect < 1.2 ? Math.min(1.9, 1.2 / Math.max(aspect, 0.4)) : 1;
    const target = new THREE.Vector3(...command.target);
    goal.current = {
      position: target
        .clone()
        .add(new THREE.Vector3(...command.position).sub(target).multiplyScalar(pull)),
      target,
    };
    if (controls.current) {
      const from = controls.current.object.position.clone();
      flight.current = {
        from,
        fromTarget: controls.current.target.clone(),
        t: 0,
        lift: Math.min(2.2, from.distanceTo(goal.current.position) * 0.16),
      };
    }
    if (reducedMotion && controls.current) {
      const camera = controls.current.object;
      camera.position.copy(goal.current.position);
      controls.current.target.copy(goal.current.target);
      controls.current.update();
      goal.current = null;
    }
  }, [command, reducedMotion]);

  useFrame((_, delta) => {
    const c = controls.current;
    if (!c || !goal.current) return;
    const f = flight.current;
    if (f) {
      // Bay vòng cung easeInOutCubic ~1.6s thay trượt tuyến tính.
      f.t = Math.min(1, f.t + delta / 1.6);
      const e = f.t < 0.5 ? 4 * f.t ** 3 : 1 - (-2 * f.t + 2) ** 3 / 2;
      c.object.position.lerpVectors(f.from, goal.current.position, e);
      c.object.position.y += Math.sin(e * Math.PI) * f.lift;
      c.target.lerpVectors(f.fromTarget, goal.current.target, e);
      c.update();
      if (f.t >= 1) { goal.current = null; flight.current = null; }
    } else {
      c.object.position.copy(goal.current.position);
      c.target.copy(goal.current.target);
      c.update();
      goal.current = null;
    }
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={3.2}
      maxDistance={26}
      enablePan
      onStart={() => {
        // Người xem giành quyền: huỷ chuyến bay đang dở.
        goal.current = null;
        flight.current = null;
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Nội dung cảnh                                                      */
/* ------------------------------------------------------------------ */

interface SceneContentProps {
  progressRef: MutableRefObject<number>;
  selected: SynapseStructure | null;
  onSelect: (s: SynapseStructure | null) => void;
  labels: SynapseLabels;
  showLabels: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
}

const NT_COUNT = { full: 220, low: 120 };
const CA_COUNT = { full: 54, low: 32 };
const ION_COUNT = { full: 90, low: 48 };
const AMBIENT_COUNT = { full: 700, low: 280 };

function SceneContent({
  progressRef,
  selected,
  onSelect,
  labels,
  showLabels,
  lowPower,
  reducedMotion,
}: SceneContentProps) {
  const gl = useThree((s) => s.gl);
  const vesicleMesh = useRef<THREE.InstancedMesh>(null);
  const ntMesh = useRef<THREE.InstancedMesh>(null);
  const caMesh = useRef<THREE.InstancedMesh>(null);
  const ionMesh = useRef<THREE.InstancedMesh>(null);
  const receptorMesh = useRef<THREE.InstancedMesh>(null);
  const channelMesh = useRef<THREE.InstancedMesh>(null);
  const impulseGlow = useRef<THREE.Sprite>(null);
  const impulseLight = useRef<THREE.PointLight>(null);
  const apGlow = useRef<THREE.Sprite>(null);
  const gradedLight = useRef<THREE.PointLight>(null);
  const gradedCore = useRef<THREE.Mesh>(null);
  const ambient = useRef<THREE.Points>(null);

  const mats = useRef<Record<string, THREE.MeshPhysicalMaterial | null>>({});
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const data = useMemo(() => {
    const vesicles = vesicleSeeds();
    const receptors = receptorSeeds();
    const channels = channelSeeds();
    const ntCount = lowPower ? NT_COUNT.low : NT_COUNT.full;
    const caCount = lowPower ? CA_COUNT.low : CA_COUNT.full;
    const ionCount = lowPower ? ION_COUNT.low : ION_COUNT.full;
    return {
      vesicles,
      receptors,
      channels,
      dockPoints: vesicles.slice(0, DOCKED_VESICLES).map((v) => v.dock),
      receptorPoints: receptors.map((r) => r.pos),
      channelPoints: channels.map((c) => c.pos),
      ntSeeds: particleSeeds(ntCount, DOCKED_VESICLES, 4242),
      caSeeds: particleSeeds(caCount, TOTAL_CHANNELS, 777),
      ionSeeds: particleSeeds(ionCount, TOTAL_RECEPTORS, 1313),
      ntCount,
      caCount,
      ionCount,
    };
  }, [lowPower]);

  const geo = useMemo(() => {
    const axonCurve = curveOf(AXON_POINTS);
    const dendriteCurve = curveOf(DENDRITE_POINTS);
    const rand = mulberry32(2026);
    const ambientCount = lowPower ? AMBIENT_COUNT.low : AMBIENT_COUNT.full;
    const ambientPos = new Float32Array(ambientCount * 3);
    for (let i = 0; i < ambientCount; i++) {
      ambientPos[i * 3] = (rand() * 2 - 1) * 15;
      ambientPos[i * 3 + 1] = (rand() * 2 - 1) * 8;
      ambientPos[i * 3 + 2] = (rand() * 2 - 1) * 9 - 1;
    }
    const ambientGeo = new THREE.BufferGeometry();
    ambientGeo.setAttribute("position", new THREE.BufferAttribute(ambientPos, 3));
    return {
      bouton: organicSphere(BOUTON.radii, 1.7),
      spine: organicSphere(SPINE.radii, 4.2),
      axon: tubeAlong(AXON_POINTS, 0.8),
      axonCurve,
      myelin: [0.04, 0.24, 0.44, 0.64].map((t) =>
        tubeSegment(axonCurve, t, t + 0.15, 1.04),
      ),
      dendrite: tubeAlong(DENDRITE_POINTS, 0.92),
      dendriteCurve,
      neck: tubeAlong(
        [
          [3.2, -0.6, 0],
          [4.1, -0.95, 0.1],
          [5.2, -1.3, 0.25],
        ],
        0.52,
        32,
      ),
      vesicle: new THREE.SphereGeometry(1, 28, 20),
      particle: new THREE.SphereGeometry(0.075, 14, 10),
      caParticle: new THREE.SphereGeometry(0.085, 14, 10),
      receptor: receptorGeometry(),
      channel: channelGeometry(),
      mitochondrion: organicSphere([0.85, 0.42, 0.42], 8.8, 0.09, 40, 28),
      ambient: ambientGeo,
      glow: glowTexture(),
      bump: membraneBumpTexture(),
      fresnelPink: fresnelMaterial("#ff7fae", 3.2, 0.42),
      fresnelBlue: fresnelMaterial("#5aa8ff", 3.2, 0.42),
      backdrop: backdropMaterial(),
    };
  }, [lowPower]);

  useEffect(() => {
    const g = geo;
    return () => {
      Object.values(g).forEach((item) => {
        if (Array.isArray(item)) item.forEach((x) => x.dispose());
        else if (
          item instanceof THREE.BufferGeometry ||
          item instanceof THREE.Texture ||
          item instanceof THREE.Material
        )
          item.dispose();
      });
    };
  }, [geo]);

  // Ma trận tĩnh cho thụ thể (chỉ emissive thay đổi theo giai đoạn).
  useEffect(() => {
    const mesh = receptorMesh.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    data.receptors.forEach((r, i) => {
      e.set(r.tilt, 0, r.tilt * 0.6);
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(...r.pos), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }, [data]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    const p = progressRef.current;
    const time = reducedMotion ? 0 : state.clock.elapsedTime;

    /* Túi chứa: trôi nhẹ, neo màng, hợp nhất thì dẹt dần và tan. */
    const vm = vesicleMesh.current;
    if (vm) {
      data.vesicles.forEach((v, i) => {
        const dock = vesicleDock(p, i);
        const fuse = vesicleFuse(p, i);
        const bob = reducedMotion ? 0 : 0.035;
        dummy.position.set(
          lerp(v.home[0], v.dock[0], dock) + Math.sin(time * 0.7 + v.phase) * bob * (1 - dock),
          lerp(v.home[1], v.dock[1], dock) + Math.cos(time * 0.6 + v.phase) * bob * (1 - dock),
          lerp(v.home[2], v.dock[2], dock) + Math.sin(time * 0.5 + v.phase * 1.4) * bob * (1 - dock),
        );
        const s = v.radius * (1 - fuse * 0.92);
        dummy.scale.set(s * (1 + fuse * 0.7), s, s);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        vm.setMatrixAt(i, dummy.matrix);
      });
      vm.instanceMatrix.needsUpdate = true;
    }

    /* Chất dẫn truyền, Ca²⁺, ion sau synapse. */
    const writeParticles = (
      mesh: THREE.InstancedMesh | null,
      seeds: typeof data.ntSeeds,
      at: (seed: (typeof data.ntSeeds)[number]) => [number, number, number, number],
    ) => {
      if (!mesh) return;
      seeds.forEach((seed, i) => {
        const [x, y, z, s] = at(seed);
        dummy.position.set(x, y, z);
        dummy.scale.setScalar(Math.max(s, 0.0001));
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    writeParticles(ntMesh.current, data.ntSeeds, (s) =>
      neurotransmitterAt(s, p, data.dockPoints, data.receptorPoints, time),
    );
    writeParticles(caMesh.current, data.caSeeds, (s) =>
      calciumAt(s, p, data.channelPoints, time),
    );
    writeParticles(ionMesh.current, data.ionSeeds, (s) =>
      postsynapticIonAt(s, p, data.receptorPoints, time),
    );

    /* Kênh Ca²⁺ mở: phình nhẹ + sáng lên. */
    const cm = channelMesh.current;
    if (cm) {
      const open = calciumChannelOpen(p);
      data.channels.forEach((c, i) => {
        dummy.position.set(...c.pos);
        dummy.scale.setScalar(1 + open * 0.35);
        dummy.rotation.set(c.phase, 0, 0);
        dummy.updateMatrix();
        cm.setMatrixAt(i, dummy.matrix);
      });
      cm.instanceMatrix.needsUpdate = true;
      const mat = cm.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.25 + open * 1.5;
    }

    /* Thụ thể sáng lên khi gắn phân tử. */
    const rm = receptorMesh.current;
    if (rm) {
      const mat = rm.material as THREE.MeshStandardMaterial;
      const sel = selectedRef.current === "receptor" ? 0.55 : 0;
      mat.emissiveIntensity = 0.3 + receptorActivation(p) * 1.6 + sel;
    }

    /* Xung dọc sợi trục (giai đoạn 1) và xung mới dọc đuôi gai (5). */
    const axonPos = geo.axonCurve.getPoint(clamp(impulseAxonT(p), 0, 1));
    const glowI = impulseAxonGlow(p);
    if (impulseGlow.current) {
      impulseGlow.current.position.copy(axonPos);
      const s = 2.6 + Math.sin(time * 6) * 0.25;
      impulseGlow.current.scale.set(s, s, 1);
      (impulseGlow.current.material as THREE.SpriteMaterial).opacity = glowI * 0.95;
    }
    if (impulseLight.current) {
      impulseLight.current.position.copy(axonPos);
      impulseLight.current.intensity = glowI * 26;
    }

    const apT = actionPotentialT(p);
    if (apGlow.current) {
      const pos =
        apT >= 0
          ? geo.dendriteCurve.getPoint(clamp(apT, 0, 1))
          : new THREE.Vector3(...SPINE.center);
      apGlow.current.position.copy(pos);
      const s = 2.4;
      apGlow.current.scale.set(s, s, 1);
      (apGlow.current.material as THREE.SpriteMaterial).opacity =
        apT >= 0 ? 0.9 : 0;
    }

    /* Điện thế graded: lõi sáng mờ dâng trong đầu gai, chưa phải xung. */
    const graded = gradedPotential(p);
    if (gradedLight.current) {
      gradedLight.current.intensity = graded * 14 + ionFlow(p) * 4;
    }
    if (gradedCore.current) {
      const s = 0.4 + graded * 1.15;
      gradedCore.current.scale.set(s, s, s);
      (gradedCore.current.material as THREE.MeshBasicMaterial).opacity =
        graded * 0.34;
    }

    /* Hạt môi trường trôi rất chậm — chiều sâu, không gây xao nhãng. */
    if (ambient.current && !reducedMotion) {
      ambient.current.rotation.y = time * 0.004;
      ambient.current.position.y = Math.sin(time * 0.08) * 0.15;
    }

    /* Nhấn cấu trúc đang chọn bằng emissive, chuyển mềm. */
    const targets: Record<string, number> = {
      axon: selectedRef.current === "axon" ? 0.5 : 0.06,
      bouton: selectedRef.current === "bouton" ? 0.5 : 0.08,
      spine: selectedRef.current === "spine" ? 0.5 : 0.08,
      vesicle: selectedRef.current === "vesicle" ? 0.75 : 0.22,
    };
    for (const [key, target] of Object.entries(targets)) {
      const mat = mats.current[key];
      if (mat) {
        mat.emissiveIntensity += (target - mat.emissiveIntensity) * 0.12;
      }
    }
  });

  const pick =
    (s: SynapseStructure) =>
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onSelect(selectedRef.current === s ? null : s);
    };
  const hover = (on: boolean) => () => {
    gl.domElement.style.cursor = on ? "pointer" : "";
  };

  const membrane = (
    key: string,
    color: string,
    emissive: string,
    opacity: number,
  ) => (
    <meshPhysicalMaterial
      ref={(m: THREE.MeshPhysicalMaterial | null) => {
        mats.current[key] = m;
      }}
      color={color}
      emissive={emissive}
      emissiveIntensity={0.08}
      roughness={0.52}
      metalness={0}
      clearcoat={0.28}
      clearcoatRoughness={0.65}
      bumpMap={geo.bump}
      bumpScale={0.6}
      envMapIntensity={0.3}
      sheen={0.7}
      sheenColor={color}
      transparent
      opacity={opacity}
      depthWrite={false}
      side={THREE.DoubleSide}
    />
  );

  const labelPill = (text: string, accent = false) => (
    <span
      className={`pointer-events-none whitespace-nowrap rounded-full border px-2.5 py-1 text-[0.8125rem] font-semibold backdrop-blur-sm ${
        accent
          ? "border-[#ffd94d]/60 bg-[#1a1608]/80 text-[#ffd94d]"
          : "border-white/15 bg-[#0a1026]/75 text-[#e8ecf6]"
      }`}
    >
      {text}
    </span>
  );

  return (
    <group>
      {/* Ánh sáng: chính mềm, rim hồng từ sau, lấp xanh lạnh. */}
      <hemisphereLight args={["#cdd9ff", "#1c1020", 0.55]} />
      <ambientLight intensity={0.22} />
      <directionalLight position={[6, 9, 7]} intensity={2.4} color="#fff2dd" />
      <directionalLight position={[-9, 3, -7]} intensity={1.5} color="#ff9ec4" />
      <directionalLight position={[4, -6, -5]} intensity={0.7} color="#7fb2e5" />
      <pointLight ref={impulseLight} color="#ffd94d" intensity={0} distance={9} decay={1.8} />
      <pointLight
        ref={gradedLight}
        position={SPINE.center}
        color="#8fd0ff"
        intensity={0}
        distance={8}
        decay={1.8}
      />

      {/* Hạt môi trường + khối mờ xa tạo chiều sâu vi mô. */}
      <points ref={ambient} geometry={geo.ambient}>
        <pointsMaterial
          color="#9db4e8"
          map={geo.glow}
          alphaTest={0.01}
          size={0.14}
          sizeAttenuation
          transparent
          opacity={0.5}
          depthWrite={false}
        />
      </points>
      <mesh material={geo.backdrop} renderOrder={-10}>
        <sphereGeometry args={[46, 32, 20]} />
      </mesh>

      {/* Sợi trục + bao myelin (eo Ranvier là khoảng hở giữa các đoạn). */}
      <mesh
        geometry={geo.axon}
        onClick={pick("axon")}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        {membrane("axon", "#c96a92", "#7a2c4c", 0.96)}
      </mesh>
      {geo.myelin.map((g, i) => (
        <mesh key={i} geometry={g} onClick={pick("axon")}>
          <meshPhysicalMaterial
            color="#d9c48f"
            emissive="#6b5518"
            emissiveIntensity={0.12}
            roughness={0.58}
            clearcoat={0.18}
            bumpMap={geo.bump}
            bumpScale={0.35}
            envMapIntensity={0.4}
            sheen={0.5}
            sheenColor="#f6e7bb"
          />
        </mesh>
      ))}

      {/* Đầu tận cùng trước synapse + ti thể bên trong. */}
      <mesh
        geometry={geo.bouton}
        position={BOUTON.center}
        renderOrder={6}
        onClick={pick("bouton")}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        {membrane("bouton", "#c95d8c", "#7a2c50", 0.74)}
      </mesh>
      <mesh geometry={geo.bouton} position={BOUTON.center} scale={1.015} material={geo.fresnelPink} renderOrder={7} />
      <mesh geometry={geo.mitochondrion} position={[-3.6, 1.15, -0.7]} rotation={[0.4, 0.8, 0.5]}>
        <meshStandardMaterial color="#e08a4e" emissive="#7a3c12" emissiveIntensity={0.45} roughness={0.5} />
      </mesh>

      {/* Túi chứa chất dẫn truyền. */}
      <instancedMesh
        ref={vesicleMesh}
        args={[geo.vesicle, undefined, TOTAL_VESICLES]}
        frustumCulled={false}
        onClick={pick("vesicle")}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        <meshPhysicalMaterial
          ref={(m: THREE.MeshPhysicalMaterial | null) => {
            mats.current.vesicle = m;
          }}
          color="#dff5e6"
          emissive="#3f9e63"
          emissiveIntensity={0.22}
          roughness={0.25}
          clearcoat={0.7}
          transparent
          opacity={0.92}
        />
      </instancedMesh>

      {/* Kênh Ca²⁺ trên màng trước synapse. */}
      <instancedMesh
        ref={channelMesh}
        args={[geo.channel, undefined, TOTAL_CHANNELS]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#d98d45" emissive="#8a4a10" emissiveIntensity={0.25} roughness={0.45} metalness={0.1} envMapIntensity={0.6} />
      </instancedMesh>

      {/* Vùng khe: khối chọn vô hình để bấm vào khe xem giải thích. */}
      <mesh position={[0, 0, 0]} onClick={pick("cleft")}>
        <boxGeometry args={[POST_FACE_X - PRE_FACE_X, 3.4, 3.4]} />
        <meshBasicMaterial
          transparent
          opacity={selected === "cleft" ? 0.07 : 0}
          color="#7fb2e5"
          depthWrite={false}
        />
      </mesh>

      {/* Đầu gai + cổ gai + thân đuôi gai sau synapse. */}
      <mesh
        geometry={geo.spine}
        position={SPINE.center}
        renderOrder={6}
        onClick={pick("spine")}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        {membrane("spine", "#5d8cc9", "#244e7d", 0.74)}
      </mesh>
      <mesh geometry={geo.spine} position={SPINE.center} scale={1.015} material={geo.fresnelBlue} renderOrder={7} />
      <mesh geometry={geo.neck} onClick={pick("spine")}>
        {membrane("neck", "#6390cc", "#2c5a8f", 0.94)}
      </mesh>
      <mesh geometry={geo.dendrite} onClick={pick("spine")}>
        {membrane("dendrite", "#5d88c4", "#274e7d", 0.96)}
      </mesh>
      <mesh geometry={geo.mitochondrion} position={[3.3, -1.15, 0.65]} rotation={[-0.3, 0.4, -0.7]} scale={0.8}>
        <meshStandardMaterial color="#e08a4e" emissive="#7a3c12" emissiveIntensity={0.4} roughness={0.5} />
      </mesh>

      {/* Lõi sáng graded potential trong đầu gai. */}
      <mesh ref={gradedCore} position={SPINE.center} renderOrder={3}>
        <sphereGeometry args={[1, 32, 24]} />
        <meshBasicMaterial color="#8fd0ff" transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Thụ thể sau synapse. */}
      <instancedMesh
        ref={receptorMesh}
        args={[geo.receptor, undefined, TOTAL_RECEPTORS]}
        frustumCulled={false}
        onClick={pick("receptor")}
        onPointerOver={hover(true)}
        onPointerOut={hover(false)}
      >
        <meshStandardMaterial color="#e8c85a" emissive="#8a6a10" emissiveIntensity={0.3} roughness={0.42} metalness={0.15} envMapIntensity={0.7} />
      </instancedMesh>

      {/* Hạt: chất dẫn truyền (xanh lá), Ca²⁺ (cam), ion sau synapse (lam). */}
      <instancedMesh ref={ntMesh} args={[geo.particle, undefined, data.ntCount]} frustumCulled={false}>
        <meshStandardMaterial color="#4dff88" emissive="#12a150" emissiveIntensity={1.15} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={caMesh} args={[geo.caParticle, undefined, data.caCount]} frustumCulled={false}>
        <meshStandardMaterial color="#ffb35c" emissive="#d97a16" emissiveIntensity={1.0} roughness={0.3} />
      </instancedMesh>
      <instancedMesh ref={ionMesh} args={[geo.particle, undefined, data.ionCount]} frustumCulled={false}>
        <meshStandardMaterial color="#8fd0ff" emissive="#2c7fc7" emissiveIntensity={1.1} roughness={0.3} />
      </instancedMesh>

      {/* Hào quang xung điện (sprite thay bloom). */}
      <sprite ref={impulseGlow} scale={[2.6, 2.6, 1]}>
        <spriteMaterial map={geo.glow} transparent opacity={0} depthWrite={false} />
      </sprite>
      <sprite ref={apGlow} scale={[2.4, 2.4, 1]}>
        <spriteMaterial map={geo.glow} transparent opacity={0} depthWrite={false} />
      </sprite>

      {showLabels && (
        <>
          <SceneLabel position={[-7.4, 3.6, -1.2]} scale={0.85} zIndexRange={[20, 0]}>
            {labelPill(labels.axon)}
          </SceneLabel>
          <SceneLabel position={[-2.7, 2.85, 0]} scale={0.85} zIndexRange={[20, 0]}>
            {labelPill(labels.bouton)}
          </SceneLabel>
          <SceneLabel position={[0, -2.5, 0]} scale={0.85} zIndexRange={[20, 0]}>
            {labelPill(labels.cleft, true)}
          </SceneLabel>
          <SceneLabel position={[1.15, 1.95, 0]} scale={0.85} zIndexRange={[20, 0]}>
            {labelPill(labels.receptor, true)}
          </SceneLabel>
          <SceneLabel position={[3.1, 2.35, 0]} scale={0.85} zIndexRange={[20, 0]}>
            {labelPill(labels.spine)}
          </SceneLabel>
        </>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* Canvas                                                             */
/* ------------------------------------------------------------------ */

export function SynapseScene({
  progressRef,
  stage,
  selected,
  onSelect,
  labels,
  showLabels,
  lowPower,
  reducedMotion,
  cameraCommand,
}: {
  progressRef: MutableRefObject<number>;
  stage: number;
  selected: SynapseStructure | null;
  onSelect: (s: SynapseStructure | null) => void;
  labels: SynapseLabels;
  showLabels: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
  cameraCommand: CameraCommand | null;
}) {
  const sceneLoop = useSceneFrameloop();
  void stage;
  return (
    <SceneErrorBoundary name="synapse">
      <Canvas
        ref={sceneLoop.ref}
        frameloop={sceneLoop.frameloop}
        resize={{ offsetSize: true }}
        camera={{ position: HOME_CAMERA.position, fov: 42, near: 0.1, far: 90 }}
        dpr={detailDpr(lowPower)}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onCreated={({ gl, scene }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.12;
          // Phản xạ môi trường cục bộ (không tải mạng) — vật liệu
          // physical hết vẻ nhựa phẳng như cảnh Hệ Mặt Trời có texture.
          const pmrem = new THREE.PMREMGenerator(gl);
          scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
          scene.environmentIntensity = 0.16;
          pmrem.dispose();
        }}
        onPointerMissed={() => onSelect(null)}
      >
        <color attach="background" args={["#060a18"]} />
        <fog attach="fog" args={["#060a18", 17, 42]} />
        <SceneContent
          progressRef={progressRef}
          selected={selected}
          onSelect={onSelect}
          labels={labels}
          showLabels={showLabels}
          lowPower={lowPower}
          reducedMotion={reducedMotion}
        />
        <CameraRig command={cameraCommand} reducedMotion={reducedMotion} />
      </Canvas>
    </SceneErrorBoundary>
  );
}

export { STAGE_CAMERAS, HOME_CAMERA };
