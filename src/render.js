// ───────────────────────── 渲染层（WebGL2，无外部库） ─────────────────────────
const SUN = (() => { const v = [.46, .70, .55], l = Math.hypot(...v); return v.map(x => x / l); })();
const mul4 = (o, a, b) => { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const persp4 = (o, fy, asp, n, f, sx = 0, sy = 0) => { const t = 1 / Math.tan(fy * DEG / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[8] = -sx; o[9] = -sy; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; };
const GLSL = {
  common: `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
vec3 skyc(vec3 d){float t=clamp(d.y,-.05,1.);vec3 c=mix(vec3(.95,.86,.72),vec3(.62,.78,.86),smoothstep(-.02,.22,t));c=mix(c,vec3(.27,.52,.72),smoothstep(.15,.85,t));float s=max(dot(d,uL),0.);return c+vec3(1.,.82,.55)*(pow(s,8.)*.16+pow(s,180.)*.5);}
vec3 fogc(vec3 c,vec3 p){vec3 v=p-uEye;float d=length(v);float f=1.-exp(-pow(d/15000.,1.4));vec3 e=v/d;e.y=max(e.y,0.)*.4;return mix(c,skyc(normalize(e)),f);}`,
  worldV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;
uniform mat4 uVP,uM;uniform vec3 uL;uniform float uMode;out vec3 vP,vN;out vec4 vC,vE;
void main(){vec4 p=uM*vec4(aP,1.);if(uMode>1.5){p.xyz-=uL*(max(p.y-.4,0.)/uL.y);p.y=.4;}vP=p.xyz;vN=mat3(uM)*aN;vC=aC;vE=aE;gl_Position=uVP*p;}`,
  worldF: `#version 300 es
precision highp float;in vec3 vP,vN;in vec4 vC,vE;uniform vec3 uEye,uL;uniform float uMode;out vec4 o;
@common
void main(){
 if(uMode>1.5){o=vec4(.05,.03,.04,1.)*.36;return;}
 vec3 n=normalize(vN),c=vC.rgb,v=normalize(uEye-vP);float m=vC.a;
 if(m<-.5){o=vec4(mix(c,vec3(1.),.42*pow(max(dot(n,v),0.),2.)),1.);return;}
 if(m>2.5){float q=ns(vP.xz*.0021);c*=.92+.16*q;}
 else if(m>1.5){float b=vP.y*.0105+ns(vP.xz*.004)*1.5+ns(vP.zy*.012)*.25;c=mix(c,c*vec3(.84,.77,.73),smoothstep(.40,.52,fract(b))*smoothstep(1.,.86,fract(b)));c*=.95+.2*ns(vec2(vP.x+vP.z,vP.y)*.03);}
 else if(m>.5){float q=ns(vP.xz*.0065)*.55+ns(vP.xz*.038)*.3+ns(vP.xz*.21)*.15;c*=.86+.27*q;float z=vP.z/393.7,w=fwidth(z)*1.1,l=abs(fract(z-.5)-.5);c=mix(c,c*1.17+.03,(1.-smoothstep(.0036,.0036+w,l))*.75*smoothstep(.12,.02,w));}
 else{float e=min(min(vE.x,vE.z-vE.x),min(vE.y,vE.w-vE.y)),k=uMode>.5?.035:1.1;c*=1.+.22*(1.-smoothstep(k*.5,k*1.4+fwidth(e),e));}
 float l=max(dot(n,uL),0.);vec3 a=mix(vec3(.58,.47,.40),vec3(.60,.66,.73),n.y*.5+.5);
 if(uMode>.5){vec3 h=normalize(uL+v);float s=pow(max(dot(n,h),0.),38.);vec3 q=c*(a*.72+vec3(1.,.93,.82)*l*.78)+vec3(1.,.95,.86)*s*.32;q+=pow(1.-max(dot(n,v),0.),4.)*vec3(.20,.24,.27)*.6;o=vec4(q,1.);return;}
 o=vec4(fogc(c*(a*.74+vec3(1.10,.96,.78)*l*.74),vP),1.);
}`,
  capV: `#version 300 es
layout(location=0) in vec4 aD;layout(location=1) in vec4 iA;layout(location=2) in vec4 iB;layout(location=3) in vec4 iF;
uniform mat4 uVP;uniform vec3 uL;uniform float uMode;out vec3 vP,vN;flat out vec4 vF;flat out float vG;
void main(){vec3 x=iB.xyz-iA.xyz;float l=length(x);vec3 w=l>.001?x/l:vec3(0,1,0),u=normalize(cross(abs(w.y)<.98?vec3(0,1,0):vec3(1,0,0),w)),v=cross(w,u);
vec3 n=u*aD.x+v*aD.y+w*aD.z,p=mix(iA.xyz,iB.xyz,aD.w)+n*iA.w;if(uMode>1.5){p-=uL*(max(p.y-.4,0.)/uL.y);p.y=.4;}vP=p;vN=n;vF=iF;vG=iB.w;gl_Position=uVP*vec4(p,1.);}`,
  capF: `#version 300 es
precision highp float;in vec3 vP,vN;flat in vec4 vF;flat in float vG;uniform vec3 uEye,uL,uTint;uniform float uMode;out vec4 o;
@common
void main(){
 if(vF.w<.999&&h2(gl_FragCoord.xy*.73)>vF.w)discard;
 if(uMode>1.5){o=vec4(.05,.03,.04,1.)*.40;return;}
 vec3 n=normalize(vN),v=normalize(uEye-vP);float nv=max(dot(n,v),0.),fr=dot(n.xz,vec2(sin(vF.z),-cos(vF.z)));vec3 c;
 if(vG<.5){c=uTint;if(fr>.42&&abs(n.y+.02)<.36)c=vec3(.07,.08,.10);}
 else if(vG<1.5){c=vec3(.165,.18,.20);if(fr>.5&&abs(n.y)<.55)c=mix(c,uTint,.78);}
 else if(vG<2.5)c=vec3(.24,.255,.275);
 else if(vG>3.5){float a=fract(atan(n.x,n.z)*.63662);c=a<.5?vec3(.80,.15,.12):vec3(.62,.10,.09);c=mix(c,vec3(.93,.90,.84),step(abs(n.y),.16));if(n.y<-.97)c=vec3(.2,.21,.23);}
 else{c=uTint;float r=1.-nv;c=mix(c,vec3(.98),smoothstep(.045,.035,r));c=mix(c,uTint*.55,smoothstep(.10,.11,r)*smoothstep(.2,.19,r));}
 float l=max(dot(n,uL),0.);vec3 a=mix(vec3(.46,.40,.36),vec3(.62,.68,.76),n.y*.5+.5);vec3 q=c*(a*.9+vec3(1.05,.95,.82)*l*.7);
 q+=mix(uTint,vec3(1),.12)*pow(1.-nv,2.6)*vF.y;q=mix(q,vec3(1.,.97,.92),vF.x);o=vec4(fogc(q,vP),1.);
}`,
  skyV: `#version 300 es
uniform vec3 uF,uR,uU;out vec3 d;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;d=uF+uR*p.x+uU*p.y;gl_Position=vec4(p,1.,1.);}`,
  skyF: `#version 300 es
precision highp float;in vec3 d;uniform vec3 uL,uEye;out vec4 o;
@common
void main(){vec3 e=normalize(d),c=skyc(e);if(e.y>.02){vec2 p=e.xz/(e.y+.12);float q=ns(p*vec2(.7,2.1))*.6+ns(p*vec2(1.9,5.3))*.4;c=mix(c,vec3(1.,.97,.92),smoothstep(.56,.86,q)*.5*smoothstep(.02,.2,e.y));}o=vec4(c,1.);}`,
  // 手：骨头带着皮肤动，颜色和凹凸从贴图来（左半张是手背，右半张是手心）
  handV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec3 aF;layout(location=3) in vec4 aB;layout(location=4) in vec4 aW;layout(location=5) in float aO;
uniform mat4 uVP;uniform vec4 uB[51];out vec3 vP,vN,vF;out float vO;
void main(){vec4 p=vec4(aP,1.),n=vec4(aN,0.);vec3 P=vec3(0),N=vec3(0);for(int i=0;i<4;i++){float w=aW[i];int b=int(aB[i]+.5)*3;vec4 r=uB[b],s=uB[b+1],t=uB[b+2];P+=w*vec3(dot(r,p),dot(s,p),dot(t,p));N+=w*vec3(dot(r,n),dot(s,n),dot(t,n));}
vP=P;vN=N;vF=vec3((aF.x-(BX))/BW,(aF.y-(BY))/BH,aF.z);vO=aO;gl_Position=uVP*vec4(P,1.);}`,
  handF: `#version 300 es
precision highp float;in vec3 vP,vN,vF;in float vO;uniform vec3 uL;uniform sampler2D uC,uD;out vec4 o;
void main(){vec3 n=normalize(vN),v=normalize(-vP);vec2 a=vec2(clamp(vF.x,.002,.998)*.5,vF.y),b=a+vec2(.5,0.),dx=dFdx(a),dy=dFdy(a);float k=smoothstep(-.16,.04,vF.z);
vec3 c=mix(texture(uC,b).rgb,texture(uC,a).rgb,k),d=mix(texture(uD,b).rgb,texture(uD,a).rgb,k);float hx=mix(texture(uD,b+dx).r,texture(uD,a+dx).r,k)-d.r,hy=mix(texture(uD,b+dy).r,texture(uD,a+dy).r,k)-d.r;
vec3 sx=dFdx(vP),sy=dFdy(vP),r1=cross(sy,n),r2=cross(n,sx);float e=dot(sx,r1);n=normalize(abs(e)*n-sign(e)*.075*(hx*r1+hy*r2));
float l=max(dot(n,uL),0.),g=d.g,s=pow(max(dot(n,normalize(uL+v)),0.),mix(7.,64.,g))*mix(.05,.6,g*g);vec3 q=c*(mix(vec3(.58,.47,.40),vec3(.60,.66,.73),n.y*.5+.5)*.74*vO+vec3(1.,.93,.82)*l*.80*mix(1.,vO,.5))+vec3(1.,.95,.86)*s;
q+=pow(1.-max(dot(n,v),0.),3.5)*mix(c,vec3(.6),.45)*.3*vO;o=vec4(q,1.);}`,
  quadV: `#version 300 es
layout(location=0) in vec3 aP;layout(location=1) in vec2 aU;layout(location=2) in vec4 aC;uniform mat4 uVP;out vec2 u;out vec4 c;void main(){u=aU;c=aC;gl_Position=uVP*vec4(aP,1.);}`,
  quadF: `#version 300 es
precision mediump float;in vec2 u;in vec4 c;uniform sampler2D uT;out vec4 o;void main(){o=c*texture(uT,u).a;}`,
};
const SKINMESH = {}, TIER = ['#ff5747', '#e9eef1', '#38a3ff', '#b45cff', '#ff4040'], HEAD = '#ffd33d', tierHex = t => TIER[Math.max(0, t)];
const RGB = {}; const rgb = s => RGB[s] ||= hex(s);

class Renderer {
  constructor(cv, lowLat) {
    this.cv = cv; const gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: true, stencil: true, depth: true, desynchronized: !!lowLat, powerPreference: 'high-performance' }); if (!gl) throw new Error('webgl');
    const mk = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const q = gl.createShader(t); gl.shaderSource(q, s.replace('@common', GLSL.common)); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(q)); gl.attachShader(p, q); } gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); } return { p, u }; };
    this.W = mk(GLSL.worldV, GLSL.worldF); this.C = mk(GLSL.capV, GLSL.capF); this.Y = mk(GLSL.skyV, GLSL.skyF); this.Q = mk(GLSL.quadV, GLSL.quadF); this.H = mk(GLSL.handV.replace(/BX|BY|BW|BH/g, k => FLATBOX[['BX', 'BY', 'BW', 'BH'].indexOf(k)].toFixed(3)), GLSL.handF);
    this.land = this.vbo(this.terrain()); this.cover = null; this.gunMesh = null; this.gunKey = '';
    // 胶囊体网格 + 实例缓冲
    const D = [], seg = 16, rings = []; for (let i = 0; i <= 5; i++) rings.push([Math.PI - i / 5 * Math.PI / 2, 0]); for (let i = 0; i <= 5; i++) rings.push([Math.PI / 2 - i / 5 * Math.PI / 2, 1]);
    const at = (r, s) => { const [t, side] = rings[r], a = s / seg * TAU; return [Math.cos(a) * Math.sin(t), Math.sin(a) * Math.sin(t), Math.cos(t), side]; };
    for (let r = 0; r < rings.length - 1; r++) for (let s = 0; s < seg; s++) { const a = at(r, s), b = at(r, s + 1), c = at(r + 1, s + 1), d = at(r + 1, s); D.push(...a, ...b, ...c, ...a, ...c, ...d); }
    this.capN = D.length / 4; this.capVao = gl.createVertexArray(); gl.bindVertexArray(this.capVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(D), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.inst = new Float32Array((LIMIT.total * PARTS + 100) * 12); this.instB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); gl.bufferData(gl.ARRAY_BUFFER, this.inst.byteLength, gl.DYNAMIC_DRAW); for (let i = 1; i < 4; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, (i - 1) * 16); gl.vertexAttribDivisor(i, 1); }
    // 四边形批
    this.qv = new Float32Array(2400 * 54); this.qn = 0; this.qVao = gl.createVertexArray(); gl.bindVertexArray(this.qVao); this.qB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qB); gl.bufferData(gl.ARRAY_BUFFER, this.qv.byteLength, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 2, 12], [2, 4, 20]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 36, o); });
    gl.bindVertexArray(null); this.tex = gl.createTexture(); this.atlas();
    this.P = new Float32Array(16); this.V = new Float32Array(16); this.VP = new Float32Array(16); this.G = new Float32Array(16); this.O = new Float32Array(16); this.I = new Float32Array(16); for (let i = 0; i < 16; i += 5) this.I[i] = 1; this.M = new Float32Array(16);
    this.f = [0, 0, -1]; this.r = [1, 0, 0]; this.u = [0, 1, 0]; this.e = [0, 60, 0]; this.pt = [0, 0, 0]; this.gl3 = [0, 1, 0];
  }
  vbo(data) {
    const gl = this.gl, a = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 4, 40]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 56, o); }); gl.bindVertexArray(null); return { a, b, n: data.length / 14 };
  }
  // 皮肤网格算一次，画面丢了再回来时重新传给显卡就行
  skin() {
    if (this.hand) return this.hand; const gl = this.gl, m = SKINMESH.m ||= skinMesh(), a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, m.V, gl.STATIC_DRAW); [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 4, 9], [4, 4, 13], [5, 1, 17]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 72, o * 4); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.Q, gl.STATIC_DRAW); gl.bindVertexArray(null); return this.hand = { a, n: m.Q.length };
  }
  // 画几只手。L 是 Hand 的列表，要在画枪的那一层里叫
  hands(L) {
    if (!L.length || !this.glove) return; const gl = this.gl, m = this.skin(), u = this.H.u, W = this.W.u; gl.useProgram(this.H.p); gl.uniformMatrix4fv(u.uVP, false, this.G); gl.uniform3fv(u.uL, this.gl3); gl.uniform1i(u.uC, 0); gl.uniform1i(u.uD, 1); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.glove[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.glove[0]); gl.bindVertexArray(m.a); for (const h of L) { gl.uniform4fv(u['uB[0]'], h.B); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); } gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.useProgram(this.W.p);
  }
  // 换手套：两张画布，一张是颜色，一张是高低和光泽
  setGlove(id, c) {
    const k = id === 'own' ? id + c : id; if (k === this.gloveKey) return; this.gloveKey = k; const gl = this.gl, L = paintGlove(id, c); this.glove ||= [gl.createTexture(), gl.createTexture()]; L.forEach((cv, i) => { gl.bindTexture(gl.TEXTURE_2D, this.glove[i]); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }); gl.bindTexture(gl.TEXTURE_2D, this.tex);
  }
  drop(m) { if (m) { this.gl.deleteVertexArray(m.a); this.gl.deleteBuffer(m.b); } }
  // 峡谷：地面、层状岩壁、远处平顶山
  terrain() {
    const m = new Mesh(), r = makeRng(20), H = ['#9a5836', '#bd7547', '#a55f39', '#cb8d59', '#b26a41', '#d6a06b', '#c78a58'].map(hex);
    m.quad([-1700, 0, 900], [1700, 0, 900], [1700, 0, -4700], [-1700, 0, -4700], hex('#cda37a'), 1, [0, 1, 0]);
    const path = []; const edge = (x0, z0, x1, z1, nx, nz, h) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 210); for (let i = 0; i < n; i++) path.push([lerp(x0, x1, i / n), lerp(z0, z1, i / n), nx, nz, h]); };
    edge(-1500, 700, -1500, -4500, -1, 0, 1); edge(-1500, -4500, 1500, -4500, 0, -1, .5); edge(1500, -4500, 1500, 700, 1, 0, 1); edge(1500, 700, -1500, 700, 0, 1, .9);
    const ys = [0, 85, 200, 330, 470, 640, 830], ds = [0, 26, 40, 150, 172, 300, 330], n = path.length; let hs = path.map(p => p[4] * (.72 + r() * .62)); for (let k = 0; k < 2; k++) hs = hs.map((v, i) => (v * 2 + hs[(i + 1) % n] + hs[(i + n - 1) % n]) / 4);
    const grid = path.map((p, i) => { const q = path[(i + n - 1) % n], cx = (p[2] + q[2]) / 2, cz = (p[3] + q[3]) / 2; return ys.map((y, k) => { const d = ds[k] * (.7 + r() * .6) + (k ? r() * 46 : 0); return [p[0] + cx * d + (k ? (r() - .5) * 40 * Math.abs(cz) : 0), y * hs[i] + (k ? r() * 24 : 0), p[1] + cz * d + (k ? (r() - .5) * 40 * Math.abs(cx) : 0)]; }).concat([[p[0] + cx * 2600, 760 * hs[i] + 240 + r() * 200, p[1] + cz * 2600]]); });
    for (let i = 0; i < n; i++) { const a = grid[i], b = grid[(i + 1) % n]; for (let k = 0; k < a.length - 1; k++) { const c = H[(k + (r() < .2 ? 1 : 0)) % H.length], f = k === a.length - 2 ? 3 : 2; m.tri(b[k], a[k], a[k + 1], c, f); m.tri(b[k], a[k + 1], b[k + 1], c, f); } }
    for (let i = 0; i < 15; i++) {
      const a = (-78 + i * 11 + r() * 6) * DEG, d = 8200 + r() * 9000, x = Math.sin(a) * d, z = -Math.cos(a) * d - 1500, w = 700 + r() * 1500, h = 1300 + r() * 2300, s = 9, prof = [[1.5, 0], [1.12, .34], [1, .40], [.9, .74], [.84, .78], [.78, 1]], ring = prof.map(([q, y]) => Array.from({ length: s }, (_, j) => { const t = j / s * TAU, k = w * q * (.82 + .3 * Math.sin(j * 2.3 + i * 1.7)); return [x + Math.cos(t) * k, y * h, z + Math.sin(t) * k * .8]; }));
      for (let k = 0; k < ring.length - 1; k++) for (let j = 0; j < s; j++) { const q = (j + 1) % s, c = H[(k + i) % H.length]; m.tri(ring[k][q], ring[k][j], ring[k + 1][j], c, 2); m.tri(ring[k][q], ring[k + 1][j], ring[k + 1][q], c, 2); }
      const top = ring.at(-1); for (let j = 1; j < s - 1; j++) m.tri(top[0], top[j + 1], top[j], H[5], 3);
    }
    m.quad([-40000, -30, 40000], [40000, -30, 40000], [40000, -30, -40000], [-40000, -30, -40000], hex('#c99a6d'), 3, [0, 1, 0]);
    return new Float32Array(m.v);
  }
  // kick：给高墙画上砖缝和一条绿带，蹬墙跳时看得出自己在升还是在落。平视时准星落在绿带里，蹬的高度就正好
  brick(m, q, top) {
    const [x0, , z0, x1, , z1] = q, s = hex('#a69d8b'), g = hex('#8fcf9f'), e = hex('#2f9a5f'), wrap = (y0, y1, d, c) => m.box(x0 - d, y0, z0 - d, x1 + d, y1, z1 + d, c), lo = MOVE.eye + CLIMB.mini, hi = MOVE.eye + CLIMB.green;
    for (let i = 1; i * M < top; i++) wrap(i * M - .7, i * M + .7, .15, s); for (let i = 0; i * M < top; i++) for (let x = x0 + (i % 2 ? .5 : 1) * 1.5 * M; x < x1 - 8; x += 1.5 * M) m.box(x - .7, i * M, z0 - .15, x + .7, Math.min(top, (i + 1) * M), z1 + .15, s);
    wrap(lo, hi, .3, g); for (const y of [lo, hi]) wrap(y - 1, y + 1, .45, e);
    // 地上两条线，画在朝着场地中间的那一面：橙线滑铲，绿线起跳
    const s0 = z0 + z1 < 0 ? 1 : -1, z = s0 > 0 ? z1 : z0; for (const [d, c] of [[CLIMB.run[0], hex('#ff8a3d')], [CLIMB.run[1], e]]) { const at = z + s0 * (d + MOVE.hull); m.box(x0, 0, at - 2, x1, .3, at + 2, c); }
  }
  setCover(boxes, kick) {
    this.drop(this.cover); const m = new Mesh(), a = hex('#d2cdc0'), b = hex('#41464b'), c = hex('#c7362b');
    for (const q of boxes) { const h = q[4], cap = Math.min(5, h * .2); m.box(q[0], 0, q[2], q[3], h - cap, q[5], a); m.box(q[0] - .8, h - cap, q[2] - .8, q[3] + .8, h, q[5] + .8, b); if (h > 60) m.box(q[0] - .3, h - cap - 5, q[2] - .3, q[3] + .3, h - cap - 2.4, q[5] + .3, c); if (kick && h > 140) this.brick(m, q, h - cap); }
    this.cover = m.v.length ? this.vbo(new Float32Array(m.v)) : null;
  }
  setGun(w, optic) { const k = w.id + optic.id; if (k === this.gunKey) return; this.gunKey = k; const g = buildGun(w, optic); this.drop(this.gunMesh); this.gunMesh = this.vbo(g.v); this.gunInfo = g; g.dual = !!w.dual; g.hold = gripsOf(w); }
  // 传家宝：拿的是哪把、什么颜色，变了才重新拼
  setBlade(id, c) {
    const k = id + (c || ''); if (k === this.bladeKey) return; this.bladeKey = k; const mk = f => { const m = new Mesh(), info = f(m); return [this.vbo(new Float32Array(m.v)), info]; }; if (!this.blade) this.blade = { arm: mk(buildArm)[0], parts: {} };
    const B = this.blade, C = c?.map(hex); this.drop(B.item); for (const p in B.parts) this.drop(B.parts[p]); B.item = B.info = null; B.parts = {}; B.glow = C ? C[2] : [1, 1, 1]; B.fit = HOLD[id] ? holdOf(id) : null; if (BUILD[id]) [B.item, B.info] = mk(m => BUILD[id](m, ...C)); for (const p in PIECES[id]) B.parts[p] = mk(m => PIECES[id][p](m, ...C))[0];
  }
  // 字形图集：只有数字和少量符号，给伤害数字、距离标记、准星刻度用
  atlas() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 8, 8); x.font = '700 84px "Barlow Condensed","Arial Narrow",Arial,sans-serif'; x.textBaseline = 'alphabetic'; this.gly = {}; let px = 14;
    for (const ch of '0123456789.-+%m×°') { const w = x.measureText(ch).width; x.fillText(ch, px, 92); this.gly[ch] = [px / 1024, 14 / 128, (px + w) / 1024, 108 / 128, w / 94]; px += Math.ceil(w) + 6; }
    // 柔光圆点
    const g = x.createRadialGradient(960, 64, 0, 960, 64, 60); g.addColorStop(0, '#fff'); g.addColorStop(.35, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(900, 4, 120, 120); this.dot = [900 / 1024, 4 / 128, 1020 / 1024, 124 / 128];
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  resize(w, h) { if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.w = w; this.h = h; }

  // ── 四边形批：颜色为 [r,g,b]，a 不透明度，add=1 时叠加发光 ──
  vtx(i, x, y, z, u, v, c, a, add) { const q = this.qv, k = i * 9; q[k] = x; q[k + 1] = y; q[k + 2] = z; q[k + 3] = u; q[k + 4] = v; q[k + 5] = c[0] * a; q[k + 6] = c[1] * a; q[k + 7] = c[2] * a; q[k + 8] = add ? 0 : a; }
  quad(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, c, a, add, uv) {
    if (this.qn >= 2399) return; const i = this.qn++ * 6, t = uv || WHITE; this.vtx(i, ax, ay, az, t[0], t[3], c, a, add); this.vtx(i + 1, bx, by, bz, t[2], t[3], c, a, add); this.vtx(i + 2, cx, cy, cz, t[2], t[1], c, a, add); this.vtx(i + 3, ax, ay, az, t[0], t[3], c, a, add); this.vtx(i + 4, cx, cy, cz, t[2], t[1], c, a, add); this.vtx(i + 5, dx, dy, dz, t[0], t[1], c, a, add);
  }
  rect(x, y, w, h, c, a = 1) { this.quad(x, y + h, 0, x + w, y + h, 0, x + w, y, 0, x, y, 0, c, a); }
  line(x0, y0, x1, y1, w, c, a = 1) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; this.quad(x0 - nx, y0 - ny, 0, x1 - nx, y1 - ny, 0, x1 + nx, y1 + ny, 0, x0 + nx, y0 + ny, 0, c, a); }
  disc(x, y, r, c, a = 1, add) { this.quad(x - r, y + r, 0, x + r, y + r, 0, x + r, y - r, 0, x - r, y - r, 0, c, a, add, this.dot); }
  // 圆弧：从 a0 到 a1（度，0 朝右，顺时针）
  arc(x, y, r, a0, a1, w, c, a = 1, n = 12) { let px, py; for (let i = 0; i <= n; i++) { const q = lerp(a0, a1, i / n) * DEG, X = x + Math.cos(q) * r, Y = y + Math.sin(q) * r; if (i) this.line(px, py, X, Y, w, c, a); px = X; py = Y; } }
  tri(ax, ay, bx, by, cx, cy, c, a) { this.quad(ax, ay, 0, bx, by, 0, cx, cy, 0, cx, cy, 0, c, a); }
  // 贴着屏幕边缘的一圈光，往里很快变淡，不挡准星周围。k 是上、右、下、左各自的强度，中间平滑过渡
  glow([t, r, b, l], c) {
    const W = this.w / 2, H = this.h / 2, F = [[.8, 0], [.9, .13], [1, .45], [1.14, .78], [1.46, 1]], N = 40, at = i => { const a = i / N * TAU, x = Math.cos(a), y = Math.sin(a); return [x, y, (x > 0 ? r : l) * x * x + (y > 0 ? b : t) * y * y]; }; let p = at(0);
    for (let i = 1; i <= N; i++) { const q = at(i); if (p[2] + q[2] > .008) for (let j = 0; j < 4 && this.qn < 2399; j++) { const [u, m] = F[j], [v, n] = F[j + 1], k = this.qn++ * 6, P = [[p, u, m], [q, u, m], [q, v, n], [p, v, n]]; [0, 1, 2, 0, 2, 3].forEach((g, o) => { const [e, f, w] = P[g]; this.vtx(k + o, W + e[0] * W * f, H + e[1] * H * f, 0, WHITE[0], WHITE[1], c, e[2] * w, 0); }); } p = q; }
  }
  textW(s, size) { let w = 0; for (const ch of s) w += (this.gly[ch]?.[4] ?? .3) * size; return w; }
  text(s, x, y, size, c, a = 1, align = 0) { x -= this.textW(s, size) * align; for (const ch of s) { const g = this.gly[ch]; if (!g) { x += size * .3; continue; } const w = g[4] * size; this.quad(x, y, 0, x + w, y, 0, x + w, y - size, 0, x, y - size, 0, c, a, 0, g); x += w; } }
  // 带深色描边的字，任何背景上都读得清
  label(s, x, y, size, c, a = 1, align = .5) { const d = Math.max(1, size * .055); for (const [ox, oy] of OUTLINE) this.text(s, x + ox * d, y + oy * d, size, BLACK, a * .5, align); this.text(s, x, y, size, c, a, align); }
  flush(vp) { const gl = this.gl; if (!this.qn) return; gl.useProgram(this.Q.p); gl.uniformMatrix4fv(this.Q.u.uVP, false, vp); gl.bindVertexArray(this.qVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.qB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.qv.subarray(0, this.qn * 54)); gl.drawArrays(gl.TRIANGLES, 0, this.qn * 6); this.qn = 0; }

  camera(v, shift) {
    const { f, r, u, e, V } = this, y = v.yaw * DEG, p = v.pitch * DEG, cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(y), sy = Math.sin(y); f[0] = sy * cp; f[1] = sp; f[2] = -cy * cp; r[0] = cy; r[1] = 0; r[2] = sy; u[0] = -sy * sp; u[1] = cp; u[2] = cy * sp; e[0] = v.x; e[1] = v.y; e[2] = v.z;
    if (v.roll) { const c = Math.cos(v.roll * DEG), s = Math.sin(v.roll * DEG); for (let i = 0; i < 3; i++) { const a = r[i], b = u[i]; r[i] = a * c + b * s; u[i] = b * c - a * s; } }
    V[0] = r[0]; V[4] = r[1]; V[8] = r[2]; V[1] = u[0]; V[5] = u[1]; V[9] = u[2]; V[2] = -f[0]; V[6] = -f[1]; V[10] = -f[2]; V[3] = V[7] = V[11] = 0; V[15] = 1; for (let i = 0; i < 3; i++) V[12 + i] = -(V[i] * e[0] + V[4 + i] * e[1] + V[8 + i] * e[2]);
    this.asp = this.w / this.h; this.fov = v.fov; persp4(this.P, v.fov, this.asp, 3, 60000, shift || 0); mul4(this.VP, this.P, this.V); this.shift = shift || 0; this.pxDeg = this.h / 2 / Math.tan(v.fov * DEG / 2);
  }
  // 世界坐标 → 屏幕像素；在身后返回 null
  project(x, y, z) { const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < 1) return null; const o = this.pt; o[0] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w; o[1] = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h; o[2] = w; return o; }

  // fr: { v 相机, targets, tint, fx, vm 枪, S, shift, game, pull 压枪方向 }
  draw(fr) {
    const gl = this.gl, { u, r, f, e } = this; if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.w, this.h); this.camera(fr.v, fr.shift); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST);
    // 地形与掩体
    gl.useProgram(this.W.p); gl.uniformMatrix4fv(this.W.u.uVP, false, this.VP); gl.uniformMatrix4fv(this.W.u.uM, false, this.I); gl.uniform3fv(this.W.u.uL, SUN); gl.uniform3fv(this.W.u.uEye, e); gl.uniform1f(this.W.u.uMode, 0); gl.bindVertexArray(this.land.a); gl.drawArrays(gl.TRIANGLES, 0, this.land.n); if (this.cover) { gl.bindVertexArray(this.cover.a); gl.drawArrays(gl.TRIANGLES, 0, this.cover.n); }
    // 靶子实例
    let n = 0; const I = this.inst, S = fr.S;
    for (const t of fr.targets) {
      const fade = t.alive ? Math.min(1, t.age / .12 + .2) : t.fall ? clamp((1.02 - t.deadT) / .25, 0, 1) : clamp(1 - t.deadT / .22, 0, 1); if (fade <= 0 || t.gone) continue; const near = Math.hypot(t.x - e[0], t.z - e[2]) < 20 * M, fl = t.alive ? Math.max(0, 1 - t.hitT / .06) * .26 * S.flash : t.fall ? Math.max(0, 1 - t.deadT / .1) * .4 * S.flash : .4 * S.flash, rim = near ? .95 : .55;
      for (let i = 0; i < t.n; i++) { const c = t.caps, a = i * 8, k = n++ * 12, ball = t.kind === 'ball'; I[k] = c[a]; I[k + 1] = c[a + 1]; I[k + 2] = c[a + 2]; I[k + 3] = c[a + 6]; I[k + 4] = c[a + 3]; I[k + 5] = c[a + 4]; I[k + 6] = c[a + 5]; I[k + 7] = ball ? 3 : c[a + 7]; I[k + 8] = fl; I[k + 9] = rim; I[k + 10] = t.yaw * DEG; I[k + 11] = fade; }
    }
    // 跳伞塔：地上的底座，顶上的气球
    const cap = (x, a, z, b, r, g) => { const k = n++ * 12; I[k] = I[k + 4] = x; I[k + 1] = a; I[k + 5] = b; I[k + 2] = I[k + 6] = z; I[k + 3] = r; I[k + 7] = g; I[k + 8] = 0; I[k + 9] = .1; I[k + 10] = 0; I[k + 11] = 1; };
    for (const [x, z] of (fr.game?.ropes || []).slice(0, 48)) { cap(x, 0, z, 12, 9, 2); cap(x, LIFT.top + 320, z, LIFT.top + 420, 300, 4); }
    if (n) { gl.useProgram(this.C.p); gl.uniformMatrix4fv(this.C.u.uVP, false, this.VP); gl.uniform3fv(this.C.u.uL, SUN); gl.uniform3fv(this.C.u.uEye, e); gl.uniform3fv(this.C.u.uTint, rgb(S.tint)); gl.uniform1f(this.C.u.uMode, 0); gl.bindBuffer(gl.ARRAY_BUFFER, this.instB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, I.subarray(0, n * 12)); gl.bindVertexArray(this.capVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.capN, n); }
    // 天空最后画：只有没被挡住的像素要算，高帧率时省下不少显卡时间
    const th = Math.tan(this.fov * DEG / 2), tw = th * this.asp; gl.useProgram(this.Y.p); gl.depthMask(false); gl.uniform3f(this.Y.u.uF, f[0] - r[0] * tw * this.shift, f[1] - r[1] * tw * this.shift, f[2] - r[2] * tw * this.shift); gl.uniform3f(this.Y.u.uR, r[0] * tw, r[1] * tw, r[2] * tw); gl.uniform3f(this.Y.u.uU, u[0] * th, u[1] * th, u[2] * th); gl.uniform3fv(this.Y.u.uL, SUN); if (this.Y.u.uEye) gl.uniform3fv(this.Y.u.uEye, e); gl.bindVertexArray(this.qVao); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
    // 平面阴影：用模板缓冲避免重叠处变黑
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -2);
    if (n) { gl.useProgram(this.C.p); gl.bindVertexArray(this.capVao); gl.uniform1f(this.C.u.uMode, 2); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.capN, n); } if (this.cover) { gl.useProgram(this.W.p); gl.uniform1f(this.W.u.uMode, 2); gl.bindVertexArray(this.cover.a); gl.drawArrays(gl.TRIANGLES, 0, this.cover.n); }
    gl.disable(gl.STENCIL_TEST); gl.polygonOffset(-2, -6);
    // 地面距离标记、弹孔、粒子、弹道
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.useProgram(this.Q.p); gl.uniform1i(this.Q.u.uT, 0);
    for (const d of [10, 20, 30, 40, 50, 75, 100]) for (const s of [-1, 1]) { const t = d + 'm', h = 46 + d * .7, W = this.textW(t, h); let x = s * (210 + d * 3) - W / 2; const z = -d * M - 8; for (const ch of t) { const g = this.gly[ch], w = g[4] * h; this.quad(x, .5, z, x + w, .5, z, x + w, .5, z - h * 1.5, x, .5, z - h * 1.5, WHITE3, .5, 0, g); x += w; } }
    fr.fx.world(this, fr); this.flush(this.VP); gl.disable(gl.POLYGON_OFFSET_FILL);
    // 枪
    const mel = fr.vm?.mel, wear = fr.vm?.show === 'hand', show = fr.vm?.show === 'heir' || wear, melee = mel && this.blade && (wear ? this.glove : show ? this.blade.item : fr.game && (mel.on || mel.grip));
    if (melee || (fr.vm && this.gunMesh && !show && !(fr.game?.away && fr.vm.dr >= 1))) {
      gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); persp4(this.G, 50, this.asp, .5, 400, fr.shift || 0, fr.vm.show ? fr.vm.lift || 0 : 0); gl.useProgram(this.W.p); gl.uniformMatrix4fv(this.W.u.uVP, false, this.G); const k = this.V, q = this.gl3; q[0] = k[0] * SUN[0] + k[4] * SUN[1] + k[8] * SUN[2]; q[1] = Math.abs(k[1] * SUN[0] + k[5] * SUN[1] + k[9] * SUN[2]) + .3; q[2] = k[2] * SUN[0] + k[6] * SUN[1] + k[10] * SUN[2] + .25; gl.uniform3fv(this.W.u.uL, q); gl.uniform3f(this.W.u.uEye, 0, 0, 0); gl.uniform1f(this.W.u.uMode, 1);
      if (wear) mel.pair(this); else if (melee) { mel.draw(this, show); gl.enable(gl.BLEND); gl.depthMask(false); mel.after(this, 0, show); this.flush(this.G); gl.depthMask(true); }
      else { gl.bindVertexArray(this.gunMesh.a); for (const s of this.gunInfo.dual ? [1, -1] : [1]) { gl.uniformMatrix4fv(this.W.u.uM, false, fr.vm.matrix(this.M, this.gunInfo, s)); gl.drawArrays(gl.TRIANGLES, 0, this.gunMesh.n); if (!fr.vm.show) fr.vm.arms(this, this.M, s); } gl.enable(gl.BLEND);
      fr.vm.flashes(this, fr); this.flush(this.G); }
    }
    // 屏幕层
    gl.disable(gl.DEPTH_TEST); this.O.fill(0); this.O[0] = 2 / this.w; this.O[5] = -2 / this.h; this.O[10] = 1; this.O[12] = -1; this.O[13] = 1; this.O[15] = 1; if (fr.game) fr.fx.screen(this, fr); this.flush(this.O);
  }
}
const WHITE = [2 / 1024, 2 / 128, 6 / 1024, 6 / 128], WHITE3 = [1, 1, 1], BLACK = [0, 0, 0], OUTLINE = [[-1, 0], [1, 0], [0, -1], [0, 1]];

// ── 手里的枪：位置、后坐动画、摆动 ──
class Viewmodel {
  constructor() { this.p = { z: 0, r: 0, u: 0, s: 0 }; this.v = { z: 0, r: 0, u: 0, s: 0 }; this.L = { p: { z: 0, r: 0, u: 0, s: 0 }, v: { z: 0, r: 0, u: 0, s: 0 } }; this.side = 1; this.m = new Float32Array(16); this.sx = this.sy = 0; this.sp = this.rl = this.dr = this.cr = 0; this.z = 0; this.fl = 9; this.show = null; this.bob = 0; this.t = 0; this.spin = 0; this.mv = this.land = this.slide = 0; this.mel = new Blade(); this.reset(); }
  reset() { this.dip = this.wide = this.roll = this.lean = this.tilt = this.runT = this.over = this.jolt = this.joltV = 0; }
  // 被打中时画面往旁边歪一下再弹回来。只是侧倾，准星的位置不动
  hit(side, k) { this.joltV += side * k; }
  camera(dt, g, dyaw) {
    const p = g.pl, v = Math.hypot(p.vx, p.vz), go = (a, b, up, dn) => { const s = (a * b >= 0 && Math.abs(b) > Math.abs(a) ? up : dn) * dt; return a + clamp(b - a, -s, s); };          // 每秒最多变多少度：加大时 up，减小时 dn
    this.runT = p.sprinting ? this.runT + dt : 0; this.dip = clamp(this.dip + (!p.sprinting ? -dt / .15 : this.runT > .2 ? dt / .8 : 0), 0, 1); if (this.calm) return; this.wide = clamp(this.wide + (p.sliding || p.mb ? dt : -dt) / .25, 0, 1);
    const side = p.sliding && v > 1 ? (p.vx * Math.cos(p.yaw * DEG) + p.vz * Math.sin(p.yaw * DEG)) / v * Math.min(1, v / 400) : 0; this.lean = go(this.lean, p.sprinting ? -2 * clamp(dyaw / 120, -1, 1) : 0, 2, p.sprinting ? 2 : 8); this.tilt = go(this.tilt, 15 * side, 5, p.sliding ? 2.5 : 15); for (let n = Math.ceil(dt / .004), h = dt / n; n-- > 0;) { this.joltV = (this.joltV - 300 * this.jolt * h) / (1 + 20 * h); this.jolt += this.joltV * h; } this.roll = this.lean + this.tilt + this.jolt + p.tip;
  }
  shot(w, z, rng) { const h = w.b * (w.pel ? w.pel.p.length : 1), k = clamp(.5 + h / 45, .6, 2.6) * lerp(1, .55, z); this.side = w.dual ? -this.side : 1; const v = this.side < 0 ? this.L.v : this.v; v.z += 26 * k; v.u += (w.pel || w.mode === 'semi' ? 95 : 34) * k * lerp(1, .35, z); v.r += (rng() - .5) * 150 * k * lerp(1, .5, z); v.s += (rng() - .5) * 12 * k * lerp(1, .3, z); this.fl = 0; this.spin = rng() * TAU; }
  update(dt, g, dyaw, dpitch) {
    for (const o of [this, this.L]) for (const [k, s, c] of [['z', 420, 26], ['u', 320, 22], ['r', 300, 20], ['s', 300, 22]]) { let n = Math.max(1, Math.ceil(dt / .004)); const h = dt / n; while (n--) { o.v[k] = (o.v[k] - s * o.p[k] * h) / (1 + c * h); o.p[k] += o.v[k] * h; } }
    this.t += dt; this.fl += dt; if (!g) return this.mel.update(dt, null, this); const q = g.gun, e = 1 - Math.exp(-dt * 14); this.z = q.z; const lim = v => clamp(v, -5, 5); this.sx += (lim(-dyaw * .35) - this.sx) * e; this.sy += (lim(dpitch * .3) - this.sy) * e;
    this.sp += ((g.pl.sprinting ? 1 : 0) - this.sp) * (1 - Math.exp(-dt * 11)); const rt = q.reloading ? clamp(q.t / q.dur, 0, 1) : 0; this.rl += ((q.reloading ? Math.sin(Math.min(1, rt * 1.12) * Math.PI) ** .55 : 0) - this.rl) * (1 - Math.exp(-dt * 16)); this.rt = rt;
    this.camera(dt, g, dyaw); this.over += ((g.pl.mt && !g.pl.hands ? 1 : 0) - this.over) * (1 - Math.exp(-dt * 13)); this.dr = g.mel.t < (g.away ? MEL.dur : MEL.back) ? 1 : g.swapTo >= 0 || g.away || g.pl.hands ? Math.min(1, this.dr + dt / .16) : q.state === 'draw' ? 1 - smooth(0, 1, q.t / q.dur) : Math.max(0, this.dr - dt * 6); this.bob = g.pl.bob; this.mv = clamp(Math.hypot(g.pl.vx, g.pl.vz) / 173, 0, 1.5) * (g.pl.ground && !g.pl.sliding ? 1 : .15); this.land = g.pl.land; this.slide = g.pl.sliding ? 1 : 0; this.op = q.optic.id; this.mel.update(dt, g, this);
  }
  matrix(o, G, side = 1) {
    let x, y, z, a, b, c; const p = side < 0 ? this.L.p : this.p;                                  // a 左右转、b 抬头、c 侧倾（度）；side = −1 是左手那把
    if (this.show) {
      // 展示：侧身慢慢转，绕枪的中点旋转，长短枪都完整入画
      const t = this.t, mid = (G.muz[1] + G.back) / 2, len = G.muz[1] - G.back; a = 74 + Math.sin(t * .35) * 16; b = 4 + Math.sin(t * .6) * 1.6; c = 0; const A = a * DEG, D = Math.max(24, len * 1.16 / (.9326 * (this.fit || 1))); x = -mid * Math.sin(A); y = .6 + Math.sin(t * .9) * .15 - mid * Math.sin(b * DEG); z = -D + mid * Math.cos(A); if (G.dual) { x += side * 1.2; y -= side * 2.6; z += side * 1.5 - 5; }
    }
    else {
      const k = G.dual ? 0 : smooth(0, 1, this.z), h = 1 - k, aim = G.dual ? smooth(0, 1, this.z) : 0, bob = this.mv * lerp(1, .12, k), s = this.sp * h, dz = { iron: 13, x1: 11.2, x2: 10.4, x3: 8.8, x4: 7.6 }[this.op] || 11;
      x = lerp(G.pistol ? 4.4 : 5.2, 0, k) + Math.sin(this.bob * Math.PI) * .32 * bob + this.sx * .055 * lerp(1, .35, k) + p.s * .02 - s * 3; y = lerp(G.pistol ? -5.2 : -6.5, -G.sh, k) - Math.abs(Math.cos(this.bob * Math.PI)) * .26 * bob + this.sy * .05 * lerp(1, .3, k) - this.land * 1.1 * lerp(1, .25, k) - this.rl * 2.2 - this.dr * 9 - s * 1.2 - this.over * 2.6;
      z = -lerp(G.pistol ? 20 : 17.5, dz, k) + p.z * lerp(1, .8, k) + this.rl * 1.2; a = lerp(-3, 0, k) + this.sx * .5 * h - s * 34 + this.rl * 10; b = lerp(1.2, this.op === 'iron' ? 0 : -3, k) + p.u * .055 + this.sy * .4 * h - this.dr * 48 - s * 9 + this.rl * (12 + 4 * Math.sin((this.rt || 0) * 9)); c = lerp(-1.5, 0, k) + p.r * .02 + this.rl * 24 + s * 8 + this.slide * 9 * h + this.over * 16;
      // 双持：按住瞄准键两把枪往中间收一点；左手那把是右手的镜像，只有惯性晃动两边同向
      if (G.dual) { x -= aim * 1.1; y += aim * .5; if (side < 0) { const w = this.sx * .055, q = this.sx * .5; x = -(x - w) + w; a = -(a - q) + q; c = -c; } }
      // 绕瞄准线抬头，开镜时准星不会跑偏
      const S = G.sh * k; const B = b * DEG; y += S - S * Math.cos(B); z -= S * Math.sin(B) * -1;
    }
    const A = -a * DEG, B = b * DEG, C = -c * DEG, ca = Math.cos(A), sa = Math.sin(A), cb = Math.cos(B), sb = Math.sin(B), cc = Math.cos(C), sc = Math.sin(C);
    o[0] = ca * cc + sa * sb * sc; o[1] = cb * sc; o[2] = -sa * cc + ca * sb * sc; o[3] = 0; o[4] = -ca * sc + sa * sb * cc; o[5] = cb * cc; o[6] = sa * sc + ca * sb * cc; o[7] = 0; o[8] = sa * cb; o[9] = -sb; o[10] = ca * cb; o[11] = 0; o[12] = x; o[13] = y; o[14] = z; o[15] = 1; if (side === this.side) this.m.set(o); this.info = G; return o;
  }
  // 拿枪的手：跟着枪走，手肘在屏幕外面。双持时左手就是右手的镜像；M 已经是那把枪的位置
  arms(R, M, side) {
    const H = this.hands ||= [new Hand(), new Hand()], h = this.info.hold, L = [], F = this.Mf ||= new Float32Array(16), go = (i, m, q, e) => { L.push(H[i].set(m, q.G, q.pose, e)); }; F.set(M); F[0] = -F[0]; F[1] = -F[1]; F[2] = -F[2];
    if (side < 0) go(1, F, h.r, flipX(ELBOW_LOW)); else { go(0, M, h.r, h.r.g.yaw ? ELBOW_WIDE : ELBOW_LOW); if (h.l) { const e = ELBOW_FORE, k = this.rl; go(1, F, h.l, [e[0] - 9 * k, e[1] + 9 * k, e[2] - 4 * k]); } } const gl = R.gl, a = R.blade?.arm; if (a) { gl.bindVertexArray(a.a); for (const q of L) { gl.uniformMatrix4fv(R.W.u.uM, false, q.S); gl.drawArrays(gl.TRIANGLES, 0, a.n); } } R.hands(L); gl.bindVertexArray(R.gunMesh.a);
  }
  flashes(R, fr) {
    if (this.show || this.fl > .045 || !fr.S.flash) return; const m = this.m, G = this.info, y = G.muz[0], z = -G.muz[1] - 1, X = m[4] * y + m[8] * z + m[12], Y = m[5] * y + m[9] * z + m[13], Z = m[6] * y + m[10] * z + m[14], a = (1 - this.fl / .045) * fr.S.flash * lerp(1, .5, this.z), c = [1, .82, .5], s = 5.2;
    R.quad(X - s, Y - s, Z, X + s, Y - s, Z, X + s, Y + s, Z, X - s, Y + s, Z, c, a * .55, 1, R.dot); for (let i = 0; i < 3; i++) { const t = this.spin + i * 2.09, l = 4.6, w = .55, dx = Math.cos(t), dy = Math.sin(t); R.quad(X - dy * w, Y + dx * w, Z, X + dx * l, Y + dy * l, Z, X + dx * l, Y + dy * l, Z, X + dy * w, Y - dx * w, Z, [1, .9, .66], a * .8, 1); }
  }
}

// ── 特效：粒子、弹孔、弹道、伤害数字、准星、命中标记 ──
const JET = hex('#ffb066'), ROPE = hex('#23262a');
class Fx {
  constructor() { this.parts = Array.from({ length: 260 }, () => ({ l: 0 })); this.pi = 0; this.decals = []; this.reset(); this.rng = Math.random; }
  reset() { for (const p of this.parts) p.l = 0; this.decals.length = 0; this.nums = []; this.stack = new Map(); this.hit = { t: 9, c: WHITE3, k: 0 }; this.hurts = []; this.recPath = null; this.mb = null; this.rush = this.eS = this.eR = this.crack = this.beatT = 0; this.side = [0, 0, 0, 0]; this.hex = []; this.shard = []; }
  burst(x, y, z, n, sp, c, size, life, add, g = 500, dir) { for (let i = 0; i < n; i++) { const p = this.parts[this.pi = (this.pi + 1) % this.parts.length], a = this.rng() * TAU, u = this.rng() * 2 - 1, s = Math.sqrt(1 - u * u), v = sp * (.35 + this.rng()); p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * s * v + (dir ? dir[0] * sp : 0); p.vy = Math.abs(u) * v * .8 + (dir ? dir[1] * sp : 0); p.vz = Math.sin(a) * s * v + (dir ? dir[2] * sp : 0); p.l = p.m = life * (.6 + this.rng() * .6); p.s = size * (.6 + this.rng() * .8); p.c = c; p.add = add; p.g = g; } }
  event(e, g, S) {
    if (e.k === 'hit') {
      const col = rgb(e.head ? HEAD : tierHex(e.tier)); this.hit.t = 0; this.hit.c = e.kill ? rgb('#ff4b3a') : col; this.hit.k = e.kill ? 1 : 0; this.hit.h = e.head;
      if (e.d > 0) { const last = this.nums.at(-1); if (last && last.id === e.id && last.o === e.t) { last.v += e.d; last.h ||= e.head; if (e.tier < 0) last.r = -1; } else this.nums.push({ id: e.id, o: e.t, v: e.d, h: e.head, r: e.tier, t: 0, x: e.x, y: e.y, z: e.z, sx: 14 + this.rng() * 26, sy: -8 - this.rng() * 22 }); if (this.nums.length > 60) this.nums.shift();
        const s = this.stack.get(e.t); if (s && s.t < 1.1 && !s.k) { s.v += e.d; s.t = 0; s.h = e.head; s.r = e.tier; s.k = e.kill; s.b = 0; } else this.stack.set(e.t, { v: e.d, t: 0, h: e.head, r: e.tier, k: e.kill, b: 0 }); }
      if (S.particles) { this.burst(e.x, e.y, e.z, 4, 120, col, 1.5, .22, 1, 300); if (e.broke) this.burst(e.x, e.y, e.z, 22, 260, rgb(tierHex(e.tier)), 2.4, .45, 1, 420); if (e.kill) this.burst(e.t.x, e.t.kind === 'man' ? e.t.y + 44 * e.t.size : e.t.y, e.t.z, 26, 210, rgb(S.tint), 3, .5, 0, 380); }
    } else if (e.k === 'wall') { const b = e.b, n = !b ? 1 : 0; if (this.decals.length > 90) this.decals.shift(); let nx = 0, ny = 1, nz = 0; if (b) { ny = 0; const d = [Math.abs(e.x - b[0]), Math.abs(e.x - b[3]), Math.abs(e.z - b[2]), Math.abs(e.z - b[5]), Math.abs(e.y - b[4])], i = d.indexOf(Math.min(...d)); nx = i === 0 ? -1 : i === 1 ? 1 : 0; nz = i === 2 ? -1 : i === 3 ? 1 : 0; ny = i === 4 ? 1 : 0; } this.decals.push({ x: e.x, y: e.y, z: e.z, nx, ny, nz, t: 0 }); if (S.particles) this.burst(e.x + nx * 2, e.y + ny * 2, e.z + nz * 2, 4, 70, rgb(n ? '#d8b48c' : '#cfc8ba'), 3, .35, 0, 220, [nx * .6, ny * .6, nz * .6]); }
    else if (e.k === 'hurt') {
      // 同一个人连着打中，只留一条，越打越亮
      const h = this.hurts.find(h => h.from === e.from); if (h) { h.x = e.x; h.z = e.z; h.t = 0; h.k = Math.min(1, h.k + .22); } else this.hurts.push({ from: e.from, x: e.x, z: e.z, t: 0, k: .78 });
      // 屏幕边缘：打在护甲上是护甲的颜色，打在身上是红的；从哪边打来，哪边亮
      const a = (e.yaw - g.view.yaw) * DEG, s = Math.sin(a), c = Math.cos(a), w = [c, s, -c, -s].map(v => .3 + .7 * Math.max(0, v)); this.side = this.side.map((v, i) => Math.max(v * .5, w[i])); if (e.flesh) this.eR = Math.min(1, Math.max(.4, this.eR) + .3); else this.eS = Math.min(1, Math.max(.4, this.eS) + .3); this.tier = e.tier;
      if (!e.flesh || e.broke) for (let i = 0; i < (e.broke ? 16 : 4); i++) { const k = this.rng(), q = [0, 1, 2, 3].reduce((m, j) => (w[j] * this.rng() > m[1] ? [j, w[j] * this.rng()] : m), [0, 0])[0], d = .02 + this.rng() * .1; this.hex.push({ x: q === 1 ? 1 - d * .6 : q === 3 ? d * .6 : k, y: q === 0 ? d : q === 2 ? 1 - d : k, s: .6 + this.rng() * .8, t: 0 }); } if (this.hex.length > 40) this.hex.splice(0, this.hex.length - 40);
      if (e.broke) { this.crack = .7; this.shard = Array.from({ length: 30 }, () => ({ a: this.rng() * TAU, r: .62 + this.rng() * .3, v: .35 + this.rng() * .7, s: 10 + this.rng() * 26, w: (this.rng() - .5) * 9, o: this.rng() * TAU })); }
    } else if (e.k === 'die') { this.hurts.length = 0; this.eR = 1; this.eS = 0; }
    else if (e.k === 'kick') { this.mb = { k: e.ok ? 'ok' : e.early ? 'early' : 'bad', t: 0, d: e.early || 0, wall: true }; const p = g.pl; if (!e.early && S.particles) this.burst(p.x, p.y + 8, p.z, 16, 130, rgb('#cfc8ba'), 4.5, .45, 0, 260); }
    else if (e.k === 'climb') { if (this.mb?.wall) this.mb = null; } else if (e.k === 'grab') this.mb = null; else if (e.k === 'arm') this.mb = { k: 'ok', t: -1 }; else if (e.k === 'mb') { if (e.ok) { this.mb = { k: 'ok', t: 0 }; this.rush = .6; if (S.particles) this.burst(g.pl.x, g.pl.y + 6, g.pl.z, 14, 150, rgb('#e9eef1'), 4, .4, 1, 60); } else this.mb = { k: e.by > 0 ? 'early' : 'late', t: 0, d: Math.max(0, e.by) }; }
    else if (e.k === 'pad' && S.particles) this.burst(e.x, 4, e.z, 12, 160, rgb('#d8b48c'), 5, .5, 0, 300);
  }
  update(dt, g) {
    if (g && g.S.particles) for (const t of g.targets) if (t.alive && t.fly && t.g.ai !== 'tower' && t.stage === 1) { t.puff = (t.puff || 0) + dt; for (; t.puff > .03; t.puff -= .03) this.burst(t.x, t.y + 30 * t.size, t.z, 1, 55, JET, 5.5, .4, 1, 0, [0, -3.4, 0]); }
    // 护甲没了、血不多时的心跳
    if (g?.S.hurtFx && g.pl.sh <= 0 && g.pl.hp <= 45 && g.pl.got > 0) { const b = Math.floor(this.beatT); this.beatT += dt * 1.15; if (Math.floor(this.beatT) !== b) App.sfx.fx('heart', 'hit', .8, 0, false); } else this.beatT = .8;
    for (const p of this.parts) if (p.l > 0) { p.l -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.5, p.y + p.vy * dt); p.z += p.vz * dt; }
    this.nums = this.nums.filter(n => (n.t += dt) < .75); for (const [k, s] of this.stack) { s.t += dt; s.b += dt; if (s.t > 1.5) this.stack.delete(k); } this.hit.t += dt; this.hurts = this.hurts.filter(h => (h.t += dt) < 1.1); this.hex = this.hex.filter(h => (h.t += dt) < .4); this.rush = Math.max(0, this.rush - dt); this.crack = Math.max(0, this.crack - dt); this.eS *= Math.exp(-dt / .16); this.eR *= Math.exp(-dt / .3); if (this.mb && this.mb.t >= 0 && (this.mb.t += dt) > 1) this.mb = null; this.decals = this.decals.filter(d => (d.t += dt) < 12);
  }
  world(R, fr) {
    const { r, u, e } = R;
    for (const d of this.decals) { const s = 2.1, a = .75 * clamp((12 - d.t) / 2, 0, 1), o = .3; if (d.ny > .5) R.quad(d.x - s, d.y + o, d.z + s, d.x + s, d.y + o, d.z + s, d.x + s, d.y + o, d.z - s, d.x - s, d.y + o, d.z - s, DARK, a, 0, R.dot); else { const tx = d.nz, tz = -d.nx, x = d.x + d.nx * o, z = d.z + d.nz * o; R.quad(x - tx * s, d.y - s, z - tz * s, x + tx * s, d.y - s, z + tz * s, x + tx * s, d.y + s, z + tz * s, x - tx * s, d.y + s, z - tz * s, DARK, a, 0, R.dot); } }
    for (const p of this.parts) if (p.l > 0) { const s = p.s * (p.add ? 1 : 1.6 - p.l / p.m * .6), a = clamp(p.l / p.m * 1.6, 0, 1) * (p.add ? .95 : .7); R.quad(p.x - (r[0] + u[0]) * s, p.y - (r[1] + u[1]) * s, p.z - (r[2] + u[2]) * s, p.x + (r[0] - u[0]) * s, p.y + (r[1] - u[1]) * s, p.z + (r[2] - u[2]) * s, p.x + (r[0] + u[0]) * s, p.y + (r[1] + u[1]) * s, p.z + (r[2] + u[2]) * s, p.x - (r[0] - u[0]) * s, p.y - (r[1] - u[1]) * s, p.z - (r[2] - u[2]) * s, p.c, a, p.add, R.dot); }
    const g = fr.game; if (!g) return;
    // 跳伞塔的绳子；大招升空拖出来的两条尾迹，越往下越淡
    for (const [x, z] of g.ropes) this.beam(R, x, z, 2, LIFT.top + 40, 1.1, ROPE, .85, .85, 1, 0);
    for (const t of g.targets) if (t.alive && t.fly && t.g.ai === 'valk') { const y = t.y + 34 * t.size, L = Math.min(y - t.ay, 40 + t.vy * .7), q = 5.5 * t.size; for (const s of [-1, 1]) this.beam(R, t.x + r[0] * s * q, t.z + r[2] * s * q, y - L, y, 2.6, JET, 0, .8, 6, 1); }
    const z = g.gun.z, f = R.f, mx = 4.4 * (1 - z), my = -4.2 * (1 - .55 * z);
    for (const s of g.shots) this.tracer(R, s, r[0] * mx + u[0] * my, r[1] * mx + u[1] * my, r[2] * mx + u[2] * my, rgb(AMMO[s.w.am].c), 30, z); for (const s of g.eshots) this.tracer(R, s, 0, 0, 0, ENEMY, 0, 0);
  }
  // 竖直的一条光带，总是正对镜头。a0、a1 是下端和上端的不透明度，n 是分几段画
  beam(R, x, z, y0, y1, w, c, a0, a1, n, add) {
    const e = R.e, dx = x - e[0], dz = z - e[2], d = Math.hypot(dx, dz) || 1, nx = -dz / d, nz = dx / d, W = y => Math.max(w, Math.hypot(d, y - e[1]) * .0011);
    for (let i = 0; i < n; i++) { const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n), p = W(a), q = W(b); R.quad(x - nx * p, a, z - nz * p, x + nx * p, a, z + nz * p, x + nx * q, b, z + nz * q, x - nx * q, b, z - nz * q, c, lerp(a0, a1, (i + .5) / n), add); }
  }
  tracer(R, s, ox, oy, oz, c, skip, z) {
    const e = R.e, dx = s.x - s.sx, dy = s.y - s.sy, dz = s.z - s.sz, L = Math.hypot(dx, dy, dz); if (L < skip + 4) return; const t1 = 1, t0 = Math.max(skip / L, 1 - 330 / L), k0 = 1 - Math.min(1, t0 * L / 700), k1 = 1 - Math.min(1, L / 700);
    const ax = s.sx + dx * t0 + ox * k0, ay = s.sy + dy * t0 + oy * k0, az = s.sz + dz * t0 + oz * k0, bx = s.x + ox * k1, by = s.y + oy * k1, bz = s.z + oz * k1, vx = bx - e[0], vy = by - e[1], vz = bz - e[2], qx = bx - ax, qy = by - ay, qz = bz - az; let nx = qy * vz - qz * vy, ny = qz * vx - qx * vz, nz = qx * vy - qy * vx; const l = Math.hypot(nx, ny, nz) || 1, d1 = Math.hypot(vx, vy, vz), d0 = Math.hypot(ax - e[0], ay - e[1], az - e[2]), w0 = Math.max(.16, d0 * .0011), w1 = Math.max(.3, d1 * .0016), a = lerp(.75, .5, z); nx /= l; ny /= l; nz /= l;
    R.quad(ax - nx * w0, ay - ny * w0, az - nz * w0, bx - nx * w1, by - ny * w1, bz - nz * w1, bx + nx * w1, by + ny * w1, bz + nz * w1, ax + nx * w0, ay + ny * w0, az + nz * w0, c, a, 1);
  }
  // 准星、命中、伤害数字。坐标是物理像素，k 是界面缩放
  screen(R, fr) {
    const g = fr.game, S = fr.S, k = fr.k, cx = R.w * (.5 + R.shift / 2), cy = R.h / 2, q = g.gun, z = q.w.dual ? 0 : q.z, px = R.pxDeg, col = rgb(S.cross), ref = rgb(S.reticle), T = d => Math.tan(d * DEG) * px;
    // 血条：被打中后显示几秒
    for (const t of g.targets) if (t.alive && t.reveal > 0) { const p = R.project(t.x, (t.kind === 'man' ? t.y + (78 - 25 * t.crouch) * t.size : t.y + t.r + 6), t.z); if (!p) continue; const w = clamp(4200 / p[2] * 9 * (R.h / 1080), 34 * k, 92 * k), h = Math.max(2 * k, w * .065), a = clamp(t.reveal, 0, 1) * .95, x = p[0] - w / 2, y = p[1] - h * 2.6; if (t.shMax) { const n = Math.round(t.shMax / 25), c = rgb(SHIELDS[t.shIdx].c); for (let i = 0; i < n; i++) { const s = clamp((t.sh - i * 25) / 25, 0, 1), W = w / n; R.rect(x + i * W + .5, y - h * 1.35, W - 1, h, BLACK, a * .55); if (s) R.rect(x + i * W + .5, y - h * 1.35, (W - 1) * s, h, c, a); } } R.rect(x, y, w, h, BLACK, a * .55); R.rect(x, y, w * clamp(t.hp / t.hpMax, 0, 1), h, WHITE3, a); }
    // 辅助瞄准范围
    if (S.showAA && g.aa.t && g.aa.w > 0) { const a = g.aa, t = a.t, feet = g.feet(t), H = g.tall(t), dx = t.x - g.pl.x, dz = t.z - g.pl.z, d = Math.hypot(dx, dz), rx = -dz / d * a.R, rz = dx / d * a.R, c = a.on ? rgb('#5fe08a') : WHITE3, P = []; for (const [s, y] of [[-1, feet - a.R * .3], [1, feet - a.R * .3], [1, feet + H + a.R * .3], [-1, feet + H + a.R * .3]]) { const p = R.project(t.x + rx * s, y, t.z + rz * s); if (!p) break; P.push([p[0], p[1]]); } if (P.length === 4) for (let i = 0; i < 4; i++) { const p = P[i], n = P[(i + 1) % 4], b = P[(i + 3) % 4]; R.line(p[0], p[1], lerp(p[0], n[0], .22), lerp(p[1], n[1], .22), 1.6 * k, c, .85); R.line(p[0], p[1], lerp(p[0], b[0], .22), lerp(p[1], b[1], .22), 1.6 * k, c, .85); } }
    // 腰射准星：张开程度就是真实扩散
    const hip = 1 - smooth(.35, .8, z), blk = (x, y, w, h, a) => { R.rect(x - k, y - k, w + 2 * k, h + 2 * k, BLACK, a * .35); R.rect(x, y, w, h, col, a); };
    if (hip > 0 && g.swapTo < 0 && !g.away && g.mel.t >= MEL.dur && !(g.pl.mt && S.mb !== 'off' && S.mbUi < 2)) {          // 翻的时候正中画的是 MB 的圆圈，不和准星叠在一起
      const a = hip * (g.pl.sprinting ? .3 : .95);
      const u = q.pellets || (z > .35 && q.w.shat); if (u) { const m = u.s / 512 * (q.w.dual ? lerp(1, u.ads, q.z) : 1); for (const p of u.p) R.disc(cx + p[0] * m * px, cy - p[1] * m * px, 3.4 * k, BLACK, a * .5); for (const p of u.p) R.disc(cx + p[0] * m * px, cy - p[1] * m * px, 2.6 * k, col, a); }
      else { const s = Math.max(4 * k, T(q.spread(g.pl) / 2)), l = 8 * k, w = 2 * k; blk(cx - s - l, cy - w / 2, l, w, a); blk(cx + s, cy - w / 2, l, w, a); blk(cx - w / 2, cy - s - l, w, l, a); blk(cx - w / 2, cy + s, w, l, a); blk(cx - k, cy - k, 2 * k, 2 * k, a); }
    }
    // 开镜分划：画在屏幕正中，就是子弹去的地方；下方刻度是 75 / 100 米的真实下坠
    const ads = smooth(.72, 1, z);
    if (ads > 0) {
      const id = q.optic.id, a = ads, w = Math.max(1, 1.5 * k), dot = r => { R.disc(cx, cy, r * 4, BLACK, a * .45); R.disc(cx, cy, r * 3, ref, a); R.disc(cx, cy, r * 1.9, ref, a); R.disc(cx, cy, r * .9, WHITE3, a * .85); };
      if (id === 'x1') dot(2.3 * k); else if (id !== 'iron') { dot(1.7 * k); const L = (id === 'x2' ? 26 : 34) * k, G0 = 10 * k; R.line(cx - L, cy, cx - G0, cy, w, ref, a * .9); R.line(cx + G0, cy, cx + L, cy, w, ref, a * .9); R.line(cx, cy + G0, cx, cy + L * 1.5, w, ref, a * .75); for (const [m, l] of [[75, 9], [100, 6]]) { const y = T(dropDeg(q, m)); if (y > 5 * k && y < R.h * .3) R.line(cx - l * k, cy + y, cx + l * k, cy + y, w, ref, a); } }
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
    const h = this.hit, life = h.k ? .34 : .17; if (h.t < life) { const a = 1 - (h.t / life) ** 2, o = (h.k ? 9 : 7) * k + h.t * 26 * k, l = (h.k ? 11 : 8) * k; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { R.line(cx + x * o, cy + y * o, cx + x * (o + l), cy + y * (o + l), 4 * k, BLACK, a * .35); R.line(cx + x * o, cy + y * o, cx + x * (o + l), cy + y * (o + l), 2.2 * k, h.c, a); } }
    // 伤害数字
    if (S.dmgNum === 0 || S.dmgNum === 2) for (const [t, s] of this.stack) { const p = R.project(t.x, t.kind === 'man' ? t.y + 58 * t.size : t.y, t.z); if (!p) continue; const a = clamp((1.5 - s.t) / .35, 0, 1), sz = (30 + 9 * Math.max(0, 1 - s.b / .09)) * k, off = clamp(26 * t.size * px / p[2], 16 * k, 130 * k); R.label(String(s.v), p[0] + off, p[1], sz, rgb(s.h ? HEAD : tierHex(s.r)), a, 0); }
    if (S.dmgNum === 1 || S.dmgNum === 2) for (const n of this.nums) { const p = R.project(n.x, n.y, n.z); if (!p) continue; const e = 1 - (1 - n.t / .75) ** 3; R.label(String(n.v), p[0] + (n.sx + e * 20) * k * (S.dmgNum === 2 ? -1 : 1), p[1] + (n.sy - e * 46) * k, (n.h ? 27 : 23) * k, rgb(n.h ? HEAD : tierHex(n.r)), clamp((.75 - n.t) / .3, 0, 1)); }
    this.timing(R, g, S, cx, cy, k); this.wound(R, g, S, cx, cy, k);
  }
  // MB 的时机：两边的括号往圆圈收，碰到圆圈就可以按了。按对了圆圈变绿，按早了变红、停在那里。
  // 蹬墙跳也用它：括号是离墙还有多远，圆圈的颜色是碰到墙时高度合不合适（只在“蹬墙跳”训练里画）
  timing(R, g, S, cx, cy, k) {
    if (S.mbUi === 2) return; const M0 = this.mb, mb = S.mb !== 'off', left = mb ? g.pulling : -1, near = !M0 && !(left > 0) && g.sc.score === 'wb' ? g.closing : null, W = MANTLE.win, r = 9 * k, w = 2.2 * k, far = q => r + 290 * k * Math.max(0, q - W); if (M0 && !M0.wall && !mb) return; let c = WHITE3, a = 0, d = -1, fill = 0, ok = false, go = MB_GO;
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
const DARK = [.09, .07, .06], ENEMY = [1, .42, .3], LEFT = rgb('#5ab0ff'), RIGHT = rgb('#ffcf33');          // 左蓝右黄，和节奏条一样
// 在 m 米处，子弹比准星低多少度
const dropDeg = (g, m) => { const D = g.cls.zero * M, G = MOVE.g * (g.w.g ?? g.cls.g), v = g.w.v, d = m * M, up = Math.atan(.5 * G * (D / v) ** 2 / D); return (Math.atan(.5 * G * (d / v) ** 2 / d) - up) / DEG; };
