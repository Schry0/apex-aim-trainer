// 把一文件夹的录音打包成一种声音：node voice/pack.mjs king-zh 文件夹
// 文件夹里一句一个 MP3，名字是台词的编号（g1.mp3、z2.mp3……，编号和要说的话在 src/taunt.js 的 BARBS 里）。少几句也行，没有的那句只出字幕。
// 想用自己的声音：照着台词录一套，转成单声道 MP3，打包以后换掉 voice 文件夹里的同名文件就行
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const RATE = { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160] }, HZ = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
// 一帧一帧数过去，算出有多少秒
export function seconds(b) { let i = b.toString('latin1', 0, 3) === 'ID3' ? 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9]) : 0, t = 0, n = 0; while (i + 4 < b.length) { if (b[i] !== 255 || (b[i + 1] & 224) !== 224) { i++; continue; } const v = b[i + 1] >> 3 & 3, r = RATE[v === 3 ? 3 : 2][b[i + 2] >> 4], hz = HZ[v]?.[b[i + 2] >> 2 & 3]; if (!r || !hz) { i++; continue; } const k = v === 3 ? 1152 : 576; t += k / hz; n++; i += Math.floor(k / 8 * r * 1000 / hz) + (b[i + 2] >> 1 & 1); } return n > 3 ? t : 0; }
const [, me, name, dir] = process.argv; if (me && import.meta.url.endsWith(me.split('/').at(-1)) && name) {
  if (!/^[a-z0-9]+-(zh|en|ja)$/.test(name)) throw new Error('名字要写成 声音-语言，比如 king-zh'); const L = readdirSync(dir).filter(f => /^[a-z]\d+\.mp3$/.test(f)).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), out = {}; for (const f of L) { const b = readFileSync(`${dir}/${f}`), s = seconds(b); if (!s || s > 8) throw new Error(`${f} 不是能用的 MP3，或者太长了`); out[f.slice(0, -4)] = [Math.round(s * 100) / 100, b.toString('base64')]; }
  const file = new URL(`${name}.js`, import.meta.url), t = `AIMPEX_VOICE('${name}', {\n${Object.entries(out).map(([k, [s, b]]) => `${k}: [${s}, '${b}']`).join(',\n')}\n});\n`; writeFileSync(file, t); console.log(name, L.length, '句', Math.round(t.length / 1024), 'KB，一共', Object.values(out).reduce((a, q) => a + q[0], 0).toFixed(1), '秒');
}
