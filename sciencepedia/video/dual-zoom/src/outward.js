/** Nửa trên: phóng RA. Mọi thứ đặt theo mét thật; `e` là số mũ tầm nhìn. */
import * as THREE from "three";
import { feature } from "topojson-client";
import land10 from "world-atlas/land-10m.json";
import { MOONS, PLANETS } from "@/lib/solar-data";
import { NOISE, backdrop, farStars, floorSize, glow, logDust, order, place, points, setAll, soft, solid } from "./kit.js";
import { E, S } from "./timeline.js";
import { clamp, lerp, rng, smooth, win } from "./util.js";

const LON = 107.6, LAT = 15.75; // điểm xuất phát: miền Trung Việt Nam
const MOON = MOONS.find((m) => m.id === "moon");
const RAD = Math.PI / 180;

function landTexture(w, h, lon0, lon1, lat0, lat1) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const x = cv.getContext("2d");
  x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
  const geo = feature(land10, land10.objects.land);
  const polys = (geo.features ?? [geo]).flatMap((f) => (f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates));
  const path = new Path2D();
  for (const poly of polys)
    for (const ring of poly) {
      ring.forEach(([lo, la], i) => {
        const px = ((lo - lon0) / (lon1 - lon0)) * w, py = ((lat1 - la) / (lat1 - lat0)) * h;
        if (i) path.lineTo(px, py); else path.moveTo(px, py);
      });
      path.closePath();
    }
  // Kênh R: đất; G: bờ biển làm nhoè (vùng nước nông)
  x.globalCompositeOperation = "lighter";
  x.filter = `blur(${Math.round(w / 420)}px)`;
  x.fillStyle = "#00ff00"; x.fill(path, "evenodd");
  x.filter = "none";
  x.fillStyle = "#ff0000"; x.fill(path, "evenodd");
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const LB = [LON - 9, LON + 9, LAT - 9, LAT + 9];

function earthMaterial(world, local) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vO,vN,vV;void main(){vO=position;vN=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);vV=m.xyz;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vO,vN,vV;uniform sampler2D uW,uL;uniform float uAlpha,uTime,uE,uFlat;uniform vec3 uSun;${NOISE}
void main(){vec3 o=normalize(vO);float lat=asin(clamp(o.y,-1.,1.))/${RAD};float lon=atan(o.x,o.z)/${RAD};
 vec2 uw=vec2(fract(lon/360.+.5),lat/180.+.5);vec2 gx=dFdx(vec2(lon,lat)),gy=dFdy(vec2(lon,lat));if(abs(gx.x)>90.)gx.x=0.;if(abs(gy.x)>90.)gy.x=0.;
 vec4 t=textureGrad(uW,uw,gx/vec2(360.,180.),gy/vec2(360.,180.));
 vec2 ul=vec2((lon-${LB[0].toFixed(2)})/18.,(lat-${LB[2].toFixed(2)})/18.);float inL=step(0.,ul.x)*step(ul.x,1.)*step(0.,ul.y)*step(ul.y,1.);
 vec4 tl=textureGrad(uL,clamp(ul,0.,1.),gx/18.,gy/18.);float land=mix(t.r,tl.r,inL);float coast=t.g;
 float n=fbm(o*7.),n2=fbm(o*31.+n*2.),n3=fbm(o*190.),al=abs(lat);
 float dry=smoothstep(11.,20.,al+n*8.-4.)*(1.-smoothstep(31.,40.,al+n*10.-5.));
 // vùng ẩm gió mùa Á châu + Đông Nam nước Mỹ: bớt khô
 dry*=1.-smoothstep(76.,92.,lon)*step(0.,lat)*.92; dry*=1.-smoothstep(-102.,-94.,lon)*(1.-smoothstep(-25.,-19.,lon))*.9;
 dry=clamp(dry+(n2-.5)*.5*dry,0.,1.);
 vec3 green=mix(vec3(.018,.075,.02),vec3(.07,.15,.035),n2);vec3 sand=mix(vec3(.27,.18,.08),vec3(.44,.31,.16),n2);
 vec3 cold=mix(vec3(.05,.085,.04),vec3(.16,.14,.09),n2);
 vec3 g=mix(green,cold,smoothstep(42.,60.,al));g=mix(g,sand,dry);g*=.7+.6*n3;
 float mt=smoothstep(.56,.72,fbm(o*16.+3.));g=mix(g,vec3(.17,.13,.085),mt*.45);
 float ice=smoothstep(64.,72.,al+n*9.-4.5);float gl=smoothstep(60.,66.,lat)*smoothstep(-58.,-50.,lon)*(1.-smoothstep(-24.,-16.,lon));ice=max(ice,gl);
 g=mix(g,vec3(.78,.85,.92),ice);
 vec3 sea=mix(vec3(.004,.022,.075),vec3(.012,.12,.2),smoothstep(.02,.6,coast));sea=mix(sea,vec3(.6,.72,.82),smoothstep(74.,80.,al+n*6.-3.));
 vec3 c=mix(sea,g,smoothstep(.35,.65,land));
 vec3 w=vec3(n,n2,.3)*1.1;float cl=fbm(o*vec3(3.4,6.2,3.4)+w+vec3(uTime*.004,0.,0.));float cd=fbm(o*22.+w*3.);
 float ce=fbm(o*130.+cd*4.);float cloud=smoothstep(.54,.8,cl*.74+cd*.26+(ce-.5)*.16);cloud*=mix(1.,.45,uFlat);
 vec3 N=normalize(vN),V=normalize(-vV);float ndl=dot(N,normalize(uSun));float day=smoothstep(-.12,.55,ndl);
 vec3 col=c*(day*1.75+.012);float sp=pow(max(dot(N,normalize(normalize(uSun)+V)),0.),60.);col+=sp*(1.-smoothstep(.35,.65,land))*(1.-cloud)*vec3(1.,.85,.6)*.55*day;
 col=mix(col,vec3(1.,.98,.96)*(day*1.25+.01),cloud*.88);
 float fr=pow(1.-clamp(dot(N,V),0.,1.),2.4);col+=vec3(.12,.42,1.)*fr*(day*1.5+.03);
 gl_FragColor=vec4(col,uAlpha);}`,
    uniforms: { uW: { value: world }, uL: { value: local }, uAlpha: { value: 1 }, uTime: { value: 0 }, uE: { value: 0 }, uFlat: { value: 0 }, uSun: { value: new THREE.Vector3(-0.55, 0.42, 0.72) } },
    transparent: true,
  });
}

/** Mặt đất vô hạn chi tiết: mỗi thang lớn có hoạ tiết riêng, trộn theo tầm nhìn. */
function groundMaterial(local) {
  return new THREE.ShaderMaterial({
    vertexShader: `varying vec3 vP,vV;uniform float uView;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vV=m.xyz;vP=position*uView;gl_Position=projectionMatrix*m;}`,
    fragmentShader: `varying vec3 vP,vV;uniform float uAlpha,uE,uFog;uniform sampler2D uL;uniform vec3 uFogC;${NOISE}
vec2 h2(vec2 p){return vec2(h31(vec3(p,1.)),h31(vec3(p,7.)));}
vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 q=g+h2(i+g)*.75+.12-f;float d=max(abs(q.x*.95+q.y*.3),abs(q.y*.95-q.x*.3));if(d<a){b=a;a=d;id=h31(vec3(i+g,3.));}else if(d<b)b=d;}return vec3(a,b-a,id);}
void main(){vec2 p=vec2(vP.x,-vP.z);float e=uE;
 float px=length(vec2(dFdx(p.x),dFdy(p.y)))+1e-6;
 float g1=fbm(vec3(p*6.,1.)),g2=fbm(vec3(p*.6,2.)),g3=fbm(vec3(p*.03,3.)),g4=fbm(vec3(p*.0014,4.)),g5=fbm(vec3(p*.00007,5.));
 g1=mix(g1,.48,smoothstep(.02,.2,px));g2=mix(g2,.48,smoothstep(.2,2.,px));g3=mix(g3,.48,smoothstep(5.,40.,px));
 vec3 grass=mix(vec3(.016,.055,.022),vec3(.075,.15,.04),g1*.55+g2*.6-.1);
 // ruộng đồng 60–300 m
 vec3 f=vor(p/170.);vec3 fc=mix(vec3(.05,.13,.035),mix(vec3(.21,.19,.05),vec3(.03,.10,.06),step(.55,fract(f.z*7.))),fract(f.z*13.)*.8);fc*=.75+.5*g3;
 fc=mix(fc,vec3(.13,.115,.08),(1.-smoothstep(.02,.05,f.y))*(1.-smoothstep(12.,60.,px)));
 float far=smoothstep(8.,60.,length(p));vec3 c=mix(grass,fc,far*smoothstep(1.2,2.3,e));
 // rừng + núi
 float hill=smoothstep(.45,.62,g4);vec3 wood=mix(vec3(.012,.05,.02),vec3(.045,.095,.03),g3);c=mix(c,wood*(.6+.9*g4),hill*smoothstep(60.,400.,length(p)));
 // sông uốn
 float rv=abs(p.x*.35+p.y+900.+1500.*(fbm(vec3(p*.00022,9.))-.5)*4.);float rw=130.;c=mix(c,vec3(.02,.09,.14),1.-smoothstep(rw,rw+max(px*1.5,18.),rv));
 float rd=abs(p.y*.4-p.x-230.+300.*(fbm(vec3(p*.0011,12.))-.5));c=mix(c,vec3(.24,.2,.15),(1.-smoothstep(5.,6.+px*1.3,rd))*.8);
 c=mix(c,mix(vec3(.015,.06,.02),vec3(.09,.13,.05),g5),smoothstep(3.8,4.9,e)*.8*(1.-.5*g4));
 vec2 ll=vec2(${LON.toFixed(3)}+p.x/107100.,${LAT.toFixed(3)}+p.y/111320.);vec2 ul=(ll-vec2(${LB[0].toFixed(2)},${LB[2].toFixed(2)}))/18.;float land=texture2D(uL,clamp(ul,0.,1.)).r;
 c=mix(vec3(.008,.07,.13),c,mix(1.,smoothstep(.3,.7,land),smoothstep(3.4,4.2,e)));
 c*=1.75; float dist=length(vV);c=mix(c,uFogC,uFog*smoothstep(3.,26.,dist));
 gl_FragColor=vec4(c,uAlpha);}`,
    uniforms: { uAlpha: { value: 1 }, uTime: { value: 0 }, uE: { value: 0 }, uView: { value: 1 }, uFog: { value: 1 }, uFogC: { value: new THREE.Color("#2b2350") }, uL: { value: local } },
    transparent: true, side: THREE.DoubleSide, depthTest: false,
  });
}

const CLOUD_FRAG = `varying vec2 u;uniform float uAlpha,uTime,uScale,uSeed;${NOISE}
void main(){vec2 p=u*uScale;float a=fbm(vec3(p*1.0,uSeed+uTime*.03));float b=fbm(vec3(p*3.1+a*2.,uSeed+4.));float d=smoothstep(.46,.72,a*.75+b*.4);
 vec3 c=mix(vec3(.32,.36,.62),vec3(1.05,.93,.86),smoothstep(.3,.75,b+a*.3));gl_FragColor=vec4(c,d*uAlpha*smoothstep(1.,.55,length(u)));}`;
function cloudSheet(seed) {
  const m = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: CLOUD_FRAG,
    uniforms: { uAlpha: { value: 0 }, uTime: { value: 0 }, uScale: { value: 7 }, uSeed: { value: seed } },
    transparent: true, depthWrite: false, depthTest: false,
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m);
  o.frustumCulled = false;
  return o;
}

/** Đĩa thiên hà: xoắn ốc log bằng shader + hạt sao có bề dày. */
export function galaxy({ seed, arms = 4, pitch = 0.24, n = 26000, warm = "#ffd9a0", cool = "#9db4ff", bar = 0.16 }) {
  const g = new THREE.Group();
  const m = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;varying vec3 vV;void main(){u=position.xy*2.;vec4 m=modelViewMatrix*vec4(position,1.);vV=m.xyz;gl_Position=projectionMatrix*m;}",
    fragmentShader: `varying vec2 u;varying vec3 vV;uniform float uAlpha,uLod;uniform vec3 uWarm,uCool;${NOISE}
void main(){float r=length(u);float th=atan(u.y,u.x);float lr=log(max(r,.02));
 float n=fbm(vec3(u*5.,${seed.toFixed(1)})),n2=fbm(vec3(u*17.+n*2.,${(seed + 3).toFixed(1)}));float n3=uLod>0.?fbm(vec3(u*160.,4.)):.5;
 float ph=${arms.toFixed(1)}*(th-lr/${pitch.toFixed(2)})+(n-.5)*3.2;float arm=pow(.5+.5*cos(ph),2.2);float dust=pow(.5+.5*cos(ph+1.05),7.);
 float env=exp(-r*3.1)*smoothstep(1.,.72,r);
 vec2 b=mat2(.82,.57,-.57,.82)*u;float br=exp(-pow(length(b*vec2(1.,2.4))/${bar.toFixed(2)},1.6));
 vec3 c=mix(uCool,uWarm,exp(-r*4.2))*env*(.35+2.3*arm*(.35+1.1*n2));
 c+=vec3(1.,.28,.42)*env*arm*smoothstep(.62,.8,n2)*2.4*smoothstep(.12,.3,r);
 c*=1.-.72*dust*(.4+n2)*smoothstep(.05,.18,r);c*=mix(1.,.45+1.1*n3,uLod);
 c=c*c*1.1+c*.55;c+=uWarm*br*1.3+vec3(1.,.95,.85)*exp(-r*r*900.)*2.;
 float nf=smoothstep(.2,1.4,-vV.z);gl_FragColor=vec4(c*uAlpha*nf,1.);}`,
    uniforms: { uAlpha: { value: 1 }, uLod: { value: 0 }, uTime: { value: 0 }, uWarm: { value: new THREE.Color(warm) }, uCool: { value: new THREE.Color(cool) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const disk = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), m);
  disk.frustumCulled = false;
  g.add(disk);
  const R = rng(seed * 101);
  const pos = [], col = [], size = [];
  const W = new THREE.Color(warm), C = new THREE.Color(cool), P = new THREE.Color("#ff8aa8");
  for (let i = 0; i < n; i += 1) {
    const bulge = R() < 0.14;
    let r, th;
    if (bulge) { r = Math.abs(R.gauss()) * 0.05; th = R() * 6.2832; }
    else {
      r = clamp(-Math.log(1 - R() * 0.96) * 0.17 + 0.015, 0, 0.5);
      const k = Math.floor(R() * arms);
      th = Math.log(r * 2) / pitch + (k * 2 * Math.PI) / arms + R.gauss() * (R() < 0.6 ? 0.16 : 0.75);
    }
    const thick = bulge ? 0.028 : 0.006;
    pos.push(Math.cos(th) * r, Math.sin(th) * r, R.gauss() * thick);
    const c = bulge ? W : R() < 0.04 ? P : C.clone().lerp(W, clamp(1 - r * 3.2) * 0.8);
    const b = 0.1 + 0.7 * R() ** 5;
    col.push(c.r * b, c.g * b, c.b * b);
    size.push(1.1 + 2.6 * R() ** 7);
  }
  const p = points({ pos, col, size, persp: 0.5, maxPx: 9 });
  g.add(p);
  g.userData = { disk: m, pts: p };
  return g;
}

/** Mạng vũ trụ: hạt bị kéo về cạnh Voronoi, tức là sợi và nút quanh khoảng rỗng. */
function cosmicWeb({ seed, seeds, n, radius = 1, jitter = 0.012, size = [1, 3], edge = false }) {
  const R = rng(seed);
  const ball = (rad) => { const d = R.dir(); const r = rad * Math.cbrt(R()); return [d[0] * r, d[1] * r, d[2] * r]; };
  const sd = Array.from({ length: seeds }, () => ball(radius * 1.12));
  const pos = [], col = [], sz = [];
  const cA = new THREE.Color("#7c6cff"), cB = new THREE.Color("#ffd9b0"), cC = new THREE.Color("#c4b5fd");
  while (pos.length < n * 3) {
    const p = ball(radius);
    const near = [];
    for (let i = 0; i < seeds; i += 1) {
      const s = sd[i];
      const q = (s[0] - p[0]) ** 2 + (s[1] - p[1]) ** 2 + (s[2] - p[2]) ** 2;
      if (near.length < 4 || q < near[3][0]) {
        near.push([q, s]);
        near.sort((a, b) => a[0] - b[0]);
        if (near.length > 4) near.pop();
      }
    }
    // dời p tới tập cách đều 3 hạt giống gần nhất (sợi) hoặc 4 (nút)
    const a = near[0][1];
    const k = R() < 0.24 ? 3 : R() < 0.9 ? 2 : 1;
    const x = [...p];
    for (let it = 0; it < 14; it += 1)
      for (let j = 1; j <= k; j += 1) {
        const b = near[j][1];
        const nx = b[0] - a[0], ny = b[1] - a[1], nz = b[2] - a[2];
        const c = (b[0] ** 2 + b[1] ** 2 + b[2] ** 2 - a[0] ** 2 - a[1] ** 2 - a[2] ** 2) / 2;
        const h = (nx * x[0] + ny * x[1] + nz * x[2] - c) / (nx * nx + ny * ny + nz * nz);
        x[0] -= nx * h; x[1] -= ny * h; x[2] -= nz * h;
      }
    const l = Math.hypot(...x);
    if (l > radius || Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2]) > radius * 0.5) continue;
    const j = jitter * (k === 3 ? 1.5 : 1) * (0.3 + R());
    pos.push(x[0] + R.gauss() * j, x[1] + R.gauss() * j, x[2] + R.gauss() * j);
    const c = k === 3 ? cB : R() < 0.5 ? cA : cC;
    const b = (k === 3 ? 0.55 : k === 2 ? 0.3 : 0.12) * (0.4 + R()) * (edge ? 1 - smooth(0.45, 0.95, l / radius) : 1);
    col.push(c.r * b, c.g * b, c.b * b);
    sz.push(size[0] + (size[1] - size[0]) * R() ** 5 * (k === 3 ? 1.4 : 1));
  }
  return { pos, col, size: sz };
}

export function buildOutward(human) {
  const scene = new THREE.Scene();
  const bg = backdrop({ a: "#0d1030", b: "#03040f", c: "#5b3fd0", seed: 2 });
  const stars = farStars(11, 900, ["#ffffff", "#c4b5fd", "#ffe9c8"]);
  const dust = logDust({ seed: 5, n: 1100, colors: ["#ffffff", "#bcd0ff", "#ffe2b8", "#c4b5fd"], span: 2.6, lo: 0.36 });
  // vài chục ngôi sao gần, to và có màu: giữ khoảng 10¹⁴–10¹⁹ m không bị trống
  const suns = logDust({ seed: 88, n: 260, colors: ["#ffffff", "#9fc0ff", "#ffcf8a", "#ff9f7a"], span: 2.2, sizes: [5, 34], maxPx: 44, lo: 0.3 });
  scene.add(bg, stars, dust, suns);

  /* --- Mặt đất --- */
  const world = landTexture(8192, 4096, -180, 180, -90, 90);
  const local = landTexture(4096, 4096, ...LB);
  const pivot = new THREE.Group();
  scene.add(pivot);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({
    vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec3 p;uniform float uAlpha;${NOISE}void main(){float h=p.y;vec3 c=mix(vec3(.62,.27,.22),vec3(.19,.10,.33),smoothstep(-.02,.16,h));c=mix(c,vec3(.018,.022,.10),smoothstep(.1,.5,h));
 float n=fbm(vec3(p.x*4.,p.y*22.,p.z*4.));c+=vec3(.55,.2,.16)*smoothstep(.5,.75,n)*smoothstep(.3,.04,abs(h-.07))*.7;gl_FragColor=vec4(c,uAlpha);}`,
    uniforms: { uAlpha: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false,
  }));
  sky.renderOrder = -50;
  const groundMat = groundMaterial(local);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 96).rotateX(-Math.PI / 2), groundMat);
  ground.renderOrder = -40;
  const manMat = soft({ color: "#ffbe62", rim: "#b79bff", rimPower: 1.3, amb: 0.28, key: [-0.6, 0.6, 0.55], keyColor: "#ffe6c4", spec: 0.18, near: 0.3 });
  const man = solid(human, manMat);
  const R = rng(77);
  const shade = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 u;uniform float uAlpha;void main(){gl_FragColor=vec4(0.,.005,.02,uAlpha*.62*smoothstep(1.,.2,length(u)));}",
    uniforms: { uAlpha: { value: 1 } }, transparent: true, depthWrite: false,
  }), 701);
  shade.frustumCulled = false; shade.renderOrder = -30;
  const TREES = 700;
  const treeGeo = new THREE.SphereGeometry(1, 28, 20);
  {
    const q = treeGeo.attributes.position;
    for (let i = 0; i < q.count; i += 1) {
      const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
      const b = 1 + 0.16 * Math.sin(x * 5 + 1) * Math.sin(y * 6) * Math.sin(z * 5 + 2) + 0.1 * Math.sin(x * 11 + z * 9) * Math.sin(y * 12);
      q.setXYZ(i, x * b, y * b, z * b);
    }
    treeGeo.computeVertexNormals();
  }
  const trees = solid(treeGeo, soft({ color: "#2f7a45", rim: "#8b7bff", rimPower: 0.12, amb: 0.2, key: [-0.6, 0.6, 0.55], keyColor: "#ffdcae", spec: 0, near: 0.5, body: "c*=.6+.8*fbm(vO*3.+vI);" }), TREES);
  const trunks = solid(new THREE.CylinderGeometry(0.1, 0.16, 1, 8), soft({ color: "#4a3426", rim: "#8b7bff", rimPower: 0.2, near: 0.5 }), TREES);
  {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), c = new THREE.Color();
    const m = trees.userData.main, k = trunks.userData.main;
    for (let i = 0; i < TREES; i += 1) {
      let x, z;
      do {
        const r = 5 + 330 * R() ** 1.5, a = R() * 6.2832;
        x = Math.cos(a) * r; z = Math.sin(a) * r;
      } while (Math.abs(x) < 3.4 && z > -9);
      const s = R.range(1.3, 2.7);
      M.compose(new THREE.Vector3(x, s * 1.65 - 0.85, z), Q, new THREE.Vector3(s, s * R.range(0.85, 1.25), s));
      m.setMatrixAt(i, M);
      m.setColorAt(i, c.setHSL(R.range(0.2, 0.38), 0.3, R.range(0.55, 1)));
      M.compose(new THREE.Vector3(x, s * 0.5 - 0.85, z), Q, new THREE.Vector3(s, s * 1.2, s));
      k.setMatrixAt(i, M);
      M.compose(new THREE.Vector3(x + s * 0.55, -0.84, z + s * 0.3), Q, new THREE.Vector3(s * 1.35, 1, s * 1.1));
      shade.setMatrixAt(i, M);
    }
    trees.children[0].instanceColor = m.instanceColor;
    M.compose(new THREE.Vector3(0.12, -0.845, -0.06), Q, new THREE.Vector3(0.42, 1, 0.26));
    shade.setMatrixAt(700, M);
  }
  order(man, 3);
  pivot.add(sky, ground, shade, trunks, trees, man);

  const cloudA = cloudSheet(3), cloudB = cloudSheet(11), cloudC = cloudSheet(23);
  [cloudA, cloudB, cloudC].forEach((c, i) => { c.renderOrder = 12 + i; scene.add(c); });

  /* --- Trái Đất, Mặt Trăng --- */
  const earth = new THREE.Mesh(new THREE.SphereGeometry(0.5, 384, 256), earthMaterial(world, local));
  earth.renderOrder = -45; // vẽ trước mặt đất: mặt đất tan ra thì quả cầu đã ở sẵn phía dưới
  const earthSpin = new THREE.Group();
  earthSpin.rotation.order = "XYZ";
  const spinTo = (lon, lat) => { earth.rotation.set(0, 0, 0); earth.rotation.y = -lon * RAD; earthSpin.rotation.x = lat * RAD; };
  // Kinh độ 0 của lưới là +z trong shader (atan(x,z)); quay để điểm xuất phát nhìn về camera.
  spinTo(LON, LAT);
  earthSpin.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(0.5, 128, 96), new THREE.ShaderMaterial({
    vertexShader: "varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position*1.055,1.);v=m.xyz;gl_Position=projectionMatrix*m;}",
    fragmentShader: "varying vec3 n,v;uniform float uAlpha;void main(){float f=clamp(dot(normalize(n),normalize(v)),0.,1.);float d=smoothstep(-.35,.6,dot(-normalize(n),normalize(vec3(.55,-.42,-.72)))+.25);gl_FragColor=vec4(vec3(.16,.48,1.)*pow(f*2.6,2.2)*uAlpha*(.12+d),1.);}",
    uniforms: { uAlpha: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  atmo.renderOrder = 1;
  const earthGrp = new THREE.Group();
  earthGrp.add(earthSpin, atmo);
  const earthGlow = glow("#5fb4ff", { power: 1.1 });
  const MOON_D = MOON.orbitKm * 2000; // đường kính quỹ đạo Mặt Trăng, mét
  const moonOrbit = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;varying vec3 vV;void main(){u=position.xy*2.;vec4 m=modelViewMatrix*vec4(position,1.);vV=m.xyz;gl_Position=projectionMatrix*m;}",
    fragmentShader: "varying vec2 u;varying vec3 vV;uniform float uAlpha,uRes;void main(){float r=length(u),w=fwidth(r);float th=atan(u.y,u.x);float l=smoothstep(1.7*uRes+.6,.4,abs(r-1.)/w);float b=mod(.5-th,6.28319)/6.28319;gl_FragColor=vec4(vec3(.62,.72,1.)*l*(.2+.8*pow(1.-b,2.))*uAlpha*smoothstep(.1,.8,-vV.z),1.);}",
    uniforms: { uAlpha: { value: 1 }, uRes: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  const mTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, 0.2, 0));
  moonOrbit.quaternion.copy(mTilt); moonOrbit.renderOrder = 1; moonOrbit.frustumCulled = false;
  const moonDir = new THREE.Vector3(Math.cos(0.5) / 2, Math.sin(0.5) / 2, 0).applyQuaternion(mTilt);
  const moon = order(solid(new THREE.SphereGeometry(0.5, 40, 28), soft({ color: "#d8d6d2", rimPower: 0.1, amb: 0.6, key: [-0.55, 0.42, 0.72], near: 0.1, body: "c*=.55+.6*fbm(vO*7.);" })), 3);
  scene.add(earthGrp, earthGlow, moonOrbit, moon);

  /* --- Hệ Mặt Trời: quỹ đạo theo khoảng cách thật --- */
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.98, 0.16, 0.1));
  const sunR = PLANETS.map((p) => p.realDistanceKm * 1000);
  const angles = [0.7, 2.5, 3.75, 1.3, 5.45, 3.4, 0.35, 4.35];
  const pc = ["#d6c7b2", "#f3cf8a", "#6bb8ff", "#ff8d66", "#f0cda0", "#ffe3a0", "#8ef0f5", "#6f9cff"];
  const pr = [0.007, 0.0105, 0.011, 0.0085, 0.027, 0.022, 0.0165, 0.016];
  const ppos = sunR.map((r, i) => new THREE.Vector3(Math.cos(angles[i]) * r, Math.sin(angles[i]) * r, 0).applyQuaternion(tilt));
  const ep = ppos[2];
  const sunPos = [-ep.x, -ep.y, -ep.z]; // gốc toạ độ = Trái Đất
  const NEP = sunR[7] * 2;
  const orbMat = new THREE.ShaderMaterial({
    vertexShader: "varying vec2 u;varying vec3 vV;void main(){u=position.xy;vec4 m=modelViewMatrix*vec4(position,1.);vV=m.xyz;gl_Position=projectionMatrix*m;}",
    fragmentShader: `varying vec2 u;varying vec3 vV;uniform float uAlpha,uRes;uniform float uR[8];uniform float uA[8];uniform vec3 uC[8];
void main(){float r=length(u);float th=atan(u.y,u.x);float w=fwidth(r)+1e-9;vec3 c=vec3(0.);
 for(int i=0;i<8;i++){float d=abs(r-uR[i])/w;float l=smoothstep(1.9*uRes+.6,.4,d);float b=mod(uA[i]-th,6.28319)/6.28319;
  float vis=smoothstep(3.,14.,uR[i]/w);c+=mix(vec3(.62,.6,1.),uC[i],.55)*l*(.16+.95*pow(1.-b,3.))*vis;}
 gl_FragColor=vec4(c*uAlpha*smoothstep(.1,.8,-vV.z),1.);}`,
    uniforms: { uAlpha: { value: 1 }, uRes: { value: 1 }, uTime: { value: 0 }, uR: { value: sunR.map((r) => r / NEP) }, uA: { value: angles }, uC: { value: pc.map((c) => new THREE.Color(c)) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  const orbits = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), orbMat);
  orbits.quaternion.copy(tilt); orbits.frustumCulled = false; orbits.renderOrder = 1;
  scene.add(orbits);
  const sunBall = solid(new THREE.SphereGeometry(0.5, 64, 48), soft({ color: "#ffcf70", rim: "#ff9a3d", rimPower: 1.2, amb: 1, near: 0.1, body: "float q=fbm(vO*14.+uTime*.1);em=mix(vec3(1.6,.55,.08),vec3(2.4,1.7,.8),q);c*=0.;" }));
  const sunGlow = glow("#ffb347", { power: 1.5 });
  scene.add(sunGlow, order(sunBall, 6));
  const planets = PLANETS.map((p, i) => {
    const b = solid(new THREE.SphereGeometry(0.5, 40, 28), soft({ color: pc[i], rim: pc[i], rimPower: 0.5, amb: 0.35, near: 0.1, body: i === 4 || i === 5 ? "c*=.72+.45*sin(vO.y*38.+fbm(vO*6.)*3.);" : "c*=.75+.5*fbm(vO*5.);" }));
    const g = new THREE.Group();
    g.add(b);
    if (i === 5) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.66, 1.15, 72), soft({ color: "#ffe3b0", rimPower: 0, amb: 0.8, side: THREE.DoubleSide, near: 0.1, body: "float q=length(vO.xy);a=.75*(1.-smoothstep(.0,.03,.03-abs(q-.93)));" }));
      ring.rotation.set(-1.15, 0.3, 0);
      ring.renderOrder = 2;
      g.add(ring);
    }
    order(g, 7);
    scene.add(g);
    return g;
  });

  /* --- Ngân Hà --- */
  const gTilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.92, -0.2, 0.25));
  const mw = galaxy({ seed: 4, n: 42000 });
  mw.quaternion.copy(gTilt);
  scene.add(mw);
  const LY = 9.46e15;
  const sunInGal = new THREE.Vector3(Math.cos(-0.62), Math.sin(-0.62), 0).multiplyScalar(26670 * LY).applyQuaternion(gTilt);
  const gc = [-sunInGal.x, -sunInGal.y, -sunInGal.z];
  const nearDust = logDust({ seed: 15, n: 1500, colors: ["#ffffff", "#a9c0ff", "#ffd7a1", "#ff9fb4"], span: 2.6, flat: 0.1, sizes: [1, 4.4] });
  nearDust.quaternion.copy(gTilt);
  scene.add(nearDust);
  const here = glow("#FFD84D", { power: 1.6 });
  scene.add(here);

  /* --- Nhóm Địa phương --- */
  const m31dir = new THREE.Vector3(0.62, 0.7, -0.35).normalize().multiplyScalar(2.5e6 * LY);
  const m31pos = [gc[0] + m31dir.x, gc[1] + m31dir.y, gc[2] + m31dir.z];
  const m31 = galaxy({ seed: 9, arms: 2, pitch: 0.2, n: 24000, warm: "#ffe0b0", cool: "#b3c4ff", bar: 0.13 });
  m31.quaternion.setFromEuler(new THREE.Euler(-1.2, 0.35, -0.6));
  const m33 = galaxy({ seed: 14, arms: 3, pitch: 0.42, n: 9000, warm: "#ffe9d0", cool: "#9fc0ff", bar: 0.07 });
  m33.quaternion.setFromEuler(new THREE.Euler(-0.7, 0.3, 0.5));
  const m33pos = [m31pos[0] + 0.62e22, m31pos[1] - 0.55e22, m31pos[2] + 0.2e22];
  scene.add(m31, m33);
  let dwarfs;
  {
    const D = rng(303);
    const pos = [], col = [], size = [];
    for (let i = 0; i < 84; i += 1) {
      const host = i < 32 ? gc : i < 64 ? m31pos : [(gc[0] + m31pos[0]) / 2, (gc[1] + m31pos[1]) / 2, 0];
      const r = i < 64 ? D.range(0.03, 0.13) : D.range(0.14, 0.46);
      const d = D.dir();
      pos.push(host[0] / S["galaxy-group"] + d[0] * r, host[1] / S["galaxy-group"] + d[1] * r, host[2] / S["galaxy-group"] + d[2] * r);
      const c = new THREE.Color(["#ffe3b3", "#b9c8ff", "#c4b5fd", "#ffffff"][Math.floor(D() * 4)]);
      const b = D.range(0.35, 0.9);
      col.push(c.r * b, c.g * b, c.b * b);
      size.push(D.range(5, 13));
    }
    dwarfs = points({ pos, col, size, persp: 0.8, maxPx: 34, soft: 2.8 });
  }
  scene.add(dwarfs);

  /* --- Mạng vũ trụ --- */
  const webData = cosmicWeb({ seed: 8, seeds: 170, n: 60000, radius: 1, jitter: 0.012, size: [1.2, 5], edge: true });
  const webs = [2.2e24, 2.2e25].map((m, i) => {
    const w = points({ ...webData, persp: 0.45, maxPx: 14 });
    w.rotation.set(i * 1.3, 0.4 + i * 0.9, i * 0.7);
    scene.add(w);
    return { o: w, m };
  });
  const uni = points({ ...cosmicWeb({ seed: 21, seeds: 1500, n: 130000, radius: 0.5, jitter: 0.0028, size: [1.1, 3.4] }), persp: 0.35, maxPx: 10 });
  const horizon = new THREE.Mesh(new THREE.SphereGeometry(0.505, 128, 96), new THREE.ShaderMaterial({
    vertexShader: "varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=m.xyz;gl_Position=projectionMatrix*m;}",
    fragmentShader: "varying vec3 n,v;uniform float uAlpha;void main(){float f=1.-abs(dot(normalize(n),normalize(v)));gl_FragColor=vec4((vec3(.33,.2,1.)*pow(f,3.)*.9+vec3(.95,.75,1.)*pow(f,22.)*1.5)*uAlpha*smoothstep(.1,.7,-v.z),1.);}",
    uniforms: { uAlpha: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  horizon.renderOrder = 8;
  const uniGrp = new THREE.Group();
  uniGrp.add(uni, horizon);
  scene.add(uniGrp);

  const lgc = [(gc[0] + m31pos[0]) / 2, (gc[1] + m31pos[1]) / 2, (gc[2] + m31pos[2]) / 2];

  /** Tiêu điểm: Trái Đất → Mặt Trời → tâm Ngân Hà → tâm Nhóm → (lại) chỗ ta. */
  function target(e) {
    const a = smooth(10.2, 12.4, e), b = smooth(19.4, 20.75, e), c = smooth(21.4, 22.8, e), d = smooth(23.2, 25, e);
    return [0, 1, 2].map((i) => sunPos[i] * a * (1 - b) + gc[i] * b * (1 - c) + lgc[i] * c * (1 - d));
  }

  return {
    scene,
    marks: { sun: null, mw: null, m31: null },
    update({ outE: e, d, t }, res) {
      const u = { t, res };
      const view = 10 ** e;
      const T = target(e);
      bg.material.uniforms.uE.value = e;
      bg.material.uniforms.uNeb.value = 0.3 + 0.35 * win(e, 8, 14, 20, 23);
      setAll(stars, u, smooth(5, 6.5, e) * (1 - 0.75 * smooth(22, 24, e)));
      setAll(dust, u, win(e, 7.2, 9, 24.2, 25.4) * (e > 13.3 && e < 21 ? 1.25 : 0.7));
      dust.userData.setE(e);
      setAll(suns, u, win(e, 13.6, 15.2, 18.8, 19.8) * 1.2);
      suns.userData.setE(e);

      /* mặt đất */
      const up = smooth(0.35, 3.1, d);
      pivot.rotation.set(lerp(0.06, Math.PI / 2, up), 0.0, 0);
      const gA = 1 - smooth(5.15, 5.75, e);
      pivot.visible = gA > 0.003;
      if (pivot.visible) {
        man.position.set(0, 0, 0);
        const k = 1 / view;
        [man, trees, trunks, shade].forEach((o) => o.scale.setScalar(k));
        ground.position.y = -0.85 * k;
        groundMat.uniforms.uView.value = view;
        groundMat.uniforms.uE.value = e;
        groundMat.uniforms.uFog.value = 1 - smooth(0.2, 0.9, up);
        setAll(ground, u, gA);
        setAll(sky, u, 1 - smooth(0.55, 0.95, up));
        setAll(man, u, 1 - smooth(1.6, 2.4, e));
        setAll(trees, u, 1 - smooth(2.7, 3.4, e));
        setAll(trunks, u, 1 - smooth(1.8, 2.4, e));
        setAll(shade, u, 1 - smooth(2.6, 3.2, e));
      }
      /* ba lớp mây ở độ cao khác nhau, camera xuyên qua lần lượt */
      [[cloudA, 3.55, 5.5], [cloudB, 4.35, 9], [cloudC, 5.05, 13]].forEach(([c, at, s], i) => {
        const z = CAM_MINUS(e, at);
        setAll(c, u, win(e, at - 0.12, at + 0.32, at + 0.75, at + 1.35) * [0.75, 0.95, 0.85][i]);
        c.scale.setScalar(4.5 * z);
        c.material.uniforms.uScale.value = s;
      });

      /* Trái Đất */
      const eS = S.earth / view;
      const eF = floorSize(eS, 0.02 * (1 - 0.45 * smooth(10, 12.5, e)));
      earthGrp.visible = e > 5.05 && e < 14.6;
      if (earthGrp.visible) {
        const c = smooth(6.2, 7.3, e); // tiêu điểm trượt từ mặt đất về tâm
        earthGrp.scale.setScalar(eF);
        earthGrp.position.set(-T[0] / view, -T[1] / view, (-T[2]) / view - 0.5 * eS * (1 - c));
        spinTo(LON + 7 * smooth(6.6, 8.5, e), LAT + 1);
        const m = earth.material.uniforms;
        m.uE.value = e; m.uTime.value = t; m.uFlat.value = 1 - smooth(5.9, 6.7, e);
        const a = smooth(5.06, 5.12, e) * (1 - smooth(13.9, 14.5, e));
        m.uAlpha.value = a;
        atmo.material.uniforms.uAlpha.value = a * smooth(6, 6.8, e) * (1 - smooth(9.5, 10.5, e));
      }
      moonOrbit.position.copy(earthGrp.position); moonOrbit.scale.setScalar(MOON_D / view);
      setAll(moonOrbit, u, win(e, 7.5, 8.2, 9.8, 10.4));
      moon.position.copy(earthGrp.position).addScaledVector(moonDir, MOON_D / view);
      moon.scale.setScalar(floorSize((MOON.realRadiusKm * 2000) / view, 0.028 * (1 - smooth(9.4, 10.2, e)) + 1e-9));
      setAll(moon, u, win(e, 7.5, 8, 9.7, 10.2));
      setAll(earthGlow, u, win(e, 7.9, 9.4, 13.8, 14.5) * 0.9);
      earthGlow.position.copy(earthGrp.position);
      earthGlow.material.uniforms.uSize.value = 0.085;

      /* Hệ Mặt Trời */
      const sp = sunPos.map((x, i) => (x - T[i]) / view);
      orbits.position.set(...sp);
      orbits.scale.setScalar(NEP / view);
      setAll(orbits, u, win(e, 9.3, 10.6, 14.6, 15.4));
      const sunS = floorSize(1.392e9 / view, 0.075 * (1 - 0.8 * smooth(13.4, 15.2, e)));
      sunBall.position.set(...sp); sunGlow.position.set(...sp);
      sunBall.scale.setScalar(sunS);
      setAll(sunBall, u, win(e, 9.5, 10.3, 14.6, 15.4));
      setAll(sunGlow, u, win(e, 9.5, 11, 19.6, 20.4));
      sunGlow.material.uniforms.uSize.value = lerp(0.3, 0.12, smooth(11.8, 14.5, e));
      const pf = 1 - 0.5 * smooth(13.1, 14.2, e);
      planets.forEach((g, i) => {
        if (i === 2) { g.visible = false; return; }
        g.position.set(...ppos[i].toArray().map((x, k) => x / view + sp[k]));
        const far = sunR[i] / view;
        g.scale.setScalar(pr[i] * 2 * pf * clamp(0.35 + far * 3.4, 0.3, 1));
        setAll(g, u, win(e, 10.2, 11, 13.9, 14.6));
      });

      /* Ngân Hà */
      const gp = gc.map((x, i) => (x - T[i]) / view);
      const mS = floorSize(S["milky-way"] / view, 0.19 * (1 - smooth(23.2, 24.2, e)) + 1e-9);
      mw.position.set(...gp); mw.scale.setScalar(mS);
      setAll(mw, u, win(e, 17.6, 19.6, 23.5, 24.3));
      mw.userData.disk.uniforms.uAlpha.value *= lerp(0.35, 1.1, smooth(19, 20.6, e)) * (1 + 0.5 * smooth(21.8, 22.6, e));
      mw.userData.disk.uniforms.uLod.value = 1 - smooth(19.6, 20.5, e);
      mw.userData.pts.material.uniforms.uGain.value = lerp(1.6, 0.8, smooth(19.5, 20.6, e)) * lerp(1, 0.42, smooth(21.4, 22.4, e));
      setAll(nearDust, u, win(e, 16.4, 18, 19.9, 20.7) * 1.3);
      nearDust.userData.setE(e);
      const inG = [0, 1, 2].map((i) => gp[i] + ([sunInGal.x, sunInGal.y, sunInGal.z][i] / S["milky-way"]) * mS);
      here.position.set(...inG);
      setAll(here, u, win(e, 19.7, 20.3, 21.4, 21.9));
      here.material.uniforms.uSize.value = 0.055 * (1 + 0.12 * Math.sin(t * 5));

      /* Nhóm Địa phương */
      const ap = m31pos.map((x, i) => (x - T[i]) / view);
      m31.position.set(...ap); m31.scale.setScalar(floorSize(1.45e21 / view, 0.24 * (1 - smooth(23.2, 24.2, e)) + 1e-9));
      const bp = m33pos.map((x, i) => (x - T[i]) / view);
      m33.position.set(...bp); m33.scale.setScalar(floorSize(5.6e20 / view, 0.09 * (1 - smooth(23.2, 24.2, e)) + 1e-9));
      [m31, m33].forEach((g) => {
        setAll(g, u, win(e, 21.3, 21.9, 23.5, 24.3));
        g.userData.disk.uniforms.uAlpha.value *= 1.5;
        g.userData.pts.material.uniforms.uGain.value = 0.34;
      });
      place(dwarfs, S["galaxy-group"], view, [0, 0, 0], T);
      setAll(dwarfs, u, win(e, 21.4, 22.3, 23.6, 24.4));

      /* mạng vũ trụ */
      webs.forEach(({ o, m }, i) => {
        place(o, m, view, [0, 0, 0], T);
        const L = Math.log10(m);
        setAll(o, u, win(e, L - (i ? 1.3 : 1.5), L - (i ? 0.5 : 0.7), L + 0.0, L + 0.55));
        o.material.uniforms.uGain.value = 1.25;
      });
      place(uniGrp, S.universe, view, [0, 0, 0], T);
      uniGrp.rotation.y = t * 0.035;
      uni.material.uniforms.uGain.value = lerp(2.4, 1, smooth(26, 26.75, e)); // lúc còn ở trong quả cầu hạt thưa, cho to hơn
      setAll(uniGrp, u, smooth(24.7, 25.5, e));

      const v = (p) => new THREE.Vector3(...p);
      this.marks = {
        sun: { p: v(inG), a: win(e, 20.05, 20.35, 21.05, 21.4) },
        mw: { p: v(gp), a: win(e, 22.15, 22.45, 23.15, 23.5) },
        m31: { p: v(ap), a: win(e, 22.15, 22.45, 23.15, 23.5) },
      };
      void E;
    },
  };
}

/** Khoảng cách tương đối tới lớp mây ở "độ cao" log `at`: lớp thu nhỏ khi ta lên cao. */
function CAM_MINUS(e, at) {
  return clamp(10 ** ((at + 0.55 - e) * 0.55), 0.35, 3);
}
