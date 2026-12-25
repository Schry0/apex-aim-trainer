// ── 外接的一层从哪来：一个私有的 GitHub 仓库，根目录里有 plugin.mjs ──
// 服务器有一把只读的钥匙（deploy key），隔一会儿看一次仓库有没有变。变了就整个拿到旁边，试跑一遍没问题，等没人玩的时候换上。
// 开源的这部分不知道里面是什么，只管装上。见 main.mjs 里的 PLUGIN
import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const run = (c, a, o = {}) => new Promise((ok, no) => execFile(c, a, { timeout: 180000, maxBuffer: 4e6, ...o }, (e, out, err) => (e ? no(new Error((err || e.message).trim().slice(-500))) : ok(out))));
export const okRepo = r => /^[A-Za-z0-9][\w.-]*\/[\w.-]+$/.test(r) && !r.includes('..');
// GitHub 自己公布的门锁，先记下来，连的时候对得上才连
async function doors(data) { const f = path.join(data, 'github.keys'); try { const r = await fetch('https://api.github.com/meta', { signal: AbortSignal.timeout(15000), headers: { 'user-agent': 'aimpex-server' } }), L = (await r.json()).ssh_keys; if (Array.isArray(L) && L.length && L.every(k => /^[\w@.-]+ [A-Za-z0-9+/=]+$/.test(k))) fs.writeFileSync(f, L.map(k => 'github.com ' + k).join('\n') + '\n'); } catch { /* 用上次记下的 */ } return f; }
const envOf = async data => { const f = await doors(data), strict = fs.existsSync(f); return { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: `ssh -F /dev/null -i ${path.join(data, 'plug.key')} -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=20 -o UserKnownHostsFile=${f} -o StrictHostKeyChecking=${strict ? 'yes' : 'accept-new'}` }; };
export const have = data => { try { return path.basename(fs.realpathSync(path.join(data, 'plug'))); } catch { return ''; } };
// 拿最新的一份，试跑。返回它的编号；和现在的一样就返回空
export async function bringPlug({ repo, data, root, url, bad = '' }) {
  if (!okRepo(repo)) throw new Error('仓库的名字不对：' + repo); const env = url ? process.env : await envOf(data), at = url || `git@github.com:${repo}.git`, id = (await run('git', ['ls-remote', at, 'refs/heads/main'], { env })).split(/\s/)[0]; if (!/^[0-9a-f]{40}$/.test(id)) throw new Error('仓库里还没有东西（没有 main 这一支）'); if (id === have(data) || id === bad) return ''; const D = path.join(data, 'plugs'), to = path.join(D, id);
  fs.mkdirSync(D, { recursive: true }); fs.rmSync(to, { recursive: true, force: true }); await run('git', ['clone', '-q', '--depth', '1', '--branch', 'main', at, to], { env }); if (!fs.existsSync(path.join(to, 'plugin.mjs'))) { fs.rmSync(to, { recursive: true, force: true }); throw new Error('仓库里没有 plugin.mjs'); }
  const tmp = fs.mkdtempSync(path.join(data, 'try-')); try { await run(process.execPath, [path.join(root, 'server/main.mjs'), '--check'], { env: { ...process.env, AIMPEX_ROOT: root, AIMPEX_DATA: tmp, PLUGIN: path.join(to, 'plugin.mjs'), HTTP: '0', UDP: '0' } }); } catch (e) { fs.rmSync(to, { recursive: true, force: true }); throw Object.assign(new Error('试跑没过：' + e.message), { id }); } finally { fs.rmSync(tmp, { recursive: true, force: true }); } return id;
}
export function putPlug(data, id) { const l = path.join(data, 'plug'), t = l + '.new'; fs.rmSync(t, { force: true }); fs.symlinkSync(path.join('plugs', id), t); fs.renameSync(t, l); const D = path.join(data, 'plugs'), L = fs.readdirSync(D).map(n => [n, fs.statSync(path.join(D, n)).mtimeMs]).sort((a, b) => b[1] - a[1]); for (const [n] of L.slice(2)) if (n !== id) fs.rmSync(path.join(D, n), { recursive: true, force: true }); }
export function keepPlug({ repo, data, root, busy, log, bye }) {
  let ready = '', at = 0, bad = ''; const look = async () => { if (!ready) { try { ready = await bringPlug({ repo, data, root, bad }); } catch (e) { bad = e.id || bad; throw e; } if (ready) { at = Date.now(); log('外接的一层有新的，等没人玩的时候换上'); } } if (ready && (!busy() || Date.now() - at > 6 * 3600e3)) { putPlug(data, ready); log('换上新的，重新启动'); bye(); setTimeout(() => process.exit(0), 800); } };
  const go = () => look().catch(e => log('外接的一层这次没更新成：', e.message)).finally(() => setTimeout(go, ready ? 60e3 : 600e3 + Math.random() * 300e3)); setTimeout(go, 90e3); process.on('SIGUSR2', () => { look().catch(e => log('外接的一层这次没更新成：', e.message)); });
}
// 命令行：第一次接上的时候用。node plug.mjs <名字/仓库>
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) try { const data = process.env.AIMPEX_DATA || '/var/lib/aimpex', id = await bringPlug({ repo: process.argv[2], data, root: path.resolve(new URL('..', import.meta.url).pathname), url: process.env.PLUG_URL }); if (id) putPlug(data, id); console.log(have(data).slice(0, 7)); process.exit(0); } catch (e) { console.error(/Permission denied|publickey|not found|Could not read/i.test(e.message) ? '还进不去这个仓库。看看钥匙加好没有、仓库的名字对不对，再试一次。' : '没成：' + e.message); process.exit(1); }
