// Dependency-free build. Runtime registration also produces the static catalog.
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const js=['final.js','tools-extra.js','enhancements.js','category-order.js','tool-quality.js','image-base64.js','qr-enhanced.js','image-studio-v2.js','long-image-stitch.js','vps-carpool-calculators.js','image-target-workbench.js','image-studio-ux-v3.js','tool-experience.js'];
const css=['final.css','polish.css','enhancements.css','navigation-fix.css','tool-experience.css','tool-quality.css','image-base64.css','qr-enhanced.css'];
const read=p=>readFileSync(p,'utf8');
const context=vm.createContext({window:{}});
for(const p of js)vm.runInContext(read(p),context,{filename:p,timeout:1000});
const catalog=JSON.parse(vm.runInContext('JSON.stringify(tools.map(({render,...t})=>t))',context));
if(new Set(catalog.map(t=>t.id)).size!==catalog.length)throw Error('Duplicate tool IDs');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const card=t=>`<article class="tool-card" data-id="${esc(t.id)}" data-search="${esc(`${t.name} ${t.desc} ${t.cat} ${t.keys}`.toLowerCase())}"><button type="button" class="star" data-star="${esc(t.id)}" aria-label="收藏${esc(t.name)}" aria-pressed="false">☆</button><a class="tool-link" href="?tool=${esc(t.id)}"><div class="tool-icon">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p><span class="ux-card-category">${esc(t.cat)}</span></a></article>`;
const categories=[...new Set(catalog.map(t=>t.cat))];
const groups=categories.map((cat,i)=>{const list=catalog.filter(t=>t.cat===cat);return `<div class="category" id="tool-category-${i}"><div class="category-title"><h3>${esc(cat)}</h3><span>${list.length}</span></div><div class="tool-grid">${list.map(card).join('')}</div></div>`}).join('');
function asset(prefix,body,ext){const name=`${prefix}.${createHash('sha256').update(body).digest('hex').slice(0,12)}.${ext}`;writeFileSync(name,body);return name}
const runtime=asset('runtime',js.map(p=>`/* ${p} */\n${read(p)}`).join('\n;\n'),'js');
const styles=asset('tools',css.map(read).join('\n'),'css');
const homeCSS=css.filter(p=>['final.css','polish.css','navigation-fix.css'].includes(p)).map(read).join('\n')+read('home.css');
const homeJS=read('home.js').replace('__RUNTIME__',runtime).replace('__TOOLS_CSS__',styles);
let html=read('scripts/page-template.html').replace('<!-- HOME_STYLE -->',`<style>${homeCSS}</style>`).replace('<!-- HOME_SCRIPT -->',`<script>${homeJS}</script>`);
html=html.replace('<nav id="nav"></nav>',`<nav id="nav"><button data-scroll="recentSection">◷ 最近使用</button>${categories.map((c,i)=>`<button data-scroll="tool-category-${i}">• ${esc(c)}</button>`).join('')}</nav>`).replace('<div id="allTools"></div>',`<div id="allTools">${groups}</div>`).replace('<p id="resultText"></p>',`<p id="resultText">找到 ${catalog.length} 个工具</p>`).replace('id="favoriteSection"','id="favoriteSection" class="hidden"').replace('id="recentSection"','id="recentSection" class="hidden"');
writeFileSync('index.html',html);
writeFileSync('tool-catalog.json',JSON.stringify(catalog,null,2)+'\n');
writeFileSync('runtime-assets.json',JSON.stringify({entry:'index.html',startup:['index.html'],onDemand:[runtime,styles],sourceScripts:js,sourceStyles:css,policy:'Local static assets; no homepage fetch, CDN, framework, or service worker.'},null,2)+'\n');
console.log(JSON.stringify({tools:catalog.length,homepageBytes:Buffer.byteLength(html),homepageGzipBytes:gzipSync(html).length,legacyStartupBytes:js.concat(css).reduce((n,p)=>n+Buffer.byteLength(read(p)),0),runtime,styles},null,2));
