// GitHub 首页上那四个一键下载的包：里面的东西齐不齐、是不是最新的、README 里的链接对不对。改了提示词、白模、皮肤、地图以后没重新打包，这里就过不了。node --test tests/kit.test.mjs
import { test } from 'node:test'; import assert from 'node:assert/strict'; import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'; import { execFileSync } from 'node:child_process'; import { tmpdir } from 'node:os'; import { inflateRawSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
const at = p => fileURLToPath(new URL('../' + p, import.meta.url)), rd = p => readFileSync(at(p));
// 读压缩包：从最后的目录表里找每个文件
const unzip = p => { const b = rd(p), F = new Map(); let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--; let q = b.readUInt32LE(e + 16); for (let i = 0; i < b.readUInt16LE(e + 10); i++) { const m = b.readUInt16LE(q + 10), n = b.readUInt32LE(q + 20), l = b.readUInt16LE(q + 28), x = b.readUInt16LE(q + 30), c = b.readUInt16LE(q + 32), o = b.readUInt32LE(q + 42), name = b.toString('utf8', q + 46, q + 46 + l), s = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), d = b.subarray(s, s + n); F.set(name, m ? inflateRawSync(d) : d); q += 46 + l + x + c; } return F; };
const same = (z, name, file) => assert.ok(z.get(name)?.equals(rd(file)), `${name} 和 ${file} 不一样，要重新打包：node kit/pack.mjs、kit/map/pack.mjs、kit/heir/pack.mjs、kit/glove/pack.mjs`), png = b => b?.readUInt32BE(0) === 0x89504e47;

test('枪械皮肤制作包：说明、提示词、工具、23 把枪的白模、做好的皮肤都在，而且是最新的', () => {
  const z = unzip('downloads/aimpex-skin-kit.zip'), D = mkdtempSync(tmpdir() + '/white-'); same(z, '0-先看我.txt', 'kit/START.txt'); for (const f of ['PROMPT.txt', 'FIX.txt', 'skin_tool.py']) same(z, f, 'kit/' + f); const S = readdirSync(at('skins')); for (const f of S) { same(z, 'skins/' + f, 'skins/' + f); assert.ok(png(z.get('example/' + f.replace('.json', '.png'))), f + ' 没有图'); } assert.equal([...z.keys()].filter(k => k.startsWith('skins/')).length, S.length, '包里多了旧皮肤');
  execFileSync('node', [at('kit/white.mjs'), D]); const W = readdirSync(D).filter(f => f.endsWith('.json')); assert.ok(W.length >= 19); for (const f of W) { assert.ok(z.get('white/' + f)?.equals(readFileSync(D + '/' + f)), f + ' 的白模变了，要重新打包'); assert.ok(png(z.get('white/' + f.replace('.json', '.png'))) && z.has('white/' + f.replace('.json', '.obj'))); } rmSync(D, { recursive: true, force: true }); const names = z.get('PROMPT.txt').toString(); for (const f of W) assert.ok(names.includes(f.slice(0, -5)), '提示词里没写 ' + f);
});
test('对战地图制作包：说明、提示词、工具、四张做好的地图和图都在，而且是最新的', () => {
  const z = unzip('downloads/aimpex-map-kit.zip'); same(z, '0-先看我.txt', 'kit/map/START.txt'); for (const f of ['PROMPT.txt', 'map_tool.py']) same(z, f, 'kit/map/' + f); const L = readdirSync(at('maps')); for (const f of L) { same(z, 'example/' + f, 'maps/' + f); assert.ok(png(z.get('example/' + f.replace('.json', '.png'))), f + ' 没有图'); } assert.equal([...z.keys()].filter(k => k.endsWith('.json')).length, L.length);
});
test('传家宝制作包、手套制作包：说明、提示词、工具、白模、例子都在，而且是最新的；例子自己过得了检查', () => {
  for (const [zip, dir, ex, tool, whites] of [['aimpex-heirloom-kit.zip', 'heir', 'heirs', 'heir_tool.py', ['bat', 'claw', 'kunai', 'twin']], ['aimpex-glove-kit.zip', 'glove', 'gloves', 'glove_tool.py', ['template']]]) {
    const z = unzip('downloads/' + zip), D = mkdtempSync(tmpdir() + '/own-'); same(z, '0-先看我.txt', `kit/${dir}/START.txt`); for (const f of ['PROMPT.txt', tool]) same(z, f, `kit/${dir}/${f}`); if (dir === 'heir') same(z, 'skin_tool.py', 'kit/skin_tool.py'); const L = readdirSync(at(ex)); assert.ok(L.length >= 2); for (const f of L) { same(z, 'example/' + f, `${ex}/${f}`); assert.ok(png(z.get('example/' + f.replace('.json', '.png'))), f + ' 没有图'); } assert.equal([...z.keys()].filter(k => /^example\/.*json$/.test(k)).length, L.length, '包里多了旧例子');
    execFileSync('node', [at(`kit/${dir}/white.mjs`), D + '/white']); for (const f of whites) { assert.ok(z.get(`white/${f}.json`)?.equals(readFileSync(`${D}/white/${f}.json`)), f + ' 的白模变了，要重新打包'); assert.ok(png(z.get(`white/${f}.png`))); } assert.ok(/自己设计/.test(z.get('PROMPT.txt').toString()), '提示词里要写明造型自己设计'); rmSync(D, { recursive: true, force: true });
  }
});
test('首页最前面就有四个下载链接，点了就下；包不太大', () => {
  const t = rd('README.md').toString(), A = ['aimpex-skin-kit.zip', 'aimpex-map-kit.zip', 'aimpex-heirloom-kit.zip', 'aimpex-glove-kit.zip']; for (const f of A) { const i = t.indexOf(f); assert.ok(i > 0 && i < t.indexOf('**繁體中文**'), '链接要放在最前面'); assert.ok(t.includes(`(https://schry0.github.io/apex-aim-trainer/downloads/${f})`)); assert.ok(rd('downloads/' + f).length < 4e6, f + ' 太大'); }
});
