/** Mặt Trời và tám hành tinh: hình cầu tô bằng nhiễu, màu gần với màu thật. Cỡ phóng to để nhìn thấy (trên hình có nhãn). */
import * as THREE from "three";

const N = `float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec3(17.1,3.7,9.2);a*=.5;}return s;}`;

/** Đĩa Mặt Trời có hạt sáng, tối dần ở rìa, và vành nhật hoa. Cùng cách đặt cỡ với glow(). */
export function sunDisc() {
  const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    uniforms: { uA: { value: 1 }, uCore: { value: 0.17 }, uT: { value: 0 } },
    vertexShader: `out vec2 vU; void main(){ vU=position.xy*3.2; vec4 c=modelViewMatrix*vec4(0,0,0,1.); float s=length(modelMatrix[0].xyz); c.xy+=position.xy*s*1.6; gl_Position=projectionMatrix*c; }`,
    fragmentShader: `precision highp float; in vec2 vU; out vec4 o; uniform float uA,uCore,uT; ${N}
      void main(){ float r=length(vU), q=r/uCore; vec2 d=vU/max(r,1e-4); vec3 c=vec3(0.); float w=fwidth(q);
        if(q<1.+w){ float mu=sqrt(max(1.-q*q,0.)); vec3 p=vec3(vU/uCore,mu); float g=fbm(p*9.+vec3(0.,uT*.12,uT*.2)), g2=fbm(p*3.2+g+uT*.05); vec3 s=mix(vec3(1.5,.42,.05),vec3(2.1,1.45,.62),smoothstep(.25,.62,g*.55+g2*.45)); s*=(.30+.42*mu); s*=1.-.45*smoothstep(.66,.74,g2); c=s*smoothstep(1.+w,1.-w,q); }
        float e=max(1.-r/1.6,0.); float ray=.55+.75*fbm(vec3(d*2.6,uT*.10+r*.6)); float cor=exp(-(max(q-1.,0.))*1.15)*ray*smoothstep(1.-w,1.+w,q);
        c+=vec3(1.4,.62,.16)*cor*.62+vec3(1.,.55,.22)*(.007/(r*r+.03))*e*e*(.7+.5*ray); o=vec4(c*uA,0.); }` });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); q.frustumCulled = false; return q;
}

// kiểu 0: đá · 1: khí có dải · 2: Trái Đất · 3: băng khổng lồ, gần như trơn
const P = [
  [0, "#8f867c", "#5c554e", 0.016], [3, "#ecd9ac", "#c9a869", 0.021], [2, "#2a66c8", "#3f8a4a", 0.023], [0, "#cf6a3c", "#7e3a22", 0.019],
  [1, "#e6cfae", "#a9693f", 0.062], [1, "#ead9a8", "#c3a066", 0.050], [3, "#a9e4e8", "#86c9d4", 0.040], [3, "#4d78f0", "#2c4fc4", 0.040],
];
export function planets() {
  const geo = new THREE.SphereGeometry(0.5, 64, 44);
  return P.map(([kind, a, b, size], i) => {
    const u = { uK: { value: kind }, uC1: { value: new THREE.Color(a) }, uC2: { value: new THREE.Color(b) }, uL: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 1 }, uSeed: { value: i * 7.3 }, uRing: { value: i === 5 ? 1 : 0 } };
    const blend = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const ball = new THREE.Mesh(geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...blend, uniforms: u,
      vertexShader: `out vec3 vN,vP,vV; void main(){ vP=position*2.; vN=normalize(mat3(modelMatrix)*normal); vec4 v=modelViewMatrix*vec4(position,1.); vV=normalize(-v.xyz); gl_Position=projectionMatrix*v; }`,
      fragmentShader: `precision highp float; in vec3 vN,vP,vV; out vec4 o; uniform int uK; uniform vec3 uC1,uC2,uL; uniform float uT,uA,uSeed; ${N}
        void main(){ vec3 n=normalize(vN), p=normalize(vP); float sp=uT*.25; p.xz=mat2(cos(sp),sin(sp),-sin(sp),cos(sp))*p.xz; vec3 c;
          if(uK==1){ float w=fbm(vec3(p.x*2.5,p.y*7.,p.z*2.5)+uSeed); float y=p.y*9.+w*1.1; float s=.5+.5*sin(y*1.9); s=mix(s,fbm(vec3(y*1.5,uSeed,w*2.)),.45); c=mix(uC2,uC1,smoothstep(.2,.8,s)); vec2 g=vec2(atan(p.z,p.x)-1.9,p.y+.36); if(uSeed<32.) c=mix(c,vec3(.62,.16,.07),smoothstep(1.,.6,length(g/vec2(.30,.13)))); }
          else if(uK==2){ float l=fbm(p*2.1+3.1); c=mix(uC1*.75,mix(uC2,vec3(.50,.42,.22),smoothstep(.55,.7,fbm(p*5.))),smoothstep(.49,.53,l)); c=mix(c,vec3(.9),smoothstep(.80,.88,abs(p.y))); c=mix(c,vec3(1.),smoothstep(.52,.72,fbm(p*vec3(3.,5.,3.)+9.))*.85); }
          else if(uK==3){ c=mix(uC1,uC2,smoothstep(.3,.7,fbm(vec3(p.x*1.5,p.y*4.,p.z*1.5)+uSeed))); }
          else { float f=fbm(p*3.+uSeed), k=fbm(p*9.+uSeed); c=mix(uC1,uC2,smoothstep(.38,.62,f)); c*=.7+.6*k; if(uC1.r>uC1.b*2.5) c=mix(c,vec3(.9),smoothstep(.90,.95,abs(p.y))); }
          float nl=dot(n,uL); float d=smoothstep(-.12,.95,nl)*1.55+.10; float f=pow(1.-max(dot(n,normalize(vV)),0.),3.); c=c*d+mix(uC1,vec3(.6,.8,1.),.5)*f*(.15+.8*smoothstep(-.2,.6,nl)); o=vec4(c*uA,uA); }` }));
    ball.rotation.set(0.35, 0, [0, 0, 0.41, 0.44, 0.05, 0.47, 1.45, 0.49][i]); ball.renderOrder = 2;
    const g = new THREE.Group(); g.add(ball);
    if (i === 5) { // vành Thổ Tinh
      const r = new THREE.Mesh(new THREE.RingGeometry(0.62, 1.15, 96, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, ...blend, side: THREE.DoubleSide, depthWrite: false, uniforms: u, vertexShader: `out vec2 vR; void main(){ vR=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `precision highp float; in vec2 vR; out vec4 o; uniform float uA; ${N} void main(){ float r=length(vR); float a=smoothstep(.62,.68,r)*smoothstep(1.15,1.12,r)*(.55+.55*vn(vec3(r*46.,1.,2.))); a*=1.-.9*smoothstep(.018,.008,abs(r-.985)); a*=mix(.45,1.,smoothstep(.70,.78,r)); vec3 c=mix(vec3(.72,.60,.42),vec3(1.05,.95,.75),vn(vec3(r*30.,4.,1.))); o=vec4(c*a*uA,a*uA); }` }));
      r.rotation.set(-1.15, 0.38, 0); r.renderOrder = 3; g.add(r);
    }
    g.traverse((o) => { o.frustumCulled = false; }); g.userData = { size, u }; return g;
  });
}
