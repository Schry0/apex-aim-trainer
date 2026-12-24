// ───────────────────────── 场景：地形、建筑、天空和光 ─────────────────────────
// 只换样子：场地大小、边界、靶子和箱子都一样，所以成绩能放在一起比。东西都是用代码拼出来的，没有用任何游戏素材。
// LOOK 里的颜色都是线性的光：sun 太阳光，sky 从上面来的天光，gnd 从地面反上来的光，fog 是 [多远开始变淡, 变得多急, 亮度, 最多盖住多少]。
// box 是箱子的三种颜色，mark 是地上的距离数字，dust 是打在地上溅起来的灰，amb 是空中飘的东西 [颜色, 个数, 大小, 往哪飘]，edge 是准星黑边的深浅（地面越亮越要深）
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const LOOK = {
  canyon: { L: unit([.52, .56, .50]), sun: [2.25, 1.72, 1.16], sky: [.30, .39, .54], gnd: [.30, .20, .13], fog: [15500, 1.35, 1, 1], box: ['#d8d2c4', '#41464b', '#c7362b'], mark: [1, .97, .9, .5], dust: '#d8b48c', amb: ['#ffe2b4', 26, .8, [16, 3, 6]], edge: .5 },
  snow: { L: unit([-.50, .52, .46]), sun: [1.50, 1.46, 1.42], sky: [.38, .50, .72], gnd: [.34, .40, .50], fog: [9500, 1.2, 1, .96], box: ['#c65a2e', '#2d3237', '#f2f2ee'], mark: [.16, .24, .36, .62], dust: '#eef4fa', amb: ['#ffffff', 130, 1.15, [26, -62, 18]], edge: .82 },
  isle: { L: unit([.42, .74, .36]), sun: [1.72, 1.55, 1.28], sky: [.34, .46, .64], gnd: [.27, .28, .26], fog: [21000, 1.3, 1, .95], box: ['#f1eee6', '#3c6f86', '#e0a23a'], mark: [.12, .30, .36, .5], dust: '#e9efe2', amb: ['#ffb7cb', 34, 1.5, [30, -26, 12]], edge: .82 },
  city: { L: unit([-.34, .72, -.42]), sun: [.52, .62, .98], sky: [.17, .18, .34], gnd: [.20, .11, .24], fog: [7800, 1.15, 1, .92], box: ['#8791a8', '#2b303d', '#23d3e8'], mark: [.55, .9, 1, .55], dust: '#8f96a8', amb: null, pop: .5 },
  lab: { L: unit([.34, .84, .42]), sun: [1.05, 1.05, 1.06], sky: [.52, .56, .62], gnd: [.38, .40, .43], fog: [16000, 1.5, 1, .9], box: ['#e8ebee', '#4a525c', '#f08a24'], mark: [.92, .97, 1, .55], dust: '#d9dee4', amb: null, pop: .3, edge: .6 },
};
// 天空：skyb 是底色，远处的雾也用它，要算得快；sky 是真正画天空时用的，多了云、星星这些。d 是看出去的方向，uL 是太阳（夜里是月亮）的方向
const SKYGL = {
  canyon: `vec3 skyb(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(vec3(.94,.66,.42),vec3(.36,.52,.70),smoothstep(-.02,.17,t));c=mix(c,vec3(.075,.215,.46),smoothstep(.10,.75,t));float s=max(dot(d,uL),0.);return c+vec3(1.,.60,.26)*(pow(s,5.)*.16+pow(s,42.)*.42);}
vec3 sky(vec3 d){vec3 c=skyb(d);float s=max(dot(d,uL),0.);c+=vec3(12.,9.,5.5)*smoothstep(.99935,.9996,s);if(d.y>.012){vec2 p=d.xz/(d.y+.13);float w=ns(p*vec2(.55,1.5)+3.)*.55+ns(p*vec2(1.5,4.1))*.29+ns(p*vec2(4.,9.7))*.16,k=smoothstep(.50,.80,w)*smoothstep(.012,.16,d.y);
float e=ns((p+uL.xz*.35)*vec2(.55,1.5)+3.);c=mix(c,mix(vec3(1.10,.84,.62),vec3(.62,.56,.62),smoothstep(.42,.8,e))+vec3(1.,.55,.25)*pow(s,10.)*.8,k*.72);}return c;}`,
  snow: `vec3 skyb(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(vec3(.68,.76,.86),vec3(.34,.50,.74),smoothstep(-.02,.24,t));c=mix(c,vec3(.10,.23,.48),smoothstep(.16,.9,t));float s=max(dot(d,uL),0.);return c+vec3(1.,.90,.74)*(pow(s,7.)*.13+pow(s,90.)*.35);}
vec3 sky(vec3 d){vec3 c=skyb(d);float s=max(dot(d,uL),0.);c+=vec3(11.,10.,8.6)*smoothstep(.9994,.99964,s);if(d.y>.01){vec2 p=d.xz/(d.y+.16);float w=ns(p*vec2(.8,1.1))*.5+ns(p*2.3+5.)*.3+ns(p*5.7)*.2;c=mix(c,vec3(.90,.94,1.),smoothstep(.40,.86,w)*.6*smoothstep(.01,.18,d.y));
float a=ns(vec2(d.x*2.6+d.z*1.1,1.7))*.5+ns(vec2(d.x*6.-d.z*2.,4.))*.18,b=(1.-smoothstep(0.,.10,abs(d.y-.34-a*.34)))*smoothstep(.1,.5,-d.z);c+=vec3(.12,.85,.62)*b*b*.17;}return c;}`,
  isle: `vec3 skyb(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(vec3(.80,.90,.98),vec3(.32,.58,.88),smoothstep(-.05,.30,t));c=mix(c,vec3(.075,.26,.62),smoothstep(.2,.95,t));float s=max(dot(d,uL),0.);return c+vec3(1.,.86,.62)*(pow(s,6.)*.14+pow(s,80.)*.4);}
vec3 sky(vec3 d){vec3 c=skyb(d);float s=max(dot(d,uL),0.);c+=vec3(12.,11.,8.6)*smoothstep(.9994,.99964,s);if(d.y>.0){vec2 p=d.xz/(d.y+.20);float w=ns(p*.9+8.)*.5+ns(p*2.1)*.27+ns(p*4.7)*.15+ns(p*10.)*.08,k=smoothstep(.50,.70,w);float e=ns((p+uL.xz*.3)*.9+8.);c=mix(c,mix(vec3(1.12,1.08,1.02),vec3(.66,.74,.88),smoothstep(.45,.85,e)),k*.85*smoothstep(0.,.14,d.y));}return c;}`,
  city: `vec3 skyb(vec3 d){float t=clamp(d.y,0.,1.);vec3 c=mix(vec3(.175,.070,.200),vec3(.040,.034,.115),smoothstep(-.02,.28,t));c=mix(c,vec3(.006,.009,.036),smoothstep(.2,.9,t));return c+vec3(.10,.03,.10)*pow(1.-t,9.);}
vec3 sky(vec3 d){vec3 c=skyb(d);if(d.y>.04){vec2 p=d.xz/(d.y+.35)*90.,i=floor(p),f=fract(p)-.5;float r=h2(i);c+=vec3(.75,.85,1.)*step(.965,r)*smoothstep(.30*fract(r*71.),0.,length(f+vec2(fract(r*37.)-.5,fract(r*53.)-.5)*.5))*smoothstep(.04,.35,d.y)*1.3;}
float s=dot(d,uL);c+=vec3(.75,.85,1.1)*(smoothstep(.9988,.99905,s)*(1.6-.7*ns(d.xz*60.))+pow(max(s,0.),70.)*.10);vec2 q=d.xz/(max(d.y,0.)+.2);c=mix(c,vec3(.135,.070,.170),smoothstep(.45,.85,ns(q*1.3)*.6+ns(q*3.3)*.4)*.55*smoothstep(0.,.1,d.y));return c;}`,
  lab: `vec3 skyb(vec3 d){float t=clamp(d.y,0.,1.);return mix(vec3(.50,.55,.61),vec3(.16,.23,.32),smoothstep(-.02,.70,t));}
vec3 sky(vec3 d){vec3 c=skyb(d);float a=atan(d.x,-d.z)*7.6394,e=asin(clamp(d.y,-1.,1.))*7.6394;vec2 g=abs(fract(vec2(a,e)-.5)-.5)/max(fwidth(vec2(a,e)),1e-5);return c+.05*(1.-smoothstep(.4,1.4,min(g.x,g.y)))*(1.-smoothstep(.6,1.35,d.y*1.3));}`,
};
// 地面和岩石。p 是世界坐标；改 c（颜色）、h（高低，用来算凹凸）、g（光滑）、e（自己发的光）。Q 是画质 0 到 3，w 是十米格子线的深浅
const DIRTGL = {
  canyon: `void dirt(vec3 p,float w,inout vec3 c,inout float h,inout float g,inout vec3 e){float a=ns(p.xz*.0062)*.6+nl(p.xz,.031)*.4;c*=mix(vec3(.74,.70,.68),vec3(1.10,1.06,1.0),a);
#if Q>0
 float b=nl(p.xz,.19),r=nl(p.xz+a*40.,vec2(.016,.060));c*=.90+.20*b;h+=r*2.6+b*.7;float s=smoothstep(.62,.86,nl(p.xz+170.,.034)*.7+nl(p.xz,.11)*.3);c=mix(c,c*vec3(.66,.60,.56),s*.7);
#endif
#if Q>1
 float k=nl(p.xz,.50),z=smoothstep(.70,.80,k);c=mix(c,vec3(.30,.19,.125)*(.7+.6*nl(p.xz,1.4)),z*.6);h+=k*1.1+nl(p.xz,1.7)*.2;
#endif
 c=mix(c,c*1.28+.02,w*.8);g=.12;}`,
  snow: `void dirt(vec3 p,float w,inout vec3 c,inout float h,inout float g,inout vec3 e){float a=ns(p.xz*.0055)*.6+nl(p.xz,.024)*.4;c*=mix(vec3(.62,.70,.82),vec3(.86,.88,.92),smoothstep(.2,.75,a));g=.30;
#if Q>0
 float b=nl(p.xz+a*50.,vec2(.030,.085));h+=b*3.2+nl(p.xz,.24)*.6;float i=smoothstep(.70,.80,ns(p.xz*.0125+31.));c=mix(c,vec3(.25,.42,.55)*(.86+.28*nl(p.xz,.09)),i*.85);g=mix(g,.86,i);h*=1.-i*.9;
#endif
#if Q>1
 float n=(1.-smoothstep(60.,700.,length(p-uEye)));h+=nl(p.xz,1.3)*.3;vec2 q=floor(p.xz*.9);float r=h2(q);e+=vec3(.9,.95,1.)*step(.992,r)*n*pow(max(0.,sin(r*900.+dot(normalize(uEye-p),vec3(37.,61.,43.)))),14.)*.9;
#endif
 c=mix(c,vec3(.20,.38,.55),w*.55);}`,
  isle: `void dirt(vec3 p,float w,inout vec3 c,inout float h,inout float g,inout vec3 e){vec2 u=p.xz/118.11,i=floor(u),f=abs(fract(u)-.5);float t=max(f.x,f.y),j=smoothstep(.485-fwidth(u.x)*.7,.495,t),r=h2(i),x=abs(p.x);
 float l=smoothstep(866.,868.,x)*(1.-smoothstep(1260.,1262.,x));vec3 s=c*mix(vec3(.42,.49,.53),vec3(.64,.63,.60),step(.30,r))*(.93+.14*fract(r*9.));
#if Q>0
 s*=.93+.12*nl(p.xz,.12)+.06*nl(p.xz,.5);h+=(1.-j)*.9;
#endif
 s=mix(s,s*.55,j*.8);float a=ns(p.xz*.020)*.6+nl(p.xz,.11)*.4;vec3 k=mix(vec3(.075,.170,.045),vec3(.17,.30,.075),a);
#if Q>1
 float b=nl(p.xz,vec2(1.5,1.1))*.6+nl(p.xz,3.1)*.4;k*=.55+.9*b;h+=l*b*2.;
#endif
 c=mix(s,k,l);g=mix(.50,.10,l);float o=(1.-smoothstep(2.,4.,abs(x-867.)))+(1.-smoothstep(2.,4.,abs(x-1261.)))+(1.-smoothstep(1.5,3.,abs(x-420.)));c=mix(c,vec3(.10,.27,.33),clamp(o,0.,1.)*.9);c=mix(c,vec3(.10,.34,.40),w*(1.-l)*.6);}`,
  city: `void dirt(vec3 p,float w,inout vec3 c,inout float h,inout float g,inout vec3 e){float a=ns(p.xz*.0085)*.6+nl(p.xz,.041)*.4,k=smoothstep(.36,.62,a);c*=.72+.5*a;
#if Q>0
 c*=.80+.4*nl(p.xz,.55);h+=nl(p.xz,.62)*(1.-k)*.4;
#endif
 g=mix(.55,.97,k);c=mix(c,c*.55,k);vec2 u=p.xz/196.85,f=abs(fract(u)-.5);float j=smoothstep(.492-fwidth(u.x)*.6,.497,max(f.x,f.y));c*=1.-.35*j;float x=abs(p.x),d=1.-smoothstep(2.2,4.2+fwidth(x),abs(x-900.));vec3 q=p.x>0.?vec3(.95,.10,.52):vec3(.04,.66,.92);e+=q*d*1.05+q*.045*exp(-abs(x-900.)/90.);e+=vec3(.10,.42,.60)*w*.30;}`,
  lab: `void dirt(vec3 p,float w,inout vec3 c,inout float h,inout float g,inout vec3 e){vec2 u=p.xz/39.37,f=abs(fract(u-.5)-.5)/max(fwidth(u),.0004);float d=length(p-uEye),j=(1.-smoothstep(.5,1.6,min(f.x,f.y)))*(1.-smoothstep(300.,2600.,d));c*=1.-.16*j;c=mix(c,vec3(.75,.86,.95),w*.72);g=.55;
#if Q>0
 c*=.97+.06*nl(p.xz,.09);
#endif
}`,
};
const ROCKGL = {
  canyon: `void rock(vec3 p,inout vec3 c,inout vec3 n,inout float h,inout float g){float b=p.y*.0105+ns(p.xz*.004)*1.5+nl(p.zy,.012)*.25,f=fract(b);c=mix(c,c*vec3(.62,.52,.47),smoothstep(.40,.52,f)*(1.-smoothstep(.86,1.,f)));c*=.80+.34*nl(vec2(p.x+p.z,p.y),.03);
#if Q>0
 float s=nl(vec2(p.x+p.z,p.y+b*9.),vec2(.012,.075)),t=nl(vec2(p.x-p.z,p.y),.045);h+=s*10.+t*6.;c*=.74+.44*s;c=mix(c,vec3(.52,.31,.17),smoothstep(.50,.85,n.y)*.7);c*=.62+.38*smoothstep(0.,150.,p.y);
#endif
#if Q>1
 float q=nl(vec2(p.x+p.z,p.y),vec2(.13,.20)),k=nl(vec2(p.x-p.z,p.y),.42);h+=q*2.6+k*.8;c*=.80+.26*q+.14*k;
#endif
 g=.10;}`,
  snow: `void rock(vec3 p,inout vec3 c,inout vec3 n,inout float h,inout float g){float a=ns(p.xz*.0075+p.y*.004),b=nl(vec2(p.x+p.z,p.y*1.6),.03);c*=.72+.5*b;
#if Q>0
 float s=nl(vec2(p.x-p.z,p.y),vec2(.055,.028));h+=b*8.+s*6.;c*=.8+.4*s;c*=.7+.3*smoothstep(0.,130.,p.y);
#endif
#if Q>1
 float q=nl(vec2(p.x+p.z,p.y),.17);h+=q*2.6+nl(vec2(p.x-p.z,p.y),.45)*.7;c*=.84+.32*q;
#endif
 float k=smoothstep(.30,.52,n.y+a*.42-.16+(1.-smoothstep(0.,46.,p.y))*.5+(b-.5)*.22);float i=smoothstep(.66,.76,ns(vec2((p.x+p.z)*.0062,p.y*.0045)+9.)+(b-.5)*.10)*(1.-k);c=mix(c,vec3(.22,.42,.58),i*.66);c=mix(c,vec3(.72,.79,.88),k);h*=1.-k*.75;g=mix(mix(.12,.8,i),.26,k);}`,
  isle: `void rock(vec3 p,inout vec3 c,inout vec3 n,inout float h,inout float g){float a=nl(vec2(p.x+p.z,p.y*1.6),.010),b=nl(vec2(p.x-p.z,p.y),.045);c*=.70+.4*a+.24*b;h+=a*8.+b*5.;c=mix(c,mix(vec3(.08,.18,.05),vec3(.18,.32,.08),a),smoothstep(.55,.80,n.y));g=.10;}`,
  city: `void rock(vec3 p,inout vec3 c,inout vec3 n,inout float h,inout float g){g=.4;}`,
  lab: `void rock(vec3 p,inout vec3 c,inout vec3 n,inout float h,inout float g){g=.4;}`,
};
// 墙和远处：city 的地面要照出两边墙上的灯，所以墙上的灯用公式写，地面反射时直接算那一点有多亮
const WALLGL = {
  city: `vec3 neon(vec2 q,float s){float y=q.y,x=q.x;vec3 a=s>0.?vec3(1.,.13,.55):vec3(.05,.72,1.),e=a*(1.-smoothstep(2.,5.,abs(y-150.)))*1.7+a*.10*exp(-abs(y-150.)/22.);float k=floor(x/620.),r=h2(vec2(k,s+3.)),u=fract(x/620.)*620.-310.;
if(r>.34){vec2 z=vec2(abs(u)-(80.+r*70.),abs(y-84.)-38.);float d=max(z.x,z.y);vec3 b=r>.78?vec3(1.,.62,.10):r>.56?vec3(.12,.95,.72):vec3(.72,.25,1.);e+=b*(1.-smoothstep(0.,3.,abs(d)))*1.5;if(d<-9.){float m=step(.5,fract(u*.021+r*7.))*step(.38,h2(vec2(floor(u*.042),floor((y-46.)*.075)+k*9.)));e+=b*(.16+m*.62);}}return e;}`,
};

// ── 拼东西用的几样小工具。材质的编号写在顶点颜色的第四个数里：0 刷漆的，1 地面，2 岩石，3 远处，4 树叶，5 亮着窗户的楼，6 霓虹墙，-1 自己发光 ──
const MAT = { paint: 0, dirt: 1, rock: 2, far: 3, leaf: 4, win: 5, neon: 6, glow: -1 };
class Site extends Mesh {
  constructor(seed) { super(); this.r = makeRng(seed); }
  R(a, b) { return a + (b - a) * this.r(); }
  // 一圈一圈的环，从下往上：prof 是 [半径的倍数, 高度的倍数]。圆柱、圆锥、石头、平顶山都用它
  lathe(x, y, z, rx, h, rz, prof, seg, col, m, wob = 0, cap = true) {
    const w = Array.from({ length: seg }, () => 1 + (this.r() - .5) * wob), ring = prof.map(([q, t]) => w.map((k, j) => { const a = j / seg * TAU; return [x + Math.cos(a) * rx * q * k, y + h * t, z + Math.sin(a) * rz * q * k]; })), C = i => (Array.isArray(col[0]) ? col[i % col.length] : col);
    for (let k = 0; k < ring.length - 1; k++) for (let j = 0; j < seg; j++) { const q = (j + 1) % seg; this.tri(ring[k][q], ring[k][j], ring[k + 1][j], C(k), m); this.tri(ring[k][q], ring[k + 1][j], ring[k + 1][q], C(k), m); } const top = ring.at(-1); if (cap && prof.at(-1)[0] > .01) for (let j = 1; j < seg - 1; j++) this.tri(top[0], top[j + 1], top[j], C(ring.length - 1), m);
  }
  // 一团树叶：压扁的球，每个点往外乱动一点
  puff(x, y, z, rx, ry, col, m = MAT.leaf, seg = 7) { this.lathe(x, y - ry, z, rx, ry * 2, rx, [[.02, 0], [.66, .10], [1, .34], [.96, .62], [.62, .88], [.02, 1]], seg, col, m, .34, false); }
  // 四条边围成的场地外面一圈岩壁：每走 step 一段，从脚下往上堆几层
  cliffs({ step, ys, ds, H, top, hk = [1, .5, 1, .9], far = 2600, jag = 40, up = 24 }) {
    const path = [], edge = (x0, z0, x1, z1, nx, nz, h) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / step); for (let i = 0; i < n; i++) path.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n), nx, nz, h]); }, r = this.r;
    edge(-1500, 700, -1500, -4500, -1, 0, hk[0]); edge(-1500, -4500, 1500, -4500, 0, -1, hk[1]); edge(1500, -4500, 1500, 700, 1, 0, hk[2]); edge(1500, 700, -1500, 700, 0, 1, hk[3]); const n = path.length; let hs = path.map(p => p[4] * (.72 + r() * .62)); for (let k = 0; k < 3; k++) hs = hs.map((v, i) => (v * 2 + hs[(i + 1) % n] + hs[(i + n - 1) % n]) / 4);
    const grid = path.map((p, i) => { const q = path[(i + n - 1) % n], cx = (p[2] + q[2]) / 2, cz = (p[3] + q[3]) / 2; return ys.map((y, k) => { const d = ds[k] * (.7 + r() * .6) + (k ? r() * jag : 0); return [p[0] + cx * d + (k ? (r() - .5) * jag * Math.abs(cz) : 0), y * hs[i] + (k ? r() * up : 0), p[1] + cz * d + (k ? (r() - .5) * jag * Math.abs(cx) : 0)]; }).concat([[p[0] + cx * far, 760 * hs[i] + 240 + r() * 200, p[1] + cz * far]]); });
    for (let i = 0; i < n; i++) { const a = grid[i], b = grid[(i + 1) % n]; for (let k = 0; k < a.length - 1; k++) { const c = H[(k + (r() < .2 ? 1 : 0)) % H.length], f = k === a.length - 2 ? top : MAT.rock; this.tri(b[k], a[k], a[k + 1], c, f); this.tri(b[k], a[k + 1], b[k + 1], c, f); } } return grid;
  }
  floor(col, m = MAT.dirt) { this.quad([-1700, 0, 900], [1700, 0, 900], [1700, 0, -4700], [-1700, 0, -4700], hex(col), m, [0, 1, 0]); }
  // 场地外面一直铺到天边。中间留个洞：这么大的三角形深度算不准，铺在场地底下会从某些方向把场地的地面盖住
  plain(y, col, m = MAT.far) { const c = hex(col), F = 6e4, q = (x0, x1, z0, z1) => this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c, m, [0, 1, 0]); q(-F, F, 800, F); q(-F, F, -F, -4600); q(-F, -1600, -4600, 800); q(1600, F, -4600, 800); }
}
// 每个场景拼好以后分两块：land 是地面和远景，near 是场地边上的东西，太阳照着会有影子
const BUILDS = {
  canyon(m, q) {
    const H = ['#9a5836', '#bd7547', '#a55f39', '#cb8d59', '#b26a41', '#d6a06b', '#c78a58'].map(hex), r = m.r; m.floor('#cda37a');
    const g = m.cliffs({ step: q > 1 ? 150 : 210, ys: [0, 85, 200, 330, 470, 640, 830], ds: [0, 26, 40, 150, 172, 300, 330], H, top: MAT.far, jag: 46 });
    for (let i = 0; i < 15; i++) { const a = (-78 + i * 11 + r() * 6) * DEG, d = 8200 + r() * 9000, w = 700 + r() * 1500; m.lathe(Math.sin(a) * d, 0, -Math.cos(a) * d - 1500, w, 1300 + r() * 2300, w * .8, [[1.5, 0], [1.12, .34], [1, .40], [.9, .74], [.84, .78], [.78, 1]], 9, H.slice(i % 3), MAT.rock, .5); }
    m.plain(-30, '#c99a6d'); if (!q) return; const n = new Site(7), G = hex('#5c7443'), W = hex('#6d4a33'), S = hex('#8f949a'), D = hex('#3b3f45');
    // 台阶上的仙人掌和石头
    for (let i = 0; i < g.length; i += 3) { const p = g[i][3], z = g[i][2]; if (r() < .55) { const h = m.R(46, 96), x = p[0], t = p[1] - 4; n.lathe(x, t, p[2], 7, h, 7, [[1, 0], [1, .9], [.6, 1]], 7, G, MAT.leaf); for (const s of [-1, 1]) if (r() < .8) { const y = t + h * m.R(.3, .55); n.lathe(x + s * 13, y, p[2], 5, h * .4, 5, [[1, 0], [1, .88], [.5, 1]], 6, G, MAT.leaf); n.box(x + Math.min(0, s * 13), y, p[2] - 4, x + Math.max(0, s * 13), y + 8, p[2] + 4, G, MAT.leaf); } } else n.lathe(z[0], z[1] - 8, z[2], m.R(18, 40), m.R(18, 40), m.R(18, 36), [[1, 0], [.95, .45], [.55, 1]], 7, H[i % 5], MAT.rock, .5); }
    // 两边崖上的瞭望塔、挂在岩壁上的布幅、远端的管道
    for (const [x, z] of [[-1660, -1500], [1680, -2900]]) { const s = Math.sign(x), y = 300; for (const a of [-60, 60]) for (const b of [-60, 60]) n.box(x + a - 5, 60, z + b - 5, x + a + 5, y + 190, z + b + 5, D); for (const k of [130, 260, 390]) n.box(x - 66, y - 200 + k, z - 66, x + 66, y - 194 + k, z + 66, D); n.box(x - 92, y + 190, z - 92, x + 92, y + 200, z + 92, S); n.box(x - 88, y + 200, z - 88, x + 88, y + 236, z - 82, hex('#c7362b')); n.box(x - s * 88, y + 200, z - 88, x - s * 82, y + 236, z + 88, hex('#c7362b')); n.box(x - 100, y + 300, z - 100, x + 100, y + 310, z + 100, S); for (const a of [-84, 84]) for (const b of [-84, 84]) n.box(x + a - 3, y + 200, z + b - 3, x + a + 3, y + 300, z + b + 3, D); n.box(x - 6, y + 310, z - 6, x + 6, y + 430, z + 6, D); n.box(x - 5, y + 430, z - 5, x + 5, y + 442, z + 5, [1, .22, .12], MAT.glow); }
    for (const [x, z, c] of [[-1494, -640, '#b5312a'], [1494, -1300, '#2f5f7a'], [-1494, -2500, '#d9a13c'], [1494, -3600, '#b5312a']]) { const s = -Math.sign(x), w = 58; for (let i = 0; i < 6; i++) { const y1 = 158 - i * 20, b = i % 2 ? 3 : 0; n.quad([x + s * (b + 2), y1 - 20, z + s * w], [x + s * (b + 2), y1 - 20, z - s * w], [x + s * (3 - b + 2), y1, z - s * w], [x + s * (3 - b + 2), y1, z + s * w], hex(c), 0); if (i === 2) n.quad([x + s * (b + 3), y1 - 14, z + s * w * .7], [x + s * (b + 3), y1 - 14, z - s * w * .7], [x + s * (3 - b + 3), y1 - 4, z - s * w * .7], [x + s * (3 - b + 3), y1 - 4, z + s * w * .7], hex('#f1e6d0'), 0); } n.box(x - 5, 156, z - w - 8, x + 5, 163, z + w + 8, W); }
    for (let i = -3; i < 4; i++) n.box(i * 420 - 14, 0, -4504, i * 420 + 14, 196, -4478, D); { const y = 206; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, b = (k + 1) / 12 * TAU, R0 = 30, P = (t, x) => [x, y + Math.sin(t) * R0, -4490 + Math.cos(t) * R0]; n.quad(P(b, -1480), P(a, -1480), P(a, 1480), P(b, 1480), hex('#b9a48a'), 0); } for (let i = -3; i < 4; i++) n.box(i * 420 - 20, y - 36, -4527, i * 420 + 20, y + 36, -4453, hex('#8a3b2c')); } return n;
  },
  snow(m, q) {
    const H = ['#5b6672', '#6d7884', '#4e5965', '#77828d', '#626d79', '#87929c'].map(hex), r = m.r; m.floor('#eef4fb'); const g = m.cliffs({ step: q > 1 ? 150 : 210, ys: [0, 96, 190, 350, 520, 700, 980], ds: [0, 14, 60, 120, 240, 300, 420], H, top: MAT.rock, jag: 60, up: 40 });
    for (let i = 0; i < 17; i++) { const a = (-84 + i * 10.5 + r() * 6) * DEG, d = 9000 + r() * 9000, w = 1500 + r() * 2200, h = 2600 + r() * 3600; m.lathe(Math.sin(a) * d, -100, -Math.cos(a) * d - 1500, w, h, w * .9, [[1.35, 0], [.96, .25], [.62, .52], [.34, .78], [.05, 1]], 9, H.slice(i % 3), MAT.rock, .62); } m.plain(-30, '#dfe8f2'); if (!q) return;
    const n = new Site(9), T = ['#22402f', '#2b4d38', '#1c3829'].map(hex), B = hex('#4c3626'), S = hex('#eaf1f8'), D = hex('#30363d'), W = hex('#9aa4ae'), pine = (x, y, z, h) => { n.lathe(x, y, z, h * .05, h * .3, h * .05, [[1, 0], [.8, 1]], 6, B, 0); for (let k = 0; k < 4; k++) { const t = y + h * (.16 + k * .20), w = h * (.27 - k * .052); n.lathe(x, t, z, w, h * .34, w, [[1, 0], [.52, .42], [.02, 1]], 8, T[k % 3], MAT.leaf, .2, false); if (q > 1) n.lathe(x, t + h * .055, z, w * .72, h * .285, w * .72, [[1, 0], [.5, .44], [.02, 1]], 8, S, MAT.leaf, .3, false); } };
    for (let i = 0; i < g.length; i++) for (const k of [2, 3, 5]) if (r() < .48) { const p = g[i][k]; pine(p[0] + m.R(-20, 20), p[1] - 14, p[2] + m.R(-20, 20), m.R(120, 260)); } for (let i = 0; i < g.length; i += 2) { const p = g[i][1]; if (r() < .6) n.lathe(p[0], p[1] - 96, p[2], m.R(24, 60), m.R(20, 60), m.R(24, 50), [[1, 0], [.9, .5], [.45, 1]], 7, H[i % 5], MAT.rock, .5); }
    // 远端的基地：两间亮着灯的屋子、天线、灯杆
    for (const [x, w, h] of [[-620, 430, 250], [560, 520, 320]]) { n.box(x - w, 0, -4760, x + w, h, -4502, W); n.box(x - w - 14, h, -4774, x + w + 14, h + 16, -4488, D); n.box(x - w - 6, h + 16, -4766, x + w + 6, h + 30, -4496, S, MAT.leaf); for (let i = 0; i < 6; i++) { const a = x - w + 50 + i * (w * 2 - 100) / 6; n.box(a, h * .48, -4502, a + (w * 2 - 100) / 6 - 26, h * .74, -4498, [1, .72, .34], MAT.glow); } n.box(x - 60, 0, -4502, x + 60, 120, -4496, D); }
    n.lathe(40, 0, -4640, 26, 620, 26, [[1, 0], [.4, .7], [.12, 1]], 6, D, 0); n.box(34, 618, -4646, 46, 632, -4634, [1, .18, .12], MAT.glow); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z = 300 - i * 1050, x = s * 1492; n.box(x - 4, 0, z - 4, x + 4, 236, z + 4, D); n.box(x - (s > 0 ? 64 : 0), 232, z - 3, x + (s > 0 ? 0 : 64), 238, z + 3, D); n.box(x - s * 60 - 9, 224, z - 7, x - s * 60 + 9, 232, z + 7, [1, .86, .60], MAT.glow); } return n;
  },
  isle(m, q) {
    const W = hex('#f3f1ea'), G = hex('#c9cfce'), B = hex('#3c6f86'), O = hex('#e0a23a'), r = m.r, n = new Site(4), P = ['#f3a3b8', '#f7bccb', '#e98aa5', '#ffd3dc'].map(hex), K = ['#6fae4a', '#84c05a', '#5b9a41'].map(hex), T = hex('#6e5140'); m.floor('#e9e6dd'); m.plain(-2600, '#f4f8fd', MAT.far);
    // 平台的边和下面的石头
    const rim = (x0, z0, x1, z1) => { m.box(Math.min(x0, x1), -46, Math.min(z0, z1), Math.max(x0, x1), -.5, Math.max(z0, z1), G); }; rim(-2300, -5300, -1690, 1500); rim(1690, -5300, 2300, 1500); rim(-1690, -5300, 1690, -4690); rim(-1690, 890, 1690, 1500); m.lathe(0, -1500, -1900, 2500, 1454, 3500, [[.05, 0], [.34, .30], [.66, .62], [.90, .90], [1, 1]], 18, ['#8c7f74', '#9b8d80', '#7f746a'].map(hex), MAT.rock, .3, false);
    // 场地外面一圈花坛：矮墙、草、树
    for (const s of [-1, 1]) { m.quad([s > 0 ? 1530 : -2280, 8, 1480], [s > 0 ? 2280 : -1530, 8, 1480], [s > 0 ? 2280 : -1530, 8, -5280], [s > 0 ? 1530 : -2280, 8, -5280], hex('#7fae58'), MAT.leaf, [0, 1, 0]); for (let i = 0; i < 9; i++) { const z = 560 - i * 640; n.box(s * 1515 - 15, 0, z - 280, s * 1515 + 15, 44, z + 280, W); n.box(s * 1515 - 19, 44, z - 284, s * 1515 + 19, 50, z + 284, B); if (q) n.box(s * 1515 - 26, 0, z - 330, s * 1515 + 26, 172, z - 290, W), n.box(s * 1515 - 30, 172, z - 334, s * 1515 + 30, 180, z - 286, B), n.box(s * 1515 - (s > 0 ? 28 : -26), 60, z - 318, s * 1515 - (s > 0 ? 26 : -28), 150, z - 302, [.35, .95, 1], MAT.glow); } }
    for (const [z, d] of [[715, 1], [-4515, -1]]) { m.quad([-1530, 8, z + (d > 0 ? 765 : -15)], [1530, 8, z + (d > 0 ? 765 : -15)], [1530, 8, z + (d > 0 ? 15 : -765)], [-1530, 8, z + (d > 0 ? 15 : -765)], hex('#7fae58'), MAT.leaf, [0, 1, 0]); n.box(-1500, 0, z - 15, 1500, 44, z + 15, W); n.box(-1500, 44, z - 19, 1500, 50, z + 19, B); }
    if (!q) return n; const tree = (x, z, h, C) => { n.lathe(x, 0, z, h * .055, h * .62, h * .055, [[1.3, 0], [.8, .5], [.6, 1]], 6, T, 0, .2); for (let k = 0; k < (q > 1 ? 6 : 4); k++) { const a = k * 2.1 + r() * 2, d = k ? h * .24 : 0; n.puff(x + Math.cos(a) * d, h * (.74 + (k ? r() * .24 - .10 : .20)), z + Math.sin(a) * d, h * m.R(.19, .27), h * m.R(.16, .22), C[k % C.length]); } };
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) tree(s * m.R(1660, 2080), 1150 - i * 470 + m.R(-90, 90), m.R(210, 380), r() < .72 ? P : K); for (let i = 0; i < 7; i++) { tree(-1500 + i * 500 + m.R(-90, 90), -4900 + m.R(-160, 160), m.R(230, 400), r() < .6 ? P : K); tree(-1500 + i * 500 + m.R(-90, 90), 1100 + m.R(-140, 140), m.R(210, 340), P); }
    // 尽头的白色拱门
    for (let k = 0; k < 20; k++) { const f = (a, R) => [Math.cos(a) * R, 40 + Math.sin(a) * R, 0], a = Math.PI * k / 20, b = Math.PI * (k + 1) / 20, z = -4660, A = f(a, 900), B0 = f(b, 900), C = f(b, 790), D = f(a, 790), at = (p, d) => [p[0], p[1], z + d]; n.quad(at(D, 40), at(A, 40), at(B0, 40), at(C, 40), W, 0, [0, 0, 1]); n.quad(at(A, 40), at(A, -40), at(B0, -40), at(B0, 40), W, 0, [Math.cos(a), Math.sin(a), 0]); n.quad(at(D, -40), at(D, 40), at(C, 40), at(C, -40), W, 0, [-Math.cos(a), -Math.sin(a), 0]); if (k > 2 && k < 17) { const e = f(a + .02, 850), h = f(b - .02, 850), e2 = f(b - .02, 836), h2 = f(a + .02, 836); n.quad(at(h2, 41), at(e, 41), at(h, 41), at(e2, 41), [.35, .95, 1], MAT.glow, [0, 0, 1]); } }
    // 远处的浮空岛
    for (let i = 0; i < 11; i++) { const a = (-86 + i * 17 + r() * 8) * DEG, d = m.R(7000, 15000), x = Math.sin(a) * d, z = -Math.cos(a) * d - 1500, y = m.R(-900, 2300), w = m.R(600, 1500); m.lathe(x, y - w * 1.1, z, w, w * 1.1, w * .9, [[.04, 0], [.30, .34], [.68, .70], [1, 1]], 10, ['#8c7f74', '#a09183', '#7f746a'].map(hex), MAT.rock, .4, false); m.lathe(x, y, z, w, w * .1, w * .9, [[1, 0], [.86, .7], [.5, 1]], 10, hex('#7fb356'), MAT.leaf, .3); for (let k = 0; k < 5; k++) m.puff(x + m.R(-.5, .5) * w, y + w * .2, z + m.R(-.5, .5) * w, w * m.R(.10, .18), w * m.R(.10, .16), (r() < .6 ? P : K)[k % 3]); if (i % 3 === 1) { m.box(x - w * .16, y, z - w * .16, x + w * .16, y + w * m.R(.5, .9), z + w * .16, W); m.lathe(x, y + w * .5, z, w * .3, w * .1, w * .3, [[1, 0], [1, .6], [.6, 1]], 12, B, 0); } } return n;
  },
  city(m, q) {
    const D = hex('#20242e'), E = hex('#2b303c'), r = m.r, n = new Site(12), C = ['#1b2130', '#222a3a', '#181d29', '#262c3d'].map(hex); m.floor('#3a3f4b'); m.plain(-900, '#14121f');
    // 四面的墙，左右两面有灯
    for (const s of [-1, 1]) { const x = s * 1500; m.quad([x, 0, s * 700 - (s > 0 ? 0 : 3800)], [x, 0, s > 0 ? -4500 : 700], [x, 170, s > 0 ? -4500 : 700], [x, 170, s * 700 - (s > 0 ? 0 : 3800)], E, MAT.neon, [-s, 0, 0]); n.box(Math.min(x, x + s * 40), 170, -4520, Math.max(x, x + s * 40), 182, 720, D); } for (const z of [700, -4500]) { const d = z > 0 ? 1 : -1; m.quad([-1500, 0, z], [1500, 0, z], [1500, 170, z], [-1500, 170, z], E, 0, [0, 0, -d]); n.box(-1520, 170, Math.min(z, z + d * 40), 1520, 182, Math.max(z, z + d * 40), D); n.box(-1500, 148, z - (d > 0 ? 3 : 0), 1500, 153, z + (d > 0 ? 0 : 3), [.62, .22, 1], MAT.glow); }
    // 周围的楼：越远越高越密
    const tower = (x, z, w, d, h) => { const c = C[Math.floor(r() * 4)]; m.box(x - w, -900, z - d, x + w, h, z + d, c, MAT.win); if (!q) return; m.box(x - w * .7, h, z - d * .7, x + w * .7, h + 60, z + d * .7, D); const k = r(); if (k < .4) { m.box(x - 6, h + 60, z - 6, x + 6, h + 60 + m.R(200, 500), z + 6, D); m.box(x - 12, h + 60 + 200, z - 12, x + 12, h + 284, z + 12, [1, .12, .08], MAT.glow); } else if (k < .75) { const e = [[1, .16, .55], [.06, .75, 1], [1, .62, .12], [.55, .28, 1]][Math.floor(r() * 4)], y = h * m.R(.6, .9), s = z < -4500 ? 1 : -1; if (Math.abs(x) < 1500) m.box(x - w * .6, y, s > 0 ? z + d : z - d - 6, x + w * .6, y + m.R(60, 150), s > 0 ? z + d + 6 : z - d, e, MAT.glow); else { const f = x > 0 ? -1 : 1; m.box(f > 0 ? x + w : x - w - 6, y, z - d * .5, f > 0 ? x + w + 6 : x - w, y + m.R(60, 170), z + d * .5, e, MAT.glow); } } };
    for (const s of [-1, 1]) for (let i = 0; i < 11; i++) { const z = 900 - i * 560; tower(s * m.R(1960, 2300), z, m.R(170, 250), m.R(180, 250), m.R(420, 1500)); tower(s * m.R(3000, 3900), z + 200, m.R(240, 380), m.R(230, 270), m.R(900, 2900)); } for (let i = -5; i < 6; i++) { tower(i * 540 + m.R(-60, 60), -5000 - m.R(0, 260), m.R(180, 250), m.R(160, 240), m.R(300, 1100)); tower(i * 760 + m.R(-90, 90), -6700 - m.R(0, 700), m.R(250, 350), m.R(240, 340), m.R(1200, 3600)); tower(i * 1100 + m.R(-90, 90), -10500 - m.R(0, 1700), m.R(300, 520), m.R(300, 420), m.R(1800, 5200)); tower(i * 560, 1300 + m.R(0, 260), m.R(180, 260), m.R(160, 220), m.R(400, 1500)); } return n;
  },
  lab(m, q) {
    const W = hex('#a4adb7'), V = hex('#98a1ac'), D = hex('#454d57'), n = new Site(3); m.floor('#8f98a2'); m.plain(-4, '#8f98a2'); const wall = (a, b, y0, y1, c, nrm) => { const w = Math.hypot(b[0] - a[0], b[1] - a[1]); m.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], c, 0, nrm, w, y1 - y0); };
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { const z0 = 700 - i * 400, a = [s * 1500, s > 0 ? z0 : z0 - 400], b = [s * 1500, s > 0 ? z0 - 400 : z0]; wall(a, b, 0, 170, W, [-s, 0, 0]); wall(a, b, 178, 520, i % 2 ? W : V, [-s, 0, 0]); } for (let i = 0; i < 6; i++) { const x = -1500 + i * 500; wall([x, -4500], [x + 500, -4500], 0, 170, W, [0, 0, 1]); wall([x, -4500], [x + 500, -4500], 178, 520, i % 2 ? W : V, [0, 0, 1]); wall([x + 500, 700], [x, 700], 0, 170, W, [0, 0, -1]); wall([x + 500, 700], [x, 700], 178, 520, W, [0, 0, -1]); }
    const strip = [.55, .85, 1]; for (const s of [-1, 1]) m.box(Math.min(s * 1500, s * 1506), 170, -4500, Math.max(s * 1500, s * 1506), 178, 700, strip, MAT.glow); for (const z of [-4506, 700]) m.box(-1500, 170, z, 1500, 178, z + 6, strip, MAT.glow); for (const s of [-1, 1]) n.box(Math.min(s * 1488, s * 1512), 520, -4512, Math.max(s * 1488, s * 1512), 532, 712, D); n.box(-1512, 520, -4512, 1512, 532, -4488, D); n.box(-1512, 520, 688, 1512, 532, 712, D); return n;
  },
};
