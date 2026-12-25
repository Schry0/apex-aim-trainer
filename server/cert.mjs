// ── https 证书：向 Let's Encrypt 免费申请，直接发给 IP 地址，不用买域名 ──
// 给 IP 的证书只管六天多，所以还剩一半的时候就换新的；换的时候不断线。80 端口要让外面进得来：它会来问一句暗号，确认这台机器是我们的
import fs from 'node:fs'; import path from 'node:path'; import net from 'node:net'; import { X509Certificate } from 'node:crypto'; import acme from 'acme-client';
const sleep = ms => new Promise(r => setTimeout(r, ms)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), LE = process.env.ACME || 'https://acme-v02.api.letsencrypt.org/directory';
const read = f => { try { return fs.readFileSync(f); } catch { return null; } };
// 手上这张还能用多久（毫秒）；不是给这几个名字的、读不出来的，算 0
export function left(pem, names) { try { const c = new X509Certificate(pem); return names.every(n => (net.isIP(n) ? c.checkIP(n) : c.checkHost(n))) ? Date.parse(c.validTo) - Date.now() : 0; } catch { return 0; } }
export const span = pem => { const c = new X509Certificate(pem); return Date.parse(c.validTo) - Date.parse(c.validFrom); };
// 出错的原因翻成人话
export const plain = e => { const t = String(e?.message || e); return /Timeout during connect|likely firewall|Connection refused|connection reset|Fetching http/i.test(t) ? '外面连不到这台服务器的 80 端口。去云服务商的网页上，在防火墙里放行 TCP 80 和 TCP 443。' : /too many|rateLimited|rate limit/i.test(t) ? '申请得太勤，Let’s Encrypt 让歇一会儿，几小时后会自动再试。' : /ENOTFOUND|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network|socket/i.test(t) ? '连不上 Let’s Encrypt，过一会儿自动再试。' : '证书没办下来，过一会儿自动再试：' + t.slice(0, 200); };
async function ask(dir, names, word) {
  const f = path.join(dir, 'account.pem'); let k = read(f); if (!k) { k = await acme.crypto.createPrivateEcdsaKey(); fs.writeFileSync(f, k, { mode: 0o600 }); }
  const C = new acme.Client({ directoryUrl: LE, accountKey: k, backoffAttempts: 12, backoffMin: 2000, backoffMax: 8000 }); await C.api.createAccount({ termsOfServiceAgreed: true });          // 账号已经有了的话，直接拿来用；C.createAccount 会多发一次空的修改，被拒绝
  const o = await C.createOrder({ identifiers: names.map(value => ({ type: net.isIP(value) ? 'ip' : 'dns', value })), ...(names.some(n => net.isIP(n)) && { profile: 'shortlived' }) });
  for (const a of await C.getAuthorizations(o)) { if (a.status === 'valid') continue; const c = a.challenges.find(c => c.type === 'http-01'); word.set(c.token, await C.getChallengeKeyAuthorization(c)); try { await C.completeChallenge(c); await C.waitForValidStatus(a); } finally { word.delete(c.token); } }
  const [key, csr] = await acme.crypto.createCsr({ altNames: names }, await acme.crypto.createPrivateEcdsaKey()); let d = await C.finalizeOrder(o, csr); for (let i = 0; i < 40 && !(d.status === 'valid' && d.certificate); i++) { if (d.status === 'invalid') throw new Error('订单没通过：' + JSON.stringify(d.error || '')); await sleep(1500); d = await C.getOrder(d); } return [key, await C.getCertificate(d)];          // 续期的时候验证可以沿用，订单一上来就是 ready，要自己等到 valid
}
// 一直保持有一张能用的。on 在开头和每次换新以后叫一次，bad 在办不下来的时候叫
export async function keepCert({ dir, names, word, on, bad, log }) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); const K = path.join(dir, 'key.pem'), P = path.join(dir, 'cert.pem'); let key = read(K), cert = read(P), n = 0; if (left(cert, names) > 0 && key) await on({ key, cert, until: Date.now() + left(cert, names) }); else cert = null;
  const turn = async () => {
    for (;;) {
      const l = cert ? left(cert, names) : 0, half = cert ? span(cert) / 2 : 0; if (l > half) { n = 0; await sleep(clamp(l - half + 500, 1000, 3600e3 * 6)); continue; }
      try { log('办证书：' + names.join('、')); const [k, c] = await ask(dir, names, word); fs.writeFileSync(K, k, { mode: 0o600 }); fs.writeFileSync(P, c); [key, cert] = [k, c]; n = 0; log('证书办好了，管 ' + (left(c, names) / 864e5).toFixed(1) + ' 天'); await on({ key, cert, until: Date.now() + left(c, names) }); }
      catch (e) { const t = plain(e); log(t, '|', String(e?.message || e).slice(0, 300)); if (!cert) bad(t); n++; await sleep([20, 60, 180, 600, 1800, 3600][Math.min(n - 1, 5)] * 1000); }
    }
  }; turn().catch(e => log('证书这一块停了：', e?.stack || e));
}
