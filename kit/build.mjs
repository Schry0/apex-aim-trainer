// 拼出皮肤预览网页：node kit/build.mjs <输出的文件>
import { readFileSync, writeFileSync } from 'node:fs'; import { build } from '../build.mjs';
const at = p => new URL(p, import.meta.url), h = build(), kit = readFileSync(at('kit.js'), 'utf8').replace('/*SAMPLE*/', () => JSON.stringify(JSON.parse(readFileSync(at('../skins/r99-raptor.json'), 'utf8')))), i = h.lastIndexOf('}\n</script>'); if (i < 0) throw new Error('找不到脚本');
writeFileSync(process.argv[2], h.slice(0, i) + '\n' + kit + '\n' + h.slice(i).replace(/<title>[^<]*<\/title>/, '')); console.log(process.argv[2]);
