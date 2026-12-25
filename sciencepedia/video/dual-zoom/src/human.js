/** Người: lưới MakeHuman (CC0) do tools/build_human.py dựng sẵn, đơn vị mét, chiếu cùng máy quay với mặt đất. */
import * as THREE from "three";

const D = 2.2, SUN = new THREE.Vector3(-0.62, -0.42, 0.66).normalize(); // khớp WORLD_FRAG
let scene;

export async function loadHuman() {
  const [meta, bin] = await Promise.all([fetch("assets/human/human.json").then((r) => r.json()), fetch("assets/human/human.bin").then((r) => r.arrayBuffer())]);
  const img = async (f, srgb = true) => {
    const t = new THREE.Texture(await createImageBitmap(await (await fetch(`assets/human/${f}`)).blob(), { imageOrientation: "flipY", premultiplyAlpha: "none" }));
    t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
  };
  const [skin, suit, suitN, suitAO, shoes, hair, brow, lash, eye] = await Promise.all([img("skin.jpg"), img("suit.jpg"), img("suit_n.jpg", false), img("suit_ao.jpg", false), img("shoes.jpg"), img("hair.png"), img("brow.png"), img("lash.png"), img("eye.png")]);
  const geo = (k) => {
    const p = meta.parts[k], g = new THREE.BufferGeometry(); let o = p.offset;
    for (const [name, n] of [["position", 3], ["normal", 3], ["uv", 2], ["hc", p.extra]]) if (n) { g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(bin, o, p.verts * n), n)); o += p.verts * n * 4; }
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, p.index, p.tris * 3), 1)); return g;
  };
  const std = (o) => new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 0.8, ...o });
  const mSkin = std({ map: skin, color: "#fff0d6", roughness: 0.52, specularIntensity: 0.55 });
  // Da: đỏ ấm ở vùng chuyển sáng–tối, chỉ tay và vân tay trên lòng bàn tay (toạ độ hc: x út→trỏ, y cổ tay→khớp ngón)
  mSkin.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 hc; varying vec3 vHc; varying vec3 vWn; varying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvHc=hc; vWn=normal; vWp=position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vHc; varying vec3 vWn; varying vec3 vWp;
      float hh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
      float hn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y); }
      float ln(vec2 p,vec2 a,vec2 b,vec2 c,float w){ float d=1e3; vec2 q=a; for(int i=1;i<=10;i++){ float t=float(i)/10.; vec2 r=mix(mix(a,b,t),mix(b,c,t),t); vec2 e=r-q; float h=clamp(dot(p-q,e)/dot(e,e),0.,1.); float ww=w*(.45+.55*sin(3.14*(t-.05+.1*h))); d=min(d,length(p-q-e*h)/ww); q=r; } return exp(-d*d); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
      float scalp=smoothstep(.15,.75,-vHc.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.022,.015,.012),scalp);
      { float palm=smoothstep(.75,.95,vHc.z)*smoothstep(-.15,-.6,vWn.y); if(palm>0.){ vec2 p=vHc.xy; p+=(vec2(hn(p*9.),hn(p*9.+7.))-.5)*.035; float l=0.;
          l=max(l,ln(p,vec2(-.42,.70),vec2(.02,.62),vec2(.20,.98),.012)); l=max(l,ln(p,vec2(.40,.70),vec2(.0,.68),vec2(-.40,.40),.012)); l=max(l,ln(p,vec2(.40,.68),vec2(-.02,.55),vec2(.06,.10),.014));
          l=max(l,.5*ln(p,vec2(-.02,.12),vec2(-.04,.4),vec2(.02,.72),.008)); l=max(l,.7*ln(p,vec2(-.22,.02),vec2(.0,.06),vec2(.22,.02),.012));
          float bl=hn(p*6.)*.6+hn(p*17.)*.4; float rg=sin(length(p-vec2(-.1,.35))*420.+hn(p*30.)*4.); vec2 fw=fwidth(vHc.xy); float rk=1.-smoothstep(.003,.008,max(fw.x,fw.y));
          diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.90,.85)*(.90+.22*bl)*(1.+.05*rg*rk),palm); diffuseColor.rgb*=1.-palm*l*vec3(.34,.50,.55); } }`)
      .replace("#include <opaque_fragment>", `{ vec3 S=vec3(${SUN.x.toFixed(4)},${SUN.y.toFixed(4)},${SUN.z.toFixed(4)}); float w=dot(normalize(vWn),S); outgoingLight+=diffuseColor.rgb*vec3(.42,.11,.06)*(smoothstep(-.45,.2,w)-smoothstep(.0,.65,w))*.55; }
      #include <opaque_fragment>`);
  };
  const mSuit = std({ map: suit, normalMap: suitN, aoMap: suitAO, roughness: 0.92, specularIntensity: 0.25, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ffd9a0") }); mSuit.normalScale.set(1.1, 1.1);
  // sợi vải khi lại gần: áo dệt kim, quần chéo go
  mSuit.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
      { vec2 q=vMapUv*900.; float k=1.-smoothstep(.25,.7,max(fwidth(q.x),fwidth(q.y))); float w=vMapUv.y>.57?sin(q.x*6.28)*.6+sin(q.y*6.28+1.5*cos(q.x*6.28))*.6:sin((q.x+q.y)*6.28); diffuseColor.rgb*=1.+.09*k*w; }`); };
  const cut = (map, o = {}) => std({ map, side: THREE.DoubleSide, alphaTest: 0.32, alphaToCoverage: true, roughness: 0.55, specularIntensity: 0.6, ...o });
  scene = new THREE.Scene();
  const mats = { body: mSkin, suit: mSuit, shoes: std({ map: shoes, roughness: 0.45, side: THREE.DoubleSide }), hair: cut(hair, { color: "#d8c8c0", side: THREE.FrontSide, roughness: 0.42, specularIntensity: 0.9 }), brow: cut(brow, { color: "#1a100c", alphaTest: 0.12 }), lash: cut(lash, { color: "#120c0a", alphaTest: 0.25 }), eyes: std({ map: eye, roughness: 0.12, specularIntensity: 1, alphaTest: 0.1 }) };
  for (const [k, m] of Object.entries(mats)) { const o = new THREE.Mesh(geo(k), m); o.frustumCulled = false; o.castShadow = !["brow", "lash", "eyes"].includes(k); o.receiveShadow = true; scene.add(o); }
  const sun = new THREE.DirectionalLight("#ffd2a0", 5.2); sun.position.copy(SUN).multiplyScalar(4).add(new THREE.Vector3(0, 0, 0.9)); sun.target.position.set(0, 0, 0.9); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -1, right: 1, top: 1, bottom: -1, near: 1, far: 7 }); sun.shadow.camera.up.set(0, 0, 1); sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.002; sun.shadow.radius = 5; sun.shadow.intensity = 0.72;
  const hemi = new THREE.HemisphereLight("#8f8fd8", "#4a4a22", 2.1); hemi.position.set(0, 0, 1);
  const fill = new THREE.DirectionalLight("#b8a4ff", 0.9); fill.position.set(0.9, -1.2, 0.5); const rim = new THREE.DirectionalLight("#ff9a55", 2.6); rim.position.set(-0.7, 0.9, 0.35);
  scene.add(sun, sun.target, hemi, fill, rim); scene.updateMatrixWorld();
  return { palm: meta.palm };
}

/** Lớp người cho một nửa khung. view(s) → { pitch, target (mét), alpha }. */
export function humanLayer(_, view) {
  const camera = new THREE.PerspectiveCamera(), x = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), fw = new THREE.Vector3(), m = new THREE.Matrix4();
  return { scene, camera, update(s, F) {
    const v = view(s); if (v.alpha <= 0.002) return 0;
    const c = Math.cos(v.pitch), n = Math.sin(v.pitch); fw.set(0, c, -n); up.set(0, n, c);
    camera.position.copy(v.target).addScaledVector(fw, -D * F); camera.quaternion.setFromRotationMatrix(m.makeBasis(x, up, fw.clone().negate())); return v.alpha;
  } };
}
