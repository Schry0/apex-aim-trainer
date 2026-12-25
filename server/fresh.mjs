// ── 自己更新：公开网站出了新版本，隔一会儿就拿过来换上 ──
// 网站上有一张清单 server/files.json，写着每个文件的指纹。先把新的一整套拿到旁边，指纹全对、自己试跑一遍没问题，等没人在玩的时候才换。换不成就接着用旧的
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto'; import { execFile } from 'node:child_process';
const sha = b => createHash('sha256').update(b).digest('hex'), run = (c, a, o) => new Promise((ok, no) => execFile(c, a, { timeout: 300000, maxBuffer: 4e6, ...o }, (e, out, err) => (e ? no(new Error((err || out || e.message).slice(-600))) : ok(out))));
const okName = f => /^[\w][\w./-]*$/.test(f) && !f.includes('..');
const get = async u => { const r = await fetch(u, { signal: AbortSignal.timeout(120000), cache: 'no-store' }); if (!r.ok) throw new Error(r.status + ' ' + u); return Buffer.from(await r.arrayBuffer()); };
// 把一整套拿到 to 里。old 里有一样的就直接抄，不再下载
export async function bring(from, to, old, list) {
  for (const [f, h] of Object.entries(list.files)) { if (!okName(f)) throw new Error('清单里有不对的名字：' + f); const p = path.join(to, f); fs.mkdirSync(path.dirname(p), { recursive: true }); let b = null; if (old) try { b = fs.readFileSync(path.join(old, f)); if (sha(b) !== h) b = null; } catch { /* 旧的里没有 */ } if (!b) { b = await get(from + f + '?h=' + h.slice(0, 12)); if (sha(b) !== h) throw new Error('指纹对不上，网站可能正在更新：' + f); } fs.writeFileSync(p, b); }
  const lock = 'server/package-lock.json', same = old && list.files[lock] && (() => { try { return sha(fs.readFileSync(path.join(old, lock))) === list.files[lock]; } catch { return false; } })(); if (same && fs.existsSync(path.join(old, 'server/node_modules'))) fs.cpSync(path.join(old, 'server/node_modules'), path.join(to, 'server/node_modules'), { recursive: true });
  else { const npm = path.join(path.dirname(fs.realpathSync(process.execPath)), '../lib/node_modules/npm/bin/npm-cli.js'); await run(process.execPath, [npm, 'ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: path.join(to, 'server') }); }
  await run(process.execPath, [path.join(to, 'server/main.mjs'), '--check'], { cwd: to, env: { ...process.env, AIMPEX_ROOT: to, HTTP: '0', UDP: '0' } });
}
export const listOf = async from => { const l = JSON.parse((await get(from + 'server/files.json?t=' + Date.now())).toString()); if (!l?.files?.['index.html'] || !l.files['server/main.mjs']) throw new Error('清单不对'); return l; };
// 换上去：app 是一个指向当前那一套的链接，一下子换过去；多出来的旧的删掉，留一套备用
export function swap(data, id) { const app = path.join(data, 'app'), t = app + '.new'; try { fs.unlinkSync(t); } catch { /* 没有 */ } fs.symlinkSync(path.join('sets', id), t); fs.renameSync(t, app); const D = path.join(data, 'sets'), L = fs.readdirSync(D).map(n => [n, fs.statSync(path.join(D, n)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [n] of L.slice(2)) if (n !== id) fs.rmSync(path.join(D, n), { recursive: true, force: true }); }
export function keepFresh({ root, data, from, busy, log, bye }) {
  if (!from) return; const now = () => { try { return JSON.parse(fs.readFileSync(path.join(root, 'server/files.json'), 'utf8')).id; } catch { return ''; } }, have = now(); let bad = '', at = 0, ready = '';
  const look = async () => {
    if (ready) { if (!busy() || Date.now() - at > 6 * 3600e3) { swap(data, ready); log('换成新版本，重新启动'); bye(); setTimeout(() => process.exit(0), 800); } return; }
    const l = await listOf(from); if (l.id === have || l.id === bad) return; const to = path.join(data, 'sets', l.id); log('有新版本 ' + l.ver + '，正在拿…'); try { fs.rmSync(to, { recursive: true, force: true }); await bring(from, to, root, l); ready = l.id; at = Date.now(); log('新版本拿好了，等没人玩的时候换上'); } catch (e) { fs.rmSync(to, { recursive: true, force: true }); if (/试跑|check/.test(e.message)) bad = l.id; throw e; }
  };
  const go = () => look().catch(e => log('这次没更新成：', e.message)).finally(() => setTimeout(go, ready ? 60e3 : 900e3 + Math.random() * 300e3)); setTimeout(go, 60e3); process.on('SIGUSR2', () => { log('现在就看有没有新版本'); look().catch(e => log('这次没更新成：', e.message)); });
}
// 命令行：第一次装的时候用。node fresh.mjs <网站> <放在哪>
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) try { const [, , from, data] = process.argv, l = await listOf(from), to = path.join(data, 'sets', l.id), old = (() => { try { return fs.realpathSync(path.join(data, 'app')); } catch { return ''; } })(); if (old !== to) { fs.rmSync(to, { recursive: true, force: true }); await bring(from, to, old, l); swap(data, l.id); } console.log(l.ver); } catch (e) { console.error('没成：' + e.message); process.exit(1); }
