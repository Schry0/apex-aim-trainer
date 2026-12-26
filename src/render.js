// ───────────────────────── 渲染层（WebGL2，无外部库） ─────────────────────────
// 场景长什么样在 scenes.js。画质 Q：0 流畅，1 均衡，2 高清（真的影子、凹凸、反光），3 极致（再加泛光）。着色器按场景和画质各编译一份，编过的留着。
// 光照按线性的亮度算，最后一步才压到屏幕能显示的范围（tone），所以颜色进来先过一遍 lin
const mul4 = (o, a, b) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp4 = (o, fy, asp, n, f, sx = 0, sy = 0) => { const t = 1 / Math.tan(fy * DEG / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[8] = -sx; o[9] = -sy; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; };
const GLSL = {
  lin: `vec3 lin(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}`,
  common: `precision highp float;precision highp int;
uniform vec3 uEye,uL,uSun,uSky,uGnd;uniform vec4 uFog;
#if Q>1
precision highp sampler2DShadow;uniform sampler2DShadow uSh;uniform mat4 uLM;
#endif
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float PX=0.;float nl(vec2 p,vec2 f){return mix(.5,ns(p*f),(1.-smoothstep(.16,.62,PX*max(f.x,f.y))));}float nl(vec2 p,float f){return nl(p,vec2(f));}
vec3 lin(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}
vec3 nrm(vec3 v){float q=dot(v,v);return q>1e-24?v*inversesqrt(q):vec3(0.,1.,0.);}
float rim(float x,float k){return pow(clamp(1.-x,0.,1.),k);}
vec3 tone(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.72)return c;float n=1.-.0784/(p-.44);c*=n/p;return mix(vec3(n),c,1./(.15*(p-n)+1.));}
vec4 fin(vec3 c){if(!(c.r+c.g+c.b<1e9))c=uSky*.3;c=max(c,0.);
#ifdef HDR
return vec4(min(c,vec3(14.)),1.);
#else
return vec4(pow(tone(c),vec3(.45454))+(h2(gl_FragCoord.xy*.37)-.5)/255.,1.);
#endif
}
@sky
vec3 fogc(vec3 c,vec3 p){vec3 v=p-uEye;float d=length(v),f=(1.-exp(-pow(d/uFog.x,uFog.y)))*uFog.w;vec3 e=v/d;e.y=max(e.y,0.)*.4;return mix(c,skyb(nrm(e))*uFog.z,f);}
float shade(vec3 p,vec3 n){
#if Q>1
vec4 q=uLM*vec4(p+n*1.8,1.);vec3 s=q.xyz*.5+.5;float e=max(abs(s.x-.5),abs(s.y-.5));if(e>.495||s.z>1.)return 1.;const float t=1./TEX;float r=0.;
#if Q>2
for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)r+=texture(uSh,vec3(s.xy+vec2(i,j)*t*1.3,s.z));r/=9.;
#else
r=(texture(uSh,vec3(s.xy+vec2(-.7,-.3)*t,s.z))+texture(uSh,vec3(s.xy+vec2(.3,-.7)*t,s.z))+texture(uSh,vec3(s.xy+vec2(.7,.3)*t,s.z))+texture(uSh,vec3(s.xy+vec2(-.3,.7)*t,s.z)))*.25;
#endif
return mix(r,1.,smoothstep(.40,.49,e));
#else
return 1.;
#endif
}
vec3 bump(vec3 p,vec3 n,float h){vec3 a=dFdx(p),b=dFdy(p),r=cross(b,n),s=cross(n,a);float e=dot(a,r);vec3 q=abs(e)*n-sign(e)*(dFdx(h)*r+dFdy(h)*s);return dot(q,q)>1e-24?normalize(q):n;}
float glint(vec3 n,vec3 l,vec3 v,float g){float p=exp2(1.+g*9.);return pow(max(dot(n,nrm(l+v)),0.),p)*(p+8.)*.04;}`,
  // 地形、箱子和场地边上的东西。uMode 是 2 时画贴在地上的影子
  worldV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;
uniform mat4 uVP;uniform vec3 uL;uniform float uMode;out vec3 vP,vN;out vec4 vC,vE;
@lin
void main(){vec3 p=aP;if(uMode>1.5){p-=uL*(max(p.y-.4,0.)/uL.y);p.y=.4;}vP=p;vN=aN;vC=vec4(lin(aC.rgb),aC.a);vE=aE;gl_Position=uVP*vec4(p,1.);}`,
  worldF: `#version 300 es
@common
in vec3 vP,vN;in vec4 vC,vE;uniform float uMode;out vec4 o;
@wall
@dirt
@rock
void main(){
 if(uMode>1.5){o=vec4(.02,.02,.04,1.)*.42;return;}
 vec3 n=nrm(vN),v=normalize(uEye-vP),c=vC.rgb,e=vec3(0.),n0=n;float m=vC.a,h=0.,g=.3;PX=max(length(dFdx(vP)),length(dFdy(vP)));
 if(m<-.5){o=fin(fogc(c*(1.6+.9*pow(max(dot(n,v),0.),2.)),vP));return;}
 if(m>.5&&m<1.5){float z=vP.z/393.7,w=fwidth(z)*1.1,l=abs(fract(z-.5)-.5);dirt(vP,(1.-smoothstep(.0036,.0036+w,l))*(1.-smoothstep(.02,.12,w)),c,h,g,e);}
 else if(m>1.5&&m<2.5)rock(vP,c,n,h,g);
 else if(m>2.5&&m<3.5){
#if SC==2
  vec2 u=vP.xz*.00042;float q=ns(u)*.5+ns(u*2.3+4.)*.28+ns(u*5.1)*.22;c=mix(vec3(.50,.62,.82),vec3(1.02,1.03,1.05),smoothstep(.28,.70,q));o=fin(fogc(c*1.05,vP));return;
#else
  c*=.9+.2*ns(vP.xz*.0021);
#endif
 }
 else if(m>3.5&&m<4.5){float q=nl(vP.xz+vP.y*1.3,.10),w=nl(vP.xz*vec2(1.,.8)+vP.y,.42);c*=.55+.55*q+.30*w;h=q*3.+w;g=.14;}
 else if(m>4.5&&m<5.5){vec2 u=(abs(n.x)>.5?vP.zy:vP.xy)/vec2(44.,56.),i=floor(u),f=fract(u),d=fwidth(u);float r=h2(i+floor(vP.xz*.0017)*7.),k=(1.-smoothstep(.5-d.x-.04,.5,abs(f.x-.5)+.18))*(1.-smoothstep(.5-d.y-.04,.5,abs(f.y-.5)+.24)),q=(1.-smoothstep(.35,1.1,max(d.x,d.y)));vec3 b=mix(vec3(1.,.66,.32),vec3(.42,.72,1.),step(.66,fract(r*17.)))*step(.60,r)*(.25+fract(r*43.)*.9);e=b*mix(.22,k,q)*step(abs(n.y),.5)*step(-200.,vP.y);c*=mix(1.,.55,k*q);g=.6;}
 else if(m>5.5){
#if SC==3
  e=neon(vec2(vP.z,vP.y),sign(vP.x));c*=.8+.3*nl(vP.zy,.05);
#endif
 }
 else{float d=min(min(vE.x,vE.z-vE.x),min(vE.y,vE.w-vE.y));c*=1.+.42*(1.-smoothstep(.55,1.54+fwidth(d),d));c*=.80+.20*smoothstep(0.,16.,vP.y);
#if Q>0
  c*=.955+.09*nl(vec2(vP.x+vP.z,vP.y),.13);
#endif
 g=.42;}
#if Q>1
 n=bump(vP,n,h);
#endif
 float s=shade(vP,n0),l=max(dot(n,uL),0.)*s;vec3 q=c*(mix(uGnd,uSky,n.y*.5+.5)+uSun*l);
#if Q>0
 float F=.04+.96*rim(dot(n,v),5.);
#if SC==3
 if(m>.5&&m<1.5){vec3 r=reflect(-v,normalize(n0+vec3(nl(vP.xz,.075)-.5+(nl(vP.xz,.31)-.5)*.35,0.,nl(vP.xz+90.,.075)-.5)*.045*(1.7-g)));r.y=max(r.y,.002);float sx=r.x<0.?-1.:1.,t=(sx*1500.-vP.x)/(sx*max(abs(r.x),1e-4));vec3 w=vP+r*t,k=w.y<170.?neon(vec2(w.z,w.y),sx):skyb(r)*.8;q+=k*(.045+.955*rim(dot(n0,v),4.))*g*exp(-t*.00012)*1.15;}
#elif Q>1
 vec3 r=reflect(-v,n);q+=uSun*glint(n,uL,v,g)*F*l*g*1.4+skyb(vec3(r.x,abs(r.y),r.z))*F*g*g*.85;
#endif
#endif
 o=fin(fogc(q+e,vP));
}`,
  // 手里的枪和传家宝，在镜头的坐标里算。灰的当金属，彩色的当漆，黑的当塑料
  gunV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;
uniform mat4 uVP,uM;out vec3 vP,vN,vO;out vec4 vC,vE;
@lin
void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vO=aP;vN=mat3(uM)*aN;vC=vec4(lin(aC.rgb),aC.a);vE=aE;gl_Position=uVP*p;}`,
  gunF: `#version 300 es
@common
in vec3 vP,vN,vO;in vec4 vC,vE;uniform mat3 uIV;uniform float uPop;out vec4 o;
void main(){
 vec3 n=nrm(vN),v=normalize(-vP),c=vC.rgb;if(vC.a<-.5){o=fin(mix(c,vec3(1.),.36*pow(max(dot(n,v),0.),2.))*1.9);return;}
 float d=min(min(vE.x,vE.z-vE.x),min(vE.y,vE.w-vE.y)),ed=1.-smoothstep(.0175,.049+fwidth(d),d),a=max(c.r,max(c.g,c.b)),b=min(c.r,min(c.g,c.b)),mt=(1.-smoothstep(.16,.40,(a-b)/max(a,.004)))*smoothstep(.045,.12,a),g=mix(.34,.60,mt);
#if Q>0
 float q=ns(vO.yz*2.3+vO.x)*.7+ns(vO.zy*vec2(6.,1.1))*.3;g+=(q-.5)*.22;c*=.97+.06*q;ed*=.55+.9*q;
#endif
 if(vC.a>1.5){mt=0.;g=.1;ed=0.;c*=.84+.2*ns(vO.xz*2.2+vO.y*1.7)+.14*ns(vec2(atan(vO.y,vO.x)*16.,vO.z*13.));float s=abs(atan(vO.y,vO.x)-.95)*length(vO.xy),t=step(-3.3,vO.z);c*=1.-(.3*smoothstep(.07,.03,s)+.22*smoothstep(.05,.02,abs(s-.11)))*(1.-t);}
 c=mix(c,c*1.7+.035,ed*.62);float l=max(dot(n,uL),0.),nv=max(dot(n,v),0.);vec3 F0=mix(vec3(.04),c*1.1,mt),F=F0+(1.-F0)*rim(nv,5.)*(.35+.65*g),w=uIV*n;
 vec3 k=c*(1.-mt*.72)*(max(mix(uGnd,uSky,w.y*.5+.5)*1.25,vec3(uPop*.75))+uSun*l*.62);
#if Q>0
 vec3 r=uIV*reflect(-v,n);vec3 s=mix(uGnd*1.1,skyb(vec3(r.x,abs(r.y),r.z)),smoothstep(-.22,.18,r.y));k+=max(s,vec3(uPop*.30))*F*mix(.5,1.25,g)+uSun*glint(n,uL,v,g)*F*max(l,.12)*.85;
#else
 k+=(uSky*mt*.55*(.5+.5*n.y)+uSun*pow(max(dot(n,normalize(uL+v)),0.),38.)*.16);
#endif
 o=fin(k);
}`,
  capV: `#version 300 es
layout(location=0) in vec4 aD;layout(location=1) in vec4 iA;layout(location=2) in vec4 iB;layout(location=3) in vec4 iF;
uniform mat4 uVP;uniform vec3 uL;uniform float uMode;out vec3 vP,vN;flat out vec4 vF;flat out float vG;
void main(){vec3 x=iB.xyz-iA.xyz;float l=length(x);vec3 w=l>.001?x/l:vec3(0,1,0),u=normalize(cross(abs(w.y)<.98?vec3(0,1,0):vec3(1,0,0),w)),v=cross(w,u);
vec3 n=u*aD.x+v*aD.y+w*aD.z,p=mix(iA.xyz,iB.xyz,aD.w)+n*iA.w;if(uMode>1.5&&uMode<2.5){p-=uL*(max(p.y-.4,0.)/uL.y);p.y=.4;}vP=p;vN=n;vF=iF;vG=iB.w;gl_Position=uVP*vec4(p,1.);}`,
  capF: `#version 300 es
@common
in vec3 vP,vN;flat in vec4 vF;flat in float vG;uniform vec3 uTint;uniform float uMode,uPop;out vec4 o;
void main(){
 if(vF.w<.999&&h2(gl_FragCoord.xy*.73)>vF.w)discard;
 if(uMode>1.5){o=vec4(.02,.02,.04,1.)*.46;return;}
 vec3 n=nrm(vN),v=normalize(uEye-vP),t=lin(uTint),c;float nv=max(dot(n,v),0.),fr=dot(n.xz,vec2(sin(vF.z),-cos(vF.z))),g=.35;
 if(vG<.5){c=t;if(fr>.42&&abs(n.y+.02)<.36){c=vec3(.006,.008,.012);g=.95;}}
 else if(vG<1.5){c=vec3(.028,.033,.040);if(fr>.5&&abs(n.y)<.55)c=mix(c,t,.78);}
 else if(vG<2.5)c=vec3(.050,.057,.067);
 else if(vG>3.5){float a=fract(atan(n.x,n.z)*.63662);c=a<.5?vec3(.60,.024,.016):vec3(.34,.013,.010);c=mix(c,vec3(.84,.78,.66),step(abs(n.y),.16));if(n.y<-.97)c=vec3(.04);}
 else{c=t;float r=1.-nv;c=mix(c,vec3(.95),(1.-smoothstep(.035,.045,r)));c=mix(c,t*.3,smoothstep(.10,.11,r)*(1.-smoothstep(.19,.2,r)));}
 float l=max(dot(n,uL),0.)*shade(vP,n);vec3 a=max(mix(uGnd,uSky,n.y*.5+.5)*1.15,vec3(uPop)),q=c*(a+uSun*l*.86);
#if Q>0
 vec3 r=reflect(-v,n);float F=.04+.96*rim(nv,5.);q+=(uSun*glint(n,uL,v,g)*l+skyb(vec3(r.x,abs(r.y),r.z))*g)*F;
#endif
 q+=mix(t,vec3(1),.10)*rim(nv,2.6)*vF.y*.9;q=mix(q,vec3(1.6,1.5,1.35),vF.x);o=fin(fogc(q,vP));
}`,
  // 人：带骨头的网格。每个点跟着一根或两根骨头走。远处看不清细节，上半身的衣服和枪（far）慢慢变回主色，免得颜色被打碎，靶子变得难认
  manV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aC;layout(location=3) in vec3 aB;
uniform mat4 uVP;uniform vec4 uB[60];uniform vec3 uL;uniform float uMode;out vec3 vP,vN,vO;flat out float vG;out float vA;
void main(){int i=int(aB.x)*3,j=int(aB.y)*3;float w=aB.z;vec4 a=uB[i]*w+uB[j]*(1.-w),b=uB[i+1]*w+uB[j+1]*(1.-w),c=uB[i+2]*w+uB[j+2]*(1.-w),q=vec4(aP,1.);vec3 p=vec3(dot(a,q),dot(b,q),dot(c,q));
 if(uMode>1.5&&uMode<2.5){p-=uL*(max(p.y-.4,0.)/uL.y);p.y=.4;}vP=p;vN=vec3(dot(a.xyz,aN),dot(b.xyz,aN),dot(c.xyz,aN));vO=aP;vG=aC.x;vA=aC.y;gl_Position=uVP*vec4(p,1.);}`,
  manF: `#version 300 es
@common
in vec3 vP,vN,vO;flat in float vG;in float vA;uniform vec3 uTint;uniform vec4 uF;uniform float uMode,uPop,uAura,uHot;out vec4 o;
void main(){
 if(uF.w<.999&&h2(gl_FragCoord.xy*.73)>uF.w)discard;
 if(uMode>1.5){o=vec4(.02,.02,.04,1.)*.46;return;}
 vec3 n=nrm(vN),v=normalize(uEye-vP),t=mix(lin(uTint),vec3(.16,.17,.19),uF.z),c,e=vec3(0.);float nv=dot(n,v),g=.34,m=0.;if(nv<-.2){n=-n;nv=-nv;}nv=max(nv,0.);int k=int(vG+.5);bool gun=k>7;if(gun)k-=8;
 if(k==0)c=t;else if(k==1){c=vec3(.030,.034,.042);g=.16;}else if(k==2){c=vec3(.082,.090,.106);g=.28;}else if(k==3){c=vec3(.30,.32,.35);g=.62;m=1.;}else if(k==4){c=vec3(.006,.008,.013);g=.95;}else if(k==5)c=vec3(.66,.64,.60);else if(k==6){c=t*.4;e=mix(t,vec3(1.),.45)*1.5*(1.-uF.z);}else{c=vec3(.017,.018,.021);g=.22;}
 if(k!=4&&k!=6){float far=smoothstep(480.,1300.,length(uEye-vP));c=mix(c,t,far*(gun?.72:.9*smoothstep(36.,40.,vO.y)*(1.-smoothstep(57.,60.,vO.y))));}
 if(uAura>0.&&uF.z<.5){float y=vO.y,w=fract(y*.012-uAura*.42),s=fract(y*.0065+vO.x*.0045-uAura*.3),ve=pow(max(0.,1.-abs(sin(y*.23+sin(vO.x*.34+uAura*.6)*1.7+vO.z*.2))*2.6),2.),b=smoothstep(.5,.96,w)*(1.-smoothstep(.96,1.,w)),h=smoothstep(.9,.955,s)*(1.-smoothstep(.955,1.,s));
  if(k==5||k==2)c=vec3(.030,.006,.008);else if(k==0)c*=mix(.30,.85,smoothstep(8.,62.,y));if(k!=4)e+=vec3(2.3,.07,.05)*(b*(ve*1.3+.02)+ve*.045)+vec3(1.6,.40,.34)*h*.5*(k==0?1.:.35);else e+=vec3(1.7,.03,.03)*smoothstep(.35,.95,nv)*.55;}
 c*=mix(.62,1.,clamp(vA,0.,1.));c=mix(c,c*1.55+.02,clamp((vA-1.)*3.2,0.,1.)*.6);
 float l=max(dot(n,uL),0.)*shade(vP,n);vec3 a=max(mix(uGnd,uSky,n.y*.5+.5)*1.15,vec3(uPop)),q=c*(1.-m*.6)*(a+uSun*l*.86);
#if Q>0
 vec3 r=reflect(-v,n),F0=mix(vec3(.04),c,m);vec3 F=F0+(1.-F0)*rim(nv,5.);q+=(uSun*glint(n,uL,v,g)*l+skyb(vec3(r.x,abs(r.y),r.z))*g)*F*(m>.5?.9:1.);
#endif
 q+=mix(t,vec3(1),.10)*rim(nv,2.6)*uF.y*(k==4?.35:.7);if(uAura>0.&&uF.z<.5)q+=vec3(1.7,.04,.05)*rim(nv,3.2)*(.8+.3*sin(uAura*3.1));q=mix(q+e,vec3(1.75,.30,.08)*(.40+.55*nv)+vec3(1.,.46,.22)*rim(nv,2.2),uHot*(1.-uF.z));q=mix(q,vec3(1.6,1.5,1.35),uF.x);o=fin(fogc(q,vP));
}`,
  skyV: `#version 300 es
uniform vec3 uF,uR,uU;out vec3 d;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;d=uF+uR*p.x+uU*p.y;gl_Position=vec4(p,1.,1.);}`,
  skyF: `#version 300 es
@common
in vec3 d;out vec4 o;
void main(){vec3 e=normalize(d);
#if Q>0
o=fin(sky(e));
#else
o=fin(skyb(e));
#endif
}`,
  // 手：骨头带着皮肤动，颜色和凹凸从贴图来（左半张是手背，右半张是手心）
  handV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aF;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;layout(location=5) in float aO;
uniform mat4 uVP;uniform vec4 uB[51];out vec3 vP,vN,vF;out float vO;
void main(){vec4 p=vec4(aP,1.),n=vec4(aN,0.);vec3 P=vec3(0),N=vec3(0);for(int i=0;i<4;i++){float w=aW[i];int b=int(aB[i]+.5)*3;vec4 r=uB[b],s=uB[b+1],t=uB[b+2];P+=w*vec3(dot(r,p),dot(s,p),dot(t,p));N+=w*vec3(dot(r,n),dot(s,n),dot(t,n));}
vP=P;vN=N;vF=vec3((aF.x-(BX))/BW,(aF.y-(BY))/BH,aF.z);vO=aO;gl_Position=uVP*vec4(P,1.);}`,
  handF: `#version 300 es
@common
in vec3 vP,vN,vF;in float vO;uniform sampler2D uC,uD;uniform mat3 uIV;uniform float uPop;out vec4 o;
void main(){vec3 n=nrm(vN),v=normalize(-vP);vec2 a=vec2(clamp(vF.x,.002,.998)*.5,vF.y),b=a+vec2(.5,0.),dx=dFdx(a),dy=dFdy(a);float k=smoothstep(-.16,.04,vF.z);
vec3 c=lin(mix(texture(uC,b).rgb,texture(uC,a).rgb,k)),d=mix(texture(uD,b).rgb,texture(uD,a).rgb,k);float hx=mix(texture(uD,b+dx).r,texture(uD,a+dx).r,k)-d.r,hy=mix(texture(uD,b+dy).r,texture(uD,a+dy).r,k)-d.r;
vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,n),r2=cross(n,sx);float e=dot(sx,r1);vec3 hq=abs(e)*n-sign(e)*.075*(hx*r1+hy*r2);n=dot(hq,hq)>1e-24?normalize(hq):n;
float l=max(dot(n,uL),0.),g=d.g,nv=max(dot(n,v),0.);vec3 w=uIV*n,q=c*(max(mix(uGnd,uSky,w.y*.5+.5)*1.2,vec3(uPop*.7))*vO+uSun*l*.62*mix(1.,vO,.5))+uSun*glint(n,uL,v,g*.8)*(.03+.06*g)*l;
q+=rim(nv,3.5)*mix(c,vec3(.32),.35)*uSky*.55*vO;
#if Q>1
vec3 r=uIV*reflect(-v,n);q+=skyb(vec3(r.x,abs(r.y),r.z))*(.04+.9*rim(nv,5.))*g*g*vO*.8;
#endif
o=fin(q);}`,
  quadV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;layout(location=2) in vec4 aC;uniform mat4 uVP;out vec2 u;out vec4 c;void main(){u=aU;c=aC;gl_Position=uVP*vec4(aP,1.);}`,
  quadF: `#version 300 es
precision mediump float;in vec2 u;in vec4 c;uniform sampler2D uT;out vec4 o;void main(){o=c*texture(uT,u).a;}`,
  // 画在世界里的光点、弹道，在“极致”下要先换成线性的亮度，发光的再亮一点，才会有泛光
  quadH: `#version 300 es
precision highp float;in vec2 u;in vec4 c;uniform sampler2D uT;out vec4 o;void main(){float t=texture(uT,u).a,a=c.a>0.?c.a:max(c.r,max(c.g,c.b));vec3 k=a>.001?pow(c.rgb/a,vec3(2.2)):vec3(0.);o=c.a>0.?vec4(k*a,a)*t:vec4(k*a*t*2.6,0.);}`,
  // 影子贴图：只要深浅
  dropV: `#version 300 es
layout(location=0) in vec3 aP;uniform mat4 uVP;void main(){gl_Position=uVP*vec4(aP,1.);}`,
  dropF: `#version 300 es
precision mediump float;void main(){}`,
  // 泛光：先缩小（第一次只留亮的），再一层层放大加回去，最后和画面合在一起压到屏幕能显示的范围
  fullV: `#version 300 es
out vec2 u;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`,
  downF: `#version 300 es
precision highp float;in vec2 u;uniform sampler2D uT;uniform vec2 uS;uniform float uK;out vec4 o;vec3 k(vec2 d){vec3 c=texture(uT,u+d*uS).rgb;if(uK>0.){float m=max(c.r,max(c.g,c.b));c*=smoothstep(uK,uK+1.1,m);c/=1.+m*.10;}return c;}
void main(){o=vec4((k(vec2(-1,-1))+k(vec2(1,-1))+k(vec2(-1,1))+k(vec2(1,1)))*.25,1.);}`,
  upF: `#version 300 es
precision highp float;in vec2 u;uniform sampler2D uT;uniform vec2 uS;out vec4 o;void main(){vec4 s=vec4(uS,-uS.x,0.);vec3 c=texture(uT,u).rgb*4.;c+=(texture(uT,u-s.xw).rgb+texture(uT,u+s.xw).rgb+texture(uT,u-s.wy).rgb+texture(uT,u+s.wy).rgb)*2.;c+=texture(uT,u-s.xy).rgb+texture(uT,u-s.zy).rgb+texture(uT,u+s.zy).rgb+texture(uT,u+s.xy).rgb;o=vec4(c/16.,1.);}`,
  mixF: `#version 300 es
@common
in vec2 u;uniform sampler2D uT,uB;out vec4 o;void main(){vec3 c=texture(uT,u).rgb+texture(uB,u).rgb*.55;vec2 p=u-.5;c*=1.-dot(p,p)*.34;o=vec4(pow(tone(c),vec3(.45454))+(h2(gl_FragCoord.xy*.37)-.5)/255.,1.);}`,
};
const SKINMESH = {}, TIER = ['#ff5747', '#e9eef1', '#38a3ff', '#b45cff', '#ff4040'], HEAD = '#ffd33d', tierHex = t => TIER[Math.max(0, t)];
const RGB = {}; const rgb = s => RGB[s] ||= hex(s);

class Renderer {
  // aa 要不要抗锯齿；q 是第几档画质，也可以是看了显卡再决定的函数。fast 是画完就直接送到屏幕，不等网页的下一次刷新：Windows 上的 Chrome 和 Edge 有这条路（浏览器源码 d3d_image_backing.cc 的 PresentSwapChain）
  constructor(cv, aa = true, id = 'canyon', q = 1, fast = false) {
    this.cv = cv; this.sync = []; this.carry = new Carry(); const gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: aa, stencil: true, depth: true, powerPreference: 'high-performance', desynchronized: fast }); if (!gl) throw new Error('webgl'); this.vram = vramOf(gl);
    this.flt = gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.getExtension('EXT_color_buffer_half_float') ? gl.RGBA16F : 0; gl.getExtension('KHR_parallel_shader_compile'); this.kits = new Map(); this.top = 3; this.q = -1; this.boxes = []; this.cover = this.shadeM = null; this.gunMesh = null; this.gunKey = '';
    // 胶囊体网格 + 实例缓冲
    const D = [], seg = 16, rings = []; for (let i = 0; i <= 5; i++) rings.push([Math.PI - i / 5 * Math.PI / 2, 0]); for (let i = 0; i <= 5; i++) rings.push([Math.PI / 2 - i / 5 * Math.PI / 2, 1]);
    const at = (r, s) => { const [t, side] = rings[r], a = s / seg * TAU; return [Math.cos(a) * Math.sin(t), Math.sin(a) * Math.sin(t), Math.cos(t), side]; };
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++) { const a = at(r, s), b = at(r, s + 1), c = at(r + 1, s + 1), d = at(r + 1, s); D.push(...a, ...b, ...c, ...a, ...c, ...d); }
    this.capN = D.length / 4; this.capVao = gl.createVertexArray(); gl.bindVertexArray(this.capVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.inst = new Float32Array((LIMIT.total * PARTS + 100) * 12); this.instB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); gl.bufferData(gl.ARRAY_BUFFER, this.inst.byteLength, gl.DYNAMIC_DRAW); for (let i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    // 四边形批
    this.qv = new Float32Array(2400 * 54); this.qn = 0; this.qVao = gl.createVertexArray(); gl.bindVertexArray(this.qVao); this.qB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qB); gl.bufferData(gl.ARRAY_BUFFER, this.qv.byteLength, gl.DYNAMIC_DRAW); this.quadPtr();
    gl.bindVertexArray(null); this.tex = gl.createTexture(); this.atlas();
    this.P = new Float32Array(16); this.V = new Float32Array(16); this.VP = new Float32Array(16); this.G = new Float32Array(16); this.M = new Float32Array(16); this.O = new Float32Array(16); this.LM = new Float32Array(16); this.IV = new Float32Array(9);
    this.f = [0, 0, -1]; this.r = [1, 0, 0]; this.u = [0, 1, 0]; this.e = [0, 60, 0]; this.pt = [0, 0, 0]; this.gl3 = [0, 1, 0]; this.dress(id, typeof q === 'function' ? q(gl) : q);
  }
  // 解放帧率时，每画完一帧在显卡那头插一个记号。显卡还没画完就先别画新的：让它排队的话帧数会高一点，但是画面从按下到出来反而更久
  mark() { const gl = this.gl, s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (s) this.sync.push(s); gl.flush(); }
  get busy() { const gl = this.gl, Q = this.sync; while (Q.length && (gl.isContextLost() || gl.getSyncParameter(Q[0], gl.SYNC_STATUS) === gl.SIGNALED)) gl.deleteSync(Q.shift()); return Q.length > 0; }
  quadPtr() { const gl = this.gl; [[0, 3, 0], [1, 2, 12], [2, 4, 20]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); }); }
  vbo(data) {
    const gl = this.gl, a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); }); gl.bindVertexArray(null); return { a, b, n: data.length / 14 };
  }
  // 这个场景、这档画质要用的着色器。先一起交给显卡编译，最后再查有没有错：浏览器能同时编好几个
  kit(id, q) {
    const key = id + q, have = this.kits.get(key); if (have) return have; const gl = this.gl, hd = q > 2 && !!this.flt, head = `#version 300 es\n#define Q ${q}\n#define SC ${SCENES.findIndex(s => s.id === id)}\n#define TEX ${GFX[q].sh || 1}.\n`, part = { '@lin': GLSL.lin, '@common': GLSL.common, '@sky': SKYGL[id], '@dirt': DIRTGL[id], '@rock': ROCKGL[id], '@wall': WALLGL[id] || '' };
    const src = (s, h) => { for (const k in part) s = s.replace(k, () => part[k]); return s.replace('#version 300 es\n', () => head + (h ? '#define HDR\n' : '')); }, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const L = { L: ['worldV', 'worldF'], W: ['gunV', 'gunF'], C: ['capV', 'capF'], B: ['manV', 'manF'], Y: ['skyV', 'skyF'], H: ['handV', 'handF'], Q: ['quadV', 'quadF'], ...(GFX[q].sh && { Z: ['dropV', 'dropF'], ZC: ['capV', 'dropF'], ZB: ['manV', 'dropF'] }), ...(hd && { QH: ['quadV', 'quadH'], D: ['fullV', 'downF'], U: ['fullV', 'upF'], F: ['fullV', 'mixF'] }) }, K = { hd };
    for (const k in L) { const [v, f] = L[k], p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, src(k === 'H' ? GLSL[v].replace(/BX|BY|BW|BH/g, k => FLATBOX[['BX', 'BY', 'BW', 'BH'].indexOf(k)].toFixed(3)) : GLSL[v], false)), b = sh(gl.FRAGMENT_SHADER, src(GLSL[f], hd && k !== 'Q' && k !== 'F')); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); K[k] = { p, a, b, u: {} }; }
    for (const k in L) { const { p, a, b, u } = K[k]; if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(k + ': ' + (gl.getShaderInfoLog(a) || gl.getShaderInfoLog(b) || gl.getProgramInfoLog(p))); for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const x = gl.getActiveUniform(p, i); u[x.name] = gl.getUniformLocation(p, x.name); } gl.deleteShader(a); gl.deleteShader(b); } this.kits.set(key, K); return K;
  }
  // 换场景、换画质。这块显卡编不过的画质就自动低一档
  dress(id, q) {
    q = Math.min(q, this.top); if (this.sid === id && this.q === q) return; let K; for (;;) try { K = this.kit(id, q); break; } catch (e) { if (!q) throw e; console.warn(e); this.top = --q; } Object.assign(this, { Z: null, ZC: null, ZB: null, QH: null, D: null, U: null, F: null }, K); this.look = LOOK[id]; const lv = Math.min(q, 2), gl = this.gl;
    if (this.landKey !== id + lv) { this.landKey = id + lv; const m = new Site(20), n = BUILDS[id](m, lv); this.land0 = [new Float32Array(m.v), n?.v.length ? new Float32Array(n.v) : null]; this.plant(); }
    const s = GFX[q].sh; if (s && this.shSize !== s) { const t = this.shTex ||= gl.createTexture(); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, s, s, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.shFbo ||= gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); this.shSize = s; }
    if (!K.hd) this.unstage(); this.sid = id; this.q = q; this.setCover(this.boxes, this.kick);
  }
  // 一种体型一份网格，用到的时候才做
  // palm 是张开的手，做动作的时候才用
  suit(b, lo, palm) {
    const id = b.id + (lo ? '-' : '') + (palm ? '*' : ''), have = (this.suits ||= {})[id]; if (have) return have; const gl = this.gl, m = palm ? palmOf(b, lo) : suitOf(b, lo), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.V, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 3], [2, 2, 6], [3, 3, 8]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 44, o * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.I, gl.STATIC_DRAW); gl.bindVertexArray(null); return this.suits[id] = { a, n: m.I.length, rest: m.rest, r: m.r };
  }
  // 把这一帧要画的人记下来：骨头算一次，画影子和画人都用
  crowd(L, S) {
    const men = this.men ||= []; let n = 0; for (const t of L) { const f = shown(t); if (f <= 0) continue; const m = men[n++] ||= { B: new Float32Array(BONES * 12), F: [0, 0, 0, 0] }, far = Math.hypot(t.x - this.e[0], t.z - this.e[2]) / M * Math.tan(this.fov * DEG / 2) * 1.8, near = far < 20; m.suit = this.suit(t.b, this.q < 1 || far > (this.q < 2 ? 9 : 26)); m.tint = t.tint; m.aura = !!t.aura && !t.fall; bones(t, m.B, m.suit.rest); m.t = t; { const bare = t.net && t.bare > .5; m.arm = bare ? null : heldBy(t); m.mel = bare && !t.fall ? t.mel || ['none', '', ''] : null; if (bare) m.B.fill(0, 192, 204); } m.long = t.gunL || 1; m.far = far; m.F[0] = Math.max(0, 1 - t.hitT / HITFX[S.hitFx].last) * glowOf(S) * (t.fall ? 1.5 : 1); m.F[1] = t.aura ? .2 : near ? .95 : .7; m.F[2] = t.fall ? smooth(.1, .6, t.deadT) * .75 : 0; m.F[3] = f; if (t.act) { const h = men[n++] ||= { B: new Float32Array(BONES * 12), F: [0, 0, 0, 0] }; h.suit = this.suit(t.b, false, true); h.tint = m.tint; h.aura = m.aura; h.F = [...m.F]; h.arm = h.mel = null; knuckles(t, m.B, h.B, h.suit); } } this.menN = n;
  }
  men3(P, tint) { const gl = this.gl, u = P.u; let was = null; for (let i = 0; i < this.menN; i++) { const m = this.men[i]; if (was !== m.suit) { gl.bindVertexArray(m.suit.a); was = m.suit; } gl.uniform4fv(u['uB[0]'], m.B); if (u.uF) gl.uniform4fv(u.uF, m.F); if (tint && u.uTint) { gl.uniform3fv(u.uTint, m.tint ? rgb(m.tint) : tint); gl.uniform1f(u.uHot, this.hot || 0); gl.uniform1f(u.uAura, m.aura ? (calm.matches ? 1.4 : 1 + performance.now() / 1000 % 600) : 0); } gl.drawElements(gl.TRIANGLES, m.suit.n, gl.UNSIGNED_SHORT, 0); } }
  // 皮肤网格算一次，画面丢了再回来时重新传给显卡就行
  skin() {
    if (this.hand) return this.hand; const gl = this.gl, m = SKINMESH.m ||= skinMesh(), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.V, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 4, 9], [4, 4, 13], [5, 1, 17]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 72, o * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.Q, gl.STATIC_DRAW); gl.bindVertexArray(null); return this.hand = { a, n: m.Q.length };
  }
  // 画几只手。L 是 Hand 的列表，要在画枪的那一层里叫
  hands(L) {
    if (!L.length || !this.glove) return; const gl = this.gl, m = this.skin(), u = this.H.u; this.light(this.H, this.gl3); gl.uniformMatrix4fv(u.uVP, false, this.G); if (u.uIV) gl.uniformMatrix3fv(u.uIV, false, this.IV); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uD, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.glove[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.glove[0]); gl.bindVertexArray(m.a); for (const h of L) { gl.uniform4fv(u['uB[0]'], h.B); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); } gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.useProgram(this.W.p);
  }
  // 换手套：两张画布，一张是颜色，一张是高低和光泽
  setGlove(id, c) {
    const k = id === 'own' ? id + c : id; if (k === this.gloveKey) return; this.gloveKey = k; const gl = this.gl, L = paintGlove(id, c); this.glove ||= [gl.createTexture(), gl.createTexture()]; L.forEach((cv, i) => { gl.bindTexture(gl.TEXTURE_2D, this.glove[i]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }); gl.bindTexture(gl.TEXTURE_2D, this.tex);
  }
  drop(m) { if (m) { this.gl.deleteVertexArray(m.a); this.gl.deleteBuffer(m.b); } }
  // kick：给高墙画上砖缝和一条绿带，蹬墙跳时看得出自己在升还是在落。平视时准星落在绿带里，蹬的高度就正好
  brick(m, q, top) {
    const [x0, , z0, x1, , z1] = q, s = hex('#a69d8b'), g = hex('#8fcf9f'), e = hex('#2f9a5f'), wrap = (y0, y1, d, c) => m.box(x0 - d, y0, z0 - d, x1 + d, y1, z1 + d, c), lo = MOVE.eye + CLIMB.mini, hi = MOVE.eye + CLIMB.green;
    for (let i = 1; i * M < top; i++) wrap(i * M - .7, i * M + .7, .15, s); for (let i = 0; i * M < top; i++) for (let x = x0 + (i % 2 ? .5 : 1) * 1.5 * M; x < x1 - 8; x += 1.5 * M) m.box(x - .7, i * M, z0 - .15, x + .7, Math.min(top, (i + 1) * M), z1 + .15, s);
    wrap(lo, hi, .3, g); for (const y of [lo, hi]) wrap(y - 1, y + 1, .45, e);
    // 地上两条线，画在朝着场地中间的那一面：橙线滑铲，绿线起跳
    if (this.kick === 2) return; const s0 = z0 + z1 < 0 ? 1 : -1, z = s0 > 0 ? z1 : z0; for (const [d, c] of [[CLIMB.run[0], hex('#ff8a3d')], [CLIMB.run[1], e]]) { const at = z + s0 * (d + MOVE.hull); m.box(x0, 0, at - 2, x1, .3, at + 2, c); }
  }
  // 山、楼、树放到位。场地两边的山离中线 1500 寸（38 米）；对战地图比这宽的时候，两边的往外挪 wide，中间的地面和远处的山跟着拉宽
  plant() { this.drop(this.land); this.drop(this.near); const w = this.wide || 0, put = a => { if (!a) return null; if (!w) return this.vbo(a); const b = a.slice(); for (let i = 0; i < b.length; i += 14) b[i] += clamp(b[i] / 1500, -1, 1) * w; return this.vbo(b); }; [this.land, this.near] = this.land0.map(put); }
  setCover(boxes, kick) {
    { let x = 0; for (const q of boxes) if (q[6] === 'fence') x = Math.max(x, Math.abs(q[0]), Math.abs(q[3])); const w = Math.max(0, Math.ceil(x + 70 - 1500)); if (w !== (this.wide || 0)) { this.wide = w; if (this.land0) this.plant(); } }
    this.boxes = boxes; this.kick = kick; this.drop(this.cover); const m = new Mesh(), [a, b, c] = this.look.box.map(hex);
    for (const q of boxes) {
      const y0 = q[1], h = q[4], th = h - y0;
      // 树：树干是箱子那么大，挡人挡子弹；树冠只是样子，三层，越往上越小
      if (q[6] === 'tree') { const x = (q[0] + q[3]) / 2, z = (q[2] + q[5]) / 2; m.box(q[0], y0, q[2], q[3], h, q[5], hex(HUES.tree)); for (const [a0, a1, r, c] of [[.6, .8, 66, '#3c6638'], [.76, .95, 50, '#4a7a41'], [.91, 1.12, 31, '#5d9150']]) m.box(x - r, y0 + th * a0, z - r, x + r, y0 + th * a1, z + r, hex(c), 0, true); continue; }
      // q[6] 是颜色，只有对战地图的箱子有。围墙不整面涂，只涂腰上一条；写成 #rrggbb 的再高也整面涂
      const cap = Math.min(5, th * .2), k = q[6] && HUES[q[6]] !== '' && q[6] !== 'fence' ? hex(HUES[q[6]] || q[6]) : null, wall = h > 190 && q[6]?.[0] !== '#', own = k && !wall, A = own ? k : a, B = own ? k.map(v => v + (1 - v) * .28) : b, C = own ? k.map(v => v * .45) : c;
      if (q[7]) { m.ramp(q[0], y0, q[2], q[3], h, q[5], q[7].h0, q[7].d, A, B, 0, y0 > 1); continue; }
      if (k && wall) m.box(q[0] - .4, 88, q[2] - .4, q[3] + .4, 106, q[5] + .4, k);
      m.box(q[0], y0, q[2], q[3], h - cap, q[5], A, 0, y0 > 1); m.box(q[0] - .8, h - cap, q[2] - .8, q[3] + .8, h, q[5] + .8, B); if (th > 60 && y0 < 1) m.box(q[0] - .3, h - cap - 5, q[2] - .3, q[3] + .3, h - cap - 2.4, q[5] + .3, C); if (kick && h > 140) this.brick(m, q, h - cap); }
    for (const d of boxes.deco || []) m.box(...d.slice(0, 6), hex(HUES[d[6]] || d[6]), 0, true);          // 屋顶、横梁这些只给人看的
    this.cover = m.v.length ? this.vbo(new Float32Array(m.v)) : null; this.dim(boxes);
  }
  // 箱子和墙脚下一圈淡淡的暗，光照不进去的地方。看着才像真的放在地上
  dim(boxes) {
    this.drop(this.shadeM); const v = [], p = (x, z, a) => v.push(x, .3, z, WHITE[0], WHITE[1], 0, 0, 0, a), q = (a, b, c, d, k) => { p(...a, k); p(...b, k); p(...c, 0); p(...a, k); p(...c, 0); p(...d, 0); }, ring = (x0, z0, x1, z1, w, k) => { const A = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], N = [[0, -1], [1, 0], [0, 1], [-1, 0]]; for (let i = 0; i < 4; i++) { const a = A[i], b = A[(i + 1) % 4], n = N[i], e = N[(i + 1) % 4], o = (t, d) => [t[0] + d[0] * w, t[1] + d[1] * w]; q(a, b, o(b, n), o(a, n), k); p(...b, k); p(...o(b, n), 0); p(b[0] + (n[0] + e[0]) * w * .7, b[1] + (n[1] + e[1]) * w * .7, 0); p(...b, k); p(b[0] + (n[0] + e[0]) * w * .7, b[1] + (n[1] + e[1]) * w * .7, 0); p(...o(b, e), 0); } };
    for (const b of boxes) { if (b[1] > 4) continue; const h = b[4]; ring(b[0], b[2], b[3], b[5], clamp(h * .5, 7, 34), .46); ring(b[0], b[2], b[3], b[5], clamp(h * .12, 3, 8), .30); }
    const w = 90, k = .40; q([-1500, 700], [-1500, -4500], [-1500 + w, -4500], [-1500 + w, 700], k); q([1500, -4500], [1500, 700], [1500 - w, 700], [1500 - w, -4500], k); q([1500, 700], [-1500, 700], [-1500, 700 - w], [1500, 700 - w], k); q([-1500, -4500], [1500, -4500], [1500, -4500 + w], [-1500, -4500 + w], k);
    const gl = this.gl, a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); this.quadPtr(); gl.bindVertexArray(null); this.shadeM = { a, b, n: v.length / 9 };
  }
  // 枪的每一组零件：会动的单独挪，其余一次画完
  limbs(vm) {
    const gl = this.gl, G = this.gunInfo, W = vm.scoped && G.part?.ring; if (W) { gl.uniformMatrix4fv(this.W.u.uM, false, this.M); gl.drawArrays(gl.TRIANGLES, ...W); return; } const L = Object.entries(G.part || {}), u = this.W.u.uM, T = this.LM ||= new Float32Array(16); let a = 0; const flush = b => { if (b > a) { gl.uniformMatrix4fv(u, false, this.M); gl.drawArrays(gl.TRIANGLES, a, b - a); } };
    for (const [k, [s, n]] of L) { const m = k === 'body' ? null : vm.limb(k, G); if (!m) continue; flush(s); a = s + n; if (m !== HIDE) { gl.uniformMatrix4fv(u, false, mul4(T, this.M, m)); gl.drawArrays(gl.TRIANGLES, s, n); } } flush(this.gunMesh.n);
  }
  // 拼一把枪要几十毫秒，神话皮肤更久，每次换枪都拼就会卡一下。最近用过的六把留着，换回来直接用。皮肤文件换过了就重新拼
  gunOf(w, optic) {
    const s = WORN[w.id], k = w.id + optic.id + (s?.key || ''), L = this.guns ||= new Map(); let o = L.get(k); L.delete(k); if (o && o.from !== s?.parts) { this.drop(o.m); o = null; } if (!o) { const g = buildGun(w, optic); g.dual = !!w.dual; g.hold = gripsOf(w); o = { k, g, m: this.vbo(g.v), from: s?.parts }; } L.set(k, o);
    for (const [a, q] of L) { if (L.size <= 6) break; if (q !== o && q.m !== this.gunMesh) { this.drop(q.m); L.delete(a); } } return o;
  }
  setGun(w, optic) { const k = w.id + optic.id + (WORN[w.id]?.key || ''); if (k === this.gunKey) return; const o = this.gunOf(w, optic); this.gunKey = k; this.gunMesh = o.m; this.gunInfo = o.g; }
  // 传家宝：拿的是哪把、什么颜色，变了才重新拼
  setBlade(id, c) {
    const W = HEIRON[id], k = id + (W ? W.key : c || ''); if (k === this.bladeKey) return; this.bladeKey = k; const mk = f => { const m = new Mesh(), info = f(m); return [this.vbo(new Float32Array(m.v)), info]; }; if (!this.blade) this.blade = { arm: mk(buildArm)[0], parts: {} };
    const B = this.blade, C = c?.map(hex); this.drop(B.item); for (const p in B.parts) this.drop(B.parts[p]); B.item = B.info = null; B.parts = {}; B.glow = W ? hex(W.colors.glow) : C ? C[2] : [1, 1, 1]; B.fit = HOLD[id] ? holdOf(id) : null; if (W) return void ([B.item, B.info] = mk(m => buildHeir(m, id))); if (BUILD[id]) [B.item, B.info] = mk(m => BUILD[id](m, ...C)); for (const p in PIECES[id]) B.parts[p] = mk(m => PIECES[id][p](m, ...C))[0];
  }
  // 字形图集：只有数字和少量符号，给伤害数字、距离标记、准星刻度用
  atlas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 8, 8); x.font = '700 84px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.textBaseline = 'alphabetic'; this.gly = {}; let px = 14;
    for (const ch of '0123456789.-+%m×°AB') { const w = x.measureText(ch).width; x.fillText(ch, px, 92); this.gly[ch] = [px / 1024, 14 / 128, (px + w) / 1024, 108 / 128, w / 94]; px += Math.ceil(w) + 6; }
    // 柔光圆点
    const g = x.createRadialGradient(960, 64, 0, 960, 64, 60); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(900, 4, 120, 120); this.dot = [900 / 1024, 4 / 128, 1020 / 1024, 124 / 128];
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  resize(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.w = w; this.h = h; }
  // “极致”先画到一张能存很亮的数的画布上（四倍抗锯齿），再缩成几层做泛光
  stage(w, h) {
    if (this.st?.w === w && this.st.h === h) return this.st; this.unstage(); const gl = this.gl, F = this.flt, S = { w, h, fb: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer(), lv: [] }, n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), img = (a, b) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, F, a, b); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w: a, h: b }; };
    gl.activeTexture(gl.TEXTURE0); S.one = img(w, h); for (let i = 1; i < 6 && Math.min(w, h) >> i > 3; i++) S.lv.push(img(Math.max(2, w >> i), Math.max(2, h >> i))); gl.bindRenderbuffer(gl.RENDERBUFFER, S.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, F, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, S.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH24_STENCIL8, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, S.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, S.d);
    S.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindTexture(gl.TEXTURE_2D, this.tex); return this.st = S;
  }
  unstage() { const S = this.st, gl = this.gl; if (!S) return; for (const x of [S.one, ...S.lv]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } gl.deleteFramebuffer(S.fb); gl.deleteRenderbuffer(S.c); gl.deleteRenderbuffer(S.d); this.st = null; }
  // 泛光和最后的合成，画到屏幕上
  bloom(S) {
    const gl = this.gl, L = S.lv, pass = (P, t, o, s, k) => { gl.useProgram(P.p); gl.bindFramebuffer(gl.FRAMEBUFFER, o.f); gl.viewport(0, 0, o.w, o.h); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.uniform1i(P.u.uT, 0); if (P.u.uS) gl.uniform2f(P.u.uS, s / t.w, s / t.h); if (P.u.uK) gl.uniform1f(P.u.uK, k); gl.drawArrays(gl.TRIANGLES, 0, 3); }; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, S.fb); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, S.one.f); gl.blitFramebuffer(0, 0, S.w, S.h, 0, 0, S.w, S.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_STENCIL_ATTACHMENT]);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(this.qVao); L.forEach((o, i) => pass(this.D, i ? L[i - 1] : S.one, o, 1, i ? 0 : .95)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = L.length - 1; i > 0; i--) pass(this.U, L[i], L[i - 1], 1); gl.disable(gl.BLEND);
    const P = this.F; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, S.w, S.h); gl.useProgram(P.p); gl.uniform1i(P.u.uT, 0); gl.uniform1i(P.u.uB, 1); gl.bindTexture(gl.TEXTURE_2D, S.one.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, L[0].t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  // ── 四边形批：颜色为 [r,g,b]，a 不透明度，add=1 时叠加发光，0 到 1 之间是两种掺着来 ──
  vtx(i, x, y, z, u, v, c, a, add) { const q = this.qv, k = i * 9; q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = u; q[k + 4] = v; q[k + 5] = c[0] * a; q[k + 6] = c[1] * a; q[k + 7] = c[2] * a; q[k + 8] = a * (1 - (add || 0)); }
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, a, add, uv) {
    if (this.qn >= 2399) return; const i = this.qn++ * 6, t = uv || WHITE; this.vtx(i, ax, ay, az, t[0], t[3], c, a, add); this.vtx(i + 1, bx, by, bz, t[2], t[3], c, a, add); this.vtx(i + 2, cx, cy, cz, t[2], t[1], c, a, add); this.vtx(i + 3, ax, ay, az, t[0], t[3], c, a, add); this.vtx(i + 4, cx, cy, cz, t[2], t[1], c, a, add); this.vtx(i + 5, dx, dy, dz, t[0], t[1], c, a, add);
  }
  rect(x, y, w, h, c, a = 1) { this.quad(x, y + h, 0, x + w, y + h, 0, x + w, y, 0, x, y, 0, c, a); }
  line(x0, y0, x1, y1, w, c, a = 1) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; this.quad(x0 - nx, y0 - ny, 0, x1 - nx, y1 - ny, 0, x1 + nx, y1 + ny, 0, x0 + nx, y0 + ny, 0, c, a); }
  disc(x, y, r, c, a = 1, add) { this.quad(x - r, y + r, 0, x + r, y + r, 0, x + r, y - r, 0, x - r, y - r, 0, c, a, add, this.dot); }
  // 圆弧：从 a0 到 a1（度，0 朝右，顺时针）
  // 实心的圆，边缘清楚。从圆心切成几块，块和块之间严丝合缝；用细线段拼的话，很小的圆中间会漏
  pie(x, y, r, c, a = 1, n = 20) { const X = i => x + Math.cos(-i / n * TAU) * r, Y = i => y + Math.sin(-i / n * TAU) * r; for (let i = 0; i < n; i += 2) this.quad(x, y, 0, X(i), Y(i), 0, X(i + 1), Y(i + 1), 0, X(i + 2), Y(i + 2), 0, c, a); }
  arc(x, y, r, a0, a1, w, c, a = 1, n = 12) { let px, py; for (let i = 0; i <= n; i++) { const q = lerp(a0, a1, i / n) * DEG, X = x + Math.cos(q) * r, Y = y + Math.sin(q) * r; if (i) this.line(px, py, X, Y, w, c, a); px = X; py = Y; } }
  tri(ax, ay, bx, by, cx, cy, c, a) { this.quad(ax, ay, 0, bx, by, 0, cx, cy, 0, cx, cy, 0, c, a); }
  // 四周压暗：从 r 那一圈开始往外越来越暗，最外面是 a。r 是 1 就到画面边上
  veil(r, a) {
    const W = this.w / 2, H = this.h / 2, F = [[r, 0], [r + .14, .22], [r + .3, .68], [r + .46, 1], [Math.max(1.5, r + .5), 1]], N = 40, at = i => [Math.cos(i / N * TAU), Math.sin(i / N * TAU)]; let p = at(0);
    for (let i = 1; i <= N; i++) { const q = at(i); for (let j = 0; j < 4 && this.qn < 2399; j++) { const [u, m] = F[j], [v, n] = F[j + 1], k = this.qn++ * 6, P = [[p, u, m], [q, u, m], [q, v, n], [p, v, n]]; [0, 1, 2, 0, 2, 3].forEach((g, o) => { const [e, f, w] = P[g]; this.vtx(k + o, W + e[0] * W * f, H + e[1] * H * f, 0, WHITE[0], WHITE[1], BLACK, w * a, 0); }); } p = q; }
  }
  // 贴着屏幕边缘的一圈光，往里很快变淡，不挡准星周围。k 是上、右、下、左各自的强度，中间平滑过渡
  glow([t, r, b, l], c) {
    const W = this.w / 2, H = this.h / 2, F = [[.8, 0], [.9, .13], [1, .45], [1.14, .78], [1.46, 1]], N = 40, at = i => { const a = i / N * TAU, x = Math.cos(a), y = Math.sin(a); return [x, y, (x > 0 ? r : l) * x * x + (y > 0 ? b : t) * y * y]; }; let p = at(0);
    for (let i = 1; i <= N; i++) { const q = at(i); if (p[2] + q[2] > .008) for (let j = 0; j < 4 && this.qn < 2399; j++) { const [u, m] = F[j], [v, n] = F[j + 1], k = this.qn++ * 6, P = [[p, u, m], [q, u, m], [q, v, n], [p, v, n]]; [0, 1, 2, 0, 2, 3].forEach((g, o) => { const [e, f, w] = P[g]; this.vtx(k + o, W + e[0] * W * f, H + e[1] * H * f, 0, WHITE[0], WHITE[1], c, e[2] * w, 0); }); } p = q; }
  }
  textW(s, size) { let w = 0; for (const ch of s) w += (this.gly[ch]?.[4] ?? .3) * size; return w; }
  text(s, x, y, size, c, a = 1, align = 0) { x -= this.textW(s, size) * align; for (const ch of s) { const g = this.gly[ch]; if (!g) { x += size * .3; continue; } const w = g[4] * size; this.quad(x, y, 0, x + w, y, 0, x + w, y - size, 0, x, y - size, 0, c, a, 0, g); x += w; } }
  // 带深色描边的字，任何背景上都读得清
  label(s, x, y, size, c, a = 1, align = .5) { const d = Math.max(1, size * .055); for (const [ox, oy] of OUTLINE) this.text(s, x + ox * d, y + oy * d, size, BLACK, a * .5, align); this.text(s, x, y, size, c, a, align); }
  flush(vp) { const gl = this.gl, P = this.qp || this.Q; if (!this.qn) return; gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uVP, false, vp); gl.bindVertexArray(this.qVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.qB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.qv.subarray(0, this.qn * 54)); gl.drawArrays(gl.TRIANGLES, 0, this.qn * 6); this.qn = 0; }

  camera(v, shift) {
    const { f, r, u, e, V } = this, y = v.yaw * DEG, p = v.pitch * DEG, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y); f[0] = sy * cp; f[1] = sp; f[2] = -cy * cp; r[0] = cy; r[1] = 0; r[2] = sy; u[0] = -sy * sp; u[1] = cp; u[2] = cy * sp; e[0] = v.x; e[1] = v.y; e[2] = v.z;
    if (v.roll) { const c = Math.cos(v.roll * DEG), s = Math.sin(v.roll * DEG); for (let i = 0; i < 3; i++) { const a = r[i], b = u[i]; r[i] = a * c + b * s; u[i] = b * c - a * s; } }
    V[0] = r[0]; V[4] = r[1]; V[8] = r[2]; V[1] = u[0]; V[5] = u[1]; V[9] = u[2]; V[2] = -f[0]; V[6] = -f[1]; V[10] = -f[2]; V[3] = V[7] = V[11] = 0; V[15] = 1; for (let i = 0; i < 3; i++) V[12 + i] = -(V[i] * e[0] + V[4 + i] * e[1] + V[8 + i] * e[2]);
    this.asp = this.w / this.h; this.fov = v.fov; persp4(this.P, v.fov, this.asp, 3, 60000, shift || 0); mul4(this.VP, this.P, this.V); this.shift = shift || 0; this.pxDeg = this.h / 2 / Math.tan(v.fov * DEG / 2);
  }
  // 世界坐标 → 屏幕像素；在身后返回 null
  project(x, y, z) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 1) return null; const o = this.pt; o[0] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w; o[1] = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h; o[2] = w; return o; }

  // 把这个场景的光交给一个着色器。L 是太阳的方向，画枪的时候要换成镜头里的方向
  light(P, L = this.look.L) { const gl = this.gl, u = P.u, K = this.look; gl.useProgram(P.p); gl.uniform3fv(u.uL ?? null, L); gl.uniform3fv(u.uSun ?? null, K.sun); gl.uniform3fv(u.uSky ?? null, K.sky); gl.uniform3fv(u.uGnd ?? null, K.gnd); gl.uniform4fv(u.uFog ?? null, K.fog); gl.uniform3fv(u.uEye ?? null, this.e); gl.uniform1f(u.uPop ?? null, K.pop ?? .2); if (u.uSh) { gl.uniform1i(u.uSh, 2); gl.uniformMatrix4fv(u.uLM, false, this.LM); } }
  // 影子贴图：从太阳那边看过来，把人附近几十米的箱子、靶子、场地边上的东西画一遍深浅。中心跟着人走，按贴图的格子对齐，走动时影子边上不会闪
  cast(n) {
    const gl = this.gl, L = this.look.L, E = 1180, D = 3600, s = this.shSize, x = unit([L[2], 0, -L[0]]), y = [L[1] * x[2] - L[2] * x[1], L[2] * x[0] - L[0] * x[2], L[0] * x[1] - L[1] * x[0]], h = Math.hypot(this.f[0], this.f[2]) || 1, c = [this.e[0] + this.f[0] / h * 780, 0, this.e[2] + this.f[2] / h * 780], dot = a => a[0] * c[0] + a[1] * c[1] + a[2] * c[2], g = 2 * E / s, cx = Math.round(dot(x) / g) * g, cy = Math.round(dot(y) / g) * g, m = this.LM;
    for (let i = 0; i < 3; i++) { m[i * 4] = x[i] / E; m[i * 4 + 1] = y[i] / E; m[i * 4 + 2] = -L[i] / D; m[i * 4 + 3] = 0; } m[12] = -cx / E; m[13] = -cy / E; m[14] = dot(L) / D; m[15] = 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFbo); gl.viewport(0, 0, s, s); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 4); gl.useProgram(this.Z.p); gl.uniformMatrix4fv(this.Z.u.uVP, false, m); for (const q of [this.cover, this.near]) if (q) { gl.bindVertexArray(q.a); gl.drawArrays(gl.TRIANGLES, 0, q.n); }
    if (n) { gl.useProgram(this.ZC.p); gl.uniformMatrix4fv(this.ZC.u.uVP, false, m); gl.uniform1f(this.ZC.u.uMode ?? null, 0); gl.bindVertexArray(this.capVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.capN, n); } if (this.menN) { gl.useProgram(this.ZB.p); gl.uniformMatrix4fv(this.ZB.u.uVP, false, m); gl.uniform1f(this.ZB.u.uMode ?? null, 0); this.men3(this.ZB); } gl.disable(gl.POLYGON_OFFSET_FILL); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.shTex); gl.activeTexture(gl.TEXTURE0);
  }

  // fr: { v 相机, targets, tint, fx, vm 枪, S, shift, game, pull 压枪方向 }
  draw(fr) {
    const gl = this.gl, { u, r, f, e } = this, K = this.look; if (gl.isContextLost()) return; this.camera(fr.v, fr.shift); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    // 靶子实例
    let n = 0; const I = this.inst, S = fr.S, men = fr.targets.filter(t => t.kind === 'man' && !t.hid && (t.alive || t.fall)); if (fr.game?.fallen?.length) men.push(...fr.game.fallen); { const q = fr.game?.gun; this.hot = q?.optic.dt && !fr.game.down && !fr.game.dead ? smooth(.6, 1, q.z) : 0; } this.crowd(men, S);
    for (const t of fr.targets) {
      if (t.kind === 'man') continue; const fade = shown(t); if (fade <= 0) continue; const near = Math.hypot(t.x - e[0], t.z - e[2]) < 20 * M, fl = t.alive ? Math.max(0, 1 - t.hitT / HITFX[S.hitFx].last) * glowOf(S) : glowOf(S) * 1.5, rim = near ? .95 : .55;
      for (let i = 0; i < t.n; i++) { const c = t.caps, a = i * 8, k = n++ * 12, ball = t.kind === 'ball'; I[k] = c[a]; I[k + 1] = c[a + 1]; I[k + 2] = c[a + 2]; I[k + 3] = c[a + 6]; I[k + 4] = c[a + 3]; I[k + 5] = c[a + 4]; I[k + 6] = c[a + 5]; I[k + 7] = ball ? 3 : c[a + 7]; I[k + 8] = fl; I[k + 9] = rim; I[k + 10] = t.yaw * DEG; I[k + 11] = fade; }
    }
    // 跳伞塔：地上的底座，顶上的气球
    const cap = (x, a, z, b, r, g) => { const k = n++ * 12; I[k] = I[k + 4] = x; I[k + 1] = a; I[k + 5] = b; I[k + 2] = I[k + 6] = z; I[k + 3] = r; I[k + 7] = g; I[k + 8] = 0; I[k + 9] = .1; I[k + 10] = 0; I[k + 11] = 1; };
    for (const [x, z] of (fr.game?.ropes || []).slice(0, 48)) { cap(x, 0, z, 12, 9, 2); cap(x, LIFT.top + 320, z, LIFT.top + 420, 300, 4); }
    if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.subarray(0, n * 12)); } if (this.Z) this.cast(n);
    // “极致”先画到大画布上，其余的直接画到屏幕上
    const st = this.F ? this.stage(this.w, this.h) : null, hd = !!st?.ok, Qw = hd ? this.QH : this.Q; gl.bindFramebuffer(gl.FRAMEBUFFER, hd ? st.fb : null); gl.viewport(0, 0, this.w, this.h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    // 地形与掩体
    this.light(this.L); gl.uniformMatrix4fv(this.L.u.uVP, false, this.VP); gl.uniform1f(this.L.u.uMode, 0); for (const m of [this.cover, this.near, this.land]) if (m) { gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
    if (n) { this.light(this.C); gl.uniformMatrix4fv(this.C.u.uVP, false, this.VP); gl.uniform3fv(this.C.u.uTint, rgb(S.tint)); gl.uniform1f(this.C.u.uMode, 0); gl.bindVertexArray(this.capVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.capN, n); }
    if (this.menN) { this.light(this.B); gl.uniformMatrix4fv(this.B.u.uVP, false, this.VP); gl.uniform1f(this.B.u.uMode, 0); const real = this.carry.pick(this, fr.hot); this.men3(this.B, rgb(S.tint)); if (real) this.carry.draw(this); }
    fr.stand?.draw(this); if (fr.game?.sack) gearDraw(this, fr.game);
    // 天空最后画：只有没被挡住的像素要算，高帧率时省下不少显卡时间
    const th = Math.tan(this.fov * DEG / 2), tw = th * this.asp; this.light(this.Y); gl.depthMask(false); gl.uniform3f(this.Y.u.uF, f[0] - r[0] * tw * this.shift, f[1] - r[1] * tw * this.shift, f[2] - r[2] * tw * this.shift); gl.uniform3f(this.Y.u.uR, r[0] * tw, r[1] * tw, r[2] * tw); gl.uniform3f(this.Y.u.uU, u[0] * th, u[1] * th, u[2] * th); gl.bindVertexArray(this.qVao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // 没有影子贴图的画质，把影子压平了贴在地上，用模板缓冲避免重叠处变黑
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    if (!this.Z) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); if (n) { gl.useProgram(this.C.p); gl.bindVertexArray(this.capVao); gl.uniform1f(this.C.u.uMode, 2); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.capN, n); } if (this.menN) { gl.useProgram(this.B.p); gl.uniform1f(this.B.u.uMode, 2); this.men3(this.B); } if (this.cover) { gl.useProgram(this.L.p); gl.uniform1f(this.L.u.uMode, 2); gl.bindVertexArray(this.cover.a); gl.drawArrays(gl.TRIANGLES, 0, this.cover.n); } gl.disable(gl.STENCIL_TEST); }
    // 墙脚的暗、地面距离标记、弹孔、粒子、弹道
    gl.polygonOffset(-2, -6); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); this.qp = Qw; gl.useProgram(Qw.p); gl.uniform1i(Qw.u.uT, 0); gl.uniformMatrix4fv(Qw.u.uVP, false, this.VP); if (this.shadeM) { gl.bindVertexArray(this.shadeM.a); gl.drawArrays(gl.TRIANGLES, 0, this.shadeM.n); }
    if (!fr.game?.map) for (const d of [10, 20, 30, 40, 50, 75, 100]) for (const s of [-1, 1]) { const t = d + 'm', h = 46 + d * .7, W = this.textW(t, h); let x = s * (210 + d * 3) - W / 2; const z = -d * M - 8; for (const ch of t) { const g = this.gly[ch], w = g[4] * h; this.quad(x, .5, z, x + w, .5, z, x + w, .5, z - h * 1.5, x, .5, z - h * 1.5, K.mark, K.mark[3], 0, g); x += w; } }
    // 地图上写在地上的字：A 点、B 点
    for (const [t, mx, mz, size, my] of fr.game?.map?.marks || []) { const h = size * M, X = mx * M, Z = -(mz + AR.at) * M, y = fr.game.floorAt(X, Z, my != null ? my * M : 1e6) + .5, W = this.textW(t, h), s = f[2] > 0 ? -1 : 1; let x = X - s * W / 2; for (const ch of t) { const g = this.gly[ch], w = g[4] * h * s; this.quad(x, y, Z + s * h / 2, x + w, y, Z + s * h / 2, x + w, y, Z - s * h / 2, x, y, Z - s * h / 2, K.mark, .5, 0, g); x += w; } }
    fr.fx.world(this, fr); this.flush(this.VP); gl.disable(gl.POLYGON_OFFSET_FILL);
    // 枪
    const mel = fr.vm?.mel, palm = !fr.vm?.show && fr.game?.sack?.busy && fr.vm.dr >= 1 && this.blade ? fr.vm.palm : null, wear = fr.vm?.show === 'hand', show = fr.vm?.show === 'heir' || wear, melee = mel && this.blade && (wear ? this.glove : show ? this.blade.item : fr.game && (mel.on || mel.grip));
    if (palm || melee || (fr.vm && this.gunMesh && !show && !(fr.game?.away && fr.vm.dr >= 1))) {
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); persp4(this.G, 50, this.asp, .5, 400, fr.shift || 0, fr.vm.show ? fr.vm.lift || 0 : 0); const k = this.V, q = this.gl3, N = K.L, T = this.IV; q[0] = k[0] * N[0] + k[4] * N[1] + k[8] * N[2]; q[1] = Math.abs(k[1] * N[0] + k[5] * N[1] + k[9] * N[2]) + .3; q[2] = k[2] * N[0] + k[6] * N[1] + k[10] * N[2] + .25; const ql = Math.hypot(...q); for (let i = 0; i < 3; i++) { q[i] /= ql; T[i] = r[i]; T[3 + i] = u[i]; T[6 + i] = -f[i]; }
      this.light(this.W, q); gl.uniformMatrix4fv(this.W.u.uVP, false, this.G); gl.uniformMatrix3fv(this.W.u.uIV, false, T);
      // 从手里拿着传家宝换成枪的那一眨眼，两样都画：一个往下收，一个往上来
      if (palm) { palm.draw(this, fr.vm); gl.enable(gl.BLEND); } else if (!melee || (mel.quit > 0 && !show)) { gl.bindVertexArray(this.gunMesh.a); for (const s of this.gunInfo.dual ? [1, -1] : [1]) { gl.uniformMatrix4fv(this.W.u.uM, false, fr.vm.matrix(this.M, this.gunInfo, s)); this.limbs(fr.vm); if (!fr.vm.show && !fr.vm.scoped) fr.vm.arms(this, this.M, s); } gl.enable(gl.BLEND);
      fr.vm.gauge(this, fr); fr.vm.flashes(this, fr); this.flush(this.G); gl.disable(gl.BLEND); }
      if (wear) mel.pair(this); else if (melee) { mel.draw(this, show); gl.enable(gl.BLEND); gl.depthMask(false); mel.after(this, 0, show); this.flush(this.G); gl.depthMask(true); } gl.enable(gl.BLEND);
    }
    // 屏幕层：准星和数字直接画在屏幕上，不受泛光影响
    if (hd) this.bloom(st); this.qp = this.Q; gl.useProgram(this.Q.p); gl.uniform1i(this.Q.u.uT, 0);
    gl.disable(gl.DEPTH_TEST); this.O.fill(0); this.O[0] = 2 / this.w; this.O[5] = -2 / this.h; this.O[10] = 1; this.O[12] = -1; this.O[13] = 1; this.O[15] = 1; if (fr.game) fr.fx.screen(this, fr); this.flush(this.O);
  }
}
// 看得见几成：刚出现时淡入，倒下以后躺一会儿再淡掉
// 靶子挨打那一下闪多亮。系统里选了“减少动态效果”的，减一半
const glowOf = S => HITFX[S.hitFx].glow * (calm.matches ? .5 : 1);
const shown = t => (t.gone ? 0 : t.alive ? Math.min(1, t.age / .12 + .2) : t.fall ? clamp((LIE.end - t.deadT) / (LIE.end - LIE.hold), 0, 1) : clamp(1 - t.deadT / .22, 0, 1));
const WHITE = [2 / 1024, 2 / 128, 6 / 1024, 6 / 128], WHITE3 = [1, 1, 1], BLACK = [0, 0, 0], OUTLINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// ── 手里的枪：位置、后坐动画、摆动 ──
const HIDE = 'hide', CYL = [.6, -.5];          // CYL 是转轮的中心和甩出来时绕着转的轴，离握把的高度
class Viewmodel {
  constructor() { this.p = { z: 0, r: 0, u: 0, s: 0 }; this.v = { z: 0, r: 0, u: 0, s: 0 }; this.L = { p: { z: 0, r: 0, u: 0, s: 0 }, v: { z: 0, r: 0, u: 0, s: 0 } }; this.side = 1; this.m = new Float32Array(16); this.sx = this.sy = 0; this.sp = this.dr = this.cr = 0; this.z = 0; this.fl = 9; this.show = null; this.bob = 0; this.t = 0; this.spin = 0; this.mv = this.land = this.slide = 0; this.mel = new Blade(); this.off = new Float64Array(6); this.was = new Float64Array(6); this.cyc = new Float64Array(6); this.cut = new Float64Array(6); this.cutT = 9; this.mode = ''; this.mixT = 9; this.lh = 1; this.wasU = -1; this.fresh = null; this.say = () => {}; this.palm = new Palm(); this.load = new Load(); this.load.say = (s, v) => this.say(s, v); this.reset(); }
  reset() { this.dip = this.wide = this.roll = this.lean = this.tilt = this.runT = this.over = this.jolt = this.joltV = 0; }
  // 被打中时画面往旁边歪一下再弹回来。只是侧倾，准星的位置不动
  hit(side, k) { this.joltV += side * k; }
  camera(dt, g, dyaw) {
    const p = g.pl, v = Math.hypot(p.vx, p.vz), go = (a, b, up, dn) => { const s = (a * b >= 0 && Math.abs(b) > Math.abs(a) ? up : dn) * dt; return a + clamp(b - a, -s, s); };          // 每秒最多变多少度：加大时 up，减小时 dn
    this.runT = p.sprinting ? this.runT + dt : 0; this.dip = clamp(this.dip + (!p.sprinting ? -dt / .15 : this.runT > .2 ? dt / .8 : 0), 0, 1); this.wide = eased(g.S, 'easyFov') || calmQ.matches ? 0 : clamp(this.wide + (p.sliding || p.mb ? dt : -dt) / .25, 0, 1); if (stillCam(g.S)) { this.dip = this.roll = this.lean = this.tilt = this.jolt = this.joltV = 0; return; }
    const side = p.sliding && v > 1 ? (p.vx * Math.cos(p.yaw * DEG) + p.vz * Math.sin(p.yaw * DEG)) / v * Math.min(1, v / 400) : 0; this.lean = go(this.lean, p.sprinting ? -2 * clamp(dyaw / 120, -1, 1) : 0, 2, p.sprinting ? 2 : 8); this.tilt = go(this.tilt, 15 * side, 5, p.sliding ? 2.5 : 15); for (let n = Math.ceil(dt / .004), h = dt / n; n-- > 0;) { this.joltV = (this.joltV - 300 * this.jolt * h) / (1 + 20 * h); this.jolt += this.joltV * h; } this.roll = this.lean + this.tilt + this.jolt + p.tip;
  }
  shot(w, z, rng) { const h = w.b * (w.pel ? w.pel.p.length : 1), k = clamp(.5 + h / 45, .6, 2.6) * lerp(1, .55, z); this.side = w.dual ? -this.side : 1; const v = this.side < 0 ? this.L.v : this.v; v.z += 26 * k; v.u += (w.pel || w.mode === 'semi' ? 95 : 34) * k * lerp(1, .35, z); v.r += (rng() - .5) * 150 * k * lerp(1, .5, z); v.s += (rng() - .5) * 12 * k * lerp(1, .3, z); this.fl = 0; this.spin = rng() * TAU; }
  update(dt, g, dyaw, dpitch) {
    for (const o of [this, this.L]) for (const [k, s, c] of [['z', 420, 26], ['u', 320, 22], ['r', 300, 20], ['s', 300, 22]]) { let n = Math.max(1, Math.ceil(dt / .004)); const h = dt / n; while (n--) { o.v[k] = (o.v[k] - s * o.p[k] * h) / (1 + c * h); o.p[k] += o.v[k] * h; } }
    this.t += dt; this.fl += dt; if (!g) return this.mel.update(dt, null, this); const q = g.gun, e = 1 - Math.exp(-dt * 14); this.z = q.z; const lim = v => clamp(v, -5, 5), still = this.still = !!eased(g.S, 'easyGun'); this.sx += ((still ? 0 : lim(-dyaw * .35)) - this.sx) * e; this.sy += ((still ? 0 : lim(dpitch * .3)) - this.sy) * e;
    this.sp += ((g.pl.sprinting ? 1 : 0) - this.sp) * (1 - Math.exp(-dt * 11)); this.load.update(dt, q, this.info?.hold ? this.info : null);
    this.camera(dt, g, dyaw); this.over += ((g.pl.mt && !g.pl.hands ? 1 : 0) - this.over) * (1 - Math.exp(-dt * 13)); this.dr = g.mel.t < (g.away ? MEL.dur : MEL.back) ? 1 : g.swapTo >= 0 || g.away || g.pl.hands || g.sack?.busy ? Math.min(1, this.dr + dt / (g.swapTo >= 0 ? clamp((q.w.hol ?? q.cls.hol) * q.stock * .75, .16, .32) : .16)) : q.state === 'draw' ? 1 - smooth(0, 1, q.t / q.dur) : Math.max(0, this.dr - dt * 6); this.hold(dt, g, q); { const c = q.w.cyc, u = c && BOLTS[q.w.id] && q.state === 'ready' && q.ammo > 0 ? (q.fireT - c[0]) / c[1] : -1; this.bt = u > 0 && u < 1 ? boltAt(u) : null; } this.bob = still ? 0 : g.pl.bob; this.mv = still ? 0 : clamp(Math.hypot(g.pl.vx, g.pl.vz) / 173, 0, 1.5) * (g.pl.ground && !g.pl.sliding ? 1 : .15); this.land = still ? 0 : g.pl.land; this.slide = g.pl.sliding ? 1 : 0; this.op = q.optic.id; this.palm.update(dt, g); this.mel.update(dt, g, this);
  }
  // 收枪、掏枪、两枪之间上膛：算出枪比端着的时候偏了多少、左手搭上来几成。中途改主意时，从当时的样子接着走
  hold(dt, g, q) {
    const kind = q.w.dual ? 'dual' : q.w.c, S = STOW[kind], K = DRAW[kind], u = q.t / q.dur, up = q.state === 'draw' && g.swapTo < 0 && !g.away && !g.sack?.busy && g.mel.t >= MEL.back && !g.pl.hands, O = this.off, W = this.was;
    if (up) this.fresh = q; else if (q !== this.fresh || q.state !== 'ready' || q.fireT < .05 || this.dr > 0) this.fresh = null; const mode = this.fresh ? 'up' : 'dn'; if (mode !== this.mode) { this.mode = mode; W.set(O); this.mixT = 0; }
    if (this.fresh) { along6(K, u, O, S); const k = u > 1 ? 1 - q.z : 1; for (let i = 0; i < 6; i++) O[i] *= k; for (const [at, s, v] of DRAW_CUE[kind]) if (this.wasU < at && u >= at) this.say(s, v); this.wasU = u; } else { const k = smooth(0, 1, this.dr); for (let i = 0; i < 6; i++) O[i] = S[i] * k; this.wasU = -1; }
    this.lh += clamp((this.fresh ? gripAt(K, u) : 1) - this.lh, -30 * dt, 14 * dt);
    this.mixT += dt; if (this.mixT < .08) { const k = smooth(0, .08, this.mixT); for (let i = 0; i < 6; i++) O[i] = lerp(W[i], O[i], k); }
    const C = PUMP[q.w.id], iv = C && 1 / rofOf(q.w, q.lvl), on = C && q.state === 'ready' && q.ammo > 0 && q.fireT < iv; if (on) { along6(C, q.fireT / iv, this.cyc); this.cut.set(this.cyc); this.cutT = 0; } else if (this.cutT < .18) { const k = 1 - smooth(0, .18, this.cutT += dt); for (let i = 0; i < 6; i++) this.cyc[i] = this.cut[i] * k; }          // 上膛上到一半去换弹、收枪：枪慢慢放平，不会一下跳回去
  }
  matrix(o, G, side = 1) {
    let x, y, z, a, b, c; const p = side < 0 ? this.L.p : this.p;                                  // a 左右转、b 抬头、c 侧倾（度）；side = −1 是左手那把
    if (this.show) {
      // 展示：侧身慢慢转，绕枪的中点旋转，长短枪都完整入画
      const t = this.t, mid = (G.muz[1] + G.back) / 2, len = G.muz[1] - G.back; a = 74 + Math.sin(t * .35) * 16; b = 4 + Math.sin(t * .6) * 1.6; c = 0; let D = Math.max(24, len * 1.16 / (.9326 * (this.fit || 1))); if (this.orbit) { a = this.orbit[0]; b = this.orbit[1]; D *= this.orbit[2]; } const A = a * DEG; x = -mid * Math.sin(A); y = .6 + Math.sin(t * .9) * .15 - mid * Math.sin(b * DEG); z = -D + mid * Math.cos(A); if (G.dual) { x += side * 1.2; y -= side * 2.6; z += side * 1.5 - 5; }
    }
    else {
      const k = G.dual ? 0 : smooth(0, 1, this.z), h = 1 - k, aim = G.dual ? smooth(0, 1, this.z) : 0, bob = this.mv * lerp(1, .12, k), s = this.sp * h * (1 - .82 * this.load.k), dz = G.eye;
      x = lerp(G.pistol ? 4.4 : 5.2, 0, k) + Math.sin(this.bob * Math.PI) * .32 * bob + this.sx * .055 * lerp(1, .35, k) + p.s * .02 - s * 3; y = lerp(G.pistol ? -5.2 : -6.5, -G.sh, k) - Math.abs(Math.cos(this.bob * Math.PI)) * .26 * bob + this.sy * .05 * lerp(1, .3, k) - this.land * 1.1 * lerp(1, .25, k) - s * 1.2 - this.over * 2.6;
      z = -lerp(G.pistol ? 20 : 17.5, dz, k) + p.z * lerp(1, .8, k); a = lerp(-3, 0, k) + this.sx * .5 * h - s * 34; b = lerp(1.2, this.op === 'iron' ? 0 : -3, k) + p.u * .055 + this.sy * .4 * h - s * 9; c = lerp(-1.5, 0, k) + p.r * .02 + s * 8 + this.slide * 9 * h + this.over * 16;
      { const D = this.off, C = this.cyc, E = this.load.O, w = 1 - .72 * k; x += D[0] + C[0] * w + E[0]; y += D[1] + C[1] * w + E[1]; z += D[2] + C[2] * w + E[2]; a += D[3] + C[3] * w + E[3]; b += D[4] + C[4] * w + E[4]; c += D[5] + C[5] * w + E[5]; }
      // 双持：按住瞄准键两把枪往中间收一点；左手那把是右手的镜像，只有惯性晃动两边同向
      if (G.dual) { x -= aim * 1.1; y += aim * .5; if (side < 0) { const w = this.sx * .055, q = this.sx * .5; x = -(x - w) + w; a = -(a - q) + q; c = -c; } }
      // 绕瞄准线抬头，开镜时准星不会跑偏
      const S = G.sh * k; const B = b * DEG; y += S - S * Math.cos(B); z -= S * Math.sin(B);
    }
    const A = -a * DEG, B = b * DEG, C = -c * DEG, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B), cc = Math.cos(C), sc = Math.sin(C);
    o[0] = ca * cc + sa * sb * sc; o[1] = cb * sc; o[2] = -sa * cc + ca * sb * sc; o[3] = 0; o[4] = -ca * sc + sa * sb * cc; o[5] = cb * cc; o[6] = sa * sc + ca * sb * cc; o[7] = 0; o[8] = sa * cb; o[9] = -sb; o[10] = ca * cb; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; if (side === this.side) this.m.set(o); this.info = G; return o;
  }
  // 狙击镜开好了：只画镜圈，枪身和手都不画，镜片里干干净净
  get scoped() { return !this.show && this.z > .8 && !!this.info?.part?.ring; }
  // 会动的零件这一刻挪到哪：null 是不动，HIDE 是不画。弹匣跟着换弹的左手走（在 load.js 里）；枪栓开一枪往后一下，空仓换弹时左手拉一下；杠杆上膛时往下扳；枪托开镜时往后收，不挡视线
  limb(k, G) {
    const L = this.Lm ||= new Float32Array(16), Q = this.load, set = (x, y, z, deg = 0, py = 0, pz = 0) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); L.fill(0); L[0] = L[15] = 1; L[5] = c; L[6] = s; L[9] = -s; L[10] = c; L[12] = x; L[13] = y + py - c * py + s * pz; L[14] = -z + pz - s * py - c * pz; return L; };
    // 狙击镜端在手里的时候小一圈，开镜时跟着凑到眼前长到原来的大小，不然没开镜的时候挡住半边屏幕
    if (k === 'tube' || k === 'ring') { if (k === 'tube' && !this.show && this.z > .6) return HIDE; const q = this.show ? .52 : lerp(.48, 1, smooth(.2, .8, this.z)); if (q > .999) return null; const [y, z] = G.rail; L.fill(0); L[0] = L[5] = L[10] = q; L[15] = 1; L[13] = (1 - q) * y; L[14] = -(1 - q) * z; return L; } if (k === 'mag' || k === 'prop' || k === 'brass') return this.show ? (k === 'mag' ? null : HIDE) : Q.on ? Q.part(k, L) : k === 'mag' ? null : HIDE;
    if (k === 'bolt' && BOLTS[G.id]) { const b = this.bt, B = BOLTS[G.id]; if (!b || b.up + b.out < .002) return null; const a = B.lift * b.up * DEG, c = Math.cos(a), s = Math.sin(a), [X, Y] = B.axis; L.fill(0); L[10] = L[15] = 1; L[0] = L[5] = c; L[1] = s; L[4] = -s; L[12] = X - c * X + s * Y; L[13] = Y - s * X - c * Y; L[14] = B.back * b.out; return L; }
    if (k === 'bolt') { const d = Math.max(this.fl < .07 ? 1 - this.fl / .07 : 0, Q.d.bolt); return d > .01 ? set(0, 0, -1.7 * d) : null; }
    if (k === 'lever') { const d = Math.max(clamp(this.cyc[4] / 13, 0, 1), Q.d.lever); return d > .01 ? set(0, 0, 0, 46 * d, -1, -2.4) : null; }
    if (k === 'cyl') { const a = -60 * (1 - smooth(0, .16, this.fl)) + (Q.on ? Q.d.spin : 0), b = 82 * Q.d.open; if (Math.abs(a) < .01 && b < .01) return null; const c = Math.cos(a * DEG), s = Math.sin(a * DEG), C = Math.cos(b * DEG), S = Math.sin(b * DEG), y = CYL[0], q = CYL[1]; L.fill(0); L[10] = L[15] = 1; L[0] = C * c - S * s; L[1] = S * c + C * s; L[4] = -L[1]; L[5] = L[0]; L[12] = -S * (y - q) - L[4] * y; L[13] = q + C * (y - q) - L[5] * y; return L; }
    if (k === 'stock') { const d = this.show ? 0 : smooth(.1, .9, this.z); return d > .01 ? set(0, -1.6 * d, -5.5 * d) : null; }
    const m = G.motion?.[k]; if (!m) return null; const t = this.t, [x, y, z] = m.at || [0, 0, 0]; if (m.type === 'float') return set(0, Math.sin(t * TAU * (m.speed ?? .5)) * (m.amount ?? .2), 0); if (m.type !== 'spin') return null;
    const a = t * (m.speed ?? 90) * DEG, c = Math.cos(a), s = Math.sin(a), Z = -z; L.fill(0); L[15] = 1; if (m.axis === 'x') { L[0] = 1; L[5] = L[10] = c; L[6] = s; L[9] = -s; } else if (m.axis === 'y') { L[5] = 1; L[0] = L[10] = c; L[2] = -s; L[8] = s; } else { L[10] = 1; L[0] = L[5] = c; L[1] = s; L[4] = -s; } L[12] = x - L[0] * x - L[4] * y - L[8] * Z; L[13] = y - L[1] * x - L[5] * y - L[9] * Z; L[14] = Z - L[2] * x - L[6] * y - L[10] * Z; return L;
  }
  // 拿枪的手：跟着枪走，手肘在屏幕外面。双持时左手就是右手的镜像；M 已经是那把枪的位置
  arms(R, M, side) {
    const H = this.hands ||= [new Hand(), new Hand()], h = this.info.hold, L = [], F = this.Mf ||= new Float32Array(16), go = (i, m, q, e) => { L.push(H[i].set(m, q.G, q.pose, e)); }; F.set(M); F[0] = -F[0]; F[1] = -F[1]; F[2] = -F[2];
    let hr = h.r; const b = side > 0 && this.bt, B = b && b.go > 0 && BOLTS[this.info.id]; if (B) { const a = B.lift * b.up * DEG, c = Math.cos(a), s = Math.sin(a), dx = B.knob[0] - B.axis[0], dy = B.knob[1] - B.axis[1], K = [B.axis[0] + dx * c - dy * s + B.hand[0], B.axis[1] + dx * s + dy * c + B.hand[1], -(B.knob[2] - B.back * b.out + B.hand[2])], G = [...h.r.G], arc = Math.sin(Math.PI * smooth(.06, 1, b.go)) * 1.8; const go = smooth(.16, 1, b.go), off = [arc * .9, arc * -.1, arc * 1.1]; for (let i = 0; i < 3; i++) G[i * 4 + 3] = lerp(G[i * 4 + 3], K[i], go) + off[i]; hr = { ...h.r, G, pose: mixPose(mixPose(mixPose(h.r.pose, LOOSE, smooth(0, .2, b.go)), CLAW, smooth(.35, .7, b.go)), FIST, smooth(.8, 1, b.go) * .85) }; }          // 拉枪栓的时候右手先松开握把，再跟着圆球走
    if (side < 0) go(1, F, h.r, flipX(ELBOW_LOW)); else { { const u = h.r.g.yaw > 0 ? 1 : clamp(Math.max(this.off[4] + this.cyc[4], -this.off[5] * .6) / 8, 0, 1); go(0, M, hr, ELBOW_LOW.map((v, i) => lerp(v, ELBOW_WIDE[i], u))); }          // 枪口抬起来、枪往左倒的时候，枪托会压过来，手肘要往外让
      // 左手：平时托着护木；换弹时跟着 load.js 走，做完或者被打断了，从当时的地方滑回来
      { const e = ELBOW_FORE, Q = this.load, k = Q.k, u = 1 - this.lh; let l = h.l; if (l && u > 0) { const G = [...l.G]; for (let i = 0; i < 3; i++) G[i * 4 + 3] += REACH[i] * u; l = { G, pose: mixPose(l.pose, OPEN, Math.min(1, u * 2.5)) }; } if (Q.hand && Q.gone < 1) l = l || Q.on ? Q.on ? Q.hand : Q.mix(Q.hand, l, smooth(0, 1, Q.gone)) : null; if (l) go(1, F, l, [lerp(e[0], -10, k), lerp(e[1], -17, k), lerp(e[2], 3, k)]); } } const gl = R.gl, a = R.blade?.arm; if (a) { gl.bindVertexArray(a.a); for (const q of L) { gl.uniformMatrix4fv(R.W.u.uM, false, q.S); gl.drawArrays(gl.TRIANGLES, 0, a.n); } } R.hands(L); gl.bindVertexArray(R.gunMesh.a);
  }
  // 瞄具上的弹药数字：一格一格画在枪的坐标里，跟着枪走。剩四分之一以下变红
  gauge(R, fr) {
    const N = this.info.num, q = fr.game?.gun; if (!N || !q || this.show) return; const m = this.m, [x0, y0, z0, s] = N, t = String(q.ammo), W = t.length * 4 - 1, c = q.ammo <= q.magMax / 4 ? [1, .36, .28] : [1, .85, .65], at = (x, y) => [m[0] * x + m[4] * y + m[8] * -z0 + m[12], m[1] * x + m[5] * y + m[9] * -z0 + m[13], m[2] * x + m[6] * y + m[10] * -z0 + m[14]];
    [...t].forEach((d, i) => { const D = DIGIT35[+d]; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (D[r * 3 + k] === '#') { const x = x0 + (i * 4 + k - W / 2) * s, y = y0 + (2.5 - r) * s, e = s * .04; R.quad(...at(x - e, y - s - e), ...at(x + s + e, y - s - e), ...at(x + s + e, y + e), ...at(x - e, y + e), c, .95, 0); } });
  }
  flashes(R, fr) {
    if (this.show || this.fl > .045 || !fr.S.flash || this.scoped) return; const m = this.m, G = this.info, y = G.muz[0], z = -G.muz[1] - 1, X = m[4] * y + m[8] * z + m[12], Y = m[5] * y + m[9] * z + m[13], Z = m[6] * y + m[10] * z + m[14], a = (1 - this.fl / .045) * fr.S.flash * lerp(1, .5, this.z), E = G.flash, c = E || [1, .82, .5], s = 5.2, w3 = E ? E.map(v => lerp(v, 1, .45)) : [1, .9, .66];
    R.quad(X - s, Y - s, Z, X + s, Y - s, Z, X + s, Y + s, Z, X - s, Y + s, Z, c, a * .55, 1, R.dot); for (let i = 0; i < 3; i++) { const t = this.spin + i * 2.09, l = 4.6, w = .55, dx = Math.cos(t), dy = Math.sin(t); R.quad(X - dy * w, Y + dx * w, Z, X + dx * l, Y + dy * l, Z, X + dx * l, Y + dy * l, Z, X + dy * w, Y - dx * w, Z, w3, a * .8, 1); }
  }
}

// ── 特效：粒子、弹孔、弹道、伤害数字、准星、命中标记 ──
const JET = hex('#ffb066'), ROPE = hex('#23262a');
class Fx {
  constructor() { this.parts = Array.from({ length: 260 }, () => ({ l: 0 })); this.pi = 0; this.decals = []; this.ease = new Ease(); this.reset(); this.rng = Math.random; }
  reset() { this.ease.reset(); for (const p of this.parts) p.l = 0; this.decals.length = 0; this.nums = []; this.stack = new Map(); this.hit = { t: 9, c: WHITE3, k: 0 }; this.hurts = []; this.recPath = null; this.mb = null; this.rush = this.eS = this.eR = this.crack = this.beatT = 0; this.side = [0, 0, 0, 0]; this.hex = []; this.shard = []; this.rings = []; this.blasts = []; this.booms = []; }
  burst(x, y, z, n, sp, c, size, life, add, g = 500, dir) { for (let i = 0; i < n; i++) { const p = this.parts[this.pi = (this.pi + 1) % this.parts.length], a = this.rng() * TAU, u = this.rng() * 2 - 1, s = Math.sqrt(1 - u * u), v = sp * (.35 + this.rng()); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * s * v + (dir ? dir[0] * sp : 0); p.vy = Math.abs(u) * v * .8 + (dir ? dir[1] * sp : 0); p.vz = Math.sin(a) * s * v + (dir ? dir[2] * sp : 0); p.l = p.m = life * (.6 + this.rng() * .6); p.s = size * (.6 + this.rng() * .8); p.c = c; p.add = add; p.g = g; p.kind = 0; } }
  // 神话皮肤的击倒特效。粒子的 kind：1 是方块，2 是羽毛，飘着往下落；rings 是一圈光，半径从 a 变到 b，flat 是贴着地
  finish(k, x, y, z) {
    const add = (n, f) => { for (let i = 0; i < n; i++) { const p = this.parts[this.pi = (this.pi + 1) % this.parts.length]; Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, g: 0, add: 1, s: 3, kind: 0, spin: this.rng() * TAU }, f(this.rng() * TAU, this.rng(), i)); p.m = p.l; } }, ring = (a, b, t, c, w, flat) => this.rings.push({ x, y: flat ? .8 : y, z, a, b, t: 0, m: t, c: rgb(c), w, flat }), some = L => rgb(L[Math.floor(this.rng() * L.length)]);
    if (k === 'feather') { add(22, (a, r) => ({ vx: Math.cos(a) * (40 + 90 * r), vy: 60 + 90 * r, vz: Math.sin(a) * (40 + 90 * r), g: 150, l: 1.1 + r * .6, s: 5 + r * 3, c: some(['#d3d7da', '#8d949b', '#b4281e', '#f4f1ec']), add: 0, kind: 2 })); this.burst(x, y, z, 14, 190, rgb('#ff5a36'), 2.4, .4, 1, 200); }
    else if (k === 'void') { add(34, (a, r, i) => { const e = Math.acos(2 * this.rng() - 1), R = 58 + r * 30, u = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)], T = .34; return { x: x + u[0] * R, y: Math.max(2, y + u[1] * R), z: z + u[2] * R, vx: -u[0] * R / T, vy: -u[1] * R / T, vz: -u[2] * R / T, l: T, s: 2.8 + r * 2.4, c: rgb(i % 3 ? '#7a3cff' : '#38b6ff'), add: .25 }; }); ring(80, 6, .34, '#8a4dff', 3.4); ring(8, 62, .5, '#38b6ff', 1.8); }
    else if (k === 'bomb') { ring(6, 70, .32, '#ffa22e', 5); ring(10, 110, .5, '#ff6a1c', 2.6, true); this.burst(x, y, z, 34, 380, rgb('#ffb347'), 3, .5, 1, 420); add(12, (a, r) => ({ vx: Math.cos(a) * 40 * r, vy: 34 + 40 * r, vz: Math.sin(a) * 40 * r, g: -10, l: .9 + r * .5, s: 11 + r * 8, c: rgb('#4a453f'), add: 0 })); }
    else if (k === 'water') { add(40, (a, r) => ({ vx: Math.cos(a) * (30 + 120 * r), vy: 190 + 190 * this.rng(), vz: Math.sin(a) * (30 + 120 * r), g: 780, l: .75, s: 2.4 + r * 2.6, c: some(['#5fcfff', '#1f8dff', '#e2fbff']), add: .3 })); ring(6, 78, .7, '#4fc4ff', 2.8, true); ring(2, 46, .9, '#c8f4ff', 1.8, true); }
    // 余烬：脚下一圈火光，火星一边往上飘一边变小，几片烧红的鳞转着落下来
    else if (k === 'ember') { ring(8, 88, .45, '#ff8a2a', 4, true); add(30, (a, r) => ({ x: x + Math.cos(a) * 15 * r, z: z + Math.sin(a) * 15 * r, vx: Math.cos(a) * 36 * r, vy: 70 + 190 * this.rng(), vz: Math.sin(a) * 36 * r, g: -60, l: .45 + r * .6, s: 5 - r * 2.6, c: some(['#ffe08a', '#ff9a2e', '#ff5418']) })); add(10, (a, r) => ({ vx: Math.cos(a) * 64, vy: 90 + 60 * r, vz: Math.sin(a) * 64, g: 130, l: 1.2, s: 4.5 + r * 2, c: some(['#c8321f', '#8e1c1c', '#ffb347']), add: 0, kind: 2 })); }
    else if (k === 'pixel') add(34, (a, r) => { const e = this.rng() * 2 - 1, q = Math.sqrt(1 - e * e), v = 70 + 190 * r; return { vx: Math.cos(a) * q * v, vy: e * v + 60, vz: Math.sin(a) * q * v, g: 130, l: .6 + r * .4, s: 2 + Math.floor(r * 3), c: some(['#3fe0d0', '#ff6f61', '#ffffff', '#1d2c3a']), add: 0, kind: 1 }; });
    else { add(26, (a, r) => ({ vx: Math.cos(a) * 46 * r, vy: 60 + 130 * r, vz: Math.sin(a) * 46 * r, g: -40, l: .8 + r * .6, s: 1.8 + r * 1.8, c: some(['#ffd772', '#fff2c4', '#ffb938']) })); add(9, (a, r) => ({ vx: Math.cos(a) * 70, vy: 70 + 40 * r, vz: Math.sin(a) * 70, g: 130, l: 1.3, s: 6 + r * 2, c: rgb('#ffd772'), kind: 2 })); this.rings.push({ x, y: 0, z, t: 0, m: .7, beam: y + 110, c: rgb('#ffc93c') }); }
  }
  event(e, g, S) {
    if (e.k === 'fin' || e.k === 'rise') { this.nums = []; this.stack.clear(); this.hit.t = 9; this.blasts = []; this.hurts = []; for (const p of this.parts) p.l = 0; }
    if (gearFx(this, e, g, S)) return;
    if (e.k === 'strike') { if (S.particles) { this.burst(e.x, e.y, e.z, e.id === 'crush' ? 30 : 46, 330, rgb('#ff5a3c'), 2.6, .6, 1, 420); this.burst(e.x, e.y - 34, e.z, 26, 170, rgb(LOOK[S.scene].dust), 5, .6, 0, 260); } return; }
    if ((e.k === 'shot' && e.to) || e.k === 'zap') { let a = e.a; const b = e.to || e.b; if (!a) { const p = g.pl, y = g.view.yaw, d = dirOf(y, g.view.pitch, []), q = 4.4 * (1 - e.ads), low = this.scopedBy ? 36 * Math.tan(g.gun.fov * DEG / 2) : 4.2 * (1 - .55 * e.ads); a = [p.x + Math.cos(y * DEG) * q + d[0] * 30, p.y + p.eye - low + d[1] * 30, p.z + Math.sin(y * DEG) * q + d[2] * 30]; } this.blasts.push({ t: 0, a, b }); if (S.particles) this.burst(b[0], b[1], b[2], 20, 300, ZAP[1], 2.2, .34, 1, 380); return; }
    if (e.k === 'hit') {
      const col = rgb(e.head ? HEAD : tierHex(e.tier)); Object.assign(this.hit, { t: 0, c: e.kill ? rgb('#ff4b3a') : e.broke ? rgb(tierHex(e.tier)) : col, kill: e.kill, head: e.head, broke: e.broke, x: e.d > 0 });
      if (e.d > 0) { const last = this.nums.at(-1); if (last && last.id === e.id && last.o === e.t) { last.v += e.d; last.h ||= e.head; if (e.tier < 0) last.r = -1; } else this.nums.push({ id: e.id, o: e.t, v: e.d, h: e.head, r: e.tier, t: 0, x: e.x, y: e.y, z: e.z, sx: 14 + this.rng() * 26, sy: -8 - this.rng() * 22 }); if (this.nums.length > 60) this.nums.shift();
        const s = this.stack.get(e.t); if (s && s.t < 1.1 && !s.k) { s.v += e.d; s.t = 0; s.h = e.head; s.r = e.tier; s.k = e.kill; s.b = 0; } else this.stack.set(e.t, { v: e.d, t: 0, h: e.head, r: e.tier, k: e.kill, b: 0 }); }
      if (S.particles) { this.burst(e.x, e.y, e.z, 4, 120, col, 1.5, .22, 1, 300); if (e.broke) this.burst(e.x, e.y, e.z, 22, 260, rgb(tierHex(e.tier)), 2.4, .45, 1, 420); if (e.kill) { const y = e.t.kind === 'man' ? e.t.y + 44 * e.t.size : e.t.y, k = !e.mel && WORN[g.gun.w.id]?.effects.kill; if (k && k !== 'none') this.finish(k, e.t.x, y, e.t.z); else this.burst(e.t.x, y, e.t.z, 26, 210, rgb(S.tint), 3, .5, 0, 380); } }
    } else if (e.k === 'wall') { const b = e.b, n = !b ? 1 : 0; if (this.decals.length > 90) this.decals.shift(); let nx = 0, ny = 1, nz = 0; if (b) { ny = 0; const d = [Math.abs(e.x - b[0]), Math.abs(e.x - b[3]), Math.abs(e.z - b[2]), Math.abs(e.z - b[5]), Math.abs(e.y - b[4])], i = d.indexOf(Math.min(...d)); nx = i === 0 ? -1 : i === 1 ? 1 : 0; nz = i === 2 ? -1 : i === 3 ? 1 : 0; ny = i === 4 ? 1 : 0; } this.decals.push({ x: e.x, y: e.y, z: e.z, nx, ny, nz, t: 0 }); if (S.particles) this.burst(e.x + nx * 2, e.y + ny * 2, e.z + nz * 2, 4, 70, rgb(n ? LOOK[S.scene].dust : '#cfc8ba'), 3, .35, 0, 220, [nx * .6, ny * .6, nz * .6]); }
    else if (e.k === 'hurt') {
      // 同一个人连着打中，只留一条，越打越亮
      const h = this.hurts.find(h => h.from === e.from); if (h) { h.x = e.x; h.z = e.z; h.t = 0; h.k = Math.min(1, h.k + .22); } else this.hurts.push({ from: e.from, x: e.x, z: e.z, t: 0, k: .78 });
      // 屏幕边缘：打在护甲上是护甲的颜色，打在身上是红的；从哪边打来，哪边亮
      const a = (e.yaw - g.view.yaw) * DEG, s = Math.sin(a), c = Math.cos(a), w = [c, s, -c, -s].map(v => .3 + .7 * Math.max(0, v)); this.side = this.side.map((v, i) => Math.max(v * .5, w[i])); if (e.flesh) this.eR = Math.min(1, Math.max(.4, this.eR) + .3); else this.eS = Math.min(1, Math.max(.4, this.eS) + .3); this.tier = e.tier;
      if (!e.flesh || e.broke) for (let i = 0; i < (e.broke ? 16 : 4); i++) { const k = this.rng(), q = [0, 1, 2, 3].reduce((m, j) => (w[j] * this.rng() > m[1] ? [j, w[j] * this.rng()] : m), [0, 0])[0], d = .02 + this.rng() * .1; this.hex.push({ x: q === 1 ? 1 - d * .6 : q === 3 ? d * .6 : k, y: q === 0 ? d : q === 2 ? 1 - d : k, s: .6 + this.rng() * .8, t: 0 }); } if (this.hex.length > 40) this.hex.splice(0, this.hex.length - 40);
      if (e.broke) { this.crack = .7; this.shard = Array.from({ length: 30 }, () => ({ a: this.rng() * TAU, r: .62 + this.rng() * .3, v: .35 + this.rng() * .7, s: 10 + this.rng() * 26, w: (this.rng() - .5) * 9, o: this.rng() * TAU })); }
    } else if (e.k === 'die') { this.hurts.length = 0; this.eR = 1; this.eS = 0; }
    else if (e.k === 'kick') { this.mb = { k: e.ok ? 'ok' : e.early ? 'early' : 'bad', t: 0, d: e.early || 0, wall: true }; const p = g.pl; if (!e.early && S.particles) this.burst(p.x, p.y + 8, p.z, 16, 130, rgb('#cfc8ba'), 4.5, .45, 0, 260); }
    else if (e.k === 'climb') { if (this.mb?.wall) this.mb = null; } else if (e.k === 'sg') { if (e.ok) { this.mb = { k: 'ok', t: 0 }; this.rush = .6; } else if (e.why === 'early') this.mb = { k: 'early', t: 0, d: e.by }; } else if (e.k === 'grab') this.mb = null; else if (e.k === 'arm') this.mb = { k: 'ok', t: -1 }; else if (e.k === 'mb') { if (e.ok) { this.mb = { k: 'ok', t: 0 }; this.rush = .6; if (S.particles) this.burst(g.pl.x, g.pl.y + 6, g.pl.z, 14, 150, rgb('#e9eef1'), 4, .4, 1, 60); } else this.mb = { k: e.by > 0 ? 'early' : 'late', t: 0, d: Math.max(0, e.by) }; }
    else if (e.k === 'pad' && S.particles) this.burst(e.x, 4, e.z, 12, 160, rgb(LOOK[S.scene].dust), 5, .5, 0, 300);
  }
  update(dt, g) {
    if (g) { this.ease.update(dt, g); auraStep(this, dt, g); if (g.sack) gearStep(this, dt, g); } if (g && g.S.particles) for (const t of g.targets) if (t.alive && t.fly && t.g.ai !== 'tower' && t.stage === 1) { t.puff = (t.puff || 0) + dt; for (; t.puff > .03; t.puff -= .03) this.burst(t.x, t.y + 30 * t.size, t.z, 1, 55, JET, 5.5, .4, 1, 0, [0, -3.4, 0]); }
    // 护甲没了、血不多时的心跳
    if (g?.S.hurtFx && g.pl.sh <= 0 && g.pl.hp <= 45 && g.pl.got > 0) { const b = Math.floor(this.beatT); this.beatT += dt * 1.15; if (Math.floor(this.beatT) !== b) App.sfx.fx('heart', 'hit', .8, 0, false); } else this.beatT = .8;
    this.rings = this.rings.filter(r => (r.t += dt) < r.m); for (const p of this.parts) if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; if (p.kind === 2) { const k = Math.exp(-dt * 3.2); p.vx *= k; p.vz *= k; p.vy = Math.max(p.vy * Math.exp(-dt * 1.6), -34); p.spin += dt * (2 + p.s * .3); p.x += Math.sin(p.spin * 1.7) * 16 * dt; } p.x += p.vx * dt; p.y = Math.max(.5, p.y + p.vy * dt); p.z += p.vz * dt; }
    this.blasts = this.blasts.filter(z => (z.t += dt) < .2); this.nums = this.nums.filter(n => (n.t += dt) < .75); for (const [k, s] of this.stack) { s.t += dt; s.b += dt; if (s.t > 1.5) this.stack.delete(k); } this.hit.t += dt; this.hurts = this.hurts.filter(h => (h.t += dt) < 1.1); this.hex = this.hex.filter(h => (h.t += dt) < .4); this.rush = Math.max(0, this.rush - dt); this.crack = Math.max(0, this.crack - dt); this.eS *= Math.exp(-dt / .16); this.eR *= Math.exp(-dt / .3); if (this.mb && this.mb.t >= 0 && (this.mb.t += dt) > 1) this.mb = null; this.decals = this.decals.filter(d => (d.t += dt) < 12);
  }
  world(R, fr) {
    const { r, u, e } = R;
    for (const d of this.decals) { const s = 2.1, a = .75 * clamp((12 - d.t) / 2, 0, 1), o = .3; if (d.ny > .5) R.quad(d.x - s, d.y + o, d.z + s, d.x + s, d.y + o, d.z + s, d.x + s, d.y + o, d.z - s, d.x - s, d.y + o, d.z - s, DARK, a, 0, R.dot); else { const tx = d.nz, tz = -d.nx, x = d.x + d.nx * o, z = d.z + d.nz * o; R.quad(x - tx * s, d.y - s, z - tz * s, x + tx * s, d.y - s, z + tz * s, x + tx * s, d.y + s, z + tz * s, x - tx * s, d.y + s, z - tz * s, DARK, a, 0, R.dot); } }
    for (const q of this.rings) this.halo(R, q);
    for (const p of this.parts) if (p.l > 0) { const a = clamp(p.l / p.m * 1.6, 0, 1) * (p.add ? .95 : .7); if (p.kind) { this.flake(R, p, a / (p.add ? 1 : .7)); continue; } const s = p.s * (p.add ? 1 : 1.6 - p.l / p.m * .6); R.quad(p.x - (r[0] + u[0]) * s, p.y - (r[1] + u[1]) * s, p.z - (r[2] + u[2]) * s, p.x + (r[0] - u[0]) * s, p.y + (r[1] - u[1]) * s, p.z + (r[2] - u[2]) * s, p.x + (r[0] + u[0]) * s, p.y + (r[1] + u[1]) * s, p.z + (r[2] + u[2]) * s, p.x - (r[0] - u[0]) * s, p.y - (r[1] - u[1]) * s, p.z - (r[2] - u[2]) * s, p.c, a, p.add, R.dot); }
    if (fr.S.particles && R.q > 0 && R.look.amb && !calm.matches) this.drift(R); const g = fr.game; if (!g) return;
    // 跳伞塔的绳子；大招升空拖出来的两条尾迹，越往下越淡
    for (const [x, z] of g.ropes) this.beam(R, x, z, 2, LIFT.top + 40, 1.1, ROPE, .85, .85, 1, 0);
    for (const t of g.targets) if (t.alive && t.fly && t.g.ai === 'valk') { const y = t.y + 34 * t.size, L = Math.min(y - t.ay, 40 + t.vy * .7), q = 5.5 * t.size; for (const s of [-1, 1]) this.beam(R, t.x + r[0] * s * q, t.z + r[2] * s * q, y - L, y, 2.6, JET, 0, .8, 6, 1); }
    if (g.sack) gearGlow(R, g, this); auraDraw(R, g); if (g.down) (g.down.win ? finishDraw : omenDraw)(R, g); const z = g.gun.z, f = R.f, mx = 4.4 * (1 - z), my = -4.2 * (1 - .55 * z);
    this.scopedBy = !!g.gun.optic.far && z > .8; this.zaps(R, g, mx, my); for (const s of g.shots) if (!s.w.beam) this.tracer(R, s, r[0] * mx + u[0] * my, r[1] * mx + u[1] * my, r[2] * mx + u[2] * my, rgb(WORN[s.w.id]?.effects.tracer || AMMO[s.w.am].c), 30, z); for (const s of g.eshots) this.tracer(R, s, 0, 0, 0, s.ally ? LEFT : ENEMY, 0, 0);
  }
  // 方块和羽毛：不是圆点，有自己的朝向。羽毛是一头尖的长片，翻着落
  flake(R, p, a) {
    const { r, u } = R, c = Math.cos(p.spin), s = Math.sin(p.spin), L = p.s * (p.kind === 2 ? 1.5 : 1), W = p.kind === 2 ? p.s * .42 * (.35 + .65 * Math.abs(Math.cos(p.spin * 1.3))) : L, X = [0, 1, 2].map(i => (r[i] * c + u[i] * s) * L), Y = [0, 1, 2].map(i => (u[i] * c - r[i] * s) * W), at = (m, n) => [p.x + X[0] * m + Y[0] * n, p.y + X[1] * m + Y[1] * n, p.z + X[2] * m + Y[2] * n];
    if (p.kind === 1) return R.quad(...at(-1, -1), ...at(1, -1), ...at(1, 1), ...at(-1, 1), p.c, a, p.add); R.quad(...at(-1, -.1), ...at(.1, -1), ...at(.1, 1), ...at(-1, .1), p.c, a, p.add); R.quad(...at(.1, -1), ...at(1, -.15), ...at(1, .15), ...at(.1, 1), p.c, a, p.add);
  }
  // 一圈光：正对镜头，或者贴着地。beam 是一根往上的光柱
  halo(R, q) {
    const k = q.t / q.m, a = (1 - k) ** 1.4; if (q.beam) { const y = q.beam * (.4 + .6 * k); this.beam(R, q.x, q.z, 0, y, 17 * (1 - k * .7), q.c, a * .75, a * .14, 6, .25); this.beam(R, q.x, q.z, 0, y, 5, WHITE3, a * .8, 0, 6, .4); return; }
    const e = 1 - (1 - k) ** 2, m = lerp(q.a, q.b, e), w = q.w * (1 - k * .5), U = q.flat ? [1, 0, 0] : R.r, V = q.flat ? [0, 0, 1] : R.u, N = 30, at = (i, r) => { const t = i / N * TAU, c = Math.cos(t) * r, s = Math.sin(t) * r; return [q.x + U[0] * c + V[0] * s, Math.max(.6, q.y + U[1] * c + V[1] * s), q.z + U[2] * c + V[2] * s]; };
    for (let i = 0; i < N; i++) R.quad(...at(i, m - w), ...at(i + 1, m - w), ...at(i + 1, m + w), ...at(i, m + w), q.c, a * .95, .25);
  }
  // 空中飘的雪、花瓣和灰尘：每一片在一个跟着人走的方盒子里循环，走到哪都有。离得太近和太远的都淡掉，不挡准星
  drift(R) {
    const [c, n, s, w] = R.look.amb, { e, r, u } = R, B = 640, t = performance.now() / 1000, col = rgb(c), f = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, at = (v, o) => o + (((v - o) % B) + B) % B - B / 2;
    for (let i = 0; i < n; i++) { const k = .6 + f(i, 5) * .8, x = at(f(i, 1) * B + w[0] * t * k + Math.sin(t * .7 + i) * 16, e[0]), y = at(f(i, 2) * B + w[1] * t * k + Math.sin(t * .9 + i * 2.1) * 9, e[1] + 120), z = at(f(i, 3) * B + w[2] * t * k + Math.cos(t * .6 + i) * 16, e[2]); if (y < .5) continue; const d = Math.hypot(x - e[0], y - e[1], z - e[2]), a = clamp((d - 60) / 90, 0, 1) * clamp((310 - d) / 90, 0, 1) * .62; if (a > .02) { const q = s * k; R.quad(x - (r[0] + u[0]) * q, y - (r[1] + u[1]) * q, z - (r[2] + u[2]) * q, x + (r[0] - u[0]) * q, y + (r[1] - u[1]) * q, z + (r[2] - u[2]) * q, x + (r[0] + u[0]) * q, y + (r[1] + u[1]) * q, z + (r[2] + u[2]) * q, x - (r[0] - u[0]) * q, y - (r[1] - u[1]) * q, z - (r[2] - u[2]) * q, col, a, 0, R.dot); } }
  }
  // 竖直的一条光带，总是正对镜头。a0、a1 是下端和上端的不透明度，n 是分几段画
  beam(R, x, z, y0, y1, w, c, a0, a1, n, add) {
    const e = R.e, dx = x - e[0], dz = z - e[2], d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, W = y => Math.max(w, Math.hypot(d, y - e[1]) * .0011);
    for (let i = 0; i < n; i++) { const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n), p = W(a), q = W(b); R.quad(x - nx * p, a, z - nz * p, x + nx * p, a, z + nz * p, x + nx * q, b, z + nz * q, x - nx * q, b, z - nz * q, c, lerp(a0, a1, (i + .5) / n), add); }
  }
  // 滋崩的激光：一根亮线从枪口连到打中的地方，外面一层红光。线有多粗按屏幕上几个像素算，开多大的镜都一样细
  ray(R, A, B, px, c, a, add) {
    const e = R.e, q = B.map((v, i) => v - A[i]), v = B.map((x, i) => x - e[i]), n = [q[1] * v[2] - q[2] * v[1], q[2] * v[0] - q[0] * v[2], q[0] * v[1] - q[1] * v[0]], l = Math.hypot(...n) || 1, W = P => px * Math.max(4, Math.hypot(P[0] - e[0], P[1] - e[1], P[2] - e[2])) / R.pxDeg / 2 / l, a0 = W(A), b0 = W(B); R.quad(A[0] - n[0] * a0, A[1] - n[1] * a0, A[2] - n[2] * a0, B[0] - n[0] * b0, B[1] - n[1] * b0, B[2] - n[2] * b0, B[0] + n[0] * b0, B[1] + n[1] * b0, B[2] + n[2] * b0, A[0] + n[0] * a0, A[1] + n[1] * a0, A[2] + n[2] * a0, c, a, add);
  }
  zaps(R, g, mx, my) {
    const { r, u, f, e } = R, k = R.h / 1080, t = performance.now() / 1000, spot = (P, px, c, a) => { const w = px * k * Math.hypot(P[0] - e[0], P[1] - e[1], P[2] - e[2]) / R.pxDeg; R.quad(P[0] - (r[0] + u[0]) * w, P[1] - (r[1] + u[1]) * w, P[2] - (r[2] + u[2]) * w, P[0] + (r[0] - u[0]) * w, P[1] + (r[1] - u[1]) * w, P[2] + (r[2] - u[2]) * w, P[0] + (r[0] + u[0]) * w, P[1] + (r[1] + u[1]) * w, P[2] + (r[2] + u[2]) * w, P[0] - (r[0] - u[0]) * w, P[1] - (r[1] - u[1]) * w, P[2] - (r[2] - u[2]) * w, c, a, 1, R.dot); };
    const line = (A, B, w, a, C = ZAP) => { this.ray(R, A, B, 26 * w * k, C[0], .3 * a, 1); this.ray(R, A, B, 9 * w * k, C[1], .8 * a, .6); this.ray(R, A, B, 3.4 * w * k, C[2], a, .4); spot(B, 26 * w, C[0], .7 * a); spot(B, 9 * w, C[2], a); };
    const gun = g.gun, B = gun?.w.beam; if (B && gun.bm >= 0 && !g.away) { const [ox, oy] = g.waver(gun), S = g.sees(g.view.yaw + ox, g.view.pitch + oy), n = calm.matches ? 1 : 1 + .22 * Math.sin(t * 160) + .12 * Math.sin(t * 97), low = this.scopedBy ? -36 * Math.tan(R.fov * DEG / 2) : my, A = [0, 1, 2].map(i => e[i] + r[i] * mx + u[i] * low + f[i] * 30), P = [0, 1, 2].map(i => e[i] + S.d[i] * S.l * .999); line(A, P, .55 + .55 * gun.bm / B.t * n, .95); }
    for (const q of g.net ? g.targets.concat(g.mates || []) : []) if (q.alive && q.zapAt >= 0) { const w = WEAPONS[q.wid]; if (!w?.beam || g.now - q.zapAt > w.beam.t) continue; const J = q.rig.J, F = q.rig.F, l = 20 * q.gunL, S = g.stare(q); line([J[48] + F[6] * l, J[49] + F[7] * l + 2, J[50] + F[8] * l], S.slice(0, 3), .8, .9); }
    for (const z of this.blasts) { const a = 1 - z.t / .2; if (a > 0) line(z.a, z.b, 2.6 * a + .4, a); }
  }
  tracer(R, s, ox, oy, oz, c, skip, z) {
    const e = R.e, dx = s.x - s.sx, dy = s.y - s.sy, dz = s.z - s.sz, L = Math.hypot(dx, dy, dz); if (L < skip + 4) return; const t1 = 1, t0 = Math.max(skip / L, 1 - 330 / L), k0 = 1 - Math.min(1, t0 * L / 700), k1 = 1 - Math.min(1, L / 700);
    const ax = s.sx + dx * t0 + ox * k0, ay = s.sy + dy * t0 + oy * k0, az = s.sz + dz * t0 + oz * k0, bx = s.x + ox * k1, by = s.y + oy * k1, bz = s.z + oz * k1, vx = bx - e[0], vy = by - e[1], vz = bz - e[2], qx = bx - ax, qy = by - ay, qz = bz - az; let nx = qy * vz - qz * vy, ny = qz * vx - qx * vz, nz = qx * vy - qy * vx; const l = Math.hypot(nx, ny, nz) || 1, d1 = Math.hypot(vx, vy, vz), d0 = Math.hypot(ax - e[0], ay - e[1], az - e[2]), w0 = Math.max(.16, d0 * .0011), w1 = Math.max(.3, d1 * .0016), a = lerp(.75, .5, z); nx /= l; ny /= l; nz /= l;
    R.quad(ax - nx * w0, ay - ny * w0, az - nz * w0, bx - nx * w1, by - ny * w1, bz - nz * w1, bx + nx * w1, by + ny * w1, bz + nz * w1, ax + nx * w0, ay + ny * w0, az + nz * w0, c, a, 1);
  }
  // 准星、命中、伤害数字。坐标是物理像素，k 是界面缩放
  screen(R, fr) {
    if (fr.game.down?.win) return; const g = fr.game, S = fr.S, k = fr.k, cx = R.w * (.5 + R.shift / 2), cy = R.h / 2, q = g.gun, z = q.w.dual ? 0 : q.z, px = R.pxDeg, col = rgb(S.cross), ref = rgb(S.reticle), T = d => Math.tan(d * DEG) * px; if (S.easy && !g.down) this.ease.draw(R, S, k, cx, cy, smooth(.72, 1, z));
    // 血条：被打中后显示几秒，最后一秒慢慢变淡；对战里只亮一秒多
    for (const t of g.targets) if (t.alive && t.reveal > 0) { const p = R.project(t.x, (t.kind === 'man' ? t.y + (78 - 25 * t.crouch) * t.size * t.b.h : t.y + t.r + 6), t.z); if (!p) continue; const w = clamp(4200 / p[2] * 9 * (R.h / 1080), 34 * k, 92 * k), h = Math.max(2 * k, w * .065), a = clamp(t.reveal / (g.net ? .3 : 1), 0, 1) * .95, x = p[0] - w / 2, y = p[1] - h * 2.6; if (t.shMax) { const n = Math.round(t.shMax / 25), c = rgb(SHIELDS[t.shIdx].c); for (let i = 0; i < n; i++) { const s = clamp((t.sh - i * 25) / 25, 0, 1), W = w / n; R.rect(x + i * W + .5, y - h * 1.35, W - 1, h, BLACK, a * .55); if (s) R.rect(x + i * W + .5, y - h * 1.35, (W - 1) * s, h, c, a); } } R.rect(x, y, w, h, BLACK, a * .55); R.rect(x, y, w * clamp(t.hp / t.hpMax, 0, 1), h, WHITE3, a); }
    // 辅助瞄准范围
    if (S.showAA && g.aa.t && g.aa.w > .004) {
      const a = g.aa, t = a.t, feet = g.feet(t), H = g.tall(t), dx = t.x - g.pl.x, dz = t.z - g.pl.z, d = Math.hypot(dx, dz), G9 = aidOf(S, fr.kb ? true : App.tp ? 'tp' : false).ring;          // 最里面一圈会减速，第二圈会跟着目标走，最外面淡的那圈很弱
      for (const [q, w, o, tall] of G9.k ? [[1, 1.6, .85, 1], [1 + G9.a / a.R, 1.4, .7, 1], [1 + G9.k / a.R, 1, .3, 1.6]] : [[1, 1.6, .85, 1]]) { const rx = -dz / d * a.R * q, rz = dx / d * a.R * q, v = a.R * .5 * tall, c = q === 1 && a.c > .15 ? rgb('#ffc83d') : a.on && (q > 1 || a.e < 1) ? rgb('#5fe08a') : WHITE3, P = []; for (const [s, y] of [[-1, feet - v], [1, feet - v], [1, feet + H + v], [-1, feet + H + v]]) { const p = R.project(t.x + rx * s, y, t.z + rz * s); if (!p) break; P.push([p[0], p[1]]); } if (P.length === 4) for (let i = 0; i < 4; i++) { const p = P[i], n = P[(i + 1) % 4], b = P[(i + 3) % 4]; R.line(p[0], p[1], lerp(p[0], n[0], .22), lerp(p[1], n[1], .22), w * k, c, o); R.line(p[0], p[1], lerp(p[0], b[0], .22), lerp(p[1], b[1], .22), w * k, c, o); } }
    }
    // 腰射准星：张开程度就是真实扩散
    const hip = 1 - smooth(.35, .8, z), eg = R.look.edge || .35;
    if (hip > 0 && !g.dead && !g.down && g.swapTo < 0 && !g.away && g.mel.t >= MEL.dur && !(g.pl.mt && S.mb !== 'off' && S.mbUi < 2)) {          // 翻的时候正中画的是 MB 的圆圈，不和准星叠在一起
      const a = hip * (g.pl.sprinting ? .3 : .95);
      const u = !(S.csKind && S.csPel) && (q.pellets || (z > .35 && q.w.shat)); if (u) { const m = u.s / 512 * (q.w.dual ? lerp(1, u.ads, q.z) : 1); for (const p of u.p) R.disc(cx + p[0] * m * px, cy - p[1] * m * px, 3.4 * k, BLACK, a * Math.max(.5, eg)); for (const p of u.p) R.disc(cx + p[0] * m * px, cy - p[1] * m * px, 2.6 * k, col, a); }
      else drawCross(R, cx, cy, S, T(q.spread(g.pl) / 2), k, a, eg);
    }
    // 狙击镜旁边写着离准星指着的东西多远；能调倍率的写着现在是几倍
    if (z > .85 && q.optic.far && !g.down && !g.dead) { const U = Math.min(R.h, R.w * .75) / 1080, a = smooth(.85, 1, z) * .95, s = clamp(32 * U, 16 * k, 34 * k), n = g.sees(g.view.yaw, g.view.pitch), m = n.l / M; R.label(n.hit ? (m < 10 ? m.toFixed(1) : String(Math.round(m))) + 'm' : '--', cx + 196 * U, cy + 38 * U, s, WHITE3, a, 0); if (q.optic.x) R.label(q.optic.x + '×', cx - 246 * U, cy + 38 * U, s, WHITE3, a, 0); }
    // 开镜分划：画在屏幕正中，就是子弹去的地方；下方刻度是 75 / 100 米的真实下坠
    const ads = smooth(.72, 1, z);
    if (ads > 0) {
      const a = ads, w = Math.max(1, 1.5 * k); drawReticle(R, q.optic.id, cx, cy, S, k, Math.min(R.h, R.w * .75) / 1080, a, [[75, 9], [100, 6]].map(([m, l]) => [T(dropDeg(q, m)), l * k]).filter(([y]) => y > 5 * k && y < R.h * .3));
      if (q.choke > 0 && q.choke < 1) { const s = lerp(26, 9, q.choke) * k; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) R.line(cx + x * s, cy + y * s, cx + x * (s + 6 * k), cy + y * (s + 6 * k), w * 1.3, ref, a); } else if (q.w.pel) { const u = q.w.pel, m = u.s / 512 * (u.ads || 1) * lerp(1, .15, q.choke); for (const p of u.p) R.disc(cx + p[0] * m * px, cy - p[1] * m * px, 2 * k, ref, a * .7); }
    }
    // 压枪引导：红箭头指着接下来该推的方向，和准星之间留出空当
    if (fr.pull && g.swapTo < 0 && !g.away) {
      const [dx, up, l] = fr.pull, dy = -up, s = 30 * k, n = clamp(12 + l * 14, 16, 36) * k, x = cx + dx * s, y = cy + dy * s, X = x + dx * n, Y = y + dy * n, h = 9 * k, a = g.recoil.since < .3 ? .95 : .6;
      for (const [w, c, b] of [[6 * k, BLACK, a * .45], [3 * k, rgb('#ff4a36'), a]]) { R.line(x, y, X, Y, w, c, b); for (const m of [-.8, .8]) R.line(X, Y, X - (dx - dy * m) * h, Y - (dy + dx * m) * h, w, c, b); }
    }
    // 横移压枪：准星两边的箭头，亮的那边就是该走的方向；快换边的时候，另一边先淡淡地亮起来；换弹时的白箭头是走回中间
    const b = fr.sway; if (b?.L && g.swapTo < 0 && !g.away) {
      const way = (d, a, c = d > 0 ? LEFT : RIGHT) => { for (const j of [0, 1]) { const x = cx - d * (185 + 16 * j) * k, X = x - d * 11 * k, H = 15 * k; for (const [w, e, A] of [[8 * k, BLACK, a * .5], [4.4 * k, c, a]]) { R.line(x, cy - H, X, cy, w, e, A); R.line(X, cy, x, cy + H, w, e, A); } } };
      if (q.reloading) { if (b.back) way(b.back, .75, WHITE3); } else { way(b.dir, b.live ? .95 : .6); if (b.live && b.next && b.in < .3) way(b.next, .7 * (1 - b.in / .3)); }
    }
    // 命中标记
    drawHit(R, cx, cy, this.hit, HITFX[fr.S.hitFx], k);
    // 伤害数字
    if (S.dmgNum === 0 || S.dmgNum === 2) for (const [t, s] of this.stack) { const p = R.project(t.x, t.kind === 'man' ? t.y + 58 * t.size : t.y, t.z); if (!p) continue; const a = clamp((1.5 - s.t) / .35, 0, 1), sz = (30 + 9 * Math.max(0, 1 - s.b / .09)) * k * HITFX[S.hitFx].num, off = clamp(26 * t.size * px / p[2], 16 * k, 130 * k); R.label(String(s.v), p[0] + off, p[1], sz, rgb(s.h ? HEAD : tierHex(s.r)), a, 0); }
    if (S.dmgNum === 1 || S.dmgNum === 2) for (const n of this.nums) { const p = R.project(n.x, n.y, n.z); if (!p) continue; const e = 1 - (1 - n.t / .75) ** 3; R.label(String(n.v), p[0] + (n.sx + e * 20) * k * (S.dmgNum === 2 ? -1 : 1), p[1] + (n.sy - e * 46) * k, (n.h ? 27 : 23) * k * HITFX[S.hitFx].num, rgb(n.h ? HEAD : tierHex(n.r)), clamp((.75 - n.t) / .3, 0, 1)); }
    this.timing(R, g, S, cx, cy, k); this.wound(R, g, S, cx, cy, k);
  }
  // MB 的时机：两边的括号往圆圈收，碰到圆圈就可以按了。按对了圆圈变绿，按早了变红、停在那里。
  // 蹬墙跳也用它：括号是离墙还有多远，圆圈的颜色是碰到墙时高度合不合适（只在“蹬墙跳”训练里画）
  timing(R, g, S, cx, cy, k) {
    if (S.mbUi === 2) return; const M0 = this.mb, tech = g.sc.tech, mb = S.mb !== 'off' || tech === 'sg', left = mb ? g.pulling : -1, near = !M0 && !(left > 0) && (g.sc.score === 'wb' || tech === 'fat') ? g.closing : null, W = MANTLE.win, r = 9 * k, w = 2.2 * k, far = q => r + 290 * k * Math.max(0, q - W); if (M0 && !M0.wall && !mb) return; let c = WHITE3, a = 0, d = -1, fill = 0, ok = false, go = MB_GO;
    if (M0) { a = 1 - smooth(.45, 1, Math.max(0, M0.t)); if (M0.k === 'ok') { c = MB_OK; ok = true; fill = 1; } else { c = MB_BAD; if (M0.k === 'early') d = Math.min(far(M0.d + W), 150 * k); } } else if (left > 0 && left < .5) { a = Math.min(1, (.5 - left) / .06); if (left > W) d = far(left); else fill = .85; } else if (near) { a = Math.min(1, (.5 - near.left) / .08); c = go = near.zone === 1 ? WB_GO : WB_NO; if (near.left > .015) d = far(near.left + W); else fill = .9; } else return;
    const ring = (r, w, c, a) => R.arc(cx, cy, r, 0, 360, w, c, a, 20); ring(r, w + 2.4 * k, BLACK, a * .4); if (fill) R.disc(cx, cy, r * 1.25, ok ? c : go, a * fill); ring(r, w, ok || !fill ? c : go, a);
    if (d >= 0) for (const s of [-1, 1]) { const b = 14 * k, x = cx + s * (d - b + w), m = s > 0 ? 0 : 180; R.arc(x, cy, b, m - 58, m + 58, w + 2.4 * k, BLACK, a * .4, 8); R.arc(x, cy, b, m - 58, m + 58, w, c, a, 8); }
    if (ok) for (const s of [-1, 1]) R.line(cx, cy - 3.6 * k, cx + s * 4.6 * k, cy + 1.6 * k, 2.2 * k, WHITE3, a); else if (M0) R.disc(cx, cy, 3 * k, c, a);
  }
  // 被打中：四周的光、护甲的六边形、碎片、方向
  wound(R, g, S, cx, cy, k) {
    const W = R.w, H = R.h, p = g.pl, f = [0, .5, 1][S.hurtFx], still = calm.matches;
    if (this.rush > 0) { const u = this.rush / .6; for (let i = 0; i < 26; i++) { const q = i * 2.39996 + (i % 5) * .3, z = ((i * .618 + (1 - u) * 1.9) % 1), r0 = Math.hypot(W, H) * (.25 + z * .26), l = (34 + 80 * z) * k, x = Math.cos(q), y = Math.sin(q); R.line(cx + x * r0, cy + y * r0, cx + x * (r0 + l), cy + y * (r0 + l), 2.2 * k, WHITE3, .6 * u * Math.sin(Math.PI * z)); } }
    if (f) {
      const sc = rgb(SHIELDS[this.tier || 0].c), ring = v => [v, v, v, v]; if (this.eS > .01) R.glow(this.side.map(v => v * this.eS * .8 * f), sc); if (this.eR > .01) R.glow(this.side.map(v => (.25 + .75 * v) * this.eR * .85 * f), HURT);
      // 护甲没了、血也不多：红边跟着心跳一明一暗
      if (p.sh <= 0 && p.hp <= 45 && g.sc.groups.some(q => q.fire)) { const b = still ? .5 : .5 + .5 * Math.sin(this.beatT * TAU); R.glow(ring((.3 + .25 * b) * f), HURT); }
      for (const h of this.hex) { const a = (1 - h.t / .4) * .8 * f, r = 24 * h.s * k * (1 + h.t * .5), x = h.x * W, y = h.y * H; for (let i = 0; i < 6; i++) { const q = i * 60 * DEG, e = q + 60 * DEG; R.line(x + Math.cos(q) * r, y + Math.sin(q) * r, x + Math.cos(e) * r, y + Math.sin(e) * r, 2 * k, sc, a); } }
      if (this.crack > 0) { const u = 1 - this.crack / .7, D = Math.hypot(W, H) / 2; if (u < .3) R.glow(ring((1 - u / .3) * .8 * f), mix3(sc, WHITE3, .55)); for (const q of this.shard) { const r = D * (q.r + (still ? 0 : u * q.v * .5)), x = cx + Math.cos(q.a) * r, y = cy + Math.sin(q.a) * r, o = q.o + q.w * u, s = q.s * k * (1 - u * .4), a = (1 - u) ** 1.4 * .9 * f; R.tri(x + Math.cos(o) * s, y + Math.sin(o) * s, x + Math.cos(o + 2.2) * s * .7, y + Math.sin(o + 2.2) * s * .7, x + Math.cos(o + 3.9) * s * .55, y + Math.sin(o + 3.9) * s * .55, mix3(sc, WHITE3, .4), a); } }
    }
    // 方向：准星外面一圈，对着开枪的人
    for (const u of this.hurts) {
      const q = Math.atan2(u.x - p.x, -(u.z - p.z)) / DEG - g.view.yaw - 90, A = (1 - (u.t / 1.1) ** 2) * u.k, r = (126 + 10 * Math.max(0, 1 - u.t / .1)) * k, h = 17 * k, c = Math.cos(q * DEG), s = Math.sin(q * DEG), X = cx + c * (r + 13 * k), Y = cy + s * (r + 13 * k);
      R.arc(cx, cy, r, q - 21, q + 21, 11 * k, BLACK, A * .5, 10); R.arc(cx, cy, r, q - 19, q + 19, 7 * k, HURT, A, 10); R.tri(X + c * 9 * k, Y + s * 9 * k, X - s * h * .6, Y + c * h * .6, X + s * h * .6, Y - c * h * .6, HURT, A);
    }
  }
}
const HURT = rgb('#ff2f26'), MB_OK = rgb('#22c2a0'), MB_BAD = rgb('#ff3d4c'), MB_GO = rgb('#ffe9a8'), WB_GO = rgb('#7dffb0'), WB_NO = rgb('#ffb14a');
const ZAP = [rgb('#ff2a12'), rgb('#ff7a2c'), rgb('#fff1d8')], DARK = [.09, .07, .06], ENEMY = [1, .42, .3], LEFT = rgb('#5ab0ff'), RIGHT = rgb('#ffcf33');          // 左蓝右黄，和节奏条一样
// 在 m 米处，子弹比准星低多少度
const dropDeg = (g, m) => { const D = g.cls.zero * M, G = MOVE.g * (g.w.g ?? g.cls.g), v = g.w.v, d = m * M, up = Math.atan(.5 * G * (D / v) ** 2 / D); return (Math.atan(.5 * G * (d / v) ** 2 / d) - up) / DEG; };
