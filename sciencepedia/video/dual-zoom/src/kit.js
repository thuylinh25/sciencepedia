/** Vật liệu và hình khối dùng chung. */
import * as THREE from "three";

export const col = (h) => new THREE.Color(h);

/** Vật liệu chiếu sáng đơn giản: khuếch tán mềm + bóng + viền sáng. Chạy cả với instancing. */
export function matte({ color = "#fff", rim = "#7DEBFA", rimPow = 2.6, rimAmt = 0.6, alpha = 1, body = 1, spec = 0.5, emit = 0, glass = false, side = THREE.FrontSide, stripes = 0, bump = 0, freq = 6, mottle = 0, beads = null, swirl = 0, gloss = 0.35 } = {}) {
  return new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    transparent: glass, depthWrite: !glass, side,
    blending: glass ? THREE.CustomBlending : THREE.NoBlending,
    blendSrc: THREE.OneFactor, blendDst: glass ? THREE.OneMinusSrcAlphaFactor : THREE.ZeroFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uC: { value: col(color) }, uRim: { value: col(rim) }, uP: { value: new THREE.Vector4(rimPow, rimAmt, alpha, body) }, uQ: { value: new THREE.Vector4(spec, emit, stripes, 0) }, uFade: { value: 1 }, uB: { value: new THREE.Vector4(bump, freq, mottle, swirl) }, uBead: { value: new THREE.Vector2(...(beads ?? [0, 0])) }, uGloss: { value: gloss }, uT: { value: 0 }, uAO: { value: new THREE.Vector4(0, 0, 0, 0) } },
    vertexShader: `out vec3 vN,vV; out vec3 vC; out vec3 vL; out vec2 vUv; out vec3 vI; 
      void main(){ vec4 p=vec4(position,1.); vec3 n=normal; vC=vec3(1.); vUv=uv; vI=vec3(0.);
      #ifdef USE_INSTANCING
        vI=instanceMatrix[3].xyz*7.3; p=instanceMatrix*p; mat3 m=mat3(instanceMatrix); n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
      #endif
      #ifdef USE_INSTANCING_COLOR
        vC=instanceColor;
      #endif
      vL=position; vec4 v=modelViewMatrix*p; vV=-v.xyz; vN=normalize(normalMatrix*n); gl_Position=projectionMatrix*v; }`,
    fragmentShader: `precision highp float; in vec3 vN,vV,vC,vL,vI; in vec2 vUv; out vec4 o; uniform vec3 uC,uRim; uniform vec4 uP,uQ,uB,uAO; uniform vec2 uBead; uniform float uFade,uGloss,uT; uniform mat4 modelViewMatrix;
      float h31(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
      float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float nz(vec3 p){ return vn(p)*.62+vn(p*2.3+5.)*.27+vn(p*5.1+9.)*.11; }
      // hạt xếp so le trên mặt ống (nucleosome cuộn trong sợi nhiễm sắc)
      float bead(vec2 p){ p.x+=.5*mod(floor(p.y),2.); vec2 f=fract(p)-.5; return sqrt(max(1.-3.4*dot(f,f),0.)); }
      void main(){ vec3 n=normalize(vN), v=normalize(vV); if(!gl_FrontFacing) n=-n; float cav=1., tone=0.; vec3 q=vL*uB.y+vI;
      if(uB.x>0.||uB.z>0.){ float n0=nz(q); tone=(n0-.5)*2.; if(uB.x>0.){ float e=.22; vec3 g=vec3(nz(q+vec3(e,0,0)),nz(q+vec3(0,e,0)),nz(q+vec3(0,0,e)))-n0; g=mat3(modelViewMatrix)*g/(e*length(modelViewMatrix[0].xyz)); g-=n*dot(g,n); n=normalize(n-uB.x*g); cav=mix(1.,smoothstep(.15,.6,n0),min(uB.x*1.4,.6)); } }
      if(uBead.x>0.){ vec2 bp=vUv*uBead, w=fwidth(bp); float k=1.-smoothstep(.22,.6,max(w.x,min(w.y,1.))); if(k>0.){ float h0=bead(bp); vec3 dx=dFdx(-vV),dy=dFdy(-vV); vec3 r1=cross(dy,n),r2=cross(n,dx); float det=dot(dx,r1); float amp=length(dx)/max(length(vec2(dFdx(bp.x),dFdx(bp.y))),1e-5)*.42;
        vec3 g=sign(det)*(clamp(dFdx(h0),-.5,.5)*r1+clamp(dFdy(h0),-.5,.5)*r2)*amp; n=normalize(mix(n,normalize(abs(det)*n-g),k*.8)); cav*=mix(1.,.38+.72*h0,k); } }
      vec3 L=normalize(vec3(-.55,.75,.7)); float nl=max(dot(n,L)*.75+.25,0.); 
      float f=pow(1.-max(dot(n,v),0.),uP.x); vec3 c=uC*vC; if(uQ.z>0.) c*=.65+.35*smoothstep(-.2,.2,sin(vL.x*uQ.z));
      c*=1.+tone*uB.z; c=mix(c,c*c*1.25,(1.-cav)*.6);
      if(uB.w>0.){ vec3 s=q*.8+vec3(0.,uT*.35,uT*.2); float a1=nz(s), a2=nz(s*1.7+a1*3.2); float fl=pow(max(1.-abs(a2-.5)*5.5,0.),2.); c*=.62+.75*a1; c+=uB.w*fl*(uRim*.55+c); } // dòng năng lượng cuộn trong hạt: minh hoạ
      float ao=cav; if(uAO.w>0.) ao*=mix(1.,smoothstep(-.75,.75,dot(n,normalize(-vV-uAO.xyz))),uAO.w);
      vec3 hemi=mix(vec3(.10,.09,.20),vec3(.20,.26,.34),n.y*.5+.5); vec3 lit=c*(nl*nl*1.38*mix(1.,ao,.55)+hemi*ao)*uP.w+c*uQ.y;
      lit+=c*c*vec3(1.1,.75,.6)*pow(max(dot(n,normalize(vec3(.8,-.35,.25))),0.),2.)*.35*ao*uP.w; // đèn phụ hắt từ dưới
      vec3 rf=reflect(-v,n); float box=smoothstep(.52,.60,rf.y)*smoothstep(.95,.86,rf.y)*smoothstep(.42,.30,abs(rf.x+.28)); lit+=vec3(.85,.94,1.)*box*uGloss*uQ.x*ao; // phản chiếu ô sáng mềm
      vec3 h=normalize(L+v); lit+=vec3(1.)*(pow(max(dot(n,h),0.),90.)*.8+pow(max(dot(n,h),0.),14.)*.10)*uQ.x*ao; lit+=uRim*f*uP.y*mix(1.,ao,.6); 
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
