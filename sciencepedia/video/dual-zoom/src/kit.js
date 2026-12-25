/** Bộ đồ nghề Three.js: vật liệu, hạt, và "diễn viên" đặt theo mét thật. */
import * as THREE from "three";
import { clamp, rng } from "./util.js";

/** Khoảng cách camera tới tiêu điểm, tính bằng đơn vị khung (1 = 10^e mét). */
export const CAM_D = 2.4;
/** Số điểm ảnh của 1 đơn vị khung tại tiêu điểm, ở chuẩn 1080 px ngang. */
export const PX_UNIT = 545;

export const NOISE = /* glsl */ `
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,3.7,9.2);a*=.5;}return s;}
`;

const VERT = /* glsl */ `
varying vec3 vN,vV,vO,vON; varying vec3 vC; varying float vI;
uniform float uTime;
#ifdef DEFORM
DEFORM
#endif
void main(){
  vec3 p=position; vec3 n=normal; vC=vec3(1.); vI=0.;
  #ifdef USE_INSTANCING_COLOR
    vC=instanceColor;
  #endif
  #ifdef USE_COLOR
    vC*=color;
  #endif
  vO=p; vON=n;
  mat4 m=modelViewMatrix;
  #ifdef USE_INSTANCING
    m=modelViewMatrix*instanceMatrix; vI=float(gl_InstanceID);
  #endif
  vec4 mv=m*vec4(p,1.);
  vN=normalize(mat3(m)*n); vV=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

const FRAG_HEAD = /* glsl */ `
varying vec3 vN,vV,vO,vON; varying vec3 vC; varying float vI;
uniform float uTime,uAlpha,uAmb,uRim,uSpec,uNear; uniform vec3 uColor,uRimColor,uKey,uKeyColor;
${NOISE}
`;

/**
 * Vật liệu mềm: khuếch tán bọc + viền Fresnel. `albedo` là đoạn GLSL sửa
 * `c` (màu), `em` (phát sáng), `a` (độ đục), `n` (pháp tuyến).
 */
export function soft({ color = "#fff", rim = "#8B5CF6", rimPower = 1, spec = 0.25, amb = 0.22, key = [-0.5, 0.75, 0.6], keyColor = "#fff4e0", near = 0.6, body = "", head = "", side = THREE.FrontSide, uniforms = {}, additive = false, depthWrite = true, vertexColors = false } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: `${FRAG_HEAD}${head}
void main(){
  vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n;
  vec3 v=normalize(-vV); vec3 c=uColor*vC; vec3 em=vec3(0.); float a=1.;
  float fr=pow(1.-clamp(dot(n,v),0.,1.),2.6);
  ${body}
  vec3 L=normalize(uKey); float df=clamp(dot(n,L)*.6+.4,0.,1.); df*=df;
  vec3 hv=normalize(L+v); float sp=pow(clamp(dot(n,hv),0.,1.),42.)*uSpec;
  vec3 col=c*(uAmb+df*uKeyColor)+uRimColor*fr*uRim+sp*uKeyColor+em;
  float nf=smoothstep(uNear*.35,uNear,-vV.z);
  gl_FragColor=vec4(col,a*uAlpha*nf);
}`,
    uniforms: {
      uTime: { value: 0 }, uAlpha: { value: 1 }, uNear: { value: near },
      uColor: { value: new THREE.Color(color) }, uRimColor: { value: new THREE.Color(rim) },
      uRim: { value: rimPower }, uSpec: { value: spec }, uAmb: { value: amb },
      uKey: { value: new THREE.Vector3(...key) }, uKeyColor: { value: new THREE.Color(keyColor) },
      ...uniforms,
    },
    transparent: true, side, depthWrite, vertexColors,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/** Lưới đặc: vẽ trước lớp độ sâu để khi mờ dần không lộ mặt sau. */
export function solid(geo, mat, count) {
  const g = new THREE.Group();
  const main = count ? new THREE.InstancedMesh(geo, mat, count) : new THREE.Mesh(geo, mat);
  main.frustumCulled = false;
  const pre = count ? new THREE.InstancedMesh(geo, mat.clone(), count) : new THREE.Mesh(geo, mat.clone());
  pre.material.uniforms = mat.uniforms;
  pre.material.colorWrite = false;
  pre.frustumCulled = false;
  if (count) pre.instanceMatrix = main.instanceMatrix;
  g.add(pre, main);
  pre.renderOrder = 0; main.renderOrder = 1;
  g.userData = { main, mat };
  return g;
}

/** Đám hạt phát sáng. Cỡ hạt tính bằng px ở chuẩn 1080, có phối cảnh nhẹ. */
export function points({ pos, col, size, persp = 0.6, maxPx = 40, additive = true, twinkle = 0, soft: s = 2.2, near = 0.35 }) {
  const g = new THREE.BufferGeometry();
  const n = pos.length / 3;
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("aCol", new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(size), 1));
  const R = rng(n);
  g.setAttribute("aPh", new THREE.BufferAttribute(Float32Array.from({ length: n }, () => R()), 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 aCol;attribute float aSize,aPh;varying vec3 vC;uniform float uRes,uAlpha,uTime,uGain;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
 float dz=max(-mv.z,.01);float s=aSize*pow(${CAM_D.toFixed(2)}/dz,${persp.toFixed(2)})*uGain;s=min(s,${maxPx.toFixed(1)});
 float k=min(1.,s/1.6);s=max(s,1.6);
 float tw=${twinkle ? `mix(1.,.5+.5*sin(6.2832*(aPh*7.+uTime*(.35+aPh*.5))),${twinkle.toFixed(2)})` : "1."};
 vC=aCol*k*k*tw*uAlpha*smoothstep(${(near * 0.3).toFixed(3)},${near.toFixed(3)},dz);gl_PointSize=s*uRes*1.6;}`,
    fragmentShader: `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*${(s * 1.6).toFixed(2)})*smoothstep(1.,.7,r);gl_FragColor=vec4(vC*a,a);}`,
    uniforms: { uRes: { value: 1 }, uAlpha: { value: 1 }, uTime: { value: 0 }, uGain: { value: 1 } },
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 5;
  return o;
}

/** Quầng sáng luôn quay mặt về camera. size theo đơn vị khung. */
export function glow(color, { power = 1, hard = 0 } = {}) {
  const m = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 u;uniform float uSize;void main(){u=uv*2.-1.;vec4 c=modelViewMatrix*vec4(0,0,0,1);c.xy+=u*uSize;gl_Position=projectionMatrix*c;}`,
    fragmentShader: `varying vec2 u;uniform vec3 uColor;uniform float uAlpha;void main(){float r=length(u);float g=pow(max(0.,1.-r),2.6)*.55+exp(-r*r*26.)*.9${hard ? `+smoothstep(.2,.14,r)*${hard.toFixed(2)}` : ""};gl_FragColor=vec4(uColor*g*${power.toFixed(2)}*uAlpha,1.);}`,
    uniforms: { uSize: { value: 1 }, uColor: { value: new THREE.Color(color) }, uAlpha: { value: 1 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  o.frustumCulled = false;
  o.renderOrder = 6;
  return o;
}

/**
 * Bụi tuần hoàn theo log: mỗi hạt trôi đúng tốc độ thu phóng rồi quay vòng,
 * nên khoảng trống giữa hai trạm vẫn thấy mình đang đi, không lộ vòng lặp.
 */
export function logDust({ seed, n = 900, colors, span = 2.4, flat = 1, sizes = [1.7, 6], maxPx = 16, lo = 0.5 }) {
  const R = rng(seed);
  const pos = [], col = [], size = [], ph = [];
  for (let i = 0; i < n; i += 1) {
    const [x, y, z] = R.dir();
    pos.push(x, y, z * flat);
    const c = new THREE.Color(colors[Math.floor(R() * colors.length)]);
    const b = 0.45 + 1.1 * R() ** 2;
    col.push(c.r * b, c.g * b, c.b * b);
    size.push(sizes[0] + (sizes[1] - sizes[0]) * R() ** 3);
    ph.push(R());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 1));
  g.setAttribute("aPh", new THREE.Float32BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    vertexShader: `attribute vec3 aCol;attribute float aSize,aPh;varying vec3 vC;uniform float uRes,uAlpha,uD;
void main(){float u=fract(aPh+uD);float r=pow(10.,(u-${lo.toFixed(2)})*${span.toFixed(2)}+.05);
 vec4 mv=modelViewMatrix*vec4(position*r,1.);gl_Position=projectionMatrix*mv;float dz=max(-mv.z,.01);
 float s=clamp(aSize*pow(${CAM_D.toFixed(2)}/dz,.7),1.5,${maxPx.toFixed(1)});
 vC=aCol*uAlpha*smoothstep(0.,.25,u)*smoothstep(1.,.82,u)*smoothstep(.1,.5,dz);gl_PointSize=s*uRes*1.6;}`,
    fragmentShader: `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*3.5)*smoothstep(1.,.7,r);gl_FragColor=vec4(vC*a,a);}`,
    uniforms: { uRes: { value: 1 }, uAlpha: { value: 1 }, uD: { value: 0 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const o = new THREE.Points(g, m);
  o.frustumCulled = false;
  o.renderOrder = 4;
  o.userData.setE = (e) => { m.uniforms.uD.value = (((-e / span) % 1) + 1) % 1; };
  return o;
}

/** Trời nền: gradient + mây khí mờ + sao xa đứng yên. */
export function backdrop({ a, b, c, seed }) {
  const m = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;void main(){u=position.xy;gl_Position=vec4(position.xy,1.,1.);}",
    fragmentShader: `varying vec2 u;uniform vec3 A,B,C;uniform float uE,uNeb;${NOISE}
void main(){vec2 p=u*vec2(1.125,1.);float r=length(p-vec2(0.,-.05));vec3 k=mix(A,B,smoothstep(0.,1.25,r));
 // mây khí cũng thu phóng vô tận: hai lớp lệch nửa nhịp, tan vào nhau
 for(int i=0;i<2;i++){float u0=uE/2.8+float(i)*.5;float f=fract(u0),id=floor(u0)*2.+float(i);float s=.75*pow(10.,(f-.5)*1.0);float w=.5-.5*cos(6.28319*f);
  vec3 q=vec3(p*s,id*7.3+${seed.toFixed(1)});float n=fbm(q*1.5);float n2=fbm(q*3.1+n*1.6);k+=C*uNeb*w*pow(max(n*n2*2.8-.3,0.),1.5);}gl_FragColor=vec4(k,1.);}`,
    uniforms: { A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) }, C: { value: new THREE.Color(c) }, uE: { value: 0 }, uNeb: { value: 1 } },
    depthTest: false, depthWrite: false,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  o.frustumCulled = false;
  o.renderOrder = -100;
  return o;
}

export function farStars(seed, n, colors) {
  const R = rng(seed);
  const pos = [], col = [], size = [];
  for (let i = 0; i < n; i += 1) {
    const z = -60;
    pos.push(R.range(-26, 26), R.range(-24, 24), z);
    const c = new THREE.Color(colors[Math.floor(R() * colors.length)]);
    const b = 0.15 + 0.7 * R() ** 3;
    col.push(c.r * b, c.g * b, c.b * b);
    size.push(1.3 + 2.2 * R() ** 5);
  }
  return points({ pos, col, size, persp: 0, twinkle: 0.35 });
}

/** Đặt nhóm theo mét thật: tỉ lệ = kích thước / tầm nhìn, vị trí so với tiêu điểm. */
export function place(obj, metres, view, pos = [0, 0, 0], target = [0, 0, 0]) {
  obj.scale.setScalar(metres / view);
  obj.position.set((pos[0] - target[0]) / view, (pos[1] - target[1]) / view, (pos[2] - target[2]) / view);
}

export function setAll(obj, uniforms, a) {
  const alpha = clamp(a);
  obj.visible = alpha > 0.003;
  if (!obj.visible) return;
  obj.traverse((o) => {
    const u = o.material?.uniforms;
    if (!u) return;
    if (u.uAlpha) u.uAlpha.value = alpha * (o.userData.gain ?? 1);
    if (u.uTime) u.uTime.value = uniforms.t;
    if (u.uRes) u.uRes.value = uniforms.res;
  });
}

/** Sàn cỡ biểu kiến: vật quá nhỏ vẫn còn một dấu mềm, không biến mất. */
export const floorSize = (s, f, p = 4) => (s ** p + f ** p) ** (1 / p);
export const order = (o, n) => { o.traverse((c) => { if (c.isMesh || c.isPoints) c.renderOrder += n; }); return o; };
