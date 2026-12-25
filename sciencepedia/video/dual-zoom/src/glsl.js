export const NOISE = /* glsl */ `
uint hu(uint x){ x^=x>>16; x*=0x7feb352du; x^=x>>15; x*=0x846ca68bu; x^=x>>16; return x; }
float h2(vec2 p){ ivec2 i=ivec2(p); return float(hu(uint(i.x)*1597u ^ hu(uint(i.y)*3571u+77u)))/4294967295.; }
float h3(vec3 p){ ivec3 i=ivec3(p); return float(hu(uint(i.x)*1597u ^ hu(uint(i.y)*3571u+77u ^ hu(uint(i.z)*7919u+13u))))/4294967295.; }
float vn(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ vec3 i=floor(p), f=p-i; f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<5;i++){ s+=a*vn(p); p=m*p+3.7; a*=.5; } return s; }
float fbm3(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn3(p); p=p*2.03+1.7; a*=.5; } return s; }
`;

export const FULL_VERT = /* glsl */ `
out vec2 vPx; uniform vec2 uRes; uniform vec2 uPP; uniform float uS;
void main(){ // vPx: toạ độ theo đơn vị "bề ngang khung = 1", gốc ở điểm nhắm, trục y hướng lên
  vec2 px=(position.xy*.5+.5)*uRes; vPx=(px-uPP)/uRes.x; gl_Position=vec4(position.xy,0.,1.); }
`;

/** Mặt đất → Trái Đất, một shader từ 1 m tới 10¹⁰ m. Người là lưới riêng, ở human.js. */
export const WORLD_FRAG = /* glsl */ `
precision highp float; precision highp int;
in vec2 vPx; out vec4 o;
uniform float uF, uPitch, uD, uPixel, uHuman, uTime, uSkin; // F mét / bề ngang
uniform vec3 uT; // điểm nhắm (mét, hệ địa phương: x đông, y bắc, z lên)
uniform sampler2D uEarth, uLand, uExtra; // uExtra: r = đèn đêm, g = độ cao
const float R=6378137.; const float LAT=.2793, LON=1.878; // miền Trung Việt Nam
const vec3 SUN=normalize(vec3(-.62,-.42,.66));
${NOISE}
// Mặt đất: chọn bậc nhiễu theo cỡ điểm ảnh nên thu phóng bao nhiêu vẫn có chi tiết, không nhấp nháy
vec3 terrain(vec2 p,float fp,out vec3 g){
  float k0=log2(max(fp,1e-4)*1.7); float kb=floor(k0), fr=k0-kb; float s=0.; vec2 dv=vec2(0.); float w=0.;
  for(int i=1;i<=10;i++){ float k=kb+float(i); if(k>21.) break; float L=exp2(k); float a=(i==1)?1.-fr:1.; if(i==10) a*=fr;
    float an=k*2.399; vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*p/L+vec2(h2(vec2(k,3.)),h2(vec2(k,9.)))*91.; float e=.12; float n=vn(q), nx=vn(q+vec2(e,0)), ny=vn(q+vec2(0,e));
    s+=a*(n-.5); dv+=a*vec2(nx-n,ny-n)/e; w+=a; }
  g=vec3(-dv*.42,1.); return vec3(s/max(w,1.)*2.6,0.,0.);
}
vec3 sky(vec3 d,vec3 up){ float e=dot(d,up); vec3 c=mix(vec3(.62,.27,.17),vec3(.21,.11,.30),smoothstep(-.02,.17,e)); c=mix(c,vec3(.022,.034,.135),smoothstep(.08,.42,e));
  c+=vec3(.55,.27,.08)*.42*pow(max(1.-abs(e),0.),22.); return c; }
// mây hoàng hôn và dãy đồi có rừng ở chân trời, chỉ thấy khi còn đứng dưới đất
vec3 skyNear(vec3 d,float k){ vec3 c=sky(d,vec3(0,0,1)); float e=max(d.z,0.); vec2 q=d.xy/(e+.13); float n=fbm(q*vec2(.55,1.7)+3.); float cl=smoothstep(.47,.78,n)*smoothstep(.015,.10,e)*smoothstep(.75,.25,e); vec3 cc=mix(vec3(1.05,.50,.30),vec3(.50,.26,.42),smoothstep(.04,.34,e)); c=mix(c,cc*(.75+.7*smoothstep(.75,.5,n)),cl*.62*k);
  float az=d.x/max(d.y,.2); float h1=.030+.034*fbm(vec2(az*2.2,4.)), h2x=.010+.020*fbm(vec2(az*5.,9.))+.0040*vn(vec2(az*130.,2.))+.002*vn(vec2(az*330.,5.)); float w=.0012;
  c=mix(c,vec3(.255,.125,.190),k*(1.-smoothstep(h1-w,h1+w,d.z))); c=mix(c,vec3(.052,.056,.058),k*(1.-smoothstep(h2x-w,h2x+w,d.z))); return c; }
void main(){
  float cp=cos(uPitch), sp=sin(uPitch);
  vec3 fw=vec3(0,cp,-sp), up=vec3(0,sp,cp), rt=vec3(1,0,0);
  vec3 rd=normalize(rt*vPx.x+up*vPx.y+fw*uD);
  vec3 ro=uT/uF-fw*uD; float Ru=R/uF; float alt=ro.z*uF;
  float c=dot(ro,ro)+2.*Ru*ro.z; float b=dot(ro,rd)+Ru*rd.z; float disc=b*b-c;
  float atm=exp(-max(alt,0.)/1.6e4); vec3 col=vec3(0.); float A=0.;
  float t=1e9; bool hit=false;
  if(disc>0. && b<0.){ t=c/(-b+sqrt(disc)); hit=t>0.; }
  // viền khí quyển
  float tc=max(-b,0.); vec3 pc=ro+rd*tc; float hc=length(vec3(pc.xy,pc.z+Ru))-Ru; 
  vec3 nc=normalize(vec3(pc.xy,pc.z+Ru)); float day=smoothstep(-.35,.45,dot(nc,SUN));
  float space=1.-atm;
  if(!hit){ float halo=exp(-max(hc,0.)/(Ru*.020)); vec3 ac=vec3(.20,.50,1.)*halo*1.15*day; col=ac*space; A=0.; 
    col=mix(col,uF<60.?skyNear(rd,smoothstep(60.,12.,uF)):sky(rd,vec3(0,0,1)),atm); A=atm; }
  else {
    vec3 h=ro+rd*t; vec3 n=normalize(vec3(h.xy,h.z+Ru)); vec2 m=h.xy*uF; float mu=max(-dot(rd,n),.02); float fp=t*uF*uPixel/pow(mu,mix(.88,.6,smoothstep(20.,2e3,uF)));
    // hệ địa phương → kinh vĩ độ
    vec3 ez=vec3(cos(LAT)*cos(LON),cos(LAT)*sin(LON),sin(LAT)), ex=vec3(-sin(LON),cos(LON),0.), ey=cross(ez,ex);
    vec3 g=ex*n.x+ey*n.y+ez*n.z; vec2 uv=vec2(atan(g.y,g.x)/6.2831853+.5, asin(clamp(g.z,-1.,1.))/3.1415927+.5);
    float glob=smoothstep(3e5,4e6,uF);
    vec3 gr; float tn=terrain(m,fp,gr).x;
    float warp=(fbm(m/3.2e4+9.)-.5)*.0016*(1.-glob);
    float lod=glob>.0?max(0.,log2(fp/1.0e4)):0.;
    vec3 tex=pow(textureLod(uEarth,uv+warp,lod).rgb,vec3(2.2));
    float ld=textureLod(uLand,uv+warp,max(0.,log2(fp/4.9e3))).r; float landw=smoothstep(.44,.56,ld+(tn*.06)*(1.-glob)); if(uF<4e4) landw=1.;
    float lum=dot(tex,vec3(.3,.6,.1));
    vec3 land=tex*vec3(2.05,2.15,1.95)+vec3(.004,.010,.004); land=mix(land,vec3(dot(land,vec3(.35,.5,.15))),-.12); // Blue Marble chụp tối: nâng sáng, giữ sắc
    float e1=1.6/4096.; vec2 hg=vec2(textureLod(uExtra,uv+vec2(e1,0.),lod).g-textureLod(uExtra,uv-vec2(e1,0.),lod).g,textureLod(uExtra,uv+vec2(0.,2.*e1),lod).g-textureLod(uExtra,uv-vec2(0.,2.*e1),lod).g); float relief=clamp(1.+dot(hg,vec2(.62,.42))*5.5,.35,1.8); relief=mix(1.,relief,smoothstep(1.2e5,1.2e6,uF)); land*=relief;
    // vùng gần: rừng, ruộng, sông
    float near=1.-smoothstep(2.5e4,3.2e5,uF);
    if(near>0.){ float fo=smoothstep(.42,.62,fbm(m/9e3+4.)); vec3 loc=mix(vec3(.065,.125,.038),vec3(.022,.066,.030),fo);
      float fv=1.-smoothstep(14.,60.,fp); vec2 q=mat2(.92,.39,-.39,.92)*m+vec2(vn(m/220.),vn(m/220.+9.))*70.; vec2 cs=vec2(62.,38.); vec2 id=floor(q/cs); vec2 f=abs(fract(q/cs)-.5)*cs*2.;
      float edge=smoothstep(0.,max(fp*1.5,2.5),min(cs.x-f.x,cs.y-f.y)); float r=h2(id); vec3 pad=mix(vec3(.105,.175,.040),vec3(.045,.12,.035),r); pad=mix(pad,vec3(.24,.21,.07),step(.8,h2(id+31.)));
      pad=mix(vec3(.13,.12,.05),pad,mix(1.,edge,fv)); pad=mix(vec3(.070,.135,.040),pad,fv*.8+.2);
      float pf=(1.-fo)*smoothstep(26.,60.,length(m+vec2(0,-8))); loc=mix(loc,pad,pf);
      float rv=abs(fbm(m/2.1e4+2.3)-.47); float rw=1.-smoothstep(.008,.012+fp/4e5,rv); loc=mix(loc,vec3(.030,.10,.13),rw*.9*smoothstep(150.,600.,length(m)));
      // cỏ quanh người
      float gn=1.-smoothstep(20.,60.,length(m)); loc=mix(loc,mix(vec3(.055,.12,.028),vec3(.13,.17,.04),vn(m*3.)*.6+vn(m*.7)*.4),gn);
      land=mix(land,loc,near); }
    land*=1.+tn*mix(1.15,.45,glob); 
    vec3 nn=normalize(vec3(gr.xy*mix(.85,.10,glob),1.)); float rel=dot(nn,SUN)/SUN.z; 
    float ndl=dot(n,SUN); float lit=smoothstep(-.10,.35,ndl)*max(ndl,0.)*1.0+max(ndl,0.)*.35; lit=mix(ndl*1.35,lit*1.05,glob);
    vec3 sea=vec3(.002,.011,.036)+tex*vec3(.50,.82,.78);
    vec3 hv=normalize(SUN-rd); float sp2=pow(max(dot(n,hv),0.),70.)*.55;
    vec3 surf=mix(sea+vec3(1.,.8,.55)*sp2*max(ndl,0.)*glob, land*mix(1.,clamp(rel,.2,1.9),.85), landw);
    // cỏ thật quanh người: 14 lớp chồng, lá cao ~9 cm, tan dần khi lá nhỏ hơn điểm ảnh
    { float gp=t*uF*uPixel/uD; float gk=(1.-smoothstep(.0045,.016,gp))*step(uF,40.); if(gk>0.){ vec3 rm=ro*uF; float found=0., hh=0.; vec2 gq=m; 
        for(int i=0;i<14;i++){ float hgt=.092*(1.-float(i)/14.); vec2 g2=(rm+rd*((rm.z-hgt)/max(-rd.z,.004))).xy; float tuft=.45+.75*vn(g2*3.1+7.); float bl=vn((g2+vec2(.55,.2)*hgt*hgt*9.)*vec2(95.,60.))*tuft; if(bl*.135>hgt+.012){ found=1.; hh=hgt/.092; gq=g2; break; } }
        vec3 gc=mix(vec3(.022,.050,.012),vec3(.21,.255,.055),hh*hh*.75+hh*.25); gc*=.75+.5*vn(gq*1.7); gc=mix(gc,vec3(.30,.25,.09),.35*step(.80,vn(gq*41.+3.))*hh); if(found<.5) gc=vec3(.026,.042,.014);
        surf=mix(surf,gc*1.35,gk*.92); lit=mix(lit,SUN.z*1.1*(1.+.35*hh),gk*.8); } }
    // bóng người
    if(uHuman>0.&&uF<60.){ vec2 sd=-SUN.xy/length(SUN.xy); vec2 q=m; float al=clamp(dot(q,sd),0.,1.5); float w2=length(q-sd*al); surf*=1.-.62*(1.-smoothstep(.10,.34,w2))*smoothstep(1.62,1.1,al); surf*=1.-.5*exp(-dot(q,q)/.05); }
    col=surf*lit*mix(vec3(1.30,.98,.70)*.80,vec3(1.5,1.40,1.24)*.86,smoothstep(3e2,1e6,uF))+surf*vec3(.05,.08,.17)*(.25+.75*(1.-glob));
    // mây
    float ca=smoothstep(7e3,2.5e5,uF);
    if(ca>0.){ vec3 cp3=g*5.5; cp3+=1.1*vec3(fbm3(g*3.+uTime*.004),fbm3(g*3.+5.),fbm3(g*3.+11.)); float lat=g.z; float cv=fbm3(cp3*vec3(1.,1.,1.7));
      cv+=.07*cos(lat*9.)-.02; cv+=(fbm(m/5e4)-.5)*.30*(1.-glob); float cl=smoothstep(.50,.76,cv)*ca*mix(.8,.93,glob);
      cl*=1.-.55*exp(-dot(m,m)/2.5e12); 
      vec3 cc=vec3(1.05,1.03,1.)*(lit*1.15+.02); col=mix(col,cc,cl); }
    if(glob>.0){ float lt=textureLod(uExtra,uv,lod).r; col+=vec3(1.,.62,.26)*lt*1.5*smoothstep(.06,-.10,ndl)*glob; } // đèn thành phố phía đêm
    float fr=pow(1.-mu,3.2); col=mix(col,vec3(.16,.42,.95)*max(ndl+.18,0.)*1.1,fr*.85*space);
    col+=vec3(.05,.13,.32)*max(ndl,0.)*.32*glob;
    float hz=1.-exp(-t*uF/1.4e4); col=mix(col,sky(normalize(vec3(rd.xy,abs(rd.z)*.3)),vec3(0,0,1))*.9,hz*atm*(1.-sp*.92));
    A=1.; float m0=max(-dot(rd,n),0.); float edge=smoothstep(0.,2.6*uPixel/max(Ru,1e-6),m0*m0); A=mix(1.,edge,glob);
    col=col*A+vec3(.20,.50,1.)*1.15*day*(1.-A)*space;
  }
  o=vec4(max(col,0.),A);
}`;

/** Trái tim: SDF, đơn vị = chiều dài tim. */
export const HEART_FRAG = /* glsl */ `
precision highp float; precision highp int;
in vec2 vPx; out vec4 o; uniform float uSc, uD, uPixel, uTime, uBeat, uDeep; uniform vec2 uOff;
${NOISE}
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float ell(vec3 p, vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float cap(vec3 p, vec3 a, vec3 b, float r0,float r1){ vec3 q=p-a,e=b-a; float h=clamp(dot(q,e)/dot(e,e),0.,1.); return length(q-e*h)-mix(r0,r1,h); }
float ves; 
float map(vec3 p){ vec3 q=p; q/=1.+uBeat*.035; float c=cos(.42),s=sin(.42); vec3 r=vec3(c*q.x+s*q.y,-s*q.x+c*q.y,q.z);
  // trái tim nghiêng, mỏm tim về phía dưới bên phải người xem
  float v=ell(r-vec3(.03,-.10,.0),vec3(.235,.345,.215)); v=max(v,-100.); v=smin(v,ell(r-vec3(.045,-.30,.0),vec3(.115,.165,.115)),.12);
  v=smin(v,ell(r-vec3(-.11,.03,.05),vec3(.19,.235,.175)),.10);
  float at=ell(q-vec3(-.215,.175,.02),vec3(.125,.155,.13)); at=min(at,ell(q-vec3(.165,.215,-.03),vec3(.125,.09,.11)));
  float d=smin(v,at,.055);
  float ao=cap(q,vec3(-.03,.15,.0),vec3(-.055,.36,.0),.066,.062); vec3 a=q-vec3(.035,.365,-.03); float tr=length(vec2(length(a.xy)-.09,a.z+.25*a.x))-.058; tr=max(tr,-a.y-.0); ao=smin(ao,tr,.03); ao=smin(ao,cap(q,vec3(.125,.375,-.055),vec3(.13,.18,-.13),.056,.05),.035);
  ao=smin(ao,min(cap(q,vec3(.0,.44,-.03),vec3(-.02,.55,-.03),.021,.019),min(cap(q,vec3(.045,.455,-.035),vec3(.05,.56,-.04),.019,.017),cap(q,vec3(.09,.435,-.045),vec3(.12,.54,-.05),.019,.017))),.03);
  float pu=cap(q,vec3(.02,.10,.12),vec3(.085,.27,.07),.066,.056); pu=min(pu,cap(q,vec3(.085,.27,.07),vec3(.24,.32,-.02),.050,.040));
  float vc=cap(q,vec3(-.205,.20,.0),vec3(-.19,.52,-.03),.047,.045); vc=min(vc,cap(q,vec3(-.20,.10,-.02),vec3(-.215,-.12,-.06),.045,.045));
  ves=0.; float gv=min(ao,min(pu,vc)); if(gv<d) ves=(vc<min(ao,pu))?2.:(pu<ao)?2.:1.; 
  return smin(d,gv,.028); }
float cor(vec3 p){ // động mạch vành: đường gấp khúc mềm trên mặt trước
  vec2 q=p.xy; q.x+=.012*sin(q.y*22.); float d=1.;
  vec2 A[7]; A[0]=vec2(.06,.13);A[1]=vec2(.055,.0);A[2]=vec2(.085,-.13);A[3]=vec2(.15,-.29);A[4]=vec2(.17,-.38);A[5]=vec2(.0,0.);A[6]=vec2(0.);
  for(int i=0;i<4;i++){ vec2 a=A[i],b=A[i+1],e=b-a; float h=clamp(dot(q-a,e)/dot(e,e),0.,1.); d=min(d,length(q-a-e*h)-mix(.0105,.0065,(float(i)+h)/4.)); }
  vec2 B[8]; B[0]=vec2(.055,0.);B[1]=vec2(-.05,-.10);B[2]=vec2(.07,-.07);B[3]=vec2(.19,-.12);B[4]=vec2(.09,-.14);B[5]=vec2(.0,-.25);B[6]=vec2(.12,-.21);B[7]=vec2(.23,-.24);
  for(int i=0;i<4;i++){ vec2 a=B[2*i],b=B[2*i+1],e=b-a; float h=clamp(dot(q-a,e)/dot(e,e),0.,1.); d=min(d,length(q-a-e*h+vec2(0,.012*sin(h*6.)))-mix(.006,.0025,h)); }
  vec2 a=vec2(-.10,.11),b=vec2(-.27,-.07),e=b-a; float h=clamp(dot(q-a,e)/dot(e,e),0.,1.); d=min(d,length(q-a-e*h+vec2(.03,.02)*sin(h*3.14))-mix(.0095,.005,h));
  return d; }
void main(){ vec3 rd=normalize(vec3(vPx,-uD)); vec3 ro=vec3(uOff,0.)+vec3(0,0,uD/uSc+.18*uDeep); 
  float s=max(0.,ro.z-.40)/max(-rd.z,.1), d=1., cov=1e9; for(int i=0;i<90;i++){ d=map(ro+rd*s); float px=uPixel*s; cov=min(cov,d/px); if(d<px*.4||s>ro.z+1.) break; s+=d*.85; }
  float a=d<uPixel*s*.41?1.:clamp(1.-cov,0.,1.); vec3 col=vec3(0.);
  if(a>.01){ vec3 p=ro+rd*s; vec2 k=vec2(1,-1); float e=max(.0018,uPixel*s); vec3 n=normalize(k.xyy*map(p+k.xyy*e)+k.yyx*map(p+k.yyx*e)+k.yxy*map(p+k.yxy*e)+k.xxx*map(p+k.xxx*e)); map(p); float vs=ves;
    float fib=0.,am=.5; vec2 fq=mat2(.86,.5,-.5,.86)*p.xy; fq.x+=.03*vn(p.xy*9.); for(int i=0;i<7;i++){ float f=26.*exp2(float(i)*1.15); float aa=1.-smoothstep(.15,.5,uPixel*s*f); fib+=am*aa*(vn(fq*vec2(f,f*.13)+float(i)*7.)-.5); am*=.72; }
    vec3 al=mix(vec3(.52,.030,.030),vec3(.70,.075,.055),vn(p.xy*7.)); al*=1.+fib*1.5; 
    float fat=smoothstep(.52,.72,fbm(p.xy*9.+3.))*.16+.65*smoothstep(.045,.0,abs(p.y-.145-.25*p.x)-.012)*step(vs,.5); fat*=step(vs,.5); al=mix(al,vec3(.80,.52,.20),clamp(fat,0.,1.)*.62);
    if(vs>.5){ float rg=vn(vec2(p.y*70.+3.*vn(p.xy*14.),p.x*9.)); float vv=1.-smoothstep(.0,.030,abs(vn(p.xy*17.+p.z*8.)-.5)); // vòng cơ và mạch nuôi trên thành mạch
      al=vs<1.5?mix(vec3(.80,.24,.17),vec3(.62,.10,.075),rg):mix(vec3(.17,.24,.50),vec3(.085,.13,.36),rg); al=mix(al,vs<1.5?vec3(.50,.03,.035):vec3(.25,.12,.42),vv*.45); al*=1.+fib*.7; }
    if(vs<.5&&n.z>.0){ float cr=cor(p); float m=1.-smoothstep(-.001,.0015+uPixel*s,cr); vec3 vc=vec3(.95,.13,.08); al=mix(al,vc,m); n=normalize(n+vec3(0,0,.8)*m*(1.-smoothstep(-.008,0.,cr))); al*=1.-.4*(1.-smoothstep(0.,.010,cr))*(1.-m); }
    n=normalize(n+vec3(fib,fib*.4,0.)*.35);
    vec3 L=normalize(vec3(-.5,.75,.75)); float nl=max(dot(n,L),0.); vec3 h=normalize(L-rd); float ao=clamp(map(p+n*.06)/.06,.2,1.);
    col=al*(nl*1.25*vec3(1.,.93,.86)+ao*vec3(.22,.14,.24)); col+=vec3(1.,.85,.8)*pow(max(dot(n,h),0.),60.)*.55*ao+vec3(1.,.8,.75)*pow(max(dot(n,h),0.),12.)*.07*ao; col+=al*vec3(1.,.25,.2)*pow(max(dot(n,normalize(vec3(.7,-.5,.2))),0.),2.)*.5; float rim=pow(1.-max(-dot(n,rd),0.),3.); col+=vec3(.15,.75,1.)*rim*.6*ao; 
  }
  o=vec4(col*a,a); }`;

/** Sợi cơ → mô: dải hai chiều có chi tiết ở mọi bậc. */
export const FIBRE_FRAG = /* glsl */ `
precision highp float; precision highp int; in vec2 vPx; out vec4 o; uniform float uF, uPixel, uTime;
${NOISE}
void main(){ vec2 p=mat2(.86,.5,-.5,.86)*vPx*uF; float px=uPixel*uF; vec3 col=vec3(.40,.035,.040); float k0=log2(uF)-1.0; float bright=0.; float h=0.;
  // bó sợi tự đồng dạng: mỗi bậc nhỏ gấp 3,2 lần
  float lf=log(uF/1.7)/log(3.2); float base=floor(lf);
  for(int i=0;i<5;i++){ float k=base-float(i)+1.; float L=pow(3.2,k)*.55; if(L<1.1e-5||L>3e-2) continue; float vis=(1.-smoothstep(.35,1.6,L/uF))*smoothstep(3.,9.,L/px); if(vis<=0.) continue;
    float y=p.x/L+.35*vn(vec2(p.x/L*.4,p.y/L*.13)+k*5.)*2.; float id=floor(y), f=fract(y)-.5; float r=h2(vec2(id,k*31.)); float cyl=sqrt(max(1.-4.2*f*f,0.));
    col*=mix(1.,.34+1.02*cyl,vis*.85); col*=mix(vec3(1.),mix(vec3(.80,.72,1.12),vec3(1.28,1.05,.86),r),vis*.8); h+=vis*pow(cyl,6.)*.05*(.5+r);
    float cr=vn(vec2(y*.7+k,p.y/L*.35)); col*=1.+vis*(cr-.5)*.5; }
  // vân ngang của cơ
  float st=smoothstep(3.,8.,2.4e-5/px); if(st>0.){ float w=.5+.5*sin(p.y/2.4e-5*6.283+1.8*vn(p/9e-5)*3.); col*=1.-st*.34*w; col+=st*vec3(.10,.02,.05)*w; }
  col+=h*vec3(1.,.55,.5); float v=1.-1.1*dot(vPx,vPx); o=vec4(col*1.35*max(v,.15),1.); }`;

export const DISC_FRAG = /* glsl */ `
precision highp float; precision highp int; in vec2 vP; out vec4 o; uniform float uA, uPix, uNear; ${NOISE}
// Đĩa Ngân Hà: xoắn log có thanh, bụi tối, vùng sao trẻ. vP theo bán kính đĩa = 1
void main(){ float r=length(vP); if(r>1.25) discard; float th=atan(vP.y,vP.x); float lr=log(max(r,.02));
  vec2 w=vP*7.; float n1=fbm(w+3.), n2=fbm(w*2.7+n1*2.); float ph=th*1.-lr*3.55+(n1-.5)*1.5; 
  float arm=pow(.5+.5*cos(2.*ph),3.2); float arm2=pow(.5+.5*cos(2.*ph+2.3),5.)*.55*smoothstep(.25,.5,r); float A=max(arm,arm2);
  float disc=exp(-r*3.0)*smoothstep(1.15,.72,r); float a=vP.x*.80+vP.y*.60,b=-vP.x*.60+vP.y*.80; float bar=exp(-(a*a/.050+b*b/.0045)); float bul=exp(-r*r/.0085);
  vec3 col=vec3(.50,.52,.95)*disc*(.16+1.7*A*(.45+n2)); col+=vec3(.55,.70,1.35)*A*disc*smoothstep(.42,.75,n2)*2.0; 
  col+=vec3(1.3,.35,.62)*smoothstep(.62,.74,fbm(w*3.6+7.))*A*disc*2.4; col+=vec3(1.45,.95,.50)*(bar*.50+bul*1.5+.36*exp(-r*r/.045));
  float dl=pow(.5+.5*cos(2.*ph-.75),7.)*smoothstep(.07,.2,r)*smoothstep(1.,.5,r); float dust=clamp(dl*1.3*(.35+n2)+smoothstep(.52,.8,fbm(w*4.+n1*3.))*.55*smoothstep(1.,.3,r),0.,.92);
  col*=1.-dust*vec3(.72,.82,.90); float al=clamp(dust*.55*smoothstep(1.,.6,r),0.,1.);
  float near=uNear; if(near>0.){ float n3=fbm(vP*160.),n4=fbm(vP*700.+n3*2.); col*=mix(1.,.35+1.4*n3*n4*2.,near); }
  col/=1.+.34*dot(col,vec3(.3,.5,.2)); // giữ chi tiết ở lõi, không cháy trắng
  o=vec4(col*uA*1.35,al*uA); }`;
