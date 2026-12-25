/** Nửa dưới: phóng VÀO. Cùng một người, cùng tốc độ, chiều ngược lại. */
import * as THREE from "three";
import { backdrop, farStars, floorSize, glow, logDust, order, place, points, setAll, soft, solid } from "./kit.js";
import { handGeometry, heartGeometry } from "./sdf.js";
import { E, S } from "./timeline.js";
import { clamp, lerp, rng, smooth, win } from "./util.js";

const CY = "#22D3EE";
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const HAND = [0, 0.375, 0.24]; // trước ngực, mét, gốc ở giữa thân
const HEART = [0.012, 0.37, 0.01];

function tube(pts, r, seg, rad = 8, closed = false) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, "centripetal"), seg, r, rad, closed);
}
/** Gộp nhiều hình (có màu riêng) thành một. */
function merge(list) {
  const pos = [], nor = [], col = [], idx = [];
  for (const { g, c = "#ffffff" } of list) {
    const base = pos.length / 3;
    const k = new THREE.Color(c);
    for (const x of g.attributes.position.array) pos.push(x);
    for (const x of g.attributes.normal.array) nor.push(x);
    for (let i = 0; i < g.attributes.position.count; i += 1) col.push(k.r, k.g, k.b);
    const ix = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    for (const i of ix) idx.push(i + base);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  o.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  o.setIndex(idx);
  return o;
}
const cyl = (a, b, r, rad = 10) => {
  const d = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, d.length(), rad, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  return g.translate(...a.clone().add(b).multiplyScalar(0.5).toArray());
};
const ball = (p, r, s = 20) => new THREE.SphereGeometry(r, s, Math.ceil(s * 0.7)).translate(p.x, p.y, p.z);

function heart() {
  const geo = heartGeometry();
  const mat = soft({
    color: "#c4242e", rim: "#ff9d7a", rimPower: 0.6, amb: 0.2, spec: 0.55, near: 0.42, keyColor: "#ffe9d8",
    uniforms: { uE: { value: 0 } },
    head: "uniform float uE;",
    body: `
    float up=smoothstep(.022,.04,vO.y);float blue=smoothstep(.0,.012,-vO.x-.012+vO.y*.12)*up;float pul=smoothstep(.0,.006,vO.x*.6+vO.z-.006)*smoothstep(.03,.045,vO.y)*smoothstep(-.004,.006,vO.x);
    vec3 mus=mix(vec3(.42,.035,.045),vec3(.78,.16,.13),fbm(vO*vec3(90.,60.,90.)));float fat=smoothstep(.55,.7,fbm(vO*46.+3.))*smoothstep(-.012,.03,vO.y)*(1.-up);
    c=mix(mus,vec3(.86,.62,.36),fat*.6);c=mix(c,vec3(.75,.17,.15),up);c=mix(c,vec3(.16,.22,.5),clamp(blue,0.,1.)*.85);c=mix(c,vec3(.26,.2,.46),pul*.7);
    // mạch vành: nhánh uốn trên mặt thất
    vec2 q=vO.xy+.0035*vec2(sin(vO.y*170.),sin(vO.x*190.));float cv=min(abs(q.x-.003-q.y*.42),min(abs(q.x+.016-(.02-q.y)*.35+.012),abs((q.y+.006)-(q.x-.02)*-1.2)));
    float ves=(1.-smoothstep(.0009,.0019,cv))*(1.-up)*step(0.,vO.z);c=mix(c,vec3(.93,.33,.2),ves*.8);
    // bó cơ: lộ dần khi lại gần
    float k=smoothstep(-1.1,-2.1,uE);vec3 r=vO+.002*vec3(fbm(vO*120.),fbm(vO*120.+5.),0.);float st=.5+.5*sin((r.x*.75+r.y)*2600.);float st2=.5+.5*sin((r.x*.75+r.y)*760.+fbm(vO*300.)*3.);
    c*=mix(1.,.45+.55*st2+.5*st,k*(1.-up));`,
  });
  return solid(geo, mat);
}

/** Bó sợi cơ: trụ dài, vân ngang; bán kính khung ~ 3 mm. */
function fibres() {
  const R = rng(61);
  const list = [];
  for (let y = -13; y <= 13; y += 1)
    for (let z = -5; z <= 0; z += 1) {
      const oy = (y + (z & 1) * 0.5) * 0.172 + R.gauss() * 0.008, oz = z * 0.15 - 0.09;
      const pts = [];
      const p1 = R() * 6, p2 = R() * 6;
      for (let i = 0; i <= 32; i += 1) pts.push(V(-3.4 + i * 0.2125, oy + 0.018 * Math.sin(i * 0.7 + p1), oz + 0.018 * Math.sin(i * 0.6 + p2)));
      list.push({ g: tube(pts, 0.079 * R.range(0.92, 1.05), 90, 14), c: new THREE.Color().setHSL(R.range(0.985, 1.02) % 1, 0.62, R.range(0.4, 0.52)) });
    }
  const mat = soft({ color: "#ffffff", rim: "#ff8f78", rimPower: 0.7, amb: 0.16, spec: 0.35, near: 0.5, vertexColors: true,
    body: "float b=.5+.5*sin(vO.x*230.+fbm(vO*vec3(9.,30.,30.))*4.);c*=.62+.5*smoothstep(.2,.8,b);c*=.75+.5*fbm(vO*vec3(8.,60.,60.));" });
  const g = solid(merge(list), mat);
  g.rotation.z = 0.62;
  return g;
}

const membraneBody = "float q=fbm(vO*9.+uTime*.12);float ed=pow(1.-clamp(dot(n,v),0.,1.),1.7);a=.10+.75*ed+.08*q;em=uRimColor*ed*.35;";

function cell() {
  const g = new THREE.Group();
  const R = rng(17);
  const shellGeo = new THREE.SphereGeometry(0.5, 96, 72);
  const q = shellGeo.attributes.position;
  for (let i = 0; i < q.count; i += 1) {
    const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
    const b = 1 + 0.028 * Math.sin(x * 9 + 1) * Math.sin(y * 8 + 2) + 0.02 * Math.sin(z * 13 + x * 7);
    q.setXYZ(i, x * b, y * b, z * b);
  }
  shellGeo.computeVertexNormals();
  const shell = new THREE.Mesh(shellGeo, soft({ color: "#1b6f86", rim: "#7ff0ff", rimPower: 0.9, amb: 0.35, spec: 0.7, near: 0.35, depthWrite: false, body: membraneBody }));
  shell.renderOrder = 9;
  const org = [];
  // ti thể
  for (let i = 0; i < 26; i += 1) {
    const d = R.dir(); const r = R.range(0.335, 0.42);
    const c = V(...d).multiplyScalar(r);
    const t = V(...R.dir()).cross(V(...d)).normalize();
    const s = R.range(0.035, 0.06);
    org.push({ g: tube([c.clone().addScaledVector(t, -s), c.clone().addScaledVector(V(...d), 0.012), c.clone().addScaledVector(t, s)], 0.0225, 16, 12), c: "#ff9a3d" });
    org.push({ g: ball(c.clone().addScaledVector(t, -s), 0.0225, 12), c: "#ff9a3d" }, { g: ball(c.clone().addScaledVector(t, s), 0.0225, 12), c: "#ff9a3d" });
  }
  // túi, lysosome, ribosome
  for (let i = 0; i < 46; i += 1) org.push({ g: ball(V(...R.dir()).multiplyScalar(R.range(0.32, 0.45)), R.range(0.008, 0.02), 12), c: ["#46e0b0", "#ff7fb8", "#ffe07a"][i % 3] });
  const inner = solid(merge(org), soft({ color: "#ffffff", rim: "#c9fbff", rimPower: 0.35, amb: 0.3, spec: 0.5, near: 0.35, vertexColors: true }));
  // lưới nội chất: các dải uốn quanh nhân
  const er = [];
  for (let k = 0; k < 5; k += 1) {
    const rr = 0.292 + k * 0.014;
    const ge = new THREE.SphereGeometry(rr, 48, 20, 2.4 + k * 0.1, 2.1 - k * 0.12, 0.95, 0.9);
    er.push({ g: ge, c: k % 2 ? "#3f7fd8" : "#5aa7f2" });
  }
  const erM = solid(merge(er), soft({ color: "#fff", rim: "#9fd0ff", rimPower: 0.4, amb: 0.3, side: THREE.DoubleSide, near: 0.35, vertexColors: true }));
  order(inner, 2); order(erM, 2);
  const nuc = new THREE.Mesh(new THREE.SphereGeometry(0.262, 96, 72), soft({ color: "#6b3fd6", rim: "#d2b8ff", rimPower: 0.9, amb: 0.3, spec: 0.35, near: 0.35, depthWrite: false,
    body: "float ed=pow(1.-clamp(dot(n,v),0.,1.),1.5);vec3 g=vO*52.;float po=smoothstep(.72,.8,vn(g));a=.34+.6*ed;c*=1.-.55*po;em=uRimColor*ed*.2;" }));
  nuc.renderOrder = 8;
  g.add(inner, erM, nuc, shell);
  g.userData = { inner, erM, nuc, shell };
  return g;
}

/** Mô: các tế bào kề nhau quanh tế bào ở tâm. */
function tissue() {
  const R = rng(29);
  const list = [];
  for (let x = -15; x <= 15; x += 1)
    for (let y = -15; y <= 15; y += 1)
      for (let z = -3; z <= 1; z += 1) {
        const p = V((x + (y & 1) * 0.5 + (z & 1) * 0.5) * 1.08, y * 0.95 + (z & 1) * 0.3, z * 0.92);
        if (p.length() < 0.75 || (p.z > 0.5 && Math.hypot(p.x, p.y) < 1.2)) continue;
        p.add(V(R.gauss(), R.gauss(), R.gauss()).multiplyScalar(0.15));
        list.push([p, R.range(0.9, 1.06), R()]);
      }
  const geo = new THREE.SphereGeometry(0.5, 24, 16);
  const m = new THREE.InstancedMesh(geo, soft({ color: "#1b8298", rim: "#76e6f5", rimPower: 0.55, amb: 0.3, spec: 0.45, near: 1.5, depthWrite: false, body: membraneBody }), list.length);
  const k = solid(new THREE.SphereGeometry(0.21, 14, 10), soft({ color: "#7a4be0", rim: "#d2b8ff", rimPower: 0.5, amb: 0.35, near: 1.5 }), list.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color();
  list.sort((a, b) => a[0].z - b[0].z).forEach(([p, s, h], i) => {
    M.compose(p, Q, V(s, s, s)); m.setMatrixAt(i, M);
    m.setColorAt(i, c.setHSL(0.48 + h * 0.1, 0.45, 0.6 + h * 0.3));
    M.compose(p.clone().add(V(0.06 * h, 0.05 - 0.1 * h, 0)), Q, V(s, s, s)); k.userData.main.setMatrixAt(i, M);
  });
  m.frustumCulled = false; m.renderOrder = 4;
  const g = new THREE.Group();
  g.add(k, m);
  return g;
}

/** Sợi nhiễm sắc cuộn rối trong nhân; đi qua gốc theo hướng +y. */
function chromatin() {
  const R = rng(83);
  const pts = [];
  let p = V(0, 0.16, 0), dir = V(0, 1, 0);
  const walk = (s) => {
    p = V(0, 0.1 * s, 0); dir = V(0, s, 0);
    const out = [p.clone()];
    for (let i = 0; i < 130; i += 1) {
      dir.add(V(R.gauss(), R.gauss(), R.gauss()).multiplyScalar(0.55)).addScaledVector(p, -0.55 * p.length()).normalize();
      if (i > 1 && p.z > 0.0 && Math.hypot(p.x, p.y) < 0.22) dir.z -= 0.9;
      p = p.clone().addScaledVector(dir.normalize(), 0.115);
      out.push(p);
    }
    return out;
  };
  const up = walk(1), down = walk(-1);
  pts.push(...down.reverse(), V(0, 0, 0), ...up);
  const mat = soft({ color: "#9a7bff", rim: "#8ff3ff", rimPower: 0.8, amb: 0.2, spec: 0.5, near: 0.7,
    body: "float b=.5+.5*sin(uvv*1500.);c=mix(vec3(.23,.14,.75),vec3(.12,.62,.75),.5+.5*sin(uvv*26.));float bm=fbm(vO*46.);c*=(.7+.3*b)*(.3+1.3*bm);n=normalize(n+1.1*(vec3(fbm(vO*40.+3.),fbm(vO*40.+7.),fbm(vO*40.+11.))-.48));" });
  mat.vertexShader = mat.vertexShader.replace("varying float vI;", "varying float vI;varying float uvv;").replace("vO=p;", "vO=p;uvv=uv.x;");
  mat.fragmentShader = mat.fragmentShader.replace("varying float vI;", "varying float vI;varying float uvv;");
  return solid(tube(pts, 0.043, 1500, 12), mat);
}

/** "Chuỗi hạt": DNA quấn quanh lõi protein, đoạn nối thẳng đi qua gốc. */
function nucleosomes() {
  const R = rng(47);
  const core = [], dna = [];
  const path = [];
  let y = 0.75;
  const beads = [];
  for (let i = 0; i < 9; i += 1) { beads.push([y, i * 2.4]); y += 1.35; }
  y = -0.75;
  for (let i = 0; i < 9; i += 1) { beads.unshift([y, -i * 2.4 + 1.1]); y -= 1.35; }
  for (const [by, ph] of beads) {
    const cx = Math.cos(ph) * 0.5, cz = Math.sin(ph) * 0.5 - 0.15;
    const c = V(cx, by, cz);
    const side = V(-cx, 0, -cz).normalize();
    const tx = V(0, 1, 0), nn = side.clone().cross(tx);
    path.push(V(0, by - 0.42, 0).add(V(R.gauss() * 0.02, 0, R.gauss() * 0.02)));
    for (let a = 0; a <= 22; a += 1) {
      const th = -0.6 + (a / 22) * 1.68 * 2 * Math.PI;
      const w = (a / 22 - 0.5) * 0.24;
      path.push(c.clone().addScaledVector(side, Math.cos(th) * 0.43).addScaledVector(tx, Math.sin(th) * 0.43).addScaledVector(nn, w));
    }
    path.push(V(0, by + 0.42, 0));
    for (let k = 0; k < 8; k += 1) {
      const an = (k / 8) * 6.2832;
      core.push({ g: ball(c.clone().addScaledVector(side, Math.cos(an) * 0.17).addScaledVector(tx, Math.sin(an) * 0.17).addScaledVector(nn, (k % 2 ? 1 : -1) * 0.1), 0.175, 16), c: ["#ff8a5c", "#ffc15c", "#f2679a", "#8f7bff"][k % 4] });
    }
  }
  dna.push({ g: tube(path, 0.085, 1400, 10), c: "#58dff2" });
  const g = new THREE.Group();
  g.add(
    order(solid(merge(core), soft({ color: "#fff", rim: "#ffe3c2", rimPower: 0.4, amb: 0.28, spec: 0.35, near: 0.6, vertexColors: true })), 1),
    order(solid(merge(dna), soft({ color: "#fff", rim: "#d4fbff", rimPower: 0.5, amb: 0.3, spec: 0.5, near: 0.6, vertexColors: true, body: "c*=.6+.6*(.5+.5*sin((vO.y+vO.x+vO.z)*42.));" })), 1),
  );
  return g;
}

/**
 * DNA dạng B, XOẮN PHẢI. Đơn vị = 2 nm (đường kính). Trục +y:
 * (r cos t, c·t, −r sin t) với c > 0 là xoắn phải.
 */
function dna() {
  const r = 0.42, pitch = 1.7, c = pitch / (2 * Math.PI), N = 60;
  const at = (t, o) => V(r * Math.cos(t + o), c * t, -r * Math.sin(t + o));
  const GAP = 2.45; // lệch pha hai sợi → rãnh lớn / rãnh nhỏ
  const list = [];
  const s1 = [], s2 = [];
  const T = N * ((2 * Math.PI) / 10.5);
  for (let i = 0; i <= 900; i += 1) { const t = -T / 2 + (T * i) / 900; s1.push(at(t, 0)); s2.push(at(t, GAP)); }
  const ribbon = (p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 1100, 0.06, 10, false);
  list.push({ g: ribbon(s1), c: "#7df0c4" }, { g: ribbon(s2), c: "#4cc9f5" });
  const cols = [["#ffb03b", "#4f8dff"], ["#ff5d7a", "#3fd98a"], ["#4f8dff", "#ffb03b"], ["#3fd98a", "#ff5d7a"]];
  const R = rng(12);
  for (let i = 0; i < N; i += 1) {
    const t = -T / 2 + (i + 0.5) * ((2 * Math.PI) / 10.5);
    const a = at(t, 0), b = at(t, GAP), m = a.clone().lerp(b, 0.5);
    const mid = m;
    const [x, y] = cols[Math.floor(R() * 4)];
    list.push({ g: cyl(a, mid, 0.043), c: x }, { g: cyl(mid, b, 0.043), c: y });
    for (const [p, k] of [[a, "#dcfff0"], [b, "#dff6ff"]]) list.push({ g: ball(p, 0.088, 14), c: k });
  }
  return solid(merge(list), soft({ color: "#fff", rim: "#c8fbff", rimPower: 0.45, amb: 0.26, spec: 0.6, near: 0.5, vertexColors: true }));
}

/** Phân tử nước: gấp khúc 104,5°. Đơn vị = 0,28 nm (bề rộng). */
const HOH = (104.5 * Math.PI) / 180;
function waterGeometry(detail) {
  const bond = 0.342, h = HOH / 2;
  const H1 = V(-Math.sin(h) * bond, -Math.cos(h) * bond, 0), H2 = V(Math.sin(h) * bond, -Math.cos(h) * bond, 0);
  return merge([
    { g: ball(V(0, 0, 0), 0.29, detail), c: "#e8322f" },
    { g: ball(H1, 0.205, detail), c: "#cfdcec" },
    { g: ball(H2, 0.205, detail), c: "#cfdcec" },
  ]);
}
function waters(center) {
  const R = rng(91);
  const one = solid(waterGeometry(64), soft({ color: "#fff", rim: "#bff6ff", rimPower: 0.5, amb: 0.26, spec: 0.7, near: 0.5, vertexColors: true, body: "c*=c;c*=1.1;" }));
  const n = 420;
  const m = solid(waterGeometry(14), soft({ color: "#fff", rim: "#8feaff", rimPower: 0.5, amb: 0.24, spec: 0.4, near: 1.3, vertexColors: true, body: "c*=c;" }), n);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
  for (let i = 0; i < n; i += 1) {
    let p;
    do {
      p = V(R.range(-10, 10), R.range(-9, 9), R.range(-14, 3));
    } while (p.length() < 1.5 || Math.hypot(p.x - center.x, p.z - center.z) < 4.4 || (p.z > 0.3 && Math.hypot(p.x, p.y) < 1.6));
    M.compose(p, Q.setFromEuler(new THREE.Euler(R() * 6.3, R() * 6.3, R() * 6.3)), V(1, 1, 1));
    m.userData.main.setMatrixAt(i, M);
  }
  return { one, m };
}

function electronCloud() {
  const R = rng(37);
  const pos = [], col = [], size = [];
  const A = new THREE.Color("#22D3EE"), B = new THREE.Color("#c4f8ff"), C = new THREE.Color("#5b7cff");
  for (let i = 0; i < 26000; i += 1) {
    const d = R.dir();
    // xác suất giảm dần ra ngoài, không có quỹ đạo; phần trong rải theo log để còn hạt khi vào sâu
    const r = i < 21000 ? 0.13 * (-Math.log(1 - R() * 0.985)) * 0.95 : 0.5 * 10 ** (-3.2 * R());
    pos.push(d[0] * r, d[1] * r, d[2] * r);
    const c = r < 0.12 ? B : R() < 0.35 ? C : A;
    const b = 0.1 + 0.4 * R() ** 2;
    col.push(c.r * b, c.g * b, c.b * b);
    size.push(1.2 + 3 * R() ** 4);
  }
  return points({ pos, col, size, persp: 0.7, maxPx: 12, twinkle: 0.85 });
}

function nucleus() {
  const R = rng(55);
  const rad = 0.085; // = 0,85 fm trong khung 10 fm
  const p = [V(0, 0, 0)];
  let guard = 0;
  while (p.length < 96 && guard < 60000) {
    guard += 1;
    const c = V(...R.dir()).multiplyScalar(0.43 * Math.cbrt(R()));
    if (c.z > 0.05 && Math.hypot(c.x, c.y) < 0.12) continue;
    if (p.every((x) => x.distanceTo(c) > rad * 1.55)) p.push(c);
  }
  const m = solid(new THREE.SphereGeometry(rad, 40, 28), soft({ color: "#fff", rim: "#ffffff", rimPower: 0.35, amb: 0.22, spec: 0.6, near: 0.55 }), p.length - 1);
  const M = new THREE.Matrix4(), c = new THREE.Color();
  p.slice(1).forEach((x, i) => {
    M.makeTranslation(x.x, x.y, x.z);
    m.userData.main.setMatrixAt(i, M);
    m.userData.main.setColorAt(i, c.set(i % 9 < 4 ? "#ff5d5d" : "#4f8dff"));
  });
  m.children[0].instanceColor = m.userData.main.instanceColor;
  m.userData.p = p;
  return m;
}

function proton() {
  const g = new THREE.Group();
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.5, 96, 64), soft({ color: "#a01f36", rim: "#ff8a8a", rimPower: 1, amb: 0.3, spec: 0.3, near: 0.35, depthWrite: false,
    body: "float ed=pow(1.-clamp(dot(n,v),0.,1.),1.8);float q=fbm(vO*6.+vec3(0.,uTime*.5,0.));a=.10+.6*ed+.14*q;em=uRimColor*ed*.25;" }));
  shell.renderOrder = 3;
  g.add(shell);
  const q = [V(-0.2, -0.13, 0.05), V(0.21, -0.12, -0.02), V(0.0, 0.2, 0.02)];
  const R = rng(71);
  const strands = [];
  const Y = V(0, -0.02, 0.01);
  q.forEach((a) => {
    const d = Y.clone().sub(a), u = d.clone().normalize(), s = V(0, 0, 1).cross(u).normalize(), w = u.clone().cross(s);
    const pts = [];
    for (let i = 0; i <= 70; i += 1) {
      const k = i / 70, amp = 0.024 * Math.sin(Math.PI * k);
      pts.push(a.clone().addScaledVector(d, k).addScaledVector(s, Math.cos(k * 38) * amp).addScaledVector(w, Math.sin(k * 38) * amp));
    }
    strands.push({ g: tube(pts, 0.0062, 260, 8), c: "#ffd84d" });
  });
  const st = solid(merge(strands), soft({ color: "#fff", rim: "#fff0b0", rimPower: 0.6, amb: 0.7, near: 0.35, vertexColors: true, body: "em=c*.35;" }));
  order(st, 1);
  g.add(st);
  const pos = [], col = [], size = [];
  for (let i = 0; i < 2200; i += 1) {
    const d = R.dir(), r = 0.47 * Math.cbrt(R());
    pos.push(d[0] * r, d[1] * r, d[2] * r);
    const c = new THREE.Color(["#ffb36b", "#ff7d8e", "#ffd84d"][i % 3]);
    const b = 0.12 + 0.3 * R();
    col.push(c.r * b, c.g * b, c.b * b); size.push(1.4 + 3 * R() ** 3);
  }
  g.add(points({ pos, col, size, twinkle: 0.9, maxPx: 9 }));
  g.userData = { q };
  return g;
}

/** Vòng gạch vàng: dấu thước 10⁻¹⁸ m. Là giới hạn đo, không phải bề mặt vật nào. */
function limitRing() {
  const m = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 u;uniform float uAlpha,uTime,uHeld,uK;void main(){float r=length(u)*1.6;float th=atan(u.y,u.x);float w=fwidth(r);
 float dash=smoothstep(.1,.2,abs(fract(th*28./6.28319)-.5));float ring=smoothstep(w*3.6,w*1.6,abs(r-1.))*dash;
 float tick=smoothstep(w*2.,w,abs(r-1.09)-.025)*smoothstep(.06,.03,abs(fract(th*8./6.28319+.5)-.5))*.0;
 float inn=(1.-smoothstep(.0,1.,r))*.10;float halo=exp(-pow((r-1.)*7.,2.))*.08;
 float pu=fract(uHeld*.5);float wave=uHeld>0.?exp(-pow((r-1.-pu*.5)*34.,2.))*(1.-pu)*(1.-pu)*.3*step(1.,r):0.;
 float fl=uHeld>0.?exp(-uHeld*2.6)*min(1.,uHeld*7.)*exp(-pow((r-1.)*5.,2.))*.55:0.;
 float a=ring*1.25+tick+inn+halo+wave+fl;gl_FragColor=vec4(vec3(1.,.72,.12)*a*uAlpha,1.);}`,
    uniforms: { uAlpha: { value: 1 }, uTime: { value: 0 }, uHeld: { value: 0 }, uK: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), m); // r = 1 ứng với bán kính 0,5
  o.renderOrder = 20; o.frustumCulled = false;
  return o;
}

export function buildInward(human) {
  const scene = new THREE.Scene();
  const bg = backdrop({ a: "#07283a", b: "#020813", c: "#0fa5b8", seed: 5 });
  const stars = farStars(23, 260, ["#a5f3fc", "#e0faff"]);
  const dust = logDust({ seed: 44, n: 900, colors: ["#a5f3fc", "#22D3EE", "#e0faff", "#8fa8ff"], span: 2.4 });
  scene.add(bg, stars, dust);

  /* người trong suốt, tay giơ trước ngực, tim sáng bên trong */
  const body = solid(human, soft({ color: "#ffb45a", rim: "#5fe9ff", rimPower: 1.5, amb: 0.24, spec: 0.2, near: 0.8, keyColor: "#ffe6c4",
    body: "float ch=exp(-dot(vO-vec3(.012,.37,.06),vO-vec3(.012,.37,.06))*90.);em=vec3(1.,.12,.08)*ch*(.55+.25*sin(uTime*7.));" }));
  const hand = solid(handGeometry(), soft({ color: "#f3a877", rim: "#59e6ff", rimPower: 0.85, amb: 0.24, spec: 0.22, near: 0.55, key: [-0.75, 0.55, 0.42], keyColor: "#ffeedd",
    head: "uniform float uG;", uniforms: { uG: { value: 0 } },
    body: "a=smoothstep(-.105,-.066,vO.y);float bl=fbm(vO*70.);c=mix(c,vec3(.86,.36,.25),.28*smoothstep(.4,.7,bl)+.25*smoothstep(.0,.013,vO.z)*smoothstep(.03,.05,length(vO.xy)));float lin=sin((vO.x+vO.y*.4+bl*.004)*5200.);c*=1.+.06*lin*uG;em=vec3(1.,.1,.05)*exp(-dot(vO.xy,vO.xy)*900.)*uG*.55;" }));
  const hrt = heart();
  // Vật ở trong vẽ trước, vật ở ngoài vẽ sau: lúc lớp ngoài tan thì lớp trong lộ ra.
  order(hrt, 13); order(body, 16); order(hand, 19);
  scene.add(hrt, body, hand);
  const heartGlow = glow("#ff4a3a", { power: 0.6 });
  heartGlow.renderOrder = -1;
  scene.add(heartGlow);

  const fib = fibres(), tis = tissue(), cel = cell(), chr = chromatin(), nsm = nucleosomes(), helix = dna();
  order(fib, 10); order(nsm, -3); order(helix, -5);
  scene.add(fib, tis, cel, chr, nsm, helix);

  // Nước nằm cạnh DNA: tiêu điểm chuyển từ trục DNA sang một phân tử nước gần rãnh.
  const WATER = [0.55e-9, -0.1e-9, 1.75e-9];
  const { one: water, m: bath } = waters(V(-WATER[0], 0, -WATER[2]).multiplyScalar(1 / S.molecule));
  scene.add(order(bath, 2), order(water, 3));
  const cloud = electronCloud();
  const cloudGlow = glow("#1fb6ff", { power: 0.5 });
  cloud.renderOrder = -1; cloudGlow.renderOrder = -2; // vẽ trước phân tử nước để hiện ra khi nó tan
  scene.add(cloudGlow, cloud);
  const core = glow("#ffb0a0", { power: 1.7 });
  const nuc = nucleus();
  scene.add(core, order(nuc, 14));
  const pro = order(proton(), 6);
  scene.add(pro);
  const qGlow = ["#ff5d6c", "#ff5d6c", "#58a0ff"].map((c) => { const g = glow(c, { power: 1.7 }); g.renderOrder = 12; scene.add(g); return g; });
  const foam = logDust({ seed: 64, n: 700, colors: ["#ffb36b", "#ff7d8e", "#ffd84d", "#7fdcff"], span: 2.2, sizes: [1, 4] });
  scene.add(foam);
  const ring = limitRing(), ring2 = limitRing();
  scene.add(ring);
  void ring2;

  const q0 = pro.userData.q[0];
  return {
    scene,
    marks: {},
    update({ inE: e, d, t, held, heldFor }, res) {
      const u = { t, res };
      const view = 10 ** e;
      bg.material.uniforms.uE.value = e;
      bg.material.uniforms.uNeb.value = 0.5 + 0.35 * Math.sin(e * 0.9);
      // bảng màu nền đổi rất chậm: xanh mòng két → tím than → ấm khi vào hạt nhân
      const w = smooth(-13, -15.5, e), k = win(e, -8.2, -7.2, -5.6, -4.8);
      bg.material.uniforms.A.value.set("#07283a").lerp(new THREE.Color("#1a1444"), k * 0.8).lerp(new THREE.Color("#2a1020"), w * 0.85);
      bg.material.uniforms.C.value.set("#0fa5b8").lerp(new THREE.Color("#7a4bff"), k).lerp(new THREE.Color("#c2452f"), w * 0.8);
      setAll(stars, u, 0.7);
      setAll(dust, u, Math.max(win(e, -13.6, -12.6, -10.9, -10.2) * 1.0, 0.22 * win(e, -14, -12, -2.5, -1.5)));
      dust.userData.setE(e);

      /* tiêu điểm (mét): giữa thân → bàn tay → tim → một điểm trên mặt tim */
      const v0 = S.palm;
      const s1 = 1 - smooth(0, 0.85, d);
      const hs = smooth(0.92, 1.3, d);
      const surf = [0.006, 0.352, 0.0405];
      const s2 = smooth(1.25, 1.95, d);
      const T = [0, 1, 2].map((i) => {
        const a = lerp(HAND[i], HEART[i], hs);
        return lerp(a, surf[i], s2) - HAND[i] * s1 * (view / v0);
      });
      place(body, 1, view, [0, 0, 0], T);
      setAll(body, u, 1 - smooth(0.62, 0.98, d));
      place(hand, 1, view, HAND, T);
      setAll(hand, u, 1 - smooth(0.98, 1.24, d));
      hand.userData.mat.uniforms.uG.value = smooth(0.55, 1.05, d);
      const beat = Math.exp(-(((t * 1.25) % 1) * 7)) + 0.6 * Math.exp(-((((t * 1.25 + 0.72) % 1)) * 9));
      place(hrt, 1 + 0.025 * beat * (1 - s2), view, HEART, T);
      setAll(hrt, u, smooth(0.8, 1.0, d) * (1 - smooth(-2.45, -2.95, e)));
      hrt.userData.mat.uniforms.uE.value = e;
      heartGlow.position.copy(hrt.position);
      heartGlow.material.uniforms.uSize.value = 0.13 / view;
      setAll(heartGlow, u, smooth(0.85, 1.05, d) * (1 - smooth(1.6, 2.1, d)) * (0.5 + 0.3 * beat));

      place(fib, 2.6e-3, view);
      setAll(fib, u, win(-e, 2.2, 2.4, 3.7, 4.1));
      place(tis, S.cell, view);
      setAll(tis, u, win(-e, 3.65, 4.1, 5.0, 5.4));
      place(cel, S.cell, view);
      setAll(cel, u, win(-e, 3.5, 4.05, 6.0, 6.35));
      cel.rotation.y = Math.sin(t * 0.25) * 0.16;
      setAll(cel.userData.shell, u, win(-e, 3.5, 4.05, 5.15, 5.6));
      setAll(cel.userData.inner, u, win(-e, 3.6, 4.2, 5.35, 5.8));
      setAll(cel.userData.erM, u, win(-e, 3.6, 4.2, 5.35, 5.75));
      setAll(cel.userData.nuc, u, win(-e, 3.6, 4.1, 5.6, 6.1));
      place(chr, 2.5e-6, view);
      setAll(chr, u, win(-e, 5.05, 5.55, 6.45, 6.9));
      place(nsm, 1.15e-8, view);
      setAll(nsm, u, win(-e, 6.3, 6.5, 7.95, 8.35));

      /* DNA → nước → nguyên tử */
      const wA = smooth(8.65, 9.42, -e);
      const W = WATER.map((x) => x * wA);
      place(helix, S.dna, view, [0, 0, 0], W);
      helix.rotation.set(0, t * 0.35, 0);
      const lean = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.2 * smooth(8.1, 8.9, -e)));
      helix.quaternion.premultiply(lean);
      setAll(helix, u, win(-e, 7.75, 8.2, 9.4, 9.85));
      place(bath, S.molecule, view, WATER, W);
      setAll(bath, u, win(-e, 8.65, 9.1, 9.7, 10.05));
      place(water, S.molecule, view, WATER, W);
      water.rotation.set(0.12, Math.sin(t * 0.9) * 0.45, Math.sin(t * 0.6) * 0.1);
      const melt = 1 - smooth(9.68, 9.97, -e);
      setAll(water, u, smooth(8.65, 9.1, -e) * melt);
      place(cloud, S.atom, view);
      cloud.rotation.set(t * 0.1, t * 0.14, 0);
      setAll(cloud, u, win(-e, 9.55, 9.9, 12.4, 13.4));
      cloud.material.uniforms.uGain.value = 1.15;
      setAll(cloudGlow, u, win(-e, 9.6, 9.95, 10.7, 11.6));
      cloudGlow.material.uniforms.uSize.value = 0.62 * (S.atom / view) ** 0.6;

      /* hạt nhân: một đốm sáng rất lâu rồi mới thành vật */
      const nS = S.nucleus / view;
      setAll(core, u, win(-e, 10.05, 10.6, 13.0, 13.8));
      core.material.uniforms.uSize.value = floorSize(nS * 1.6, 0.05 + 0.02 * Math.sin(t * 6), 3);
      place(nuc, S.nucleus, view);
      nuc.rotation.set(t * 0.22, t * 0.3, 0);
      setAll(nuc, u, win(-e, 12.6, 13.3, 14.35, 14.8));

      /* proton: tiêu điểm trượt từ tâm sang một quark */
      const pS = S.proton / view;
      const pA = smooth(15.0, 15.7, -e);
      const T3 = [q0.x, q0.y, q0.z].map((x) => x * S.proton * pA);
      place(pro, S.proton, view, [0, 0, 0], T3);
      const pa = win(-e, 14.0, 14.45, 15.5, 16.0);
      setAll(pro, u, pa);
      qGlow.forEach((g, i) => {
        const q = pro.userData.q[i];
        g.position.set(...[q.x, q.y, q.z].map((x, j) => (x * S.proton - T3[j]) / view));
        // quark không có kích thước đo được: đốm KHÔNG lớn thêm dù ta lại gần
        g.material.uniforms.uSize.value = Math.min(0.15, 0.2 * pS);
        setAll(g, u, i === 0 ? smooth(14.2, 14.7, -e) : win(-e, 14.2, 14.7, 15.9, 16.5));
      });
      setAll(foam, u, smooth(15.5, 16.3, -e) * (held ? lerp(1, 0.45, clamp(heldFor)) : 1));
      foam.userData.setE(e);
      place(ring, S["quark-limit"], view);
      setAll(ring, u, smooth(16.3, 17.2, -e));
      ring.material.uniforms.uHeld.value = Math.max(heldFor, 0);

      const v = (p) => new THREE.Vector3(...p.toArray());
      const la = win(-e, 14.6, 14.8, 15.45, 15.75);
      this.marks = { q0: { p: v(qGlow[0].position), a: la }, q1: { p: v(qGlow[1].position), a: la }, q2: { p: v(qGlow[2].position), a: la } };
      void E;
    },
  };
}
