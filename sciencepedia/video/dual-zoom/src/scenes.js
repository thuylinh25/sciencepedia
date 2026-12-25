/**
 * Các lớp cảnh. Mỗi lớp có kích thước THẬT (mét); tỉ lệ trên màn hình luôn là
 * mét / F, với F = bề ngang khung hiện tại. Nhờ vậy cú phóng là liên tục thật,
 * không phải hai ảnh hoà mờ. Chỗ nào phóng đại để nhìn thấy được thì ghi rõ.
 */
import * as THREE from "three";
import { glow, instanced, matte, points, col } from "./kit.js";
import { DISC_FRAG, FIBRE_FRAG, HEART_FRAG, WORLD_FRAG } from "./glsl.js";
import { clamp, gauss, lerp, onSphere, rng, smooth, win } from "./util.js";
import { IN, OUT } from "./timeline.js";
import { planets, sunDisc } from "./planets.js";
import { humanLayer } from "./human.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const M = Object.fromEntries([...OUT, ...IN].map((s) => [s.id, s.metres]));
const SUN = V(-0.62, -0.42, 0.66).normalize(); // khớp WORLD_FRAG
const HALF_PI = Math.PI / 2;

function group(...kids) { const g = new THREE.Group(); g.add(...kids); return g; }
function layer(update, ...kids) {
  const scene = new THREE.Scene();
  const root = group(...kids);
  scene.add(root);
  return { scene, root, update };
}
function shaderQuad(frag, uniforms, { size = 2, blend = "over" } = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: blend === "add" ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    uniforms, vertexShader: `out vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: frag,
  }));
  m.frustumCulled = false;
  return m;
}

/** Bụi tỉ lệ: hạt đồ hoạ tự đồng dạng, chỉ để mắt đọc được tốc độ phóng.
    Đứng yên khi phía đó đứng yên. Không phải vật thể. */
function dust(seed, n, colors, dir) {
  const R = rng(seed), P = 2.2, items = [];
  for (let i = 0; i < n; i++) {
    const a = R() * 6.2832, z = (R() - 0.5) * 1.5;
    items.push({ u: R(), x: Math.cos(a), y: Math.sin(a), z, c: col(colors[Math.floor(R() * colors.length)]), b: 0.35 + R() * 0.65 });
  }
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 18), al = new Float32Array(n * 6), cl = new Float32Array(n * 18);
  items.forEach((it, i) => { for (let k = 0; k < 6; k++) cl.set([it.c.r, it.c.g, it.c.b], i * 18 + k * 3); });
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.BufferAttribute(cl, 3));
  g.setAttribute("al", new THREE.BufferAttribute(al, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uA: { value: 1 } },
    vertexShader: `in vec3 color; in float al; out vec3 vC; uniform float uA; void main(){ vC=color*al*uA; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main(){ o=vec4(vC,0.); }`,
  }));
  m.frustumCulled = false;
  const L = layer((s, F, ctx) => {
    const trav = dir > 0 ? s.d : Math.min(s.d, ctx.inSpan);
    const moving = ctx.moving(s) ? 1 : 0;
    items.forEach((it, i) => {
      let u = it.u + (dir > 0 ? -1 : 1) * trav / P; u -= Math.floor(u);
      const r = 0.05 * Math.pow(10, u * P * 0.86);
      const tail = 1 + (dir > 0 ? 1 : -1) * (0.045 * moving + 0.004);
      const w = (0.0007 + 0.0011 * u) * (0.6 + it.b);
      const nx = -it.y * w, ny = it.x * w;
      const a = it.b * win(u, 0.02, 0.35, 0.8, 1);
      const A = [it.x * r, it.y * r], B = [A[0] * tail, A[1] * tail], z = it.z * r * 0.8;
      pos.set([A[0] + nx, A[1] + ny, z, A[0] - nx, A[1] - ny, z, B[0] + nx, B[1] + ny, z, B[0] + nx, B[1] + ny, z, A[0] - nx, A[1] - ny, z, B[0] - nx, B[1] - ny, z], i * 18);
      al.set([a, a, 0, 0, a, 0], i * 6);
    });
    g.attributes.position.needsUpdate = true; g.attributes.al.needsUpdate = true;
    m.material.uniforms.uA.value = ctx.dustAmt(s);
    return 1;
  }, m);
  return L;
}

/* ================================================================== */
/* Phía ra                                                             */
/* ================================================================== */
export function outward(tex, pxA) {
  const sunShift = (s, F) => sunW.clone().multiplyScalar(RG / F * (1 - recentre(s))); // Mặt Trời khi khung dời về tâm Ngân Hà
  const L = [];

  /* Sao nền ở rất xa: gần như đứng yên khi lùi. */
  {
    const R = rng(11), pos = [], c = [], sz = [];
    const cs = ["#ffffff", "#cfdcff", "#ffe2b8", "#b9c8ff"].map(col);
    for (let i = 0; i < 1500; i++) {
      pos.push((R() - 0.5) * 7, (R() - 0.5) * 7, -8 - R() * 6);
      const k = cs[Math.floor(R() * 4)], b = 0.2 + 0.8 * R() ** 3; c.push(k.r * b, k.g * b, k.b * b); sz.push(3 + 8 * R() ** 5);
    }
    const p = points({ pos, color: c, size: sz });
    L.push(layer((s) => { p.rotation.z = 0.012 * s.d; const k = 1 + 0.35 * Math.exp(-s.d / 9); p.scale.set(k, k, 1); p.material.uniforms.uA.value = 1 - 0.8 * smooth(19.5, 23, s.d); return smooth(4.3, 6.2, s.d); }, p));
  }

  /* Hệ Mặt Trời: quỹ đạo đúng tỉ lệ; Mặt Trời và hành tinh phóng to thành chấm sáng. */
  {
    const AU = M["solar-system"] / 2 / 30.07;
    const a = [0.387, 0.723, 1, 1.524, 5.203, 9.537, 19.19, 30.07], ang = [2.2, 3.9, 0, 5.2, 1.15, 4.0, 5.75, 2.75];
    const pc = ["#CFC4B4", "#F0CF8E", "#66BFFF", "#FF7A5C", "#EBCBA0", "#F6DE9A", "#8FEAF2", "#6A93FF"], ps = [11, 14, 15, 13, 27, 24, 20, 20];
    const n = V(0, 0, 1).addScaledVector(SUN, -SUN.z).normalize(), ex = SUN.clone().negate(), ey = n.clone().cross(ex);
    const basis = new THREE.Matrix4().makeBasis(ex, ey, n);
    const u = { uA: { value: 1 }, uW: { value: 1 }, uR: { value: a.map((x) => x / 30.07) }, uG: { value: 1 }, uCol: { value: pc.map(col) }, uAng: { value: ang } };
    const quad = shaderQuad(`precision highp float; in vec2 vP; out vec4 o; uniform float uA,uW,uG,uR[8],uAng[8]; uniform vec3 uCol[8];
      void main(){ float r=length(vP), th=atan(vP.y,vP.x); vec3 c=vec3(0.); for(int i=0;i<8;i++){ float w=max(fwidth(r),1e-9)*uW; float l=smoothstep(w*1.7,w*.5,abs(r-uR[i])); float g=exp(-pow(abs(r-uR[i])/(w*7.),1.))*.22;
        float t=mod(uAng[i]-th,6.28318)/6.28318; c+=mix(vec3(.55,.60,.95),uCol[i],.55)*(l+g)*(.20+.95*pow(1.-t,2.6)); }
        c*=smoothstep(1.19,1.12,r); c+=vec3(.42,.30,.62)*.035*exp(-r*r*2.2)*smoothstep(1.12,.6,r); o=vec4(c*uA,0.); }`, u, { size: 2.4 });
    const P = points({ pos: a.flatMap((x, i) => [x / 30.07 * Math.cos(ang[i]), x / 30.07 * Math.sin(ang[i]), 0]), color: pc.flatMap((h) => { const k = col(h); return [k.r * 1.6, k.g * 1.6, k.b * 1.6]; }), size: ps, soft: 0 });
    const sun = sunDisc();
    const PL = planets(), pv = new THREE.Vector3();
    const g = group(quad, P); g.quaternion.setFromRotationMatrix(basis);
    L.push(layer((s, F) => {
      const k = AU * 30.07 / F, vis = smooth(8.8, 10, s.d) * (1 - smooth(14.2, 15.3, s.d));
      const off = SUN.clone().multiplyScalar(AU / F);
      g.scale.setScalar(k); g.position.copy(off); u.uW.value = 1.15; u.uA.value = vis;
      P.material.uniforms.uA.value = 0.30 * smooth(9.6, 10.6, s.d) * (1 - smooth(13.6, 14.5, s.d)); // chỉ còn quầng mờ quanh hành tinh
      PL.forEach((m, i) => { // cỡ phóng to có trần, và không lớn hơn khe tới quỹ đạo bên cạnh
        const orb = a[i] / 30.07 * k, gap = Math.min(i ? orb - a[i - 1] / 30.07 * k : orb, i < 7 ? a[i + 1] / 30.07 * k - orb : 9);
        const sz = Math.min(m.userData.size, gap * 0.62); m.visible = sz > 0.004 && orb < 3; m.scale.setScalar(sz);
        pv.set(a[i] / 30.07 * Math.cos(ang[i]), a[i] / 30.07 * Math.sin(ang[i]), 0).applyQuaternion(g.quaternion).multiplyScalar(k); m.position.copy(pv).add(off); if (m.position.z > 1.4) m.visible = false;
        m.userData.u.uL.value.copy(pv).negate().normalize(); m.userData.u.uT.value = s.t; m.userData.u.uA.value = smooth(9.6, 10.4, s.d) * (1 - smooth(13.9, 14.7, s.d)); });
      const sz = Math.max(0.34 * (1 - 0.72 * smooth(12.6, 15.5, s.d)), 0.05) * (1 - 0.65 * smooth(17, 19, s.d));
      sun.scale.setScalar(sz); sun.position.copy(off).add(sunShift(s, F)); sun.position.z = Math.min(sun.position.z, 0.6);
      sun.material.uniforms.uA.value = smooth(9.3, 10.6, s.d) * (1 - smooth(18.4, 19.6, s.d)); sun.material.uniforms.uCore.value = lerp(0.17, 0.2, smooth(13, 16, s.d)); sun.material.uniforms.uT.value = s.t;
      return s.d > 8.7 && s.d < 19.7 ? 1 : 0;
    }, g, sun, ...PL));
  }

  /* Trái Đất là một chấm xanh trước khi tan vào ánh Mặt Trời; Mặt Trăng ở đúng khoảng cách. */
  {
    const dot = glow("#7CC4FF", 0.22), moon = glow("#E8E6F0", 0.4);
    L.push(layer((s, F) => {
      const a = smooth(7.6, 8.8, s.d) * (1 - smooth(11.2, 12.2, s.d));
      dot.scale.setScalar(0.05); dot.material.uniforms.uA.value = a * 0.8;
      moon.position.set(0.80, 0.55, 0.15).normalize().multiplyScalar(3.844e8 / F);
      moon.scale.setScalar(Math.max(3.474e6 / F * 2.5, 0.026)); moon.material.uniforms.uA.value = smooth(7.2, 7.9, s.d) * (1 - smooth(9.2, 10, s.d));
      return a > 0 || (s.d > 7.2 && s.d < 10) ? 1 : 0;
    }, dot, moon));
  }

  /* Người + mặt đất + Trái Đất */
  L.push({ id: "world", full: WORLD_FRAG, uniforms: worldUniforms(tex, pxA), update(s, F) {
    const u = this.uniforms;
    u.uF.value = F; u.uPitch.value = lerp(0.05, HALF_PI, smooth(0.15, 2.5, s.d)); u.uTime.value = s.t;
    u.uHuman.value = 1 - smooth(2.2, 2.6, s.d);
    const z = lerp(0.85, 0, smooth(0.4, 1.6, s.d));
    u.uT.value.set(0, 0, z - 6378137 * smooth(5.4, 7.0, s.d));
    return 1 - smooth(9.4, 10, s.d);
  } });
  L.push(humanLayer(tex.human, (s) => ({ pitch: lerp(0.05, HALF_PI, smooth(0.15, 2.5, s.d)), target: V(0, 0, lerp(0.85, 0, smooth(0.4, 1.6, s.d))), alpha: 1 - smooth(2.2, 2.6, s.d) })));

  /* Ngân Hà */
  const RG = M["milky-way"] / 2;
  const qG = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.92, 0.16, 0.0));
  const sunR = 0.508, sunA = -0.62; // 26.670 / 52.500 năm ánh sáng
  const sunP = V(Math.cos(sunA) * sunR, Math.sin(sunA) * sunR, 0);
  const sunW = sunP.clone().applyQuaternion(qG);
  const recentre = (s) => 1 - smooth(18.4, 20.6, s.d);
  const showGal = (F) => { const r = 1; return Math.pow(r ** 4 + (F / M["milky-way"] * 0.095) ** 4, 0.25); }; // từ Nhóm Địa phương: thiên hà phóng to để còn nhìn thấy
  {
    const R = rng(5), pos = [], c = [], sz = [];
    const cs = ["#ffd9a0", "#fff1d8", "#ffffff", "#c9d6ff", "#9db6ff"].map(col);
    for (let i = 0; i < 5600; i++) { // sao lân cận Mặt Trời, trải đều theo log khoảng cách
      const r = 10 ** (16.6 + 4.3 * R()), d = onSphere(R), flat = Math.min(1, 3e18 / r);
      pos.push(d[0] * r / 1e18, d[1] * r / 1e18, d[2] * r * flat / 1e18);
      const k = cs[Math.floor(R() * 5)], b = 0.35 + R() * 0.9; c.push(k.r * b, k.g * b, k.b * b); sz.push(5 + 13 * R() ** 5);
    }
    const p = points({ pos, color: c, size: sz }); p.quaternion.copy(qG);
    L.push(layer((s, F) => {
      p.scale.setScalar(1e18 / F); p.position.copy(sunW).multiplyScalar(RG / F * (1 - recentre(s))); p.material.uniforms.uInner.value = 0.34;
      p.material.uniforms.uA.value = smooth(15, 16.6, s.d) * (1 - smooth(20.1, 21.2, s.d));
      return s.d > 15 && s.d < 21.2 ? 1 : 0;
    }, p));
  }
  {
    const R = rng(77), pos = [], c = [], sz = [];
    const cs = ["#ffffff", "#dce6ff", "#a9bcff", "#ffd6a0", "#ff9fc0"].map(col);
    for (let i = 0; i < 26000; i++) {
      const r = Math.min(-Math.log(1 - R() * 0.97) * 0.30, 1.05), two = R() < 0.72;
      let th = 3.55 * Math.log(Math.max(r, 0.05)) + (R() < 0.5 ? 0 : Math.PI) + gauss(R) * (two ? 0.30 : 1.4);
      if (r < 0.16) th = R() * 6.28;
      pos.push(r * Math.cos(th), r * Math.sin(th), gauss(R) * (0.012 + 0.05 * Math.exp(-r * r / 0.012)));
      const k = r < 0.17 ? cs[3] : cs[Math.floor(R() * 5)], b = (0.18 + 0.7 * R() ** 4); c.push(k.r * b, k.g * b, k.b * b); sz.push(2.4 + 5 * R() ** 10);
    }
    const p = points({ pos, color: c, size: sz });
    const u = { uA: { value: 1 }, uPix: { value: 1 }, uNear: { value: 0 } };
    const disc = shaderQuad(DISC_FRAG, u, { size: 2.6 });
    const core = glow("#FFD9A0", 0);
    const g = group(disc, p); g.quaternion.copy(qG);
    L.push(layer((s, F, ctx) => {
      const k = RG / F * showGal(F), spin = 0.02 * (s.t - 20);
      g.scale.setScalar(k); g.position.copy(sunW).multiplyScalar(-(1 - (1 - recentre(s))) * RG / F);
      g.quaternion.copy(qG); const a = smooth(17.9, 19.6, s.d);
      const far = 1 - smooth(23.6, 24.6, s.d);
      u.uA.value = a * far * lerp(0.14, 1, smooth(19.5, 20.9, s.d)); u.uNear.value = 1 - smooth(18.8, 20.3, s.d);
      p.material.uniforms.uA.value = a * far * (1 - 0.75 * smooth(21.4, 22.6, s.d)) * 0.9;
      core.position.copy(g.position); core.scale.setScalar(k * 0.62); core.material.uniforms.uA.value = 0.34 * a * far;
      ctx.sun = { p: sunW.clone().multiplyScalar(k).add(g.position), a: win(s.d, 19.7, 20.1, 21.2, 21.6) };
      ctx.mw = { p: g.position.clone(), a: win(s.d, 21.9, 22.2, 23.2, 23.6) };
      void spin;
      return s.d > 17.9 && s.d < 24.6 ? 1 : 0;
    }, g, core));
  }

  /* Nhóm Địa phương: vị trí minh hoạ theo khoảng cách đặc trưng, thiên hà phóng to. */
  {
    const R = rng(23), pos = [], c = [], sz = [], big = [];
    const add = (p, tilt, r, hue) => { const u = { uA: { value: 1 }, uPix: { value: 1 }, uNear: { value: 0 } }; const q = shaderQuad(DISC_FRAG, u, { size: 2.6 }); q.quaternion.setFromEuler(new THREE.Euler(...tilt)); const gl = glow(hue, 0); big.push({ q, gl, p, r, u }); };
    add(V(1.55, 1.75, 0.3), [1.02, 0.35, 0.7], 1.38, "#FFDDB0");   // Andromeda
    add(V(2.35, 0.75, 0.9), [0.5, -0.5, 0.2], 0.55, "#CFE0FF");  // Tam Giác
    for (let i = 0; i < 80; i++) {
      const h = R() < 0.24 ? [0, 0, 0] : R() < 0.34 ? [1.55, 1.75, 0.3] : [0.7, 0.4, 0];
      const d = onSphere(R), r = 0.35 + (h[0] === 0.7 ? 4.2 : 1.35) * R() ** 0.8;
      pos.push(h[0] + d[0] * r, h[1] + d[1] * r * 0.8, h[2] + d[2] * r);
      const k = col(["#ffe6c4", "#d6e0ff", "#c4b5fd"][Math.floor(R() * 3)]), b = 0.5 + R() * 0.7; c.push(k.r * b, k.g * b, k.b * b); sz.push(6 + 11 * R() ** 3);
    }
    const p = points({ pos, color: c, size: sz });
    L.push(layer((s, F, ctx) => {
      const a = smooth(21.0, 21.9, s.d) * (1 - smooth(23.5, 24.4, s.d)), k = 1e22 / F;
      p.scale.setScalar(k); p.material.uniforms.uA.value = a;
      for (const b of big) {
        const sc = RG / F * showGal(F) * b.r; b.q.position.copy(b.p).multiplyScalar(k); b.gl.position.copy(b.q.position);
        b.q.scale.setScalar(sc); b.gl.scale.setScalar(sc * 0.8); b.u.uA.value = a; b.gl.material.uniforms.uA.value = 0.35 * a;
      }
      ctx.m31 = { p: big[0].q.position.clone(), r: big[0].q.scale.x * 0.45, a: win(s.d, 22.1, 22.4, 23.0, 23.3) };
      return a > 0 ? 1 : 0;
    }, p, ...big.flatMap((b) => [b.q, b.gl])));
  }

  /* Mạng lưới vũ trụ: sợi và khoảng rỗng, minh hoạ. */
  const web = (seed, nodes, per, tint, clip, slab = 9) => {
    const R = rng(seed), N = [], pos = [], c = [], sz = [];
    const cs = tint.map(col);
    let guard = 0;
    while (N.length < nodes && guard++ < 2e5) {
      const p = [R() * 2 - 1, R() * 2 - 1, R() * 2 - 1];
      if (Math.hypot(...p) > 1.04) continue;
      if (N.length % 3 && N.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.8 / Math.cbrt(nodes))) continue;
      N.push(p);
    }
    const push = (x, y, z, b, s) => { if (clip && Math.hypot(x, y, z) > 1) return; b *= 0.05 + 0.95 * Math.exp(-((z / slab) ** 2)); if (b < 0.02) return; pos.push(x, y, z); const k = cs[Math.floor(R() * cs.length)]; c.push(k.r * b, k.g * b, k.b * b); sz.push(s); };
    N.forEach((a, i) => {
      const near = N.map((q, j) => [Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]), j]).filter((x) => x[1] !== i).sort((x, y) => x[0] - y[0]).slice(0, 4);
      for (const [len, j] of near) {
        if (j < i && R() < 0.6) continue;
        const b = N[j], bow = onSphere(R).map((x) => x * len * 0.16), n = Math.round(per * len * 9);
        for (let k = 0; k < n; k++) {
          const t = R(), th = (0.05 + 0.17 * R() ** 2) / Math.cbrt(nodes), s4 = 4 * t * (1 - t);
          push(...[0, 1, 2].map((m) => a[m] + (b[m] - a[m]) * t + bow[m] * s4 + gauss(R) * th * 0.7), 0.12 + 0.45 * R() ** 3, 2.6 + 3 * R() ** 6);
        }
      }
      for (let k = 0; k < per * 0.35; k++) push(...a.map((x) => x + gauss(R) * 0.17 / Math.cbrt(nodes)), 0.2 + 0.5 * R(), 2.6 + 3.5 * R() ** 4);
    });
    return points({ pos, color: c, size: sz });
  };
  {
    const near = web(301, 300, 190, ["#ffffff", "#c4b5fd", "#93a8ff", "#ffd9b0"], false, 0.45);
    L.push(layer((s, F) => {
      near.scale.setScalar(4.5e25 / F); near.rotation.set(0.3, 0.02 * s.t, 0.2);
      near.material.uniforms.uA.value = smooth(22.4, 24.0, s.d) * (1 - smooth(25.0, 25.65, s.d)) * 1.15; // tan trước khi mép khối lộ ra thành quả cầu: dễ bị nhầm là vũ trụ quan sát được
      return s.d > 22.4 && s.d < 25.65 ? 1 : 0;
    }, near));
  }
  {
    const far = web(909, 620, 150, ["#ddd6fe", "#a78bfa", "#818cf8", "#f5c9ff", "#ffe0b8"], true, 0.26);
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), matte({ color: "#1b1147", rim: "#A58BFF", rimPow: 5, rimAmt: 1.25, alpha: 0.02, body: 0.25, spec: 0, glass: true }));
    shell.material.uniforms.uP.value.z = 0.0;
    L.push(layer((s, F) => {
      const k = M.universe / 2 / F, a = smooth(24.5, 25.4, s.d);
      far.scale.setScalar(k); far.rotation.set(0.25, 0.10 + 0.045 * (s.t - 28), 0.1);
      far.material.uniforms.uA.value = a * lerp(4.5, 0.62, smooth(25.5, 26.6, s.d)); // hạt trải rộng khi còn gần nên phải sáng hơn, kẻo giây 28 trống
      shell.scale.setScalar(k * 1.012); shell.material.uniforms.uFade.value = smooth(24.6, 25.4, s.d) * 0.85;
      return a > 0 ? 1 : 0;
    }, far, shell));
  }
  return L;
}

function worldUniforms(tex, pxA) {
  return { uF: { value: 1 }, uPitch: { value: 0 }, uD: { value: 2.2 }, uPixel: { value: pxA }, uHuman: { value: 1 }, uTime: { value: 0 }, uSkin: { value: 0 }, uT: { value: V(0, 0, 0.85) }, uEarth: { value: tex.earth }, uLand: { value: tex.land }, uExtra: { value: tex.extra } };
}

/* ================================================================== */
/* Phía vào                                                            */
/* ================================================================== */
export function inward(tex, pxA) {
  const L = [];
  const dIn = (s) => Math.min(s.d, 1e9), HIP = V(0, 0, 0.85), palm = V(...tex.human.palm);

  /* Trái tim (vẽ trước, người đè lên rồi tan đi: đi xuyên lòng bàn tay vào ngực) */
  L.push({ id: "heart", full: HEART_FRAG, uniforms: { uSc: { value: 1 }, uD: { value: 2.2 }, uPixel: { value: pxA }, uTime: { value: 0 }, uBeat: { value: 0 }, uDeep: { value: 0 }, uOff: { value: new THREE.Vector2() } }, update(s, F) {
    const u = this.uniforms, d = dIn(s); u.uSc.value = M.organ / F;
    const k = smooth(1.25, 2.2, d); u.uOff.value.set(lerp(-0.01, -0.06, k), lerp(0.09, -0.19, k)); u.uDeep.value = k * 1.15;
    const ph = (s.t % 0.85) / 0.85; u.uBeat.value = Math.exp(-(((ph - 0.12) / 0.07) ** 2)) + 0.5 * Math.exp(-(((ph - 0.34) / 0.07) ** 2));
    return smooth(0.55, 0.85, d) * (1 - smooth(2.2, 2.7, d));
  } });
  L.push({ id: "fibre", full: FIBRE_FRAG, uniforms: { uF: { value: 1 }, uPixel: { value: pxA }, uTime: { value: 0 } }, update(s, F) {
    this.uniforms.uF.value = F; return smooth(1.75, 2.35, dIn(s)) * (1 - smooth(4.15, 4.6, dIn(s)));
  } });
  L.push({ id: "world", full: WORLD_FRAG, uniforms: worldUniforms(tex, pxA), update(s, F) {
    const u = this.uniforms, d = dIn(s); u.uF.value = F; u.uPitch.value = 0.05; u.uTime.value = s.t;
    const k = smooth(0, 0.62, d); u.uT.value.lerpVectors(HIP, palm, k);
    return 1 - smooth(0.80, 1.10, d);
  } });
  L.push(humanLayer(tex.human, (s) => ({ pitch: 0.05, target: HIP.clone().lerp(palm, smooth(0, 0.62, dIn(s))), alpha: 1 - smooth(0.80, 1.10, dIn(s)) })));

  const sph = new THREE.SphereGeometry(1, 96, 64), sphLo = new THREE.SphereGeometry(1, 32, 22);

  /* Mô → một tế bào. Đơn vị: đường kính tế bào. */
  {
    const R = rng(61), cells = [], nuc = [];
    for (let i = -11; i <= 11; i++) for (let j = -10; j <= 10; j++) for (let k = -1; k <= 0; k++) {
      if (!i && !j && !k) continue;
      const p = [(i + (j & 1) * 0.5 + (R() - 0.5) * 0.22) * 1.02, (j * 0.88 + (R() - 0.5) * 0.2) * 1.02, k * 0.85 - 0.05 + (R() - 0.5) * 0.25];
      const h = R(), c = col(h < 0.6 ? "#1FB9B0" : h < 0.85 ? "#2A93C9" : "#5B7BE0");
      cells.push({ p, s: [0.47 + 0.05 * R(), 0.46 + 0.05 * R(), 0.45], c });
      nuc.push({ p: [p[0] + (R() - 0.5) * 0.12, p[1] + (R() - 0.5) * 0.12, p[2]], s: 0.18 + 0.03 * R() });
    }
    const mC = matte({ color: "#ffffff", rim: "#5FF0DF", rimPow: 2.2, rimAmt: 0.75, alpha: 0.12, spec: 0.35, glass: true, bump: 0.35, freq: 3.2, mottle: 0.5 });
    const mN = matte({ color: "#6D4BD8", rim: "#C4B5FD", rimAmt: 0.5, alpha: 0.62, spec: 0.2, glass: true, bump: 0.7, freq: 3.6, mottle: 0.9 });
    const tissue = group(instanced(sphLo, mN, nuc), instanced(sphLo, mC, cells));
    // tế bào tâm
    const geo = new THREE.SphereGeometry(0.5, 96, 64), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), w = 1 + 0.045 * Math.sin(5 * x + 2) * Math.cos(6 * y) + 0.03 * Math.sin(9 * z + 4 * x); P.setXYZ(i, x * w, y * w, z * w); }
    geo.computeVertexNormals();
    const mem = matte({ color: "#178f8c", rim: "#7BFFEA", rimPow: 2.4, rimAmt: 0.95, alpha: 0.12, spec: 0.5, glass: true, bump: 0.3, freq: 9, mottle: 0.5 });
    const mito = matte({ color: "#F08A24", rim: "#FFD9A0", rimAmt: 0.45, stripes: 26, bump: 0.35, freq: 5, mottle: 0.3 }), ves = matte({ color: "#ffffff", rim: "#ffffff", rimAmt: 0.3, bump: 0.45, freq: 3.5, mottle: 0.35, spec: 0.3 }), er = matte({ color: "#3F7BE8", rim: "#9CC8FF", rimAmt: 0.5 });
    const mi = [], ve = [];
    for (let i = 0; i < 20; i++) { const d = onSphere(R), r = 0.31 + 0.08 * R(); if (d[2] > 0.72) continue; mi.push({ p: d.map((x) => x * r), s: [0.066 + 0.02 * R(), 0.028, 0.028], q: new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), V(...onSphere(R))) }); }
    for (let i = 0; i < 110; i++) { const d = onSphere(R), r = 0.27 + 0.17 * R(); ve.push({ p: d.map((x) => x * r), s: 0.007 + 0.013 * R() ** 2, c: col(["#34D399", "#F472B6", "#FDE68A", "#7DD3FC"][Math.floor(R() * 4)]) }); }
    const ers = [];
    for (let i = 0; i < 5; i++) { const a0 = 2.2 + i * 0.12; const pts = Array.from({ length: 26 }, (_, k) => { const a = a0 + k * 0.075, r = 0.245 + i * 0.021 + 0.006 * Math.sin(k * 0.9 + i); return V(r * Math.cos(a), r * Math.sin(a), 0.03 * Math.sin(a * 2) - 0.02); }); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.0065, 8), er); m.scale.z = 3.2; ers.push(m); }
    const nucleusShell = new THREE.Mesh(new THREE.SphereGeometry(0.215, 64, 44), matte({ color: "#5B34C9", rim: "#D6C9FF", rimPow: 2.2, rimAmt: 0.9, alpha: 0.28, spec: 0.45, glass: true, bump: 0.25, freq: 30, mottle: 0.5 }));
    const mm = new THREE.Mesh(geo, mem);
    const inner = group(instanced(sphLo, mito, mi), instanced(sphLo, ves, ve), ...ers);
    // sợi nhiễm sắc: cuộn chỉ trong nhân; một sợi đi qua đúng tâm theo hướng DNA
    const thr = [], tc = ["#8B7BFF", "#5FC8FF", "#B78BFF", "#58E0D0"].map((h) => matte({ color: h, rim: "#E5DDFF", rimAmt: 0.38, spec: 0.22, beads: [330, 12], bump: 0.3, freq: 260, mottle: 0.35 }));
    for (let i = 0; i < 26; i++) {
      const pts = []; let p = V(...onSphere(R)).multiplyScalar(0.12 * Math.cbrt(R())); const dir = V(...onSphere(R));
      if (i === 0) { for (const t of [-0.17, -0.12, -0.07, -0.03, 0, 0.03, 0.07, 0.12, 0.17]) pts.push(AX.clone().multiplyScalar(t).add(V(0.02 * Math.sin(t * 40) * smooth(0.02, 0.08, Math.abs(t)), 0, 0.012 * smooth(0.03, 0.1, Math.abs(t))))); }
      else for (let k = 0; k < 13; k++) { dir.add(V(gauss(R), gauss(R), gauss(R)).multiplyScalar(0.55)).normalize(); p = p.clone().addScaledVector(dir, 0.036); if (p.length() > 0.175) { p.multiplyScalar(0.9); dir.addScaledVector(p, -6).normalize(); } const q = p.clone(); if (Math.hypot(q.x, q.y) < 0.03 && q.z > -0.02) q.z -= 0.05; pts.push(q); }
      thr.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.0027, 18), tc[i % 4]));
      if (i) for (const e of [pts[0], pts[pts.length - 1]]) { const b = new THREE.Mesh(sphLo, tc[i % 4]); b.scale.setScalar(0.0027); b.position.copy(e); thr.push(b); }
    }
    const threads = group(...thr);
    const g = group(threads, inner, nucleusShell, mm);
    L.push(layer((s, F) => {
      const d = dIn(s), k = M.cell / F; g.scale.setScalar(k); tissue.scale.setScalar(k); g.rotation.y = 0; 
      mC.uniforms.uFade.value = 1 - 0.55 * smooth(4.7, 5.4, d); const gone = 1 - smooth(5.4, 6.1, d); mC.uniforms.uFade.value *= gone; mN.uniforms.uFade.value = mC.uniforms.uFade.value; for (const m of [mito, ves, er]) m.uniforms.uFade.value = 1 - smooth(5.7, 6.3, d);
      tissue.visible = d < 6.2; mm.visible = d < 6.1; mem.uniforms.uFade.value = 1 - smooth(5.45, 6.05, d); inner.visible = d < 6.35;
      nucleusShell.material.uniforms.uFade.value = 1 - smooth(5.9, 6.45, d);
      return smooth(4.05, 4.45, d) * (1 - smooth(6.8, 7.35, d));
    }, tissue, g));
  }

  /* DNA quấn quanh hạt histone → xoắn kép. Đơn vị: nanômét. */
  {
    const nm = 1e-9, up = V(0, 0, 1), e1 = AX.clone().cross(up).normalize(), e2 = AX.clone().cross(e1).normalize(), R = rng(88);
    const his = [], turns = [], thread = matte({ color: "#5FD8E8", rim: "#E6FEFF", rimAmt: 0.6 });
    const link = []; // nucleosome hai đầu, đoạn giữa để trống cho xoắn kép
    for (let side = -1; side <= 1; side += 2) {
      let c = AX.clone().multiplyScalar(side * 26), prev = AX.clone().multiplyScalar(side * 13);
      for (let i = 0; i < 9; i++) {
        const ax = V(...onSphere(R)), a1 = ax.clone().cross(V(0.3, 0.5, 0.8)).normalize(), a2 = ax.clone().cross(a1);
        his.push({ p: c.toArray(), s: 3.3 });
        const pts = [prev.clone()];
        for (let k = 0; k <= 34; k++) { const t = k / 34, a = -t * 1.65 * 6.2832; pts.push(c.clone().addScaledVector(a1, 4.3 * Math.cos(a)).addScaledVector(a2, 4.3 * Math.sin(a)).addScaledVector(ax, (t - 0.5) * 4.4)); }
        turns.push(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "centripetal"), 150, 1.0, 10), thread));
        prev = pts[pts.length - 1];
        c = c.clone().addScaledVector(AX, side * (8 + 4 * R())).add(V(gauss(R), gauss(R), gauss(R) * 0.6 - 0.4).multiplyScalar(6.5));
      }
      link.push(side);
    }
    const histone = instanced(sph, matte({ color: "#8B5CF6", rim: "#D9CCFF", rimAmt: 0.45, bump: 0.9, freq: 2.6, mottle: 0.5, spec: 0.35 }), his);
    // xoắn kép PHẢI: (r cosθ, r sinθ, +pθ/2π) trong hệ (e1, e2, AX) thuận tay phải
    const F1 = e1, F2 = AX.clone().cross(e1).normalize();
    const at = (z, ph, r) => { const a = (z / 3.4) * 6.28318 + ph; return AX.clone().multiplyScalar(z).addScaledVector(F1, r * Math.cos(a)).addScaledVector(F2, r * Math.sin(a)); };
    const Lh = 14, groove = 2.45; // rãnh lớn / rãnh nhỏ không đều nhau
    const strand = (ph, m) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 170 }, (_, i) => at(-Lh + (2 * Lh * i) / 169, ph, 0.92))), 900, 0.13, 12), m);
    const mA = matte({ color: "#19C5A0", rim: "#C8FFF0", rimAmt: 0.45, spec: 0.55, bump: 0.06, freq: 4, mottle: 0.16 }), mB = matte({ color: "#1F9BE8", rim: "#CDEBFF", rimAmt: 0.45, spec: 0.55, bump: 0.06, freq: 4, mottle: 0.16 });
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 14), rungs = [], phos = [];
    const bc = ["#F59E0B", "#EF5DA8", "#22C55E", "#8B5CF6"].map(col), nb = Math.floor((2 * Lh) / 0.34);
    for (let i = 0; i < nb; i++) {
      const z = -Lh + i * 0.34, a = at(z, 0, 0.88), b = at(z, groove, 0.88), m = a.clone().lerp(b, 0.5), t = Math.floor(R() * 4), pair = [[0, 1], [1, 0], [2, 3], [3, 2]][t];
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), len = a.distanceTo(b) / 2;
      rungs.push({ p: a.clone().lerp(m, 0.49).toArray(), q, s: [0.085, len * 0.95, 0.085], c: bc[pair[0]] }, { p: b.clone().lerp(m, 0.49).toArray(), q, s: [0.085, len * 0.95, 0.085], c: bc[pair[1]] });
      phos.push({ p: at(z, 0, 0.95).toArray(), s: 0.19, c: col("#7CF3D3") }, { p: at(z, groove, 0.95).toArray(), s: 0.19, c: col("#8AD4FF") });
    }
    const helix = group(strand(0, mA), strand(groove, mB), instanced(cyl, matte({ rimAmt: 0.25 }), rungs), instanced(sphLo, matte({ rimAmt: 0.35, spec: 0.6 }), phos));
    const beads = group(histone, ...turns);
    L.push(layer((s, F) => {
      const d = dIn(s), k = nm / F; 
      const spin = 0.35 * (s.t - 10.5); helix.quaternion.setFromAxisAngle(AX, spin);
      beads.scale.setScalar(k); helix.scale.setScalar(k);
      const back = AXB.clone().multiplyScalar(-1.55 * k * smooth(8.85, 9.5, d)); helix.position.copy(back); beads.position.copy(back);
      beads.visible = d < 9.2;
      return smooth(6.55, 7.0, d) * (1 - smooth(9.75, 10.15, d));
    }, beads, helix));
  }

  /* Phân tử nước. Đơn vị: bề rộng phân tử (0,28 nm). Góc H–O–H = 104,5°. */
  const water = () => {
    const half = (104.5 / 2) * Math.PI / 180, b = 0.0958 / 0.28;
    return [V(0, 0, 0), V(-Math.sin(half) * b, -Math.cos(half) * b, 0), V(Math.sin(half) * b, -Math.cos(half) * b, 0)];
  };
  {
    const R = rng(404), mO = matte({ color: "#E5322D", rim: "#FFC2B0", rimAmt: 0.55, spec: 0.8 }), mH = matte({ color: "#B9C6DA", rim: "#ffffff", rimAmt: 0.45, spec: 0.7 });
    const O = [], H = [], w = water();
    for (let i = 0; i < 26; i++) {
      const p = V((R() - 0.5) * 9, (R() - 0.5) * 8, -1.6 - R() * 5); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...onSphere(R)));
      const c = w.map((v) => v.clone().applyQuaternion(q).add(p).toArray()); O.push({ p: c[0], s: 0.3 }); H.push({ p: c[1], s: 0.205 }, { p: c[2], s: 0.205 });
    }
    const others = group(instanced(sphLo, mO, O), instanced(sphLo, mH, H));
    const mO1 = matte({ color: "#E5322D", rim: "#FFC2B0", rimAmt: 0.7, spec: 0.8, alpha: 0.98, glass: true }), mH1 = matte({ color: "#B9C6DA", rim: "#ffffff", rimAmt: 0.5, spec: 0.7 });
    const o1 = new THREE.Mesh(sph, mO1); o1.scale.setScalar(0.3); const hs = instanced(sph, mH1, w.slice(1).map((v) => ({ p: v.toArray(), s: 0.205 })));
    const me = group(hs, o1);
    L.push(layer((s, F) => {
      const d = dIn(s), k = M.molecule / F; others.scale.setScalar(k); me.scale.setScalar(k); me.quaternion.setFromEuler(new THREE.Euler(0.12, 0.35 * Math.sin((s.t - 11.7) * 0.7), -0.12)); others.rotation.z = 0.05 * (s.t - 12);
      mO1.uniforms.uP.value.z = lerp(1, 0.05, smooth(9.95, 10.4, d)); mO1.uniforms.uFade.value = 1 - smooth(10.25, 10.6, d);
      return smooth(9.0, 9.45, d) * (1 - smooth(10.15, 10.65, d));
    }, others, me));
  }

  /* Nguyên tử: đám mây xác suất, không vẽ quỹ đạo. Đơn vị: đường kính nguyên tử. */
  const NB = [];
  {
    const R = rng(1234), pos = [], c = [], sz = [];
    const a1 = col("#67E8F9"), a2 = col("#8B9CFF"), a3 = col("#E0FBFF");
    for (let i = 0; i < 30000; i++) {
      const inner = R() < 0.16, r = inner ? Math.abs(gauss(R)) * 0.035 + 0.01 : Math.max(0.03, 0.22 + gauss(R) * 0.105), d = onSphere(R);
      pos.push(d[0] * r, d[1] * r, d[2] * r); const k = inner ? a3 : R() < 0.5 ? a1 : a2, b = 0.10 + 0.30 * R(); c.push(k.r * b, k.g * b, k.b * b); sz.push(3 + 5 * R() ** 4);
    }
    const p = points({ pos, color: c, size: sz }), haze = glow("#2AB8E0", 0), core = glow("#FFD9A8", 0.05);
    L.push(layer((s, F) => {
      const d = dIn(s), k = M.atom / F, a = smooth(9.95, 10.4, d); p.scale.setScalar(k); p.rotation.set(0.2, 0.25 * s.t, 0);
      p.material.uniforms.uA.value = a * (1 - smooth(11.4, 12.4, d)) * 1.5; haze.scale.setScalar(k * 1.7); haze.material.uniforms.uA.value = 0.55 * a * (1 - smooth(10.7, 11.8, d));
      // hạt nhân: thật ra nhỏ hơn điểm ảnh, vẽ thành đốm sáng cho tới khi đủ lớn
      core.scale.setScalar(Math.max(0.11, 1.9 * M.nucleus / F)); core.material.uniforms.uA.value = a * (1 - 0.8 * smooth(12.7, 13.7, d)); 
      return a * (1 - smooth(14.2, 14.8, d));
    }, haze, p, core));
  }

  /* Hạt nhân (8 proton + 8 neutron) → proton → quark. */
  {
    const R = rng(71); // xếp 16 hạt bằng phép giãn đẩy tất định
    for (let i = 0; i < 16; i++) NB.push(V(...onSphere(R)).multiplyScalar(0.3 * Math.cbrt(R() + 0.05)));
    for (let it = 0; it < 500; it++) {
      for (let i = 0; i < 16; i++) for (let j = 0; j < i; j++) { const v = NB[i].clone().sub(NB[j]), l = v.length() || 1e-3, o = 0.262 - l; if (o > 0) { v.multiplyScalar((o / l) * 0.5); NB[i].add(v); NB[j].sub(v); } }
      for (const p of NB) p.multiplyScalar(0.992);
    }
    NB.sort((a, b) => b.z - a.z); // NB[0]: proton phía trước
    const mP = matte({ color: "#E8443C", rim: "#FFB9A0", rimAmt: 0.75, spec: 0.5, swirl: 0.55, freq: 2.6, bump: 0.12 }), mN = matte({ color: "#2F74E6", rim: "#A9D2FF", rimAmt: 0.75, spec: 0.5, swirl: 0.55, freq: 2.6, bump: 0.12 });
    const types = [0, 1, 1, 0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0]; const balls = NB.map((p, i) => new THREE.Mesh(sph, types[i] ? mN : mP));
    const mP0 = matte({ color: "#E8443C", rim: "#FFB9A0", rimAmt: 0.75, spec: 0.5, swirl: 0.55, freq: 2.6, bump: 0.12, alpha: 1, glass: true }); balls[0].material = mP0;
    const cluster = group(...balls), halo = glow("#FF9A6B", 0);
    const tgt = (s) => NB[0].clone().multiplyScalar(smooth(13.9, 14.75, dIn(s)));
    L.push(layer((s, F) => {
      const d = dIn(s), k = M.nucleus / F, t = tgt(s);
      const rad = lerp(0.142, 0.0855, smooth(14.05, 14.8, d));
      balls.forEach((b, i) => { const j = i ? 0.006 : 0; b.position.copy(NB[i]).sub(t).add(V(Math.sin(s.t * 5 + i * 2.1) * j, Math.sin(s.t * 4.3 + i * 3.3) * j, Math.sin(s.t * 4.7 + i) * j)); b.scale.setScalar(rad); });
      for (const m of [mP, mN, mP0]) { m.uniforms.uT.value = s.t; m.uniforms.uAO.value.set(-t.x * k, -t.y * k, -t.z * k - 2.2, 0.8 * (1 - smooth(14.2, 14.8, d))); } // khe giữa các hạt tối lại
      cluster.scale.setScalar(k); halo.scale.setScalar(k * 1.9); halo.position.copy(t).multiplyScalar(-k); halo.position.z = -0.5 * k; halo.material.uniforms.uA.value = 0.5 * (1 - smooth(14.2, 14.8, d));
      mP0.uniforms.uP.value.z = lerp(1, 0.0, smooth(14.4, 14.9, d)); mP0.uniforms.uFade.value = 1 - smooth(14.7, 15.1, d);
      return smooth(12.7, 13.4, d) * (1 - smooth(14.85, 15.3, d));
    }, halo, cluster));

    const shell = new THREE.Mesh(sph, matte({ color: "#B03A46", rim: "#FFB4A0", rimPow: 2.2, rimAmt: 0.95, alpha: 0.16, spec: 0.45, glass: true, swirl: 0.9, freq: 2.2 }));
    const quarkC = ["#FF6B5E", "#FF6B5E", "#5FA8FF"], qs = quarkC.map((h) => glow(h, 0.24));
    const NG = 150, gp = points({ pos: new Array(NG * 9).fill(0), color: new Array(NG * 3).fill(0).flatMap((_, i) => { const b = 0.35 + 0.4 * ((i * 7919) % 97) / 97; return [1.0 * b, 0.78 * b, 0.32 * b]; }), size: new Array(NG * 3).fill(7) });
    const qAt = (i, t) => { const a = 0.55 * (t - 17) + (i * Math.PI * 2) / 3 + 1.1; return V(0.27 * Math.cos(a), 0.27 * Math.sin(a), 0.07 * Math.sin(a * 1.7 + i)); };
    L.push(layer((s, F, ctx) => {
      const d = dIn(s), tt = Math.min(s.t, 2 + 18.23), k = M.proton / F, foc = smooth(15.15, 15.95, d), q = [0, 1, 2].map((i) => qAt(i, tt)), t = q[0].clone().multiplyScalar(foc);
      const a = smooth(14.45, 14.95, d);
      shell.material.uniforms.uT.value = tt; shell.scale.setScalar(k * 0.5); shell.position.copy(t).multiplyScalar(-k); shell.material.uniforms.uFade.value = a * (1 - smooth(15.4, 15.95, d));
      q.forEach((p, i) => { qs[i].position.copy(p).sub(t).multiplyScalar(k); qs[i].scale.setScalar(i ? 0.2 : lerp(0.2, 0.15, smooth(16, 18, d))); qs[i].material.uniforms.uCore.value = i ? 0.24 : lerp(0.24, 0, smooth(15.6, 16.8, d)); qs[i].material.uniforms.uA.value = a * (i ? 1 - smooth(16.2, 16.8, d) : 1) * 1.1; });
      ctx.quarks = q.map((p, i) => ({ name: "uud"[i], p: p.clone().sub(t).multiplyScalar(k), a: win(d, 14.75, 14.95, 15.25, 15.45) })).filter((x) => x.a > 0); // proton: hai quark u, một quark d
      const arr = gp.geometry.attributes.position;
      for (let e = 0; e < 3; e++) for (let i = 0; i < NG; i++) {
        const u = i / (NG - 1), p = q[e].clone().multiplyScalar(1 - u); const nx = -q[e].y / 0.27, ny = q[e].x / 0.27, w = Math.sin(u * 44 - s.t * 9 + e * 2) * 0.030 * Math.sin(Math.PI * Math.min(u * 1.15 + 0.05, 1));
        p.x += nx * w; p.y += ny * w; p.z += Math.cos(u * 44 - s.t * 9) * 0.03; p.sub(t); arr.setXYZ(e * NG + i, p.x, p.y, p.z);
      }
      arr.needsUpdate = true; gp.scale.setScalar(k); gp.material.uniforms.uA.value = a * (1 - smooth(15.2, 15.6, d)) * 1.3;
      return a;
    }, shell, gp, ...qs));
  }

  /* Vòng giới hạn 10⁻¹⁸ m: nét đứt, bên trong chỉ có nhiễu lấp lánh, không có vật. */
  {
    const u = { uA: { value: 1 }, uT: { value: 0 }, uFl: { value: 0 } };
    const ring = shaderQuad(`precision highp float; in vec2 vP; out vec4 o; uniform float uA,uT,uFl; void main(){ float r=length(vP)*2., th=atan(vP.y,vP.x); float w=fwidth(r); float l=smoothstep(w*3.6,w*2.2,abs(r-1.)); float ds=smoothstep(.0,.08,abs(fract(th/6.28318*36.+uT*.12)-.5)-.18);
      float g=exp(-abs(r-1.)*16.)*.35; float inn=smoothstep(1.,.0,r)*.02; float wv=exp(-pow((r-1.-uFl*1.6)*5.,2.))*max(0.,1.-uFl)*smoothstep(0.,.28,uFl)*.6; o=vec4(vec3(1.,.80,.25)*(l*ds*1.5+g+inn*step(r,1.)+wv)*uA,0.); }`, u, { size: 4, blend: "add" });
    const R = rng(31), pos = [], c = [], sz = [], ph = [];
    for (let i = 0; i < 260; i++) { const d = onSphere(R), r = 0.47 * R() ** 0.6; pos.push(d[0] * r, d[1] * r, d[2] * r); const b = 0.6 + 0.6 * R(); c.push(b, 0.82 * b, 0.36 * b); sz.push(4 + 7 * R() ** 3); ph.push(R() * 6.28, 1.5 + 4 * R()); }
    const base = Float32Array.from(c), p = points({ pos, color: c, size: sz });
    L.push(layer((s, F) => {
      const d = dIn(s), k = M["quark-limit"] / F; ring.scale.setScalar(k); p.scale.setScalar(k); p.rotation.z = 0.05 * s.t;
      const a = smooth(16.0, 17.0, d); u.uA.value = a * (0.85 + 0.15 * Math.sin(s.t * 3.2)); u.uT.value = s.t; u.uFl.value = clamp(s.sinceHold / 0.9);
      const at = p.geometry.attributes.color; for (let i = 0; i < 260; i++) { const f = 0.5 + 0.5 * Math.sin(s.t * ph[2 * i + 1] + ph[2 * i]); at.setXYZ(i, base[3 * i] * f, base[3 * i + 1] * f, base[3 * i + 2] * f); } at.needsUpdate = true;
      p.material.uniforms.uA.value = smooth(16.9, 18.1, d) * 0.9; return a;
    }, ring, p));
  }
  return L;
}
/** Hướng trục DNA trên màn hình, và hướng lùi ra sau của nó. */
const AX = V(0.50, 0.85, 0.12).normalize();
const AXB = V(0.55, -0.25, 1).normalize();

export { dust };
