import * as THREE from "three";
import { CAM_D, NOISE, PX_UNIT } from "./kit.js";
import { buildInward } from "./inward.js";
import { buildOutward } from "./outward.js";
import { drawHud } from "./hud.js";
import { humanGeometry } from "./sdf.js";
import { stateAt } from "./timeline.js";

const quadV = "varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}";
const FOCUS = [612, 1400 - 960]; // tâm cảnh trong từng nửa, px chuẩn tính từ mép trên của nửa đó

let R;
async function init({ width, height, lang, samples = 4 }) {
  const res = width / 1080;
  for (const w of [600, 700, 800]) await document.fonts.load(`${w} 40px "Be Vietnam Pro"`, "Thu phóng hai chiều ệẫữ 10−18");
  await document.fonts.ready;
  const gl = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: false });
  gl.setPixelRatio(1);
  gl.setSize(width, height, false);
  gl.autoClear = false;
  gl.outputColorSpace = THREE.LinearSRGBColorSpace; // tự mã hoá gamma ở bước ghép
  const halfH = height / 2;
  const cam = [0, 1].map((i) => {
    const c = new THREE.PerspectiveCamera((2 * Math.atan(960 / 2 / PX_UNIT / CAM_D) * 180) / Math.PI, 1080 / 960, 0.05, 900);
    c.position.z = CAM_D;
    c.setViewOffset(1080, 960, 0, 480 - FOCUS[i], 1080, 960);
    c.updateMatrixWorld(true);
    return c;
  });
  const opt = { type: THREE.HalfFloatType, depthBuffer: false };
  const rt = [0, 1].map(() => new THREE.WebGLRenderTarget(width, halfH, { type: THREE.HalfFloatType, samples }));
  const LV = 5;
  const chain = [0, 1].map(() => Array.from({ length: LV }, (_, i) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(width >> (i + 1))), Math.max(2, Math.round(halfH / 2 ** (i + 1))), opt)));
  const up = [0, 1].map(() => Array.from({ length: LV - 1 }, (_, i) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(width >> (i + 1))), Math.max(2, Math.round(halfH / 2 ** (i + 1))), opt)));
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  fsq.frustumCulled = false;
  const fs = new THREE.Scene().add(fsq);
  const oc = new THREE.Camera();
  const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: quadV, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  const down = pass("varying vec2 u;uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1,-1)).rgb+texture2D(t,u-px*vec2(1,-1)).rgb;c/=8.;c=min(c,vec3(6.));float l=max(c.r,max(c.g,c.b));c*=mix(1.,smoothstep(.45,1.3,l),k);gl_FragColor=vec4(c,1.);}", { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0 } });
  const upm = pass("varying vec2 u;uniform sampler2D t,b;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,u+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(c/16.*.95+texture2D(b,u).rgb,1.);}", { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
  const fin = pass(`varying vec2 u;uniform sampler2D a,b,ga,gb;uniform float uF,uDim;${NOISE}
vec3 tm(vec3 x){x*=1.12;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){bool top=u.y>.5;vec2 q=vec2(u.x,top?u.y*2.-1.:u.y*2.);vec3 c=top?texture2D(a,q).rgb:texture2D(b,q).rgb;vec3 g=top?texture2D(ga,q).rgb:texture2D(gb,q).rgb;
 c+=g*.34;vec2 p=(q-.5)*vec2(1.05,1.);c*=1.-.62*smoothstep(.36,.82,length(p));
 float s=exp(-abs(u.y-.5)*70.);c+=(top?vec3(.10,.05,.28):vec3(.01,.16,.2))*s*.55;
 c=tm(c*.92);c=pow(c,vec3(1./2.2));float n=h31(vec3(gl_FragCoord.xy,uF))-.5;c+=n*.02;gl_FragColor=vec4(c,1.);}`,
    { a: { value: rt[0].texture }, b: { value: rt[1].texture }, ga: { value: up[0][0].texture }, gb: { value: up[1][0].texture }, uF: { value: 0 }, uDim: { value: 0 } });
  const draw = (m, target) => { fsq.material = m; gl.setRenderTarget(target); gl.render(fs, oc); };

  const worlds = [buildOutward(humanGeometry(false)), buildInward(humanGeometry(true))];
  const cv = document.createElement("canvas");
  cv.width = width; cv.height = height;
  const x = cv.getContext("2d", { willReadFrequently: true });

  function render(frame) {
    const st = stateAt(frame);
    const marks = {};
    worlds.forEach((w, i) => {
      w.update(st, res);
      gl.setRenderTarget(rt[i]);
      gl.clear();
      gl.render(w.scene, cam[i]);
      let src = rt[i];
      chain[i].forEach((c, k) => {
        down.uniforms.t.value = src.texture; down.uniforms.px.value.set(1 / src.width, 1 / src.height); down.uniforms.k.value = k === 0 ? 1 : 0;
        draw(down, c); src = c;
      });
      for (let k = LV - 2; k >= 0; k -= 1) {
        upm.uniforms.t.value = src.texture; upm.uniforms.px.value.set(1 / src.width, 1 / src.height); upm.uniforms.b.value = chain[i][k].texture;
        draw(upm, up[i][k]); src = up[i][k];
      }
      for (const [k, m] of Object.entries(w.marks)) {
        if (!m) continue;
        const p = m.p.clone().project(cam[i]);
        marks[k] = { x: (p.x * 0.5 + 0.5) * 1080, y: (0.5 - p.y * 0.5) * 960 + i * 960, a: m.a };
      }
    });
    fin.uniforms.uF.value = frame % 997;
    draw(fin, null);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.drawImage(gl.domElement, 0, 0);
    x.setTransform(res, 0, 0, res, 0, 0);
    drawHud(x, st, lang, marks);
    return st;
  }
  R = { render, cv, x, width, height };
  document.body.append(cv);
}

/** Vẽ một khung rồi gửi RGBA thô về máy chủ node. */
async function frame(n, slot) {
  const t0 = performance.now();
  const st = R.render(n);
  const px = R.x.getImageData(0, 0, R.width, R.height).data;
  const t1 = performance.now();
  await fetch(`/frame/${slot}/${n}`, { method: "POST", body: px });
  return { ...st, ms: t1 - t0 };
}
window.dz = { init, frame, stateAt };
