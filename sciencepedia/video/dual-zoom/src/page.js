import * as THREE from "three";
import { feature } from "topojson-client";
import landTopo from "world-atlas/land-50m.json";
import { FULL_VERT } from "./glsl.js";
import { FIELD, INTRO, IN_SPAN, OUT_SPAN, TOTAL_FRAMES, at, FPS, IN, OUT } from "./timeline.js";
import { ORDERS_PER_SECOND, PAGE_ORDERS_PER_SECOND } from "@/lib/dual-zoom";
import { dust, inward, outward } from "./scenes.js";
import { loadHuman } from "./human.js";
import { drawOverlay } from "./overlay.js";
import { lerp, smooth, win } from "./util.js";

const D = 2.2;

function landMask() {
  const w = 8192, h = 4096, c = new OffscreenCanvas(w, h), g = c.getContext("2d");
  g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.beginPath();
  for (const f of feature(landTopo, landTopo.objects.land).features) {
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) for (const ring of poly) ring.forEach(([lo, la], i) => { const x = ((lo + 180) / 360) * w, y = ((90 - la) / 180) * h; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  }
  g.fill("evenodd");
  return c;
}
function mip(t) {
  t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 1; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}

let R3, W, H, SC, PH, layersO, layersI, rtA, rtMS, rtFull, blooms, quadScene, quadCam, quad, mats, glCanvas, outCanvas, outG;

export async function init({ scale = 1, samples = 4 }) {
  SC = scale; W = Math.round(1080 * scale); H = Math.round(1920 * scale); PH = H / 2;
  await Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Be Vietnam Pro"`, "Ạữ ộ 10⁻¹⁸ Thu phóng")));
  await document.fonts.ready;
  glCanvas = new OffscreenCanvas(W, H);
  R3 = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, alpha: false, preserveDrawingBuffer: true });
  R3.setSize(W, H, false); R3.autoClear = false; R3.outputColorSpace = THREE.LinearSRGBColorSpace;
  R3.debug.checkShaderErrors = true;
  const load = async (f) => { const t = new THREE.Texture(await createImageBitmap(await (await fetch(`assets/${f}`)).blob(), { imageOrientation: "flipY" })); t.flipY = false; return mip(t); };
  const eT = await load("nasa-blue-marble-4096.jpg"), xT = await load("nasa-den-dem-va-do-cao-4096.jpg");
  const lm = await createImageBitmap(landMask(), { imageOrientation: "flipY" });
  const lT = new THREE.Texture(lm); lT.flipY = false; lT.format = THREE.RGBAFormat; mip(lT);
  R3.shadowMap.enabled = true; R3.shadowMap.autoUpdate = false; R3.shadowMap.needsUpdate = true;
  const tex = { earth: eT, extra: xT, land: lT, human: await loadHuman() }, px = 1 / W / D * D;
  const rt = (w, h, s = 0, depth = false) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s, depthBuffer: depth, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  rtA = rt(W, PH); rtFull = rt(W, PH); rtMS = rt(W, PH, samples, true);
  blooms = [2, 4, 8, 16, 32].map((k) => [rt(Math.ceil(W / k), Math.ceil(PH / k)), rt(Math.ceil(W / k), Math.ceil(PH / k))]);
  quadScene = new THREE.Scene(); quadCam = new THREE.Camera(); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
  const fs = (frag, uniforms, over = false) => new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, transparent: over, uniforms,
    blending: over ? THREE.CustomBlending : THREE.NoBlending, blendSrc: THREE.OneFactor, blendDst: over === "add" ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
    vertexShader: `out vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `precision highp float; in vec2 vU; out vec4 o; ${frag}`,
  });
  const T = () => ({ value: null });
  mats = {
    // Mây khí thu phóng vô tận (lấy từ bản A): hai lớp lệch nửa nhịp, tan vào nhau; đứng yên khi số mũ đứng yên.
    bg: fs(`uniform vec3 a,b,c,uC; uniform vec2 pp; uniform float asp,uE,uNeb,uSeed;
      float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
      float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,3.7,9.2);a*=.5;}return s;}
      void main(){ vec2 p=(vU-pp)*vec2(1.,asp); float r=length(p)*1.25; vec3 k=mix(a,b,smoothstep(0.,.55,r)); k=mix(k,c,smoothstep(.45,1.1,r));
      if(uNeb>.001){ vec2 q0=p*2.; for(int i=0;i<2;i++){ float u0=uE/2.8+float(i)*.5, f=fract(u0), id=floor(u0)*2.+float(i), sc=.75*pow(10.,f-.5), w=.5-.5*cos(6.28319*f);
        vec3 q=vec3(q0*sc,id*7.3+uSeed); float n=fbm(q*1.5), n2=fbm(q*3.1+n*1.6); k+=uC*uNeb*w*pow(max(n*n2*2.8-.3,0.),1.5); } }
      o=vec4(k,1.); }`, { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, pp: { value: new THREE.Vector2() }, asp: { value: PH / W }, uC: { value: new THREE.Color() }, uE: { value: 0 }, uNeb: { value: 0 }, uSeed: { value: 0 } }),
    copy: fs(`uniform sampler2D t; uniform float a; void main(){ o=texture(t,vU)*a; }`, { t: T(), a: { value: 1 } }, "over"),
    down: fs(`uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 d=vec2(i&1,i>>1)-.5; vec3 k=min(texture(t,vU+d*px).rgb,vec3(6.)); c+=max(k-th,0.); } o=vec4(c*.25,1.); }`, { t: T(), px: { value: new THREE.Vector2() }, th: { value: 0 } }),
    blur: fs(`uniform sampler2D t; uniform vec2 dir; void main(){ vec3 c=texture(t,vU).rgb*.227; c+=(texture(t,vU+dir*1.3846).rgb+texture(t,vU-dir*1.3846).rgb)*.3162; c+=(texture(t,vU+dir*3.2308).rgb+texture(t,vU-dir*3.2308).rgb)*.0703; o=vec4(c,1.); }`, { t: T(), dir: { value: new THREE.Vector2() } }),
    final: fs(`uniform sampler2D t,b0,b1,b2,b3,b4; uniform float seed,dim; uniform vec2 pp; uniform vec3 tint; 
      uint hu(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; } float h(uvec2 p,uint s){ return float(hu(p.x*1597u^hu(p.y*3571u^hu(s))))/4294967295.; }
      void main(){ vec3 c=texture(t,vU).rgb; c+=(texture(b0,vU).rgb*.30+texture(b1,vU).rgb*.24+texture(b2,vU).rgb*.20+texture(b3,vU).rgb*.16+texture(b4,vU).rgb*.12)*.85;
      vec2 q=(vU-vec2(.5,pp.y))*vec2(1.,.75); c*=1.-.42*smoothstep(.30,.95,length(q)*1.3); c+=tint; c*=1.05; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
      uvec2 g=uvec2(gl_FragCoord.xy); uint s=uint(seed); float n=h(g,s)+h(g,s+7u)-1.; c+=n*(2.4/255.); o=vec4(clamp(c,0.,1.)*dim,1.); }`,
      { t: T(), b0: T(), b1: T(), b2: T(), b3: T(), b4: T(), seed: { value: 0 }, dim: { value: 1 }, pp: { value: new THREE.Vector2() }, tint: { value: new THREE.Vector3() } }),
  };
  layersO = [...outward(tex, 1 / W)]; layersI = [...inward(tex, 1 / W)];
  layersO.splice(1, 0, dust(3, 150, ["#8B5CF6", "#A5B4FC", "#ffffff"], 1));
  layersI.splice(0, 0, dust(4, 190, ["#22D3EE", "#67E8F9", "#ffffff"], -1));
  for (const L of [...layersO, ...layersI]) if (L.full) {
    L.uniforms.uRes = { value: new THREE.Vector2(W, PH) }; L.uniforms.uPP = { value: new THREE.Vector2() }; L.uniforms.uS = { value: SC };
    L.mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, blending: THREE.NoBlending, uniforms: L.uniforms, vertexShader: FULL_VERT, fragmentShader: L.full });
  }
  outCanvas = new OffscreenCanvas(W, H); outG = outCanvas.getContext("2d");
  return { TOTAL_FRAMES, FPS, IN_SPAN, OUT_SPAN };
}

function pass(mat, target) { quad.material = mat; R3.setRenderTarget(target); R3.render(quadScene, quadCam); }

const cam0 = new THREE.PerspectiveCamera();
function setCam(ppx, ppy, cam = cam0, F = 1) { // F: bề ngang khung, theo đơn vị của cảnh; ppx, ppy: điểm nhắm, tính theo phần khung từ góc dưới trái
  const n = 0.05 * F, f = 200 * F, hw = 0.5 * n / D, hh = hw * PH / W;
  const cx = (0.5 - ppx) * 2 * hw, cy = (0.5 - ppy) * 2 * hh;
  cam.projectionMatrix.makePerspective(cx - hw, cx + hw, cy + hh, cy - hh, n, f, cam.coordinateSystem);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  if (cam === cam0) cam.position.set(0, 0, D);
  cam.updateMatrixWorld();
}
const project = (v, ppx, ppyTop, y0) => { const k = D / (D - v.z); return { x: ppx + v.x * k * 1080, y: y0 + ppyTop - v.y * k * 1080 }; };

function panel(side, s, web = false) {
  const out = side === "out", F = FIELD * 10 ** (out ? s.eOut : s.eIn);
  // Mở đầu: hai nửa là một khung liền; rồi mỗi nửa tự đưa điểm nhắm về giữa.
  const sp = smooth(1.0, 1.95, s.t);
  let py = out ? lerp(1010, 415, sp) : lerp(50, 565, sp) + 65 * smooth(16, 18, s.d); // px từ mép trên của nửa khung
  if (web) py = 415; // khung trên trang: chữ nằm ở đáy khung cho cả hai phía
  const ppx = 0.5, ppy = 1 - py / 960;
  const ctx = { inSpan: IN_SPAN, moving: (q) => q.d > 0 && (out ? q.d < OUT_SPAN : !q.held),
    dustAmt: (q) => out ? 0.32 * smooth(5.5, 8, q.d) * (1 - 0.65 * smooth(18.5, 20, q.d)) * (1 - smooth(25.5, 26.7, q.d)) : lerp(0.42 * smooth(5.8, 7.5, q.d) + 0.25 * smooth(10.6, 12, q.d), 0.35, smooth(0, 1, q.sinceHold)) };
  const m = mats.bg.uniforms;
  if (out) { m.a.value.set("#1a1f52"); m.b.value.set("#0a0f2c"); m.c.value.set("#03051a"); const k = lerp(0.6, 0.72, smooth(19, 22, s.d)); m.a.value.multiplyScalar(k); m.b.value.multiplyScalar(k); }
  else {
    const warm = new THREE.Color("#5a1020"), cool = new THREE.Color("#0c4a66"), gold = new THREE.Color("#4a3810");
    m.a.value.copy(warm).lerp(cool, smooth(2.8, 4.6, s.d)).lerp(gold, smooth(16.6, 18.2, s.d) * 0.75);
    m.b.value.set("#1c0712").lerp(new THREE.Color("#06203a"), smooth(2.8, 4.6, s.d)); m.c.value.set("#020a18");
  }
  m.uE.value = out ? s.eOut : s.eIn; m.uSeed.value = out ? 2 : 5;
  if (out) { m.uC.value.set("#5b3fd0"); m.uNeb.value = 0.62 * win(s.d, 6.4, 9, 18.5, 20.5) + 0.30 * smooth(18.5, 20.5, s.d) * (1 - smooth(25, 26.6, s.d)); }
  else { m.uC.value.set("#0fa5b8").lerp(new THREE.Color("#c2452f"), smooth(12.6, 15.5, s.d) * 0.9); m.uNeb.value = 0.55 * smooth(6.2, 7.4, s.d) * (1 - 0.25 * smooth(16.5, 18, s.d)); }
  m.pp.value.set(ppx, ppy);
  R3.setRenderTarget(rtA); R3.setClearColor(0, 1); R3.clear(); pass(mats.bg, rtA);
  setCam(ppx, ppy);
  for (const L of out ? layersO : layersI) {
    const a = L.update(s, F, ctx);
    if (a <= 0.002) continue;
    if (L.full) { L.uniforms.uPP.value.set(ppx * W, ppy * PH); pass(L.mat, rtFull); mats.copy.uniforms.t.value = rtFull.texture; }
    else {
      L.scene.traverse((o) => { if (o.isPoints) o.material.uniforms.uPx.value = SC; });
      R3.setRenderTarget(rtMS); R3.setClearColor(0, 0); R3.clear(); if (L.camera) setCam(ppx, ppy, L.camera, F); R3.render(L.scene, L.camera ?? cam0); mats.copy.uniforms.t.value = rtMS.texture;
    }
    mats.copy.uniforms.a.value = a; pass(mats.copy, rtA);
  }
  let src = rtA;
  blooms.forEach(([a, b], i) => {
    mats.down.uniforms.t.value = src.texture; mats.down.uniforms.px.value.set(1 / src.width, 1 / src.height); mats.down.uniforms.th.value = i ? 0 : 0.55; pass(mats.down, a);
    mats.blur.uniforms.t.value = a.texture; mats.blur.uniforms.dir.value.set(1 / a.width, 0); pass(mats.blur, b);
    mats.blur.uniforms.t.value = b.texture; mats.blur.uniforms.dir.value.set(0, 1 / a.height); pass(mats.blur, a);
    src = a;
  });
  const f = mats.final.uniforms; f.t.value = rtA.texture; blooms.forEach(([a], i) => { f[`b${i}`].value = a.texture; });
  f.seed.value = s.frame * 2 + (out ? 0 : 1); f.pp.value.set(ppx, ppy);
  R3.setRenderTarget(null); R3.setViewport(0, out ? PH : 0, W, PH); quad.material = mats.final; R3.render(quadScene, quadCam); R3.setViewport(0, 0, W, H);

  const marks = [];
  if (out && ctx.sun?.a > 0) { const p = project(ctx.sun.p, 540, py, 0); marks.push({ key: "sun", x: p.x + 26, y: p.y + 10, a: ctx.sun.a, ring: p }); }
  if (out && ctx.mw?.a > 0) { const p = project(ctx.mw.p, 540, py, 0); marks.push({ key: "mw", x: p.x, y: p.y + 86, a: ctx.mw.a, align: "center" }); }
  if (out && ctx.m31?.a > 0) { const p = project(ctx.m31.p, 540, py, 0); marks.push({ key: "m31", x: p.x, y: p.y - ctx.m31.r * 1080 - 14, a: ctx.m31.a, align: "center", c: "#DCE6FF" }); }
  for (const q of ctx.quarks ?? []) { const p = project(q.p, 540, py, 960); marks.push({ raw: q.name, x: p.x, y: p.y + 12, a: q.a, align: "center", c: "#1a0b16", w: 800, px: 36, shadow: false }); }
  return marks;
}

/** Dựng một khung; trả về ảnh cho từng ngôn ngữ (cảnh chỉ vẽ một lần). */
export async function frame(n, langs, type = "image/jpeg", quality = 0.96) {
  const s = at(n), marks = [...panel("out", s), ...panel("in", s)], res = [];
  for (const lang of langs) {
    outG.setTransform(1, 0, 0, 1, 0, 0); outG.drawImage(glCanvas, 0, 0); outG.setTransform(SC, 0, 0, SC, 0, 0);
    for (const m of marks) if (m.ring) { outG.globalAlpha = m.a; outG.strokeStyle = "#FFD84D"; outG.lineWidth = 3; outG.beginPath(); outG.arc(m.ring.x, m.ring.y, 13, 0, 7); outG.stroke(); outG.fillStyle = "#FFD84D"; outG.beginPath(); outG.arc(m.ring.x, m.ring.y, 4, 0, 7); outG.fill(); outG.globalAlpha = 1; }
    drawOverlay(outG, s, lang, marks);
    const buf = new Uint8Array(await (await outCanvas.convertToBlob({ type, quality })).arrayBuffer());
    let str = ""; for (let i = 0; i < buf.length; i += 32768) str += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
    res.push(btoa(str));
  }
  return res;
}
/** Một phía cho trang /zoom, không chữ: chỉ số khung đếm từ d = 0. Ký hiệu quark không phụ thuộc ngôn ngữ nên vẽ luôn. */
export async function webFrame(i, side, quality = 0.95) {
  // Quãng đường theo nhịp của trang; chuyển động riêng (tim đập, mây trôi) vẫn theo giây thật.
  const s = { ...at(FPS * (INTRO + (i / FPS) * PAGE_ORDERS_PER_SECOND / ORDERS_PER_SECOND)), t: INTRO + i / FPS }, out = side === "out", marks = panel(side, s, true), c = new OffscreenCanvas(W, PH), g = c.getContext("2d");
  g.drawImage(glCanvas, 0, out ? 0 : PH, W, PH, 0, 0, W, PH); g.setTransform(SC, 0, 0, SC, 0, 0);
  g.textAlign = "center"; g.fillStyle = "#1a0b16"; g.font = '800 36px "Be Vietnam Pro"';
  for (const m of marks) if (m.raw) { g.globalAlpha = m.a; g.fillText(m.raw, m.x, m.y - (out ? 0 : 960)); }
  const buf = new Uint8Array(await (await c.convertToBlob({ type: "image/jpeg", quality })).arrayBuffer());
  let str = ""; for (let k = 0; k < buf.length; k += 32768) str += String.fromCharCode.apply(null, buf.subarray(k, k + 32768));
  return btoa(str);
}
/** Số khung của một phía; khung cuối luôn đứng đúng ở đích. */
export const webFrames = (side) => Math.ceil((side === "out" ? OUT_SPAN : IN_SPAN) / PAGE_ORDERS_PER_SECOND * FPS) + 1;
window.DZ = { init, frame, webFrame, webFrames, at, IN, OUT };
