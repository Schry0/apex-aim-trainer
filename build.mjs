// 把 src/ 里的源码、样式和字体拼成一个可以单独打开的 index.html
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url';
const at = p => new URL(p, import.meta.url), src = f => readFileSync(at('src/' + f), 'utf8');
export const ORDER = ['lang', 'data', 'body', 'spec', 'move', 'sim', 'beat', 'tech', 'guns', 'hands', 'forge', 'models', 'sights', 'skins', 'gloves', 'heirs', 'melee', 'acts', 'load', 'scenes', 'suit', 'render', 'cross', 'pace', 'input', 'rate', 'touch', 'gyro', 'stay', 'audio', 'store', 'arena', 'net', 'room', 'ui', 'film', 'hud', 'pages', 'workshop', 'match', 'main'];
export function build() {
  const font = w => `@font-face { font-family: "Barlow Condensed"; font-style: normal; font-weight: ${w}; font-display: swap; src: url(data:font/woff2;base64,${readFileSync(at(`fonts/barlow-condensed-latin-${w}-normal.woff2`)).toString('base64')}) format("woff2"); }`;
  const fonts = '/* Barlow Condensed，Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)，SIL Open Font License 1.1 */\n' + [600, 700].map(font).join('\n');
  const put = (h, k, v) => { if (h.split(k).length !== 2) throw new Error('模板里找不到 ' + k); return h.replace(k, () => v); };
  // skins 文件夹里一个文件是一款皮肤，maps 文件夹里一个文件是一张对战地图，文件名就是编号
  const files = d => readdirSync(at(d)).filter(f => f.endsWith('.json')).sort().map(f => [f.slice(0, -5), JSON.parse(readFileSync(at(d + f), 'utf8'))]), ver = JSON.parse(readFileSync(at('package.json'), 'utf8')).version.split('.').slice(0, 2).join('.'), js = put(put(put(ORDER.map(f => src(f + '.js')).join('\n'), "/*VERSION*/'0'", JSON.stringify(ver)), '/*SKINS*/[]', JSON.stringify(files('skins/'))), '/*MAPS*/[]', JSON.stringify(files('maps/'))); if (/<\/script/i.test(js)) throw new Error('脚本里不能出现 </script');
  let h = src('index.template.html'); h = put(h, '/*FONTS*/', fonts); h = put(h, '/*STYLE*/', src('style.css')); return put(h, '/*SCRIPT*/', js);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const h = build(); writeFileSync(at('index.html'), h); console.log('index.html', (h.length / 1024).toFixed(0) + ' KB'); }
