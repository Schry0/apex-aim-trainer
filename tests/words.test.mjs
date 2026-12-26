// 语言包：每一句会显示的中文都有繁体、英文、日文，占位符、用字、长度都对。node --test tests/words.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs'; import { ORDER, news } from '../build.mjs';
const rd = f => readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), HAN = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef“”]/;
const NAMES = 'LANGS,WORDS,$t,$r,$j,when,guessLang,setLang,CURVES,DZ_LOOK,DZ_MOVE,TRIG,AA_PRESETS,AA_WHEN,AA_KINDS,CEE,OPTICS,ZOOM_KEYS,SHIELDS,CLS,WEAPONS,AIS,SHAPES,SCORES,FIREBACK,SPEC0,DIFF,RANKS,HITFX,BARBS,TALK,TALKS,VOICES,MYVOICES,HEALS,NADES,PINGS,PACKS,GAPS,SPANS,BUILTIN,SAMPLES,HEIRS,SKINS,GLOVES,CLOTHS,MB_BY,KEYS,KEYGROUPS,KEYNAME,TBTN,TNAME,SCENES,GFX,HIGH,FLY,ACTS,BTN_SETS,STICKS,GLYPH,PADNAME,CAL,OTHER,TABS,CTL,MIXED,N1,N2,PRESET,cleanS,cleanSpec,nameOf,aboutOf,makerOf,sensName,mouseName,LOOKS,CROSS,RETICLE,CROSS_SETS,TECHS,LEVELS,KINDS,RULES,WHY,DEVN,HALL,LINES';
const X = new Function('window', 'document', 'matchMedia', 'localStorage', ORDER.filter(f => f !== 'main').map(rd).join('\n') + `;return{${NAMES}}`)({}, {}, () => ({}), {});
// 找出源码里的所有字符串和模板（模板里的 ${…} 记成 {0} {1}…），跳过注释和正则
function strings(src) {
  const out = []; let i = 0; const N = src.length;
  const code = stop => {
    let depth = 0, prev = ''; while (i < N) {
      const c = src[i], d = src[i + 1]; if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && d === '/') { while (i < N && src[i] !== '\n') i++; continue; } if (c === '/' && d === '*') { i = src.indexOf('*/', i) + 2; continue; }
      if (c === "'" || c === '"') { const s = i++; let v = ''; while (src[i] !== c) v += src[i] === '\\' ? src[i++] + src[i++] : src[i++]; i++; out.push({ v, s, before: src.slice(Math.max(0, s - 40), s) }); prev = 'x'; continue; }
      if (c === '`') { const s = i++, q = { s, before: src.slice(Math.max(0, s - 40), s) }; out.push(q); let v = '', n = 0; while (src[i] !== '`') { if (src[i] === '\\') v += src[i++] + src[i++]; else if (src[i] === '$' && src[i + 1] === '{') { i += 2; code('}'); v += `{${n++}}`; } else v += src[i++]; } i++; q.v = v; prev = 'x'; continue; }
      if (c === '/' && (/^$|[=(,:;!&|?{}[+\-*%~^<>]$|^(return|typeof|case|in|of)$/.test(prev))) { let set = false; i++; while (src[i] !== '/' || set) { if (src[i] === '\\') i++; else if (src[i] === '[') set = true; else if (src[i] === ']') set = false; i++; } i++; while (/[a-z]/.test(src[i])) i++; prev = 'x'; continue; }
      if (c === '{') depth++; if (c === '}') { if (stop && !depth) { i++; return; } depth--; }
      if (/[\w$]/.test(c)) { let w = ''; while (i < N && /[\w$]/.test(src[i])) w += src[i++]; prev = /^(return|typeof|case|in|of)$/.test(w) ? w : 'x'; continue; } prev = c === ')' || c === ']' ? 'x' : c; i++;
    }
  }; code(); return out;
}
// 会显示的所有键：代码里的 $t，加上各张表里的名字和说明
const need = new Map(), loose = [], add = (k, w) => { if (HAN.test(k || '')) need.set(k, w); };
const FROM = { AA_KINDS: x => [x], CEE: x => [x.n], HALL: x => [x.name], LINES: x => [x], RANKS: x => [x.n], HITFX: x => [x.n], BARBS: x => [x[0]], TALK: x => [x], TALKS: x => [x], VOICES: x => [x.n, x.d], MYVOICES: x => [x.n, x.d], HEALS: x => [x.n, x.d], NADES: x => [x.n, x.d], PINGS: x => [x.n, x.d, x.s], PACKS: x => [x.n], GAPS: x => [x.n, x.d || ''].filter(Boolean), SPANS: x => [x.n], TECHS: x => [x.n, x.d, ...x.how.map(h => h[1]), ...x.tips, ...Object.values(x.bad || {}).flatMap(b => [b[1], b[2]])], LEVELS: x => [x], KINDS: x => [x.n, x.d], RULES: x => [x.n, x.d], WHY: x => [x], DEVN: x => [x], TABS: x => [x[1]], CTL: x => [x[1]], LOOKS: x => [x[1]], CROSS: x => [x], RETICLE: x => [x], CROSS_SETS: x => [x[0]], CURVES: x => [x.n, x.d], DZ_LOOK: x => [x.n], DZ_MOVE: x => [x.n], TRIG: x => [x.n], AA_PRESETS: x => [x.n, x.d], AA_WHEN: x => [x], OPTICS: x => [x.n, x.s], ZOOM_KEYS: x => [x], SHIELDS: x => [x.n, x.n.replace('甲', '')], WEAPONS: x => [x.n, x.s, x.d], AIS: x => [x.n, x.d], SHAPES: x => [x.n], SCORES: x => [x.n, x.u], FIREBACK: x => [x.n], DIFF: x => [x.n], BUILTIN: x => [x.n, x.d], SAMPLES: x => [x.name, x.desc, x.by], ACTS: x => [x.n], BTN_SETS: x => [x.n], STICKS: x => [x.n, x.d], CAL: x => [x[0]], OTHER: x => [x.n], HEIRS: x => [x.n, x.d, ...(x.part || [])], SKINS: x => [x.n], GLOVES: x => [x.n, x.d], CLOTHS: x => [x[1]], MB_BY: x => [x.n], KEYS: x => [x.n], KEYGROUPS: x => [x], KEYNAME: x => [x], TBTN: x => [x.n], TNAME: x => [x], SCENES: x => [x.n, x.d], GFX: x => [x.n, x.d], HIGH: x => [x.n], FLY: x => [x], N1: x => [x], N2: x => [x], PRESET: x => [x[0]], CLS: x => [x.n], GLYPH: x => x, PADNAME: x => [x] };
for (const n in FROM) for (const x of Object.values(X[n])) for (const k of FROM[n](x)) add(k, n); add(X.SPEC0.name, 'SPEC0'); add(X.MIXED, 'MIXED');
for (const w of ['很空闲', '正常', '有点忙', '很忙']) add(w, '整台电脑忙不忙'); for (const w of ['直连', 'IPv6 直连', '中转', '同一个网络', '经队友转发']) add(w, '走的哪条路'); for (const w of ['米', '秒', '鼠标', '开镜', '键鼠', '自定义', '有箱子', '会蹲跳滑铲', '距离随机', '自己走位', '假人', '米/秒', '帧', '慢放']) add(w, '成绩里单独的词'); add('跟界面一样', '说哪种话'); for (const w of ['左手', '右手', '食指', '中指', '无名指', '小指', '拇指', '手掌', '袖口', '袖子']) add(w, '手的部位');
const SKIN = new URL('../skins/', import.meta.url); for (const f of readdirSync(SKIN).filter(f => f.endsWith('.json'))) { const s = JSON.parse(readFileSync(new URL(f, SKIN), 'utf8')); for (const x of [s, ...(s.variants || [])]) add(x.name, f); }
for (const d of ['heirs', 'gloves']) { const D = new URL(`../${d}/`, import.meta.url); for (const f of readdirSync(D).filter(f => f.endsWith('.json'))) { const s = JSON.parse(readFileSync(new URL(f, D), 'utf8')); add(s.about, f); for (const x of [s, ...(s.variants || [])]) add(x.name, f); } }
const LAND = new URL('../maps/', import.meta.url); for (const f of readdirSync(LAND).filter(f => f.endsWith('.json'))) { const m = JSON.parse(readFileSync(new URL(f, LAND), 'utf8')); add(m.name, f); add(m.about, f); }
for (const f of ORDER) if (f !== 'lang') for (const q of strings(rd(f))) { if (/\$t\(?$/.test(q.before)) { if (HAN.test(q.v) || /^\{0\}/.test(q.v)) need.set(q.v, f); } else if (HAN.test(q.v)) loose.push([f, q.v]); }
const ROW = new Map(X.WORDS.map(r => [r[0], r])), holes = s => [...new Set([...s.matchAll(/\{(\d)/g)].map(m => m[1]))].sort().join(','), bad = f => X.WORDS.flatMap(r => f(r).map(x => r[0].slice(0, 24) + ' → ' + x));
// 一行写了很长的代码时，在中间插注释会把后面的代码一起注释掉，页面不报错，但是功能悄悄没了
test('行尾的注释里没有混进代码', () => {
  const tail = s => { let q = '', prev = ''; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; continue; } if (/['"`]/.test(c)) { q = c; prev = 'x'; continue; } if (c === '/' && s[i + 1] === '/') return s.slice(i); if (c === '/' && s[i + 1] !== '*' && /[=(,:;!&|?{}[+]|^$/.test(prev)) { let set = false; i++; while (i < s.length && (s[i] !== '/' || set)) { if (s[i] === '\\') i++; else if (s[i] === '[') set = true; else if (s[i] === ']') set = false; i++; } prev = 'x'; continue; } if (!/\s/.test(c)) prev = c; } return ''; };
  const L = ORDER.flatMap(f => rd(f).split('\n').map((l, i) => [`${f}.js:${i + 1}`, tail(l)])).filter(([, c]) => /=>|\);|addEventListener|\bconst \w+ =|\bthis\.\w+\(|\} else/.test(c)); assert.deepEqual(L, []); assert.ok(ORDER.some(f => rd(f).split('\n').some(l => tail(l).length > 30)), '检查本身要能认出注释');
});
// 更新日志的小标题也要四种语言都有，细节只写中文
for (const [, , L] of news()) for (const [t] of L) if (!need.has(t)) need.set(t, 'CHANGELOG.md');
test('每一句都翻译了，词典里也没有用不到的', () => {
  assert.deepEqual([...need].filter(([k]) => !ROW.has(k)), [], '这些还没翻译'); assert.deepEqual([...ROW.keys()].filter(k => !need.has(k)), [], '这些已经用不到'); assert.equal(ROW.size, X.WORDS.length, '有重复的键'); console.log('   ', ROW.size, '条');
  // 没有套 $t 的中文，只能是表里的字，或者存进成绩、再由 $r 翻译的那几处
  const own = new Set(['中文', '日本語', '甲', '自定义 {0}/{1}', '鼠标 {0} 开镜 {1}', ' · 键鼠', ' · 触屏', ' · 自动开火', ' · 辅助瞄准', ' · C 型', '换弹 {0}×', '假人 {0} 米/秒', '{0} {1}–{2} 米', ' 秒 · ', '{0} 帧', '慢放 {0}%', '老葛你又在打电动', '#数据来源']); assert.deepEqual(loose.filter(([, v]) => !need.has(v) && !own.has(v)), [], '这些中文忘了套 $t'); assert.ok(loose.length > 150 && need.size > 850);
});
test('每一行都是四种文字，占位符一个不多一个不少', () => {
  assert.deepEqual(bad(r => (r.length !== 4 || r.some(x => typeof x !== 'string' || !x.trim()) ? ['不是四列'] : [])), []); const own = (x, k) => (/\{0/.test(k) ? x : x.replace(/\{0\|[^}]*\}/g, ''));          // “击倒”这样的单位，英文要按数字分单复数
  assert.deepEqual(bad(r => r.slice(1).filter(x => holes(own(x, r[0])) !== holes(r[0]) || /\{(?!\d(\|[^|}]*\|[^}]*)?\})/.test(x))), []);
});
test('用字：英文里没有中文；繁体、日文里没有简体字和中文引号', () => {
  const chars = enc => { const d = new TextDecoder(enc), s = new Set(); for (let a = 0x81; a < 0xff; a++) for (let b = 0x40; b < 0xff; b++) for (const c of d.decode(new Uint8Array([a, b]))) s.add(c); return s; }, big5 = chars('big5'), sjis = chars('shift_jis').add('〜'), odd = (s, set) => [...s].filter(c => c > '\u2e80' && !set.has(c));
  assert.ok(big5.has('靈') && !big5.has('灵') && sjis.has('撃') && !sjis.has('灵')); assert.deepEqual(bad(r => (/[\u2e80-\uffef]/.test(r[2]) ? [r[2]] : [])), []); assert.deepEqual(bad(r => odd(r[1], big5)), []); assert.deepEqual(bad(r => odd(r[3].replace('老葛你又在打電動', ''), sjis)), []); assert.deepEqual(bad(r => [r[1], r[3]].filter(x => /[“”]/.test(x))), []);
  // 台湾的说法，不是只换字形
  assert.deepEqual(bad(r => (/手柄|屏幕|鼠標|設置|文件夾|粘貼|刷新率|默認|軟件|界面|網絡|視頻|信息|程序|數據|在線|導入/.test(r[1]) ? [r[1]] : [])), []);
});
test('项目的名字、说明和作者不超过能填的长度', () => {
  for (const c of [1, 2, 3]) { const at = k => ROW.get(k)[c]; for (const s of X.SAMPLES) assert.ok(at(s.name).length <= (c === 2 ? 19 : 21) && at(s.desc).length <= 120 && at(s.by).length <= 16, at(s.name) + ' ' + at(s.desc).length); for (const a of X.N1) for (const b of X.N2) assert.ok((at(a) + ' ' + at(b)).length <= 24); assert.ok(at(X.SPEC0.name).length <= 24); }
});
test('取词：占位符、单复数、同字不同义、漏翻时显示原文', () => {
  const { $t, $r, $j, setLang } = X; setLang('zh'); assert.deepEqual([$t('开火'), $t('传统'), $t('传统#摇杆'), $t`${3} 局`, $t`命中率 ${'50%'}`], ['开火', '传统', '传统', '3 局', '命中率 50%']); assert.equal($t`颜色 ${'main'} 要写成 #rrggbb，现在是 ${'"red"'}`, '颜色 main 要写成 #rrggbb，现在是 "red"', '颜色的写法里也有 #，不能当成标记切掉');
  setLang('en'); assert.deepEqual([$t('开火'), $t('传统'), $t('传统#摇杆'), $t`${1} 局`, $t`${3} 局`, $t`${2} 个${'Human'}靶`], ['Fire', 'Classic', 'Legacy', '1 run', '3 runs', '2 × Human']); assert.deepEqual([$t('击倒', 1), $t('击倒', 0), $t('击倒', 12)], ['knock', 'knocks', 'knocks']); assert.equal($t('没有这一句'), '没有这一句'); assert.equal($j(['One.', '', 'Two.']), 'One. Two.');
  setLang('ja'); assert.deepEqual([$t('开火'), $t`${2} 个${'人型'}靶`], ['射撃', '人型 ×2']); assert.equal($j(['一。', '二。']), '一。二。'); setLang('tw'); assert.equal($t('灵敏度'), '靈敏度');
});
test('成绩存的是原文，换语言后照样能看懂；玩家自己写的名字不动', () => {
  const { $r, setLang, cleanS, sensName, mouseName, OPTICS } = X, S = o => cleanS({ sensMode: 'bug', ...o }), L = [sensName(S({}), OPTICS[1]), sensName(S({ sensMode: 'num', look: 4, ads: 3, curve: 0 }), OPTICS[1]), sensName(S({ sensMode: 'alc' }), OPTICS[1]), mouseName(cleanS({ mouse: 1.5 }), OPTICS[1]), '8 米 · 普通 · 紫甲 · 60 秒 · R-301 1倍 · 键鼠', X.MIXED], to = c => { setLang(c); return L.map($r); };
  assert.deepEqual(to('zh'), L); assert.deepEqual(to('en'), ['41bug 3.2', '4-3 Classic', 'Custom 110/75', 'Mouse 1.5 ADS 1.0', '8 m · Normal · Purple shield · 60 s · R-301 1x · Mouse & keyboard', 'Changed mid-run']); assert.deepEqual(to('ja').slice(3, 5), ['マウス 1.5 ADS 1.0', '8 m · 普通 · 紫シールド · 60 秒 · R-301 1倍 · キーボード＆マウス']); assert.equal(to('tw')[4], '8 公尺 · 普通 · 紫甲 · 60 秒 · R-301 1倍 · 鍵鼠');
  setLang('en'); const s = X.SAMPLES[0]; assert.deepEqual([X.nameOf(s), X.nameOf({ name: s.name }), X.nameOf({ name: '开火' }), X.nameOf(X.cleanSpec({}))], ['Six Plates', s.name, '开火', 'Untitled drill']); setLang('zh');
});
test('没选过语言时看浏览器的设置', () => {
  const g = (...a) => X.guessLang(a); assert.deepEqual([g('zh-CN'), g('zh'), g('zh-Hans-TW'), g('zh-SG'), g('zh-TW'), g('zh-Hant'), g('zh-HK'), g('zh-Hant-CN'), g('ja'), g('ja-JP'), g('en-GB'), g('de-DE', 'ja-JP', 'en'), g('fr'), g(), g('jam', 'engb')], ['zh', 'zh', 'zh', 'zh', 'tw', 'tw', 'tw', 'tw', 'ja', 'ja', 'en', 'ja', 'en', 'en', 'en']);
});
test('版本号：开始画面上的、更新日志最上面一条的、package.json 里的是同一个', () => {
  const at = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), v = JSON.parse(at('package.json')).version, [, log] = /^## v(\d+\.\d+)，/m.exec(at('CHANGELOG.md')) || []; assert.match(v, /^\d+\.\d+\.0$/); assert.equal(log + '.0', v, '更新日志和 package.json'); assert.ok(at('index.html').includes(`VER = "${log}", NEWS = [["${log}"`), '网页里的版本号不对，先 npm run build'); assert.ok(at('CHANGELOG.md').indexOf('## ') === at('CHANGELOG.md').indexOf('## v' + log), '最新的一条在最上面');
});
test('更新日志：每一条都读得出版本、日期、小标题和说明，一个版本只有一条', () => {
  const N = news(); assert.ok(N.length > 4); const v = N.map(n => n[0]).filter(Boolean); assert.equal(new Set(v).size, v.length); for (const [k, [y, m, d], L] of N) { assert.ok(y >= 2026 && m >= 1 && m <= 12 && d >= 1 && d <= 31, k); assert.ok(L.length > 0, k + ' 没有内容'); for (const [t, q] of L) { assert.ok(t.length > 1 && t.length < 40, t); assert.ok(q.length > 0 && q.every(x => x.length > 4), t); } }
  for (let i = 1; i < v.length; i++) assert.ok(+v[i - 1].split('.')[1] > +v[i].split('.')[1], '新的在上面'); const text = JSON.stringify(N); assert.ok(!/<|https?:|[\w.+-]+@[\w-]+\.\w/i.test(text), '里面不能有网址、标签和邮箱');
});
test('App 是几个文件拼起来的：方法名不能重复，后面的会悄悄顶掉前面的', () => {
  const names = (f, start) => { const L = rd(f).split(start)[1].split('\n').slice(1), out = []; for (const l of L) { if (/^};?/.test(l)) break; const m = /^ {2}(?:async )?(?:get )?([A-Za-z_]\w*)\s*\(/.exec(l); if (m) out.push(m[1]); } return out; }, T = [['main', 'const App = {'], ['match', 'const Match = {'], ['bag', 'const Bag = {']].map(q => names(...q)); assert.ok(T[0].length > 100 && T[1].length > 15 && T[2].length > 3, String(T.map(t => t.length))); const all = T.flat(), twice = all.filter((n, i) => all.indexOf(n) !== i); assert.deepEqual(twice, []);
});
