// ───────────────────────── 存储层：设置、成绩、我的项目、配置导入、云端 ─────────────────────────
const S_DEF = {
  // 灵敏度
  sensMode: 'bug', look: 4, ads: 3, perOptic: false, adsLv: [3, 3, 3, 3], curve: 4, dzLook: 1, dzMove: 1,
  bugBase: 1, bugSplit: false, bugMul: [[3.2, 3.2, 3.2, 3.2], [1.8, 1.8, 1.8, 1.8], [1, 1, 1, 1]], bugExtra: true, aaWide: false,
  alc: { yaw: 160, pitch: 120, exYaw: 220, exPitch: 0, time: 33, delay: 0, aYaw: 110, aPitch: 75, aExYaw: 30, aExPitch: 30, aTime: 100, aDelay: 25, curve: 10, dz: 15, outer: 2, aa: true, perOptic: false, mul: [1, 1, 1, 1] },
  aaPreset: 0, aaCustom: 30, aaSlow: true, aaRot: true, smoothRecoil: 2,
  // 手柄与键鼠
  btn: 'def', binds: {}, swapTrig: false, stick: 0, trig: 1, invX: false, invY: false, adsToggle: false, crouchToggle: false, autoSprint: false, autoReload: true, rumble: 60, glyph: 'auto', mouse: 1.5, mouseAds: 1, cal: {},
  // 画面
  fov: 110, scale: 100, particles: true, flash: 1, dmgNum: 0, tint: '#ff4a36', cross: '#ffffff', reticle: '#ff4a36', showAA: false, showStick: true, showFps: true,
  // 声音
  vol: 70, volShot: 70, volHit: 100, volUi: 60,
  nick: '', welcomed: false,
};
const T_DEF = { id: 'track', map: '', weapon: 'r301', weapon2: 'wingman', optic: 1, optic2: 1, lvl: 3, shield: 3, diff: 1, dur: 60, dist: { track: 8, duel: 14, swap: 10, recoil: 30, smooth: 12, air: 18, flick: 15, peek: 20 }, rangeMove: true, fireback: true, guide: true, infinite: false };
const S_RANGE = { look: [1, 8], ads: [1, 8], curve: [0, 4], dzLook: [0, 2], dzMove: [0, 2], bugBase: [1, 3], aaPreset: [0, 5], aaCustom: [0, 100], smoothRecoil: [0, 2], stick: [0, 3], trig: [0, 4], rumble: [0, 100], mouse: [.1, 20], mouseAds: [.1, 3], fov: [70, 110], scale: [40, 100], flash: [0, 1], dmgNum: [0, 3], vol: [0, 100], volShot: [0, 100], volHit: [0, 100], volUi: [0, 100] };
const MUL = { min: .2, max: 5, step: .1 };
// 只接受类型对得上的值，其余用默认值，所以旧存档、坏存档都不会把页面弄崩
const fit = (d, r) => Array.isArray(d) ? (Array.isArray(r) && r.length === d.length ? d.map((x, i) => fit(x, r[i])) : structuredClone(d)) : d && typeof d === 'object' ? Object.fromEntries(Object.keys(d).map(k => [k, r && typeof r === 'object' && Object.hasOwn(r, k) ? fit(d[k], r[k]) : structuredClone(d[k])])) : typeof r === typeof d && (typeof d !== 'number' || Number.isFinite(r)) ? r : d;
function cleanS(raw) {
  const s = fit(S_DEF, raw); for (const k in S_RANGE) { s[k] = clamp(s[k], ...S_RANGE[k]); if (Number.isInteger(S_DEF[k]) && !['mouse', 'mouseAds', 'flash'].includes(k)) s[k] = Math.round(s[k]); }
  const mul = v => Math.round(clamp(v, MUL.min, MUL.max) * 100) / 100; s.bugMul = s.bugMul.map(a => a.map(mul)); s.alc.mul = s.alc.mul.map(mul); s.adsLv = s.adsLv.map(v => clamp(Math.round(v), 1, 8)); if (!['num', 'alc', 'bug'].includes(s.sensMode)) s.sensMode = S_DEF.sensMode; if (!BTN_SETS.some(b => b.id === s.btn)) s.btn = 'def'; if (s.glyph !== 'auto' && !Object.hasOwn(GLYPH, s.glyph)) s.glyph = 'auto';
  for (const k of ['tint', 'cross', 'reticle']) if (!/^#[0-9a-f]{6}$/i.test(s[k])) s[k] = S_DEF[k]; s.nick = s.nick.slice(0, 16);
  s.binds = Object.fromEntries(Object.entries(raw?.binds || {}).filter(([k, v]) => ACTS.some(a => a.id === k) && Number.isInteger(v) && v >= 0 && v < 17)); s.cal = raw?.cal && typeof raw.cal === 'object' ? raw.cal : {}; return s;
}
function cleanT(raw) { const t = fit(T_DEF, raw); if (!Object.hasOwn(WBYID, t.weapon)) t.weapon = 'r301'; if (!Object.hasOwn(WBYID, t.weapon2)) t.weapon2 = 'wingman'; for (const k of ['optic', 'optic2', 'shield']) t[k] = clamp(Math.round(t[k]), 0, 4); for (const k of ['lvl', 'diff']) t[k] = clamp(Math.round(t[k]), 0, 3); t.dur = clamp(Math.round(t.dur), 15, 600); for (const b of BUILTIN) if (b.dist) t.dist[b.id] = clamp(t.dist[b.id], b.dist[0], b.dist[1]); return t; }

// 灵敏度的短名字：HUD、成绩、对比都用它
const mulText = v => (Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? v.toFixed(1) : v.toFixed(2));
function sensName(S, optic) {
  const o = optic || OPTICS[1]; if (S.sensMode === 'bug') return `4${S.bugBase}bug ${mulText(S.bugMul[S.bugBase - 1][o.key])}${S.curve === 4 ? '' : ' ' + CURVES[S.curve].n}`;
  if (S.sensMode === 'alc') { const a = S.alc, m = a.perOptic ? a.mul[o.key] : 1; return `自定义 ${Math.round(a.aYaw * m)}/${Math.round(a.aPitch * m)}`; } return `${S.look}-${S.perOptic ? S.adsLv[o.key] : S.ads} ${CURVES[S.curve].n}`;
}

const mem = {}; const disk = { get(k) { try { const v = localStorage.getItem('aim.' + k); return v == null ? mem[k] ?? null : JSON.parse(v); } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('aim.' + k, JSON.stringify(v)); return true; } catch { return false; } } };
const okRec = r => !!r && typeof r === 'object' && typeof r.k === 'string' && Number.isFinite(r.v) && Number.isFinite(r.t);
const newId = () => Array.from({ length: 8 }, () => B64[Math.floor(Math.random() * 36) + 26]).join('');

class Store {
  constructor() {
    this.S = cleanS(disk.get('s')); this.T = cleanT(disk.get('t')); this.hist = []; this.maps = {}; this.join(disk.get('h'), disk.get('m'));
    this.stamp = disk.get('at') || 0; this.timers = {};
  }
  putRaw(k, v) { if (!/^[\w-]{1,24}$/.test(k) || !v || typeof v !== 'object') return; const t = Number.isFinite(v.t) ? v.t : 0; this.maps[k] = v.del ? { del: 1, t } : { t, rev: Number.isFinite(v.rev) ? v.rev : 1, spec: cleanSpec(v.spec), from: v.from && typeof v.from === 'object' && typeof v.from.k === 'string' ? { k: v.from.k.slice(0, 80), t: +v.from.t || 0 } : null }; }
  // 可能同时开着两个标签页：写之前先把硬盘上的内容并进来，不会用旧数据盖掉另一个标签页刚存的东西
  join(h, m) {
    if (Array.isArray(h)) { const has = new Set(this.hist.map(r => r.t + r.k)); let n = 0; for (const r of h) if (okRec(r) && !has.has(r.t + r.k)) { this.hist.push({ ...r }); n++; } if (n) this.hist.sort((a, b) => a.t - b.t); }
    if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (!this.maps[k] || (Number.isFinite(v?.t) ? v.t : 0) > this.maps[k].t) this.putRaw(k, v);
  }
  later(k, fn, ms = 250) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(fn, ms); }
  saveS() { this.stamp = Date.now(); this.edited = true; this.later('s', () => this.flush()); this.onSave?.('save'); }
  // 成绩和项目一有变化就写了，这里只补还没写的设置
  flush() { if (!this.edited) return; this.edited = false; disk.set('s', this.S); disk.set('t', this.T); disk.set('at', this.stamp); }
  saveAll() { this.join(disk.get('h'), disk.get('m')); this.trim(); disk.set('h', this.hist); disk.set('m', this.maps); this.edited = true; this.flush(); }
  get mine() { return Object.entries(this.maps).filter(([, v]) => !v.del).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.t - a.t); }
  putMap(id, spec, from) { this.join(null, disk.get('m')); const o = this.maps[id]; this.maps[id] = { t: Date.now(), rev: (o?.rev || 0) + 1, spec: cleanSpec(spec), from: from === undefined ? o?.from || null : from }; disk.set('m', this.maps); this.onSave?.('map', id); return id; }
  delMap(id) { this.join(null, disk.get('m')); this.maps[id] = { del: 1, t: Date.now() }; disk.set('m', this.maps); this.onSave?.('map', id); }
  // 成绩
  add(r) { this.join(disk.get('h')); const old = this.bestOf(r.k); this.hist.push(r); this.trim(); disk.set('h', this.hist); this.onSave?.('save'); return old; }
  trim() { if (this.hist.length <= 800) return; const keep = new Set(); const best = {}; for (const r of this.hist) { const b = best[r.k]; if (!b || this.better(r, b)) best[r.k] = r; } for (const k in best) keep.add(best[k]); for (const r of this.hist.slice(-600)) keep.add(r); this.hist = this.hist.filter(r => keep.has(r)); }
  better(a, b) { return SCORE[a.m]?.low ? a.v < b.v : a.v > b.v; }
  bestOf(k) { let b = null; for (const r of this.hist) if (r.k === k && (!b || this.better(r, b))) b = r; return b; }
  of(k) { return this.hist.filter(r => r.k === k).sort((a, b) => a.t - b.t); }
}

// ── 读取游戏的 profile.cfg ──
function parseCfg(text, S) {
  const v = {}; for (const line of String(text).split(/\r?\n/)) { const m = /^\s*"?([A-Za-z_]\w*)"?\s+"?([^"]*?)"?\s*$/.exec(line); if (m) v[m[1]] = m[2]; }
  const N = k => (v[k] != null && v[k] !== '' && Number.isFinite(+v[k]) ? +v[k] : null), s = cleanS(S), got = [], put = (n, val) => got.push([n, val]);
  if (!Object.keys(v).some(k => k.startsWith('gamepad_') || k === 'cl_fovScale')) return null;
  const f = N('cl_fovScale'); if (f != null) { s.fov = clamp(Math.round((800 * f - 30) / 11), 70, 110); put('视野', s.fov); }
  const lk = N('gamepad_aim_speed'); if (lk != null) { s.look = clamp(lk + 1, 1, 8); put('视角灵敏度', s.look); }
  const a = [0, 1, 2, 3, 4].map(i => N('gamepad_aim_speed_ads_' + i)), base = a[0] != null && a[0] >= 0 ? a[0] : lk; if (base != null) { s.ads = clamp(base + 1, 1, 8); s.adsLv = [0, 1, 2, 3].map(i => clamp((a[i] != null && a[i] >= 0 ? a[i] : base) + 1, 1, 8)); s.perOptic = N('gamepad_use_per_scope_ads_settings') === 1; put('瞄准镜灵敏度', s.perOptic ? s.adsLv.join(' / ') : s.ads); }
  const c = N('gamepad_look_curve'); if (c != null) { s.curve = clamp(c, 0, 4); put('响应曲线', CURVES[s.curve].n); }
  const d1 = N('gamepad_deadzone_index_look'); if (d1 != null) { s.dzLook = clamp(d1, 0, 2); put('视角死角', DZ_LOOK[s.dzLook].n); } const d2 = N('gamepad_deadzone_index_move'); if (d2 != null) { s.dzMove = clamp(d2, 0, 2); put('移动死角', DZ_MOVE[s.dzMove].n); }
  const L = s.alc, q = (k, key, mul, lo, hi) => { const x = N('gamepad_custom_' + k); if (x != null) L[key] = clamp(Math.round(x * mul * 10) / 10, lo, hi); };
  q('curve', 'curve', 1, 0, 30); q('deadzone_in', 'dz', 100, 0, 50); q('deadzone_out', 'outer', 100, 1, 30); q('hip_yaw', 'yaw', 1, 0, 500); q('hip_pitch', 'pitch', 1, 0, 500); q('hip_turn_yaw', 'exYaw', 1, 0, 250); q('hip_turn_pitch', 'exPitch', 1, 0, 250); q('hip_turn_time', 'time', 100, 0, 100); q('hip_turn_delay', 'delay', 100, 0, 100);
  q('ads_yaw', 'aYaw', 1, 0, 500); q('ads_pitch', 'aPitch', 1, 0, 500); q('ads_turn_yaw', 'aExYaw', 1, 0, 250); q('ads_turn_pitch', 'aExPitch', 1, 0, 250); q('ads_turn_time', 'aTime', 100, 0, 100); q('ads_turn_delay', 'aDelay', 100, 0, 100); const as = N('gamepad_custom_assist_on'); if (as != null) L.aa = as !== 0;
  const per = N('gamepad_use_per_scope_sensitivity_scalars') === 1, mul = [0, 1, 2, 3].map(i => clamp(N('gamepad_ads_advanced_sensitivity_scalar_' + i) ?? 1, MUL.min, MUL.max)), odd = mul.some(x => Math.abs(x - 1) > .001); L.perOptic = per; if (per) L.mul = mul;
  if (N('gamepad_custom_enabled') === 1) { s.sensMode = 'alc'; put('模式', '自定义视角控制'); put('ADS 左右 / 上下', `${L.aYaw} / ${L.aPitch}`); if (per) put('每倍镜倍率', mul.map(mulText).join(' / ')); }
  else if (per && odd && s.look === 4 && s.ads <= 3) { s.sensMode = 'bug'; s.bugBase = s.ads; s.bugMul[s.ads - 1] = mul; s.bugSplit = mul.some(x => x !== mul[0]); put('模式', `4${s.ads}bug`); put('每倍镜倍率', mul.map(mulText).join(' / ')); }
  else if (N('gamepad_custom_enabled') === 0) { s.sensMode = 'num'; put('模式', '数字灵敏度'); }
  const st = N('gamepad_stick_layout'); if (st != null) { s.stick = clamp(st, 0, 3); put('摇杆布局', STICKS[s.stick].n); } const ta = N('gamepad_toggle_ads'); if (ta != null) { s.adsToggle = ta === 1; put('瞄准方式', ta === 1 ? '切换' : '按住'); } const hc = N('gamepad_togglecrouch_hold'); if (hc != null) { s.crouchToggle = hc !== 1; put('下蹲方式', hc === 1 ? '按住' : '切换'); }
  const tr = N('gamepad_trigger_threshold'); if (tr != null) { s.trig = tr <= 5 ? 0 : tr <= 45 ? 1 : tr <= 95 ? 2 : tr <= 160 ? 3 : 4; put('扳机死区', TRIG[s.trig].n); } const iy = N('joy_inverty'); if (iy != null) { s.invY = iy === 1; put('上下反转', iy === 1 ? '开' : '关'); } const rb = N('joy_rumble'); if (rb != null) { s.rumble = rb === 0 ? 0 : s.rumble || 60; put('震动', rb === 0 ? '关' : '开'); }
  return { S: s, got };
}

// ── 云端：在线工坊 + 自己的存档跨设备同步。只有在 claude.ai 里打开并登录才有 ──
class Cloud {
  constructor(store) { this.st = store; this.state = 'wait'; this.uid = null; this.can = null; this.items = []; this.likes = new Map(); this.myLikes = {}; this.myDoc = null; this.q = {}; this.cache = new Map(); this.cbs = new Set(); }
  on(f) { this.cbs.add(f); return () => this.cbs.delete(f); }
  tell() { for (const f of this.cbs) f(); }
  async start() {
    const C = window.claude; if (!C?.use) { this.state = 'local'; return this.tell(); } const slow = setTimeout(() => { if (this.state === 'wait') { this.state = 'slow'; this.tell(); } }, 10000);
    try {
      const [db, user] = await Promise.all([C.use('db'), C.use('user')]); clearTimeout(slow); if (!db || !user) { this.state = 'none'; return this.tell(); } this.db = db; this.uid = await user.id(); if (!this.uid) { this.state = 'none'; return this.tell(); } this.can = await user.can?.('data.write') ?? null; this.mod = !!await user.canEdit?.(); this.state = 'load'; this.tell();
      const late = setTimeout(() => { this.state = 'slow'; this.tell(); }, 10000);
      db.collection('workshop').onSnapshot(s => { if (!s.metadata?.fromCache) { clearTimeout(late); this.sure = true; } this.docs = s.docs.map(d => ({ uid: d.id, d: d.data() })); this.flatten(); }, e => { clearTimeout(late); this.state = 'error'; this.err = e?.code; this.tell(); });
      db.collection('likes').onSnapshot(s => { this.likes = new Map(); for (const d of s.docs) { const ids = d.data()?.ids; if (!ids || typeof ids !== 'object') continue; if (d.id === this.uid) this.myLikes = { ...ids }; for (const k of Object.keys(ids).filter(k => ids[k]).slice(0, 500)) this.likes.set(k, (this.likes.get(k) || 0) + 1); } this.tell(); }, () => {});
      this.st.onSave = (k, id) => this.push(k, id); this.pull();
    } catch (e) { clearTimeout(slow); this.state = 'error'; this.err = e?.code; this.tell(); }
  }
  // 在线作品来自其他玩家：内容一律先解码、检查、夹到允许范围，再显示
  async flatten() {
    const out = [], run = this.run = (this.run || 0) + 1;
    for (const { uid, d } of this.docs) { if (!d || typeof d.items !== 'object' || !d.items) continue; if (uid === this.uid) this.myDoc = d; for (const [id, it] of Object.entries(d.items).filter(([, it]) => typeof it?.c === 'string' && it.c.length <= 9000).slice(0, 40)) { let spec = this.cache.get(it.c); if (!spec) { try { spec = await unpackCode(it.c); } catch { continue; } this.cache.set(it.c, spec); } out.push({ k: uid + '/' + id, uid, id, t: Number.isFinite(it.t) ? it.t : 0, spec, mine: uid === this.uid }); } }
    if (run !== this.run) return; this.items = out; if (this.sure || out.length) this.state = 'on'; this.tell();
  }
  // 同一份文档的写入排队，一次只发一个
  write(path, fn) { const p = (this.q[path] || Promise.resolve()).catch(() => {}).then(fn); this.q[path] = p; return p; }
  why(e) { return e?.full ? '一个人最多发布 30 个作品，先下架一个再发布。' : { quota_exceeded: '存储空间满了。', resource_exhausted: '操作太频繁，过一会儿再试。', unavailable: '网络不通，过一会儿再试。', revoked: '这个页面的在线权限被收回了。' }[e?.code] || '你没有发布权限。把分享码发给页面的主人，由对方导入并发布。'; }
  // 合并写入：只动自己这一条，不会盖掉同一个人在别的设备上刚发布的作品。读到的是缓存、又说不存在时，不能当真
  async merge(path, body) { const ref = this.db.doc(path), s = await ref.get(); if (s.exists) return ref.update(body); if (s.metadata?.fromCache) throw { code: 'unavailable' }; return ref.set(body); }
  async publish(id, spec) {
    const c = await packSpec(spec); if (!this.isLive(id) && Object.values(this.myDoc?.items || {}).filter(Boolean).length >= 30) throw { full: true };
    return this.write('workshop', () => this.merge('workshop/' + this.uid, { by: spec.by, items: { [id]: { c, n: spec.name, t: Date.now() } } }));
  }
  unpublish(id, uid = this.uid) { return this.write('workshop', () => this.db.doc('workshop/' + uid).update({ items: { [id]: null } })); }
  isLive(id) { return !!this.myDoc?.items?.[id]; }
  like(k) { const v = this.myLikes[k] ? null : 1; this.myLikes = { ...this.myLikes, [k]: v }; this.tell(); return this.write('likes', () => this.merge('likes/' + this.uid, { ids: { [k]: v } })).catch(e => { this.myLikes = { ...this.myLikes, [k]: v ? null : 1 }; this.tell(); throw e; }); }
  // 自己的存档：设置取较新的一份，成绩取并集，项目逐个比较时间
  get home() { return 'data/users/' + this.uid; }
  async pull() {
    try {
      const s = await this.db.doc(this.home + '/save').get(), st = this.st; if (s.exists) { const d = s.data(); st.join(d.h); if (Number.isFinite(d.at) && d.at > st.stamp) { Object.assign(st.S, cleanS(d.S)); Object.assign(st.T, cleanT(d.T)); st.stamp = d.at; this.onPull?.(); } }
      const m = await this.db.collection(this.home + '/maps/all').get(); for (const x of m.docs) { const v = x.data(), o = st.maps[x.id]; if (!o || (v.t || 0) > o.t) st.putRaw(x.id, v); } st.saveAll(); this.synced = true; this.tell();
      const cloud = new Map(m.docs.map(x => [x.id, x.data().t || 0])); for (const [id, v] of Object.entries(st.maps)) if ((cloud.get(id) ?? -1) < v.t && !(v.del && !cloud.has(id))) this.push('map', id); if (!s.metadata?.fromCache && !s.exists || s.exists && ((s.data().at || 0) < st.stamp || (s.data().h?.length || 0) < Math.min(300, st.hist.length))) this.push('save');
    } catch { this.synced = false; }
  }
  push(k, id) {
    if (!this.db || !this.uid) return; const st = this.st;
    if (k === 'map') return this.write('map' + id, () => { const v = st.maps[id]; return v && this.db.doc(this.home + '/maps/all/' + id).set(JSON.parse(JSON.stringify(v))); }).catch(() => {});
    if (!this.synced) return; clearTimeout(this.pt); this.pt = setTimeout(() => this.write('save', () => this.db.doc(this.home + '/save').set({ S: JSON.parse(JSON.stringify(st.S)), T: JSON.parse(JSON.stringify(st.T)), h: st.hist.slice(-300), at: st.stamp })).catch(() => {}), 1500);
  }
}
