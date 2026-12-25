/** Vật liệu và hình khối dùng chung. */
import * as THREE from "three";

export const col = (h) => new THREE.Color(h);

/** Vật liệu chiếu sáng đơn giản: khuếch tán mềm + bóng + viền sáng. Chạy cả với instancing. */
export function matte({ color = "#fff", rim = "#7DEBFA", rimPow = 2.6, rimAmt = 0.6, alpha = 1, body = 1, spec = 0.5, emit = 0, glass = false, side = THREE.FrontSide, stripes = 0 } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: glass, depthWrite: !glass, side,
    blending: glass ? THREE.CustomBlending : THREE.NoBlending,
    blendSrc: THREE.OneFactor, blendDst: glass ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uC: { value: col(color) }, uRim: { value: col(rim) }, uP: { value: new THREE.Vector4(rimPow, rimAmt, alpha, body) }, uQ: { value: new THREE.Vector4(spec, emit, stripes, 0) }, uFade: { value: 1 } },
    vertexShader: `out vec3 vN,vV; out vec3 vC; out vec3 vL; 
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.);
      #ifdef USE_INSTANCING
        p=instanceMatrix*p; mat3 m=mat3(instanceMatrix); n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC=instanceColor;
      #endif
      vL=position; vec4 v=modelViewMatrix*p; vV=-v.xyz; vN=normalize(normalMatrix*n); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `precision highp float; in vec3 vN,vV,vC,vL; out vec4 o; uniform vec3 uC,uRim; uniform vec4 uP,uQ; uniform float uFade;
      void main(){ vec3 n=normalize(vN), v=normalize(vV); if(!gl_FrontFacing) n=-n; vec3 L=normalize(vec3(-.55,.75,.7)); float nl=max(dot(n,L)*.75+.25,0.); 
      float f=pow(1.-max(dot(n,v),0.),uP.x); vec3 c=uC*vC; if(uQ.z>0.) c*=.65+.35*smoothstep(-.2,.2,sin(vL.x*uQ.z));
      vec3 lit=c*(nl*nl*1.45+.12)*uP.w+c*uQ.y; vec3 h=normalize(L+v); lit+=vec3(1.)*pow(max(dot(n,h),0.),60.)*uQ.x; lit+=uRim*f*uP.y; 
      float near=smoothstep(.10,.55,length(vV)); float a=mix(uP.z,min(1.,uP.z+.55),f)*uFade*near;
      ${glass ? "o=vec4(lit*a,a*mix(.75,1.,uP.z*uP.z));" : "float k=smoothstep(.15,.95,length(vV))*uFade; if(k<.999&&k<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard; o=vec4(lit,1.);"} }`,
  });
}

/** Đám hạt: kích thước theo điểm ảnh thiết kế (1080), cộng sáng. */
export function points({ pos, color, size, scaleWithView = 0, soft = 1 }) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(color), 3));
  g.setAttribute("psize", new THREE.BufferAttribute(new Float32Array(size), 1));
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uPx: { value: 1 }, uA: { value: 1 }, uK: { value: scaleWithView }, uMax: { value: 60 }, uInner: { value: 0 }, uD: { value: 2.2 } },
    vertexShader: `in vec3 color; in float psize; out vec3 vC; uniform float uPx,uA,uK,uMax,uInner,uD; 
      void main(){ vec4 v=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*v; float z=-v.z; float k=uD/max(z,.05); float sz=psize*mix(1.,k,.6);
      if(uK>0.) sz*=1.+uK*length(modelMatrix[0].xyz); sz=min(sz,uMax); float r=length(v.xy); float a=uA*smoothstep(.12,.7,z); a*=mix(1.,smoothstep(uInner*.08,uInner,length((modelViewMatrix*vec4(position,0.)).xyz)),step(1e-6,uInner));
      float pz=sz*uPx; if(pz<1.6){ a*=pz*pz/2.56; pz=1.6; } gl_PointSize=pz; vC=color*a; if(a<=.002) gl_Position=vec4(9.); }`,
    fragmentShader: `precision highp float; in vec3 vC; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=${soft ? "exp(-r*r*4.5)-.011" : "smoothstep(1.,.6,r)"}; if(a<=0.) discard; o=vec4(vC*a,0.); }`,
  });
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

/** Vầng sáng: tấm vuông luôn quay về máy quay. */
export function glow(color = "#fff", core = 0) {
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uC: { value: col(color) }, uA: { value: 1 }, uCore: { value: core } },
    vertexShader: `out vec2 vU; void main(){ vU=position.xy*2.; vec4 c=modelViewMatrix*vec4(0,0,0,1.); float s=length(modelMatrix[0].xyz); c.xy+=position.xy*s; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `precision highp float; in vec2 vU; out vec4 o; uniform vec3 uC; uniform float uA,uCore; void main(){ float r=length(vU); float e=max(1.-r,0.); float a=.018/(r*r+.018)*e*e; float c=uCore>0.?1.-smoothstep(uCore*.72,uCore,r):0.; o=vec4((uC*a*1.4+mix(uC,vec3(1.),.65)*c*2.2)*uA,0.); }`,
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  q.frustumCulled = false;
  return q;
}

export function instanced(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const o = new THREE.Object3D();
  list.forEach((it, i) => {
    o.position.set(...it.p);
    if (it.q) o.quaternion.copy(it.q); else o.quaternion.identity();
    if (Array.isArray(it.s)) o.scale.set(...it.s); else o.scale.setScalar(it.s);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    if (it.c) m.setColorAt(i, it.c);
  });
  m.frustumCulled = false;
  return m;
}
