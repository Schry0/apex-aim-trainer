// 跑全部测试，浏览器测试两个一组并行。也可以只跑几个：node tests/all.mjs io sens
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const at = f => fileURLToPath(new URL(f, import.meta.url)), browser = ['view', 'io', 'perf', 'workshop', 'cloud', 'round', 'title', 'nav', 'sens'], unit = ['sim', 'store'], pick = process.argv.slice(2);
const bad = pick.filter(n => ![...browser, ...unit].includes(n)); if (bad.length) { console.error('没有这个测试：' + bad.join('、')); process.exit(2); }
const jobs = [...unit, ...browser].filter(n => !pick.length || pick.includes(n)).map(n => ({ n, args: unit.includes(n) ? ['--test', '--test-reporter=spec', at(`${n}.test.mjs`)] : [at(`${n}.browser.mjs`)] })); let failed = 0;
const run = ({ n, args }) => new Promise(done => { const t = Date.now(), p = spawn(process.execPath, args); let out = ''; p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; }); p.on('close', code => { console.log(`${code ? '失败' : '通过'}  ${n}  ${((Date.now() - t) / 1000).toFixed(0)} 秒`); if (code) { failed++; console.log(out.split('\n').slice(-40).join('\n')); } done(); }); });
const next = async () => { for (let j; (j = jobs.shift());) await run(j); }; await Promise.all([next(), next()]); process.exit(failed ? 1 : 0);
