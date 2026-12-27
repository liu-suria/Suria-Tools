// Dependency-free build. Runtime registration also produces the static catalog.
import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = (p) => readFileSync(p, 'utf8');
const sources = (extension) =>
  readdirSync('tools')
    .filter((p) => p.endsWith(extension))
    .sort()
    .map((p) => 'tools/' + p);
const last = ['tools/registry.js', 'tools/mount.js'];
const js = [
  'tools/shared.js',
  ...sources('.js').filter((p) => p !== 'tools/shared.js' && !last.includes(p)),
  ...last,
];
const homeStyles = ['base.css', 'polish.css', 'navigation.css', 'home.css'];
const css = ['tools/image.css', ...sources('.css').filter((p) => p !== 'tools/image.css')];
const source = js
  .map(
    (p) => `/* ${p} */
${read(p)}`,
  )
  .join('\n;\n');
const body = `(()=>{
'use strict';
${source}
return {tools,mountTool,esc};
})()`;
const { tools, esc } = vm.runInNewContext(body, {}, { timeout: 1000 });
const catalog = tools.map(({ id, cat, icon, name, desc, keys, render, dependency }) => {
  const metadata = { id, cat, icon, name, desc, keys };
  if (
    !/^[a-z][a-z0-9-]*$/.test(id) ||
    typeof render !== 'function' ||
    Object.values(metadata).some((v) => typeof v !== 'string' || !v.trim())
  )
    throw Error('Invalid tool: ' + id);
  if (dependency && (!/^vendor\/[\w.-]+\.js$/.test(dependency.src) || !existsSync(dependency.src)))
    throw Error('Invalid dependency: ' + id);
  return metadata;
});
if (new Set(catalog.map((t) => t.id)).size !== catalog.length) throw Error('Duplicate tool IDs');
const card = (t) =>
  `<article class="tool-card" data-id="${esc(t.id)}" data-search="${esc(`${t.name} ${t.desc} ${t.cat} ${t.keys}`.toLowerCase())}"><button type="button" class="star" data-star="${esc(t.id)}" aria-label="收藏${esc(t.name)}" aria-pressed="false">☆</button><a class="tool-link" href="?tool=${esc(t.id)}"><div class="tool-icon">${esc(t.icon)}</div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p><span class="ux-card-category">${esc(t.cat)}</span></a></article>`;
const categories = [...new Set(catalog.map((t) => t.cat))];
const groups = categories
  .map((cat, i) => {
    const list = catalog.filter((t) => t.cat === cat);
    return `<div class="category" id="tool-category-${i}"><div class="category-title"><h3>${esc(cat)}</h3><span>${list.length}</span></div><div class="tool-grid">${list.map(card).join('')}</div></div>`;
  })
  .join('');
const check = process.argv.includes('--check');
const hash = (body) => createHash('sha256').update(body).digest('hex').slice(0, 12);
function emit(file, body) {
  if (!check) return writeFileSync(file, body);
  if (!existsSync(file) || read(file) !== body)
    throw Error(file + ' is stale or missing. Run node scripts/build.mjs');
}
function asset(prefix, body, ext) {
  const name = `${prefix}.${hash(body)}.${ext}`;
  emit(name, body);
  return name;
}
const runtime = asset(
  'runtime',
  `window.renderSuriaTool = ${body}.mountTool;
`,
  'js',
);
const styles = asset('tools', css.map(read).join('\n'), 'css');
const homeCSS = homeStyles.map(read).join('\n');
const homeJS = read('home.js').replace('__RUNTIME__', runtime).replace('__TOOLS_CSS__', styles);
let html = read('scripts/page-template.html')
  .replace('<!-- HOME_STYLE -->', `<style>${homeCSS}</style>`)
  .replace('<!-- HOME_SCRIPT -->', `<script>${homeJS}</script>`);
html = html
  .replace(
    '<nav id="nav"></nav>',
    `<nav id="nav"><button data-scroll="recentSection">◷ 最近使用</button>${categories.map((c, i) => `<button data-scroll="tool-category-${i}">• ${esc(c)}</button>`).join('')}</nav>`,
  )
  .replace('<div id="allTools"></div>', `<div id="allTools">${groups}</div>`)
  .replace('<p id="resultText"></p>', `<p id="resultText">找到 ${catalog.length} 个工具</p>`)
  .replace('id="favoriteSection"', 'id="favoriteSection" class="hidden"')
  .replace('id="recentSection"', 'id="recentSection" class="hidden"');
emit('index.html', html);
emit('tool-catalog.json', JSON.stringify(catalog, null, 2) + '\n');
emit(
  'runtime-assets.json',
  JSON.stringify(
    {
      entry: 'index.html',
      startup: ['index.html'],
      onDemand: [runtime, styles],
      sourceScripts: js,
      homeStyles,
      sourceStyles: css,
      policy: 'Local static assets; no homepage fetch, CDN, framework, or service worker.',
    },
    null,
    2,
  ) + '\n',
);
// Only prune intact obsolete generated bundles. Never delete hand-edited content.
for (const file of readdirSync('.')) {
  if (file === runtime || file === styles || !/^(runtime\.[0-9a-f]{12}\.js|tools\.[0-9a-f]{12}\.css)$/.test(file))
    continue;
  if (check || hash(read(file)) !== file.split('.')[1]) throw Error('Unexpected bundle: ' + file);
  unlinkSync(file);
}
console.log(
  JSON.stringify(
    {
      tools: catalog.length,
      homepageBytes: Buffer.byteLength(html),
      homepageGzipBytes: gzipSync(html).length,
      runtime,
      styles,
    },
    null,
    2,
  ),
);
