/* final.js */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const storage={get:(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch{return d}},set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const state={current:null,editingWorkspace:null,selectedTools:[]};
const esc=s=>String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const toast=s=>{const el=$('#toast');el.textContent=s;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),1700)};
const copy=async s=>{try{await navigator.clipboard.writeText(s);toast('已复制')}catch{toast('复制失败')}};
const download=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)};
const readImage=(file,cb)=>{if(!file)return;const url=URL.createObjectURL(file),img=new Image();const cleanup=()=>URL.revokeObjectURL(url);img.onload=()=>{cleanup();cb(img)};img.onerror=cleanup;img.src=url};
const safeMarkdown=s=>{const html=marked.parse(String(s||''));const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('script,style,iframe,object,embed,form').forEach(node=>node.remove());doc.querySelectorAll('*').forEach(node=>{[...node.attributes].forEach(attr=>{const name=attr.name.toLowerCase(),value=attr.value.trim().toLowerCase();if(name.startsWith('on')||((name==='href'||name==='src')&&value.startsWith('javascript:')))node.removeAttribute(attr.name)});});return doc.body.innerHTML};
const panel=(a='输入',b='结果')=>`<div class="form-grid"><div class="panel"><label>${a}</label><textarea id="input"></textarea><div id="controls" class="actions"></div></div><div class="panel"><label>${b}</label><div id="output" class="output"></div><div id="outActions" class="actions"></div></div></div>`;
function T(id,cat,icon,name,desc,keys,render){return{id,cat,icon,name,desc,keys,render}}
const tools=[
T('qr','文本工具','▦','二维码生成','文字、网址生成二维码','qr code 二维码',qrTool),T('qr-read','文本工具','⌗','二维码识别','从图片读取二维码内容','扫码 qr reader',qrReadTool),T('json','开发工具','{}','JSON 格式化','格式化、压缩和校验 JSON','beautify minify',jsonTool),T('yaml-json','开发工具','Y','YAML / JSON','YAML 与 JSON 双向转换','yaml json convert',yamlTool),T('xml','开发工具','<>','XML 格式化','格式化 XML 文本','xml format',xmlTool),T('sql','开发工具','SQL','SQL 格式化','基础 SQL 排版与压缩','sql formatter',sqlTool),T('base64','编码工具','B64','Base64 编解码','文本与 Base64 双向转换','encode decode',base64Tool),T('url','编码工具','%','URL 编解码','URL 参数编码和解码','url encode decode',urlTool),T('unicode','编码工具','U+','Unicode 转换','中文与 Unicode 转义互转','unicode escape',unicodeTool),T('html-entity','编码工具','&;','HTML 实体转换','HTML 实体编码和解码','html entity',htmlEntityTool),T('jwt','开发工具','JWT','JWT 解析','本地解析 Header 与 Payload','token decode',jwtTool),T('uuid','开发工具','#','UUID 生成','批量生成 UUID v4','guid random',uuidTool),T('hash','开发工具','⌁','SHA 哈希','生成 SHA-1、256、512','digest hash',hashTool),T('hmac','开发工具','H','HMAC 生成','使用密钥生成 HMAC','hmac crypto',hmacTool),T('password','开发工具','✦','随机密码','生成高强度随机密码','password generator',passwordTool),T('regex','开发工具','.*','正则测试','实时测试正则表达式','regexp tester',regexTool),T('diff','开发工具','≠','文本 Diff','逐行比较两段文本','compare diff',diffTool),T('curl-fetch','开发工具','↗','Curl 转 Fetch','将常见 Curl 转换为 Fetch','curl javascript',curlFetchTool),T('url-parser','网络工具','⛓','URL 解析','拆解 URL 各组成部分','url parser',urlParserTool),T('ua','网络工具','UA','User-Agent','查看当前浏览器 User-Agent','browser ua',uaTool),T('timestamp','时间工具','◷','时间戳转换','时间戳与日期时间互转','unix timestamp',timestampTool),T('cron','时间工具','⏱','Cron 生成器','生成常用 Cron 表达式','schedule cron',cronTool),T('date-calc','时间工具','▣','日期计算','计算两个日期相差天数','days date',dateCalcTool),T('age','时间工具','🎂','年龄计算','计算年龄与已生活天数','birthday age',ageTool),T('countdown','时间工具','⌛','倒计时','计算距离目标日期的时间','countdown timer',countdownTool),T('workday','时间工具','工','工作日计算','统计周一至周五工作日','weekday business',workdayTool),T('markdown','文本工具','M↓','Markdown 预览','实时渲染 Markdown','md html',markdownTool),T('text-stats','文本工具','字','字数统计','统计字符、字数、行数','word count',textStatsTool),T('case','文本工具','Aa','大小写转换','英文大小写与标题格式','uppercase lowercase',caseTool),T('dedupe','文本工具','≡','文本去重','按行去重并保留顺序','remove duplicate',dedupeTool),T('sort-lines','文本工具','↕','文本排序','按行升序、降序排序','sort lines',sortLinesTool),T('line-number','文本工具','№','添加行号','为每一行添加编号','line number',lineNumberTool),T('image-convert','图片工具','↻','图片格式转换','转换 JPG、PNG、WebP','image convert',imageConvertTool),T('image-resize','图片工具','↔','图片尺寸调整','按宽高缩放图片','resize scale',imageResizeTool),T('image-watermark','图片工具','印','图片加水印','添加文字水印并导出','watermark',imageWatermarkTool),T('image-rotate','图片工具','⟳','图片旋转翻转','旋转或镜像图片','rotate flip',imageRotateTool),T('svg-png','图片工具','SVG','SVG 转 PNG','将 SVG 文本渲染为 PNG','svg png',svgPngTool),T('nine-grid','图片工具','九','九宫格切图','将图片切成 9 张方格图','grid crop',nineGridTool),T('color','设计工具','◉','颜色转换','HEX、RGB、HSL 互转','color hex rgb hsl',colorTool),T('gradient','设计工具','▰','渐变生成器','生成 CSS 线性渐变','css gradient',gradientTool),T('shadow','设计工具','▱','阴影生成器','可视化生成 box-shadow','css shadow',shadowTool),T('radius','设计工具','◜','圆角生成器','生成 border-radius','css radius',radiusTool)
];
const categories=['首页',...new Set(tools.map(t=>t.cat))];
const defaults=[{id:'image',name:'图片处理',icon:'🖼',tools:['image-resize','image-watermark','image-convert']},{id:'dev',name:'开发调试',icon:'💻',tools:['json','yaml-json','jwt','hash','regex']},{id:'time',name:'时间效率',icon:'⏰',tools:['timestamp','cron','date-calc','workday']}];
function getWorkspaces(){const v=storage.get('workspaces',null);if(Array.isArray(v))return v;storage.set('workspaces',defaults);return structuredClone(defaults)}
function init(){document.title='Suria Tools';$('#toolCount').textContent=tools.length;renderNav();renderHome();bind();applyTheme();route()}
function bind(){$('#search').oninput=e=>renderAll(e.target.value);$('#menuBtn').onclick=()=>$('#sidebar').classList.toggle('open');$$('[data-home]').forEach(b=>b.onclick=goHome);$('#backBtn').onclick=goHome;$('#themeBtn').onclick=toggleTheme;$('#resetBtn').onclick=()=>{if(confirm('清除收藏、常用记录、工作台和主题设置？')){['favorites','recent','usage','workspaces','theme'].forEach(k=>localStorage.removeItem(k));location.reload()}};$('#newWorkspace').onclick=()=>openWorkspaceEditor();$('#favoriteBtn').onclick=()=>toggleFavorite(state.current);$('#addWorkspaceBtn').onclick=addCurrentToWorkspace;document.addEventListener('keydown',e=>{if(e.key==='/'&&!/input|textarea/i.test(e.target.tagName)){e.preventDefault();$('#search').focus()}if(e.key==='Escape')closeModal()});window.onpopstate=route}
function renderNav(){$('#nav').innerHTML=categories.map((c,i)=>`<button data-cat="${esc(c)}" class="${i===0?'active':''}">${i===0?'⌂':'•'} ${esc(c)}</button>`).join('');$('#nav').onclick=e=>{const b=e.target.closest('button');if(!b)return;$$('#nav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');goHome();const c=b.dataset.cat;$('#search').value=c==='首页'?'':c;renderAll($('#search').value);$('#sidebar').classList.remove('open')}}
function renderHome(){renderWorkspaces();renderSaved();renderAll($('#search').value||'')}
function card(t){const on=storage.get('favorites',[]).includes(t.id);return `<article class="tool-card" data-id="${t.id}"><button class="star ${on?'on':''}" data-star="${t.id}">${on?'★':'☆'}</button><div class="tool-icon">${t.icon}</div><h3>${esc(t.name)}</h3><p>${esc(t.desc)}</p></article>`}
function bindCards(root=document){root.querySelectorAll('.tool-card').forEach(c=>c.onclick=e=>{if(e.target.dataset.star){e.stopPropagation();toggleFavorite(e.target.dataset.star);return}openTool(c.dataset.id)})}
function renderAll(q=''){const term=q.trim().toLowerCase();const list=tools.filter(t=>!term||`${t.name} ${t.desc} ${t.cat} ${t.keys}`.toLowerCase().includes(term));$('#resultText').textContent=`找到 ${list.length} 个工具`;$('#allTools').innerHTML=[...new Set(list.map(t=>t.cat))].map(cat=>`<div class="category"><div class="category-title"><h3>${cat}</h3><span>${list.filter(t=>t.cat===cat).length}</span></div><div class="tool-grid">${list.filter(t=>t.cat===cat).map(card).join('')}</div></div>`).join('')||'<div class="empty">没有找到相关工具。</div>';bindCards($('#allTools'))}
function renderSaved(){const fav=storage.get('favorites',[]).map(id=>tools.find(t=>t.id===id)).filter(Boolean),recent=storage.get('recent',[]).map(id=>tools.find(t=>t.id===id)).filter(Boolean),common=getCommon();$('#favorites').innerHTML=fav.length?fav.map(card).join(''):'<div class="empty">点击工具卡片右上角的 ☆ 添加收藏。</div>';$('#recent').innerHTML=recent.length?recent.slice(0,8).map(card).join(''):'<div class="empty">使用过的工具会显示在这里。</div>';$('#common').innerHTML=common.length?common.map(card).join(''):'<div class="empty">使用几次工具后，这里会自动形成你的常用列表。</div>';bindCards($('#favorites'));bindCards($('#recent'));bindCards($('#common'))}
function recordUsage(id){const usage=storage.get('usage',{}),old=usage[id]||{};usage[id]={count:(old.count||0)+1,last:Date.now()};storage.set('usage',usage);let recent=storage.get('recent',[]).filter(x=>x!==id);storage.set('recent',[id,...recent].slice(0,20))}
function getCommon(){const usage=storage.get('usage',{}),fav=new Set(storage.get('favorites',[])),now=Date.now();return tools.filter(t=>usage[t.id]).map(t=>{const u=usage[t.id];const age=(now-u.last)/86400000;return{t,score:Math.log2(u.count+1)*20+Math.max(0,30-age)+(fav.has(t.id)?25:0)}}).sort((a,b)=>b.score-a.score).slice(0,8).map(x=>x.t)}
function toggleFavorite(id){let a=storage.get('favorites',[]);a=a.includes(id)?a.filter(x=>x!==id):[id,...a];storage.set('favorites',a);renderSaved();renderAll($('#search').value);updateToolButtons();toast(a.includes(id)?'已收藏':'已取消收藏')}
function openTool(id){history.pushState({},'',`?tool=${id}`);showTool(id)}
function route(){const id=new URLSearchParams(location.search).get('tool');tools.some(t=>t.id===id)?showTool(id):showHome()}
function goHome(){history.pushState({},'',location.pathname);showHome()}
function showHome(){$('#homeView').classList.remove('hidden');$('#toolView').classList.add('hidden');state.current=null;renderSaved();scrollTo(0,0)}
function showTool(id){const t=tools.find(x=>x.id===id);if(!t)return showHome();state.current=id;recordUsage(id);$('#homeView').classList.add('hidden');$('#toolView').classList.remove('hidden');$('#toolCategory').textContent=t.cat;$('#toolTitle').textContent=t.name;$('#toolDescription').textContent=t.desc;$('#toolBody').innerHTML='';t.render($('#toolBody'));updateToolButtons();scrollTo(0,0)}
function updateToolButtons(){if(!state.current)return;$('#favoriteBtn').textContent=storage.get('favorites',[]).includes(state.current)?'★ 已收藏':'☆ 收藏'}
function applyTheme(){document.body.classList.toggle('dark',storage.get('theme','light')==='dark');$('#themeBtn').textContent=document.body.classList.contains('dark')?'☀️ 浅色模式':'🌙 深色模式'}
function toggleTheme(){storage.set('theme',document.body.classList.contains('dark')?'light':'dark');applyTheme()}
function renderWorkspaces(){const list=getWorkspaces();$('#workspaceList').innerHTML=list.length?list.map(w=>`<article class="workspace-card" data-ws="${w.id}"><div class="workspace-top"><div class="workspace-name"><span>${w.icon||'🧰'}</span><h3>${esc(w.name)}</h3></div><button class="ghost" data-edit="${w.id}">⋯</button></div><div class="workspace-flow">${w.tools.map(id=>tools.find(t=>t.id===id)).filter(Boolean).map((t,i,a)=>`<button class="flow-tool" data-tool="${t.id}">${t.icon} ${esc(t.name)}</button>${i<a.length-1?'<span class="flow-arrow">→</span>':''}`).join('')||'<span class="empty">暂无工具</span>'}</div></article>`).join(''):'<div class="empty">暂无工作台。</div>';$$('[data-tool]').forEach(b=>b.onclick=()=>openTool(b.dataset.tool));$$('[data-edit]').forEach(b=>b.onclick=()=>openWorkspaceEditor(b.dataset.edit))}
function openWorkspaceEditor(id){state.editingWorkspace=id||null;const w=id?getWorkspaces().find(x=>x.id===id):null;state.selectedTools=w?[...w.tools]:[];showModal(renderWorkspaceModal(w))}
function renderWorkspaceModal(w){return `<div class="modal-card"><div class="modal-head"><h3>${w?'编辑':'新建'}工作台</h3><button class="ghost" data-close>×</button></div><div class="modal-body"><label>名称</label><input id="wsName" maxlength="20" value="${esc(w?.name||'')}"><label>图标</label><input id="wsIcon" maxlength="4" value="${esc(w?.icon||'🧰')}"><label>已选工具</label><div id="selectedTools" class="selected-list"></div><label>添加工具</label><div id="toolChoices"></div></div><div class="modal-foot"><div>${w?'<button id="deleteWs" class="danger">删除</button>':''}</div><div class="actions"><button class="secondary" data-close>取消</button><button id="saveWs" class="primary">保存</button></div></div></div>`}
function showModal(html){$('#workspaceModal').innerHTML=html;$('#overlay').classList.remove('hidden');$('#workspaceModal').classList.remove('hidden');bindWorkspaceModal()}
function closeModal(){$('#overlay').classList.add('hidden');$('#workspaceModal').classList.add('hidden')}
function bindWorkspaceModal(){renderWorkspaceChoices();$$('[data-close]').forEach(b=>b.onclick=closeModal);$('#overlay').onclick=closeModal;$('#saveWs').onclick=saveWorkspace;if($('#deleteWs'))$('#deleteWs').onclick=deleteWorkspace}
function renderWorkspaceChoices(){const selected=$('#selectedTools'),choices=$('#toolChoices');selected.innerHTML=state.selectedTools.length?state.selectedTools.map((id,i)=>{const t=tools.find(x=>x.id===id);return t?`<div class="selected-row"><span>${t.icon} ${esc(t.name)}</span><div><button class="secondary" data-up="${i}">↑</button><button class="secondary" data-down="${i}">↓</button><button class="secondary" data-remove="${i}">移除</button></div></div>`:''}).join(''):'<div class="empty">暂未选择工具</div>';choices.innerHTML=[...new Set(tools.map(t=>t.cat))].map(cat=>`<div class="choice-group"><b>${cat}</b><div class="choice-wrap">${tools.filter(t=>t.cat===cat&&!state.selectedTools.includes(t.id)).map(t=>`<button class="secondary" data-add="${t.id}">${t.icon} ${esc(t.name)}</button>`).join('')}</div></div>`).join('');$$('[data-add]').forEach(b=>b.onclick=()=>{state.selectedTools.push(b.dataset.add);renderWorkspaceChoices()});$$('[data-remove]').forEach(b=>b.onclick=()=>{state.selectedTools.splice(+b.dataset.remove,1);renderWorkspaceChoices()});$$('[data-up]').forEach(b=>b.onclick=()=>moveTool(+b.dataset.up,-1));$$('[data-down]').forEach(b=>b.onclick=()=>moveTool(+b.dataset.down,1))}
function moveTool(i,d){const n=i+d;if(n<0||n>=state.selectedTools.length)return;[state.selectedTools[i],state.selectedTools[n]]=[state.selectedTools[n],state.selectedTools[i]];renderWorkspaceChoices()}
function saveWorkspace(){const name=$('#wsName').value.trim();if(!name)return toast('请输入名称');let list=getWorkspaces();const data={id:state.editingWorkspace||`ws-${Date.now()}`,name,icon:$('#wsIcon').value.trim()||'🧰',tools:[...new Set(state.selectedTools)]};list=state.editingWorkspace?list.map(x=>x.id===state.editingWorkspace?data:x):[data,...list];storage.set('workspaces',list);closeModal();renderWorkspaces();toast('工作台已保存')}
function deleteWorkspace(){storage.set('workspaces',getWorkspaces().filter(x=>x.id!==state.editingWorkspace));closeModal();renderWorkspaces();toast('工作台已删除')}
function addCurrentToWorkspace(){const list=getWorkspaces();if(!list.length)return openWorkspaceEditor();showModal(`<div class="modal-card"><div class="modal-head"><h3>加入工作台</h3><button class="ghost" data-close>×</button></div><div class="modal-body"><div class="choice-wrap">${list.map(w=>`<button class="secondary" data-pick="${w.id}">${w.icon} ${esc(w.name)}</button>`).join('')}</div></div></div>`);$$('[data-close]').forEach(b=>b.onclick=closeModal);$('#overlay').onclick=closeModal;$$('[data-pick]').forEach(b=>b.onclick=()=>{const all=getWorkspaces(),w=all.find(x=>x.id===b.dataset.pick);if(!w.tools.includes(state.current))w.tools.push(state.current);storage.set('workspaces',all);closeModal();renderWorkspaces();toast('已加入工作台')})}
function textButtons(el,fn1,fn2){el.innerHTML=panel();$('#controls').innerHTML=`<button class="primary" id="a">${fn1[0]}</button><button class="secondary" id="b">${fn2[0]}</button>`;$('#a').onclick=()=>runText(fn1[1]);$('#b').onclick=()=>runText(fn2[1]);function runText(fn){try{$('#output').textContent=fn($('#input').value)}catch(e){$('#output').textContent='处理失败：'+e.message}}}
function qrTool(el){el.innerHTML=`<div class="form-grid"><div class="panel"><label>二维码内容</label><textarea id="qrText">https://example.com</textarea><label>尺寸</label><select id="qrSize"><option>256</option><option>512</option><option>1024</option></select><div class="actions"><button id="go" class="primary">生成</button></div></div><div class="panel" style="text-align:center"><canvas id="qrCanvas" class="preview"></canvas><div class="actions"><button id="dl" class="secondary">下载 PNG</button></div></div></div>`;const go=()=>QRCode.toCanvas($('#qrCanvas'),$('#qrText').value,{width:+$('#qrSize').value,margin:2});$('#go').onclick=go;$('#dl').onclick=()=>$('#qrCanvas').toBlob(b=>download('qrcode.png',b));go()}
function qrReadTool(el){el.innerHTML=`<div class="drop"><input type="file" id="file" accept="image/*"><p>选择包含二维码的图片</p></div><div class="panel" style="margin-top:16px"><div id="output" class="output">等待上传</div></div>`;$('#file').onchange=e=>readImage(e.target.files[0],img=>{const c=document.createElement('canvas'),x=c.getContext('2d');c.width=img.width;c.height=img.height;x.drawImage(img,0,0);const d=x.getImageData(0,0,c.width,c.height),r=jsQR(d.data,c.width,c.height);$('#output').textContent=r?r.data:'未识别到二维码'})}
function jsonTool(el){textButtons(el,['格式化',s=>JSON.stringify(JSON.parse(s),null,2)],['压缩',s=>JSON.stringify(JSON.parse(s))])}
function yamlTool(el){textButtons(el,['YAML → JSON',s=>JSON.stringify(jsyaml.load(s),null,2)],['JSON → YAML',s=>jsyaml.dump(JSON.parse(s))])}
function xmlTool(el){el.innerHTML=panel();$('#controls').innerHTML='<button class="primary" id="go">格式化</button>';$('#go').onclick=()=>{const s=$('#input').value.replace(/>\s*</g,'><'),parts=s.replace(/</g,'\n<').trim().split('\n');let n=0;$('#output').textContent=parts.map(p=>{if(/^<\//.test(p))n--;const r='  '.repeat(Math.max(n,0))+p;if(/^<[^!?/][^>]*[^/]?>/.test(p)&&!/<\/[^>]+>$/.test(p))n++;return r}).join('\n')}}
function sqlTool(el){textButtons(el,['格式化',s=>s.replace(/\s+/g,' ').replace(/\b(SELECT|FROM|WHERE|LEFT JOIN|RIGHT JOIN|INNER JOIN|ORDER BY|GROUP BY|HAVING|LIMIT|VALUES|SET|AND|OR)\b/gi,'\n$1').trim()],['压缩',s=>s.replace(/\s+/g,' ').trim()])}
function base64Tool(el){textButtons(el,['编码',s=>btoa(unescape(encodeURIComponent(s)))],['解码',s=>decodeURIComponent(escape(atob(s.trim())))])}
function urlTool(el){textButtons(el,['编码',encodeURIComponent],['解码',decodeURIComponent])}
function unicodeTool(el){textButtons(el,['转 Unicode',s=>[...s].map(c=>`\\u${c.charCodeAt(0).toString(16).padStart(4,'0')}`).join('')],['转文本',s=>s.replace(/\\u([\da-f]{4})/gi,(_,h)=>String.fromCharCode(parseInt(h,16)))])}
function htmlEntityTool(el){const d=document.createElement('textarea');textButtons(el,['编码',s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))],['解码',s=>{d.innerHTML=s;return d.value}])}
function jwtTool(el){el.innerHTML=panel('JWT Token','解析结果');$('#controls').innerHTML='<button class="primary" id="go">解析</button>';$('#go').onclick=()=>{try{const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'='))))),[h,p]=$('#input').value.trim().split('.');$('#output').textContent='Header\n'+JSON.stringify(dec(h),null,2)+'\n\nPayload\n'+JSON.stringify(dec(p),null,2)}catch{$('#output').textContent='JWT 格式无效'}}}
function uuidTool(el){el.innerHTML=`<div class="panel"><label>数量</label><input id="num" type="number" min="1" max="100" value="5"><div class="actions"><button id="go" class="primary">生成</button><button id="cp" class="secondary">复制</button></div><pre id="output" class="output"></pre></div>`;const go=()=>$('#output').textContent=Array.from({length:Math.min(100,+$('#num').value||1)},()=>crypto.randomUUID()).join('\n');$('#go').onclick=go;$('#cp').onclick=()=>copy($('#output').textContent);go()}
function hashTool(el){digestUI(el,false)}function hmacTool(el){digestUI(el,true)}function digestUI(el,hmac){el.innerHTML=`<div class="panel"><label>文本</label><textarea id="input"></textarea>${hmac?'<label>密钥</label><input id="key">':''}<label>算法</label><select id="alg"><option>SHA-256</option><option>SHA-1</option><option>SHA-512</option></select><div class="actions"><button id="go" class="primary">生成</button></div><div id="output" class="output"></div></div>`;$('#go').onclick=async()=>{const alg=$('#alg').value,data=new TextEncoder().encode($('#input').value);let b;if(hmac){const key=await crypto.subtle.importKey('raw',new TextEncoder().encode($('#key').value),{name:'HMAC',hash:alg},false,['sign']);b=await crypto.subtle.sign('HMAC',key,data)}else b=await crypto.subtle.digest(alg,data);$('#output').textContent=[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}}
function passwordTool(el){el.innerHTML=`<div class="panel"><label>长度</label><input id="len" type="number" min="4" max="128" value="20"><div class="check-row"><label><input id="upper" type="checkbox" checked>大写</label><label><input id="lower" type="checkbox" checked>小写</label><label><input id="number" type="checkbox" checked>数字</label><label><input id="symbol" type="checkbox" checked>符号</label></div><div class="actions"><button id="go" class="primary">生成</button><button id="cp" class="secondary">复制</button></div><div id="output" class="output"></div></div>`;const go=()=>{let chars=($('#upper').checked?'ABCDEFGHIJKLMNOPQRSTUVWXYZ':'')+($('#lower').checked?'abcdefghijklmnopqrstuvwxyz':'')+($('#number').checked?'0123456789':'')+($('#symbol').checked?'!@#$%^&*_-+=':'');if(!chars)return toast('至少选择一种字符');const arr=new Uint32Array(+$('#len').value||20);crypto.getRandomValues(arr);$('#output').textContent=[...arr].map(n=>chars[n%chars.length]).join('')};$('#go').onclick=go;$('#cp').onclick=()=>copy($('#output').textContent);go()}
function regexTool(el){el.innerHTML=`<div class="panel"><label>正则</label><input id="pattern" placeholder="例如：\\d+"><label>测试文本</label><textarea id="input"></textarea><div class="actions"><button id="go" class="primary">测试</button></div><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{try{const m=[...$('#input').value.matchAll(new RegExp($('#pattern').value,'g'))];$('#output').textContent=m.length?m.map((x,i)=>`${i+1}. ${x[0]}（位置 ${x.index}）`).join('\n'):'无匹配'}catch(e){$('#output').textContent=e.message}}}
function diffTool(el){el.innerHTML=`<div class="form-grid"><div class="panel"><label>文本 A</label><textarea id="a"></textarea></div><div class="panel"><label>文本 B</label><textarea id="b"></textarea></div></div><div class="actions"><button id="go" class="primary">比较</button></div><pre id="output" class="panel output"></pre>`;$('#go').onclick=()=>{const a=$('#a').value.split('\n'),b=$('#b').value.split('\n'),n=Math.max(a.length,b.length);$('#output').textContent=Array.from({length:n},(_,i)=>a[i]===b[i]?`  ${a[i]??''}`:`- ${a[i]??''}\n+ ${b[i]??''}`).join('\n')}}
function curlFetchTool(el){el.innerHTML=panel('Curl 命令','Fetch 代码');$('#controls').innerHTML='<button id="go" class="primary">转换</button>';$('#go').onclick=()=>{const s=$('#input').value,url=(s.match(/https?:\/\/[^\s'\"]+/)||[])[0]||'',method=(s.match(/-X\s+(\w+)/)||[])[1]||'GET',body=(s.match(/(?:-d|--data)\s+['"]([^'"]+)['"]/)||[])[1];$('#output').textContent=`fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},${body?`\n  body: ${JSON.stringify(body)},`:''}\n}).then(r => r.json()).then(console.log);`}}
function urlParserTool(el){el.innerHTML=panel('URL','解析结果');$('#controls').innerHTML='<button id="go" class="primary">解析</button>';$('#go').onclick=()=>{try{const u=new URL($('#input').value);$('#output').textContent=JSON.stringify({protocol:u.protocol,host:u.host,hostname:u.hostname,port:u.port,pathname:u.pathname,search:u.search,hash:u.hash,params:Object.fromEntries(u.searchParams)},null,2)}catch(e){$('#output').textContent=e.message}}}
function uaTool(el){el.innerHTML=`<div class="panel"><div class="output">${esc(navigator.userAgent)}</div><div class="actions"><button class="secondary" id="cp">复制</button></div></div>`;$('#cp').onclick=()=>copy(navigator.userAgent)}
function timestampTool(el){el.innerHTML=`<div class="form-grid"><div class="panel"><label>时间戳</label><input id="ts" value="${Date.now()}"><button id="toDate" class="primary">转日期</button></div><div class="panel"><label>日期时间</label><input id="dt" type="datetime-local"><button id="toTs" class="primary">转时间戳</button><div id="output" class="output"></div></div></div>`;$('#toDate').onclick=()=>{let n=Number($('#ts').value);if(String(Math.trunc(n)).length<=10)n*=1000;const d=new Date(n);$('#output').textContent=isNaN(d)?'无效':`${d.toLocaleString()}\n${d.toISOString()}`};$('#toTs').onclick=()=>{const n=new Date($('#dt').value).getTime();$('#output').textContent=`毫秒：${n}\n秒：${Math.floor(n/1000)}`}}
function cronTool(el){el.innerHTML=`<div class="panel"><label>常用频率</label><select id="freq"><option value="* * * * *">每分钟</option><option value="0 * * * *">每小时</option><option value="0 0 * * *">每天 00:00</option><option value="0 9 * * 1-5">工作日 09:00</option><option value="0 0 * * 0">每周日 00:00</option><option value="0 0 1 * *">每月 1 日</option></select><div id="output" class="output"></div></div>`;const r=()=>$('#output').textContent=$('#freq').value;$('#freq').onchange=r;r()}
function dateCalcTool(el){dateRangeUI(el,false)}function workdayTool(el){dateRangeUI(el,true)}function dateRangeUI(el,work){el.innerHTML=`<div class="panel"><label>开始日期</label><input id="a" type="date"><label>结束日期</label><input id="b" type="date"><div class="actions"><button id="go" class="primary">计算</button></div><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const a=new Date($('#a').value),b=new Date($('#b').value);if(isNaN(a)||isNaN(b))return $('#output').textContent='请选择日期';if(!work)return $('#output').textContent=`相差 ${Math.abs(Math.round((b-a)/86400000))} 天`;let s=a<b?a:b,e=a<b?b:a,n=0;for(let d=new Date(s);d<=e;d.setDate(d.getDate()+1))if(![0,6].includes(d.getDay()))n++;$('#output').textContent=`工作日（含首尾）：${n} 天`}}
function ageTool(el){el.innerHTML=`<div class="panel"><label>出生日期</label><input id="birth" type="date"><div class="actions"><button id="go" class="primary">计算</button></div><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const b=new Date($('#birth').value),n=new Date();if(isNaN(b))return;let age=n.getFullYear()-b.getFullYear();if(n<new Date(n.getFullYear(),b.getMonth(),b.getDate()))age--;$('#output').textContent=`年龄：${age} 岁\n已生活约：${Math.floor((n-b)/86400000)} 天`}}
function countdownTool(el){el.innerHTML=`<div class="panel"><label>目标时间</label><input id="target" type="datetime-local"><div class="actions"><button id="go" class="primary">计算</button></div><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const d=new Date($('#target').value)-Date.now(),a=Math.abs(d),days=Math.floor(a/86400000),h=Math.floor(a%86400000/3600000),m=Math.floor(a%3600000/60000);$('#output').textContent=isNaN(d)?'请选择时间':`${d>=0?'还有':'已经过去'} ${days} 天 ${h} 小时 ${m} 分钟`}}
function markdownTool(el){el.innerHTML=panel('Markdown','预览');$('#input').oninput=()=>$('#output').innerHTML=safeMarkdown($('#input').value);$('#input').value='# Suria Tools\n\n输入 Markdown 即时预览。';$('#input').dispatchEvent(new Event('input'))}
function textStatsTool(el){el.innerHTML=`<div class="panel"><textarea id="input"></textarea><div id="output" class="output"></div></div>`;const r=()=>{const s=$('#input').value;$('#output').textContent=`字符：${s.length}\n非空格字符：${s.replace(/\s/g,'').length}\n行数：${s?s.split(/\n/).length:0}\n英文单词：${(s.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g)||[]).length}`};$('#input').oninput=r;r()}
function caseTool(el){textButtons(el,['转大写',s=>s.toUpperCase()],['转小写',s=>s.toLowerCase()]);$('#controls').insertAdjacentHTML('beforeend','<button class="secondary" id="title">标题格式</button>');$('#title').onclick=()=>$('#output').textContent=$('#input').value.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())}
function dedupeTool(el){textButtons(el,['去重',s=>[...new Set(s.split('\n'))].join('\n')],['去空行',s=>s.split('\n').filter(x=>x.trim()).join('\n')])}
function sortLinesTool(el){textButtons(el,['升序',s=>s.split('\n').sort((a,b)=>a.localeCompare(b,'zh-CN')).join('\n')],['降序',s=>s.split('\n').sort((a,b)=>b.localeCompare(a,'zh-CN')).join('\n')])}
function lineNumberTool(el){textButtons(el,['添加行号',s=>s.split('\n').map((x,i)=>`${i+1}. ${x}`).join('\n')],['移除行号',s=>s.split('\n').map(x=>x.replace(/^\s*\d+[.、)]\s*/,'' )).join('\n')])}
function imageBase(el,extra='',runLabel='处理图片'){el.innerHTML=`<div class="form-grid"><div class="panel"><input type="file" id="file" accept="image/*">${extra}<div class="actions"><button id="go" class="primary">${runLabel}</button></div></div><div class="panel"><canvas id="canvas" class="preview"></canvas><div id="meta" class="output"></div><div class="actions"><button id="dl" class="secondary" disabled>下载结果</button></div></div></div>`}
function imageEncodeCanvas(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片导出失败')),type,type==='image/png'?undefined:quality))}
function imageCompressTool(el){imageBase(el,'<label>质量</label><input id="quality" type="range" min="10" max="100" value="75"><label>输出格式</label><select id="format"><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option><option value="image/png">PNG（无损）</option></select>','压缩');let blob;const invalidate=()=>{$('#dl').disabled=true;blob=null};$('#file').onchange=invalidate;$('#format').onchange=invalidate;$('#quality').oninput=invalidate;$('#go').onclick=async()=>{const file=$('#file').files[0];if(!file)return $('#meta').textContent='请先选择图片';readImage(file,img=>{const c=$('#canvas'),x=c.getContext('2d');c.width=Math.min(img.width,12000);c.height=Math.min(img.height,12000);x.drawImage(img,0,0,c.width,c.height);imageEncodeCanvas(c,$('#format').value,+$('#quality').value/100).then(b=>{blob=b;$('#meta').textContent=`输出大小：${(b.size/1024).toFixed(1)} KB`;$('#dl').disabled=false}).catch(e=>$('#meta').textContent=e.message)})};$('#dl').onclick=()=>blob&&download('compressed.'+($('#format').value.split('/')[1].replace('jpeg','jpg')),blob)}
function imageConvertTool(el){imageBase(el,'<label>输出格式</label><select id="format"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select>','转换');let blob;const invalidate=()=>{$('#dl').disabled=true;blob=null};$('#file').onchange=invalidate;$('#format').onchange=invalidate;$('#go').onclick=()=>{const file=$('#file').files[0];if(!file)return $('#meta').textContent='请先选择图片';readImage(file,img=>{const c=$('#canvas'),x=c.getContext('2d');c.width=Math.min(img.width,12000);c.height=Math.min(img.height,12000);if($('#format').value==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height)}x.drawImage(img,0,0,c.width,c.height);imageEncodeCanvas(c,$('#format').value,.92).then(b=>{blob=b;$('#meta').textContent=`输出大小：${(b.size/1024).toFixed(1)} KB`;$('#dl').disabled=false}).catch(e=>$('#meta').textContent=e.message)})};$('#dl').onclick=()=>blob&&download('converted.'+$('#format').value.split('/')[1].replace('jpeg','jpg'),blob)}
function imageResizeTool(el){imageBase(el,'<label>宽度</label><input id="w" type="number" min="1" max="12000" placeholder="例如 1200"><label>高度（留空自动等比）</label><input id="h" type="number" min="1" max="12000"><label>输出格式</label><select id="format"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option><option value="image/webp">WebP</option></select>','调整尺寸');let blob,sourceType='image/png';const invalidate=()=>{$('#dl').disabled=true;blob=null};$('#file').onchange=async()=>{invalidate();const f=$('#file').files[0];if(!f)return;await new Promise(resolve=>readImage(f,img=>{sourceType=f.type;$('#w').value=img.width;$('#h').value=img.height;resolve()}))};$('#w').oninput=()=>{const f=$('#file').files[0],w=+$('#w').value;if(f&&w){readImage(f,img=>$('#h').value=Math.round(img.height*w/img.width))}};$('#go').onclick=()=>{const file=$('#file').files[0],w=+$('#w').value,h=+$('#h').value;if(!file||!w||!h)return $('#meta').textContent='请选择图片并填写有效尺寸';readImage(file,img=>{const c=$('#canvas'),x=c.getContext('2d'),type=$('#format').value==='same'?(sourceType==='image/jpeg'?'image/jpeg':sourceType==='image/webp'?'image/webp':'image/png'):$('#format').value;c.width=w;c.height=h;if(type==='image/jpeg'){x.fillStyle='#fff';x.fillRect(0,0,w,h)}x.drawImage(img,0,0,w,h);imageEncodeCanvas(c,type,.92).then(b=>{blob=b;$('#meta').textContent=`${w} × ${h} · ${(b.size/1024).toFixed(1)} KB`;$('#dl').disabled=false})})};$('#dl').onclick=()=>blob&&download('resized.'+($('#format').value==='same'?sourceType.split('/')[1].replace('jpeg','jpg'):$('#format').value.split('/')[1].replace('jpeg','jpg')),blob)}
function imageWatermarkTool(el){imageBase(el,'<label>水印文字</label><input id="text" value="Suria Tools"><label>字号</label><input id="size" type="number" min="8" max="512" value="36">','添加水印');let blob;const invalidate=()=>{$('#dl').disabled=true;blob=null};$('#file').onchange=invalidate;$('#text').oninput=invalidate;$('#size').oninput=invalidate;$('#go').onclick=()=>{const file=$('#file').files[0];if(!file)return $('#meta').textContent='请先选择图片';readImage(file,img=>{const c=$('#canvas'),x=c.getContext('2d'),s=Math.min(512,Math.max(8,+$('#size').value||36));c.width=Math.min(img.width,12000);c.height=Math.min(img.height,12000);x.drawImage(img,0,0,c.width,c.height);x.font=`${s}px sans-serif`;x.fillStyle='rgba(255,255,255,.75)';x.textAlign='right';x.fillText($('#text').value||'Suria Tools',c.width-24,c.height-24);imageEncodeCanvas(c,'image/png').then(b=>{blob=b;$('#meta').textContent=`${c.width} × ${c.height} · ${(b.size/1024).toFixed(1)} KB`;$('#dl').disabled=false})})};$('#dl').onclick=()=>blob&&download('watermarked.png',blob)}
function imageRotateTool(el){imageBase(el,'<label>操作</label><select id="op"><option value="90">顺时针 90°</option><option value="-90">逆时针 90°</option><option value="180">旋转 180°</option><option value="flipX">水平翻转</option><option value="flipY">垂直翻转</option></select>','处理');let blob;const invalidate=()=>{$('#dl').disabled=true;blob=null};$('#file').onchange=invalidate;$('#op').onchange=invalidate;$('#go').onclick=()=>{const file=$('#file').files[0];if(!file)return $('#meta').textContent='请先选择图片';readImage(file,img=>{const op=$('#op').value,c=$('#canvas'),x=c.getContext('2d'),swap=['90','-90'].includes(op);c.width=swap?img.height:img.width;c.height=swap?img.width:img.height;x.save();if(op==='90'){x.translate(c.width,0);x.rotate(Math.PI/2)}else if(op==='-90'){x.translate(0,c.height);x.rotate(-Math.PI/2)}else if(op==='180'){x.translate(c.width,c.height);x.rotate(Math.PI)}else if(op==='flipX'){x.translate(c.width,0);x.scale(-1,1)}else{x.translate(0,c.height);x.scale(1,-1)}x.drawImage(img,0,0);x.restore();imageEncodeCanvas(c,'image/png').then(b=>{blob=b;$('#meta').textContent=`${c.width} × ${c.height} · ${(b.size/1024).toFixed(1)} KB`;$('#dl').disabled=false})})};$('#dl').onclick=()=>blob&&download('transformed.png',blob)}
function svgPngTool(el){el.innerHTML=panel('SVG 文本','PNG 预览');$('#controls').innerHTML='<button id="go" class="primary">转换</button>';let sourceUrl;$('#go').onclick=()=>{if(sourceUrl)URL.revokeObjectURL(sourceUrl);const blob=new Blob([$('#input').value],{type:'image/svg+xml'}),img=new Image();sourceUrl=URL.createObjectURL(blob);img.onload=()=>{URL.revokeObjectURL(sourceUrl);sourceUrl=null;const c=document.createElement('canvas');c.width=img.width||512;c.height=img.height||512;c.getContext('2d').drawImage(img,0,0);$('#output').innerHTML='';$('#output').append(c);c.toBlob(b=>{$('#outActions').innerHTML='<button id="dl" class="secondary">下载 PNG</button>';$('#dl').onclick=()=>download('svg.png',b)})};img.onerror=()=>{URL.revokeObjectURL(sourceUrl);sourceUrl=null;$('#output').textContent='SVG 内容无效'};img.src=sourceUrl}}
function nineGridTool(el){el.innerHTML=`<div class="panel"><input type="file" id="file" accept="image/*"><div class="actions"><button id="go" class="primary">切成九宫格并下载</button></div></div>`;$('#go').onclick=()=>readImage($('#file').files[0],img=>{const size=Math.min(img.width,img.height),sx=(img.width-size)/2,sy=(img.height-size)/2,part=Math.floor(size/3);for(let r=0;r<3;r++)for(let c=0;c<3;c++){const cv=document.createElement('canvas');cv.width=cv.height=part;cv.getContext('2d').drawImage(img,sx+c*part,sy+r*part,part,part,0,0,part,part);cv.toBlob(b=>setTimeout(()=>download(`grid-${r*3+c+1}.png`,b),(r*3+c)*150))}})}
function colorTool(el){el.innerHTML=`<div class="panel"><label>HEX</label><input id="hex" value="#ff6f91"><label>RGB</label><input id="rgb"><label>HSL</label><input id="hsl"><div id="swatch" style="height:100px;border-radius:14px;margin-top:14px"></div></div>`;const r=()=>{let h=$('#hex').value.trim().replace('#','');if(h.length===3)h=[...h].map(x=>x+x).join('');const n=parseInt(h,16),R=n>>16,G=n>>8&255,B=n&255,max=Math.max(R,G,B)/255,min=Math.min(R,G,B)/255,l=(max+min)/2,d=max-min;let hh=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));hh=max===R/255?60*(((G-B)/255/d)%6):max===G/255?60*((B-R)/255/d+2):60*((R-G)/255/d+4)}if(hh<0)hh+=360;$('#rgb').value=`rgb(${R}, ${G}, ${B})`;$('#hsl').value=`hsl(${Math.round(hh)}, ${Math.round(s*100)}%, ${Math.round(l*100)}%)`;$('#swatch').style.background='#'+h};$('#hex').oninput=r;r()}
function gradientTool(el){el.innerHTML=`<div class="panel"><label>颜色 1</label><input id="a" type="color" value="#ff6f91"><label>颜色 2</label><input id="b" type="color" value="#7568ff"><label>角度</label><input id="deg" type="range" min="0" max="360" value="135"><div id="preview" style="height:150px;border-radius:16px;margin-top:14px"></div><div id="output" class="output"></div></div>`;const r=()=>{const s=`linear-gradient(${$('#deg').value}deg, ${$('#a').value}, ${$('#b').value})`;$('#preview').style.background=s;$('#output').textContent=`background: ${s};`};['a','b','deg'].forEach(id=>$(`#${id}`).oninput=r);r()}
function shadowTool(el){el.innerHTML=`<div class="panel"><label>水平</label><input id="x" type="range" min="-30" max="30" value="0"><label>垂直</label><input id="y" type="range" min="-30" max="30" value="12"><label>模糊</label><input id="blur" type="range" min="0" max="80" value="35"><div id="preview" style="height:150px;background:var(--panel);border-radius:18px;margin:30px"></div><div id="output" class="output"></div></div>`;const r=()=>{const s=`${$('#x').value}px ${$('#y').value}px ${$('#blur').value}px rgba(0,0,0,.22)`;$('#preview').style.boxShadow=s;$('#output').textContent=`box-shadow: ${s};`};['x','y','blur'].forEach(id=>$(`#${id}`).oninput=r);r()}
function radiusTool(el){el.innerHTML=`<div class="panel"><label>圆角</label><input id="r" type="range" min="0" max="100" value="24"><div id="preview" style="height:150px;background:linear-gradient(135deg,#ff6f91,#7568ff);margin-top:20px"></div><div id="output" class="output"></div></div>`;const r=()=>{$('#preview').style.borderRadius=$('#r').value+'px';$('#output').textContent=`border-radius: ${$('#r').value}px;`};$('#r').oninput=r;r()}
let installPrompt;addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('#installBtn').classList.remove('hidden')});$('#installBtn').onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('#installBtn').classList.add('hidden')};
window.startSuriaTools=()=>{init();document.dispatchEvent(new Event('suria:ready'))};
;
/* tools-extra.js */
/* Suria Tools 扩展模块：新增工具只需在此注册，无需修改核心。 */
function X(id,cat,icon,name,desc,keys,render){if(tools.some(tool=>tool.id===id)){console.warn(`重复工具 ID：${id}`);return}tools.push(T(id,cat,icon,name,desc,keys,render));if(!categories.includes(cat))categories.push(cat)}
function zipStore(files){const chunks=[],central=[];let offset=0;const u16=n=>new Uint8Array([n&255,n>>>8&255]),u32=n=>new Uint8Array([n&255,n>>>8&255,n>>>16&255,n>>>24&255]),enc=new TextEncoder();const crc32=data=>{let c=-1;for(const value of data){c^=value;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0};for(const file of files){const name=enc.encode(file.name),data=file.data,crc=crc32(data),local=[u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data],size=local.reduce((sum,item)=>sum+item.length,0);chunks.push(...local);central.push(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(offset),name);offset+=size}const centralSize=central.reduce((sum,item)=>sum+item.length,0);chunks.push(...central,u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(centralSize),u32(offset),u16(0));return new Blob(chunks,{type:'application/zip'})}
function xText(fn,labels=['处理']){return el=>{el.innerHTML=panel();$('#controls').innerHTML=labels.map((x,i)=>`<button class="${i?'secondary':'primary'}" data-i="${i}">${x}</button>`).join('');$('#controls').onclick=e=>{if(e.target.dataset.i===undefined)return;try{$('#output').textContent=fn($('#input').value,+e.target.dataset.i)}catch(x){$('#output').textContent=x.message}}}}
X('trim-lines','文本工具','⌫','清理空白','清理行首行尾空格和多余空行','trim whitespace',xText(s=>s.split(/\r?\n/).map(x=>x.trim()).filter((x,i,a)=>x||a[i-1]).join('\n')));
X('replace','文本工具','⇄','批量替换','查找并替换全部匹配文本','find replace',el=>{el.innerHTML=`<div class="panel"><textarea id="input"></textarea><div class="form-grid"><input id="find" placeholder="查找"><input id="rep" placeholder="替换为"></div><button id="go" class="primary">替换</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const find=$('#find').value;if(!find)return $('#output').textContent='请输入查找内容';$('#output').textContent=$('#input').value.split(find).join($('#rep').value)}});
X('prefix-suffix','文本工具','±','前后缀处理','为每行添加前缀和后缀','prefix suffix',el=>{el.innerHTML=`<div class="panel"><textarea id="input"></textarea><div class="form-grid"><input id="pre" placeholder="前缀"><input id="suf" placeholder="后缀"></div><button id="go" class="primary">处理</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>$('#output').textContent=$('#input').value.split(/\r?\n/).map(x=>$('#pre').value+x+$('#suf').value).join('\n')});
X('reverse','文本工具','↶','文本反转','反转字符、单词或行','reverse text',xText((s,i)=>i===0?[...s].reverse().join(''):i===1?s.split(/\s+/).reverse().join(' '):s.split(/\r?\n/).reverse().join('\n'),['字符反转','单词反转','行反转']));
X('slug','文本工具','/','Slug 生成','标题转换为 URL Slug','slug url',xText(s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')));
X('char-frequency','文本工具','频','字符频率','统计非空字符出现次数','frequency',xText(s=>{const m={};[...s].filter(x=>!/\s/.test(x)).forEach(c=>m[c]=(m[c]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1]).map(x=>`${x[0]}：${x[1]}`).join('\n')}));
X('hex-text','编码工具','0x','Hex 文本转换','文本与十六进制互转','hex string',xText((s,i)=>i===0?[...new TextEncoder().encode(s)].map(x=>x.toString(16).padStart(2,'0')).join(' '):new TextDecoder().decode(new Uint8Array(s.trim().split(/\s+/).map(x=>parseInt(x,16)))),['文本转 Hex','Hex 转文本']));
X('binary-text','编码工具','01','二进制文本','文本与二进制互转','binary string',xText((s,i)=>i===0?[...new TextEncoder().encode(s)].map(x=>x.toString(2).padStart(8,'0')).join(' '):new TextDecoder().decode(new Uint8Array(s.trim().split(/\s+/).map(x=>parseInt(x,2)))),['文本转二进制','二进制转文本']));
X('json-string','编码工具','J"','JSON 字符串转义','字符串转义和反转义','json escape',xText((s,i)=>i===0?JSON.stringify(s).slice(1,-1):JSON.parse(`"${s.replace(/"/g,'\\"')}"`),['转义','反转义']));
X('uri-full','编码工具','URI','完整 URI 编解码','使用 encodeURI 和 decodeURI','uri encode',xText((s,i)=>i===0?encodeURI(s):decodeURI(s),['编码','解码']));
X('base64-image','编码工具','图64','图片 Base64','图片转换为 Data URL','image base64',extraBase64Image);
X('curl-axios','开发工具','Ax','Curl 转 Axios','Curl 转 Axios 配置','curl axios',extraCurl('axios'));
X('curl-python','开发工具','Py','Curl 转 Python','Curl 转 requests','curl python',extraCurl('python'));
X('env-json','开发工具','.env','.env / JSON','环境变量和 JSON 双向转换','env json',extraEnv);
X('json-path','开发工具','$.','JSON 路径提取','按点路径读取 JSON 值','json path',extraJsonPath);
X('number-base','开发工具','进','进制转换','二八十十六进制互转','radix base',extraBase);
X('random-number','开发工具','骰','随机数生成','生成指定范围随机整数','random number',extraRandom);
X('lorem','开发工具','¶','占位文本','生成中文或英文占位段落','lorem ipsum',extraLorem);
X('mime','开发工具','MIME','MIME 查询','查询常见扩展名 MIME','mime type',extraMime);
X('http-status','开发工具','HTTP','HTTP 状态码','查询常见 HTTP 状态码','status code',extraStatus);
X('json-sort','开发工具','JS','JSON 键排序','递归排序 JSON 对象键','json sort',xText(s=>JSON.stringify(extraSort(JSON.parse(s)),null,2)));
X('csv-json','开发工具','CSV','CSV / JSON','简单 CSV 和 JSON 数组互转','csv json',extraCsv);
X('date-add','时间工具','＋日','日期加减','日期增加或减少天数','date add',extraDateAdd);
X('timezone','时间工具','🌐','时区转换','转换常见时区时间','timezone',extraTimezone);
X('week-number','时间工具','周','周数计算','计算日期所在 ISO 周','week number',extraWeek);
X('image-crop-square','图片工具','□','图片居中裁方','裁剪为居中正方形','crop square',extraSquare);
X('favicon','图片工具','ICO','Favicon 生成','生成多尺寸网站图标','favicon icon',extraFavicon);
X('image-info','图片工具','ⓘ','图片信息','查看图片尺寸格式和大小','image info',extraImageInfo);
X('palette','设计工具','🎨','调色板生成','根据主色生成明暗色阶','palette color',extraPalette);
X('contrast','设计工具','◐','颜色对比度','计算 WCAG 对比度','contrast wcag',extraContrast);
X('css-unit','设计工具','px','CSS 单位换算','px、rem、em 互转','css unit',extraCssUnit);
X('query-builder','网络工具','?','查询参数构建','JSON 生成 URL 查询参数','query string',extraQuery);
X('ip-cidr','网络工具','CIDR','IPv4 CIDR 计算','计算网段和广播地址','cidr subnet',extraCidr);
X('prompt-polish','AI 工具','✨','Prompt 结构化','将需求整理成结构化提示词','prompt improve',extraPrompt);
X('prompt-compress','AI 工具','压','Prompt 压缩','清理重复空白和客套表达','prompt compress',xText(s=>s.replace(/\s+/g,' ').replace(/(?:请|帮我|麻烦你)[，,]?/g,'').trim()));
X('token-estimate','AI 工具','T','Token 估算','粗略估算中英文 Token 数','token count',extraToken);
function extraBase64Image(el){el.innerHTML=`<div class="panel"><input id="file" type="file" accept="image/*"><textarea id="output"></textarea><button id="cp" class="secondary">复制</button></div>`;$('#file').onchange=e=>{const r=new FileReader();r.onload=()=>$('#output').value=r.result;r.readAsDataURL(e.target.files[0])};$('#cp').onclick=()=>copy($('#output').value)}
function extraParseCurl(s){const url=(s.match(/https?:\/\/[^\s'"\\]+/)||[])[0]||'',method=(s.match(/-X\s+(\w+)/i)||[])[1]||'GET',headers={};[...s.matchAll(/-H\s+['"]([^:'"]+):\s*([^'"]+)['"]/g)].forEach(m=>headers[m[1]]=m[2]);const body=(s.match(/(?:--data(?:-raw)?|-d)\s+['"]([\s\S]*?)['"](?:\s|$)/)||[])[1];return{url,method,headers,body}}
function extraCurl(type){return el=>{el.innerHTML=panel('Curl','结果');$('#controls').innerHTML='<button id="go" class="primary">转换</button>';$('#go').onclick=()=>{const x=extraParseCurl($('#input').value);$('#output').textContent=type==='axios'?`axios({\n  url: ${JSON.stringify(x.url)},\n  method: ${JSON.stringify(x.method.toLowerCase())},\n  headers: ${JSON.stringify(x.headers,null,2)}${x.body?`,\n  data: ${JSON.stringify(x.body)}`:''}\n});`:`requests.request(${JSON.stringify(x.method)}, ${JSON.stringify(x.url)}, headers=${JSON.stringify(x.headers)}${x.body?`, data=${JSON.stringify(x.body)}`:''})`}}}
function extraEnv(el){el.innerHTML=panel('.env 或 JSON','结果');$('#controls').innerHTML='<button id="a" class="primary">.env → JSON</button><button id="b" class="secondary">JSON → .env</button>';$('#a').onclick=()=>{const o={};$('#input').value.split(/\r?\n/).filter(x=>x&&!x.trim().startsWith('#')).forEach(l=>{const i=l.indexOf('=');if(i>0)o[l.slice(0,i).trim()]=l.slice(i+1).trim().replace(/^['"]|['"]$/g,'')});$('#output').textContent=JSON.stringify(o,null,2)};$('#b').onclick=()=>{try{$('#output').textContent=Object.entries(JSON.parse($('#input').value)).map(([k,v])=>`${k}=${String(v).includes(' ')?JSON.stringify(v):v}`).join('\n')}catch(x){$('#output').textContent=x.message}}}
function extraJsonPath(el){el.innerHTML=`<div class="panel"><textarea id="input"></textarea><input id="path" placeholder="user.profile.name"><button id="go" class="primary">提取</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{try{const v=$('#path').value.split('.').filter(Boolean).reduce((o,k)=>o?.[k],JSON.parse($('#input').value));$('#output').textContent=typeof v==='string'?v:JSON.stringify(v,null,2)}catch(x){$('#output').textContent=x.message}}}
function extraBase(el){el.innerHTML=`<div class="panel"><input id="value" value="255"><select id="from"><option>2</option><option>8</option><option selected>10</option><option>16</option></select><button id="go" class="primary">转换</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const raw=$('#value').value.trim(),base=+$('#from').value,n=/^-?(?:0b[01]+|0o[0-7]+|0x[\da-f]+|\d+)$/i.test(raw)?parseInt(raw,base):NaN;$('#output').textContent=Number.isSafeInteger(n)?`二进制：${n.toString(2)}\n八进制：${n.toString(8)}\n十进制：${n}\n十六进制：${n.toString(16).toUpperCase()}`:'请输入有效整数'}}
function extraRandom(el){el.innerHTML=`<div class="panel"><div class="form-grid"><input id="min" type="number" value="1"><input id="max" type="number" value="100"></div><input id="num" type="number" value="10"><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const a=Number($('#min').value),b=Number($('#max').value),n=Number($('#num').value);if(!Number.isInteger(a)||!Number.isInteger(b)||a>b)return $('#output').textContent='请输入有效范围：最小值不能大于最大值';if(!Number.isInteger(n)||n<1||n>1000)return $('#output').textContent='数量请输入 1～1000 的整数';$('#output').textContent=Array.from({length:n},()=>Math.floor(Math.random()*(b-a+1))+a).join(', ')}}
function extraLorem(el){el.innerHTML=`<div class="panel"><input id="num" type="number" value="3"><select id="lang"><option value="zh">中文</option><option value="en">English</option></select><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const z='这是用于排版和界面测试的示例文字，可以帮助检查字号、行距和阅读体验。',e='Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante.';$('#output').textContent=Array.from({length:Math.min(20,+$('#num').value||1)},()=>$('#lang').value==='zh'?z:e).join('\n\n')}}
const EXTRA_MIME={jpg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',gif:'image/gif',pdf:'application/pdf',json:'application/json',xml:'application/xml',html:'text/html',css:'text/css',js:'text/javascript',csv:'text/csv',zip:'application/zip',mp3:'audio/mpeg',mp4:'video/mp4'};
function extraMime(el){el.innerHTML=`<div class="panel"><input id="ext" placeholder="png"><button id="go" class="primary">查询</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>$('#output').textContent=EXTRA_MIME[$('#ext').value.toLowerCase().replace('.','')]||'未收录'}
const EXTRA_STATUS={200:'OK',201:'Created',204:'No Content',301:'Moved Permanently',302:'Found',304:'Not Modified',400:'Bad Request',401:'Unauthorized',403:'Forbidden',404:'Not Found',405:'Method Not Allowed',408:'Request Timeout',409:'Conflict',429:'Too Many Requests',500:'Internal Server Error',502:'Bad Gateway',503:'Service Unavailable',504:'Gateway Timeout'};
function extraStatus(el){el.innerHTML=`<div class="panel"><input id="code" value="404"><button id="go" class="primary">查询</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>$('#output').textContent=EXTRA_STATUS[$('#code').value]||'未收录'}
function extraSort(o){if(Array.isArray(o))return o.map(extraSort);if(o&&typeof o==='object')return Object.keys(o).sort().reduce((r,k)=>(r[k]=extraSort(o[k]),r),{});return o}
function parseCsvLine(line){const cells=[];let cell='',quoted=false;for(let i=0;i<line.length;i++){const char=line[i];if(char==='"'&&line[i+1]==='"'){cell+='"';i++;continue}if(char==='"'){quoted=!quoted;continue}if(char===','&&!quoted){cells.push(cell);cell='';continue}cell+=char}if(quoted)throw new Error('CSV 引号未闭合');cells.push(cell);return cells}
function csvEscape(value){const text=String(value??'');return /[",\r\n]/.test(text)?`"${text.replace(/"/g,'""')}"`:text}
function extraCsv(el){el.innerHTML=panel('CSV 或 JSON','结果');$('#controls').innerHTML='<button id="a" class="primary">CSV → JSON</button><button id="b" class="secondary">JSON → CSV</button>';$('#a').onclick=()=>{try{const lines=$('#input').value.trim().split(/\r?\n/).filter(Boolean),headers=parseCsvLine(lines.shift()||'');if(!headers.length)throw new Error('CSV 缺少表头');$('#output').textContent=JSON.stringify(lines.map(line=>{const values=parseCsvLine(line);return Object.fromEntries(headers.map((key,i)=>[key,values[i]??'']))}),null,2)}catch(error){$('#output').textContent=`CSV 错误：${error.message}`}};$('#b').onclick=()=>{try{const data=JSON.parse($('#input').value);if(!Array.isArray(data)||data.some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw new Error('请输入对象数组');const headers=[...new Set(data.flatMap(Object.keys))];$('#output').textContent=[headers.map(csvEscape).join(','),...data.map(row=>headers.map(key=>csvEscape(row[key])).join(','))].join('\n')}catch(x){$('#output').textContent=x.message}}}
function extraDateAdd(el){el.innerHTML=`<div class="panel"><input id="d" type="date"><input id="n" type="number" value="30"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const value=$('#d').value,n=Number($('#n').value);if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isInteger(n))return $('#output').textContent='请输入有效日期和整数天数';const d=new Date(`${value}T00:00:00`);d.setDate(d.getDate()+n);$('#output').textContent=Number.isNaN(d.getTime())?'日期无效':d.toISOString().slice(0,10)}}
function extraTimezone(el){const z=['Asia/Shanghai','Asia/Tokyo','America/Los_Angeles','America/New_York','Europe/London','Europe/Paris','Australia/Sydney','UTC'];el.innerHTML=`<div class="panel"><input id="d" type="datetime-local"><select id="z">${z.map(x=>`<option>${x}</option>`).join('')}</select><button id="go" class="primary">转换</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const date=new Date($('#d').value);if(Number.isNaN(date.getTime()))return $('#output').textContent='请选择有效时间';$('#output').textContent=new Intl.DateTimeFormat('zh-CN',{dateStyle:'full',timeStyle:'long',timeZone:$('#z').value}).format(date)}}
function extraWeek(el){el.innerHTML=`<div class="panel"><input id="d" type="date"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const d=new Date($('#d').value);d.setHours(0,0,0,0);d.setDate(d.getDate()+3-(d.getDay()+6)%7);const w=1+Math.round(((d-new Date(d.getFullYear(),0,4))/86400000-3+(new Date(d.getFullYear(),0,4).getDay()+6)%7)/7);$('#output').textContent=`ISO 第 ${w} 周`}}
function extraSquare(el){el.innerHTML=`<div class="panel"><input id="file" type="file" accept="image/*"><button id="go" class="primary">裁剪并下载</button></div>`;let img;$('#file').onchange=e=>readImage(e.target.files[0],i=>img=i);$('#go').onclick=()=>{if(!img)return;const s=Math.min(img.width,img.height),c=document.createElement('canvas');c.width=c.height=s;c.getContext('2d').drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,s,s);c.toBlob(b=>download('square.png',b))}}
function extraFavicon(el){el.innerHTML=`<div class="panel"><input id="file" type="file" accept="image/*"><label>处理方式<select id="fit"><option value="contain">等比缩放并留白</option><option value="cover">居中裁剪填满</option></select></label><label>背景色<input id="bg" type="color" value="#ffffff"></label><button id="go" class="primary">生成图标 ZIP</button><div id="output" class="output"></div></div>`;let img;$('#file').onchange=e=>readImage(e.target.files[0],i=>img=i);$('#go').onclick=async()=>{if(!img)return $('#output').textContent='请先选择图片';const files=[];for(const s of [16,32,64,180,512]){const c=document.createElement('canvas');c.width=c.height=s;const x=c.getContext('2d'),scale=$('#fit').value==='cover'?Math.max(s/img.width,s/img.height):Math.min(s/img.width,s/img.height),w=img.width*scale,h=img.height*scale;x.fillStyle=$('#bg').value;x.fillRect(0,0,s,s);x.drawImage(img,(s-w)/2,(s-h)/2,w,h);const b=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(b)files.push({name:`icon-${s}.png`,data:new Uint8Array(await b.arrayBuffer())})}if(typeof zipStore==='function'){download('favicon-icons.zip',await zipStore(files));$('#output').textContent='已生成 5 个尺寸并打包 ZIP'}else $('#output').textContent='ZIP 组件不可用'}}
function extraImageInfo(el){el.innerHTML=`<div class="panel"><input id="file" type="file" accept="image/*"><div id="output" class="output"></div></div>`;$('#file').onchange=e=>{const f=e.target.files[0];readImage(f,i=>$('#output').textContent=`名称：${f.name}\n类型：${f.type}\n尺寸：${i.width}×${i.height}\n大小：${(f.size/1024).toFixed(2)} KB`)}}
function parseColorHex(value){let h=String(value||'').trim().replace('#','');if(h.length===3)h=[...h].map(x=>x+x).join('');return /^[\da-f]{6}$/i.test(h)?h.toLowerCase():null}
function extraPalette(el){el.innerHTML=`<div class="panel"><input id="c" value="#ff6f91"><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const h=parseColorHex($('#c').value);if(!h)return $('#output').textContent='请输入有效 HEX 颜色';const n=parseInt(h,16),rgb=[n>>16,n>>8&255,n&255];$('#output').innerHTML=Array.from({length:9},(_,i)=>{const p=(i-4)*.12,v=rgb.map(x=>Math.round(p<0?x*(1+p):x+(255-x)*p)),hex='#'+v.map(x=>x.toString(16).padStart(2,'0')).join('');return `<div style="padding:10px;background:${hex};color:${i<4?'white':'black'}">${hex}</div>`}).join('')}}
function extraLum(h){const value=parseColorHex(h);if(!value)return NaN;return [0,2,4].map(i=>parseInt(value.slice(i,i+2),16)/255).map(x=>x<=.03928?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)}
function extraContrast(el){el.innerHTML=`<div class="panel"><input id="a" value="#ffffff"><input id="b" value="#202330"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const a=extraLum($('#a').value),b=extraLum($('#b').value);if(!Number.isFinite(a)||!Number.isFinite(b))return $('#output').textContent='请输入有效 HEX 颜色';const r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);$('#output').textContent=`对比度：${r.toFixed(2)}:1\n普通文本 AA：${r>=4.5?'通过':'不通过'}\n大文本 AA：${r>=3?'通过':'不通过'}`}}
function extraCssUnit(el){el.innerHTML=`<div class="panel"><input id="base" type="number" min="0.0001" value="16"><input id="px" type="number" value="24"><button id="go" class="primary">换算</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const base=Number($('#base').value),px=Number($('#px').value);if(!Number.isFinite(base)||base<=0||!Number.isFinite(px))return $('#output').textContent='请输入有效数字';$('#output').textContent=`${px}px = ${(px/base).toFixed(4)}rem = ${(px/base).toFixed(4)}em`}}
function extraQuery(el){el.innerHTML=panel('JSON 对象','查询字符串');$('#controls').innerHTML='<button id="go" class="primary">生成</button>';$('#go').onclick=()=>{try{$('#output').textContent=new URLSearchParams(JSON.parse($('#input').value)).toString()}catch(x){$('#output').textContent=x.message}}}
function extraIp(ip){return ip.split('.').reduce((a,x)=>(a<<8)+(+x),0)>>>0}function extraIpText(n){return [24,16,8,0].map(s=>(n>>>s)&255).join('.')}
function extraCidr(el){el.innerHTML=`<div class="panel"><input id="cidr" value="192.168.1.10/24"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;$('#go').onclick=()=>{const parts=$('#cidr').value.trim().split('/'),ip=parts[0],bits=Number(parts[1]),octets=ip.split('.').map(Number);if(parts.length!==2||octets.length!==4||octets.some(x=>!Number.isInteger(x)||x<0||x>255)||!Number.isInteger(bits)||bits<0||bits>32)return $('#output').textContent='请输入有效 IPv4/CIDR，例如 192.168.1.10/24';const mask=bits===0?0:(0xffffffff<<(32-bits))>>>0,n=extraIp(ip),net=n&mask,b=(net|(~mask))>>>0;$('#output').textContent=`子网掩码：${extraIpText(mask)}\n网络地址：${extraIpText(net)}\n广播地址：${extraIpText(b)}\n地址数：${2**(32-bits)}`}}
function extraPrompt(el){el.innerHTML=panel('原始需求','结构化 Prompt');$('#controls').innerHTML='<button id="go" class="primary">生成</button>';$('#go').onclick=()=>$('#output').textContent=`角色：你是一名擅长该任务的专业助手。\n\n目标：${$('#input').value.trim()}\n\n要求：\n1. 理解目标和约束。\n2. 输出可直接使用的结果。\n3. 对不确定内容说明假设。\n4. 使用清晰结构。`}
function extraToken(el){el.innerHTML=panel('文本','估算结果');$('#input').oninput=()=>{const s=$('#input').value,z=(s.match(/[\u4e00-\u9fff]/g)||[]).length,e=(s.match(/[A-Za-z0-9]+/g)||[]).join('').length;$('#output').textContent=`字符数：${s.length}\n粗略 Token：${Math.ceil(z*1.1+e/4+(s.length-z-e)/3)}`};$('#input').dispatchEvent(new Event('input'))}

;
/* enhancements.js */
(()=>{
  const fmtBytes=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
  const imageFile=f=>f&&/^image\/(jpeg|png|webp|gif|bmp)$/i.test(f.type);
  const loadBitmap=file=>new Promise((resolve,reject)=>{const img=new Image();const url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('图片读取失败'))};img.src=url});
  const canvasBlob=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('图片导出失败')),type,quality));
  const extFor=t=>t==='image/png'?'png':t==='image/webp'?'webp':'jpg';
  const safeBase=name=>(name||'image').replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]+/g,'-');

  function fileDrop(id,multiple=true){return `<label class="drop-zone" for="${id}"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP${multiple?'，可多选':''}；全程在浏览器本地处理</small><input id="${id}" type="file" accept="image/*" ${multiple?'multiple':''}></label>`}

  function iconSizeEditor(root){
    const presets=[16,32,48,64,96,128,180,192,256,512];
    root.innerHTML=`<div class="image-studio">
      <section class="studio-panel">${fileDrop('iconFile',false)}
        <div class="control-grid">
          <label>裁剪方式<select id="iconFit"><option value="contain">完整显示</option><option value="cover">居中裁剪</option><option value="stretch">拉伸填充</option></select></label>
          <label>内边距 <output id="paddingText">8%</output><input id="iconPadding" type="range" min="0" max="35" value="8"></label>
          <label>圆角 <output id="radiusText">18%</output><input id="iconRadius" type="range" min="0" max="50" value="18"></label>
          <label>背景色<input id="iconBg" type="color" value="#ffffff"></label>
          <label class="check-row"><input id="iconTransparent" type="checkbox"> 透明背景</label>
        </div>
        <div><label class="field-label">常用尺寸</label><div class="size-chips">${presets.map(n=>`<label><input type="checkbox" value="${n}" ${[32,64,128,180,192,512].includes(n)?'checked':''}><span>${n}</span></label>`).join('')}</div></div>
        <div class="inline-fields"><label>自定义尺寸<input id="customIconSize" type="number" min="8" max="2048" placeholder="例如 1024"></label><button id="addIconSize" class="secondary">添加尺寸</button></div>
        <div class="actions"><button id="generateIcons" class="primary">生成图标</button><button id="clearIcons" class="secondary">清空</button></div>
      </section>
      <section class="studio-panel"><div class="studio-heading"><div><h3>预览与导出</h3><p id="iconSummary">可生成网站 favicon、PWA 和 App 常用图标</p></div><button id="downloadAllIcons" class="secondary hidden">逐个下载全部</button></div><div id="iconResults" class="icon-result-grid empty-state">请选择一张图片</div></section>
    </div>`;
    const file=root.querySelector('#iconFile'),results=root.querySelector('#iconResults'),padding=root.querySelector('#iconPadding'),radius=root.querySelector('#iconRadius');let outputs=[];
    padding.oninput=()=>root.querySelector('#paddingText').textContent=`${padding.value}%`;radius.oninput=()=>root.querySelector('#radiusText').textContent=`${radius.value}%`;
    root.querySelector('#addIconSize').onclick=()=>{const n=Math.round(Number(root.querySelector('#customIconSize').value));if(n<8||n>2048)return toast('尺寸需为 8–2048');const box=root.querySelector('.size-chips');if([...box.querySelectorAll('input')].some(x=>Number(x.value)===n))return toast('该尺寸已存在');box.insertAdjacentHTML('beforeend',`<label><input type="checkbox" value="${n}" checked><span>${n}</span></label>`)};
    root.querySelector('#clearIcons').onclick=()=>{file.value='';outputs.forEach(o=>URL.revokeObjectURL(o.url));outputs=[];results.className='icon-result-grid empty-state';results.textContent='请选择一张图片';root.querySelector('#downloadAllIcons').classList.add('hidden')};
    root.querySelector('#generateIcons').onclick=async()=>{
      const f=file.files[0];if(!imageFile(f))return toast('请选择图片');const sizes=[...root.querySelectorAll('.size-chips input:checked')].map(x=>Number(x.value)).sort((a,b)=>a-b);if(!sizes.length)return toast('至少选择一个尺寸');
      const img=await loadBitmap(f),fit=root.querySelector('#iconFit').value,pad=Number(padding.value)/100,rad=Number(radius.value)/100,bg=root.querySelector('#iconBg').value,transparent=root.querySelector('#iconTransparent').checked;
      outputs.forEach(o=>URL.revokeObjectURL(o.url));outputs=[];
      for(const size of sizes){const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';const rr=size*rad;x.beginPath();x.roundRect(0,0,size,size,rr);x.clip();if(!transparent){x.fillStyle=bg;x.fillRect(0,0,size,size)}const area=size*(1-pad*2);let dw=area,dh=area;if(fit!=='stretch'){const scale=fit==='cover'?Math.max(area/img.naturalWidth,area/img.naturalHeight):Math.min(area/img.naturalWidth,area/img.naturalHeight);dw=img.naturalWidth*scale;dh=img.naturalHeight*scale}x.drawImage(img,(size-dw)/2,(size-dh)/2,dw,dh);const blob=await canvasBlob(c,'image/png');outputs.push({blob,url:URL.createObjectURL(blob),name:`${safeBase(f.name)}-${size}x${size}.png`,size})}
      results.className='icon-result-grid';results.innerHTML=outputs.map((o,i)=>`<article><div class="icon-preview"><img src="${o.url}" alt="${o.size} 图标"></div><strong>${o.size} × ${o.size}</strong><small>${fmtBytes(o.blob.size)}</small><button class="secondary" data-icon-download="${i}">下载 PNG</button></article>`).join('');results.querySelectorAll('[data-icon-download]').forEach(b=>b.onclick=()=>{const o=outputs[Number(b.dataset.iconDownload)];download(o.name,o.blob)});root.querySelector('#iconSummary').textContent=`已生成 ${outputs.length} 个尺寸，全部为高清 PNG`;root.querySelector('#downloadAllIcons').classList.remove('hidden');
    };
    root.querySelector('#downloadAllIcons').onclick=()=>outputs.forEach((o,i)=>setTimeout(()=>download(o.name,o.blob),i*160));
  }

  function enhanceHome(){
    const hero=document.querySelector('.hero');if(hero&&!hero.querySelector('.hero-actions'))hero.querySelector('div').insertAdjacentHTML('beforeend','<div class="hero-actions"><button class="secondary" data-open-feature="icon-size-editor">制作图标</button><button class="secondary" data-focus-search>搜索全部工具</button></div>');
    document.querySelectorAll('[data-open-feature]').forEach(b=>b.onclick=()=>openTool(b.dataset.openFeature));
    document.querySelectorAll('[data-focus-search]').forEach(b=>b.onclick=()=>{document.querySelector('#search').focus();document.querySelector('#search').scrollIntoView({behavior:'smooth',block:'center'})});
    const content=document.querySelector('#homeView .content');if(content&&!document.querySelector('#privacyStrip'))content.insertAdjacentHTML('afterbegin','<section id="privacyStrip" class="privacy-strip"><span>🔒</span><div><strong>本地优先处理</strong><p>图片、文本和编码内容优先只在当前浏览器处理，不上传业务数据。</p></div><span>无需登录 · 无服务端存储</span></section>');
  }

  const resize=tools.find(t=>t.id==='image-resize');if(resize){resize.name='图片尺寸调整';resize.desc='按宽高、比例缩放并导出图片'}
  if(!tools.some(t=>t.id==='icon-size-editor'))tools.splice(Math.max(0,tools.findIndex(t=>t.id==='image-resize')+1),0,T('icon-size-editor','图片工具','APP','应用图标生成器','生成 favicon、PWA 与 App 常用尺寸图标','icon favicon app pwa resize crop',iconSizeEditor));
  const oldRenderHome=renderHome;renderHome=function(){oldRenderHome();enhanceHome()};
})();
;
/* home-fix.js */
(()=>{
  const applyHomeRules=()=>{
    document.querySelector('.hero')?.remove();
    document.querySelector('#privacyStrip')?.remove();
    const favoriteSection=document.querySelector('#favoriteSection');
    const favoriteCards=document.querySelectorAll('#favorites .tool-card');
    if(favoriteSection)favoriteSection.classList.toggle('hidden',favoriteCards.length===0);
    const content=document.querySelector('#homeView .content');
    const recent=document.querySelector('#recentSection');
    const all=document.querySelector('#allToolsSection');
    if(content&&recent&&all){
      if(favoriteSection&&!favoriteSection.classList.contains('hidden'))content.insertBefore(favoriteSection,content.firstChild);
      content.insertBefore(recent,all);
    }
  };
  const previous=renderHome;
  renderHome=function(){previous();applyHomeRules()};
  const previousSaved=renderSaved;
  renderSaved=function(){previousSaved();applyHomeRules()};
  applyHomeRules();
})();
;
/* navigation-fix.js */
(()=>{
  const originalRenderAll=renderAll;
  const originalRenderSaved=renderSaved;
  const originalRecordUsage=recordUsage;
  const originalShowTool=showTool;
  const originalShowHome=showHome;

  // 工作台功能已下线。保留空实现，兼容旧核心中的函数调用。
  getWorkspaces=()=>[];
  renderWorkspaces=()=>{};
  openWorkspaceEditor=()=>{};
  renderWorkspaceChoices=()=>{};
  saveWorkspace=()=>{};
  deleteWorkspace=()=>{};
  addCurrentToWorkspace=()=>{};
  try{localStorage.removeItem('workspaces')}catch{}

  const menu=()=>document.querySelector('#recentMenu');
  const recentPanel=()=>document.querySelector('#recentMenuPanel');
  const recentButton=()=>document.querySelector('#recentMenuButton');
  const categoryNames=()=>[...new Set(tools.map(tool=>tool.cat))];
  const categoryAnchorId=index=>`tool-category-${index}`;

  function recentTools(){
    return storage.get('recent',[])
      .map(id=>tools.find(tool=>tool.id===id))
      .filter(Boolean)
      .slice(0,10);
  }

  function renderRecentMenu(){
    const list=recentTools();
    const box=recentPanel();
    const btn=recentButton();
    if(!box||!btn)return;

    btn.innerHTML=`最近使用${list.length?` <span>${list.length}</span>`:''}`;
    box.innerHTML=list.length
      ?list.map(tool=>`<button type="button" class="recent-menu-item" data-recent-tool="${tool.id}" role="menuitem"><span class="recent-menu-icon">${tool.icon}</span><span><b>${esc(tool.name)}</b><small>${esc(tool.cat)}</small></span></button>`).join('')
      :'<div class="recent-menu-empty">还没有使用记录</div>';
  }

  function isHomepage(){
    const toolId=new URLSearchParams(location.search).get('tool');
    const query=document.querySelector('#search')?.value.trim()||'';
    const homeVisible=!document.querySelector('#homeView')?.classList.contains('hidden');
    return !toolId&&!query&&homeVisible;
  }

  function positionRecentPanel(){
    const btn=recentButton();
    const box=recentPanel();
    if(!btn||!box)return;

    const rect=btn.getBoundingClientRect();
    box.style.position='fixed';
    box.style.zIndex='9999';
    box.style.top=`${Math.round(rect.bottom+8)}px`;

    if(innerWidth<=840){
      box.style.left='12px';
      box.style.right='12px';
      box.style.width='auto';
      return;
    }

    const width=Math.min(320,innerWidth-28);
    const left=Math.max(14,Math.min(rect.right-width,innerWidth-width-14));
    box.style.left=`${Math.round(left)}px`;
    box.style.right='auto';
    box.style.width=`${width}px`;
  }

  function syncPageMode(){
    const homepage=isHomepage();
    const favoriteSection=document.querySelector('#favoriteSection');
    const hasFavorites=!!document.querySelector('#favorites .tool-card');

    if(favoriteSection)favoriteSection.classList.toggle('hidden',!homepage||!hasFavorites);
    document.querySelector('#recentSection')?.classList.add('hidden');
    document.querySelector('#commonSection')?.classList.add('hidden');
    document.querySelector('#workspaceSection')?.classList.add('hidden');
    document.querySelector('#addWorkspaceBtn')?.classList.add('hidden');

    // 最近使用属于固定顶部能力，在首页、分类锚点和工具详情页始终展示。
    menu()?.classList.remove('hidden');
  }

  function openRecentMenu(){
    const recentMenu=menu();
    const box=recentPanel();
    if(!recentMenu||!box)return;

    positionRecentPanel();
    box.style.display='block';
    recentMenu.classList.add('open');
    recentButton()?.setAttribute('aria-expanded','true');
  }

  function closeRecentMenu(){
    const recentMenu=menu();
    const box=recentPanel();
    recentMenu?.classList.remove('open');
    if(box)box.style.display='none';
    recentButton()?.setAttribute('aria-expanded','false');
  }

  function toggleRecentMenu(){
    const recentMenu=menu();
    if(!recentMenu)return;
    recentMenu.classList.contains('open')?closeRecentMenu():openRecentMenu();
  }

  function bindRecentMenu(){
    const recentMenu=menu();
    const btn=recentButton();
    const box=recentPanel();
    if(!recentMenu||!btn||!box||recentMenu.dataset.bound)return;

    recentMenu.dataset.bound='1';
    box.style.display='none';
    let closeTimer=0;

    const cancelClose=()=>clearTimeout(closeTimer);
    const delayedClose=()=>{
      clearTimeout(closeTimer);
      closeTimer=setTimeout(closeRecentMenu,90);
    };

    btn.onclick=event=>{
      event.stopPropagation();
      toggleRecentMenu();
    };

    box.onclick=event=>{
      const item=event.target.closest('[data-recent-tool]');
      if(!item)return;
      closeRecentMenu();
      openTool(item.dataset.recentTool);
    };

    recentMenu.addEventListener('mouseenter',()=>{cancelClose();openRecentMenu()});
    recentMenu.addEventListener('mouseleave',delayedClose);
    box.addEventListener('mouseenter',cancelClose);
    box.addEventListener('mouseleave',delayedClose);
    recentMenu.addEventListener('focusin',openRecentMenu);
    recentMenu.addEventListener('focusout',()=>setTimeout(()=>{
      if(!recentMenu.contains(document.activeElement))closeRecentMenu();
    },0));

    document.addEventListener('click',event=>{
      if(!recentMenu.contains(event.target))closeRecentMenu();
    });

    addEventListener('resize',()=>{
      if(recentMenu.classList.contains('open'))positionRecentPanel();
    },{passive:true});

    addEventListener('scroll',()=>{
      if(recentMenu.classList.contains('open'))positionRecentPanel();
    },{passive:true});
  }

  function bindInstallButton(){
    const btn=document.querySelector('#installBtn');
    if(!btn)return;

    btn.classList.remove('hidden');
    btn.onclick=async()=>{
      try{
        if(typeof installPrompt!=='undefined'&&installPrompt){
          installPrompt.prompt();
          await installPrompt.userChoice;
          installPrompt=null;
          return;
        }
      }catch(error){
        console.warn('安装应用失败',error);
      }
      toast('请使用浏览器菜单中的“安装应用”或“添加到主屏幕”');
    };
  }

  function markCategoryAnchors(){
    const names=categoryNames();
    document.querySelectorAll('#allTools .category').forEach(section=>{
      const name=section.querySelector('.category-title h3')?.textContent.trim();
      const index=names.indexOf(name);
      if(index<0)return;
      section.id=categoryAnchorId(index);
      section.dataset.categoryName=name;
      section.style.scrollMarginTop='calc(var(--suria-topbar-height, 76px) + 18px)';
    });
  }

  function setActiveNav(value){
    document.querySelectorAll('#nav [data-anchor]').forEach(item=>{
      item.classList.toggle('active',item.dataset.anchor===value);
    });
  }

  function returnToAllTools(){
    history.pushState({},'',location.pathname);
    const search=document.querySelector('#search');
    if(search)search.value='';
    originalShowHome();
    originalRenderAll('');
    markCategoryAnchors();
    syncPageMode();
  }

  function scrollToCategory(index){
    returnToAllTools();
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const target=document.querySelector(`#${categoryAnchorId(index)}`);
      target?.scrollIntoView({behavior:'smooth',block:'start'});
      setActiveNav(`category-${index}`);
      document.querySelector('#sidebar')?.classList.remove('open');
    }));
  }

  function renderAnchorNav(){
    const nav=document.querySelector('#nav');
    if(!nav)return;

    nav.innerHTML=[
      '<button type="button" data-anchor="recent">◷ 最近使用</button>',
      ...categoryNames().map((name,index)=>`<button type="button" data-anchor="category-${index}">• ${esc(name)}</button>`)
    ].join('');

    nav.onclick=event=>{
      const item=event.target.closest('[data-anchor]');
      if(!item)return;

      const anchor=item.dataset.anchor;
      if(anchor==='recent'){
        setActiveNav('recent');
        openRecentMenu();
        recentButton()?.focus({preventScroll:true});
        document.querySelector('#sidebar')?.classList.remove('open');
        return;
      }

      const index=Number(anchor.replace('category-',''));
      if(Number.isInteger(index))scrollToCategory(index);
    };
  }

  function updateScrollSpy(){
    if(document.querySelector('#homeView')?.classList.contains('hidden'))return;

    const topOffset=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--suria-topbar-height'))||76;
    const sections=[...document.querySelectorAll('#allTools .category[id]')];
    let current=null;

    for(const section of sections){
      if(section.getBoundingClientRect().top<=topOffset+56)current=section;
      else break;
    }

    if(current){
      const index=categoryNames().indexOf(current.dataset.categoryName);
      if(index>=0)setActiveNav(`category-${index}`);
    }
  }

  renderNav=renderAnchorNav;

  renderSaved=function(){
    originalRenderSaved();
    renderRecentMenu();
    syncPageMode();
  };

  renderAll=function(query=''){
    originalRenderAll(query);
    markCategoryAnchors();
    syncPageMode();
  };

  recordUsage=function(id){
    originalRecordUsage(id);
    renderRecentMenu();
  };

  showTool=function(id){
    originalShowTool(id);
    syncPageMode();
  };

  showHome=function(){
    originalShowHome();
    markCategoryAnchors();
    syncPageMode();
  };

  goHome=function(){
    returnToAllTools();
    scrollTo({top:0,behavior:'smooth'});
    setActiveNav('');
  };

  addEventListener('scroll',updateScrollSpy,{passive:true});
  bindRecentMenu();
  bindInstallButton();
  renderRecentMenu();
  syncPageMode();
})();
;
/* category-order.js */
(()=>{
  'use strict';

  const CATEGORY_PRIORITY=[
    '图片工具',
    '文本工具',
    '开发工具',
    '编码工具',
    '时间工具',
    '网络工具',
    '设计工具',
    'AI 工具'
  ];

  const TOOL_PRIORITY={
    '图片工具':[
      'image-resize',
      'image-convert',
      'base64-image',
      'image-info',
      'image-watermark',
      'image-crop-square',
      'icon-size-editor',
      'favicon',
      'image-rotate',
      'nine-grid',
      'svg-png'
    ],
    '文本工具':[
      'qr',
      'qr-read',
      'markdown',
      'text-stats',
      'replace',
      'trim-lines',
      'dedupe',
      'sort-lines',
      'case',
      'line-number',
      'prefix-suffix',
      'slug',
      'reverse',
      'char-frequency'
    ],
    '开发工具':[
      'json',
      'yaml-json',
      'regex',
      'jwt',
      'uuid',
      'password',
      'hash',
      'hmac',
      'xml',
      'sql',
      'curl-fetch',
      'curl-axios',
      'curl-python',
      'env-json',
      'json-path',
      'json-sort',
      'csv-json',
      'number-base',
      'random-number',
      'http-status',
      'mime',
      'lorem'
    ],
    '编码工具':[
      'base64-image',
      'base64',
      'url',
      'uri-full',
      'unicode',
      'html-entity',
      'json-string',
      'hex-text',
      'binary-text'
    ],
    '时间工具':[
      'timestamp',
      'date-calc',
      'workday',
      'countdown',
      'age',
      'cron',
      'timezone',
      'date-add',
      'week-number'
    ],
    '网络工具':[
      'url-parser',
      'query-builder',
      'ip-cidr',
      'ua'
    ],
    '设计工具':[
      'color',
      'gradient',
      'contrast',
      'palette',
      'shadow',
      'radius',
      'css-unit'
    ],
    'AI 工具':[
      'prompt-polish',
      'prompt-compress',
      'token-estimate'
    ]
  };

  const categoryRank=name=>{
    const rank=CATEGORY_PRIORITY.indexOf(name);
    return rank<0?CATEGORY_PRIORITY.length:rank;
  };

  const toolRank=tool=>{
    const list=TOOL_PRIORITY[tool.cat]||[];
    const rank=list.indexOf(tool.id);
    return rank<0?list.length:rank;
  };

  // 从数据源统一排序：首页分类、分类内工具、搜索结果和左侧锚点都会保持一致。
  const originalToolOrder=new Map(tools.map((tool,index)=>[tool,index]));
  tools.sort((a,b)=>{
    const categoryDiff=categoryRank(a.cat)-categoryRank(b.cat);
    if(categoryDiff)return categoryDiff;
    const toolDiff=toolRank(a)-toolRank(b);
    if(toolDiff)return toolDiff;
    return originalToolOrder.get(a)-originalToolOrder.get(b);
  });

  const categoryName=button=>button.textContent.replace(/^[\s•·◷]+/,'').trim();

  function reorderCategoryNav(){
    const nav=document.querySelector('#nav');
    if(!nav)return;
    const buttons=[...nav.querySelectorAll('button[data-anchor]')];
    const recent=buttons.find(button=>button.dataset.anchor==='recent');
    const categories=buttons.filter(button=>button!==recent);
    const originalOrder=new Map(categories.map((button,index)=>[button,index]));

    categories.sort((a,b)=>{
      const diff=categoryRank(categoryName(a))-categoryRank(categoryName(b));
      return diff||originalOrder.get(a)-originalOrder.get(b);
    });

    if(recent)nav.appendChild(recent);
    categories.forEach(button=>nav.appendChild(button));
  }

  const previousRenderNav=renderNav;
  renderNav=function(){
    previousRenderNav();
    reorderCategoryNav();
  };

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',reorderCategoryNav,{once:true});
  }else reorderCategoryNav();
})();
;
/* recent-section.js */
(()=>{
  const currentRenderSaved=renderSaved;
  const currentRenderAll=renderAll;
  const currentShowHome=showHome;
  const currentShowTool=showTool;

  const section=()=>document.querySelector('#recentSection');

  function isPlainHome(){
    const homeVisible=!document.querySelector('#homeView')?.classList.contains('hidden');
    const toolId=new URLSearchParams(location.search).get('tool');
    const query=document.querySelector('#search')?.value.trim()||'';
    return homeVisible&&!toolId&&!query;
  }

  function syncRecentSection(){
    const recentSection=section();
    const allTools=document.querySelector('#allToolsSection');
    const content=document.querySelector('#homeView .content');
    if(!recentSection||!allTools||!content)return;

    // 首页固定顺序：我的收藏 → 最近使用 → 全部工具。
    if(recentSection.nextElementSibling!==allTools){
      content.insertBefore(recentSection,allTools);
    }
    recentSection.style.scrollMarginTop='calc(var(--suria-topbar-height, 76px) + 18px)';
    recentSection.classList.toggle('hidden',!isPlainHome());
  }

  renderSaved=function(){
    currentRenderSaved();
    syncRecentSection();
  };

  renderAll=function(query=''){
    currentRenderAll(query);
    syncRecentSection();
  };

  showHome=function(){
    currentShowHome();
    syncRecentSection();
  };

  showTool=function(id){
    currentShowTool(id);
    syncRecentSection();
  };

  const nav=document.querySelector('#nav');
  nav?.addEventListener('click',event=>{
    const item=event.target.closest('[data-anchor="recent"]');
    if(!item)return;

    event.preventDefault();
    event.stopImmediatePropagation();
    goHome();

    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      syncRecentSection();
      section()?.scrollIntoView({behavior:'smooth',block:'start'});
      document.querySelectorAll('#nav [data-anchor]').forEach(button=>{
        button.classList.toggle('active',button.dataset.anchor==='recent');
      });
      document.querySelector('#sidebar')?.classList.remove('open');
    }));
  },true);

  syncRecentSection();
})();
;
/* tool-quality.js */
(()=>{
  'use strict';

  const find=id=>tools.find(tool=>tool.id===id);
  const set=(id,render)=>{const tool=find(id);if(tool)tool.render=render};
  const q=(root,selector)=>root.querySelector(selector);
  const qa=(root,selector)=>[...root.querySelectorAll(selector)];
  const prettyBytes=size=>size<1024?`${size} B`:size<1048576?`${(size/1024).toFixed(1)} KB`:`${(size/1048576).toFixed(2)} MB`;
  const save=(name,blob)=>typeof download==='function'&&download(name,blob);
  const imageFrom=file=>new Promise((resolve,reject)=>{const url=URL.createObjectURL(file);const img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('图片读取失败'))};img.src=url});
  const canvasBlob=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片导出失败')),type,quality));

  function jsonWorkbench(root){
    root.innerHTML=`<div class="form-grid quality-json"><section class="panel"><label for="input">JSON 输入</label><textarea id="input" spellcheck="false" placeholder='{"name":"Suria Tools"}'></textarea><div class="actions"><button id="formatJson" class="primary">格式化</button><button id="minifyJson" class="secondary">压缩</button><button id="sortJson" class="secondary">键排序</button><button id="validateJson" class="secondary">校验</button></div></section><section class="panel"><div class="quality-result-head"><label>处理结果</label><span id="jsonMeta">等待输入</span></div><pre id="output" class="output"></pre></section></div>`;
    const input=q(root,'#input'),output=q(root,'#output'),meta=q(root,'#jsonMeta');
    const parse=()=>JSON.parse(input.value);
    const sorted=value=>Array.isArray(value)?value.map(sorted):value&&typeof value==='object'?Object.keys(value).sort((a,b)=>a.localeCompare(b)).reduce((result,key)=>(result[key]=sorted(value[key]),result),{}):value;
    const show=(value,message)=>{output.textContent=value;meta.textContent=message};
    const run=mode=>{try{const data=parse();const value=mode==='minify'?JSON.stringify(data):JSON.stringify(mode==='sort'?sorted(data):data,null,2);show(value,mode==='validate'?'JSON 格式正确':`${Object.keys(data&&typeof data==='object'&&!Array.isArray(data)?data:{}).length} 个顶层字段`)}catch(error){show(`第 ${jsonErrorPosition(error,input.value)} 附近存在问题\n${error.message}`,'格式错误')}};
    q(root,'#formatJson').onclick=()=>run('format');q(root,'#minifyJson').onclick=()=>run('minify');q(root,'#sortJson').onclick=()=>run('sort');q(root,'#validateJson').onclick=()=>run('validate');
  }

  function jsonErrorPosition(error,text){
    const match=String(error.message).match(/position\s+(\d+)/i);if(!match)return '未知位置';
    const pos=Number(match[1]),before=text.slice(0,pos),line=before.split('\n').length,column=pos-before.lastIndexOf('\n');return `${line} 行 ${column} 列`;
  }

  function regexWorkbench(root){
    root.innerHTML=`<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>正则表达式<input id="pattern" value="\\d+(?:\\.\\d+)?"></label><label>标志<input id="flags" value="g" maxlength="6" placeholder="gim"></label></div><label>测试文本<textarea id="input" spellcheck="false" placeholder="输入要匹配的文本"></textarea></label><div class="actions"><button id="go" class="primary">测试匹配</button><button id="escapeRegex" class="secondary">转义所选文本</button></div></section><section class="panel"><div class="quality-result-head"><label>匹配结果</label><span id="regexMeta">等待测试</span></div><div id="output" class="output quality-match-list"></div></section></div>`;
    const input=q(root,'#input'),pattern=q(root,'#pattern'),flags=q(root,'#flags'),output=q(root,'#output'),meta=q(root,'#regexMeta');
    const run=()=>{try{let f=[...new Set(flags.value.replace(/[^dgimsuvy]/g,''))].join('');if(!f.includes('g'))f+='g';const regex=new RegExp(pattern.value,f);const matches=[...input.value.matchAll(regex)].slice(0,500);meta.textContent=`${matches.length} 个匹配`;output.innerHTML=matches.length?matches.map((match,index)=>`<article class="quality-match"><b>${index+1}. ${escapeText(match[0]||'空匹配')}</b><small>位置 ${match.index}${match.length>1?` · ${match.length-1} 个捕获组`:''}</small>${match.length>1?`<code>${escapeText(JSON.stringify(match.slice(1)))}</code>`:''}</article>`).join(''):'没有匹配结果'}catch(error){meta.textContent='表达式错误';output.textContent=error.message}};
    q(root,'#go').onclick=run;q(root,'#escapeRegex').onclick=()=>{const selected=input.value.slice(input.selectionStart,input.selectionEnd)||input.value;pattern.value=selected.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');run()};
  }

  function timestampWorkbench(root){
    root.innerHTML=`<div class="quality-stack"><section class="quality-now"><span>当前毫秒时间戳</span><b id="currentTs">${Date.now()}</b><button id="refreshTs" class="secondary">刷新</button></section><div class="form-grid"><section class="panel"><label>时间戳（秒或毫秒）<input id="ts" inputmode="numeric" value="${Date.now()}"></label><div class="actions"><button id="toDate" class="primary">转换为日期</button><button id="fillNow" class="secondary">使用当前时间</button></div></section><section class="panel"><label>日期与时间<input id="dt" type="datetime-local"></label><div class="actions"><button id="toTs" class="primary">转换为时间戳</button></div></section></div><section class="panel"><div id="output" class="output"></div></section></div>`;
    const localValue=date=>new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16);q(root,'#dt').value=localValue(new Date());
    const refresh=()=>q(root,'#currentTs').textContent=Date.now();q(root,'#refreshTs').onclick=refresh;q(root,'#fillNow').onclick=()=>{q(root,'#ts').value=Date.now();refresh()};
    q(root,'#toDate').onclick=()=>{let value=Number(q(root,'#ts').value.trim());if(!Number.isFinite(value))return q(root,'#output').textContent='请输入有效数字';if(String(Math.trunc(Math.abs(value))).length<=10)value*=1000;const date=new Date(value);q(root,'#output').textContent=Number.isNaN(date.getTime())?'时间戳无效':`本地时间：${date.toLocaleString()}\nISO 时间：${date.toISOString()}\n秒级时间戳：${Math.floor(value/1000)}\n毫秒时间戳：${value}`};
    q(root,'#toTs').onclick=()=>{const date=new Date(q(root,'#dt').value);q(root,'#output').textContent=Number.isNaN(date.getTime())?'请选择有效日期':`本地时间：${date.toLocaleString()}\n秒级时间戳：${Math.floor(date.getTime()/1000)}\n毫秒时间戳：${date.getTime()}`};
  }

  function dateWorkbench(root,workdayOnly=false){
    root.innerHTML=`<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>开始日期<input id="start" type="date"></label><label>结束日期<input id="end" type="date"></label></div><div class="actions"><button id="go" class="primary">${workdayOnly?'计算工作日':'计算日期差'}</button><button id="swap" class="secondary">交换日期</button></div></section><section class="panel"><div id="output" class="output"></div></section></div>`;
    const today=new Date(),later=new Date(today);later.setDate(today.getDate()+30);q(root,'#start').value=dateInput(today);q(root,'#end').value=dateInput(later);
    q(root,'#swap').onclick=()=>{const a=q(root,'#start').value;q(root,'#start').value=q(root,'#end').value;q(root,'#end').value=a};
    q(root,'#go').onclick=()=>{const start=parseLocalDate(q(root,'#start').value),end=parseLocalDate(q(root,'#end').value);if(!start||!end)return q(root,'#output').textContent='请选择完整日期';const direction=end>=start?1:-1,min=direction===1?start:end,max=direction===1?end:start,total=Math.round((max-min)/86400000),inclusive=total+1,workdays=countWorkdays(min,max),weekends=inclusive-workdays; q(root,'#output').textContent=workdayOnly?`工作日（含首尾）：${workdays} 天\n周末：${weekends} 天\n自然日（含首尾）：${inclusive} 天`:`相差：${direction*total} 天\n约 ${(total/7).toFixed(2)} 周\n含首尾共 ${inclusive} 个自然日\n其中工作日 ${workdays} 天，周末 ${weekends} 天`};
  }

  function dateInput(date){return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10)}
  function parseLocalDate(value){if(!value)return null;const [year,month,day]=value.split('-').map(Number);return new Date(year,month-1,day)}
  function countWorkdays(start,end){let count=0;for(const day=new Date(start);day<=end;day.setDate(day.getDate()+1))if(![0,6].includes(day.getDay()))count++;return count}

  function colorWorkbench(root){
    root.innerHTML=`<div class="form-grid quality-color"><section class="panel"><label>选择颜色<input id="picker" type="color" value="#ff6f91"></label><label>HEX<input id="hex" value="#ff6f91" maxlength="9"></label><div class="actions"><button id="go" class="primary">应用颜色</button><button id="randomColor" class="secondary">随机颜色</button></div></section><section class="panel"><div id="colorPreview" class="quality-color-preview"></div><div class="quality-color-values"><button data-copy-color="hex"></button><button data-copy-color="rgb"></button><button data-copy-color="hsl"></button></div><div id="output" class="output"></div></section></div>`;
    const apply=value=>{const rgb=parseHex(value);if(!rgb)return q(root,'#output').textContent='请输入 #RGB、#RRGGBB 或 #RRGGBBAA';const hex=toHex(rgb),hsl=rgbToHsl(rgb);q(root,'#picker').value=hex.slice(0,7);q(root,'#hex').value=hex;q(root,'#colorPreview').style.background=hex;const values={hex,rgb:`rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`,hsl:`hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`};qa(root,'[data-copy-color]').forEach(button=>{const key=button.dataset.copyColor;button.textContent=values[key];button.onclick=()=>navigator.clipboard?.writeText(values[key])});q(root,'#output').textContent=`CSS 变量：\n--color: ${hex};\n--color-rgb: ${rgb.r} ${rgb.g} ${rgb.b};`};
    q(root,'#picker').oninput=event=>apply(event.target.value);q(root,'#go').onclick=()=>apply(q(root,'#hex').value);q(root,'#randomColor').onclick=()=>apply(`#${crypto.getRandomValues(new Uint8Array(3)).reduce((text,n)=>text+n.toString(16).padStart(2,'0'),'')}`);apply('#ff6f91');
  }

  function parseHex(value){let hex=value.trim().replace('#','');if(hex.length===3)hex=[...hex].map(char=>char+char).join('');if(!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex))return null;return{r:parseInt(hex.slice(0,2),16),g:parseInt(hex.slice(2,4),16),b:parseInt(hex.slice(4,6),16),a:hex.length===8?parseInt(hex.slice(6,8),16):255}}
  function toHex({r,g,b,a}){const base=`#${[r,g,b].map(value=>value.toString(16).padStart(2,'0')).join('')}`;return a<255?`${base}${a.toString(16).padStart(2,'0')}`:base}
  function rgbToHsl({r,g,b}){r/=255;g/=255;b/=255;const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));h=max===r?60*(((g-b)/d)%6):max===g?60*((b-r)/d+2):60*((r-g)/d+4)}if(h<0)h+=360;return{h:Math.round(h),s:Math.round(s*100),l:Math.round(l*100)}}

  function imageResizeWorkbench(root,convertOnly=false){
    root.innerHTML=`<div class="form-grid quality-image"><section class="panel"><label>选择图片<input id="file" type="file" accept="image/jpeg,image/png,image/webp"></label>${convertOnly?'':`<div class="quality-inline"><label>宽度<input id="width" type="number" min="1" max="12000"></label><label>高度<input id="height" type="number" min="1" max="12000"></label></div><label class="check-row"><input id="lock" type="checkbox" checked> 锁定原始比例</label>`}<div class="quality-inline"><label>输出格式<select id="format"><option value="image/webp">WebP</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label><label>质量<input id="quality" type="range" min="30" max="100" value="88"></label></div><div class="actions"><button id="go" class="primary">${convertOnly?'转换格式':'调整并生成'}</button><button id="dl" class="secondary" disabled>下载结果</button></div></section><section class="panel"><canvas id="canvas" class="preview quality-canvas"></canvas><div id="output" class="output">请选择图片</div></section></div>`;
    const file=q(root,'#file'),canvas=q(root,'#canvas'),ctx=canvas.getContext('2d'),output=q(root,'#output');let image=null,blob=null,ratio=1;
    file.onchange=async()=>{if(!file.files[0])return;try{image=await imageFrom(file.files[0]);ratio=image.naturalWidth/image.naturalHeight;if(!convertOnly){q(root,'#width').value=image.naturalWidth;q(root,'#height').value=image.naturalHeight}output.textContent=`原图：${image.naturalWidth}×${image.naturalHeight} · ${prettyBytes(file.files[0].size)}`;drawPreview(image)}catch(error){output.textContent=error.message}};
    if(!convertOnly){q(root,'#width').oninput=()=>{if(q(root,'#lock').checked&&ratio)q(root,'#height').value=Math.max(1,Math.round(Number(q(root,'#width').value)/ratio))};q(root,'#height').oninput=()=>{if(q(root,'#lock').checked&&ratio)q(root,'#width').value=Math.max(1,Math.round(Number(q(root,'#height').value)*ratio))}};
    q(root,'#go').onclick=async()=>{if(!image)return output.textContent='请先选择图片';const width=convertOnly?image.naturalWidth:Math.max(1,Number(q(root,'#width').value)||image.naturalWidth),height=convertOnly?image.naturalHeight:Math.max(1,Number(q(root,'#height').value)||image.naturalHeight),type=q(root,'#format').value,quality=Number(q(root,'#quality').value)/100;canvas.width=width;canvas.height=height;ctx.clearRect(0,0,width,height);if(type==='image/jpeg'){ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height)}ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,width,height);blob=await canvasBlob(canvas,type,type==='image/png'?undefined:quality);q(root,'#dl').disabled=false;output.textContent=`结果：${width}×${height} · ${prettyBytes(blob.size)}\n相比原文件：${blob.size<file.files[0].size?`减少 ${Math.round((1-blob.size/file.files[0].size)*100)}%`:`增加 ${Math.round((blob.size/file.files[0].size-1)*100)}%`}`};
    q(root,'#dl').onclick=()=>{if(!blob)return;const type=q(root,'#format').value,ext=type==='image/jpeg'?'jpg':type.split('/')[1];save(`${file.files[0].name.replace(/\.[^.]+$/,'')}-${convertOnly?'converted':'resized'}.${ext}`,blob)};
    function drawPreview(img){const max=720,scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);ctx.drawImage(img,0,0,canvas.width,canvas.height)}
  }

  function urlParserWorkbench(root){
    root.innerHTML=`<div class="quality-stack"><section class="panel"><label>URL 地址<input id="urlValue" value="https://example.com/tools/image?quality=80&format=webp#preview"></label><div class="actions"><button id="go" class="primary">解析 URL</button></div></section><section class="panel"><div id="output" class="output quality-url-output"></div></section></div>`;
    q(root,'#go').onclick=()=>{try{const url=new URL(q(root,'#urlValue').value.trim());const rows=[['协议',url.protocol],['主机',url.host],['域名',url.hostname],['端口',url.port||'默认'],['路径',url.pathname],['查询字符串',url.search||'无'],['锚点',url.hash||'无']];const params=[...url.searchParams.entries()];q(root,'#output').innerHTML=`<div class="quality-table">${rows.map(([key,value])=>`<div><b>${key}</b><code>${escapeText(value)}</code></div>`).join('')}</div>${params.length?`<h4>查询参数</h4><div class="quality-table">${params.map(([key,value])=>`<div><b>${escapeText(key)}</b><code>${escapeText(value)}</code></div>`).join('')}</div>`:''}`}catch(error){q(root,'#output').textContent=`URL 无效：${error.message}`}};q(root,'#go').click();
  }

  function passwordWorkbench(root){
    root.innerHTML=`<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>密码长度 <output id="lengthText">20</output><input id="length" type="range" min="6" max="128" value="20"></label><label>生成数量<input id="count" type="number" min="1" max="50" value="5"></label></div><div class="quality-options"><label><input id="upper" type="checkbox" checked> 大写字母</label><label><input id="lower" type="checkbox" checked> 小写字母</label><label><input id="number" type="checkbox" checked> 数字</label><label><input id="symbol" type="checkbox" checked> 符号</label><label><input id="ambiguous" type="checkbox"> 排除易混淆字符</label></div><div class="actions"><button id="go" class="primary">生成密码</button></div></section><section class="panel"><div class="quality-result-head"><label>生成结果</label><span id="strength"></span></div><pre id="output" class="output"></pre></section></div>`;
    const length=q(root,'#length');length.oninput=()=>q(root,'#lengthText').textContent=length.value;
    q(root,'#go').onclick=()=>{let chars=(q(root,'#upper').checked?'ABCDEFGHIJKLMNOPQRSTUVWXYZ':'')+(q(root,'#lower').checked?'abcdefghijklmnopqrstuvwxyz':'')+(q(root,'#number').checked?'0123456789':'')+(q(root,'#symbol').checked?'!@#$%^&*_-+=.?':'');if(q(root,'#ambiguous').checked)chars=chars.replace(/[Il1O0o]/g,'');if(!chars)return q(root,'#output').textContent='至少选择一种字符类型';const size=Number(length.value),count=Math.min(50,Math.max(1,Number(q(root,'#count').value)||1)),lines=Array.from({length:count},()=>secureString(chars,size));q(root,'#output').textContent=lines.join('\n');const entropy=Math.log2(chars.length)*size;q(root,'#strength').textContent=entropy>=100?'强度：很强':entropy>=70?'强度：强':entropy>=45?'强度：中等':'强度：较弱'};q(root,'#go').click();
  }

  function secureString(chars,length){const values=new Uint32Array(length);crypto.getRandomValues(values);return [...values].map(value=>chars[value%chars.length]).join('')}
  function escapeText(value){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]))}

  set('json',jsonWorkbench);
  set('regex',regexWorkbench);
  set('timestamp',timestampWorkbench);
  set('date-calc',root=>dateWorkbench(root,false));
  set('workday',root=>dateWorkbench(root,true));
  set('color',colorWorkbench);
  set('image-resize',root=>imageResizeWorkbench(root,false));
  set('image-convert',root=>imageResizeWorkbench(root,true));
  set('url-parser',urlParserWorkbench);
  set('password',passwordWorkbench);
})();

;
/* image-base64.js */
(()=>{
  'use strict';

  const tool=tools.find(item=>item.id==='base64-image');
  if(!tool)return;

  const MAX_BYTES=40*1024*1024;
  const MIME_EXTENSIONS={
    'image/png':'png',
    'image/jpeg':'jpg',
    'image/webp':'webp',
    'image/gif':'gif',
    'image/svg+xml':'svg',
    'image/bmp':'bmp',
    'image/x-icon':'ico',
    'image/vnd.microsoft.icon':'ico',
    'image/avif':'avif'
  };

  const bytesText=size=>size<1024?`${size} B`:size<1048576?`${(size/1024).toFixed(1)} KB`:`${(size/1048576).toFixed(2)} MB`;
  const setText=(node,text,state='')=>{node.textContent=text;node.dataset.state=state};
  const fileToDataUrl=file=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result||''));reader.onerror=()=>reject(new Error('图片读取失败'));reader.readAsDataURL(file)});
  const loadImage=url=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>reject(new Error('无法预览该图片'));image.src=url});

  function detectMime(bytes,binary){
    if(bytes[0]===0x89&&bytes[1]===0x50&&bytes[2]===0x4e&&bytes[3]===0x47)return'image/png';
    if(bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff)return'image/jpeg';
    if(binary.slice(0,6)==='GIF87a'||binary.slice(0,6)==='GIF89a')return'image/gif';
    if(binary.slice(0,4)==='RIFF'&&binary.slice(8,12)==='WEBP')return'image/webp';
    if(bytes[0]===0x42&&bytes[1]===0x4d)return'image/bmp';
    if(bytes[0]===0x00&&bytes[1]===0x00&&bytes[2]===0x01&&bytes[3]===0x00)return'image/x-icon';
    if(binary.slice(4,12)==='ftypavif'||binary.slice(4,12)==='ftypavis')return'image/avif';
    try{
      const head=new TextDecoder().decode(bytes.slice(0,1024)).replace(/^\uFEFF/,'').trimStart();
      if(/^<\?xml[\s\S]*?<svg\b/i.test(head)||/^<svg\b/i.test(head))return'image/svg+xml';
    }catch{}
    return'';
  }

  function decodeBase64(value){
    let source=String(value||'').trim().replace(/^['"]|['"]$/g,'');
    if(!source)throw new Error('请粘贴 Base64 或 Data URL');

    let declaredMime='';
    const dataMatch=source.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,([\s\S]+)$/i);
    if(dataMatch){declaredMime=(dataMatch[1]||'').toLowerCase();source=dataMatch[2]}
    else if(/^data:/i.test(source))throw new Error('仅支持 Base64 编码的 Data URL');

    let payload=source.replace(/\s+/g,'').replace(/-/g,'+').replace(/_/g,'/');
    if(payload.length*0.75>MAX_BYTES)throw new Error('解码后的图片不能超过 40MB');
    while(payload.length%4)payload+='=';

    let binary='';
    try{binary=atob(payload)}catch{throw new Error('Base64 内容格式无效')}
    if(!binary.length)throw new Error('Base64 内容为空');

    const bytes=new Uint8Array(binary.length);
    for(let index=0;index<binary.length;index++)bytes[index]=binary.charCodeAt(index);
    const detected=detectMime(bytes,binary);
    const mime=declaredMime.startsWith('image/')?declaredMime:detected;
    if(!mime)throw new Error('无法识别图片格式，请使用包含 MIME 类型的 Data URL');
    if(!mime.startsWith('image/'))throw new Error('该 Base64 不是图片内容');

    const blob=new Blob([bytes],{type:mime});
    const normalizedPayload=btoa(binary);
    return{blob,mime,payload:normalizedPayload,dataUrl:`data:${mime};base64,${normalizedPayload}`};
  }

  tool.name='图片 Base64 互转';
  tool.desc='图片与 Base64、Data URL 双向转换并支持预览下载';
  tool.keys='image base64 data url encode decode 图片 互转';
  tool.render=root=>{
    root.innerHTML=`
      <div class="form-grid image-base64-grid">
        <section class="panel image-base64-panel">
          <div class="image-base64-heading"><div><b>图片 → Base64</b><small>选择图片后自动转换</small></div><span>编码</span></div>
          <label class="drop-zone image-base64-drop" for="imageBase64File">
            <span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持常见图片格式，单张不超过 40MB</small>
            <input id="imageBase64File" type="file" accept="image/*">
          </label>
          <div id="imageBase64SourcePreview" class="image-base64-preview empty">尚未选择图片</div>
          <label>输出内容</label>
          <select id="imageBase64Mode"><option value="data">Data URL（含格式前缀）</option><option value="raw">纯 Base64</option></select>
          <textarea id="imageBase64Output" class="image-base64-text" readonly placeholder="转换结果会显示在这里"></textarea>
          <div id="imageBase64EncodeMeta" class="image-base64-meta">等待选择图片</div>
          <div class="actions">
            <button id="copyImageBase64" class="primary" type="button">复制结果</button>
            <button id="downloadImageBase64" class="secondary" type="button">下载文本</button>
            <button id="clearImageBase64" class="secondary" type="button">清空</button>
          </div>
        </section>

        <section class="panel image-base64-panel">
          <div class="image-base64-heading"><div><b>Base64 → 图片</b><small>支持 Data URL 和纯 Base64</small></div><span>解码</span></div>
          <label for="base64ImageInput">Base64 / Data URL</label>
          <textarea id="base64ImageInput" class="image-base64-text" placeholder="粘贴 data:image/png;base64,... 或纯 Base64 内容"></textarea>
          <div class="actions image-base64-primary-actions">
            <button id="decodeBase64Image" class="primary" type="button">转换并预览</button>
            <button id="pasteBase64Image" class="secondary" type="button">粘贴</button>
            <button id="clearBase64Image" class="secondary" type="button">清空</button>
          </div>
          <div id="base64ImagePreview" class="image-base64-preview empty">图片预览会显示在这里</div>
          <div id="base64ImageDecodeMeta" class="image-base64-meta">等待输入 Base64</div>
          <div class="actions">
            <button id="downloadDecodedImage" class="primary" type="button" disabled>下载图片</button>
            <button id="copyNormalizedBase64" class="secondary" type="button" disabled>复制标准 Data URL</button>
          </div>
        </section>
      </div>
      <pre id="imageBase64CopySource" class="output" hidden></pre>`;

    const fileInput=root.querySelector('#imageBase64File');
    const mode=root.querySelector('#imageBase64Mode');
    const encodeOutput=root.querySelector('#imageBase64Output');
    const encodeMeta=root.querySelector('#imageBase64EncodeMeta');
    const sourcePreview=root.querySelector('#imageBase64SourcePreview');
    const decodeInput=root.querySelector('#base64ImageInput');
    const decodeMeta=root.querySelector('#base64ImageDecodeMeta');
    const decodedPreview=root.querySelector('#base64ImagePreview');
    const downloadDecoded=root.querySelector('#downloadDecodedImage');
    const copyNormalized=root.querySelector('#copyNormalizedBase64');
    const copySource=root.querySelector('#imageBase64CopySource');

    let encoded={dataUrl:'',raw:'',name:'image'};
    let decoded={blob:null,url:'',mime:'',dataUrl:'',name:'decoded-image.png'};

    const syncEncodedOutput=()=>{
      encodeOutput.value=mode.value==='raw'?encoded.raw:encoded.dataUrl;
      copySource.textContent=encodeOutput.value;
    };

    const clearSourcePreview=()=>{sourcePreview.className='image-base64-preview empty';sourcePreview.textContent='尚未选择图片'};
    const clearDecodedPreview=()=>{
      if(decoded.url)URL.revokeObjectURL(decoded.url);
      decoded={blob:null,url:'',mime:'',dataUrl:'',name:'decoded-image.png'};
      decodedPreview.className='image-base64-preview empty';decodedPreview.textContent='图片预览会显示在这里';
      downloadDecoded.disabled=true;copyNormalized.disabled=true;
    };

    const encodeFile=async file=>{
      if(!file)return;
      if(!file.type.startsWith('image/')){setText(encodeMeta,'请选择图片文件','error');return}
      if(file.size>MAX_BYTES){fileInput.value='';setText(encodeMeta,'图片超过 40MB，已取消读取','error');return}
      try{
        setText(encodeMeta,'正在读取图片…','loading');
        const dataUrl=await fileToDataUrl(file);
        const raw=dataUrl.slice(dataUrl.indexOf(',')+1);
        const image=await loadImage(dataUrl);
        encoded={dataUrl,raw,name:(file.name||'image').replace(/\.[^.]+$/,'')};
        syncEncodedOutput();
        sourcePreview.className='image-base64-preview';
        sourcePreview.innerHTML='';
        const previewImage=document.createElement('img');previewImage.src=dataUrl;previewImage.alt='原图预览';
        const info=document.createElement('div');info.innerHTML=`<b>${esc(file.name)}</b><small>${image.naturalWidth}×${image.naturalHeight} · ${bytesText(file.size)}</small>`;
        sourcePreview.append(previewImage,info);
        setText(encodeMeta,`已生成 ${mode.value==='raw'?'纯 Base64':'Data URL'} · ${encodeOutput.value.length.toLocaleString()} 字符`,'success');
      }catch(error){console.error(error);setText(encodeMeta,error.message||'转换失败','error')}
    };

    const decodeValue=async()=>{
      clearDecodedPreview();
      try{
        setText(decodeMeta,'正在解码并识别格式…','loading');
        const result=decodeBase64(decodeInput.value);
        const url=URL.createObjectURL(result.blob);
        const image=await loadImage(url);
        const extension=MIME_EXTENSIONS[result.mime]||'png';
        decoded={...result,url,name:`decoded-image.${extension}`};
        decodedPreview.className='image-base64-preview';
        decodedPreview.innerHTML='';
        const previewImage=document.createElement('img');previewImage.src=url;previewImage.alt='Base64 图片预览';
        const info=document.createElement('div');info.innerHTML=`<b>${result.mime}</b><small>${image.naturalWidth}×${image.naturalHeight} · ${bytesText(result.blob.size)}</small>`;
        decodedPreview.append(previewImage,info);
        downloadDecoded.disabled=false;copyNormalized.disabled=false;
        copySource.textContent=result.dataUrl;
        setText(decodeMeta,`识别成功 · ${result.mime} · ${bytesText(result.blob.size)}`,'success');
      }catch(error){console.error(error);setText(decodeMeta,error.message||'解码失败','error')}
    };

    fileInput.addEventListener('change',()=>encodeFile(fileInput.files?.[0]));
    mode.addEventListener('change',()=>{
      syncEncodedOutput();
      if(encoded.dataUrl)setText(encodeMeta,`已切换为${mode.value==='raw'?'纯 Base64':'Data URL'} · ${encodeOutput.value.length.toLocaleString()} 字符`,'success');
    });
    root.querySelector('#copyImageBase64').onclick=()=>encodeOutput.value?copy(encodeOutput.value):toast('请先选择图片');
    root.querySelector('#downloadImageBase64').onclick=()=>{
      if(!encodeOutput.value)return toast('请先选择图片');
      download(`${encoded.name}-${mode.value==='raw'?'base64':'data-url'}.txt`,new Blob([encodeOutput.value],{type:'text/plain;charset=utf-8'}));
    };
    root.querySelector('#clearImageBase64').onclick=()=>{
      fileInput.value='';encoded={dataUrl:'',raw:'',name:'image'};encodeOutput.value='';copySource.textContent='';clearSourcePreview();setText(encodeMeta,'等待选择图片');
    };

    root.querySelector('#decodeBase64Image').onclick=decodeValue;
    root.querySelector('#pasteBase64Image').onclick=async()=>{
      try{decodeInput.value=await navigator.clipboard.readText();decodeInput.dispatchEvent(new Event('input',{bubbles:true}));await decodeValue()}
      catch{toast('无法读取剪贴板，请手动粘贴')}
    };
    root.querySelector('#clearBase64Image').onclick=()=>{decodeInput.value='';clearDecodedPreview();setText(decodeMeta,'等待输入 Base64');copySource.textContent=''};
    downloadDecoded.onclick=()=>decoded.blob&&download(decoded.name,decoded.blob);
    copyNormalized.onclick=()=>decoded.dataUrl&&copy(decoded.dataUrl);

    decodeInput.addEventListener('paste',()=>setTimeout(()=>{
      if(decodeInput.value.trim())setText(decodeMeta,'内容已粘贴，点击“转换并预览”','info');
    },0));
  };
})();
;
/* qr-enhanced.js */
(()=>{
  'use strict';

  const tool=tools.find(item=>item.id==='qr');
  if(!tool)return;

  tool.desc='生成带 Logo、配色和底部文字的高清二维码';
  tool.keys+=' logo icon 图标 文字 标题 海报';

  const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
  const roundRect=(ctx,x,y,w,h,r)=>{
    const radius=Math.min(r,w/2,h/2);
    ctx.beginPath();
    ctx.moveTo(x+radius,y);
    ctx.arcTo(x+w,y,x+w,y+h,radius);
    ctx.arcTo(x+w,y+h,x,y+h,radius);
    ctx.arcTo(x,y+h,x,y,radius);
    ctx.arcTo(x,y,x+w,y,radius);
    ctx.closePath();
  };

  const loadImage=file=>new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file);
    const image=new Image();
    image.onload=()=>{URL.revokeObjectURL(url);resolve(image)};
    image.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('图标读取失败'))};
    image.src=url;
  });

  const splitText=(ctx,text,maxWidth,maxLines=2)=>{
    const chars=[...text.trim()];
    if(!chars.length)return [];
    const lines=[];
    let line='';
    for(const char of chars){
      const next=line+char;
      if(line&&ctx.measureText(next).width>maxWidth){
        lines.push(line);
        line=char;
        if(lines.length===maxLines-1)break;
      }else line=next;
    }
    if(lines.length<maxLines&&line)lines.push(line);
    const consumed=lines.join('').length;
    if(consumed<chars.length&&lines.length){
      let last=lines[lines.length-1];
      while(last&&ctx.measureText(last+'…').width>maxWidth)last=last.slice(0,-1);
      lines[lines.length-1]=last+'…';
    }
    return lines;
  };

  tool.render=container=>{
    container.innerHTML=`
      <div class="qr-studio">
        <section class="panel qr-controls-panel">
          <div class="qr-section-title"><div><b>二维码内容</b><small>网址、文本、联系方式等</small></div></div>
          <textarea id="qrText" rows="5" placeholder="输入需要生成二维码的内容">https://github.com/liu-suria/Suria-Tools</textarea>

          <div class="qr-control-grid">
            <label>导出尺寸
              <select id="qrSize">
                <option value="256">256 × 256</option>
                <option value="512" selected>512 × 512</option>
                <option value="1024">1024 × 1024</option>
              </select>
            </label>
            <label>容错等级
              <select id="qrLevel">
                <option value="M">标准 M</option>
                <option value="Q">较高 Q</option>
                <option value="H" selected>最高 H</option>
              </select>
            </label>
            <label>二维码颜色
              <input id="qrDark" type="color" value="#111827">
            </label>
            <label>背景颜色
              <input id="qrLight" type="color" value="#ffffff">
            </label>
          </div>

          <div class="qr-divider"></div>
          <div class="qr-section-title"><div><b>中心 Logo / Icon</b><small>建议使用正方形 PNG 或 SVG，上传后自动使用高容错</small></div><button id="qrClearIcon" class="secondary" type="button">清除</button></div>
          <input id="qrIcon" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif">
          <div id="qrIconPreview" class="qr-icon-preview hidden"></div>
          <label class="qr-range-label"><span>Logo 大小</span><output id="qrIconSizeValue">20%</output></label>
          <input id="qrIconSize" type="range" min="12" max="28" value="20">

          <div class="qr-divider"></div>
          <div class="qr-section-title"><div><b>底部追加文字</b><small>留空则只导出二维码，长文字自动换行</small></div></div>
          <input id="qrCaption" type="text" maxlength="80" placeholder="例如：扫码访问 Suria Tools">
          <div class="qr-control-grid qr-caption-controls">
            <label>文字大小
              <div class="qr-inline-range"><input id="qrFontSize" type="range" min="16" max="48" value="26"><output id="qrFontSizeValue">26px</output></div>
            </label>
            <label>文字颜色
              <input id="qrTextColor" type="color" value="#111827">
            </label>
          </div>

          <div class="actions qr-main-actions">
            <button id="qrGenerate" class="primary" type="button">生成二维码</button>
            <button id="qrDownload" class="secondary" type="button" disabled>下载 PNG</button>
          </div>
          <div id="qrMessage" class="qr-message" role="status" aria-live="polite">调整参数后会自动更新预览</div>
        </section>

        <section class="panel qr-preview-panel">
          <div class="qr-preview-heading"><div><b>最终效果</b><small>预览内容与下载文件一致</small></div><span id="qrMeta">512 × 512 PNG</span></div>
          <div class="qr-canvas-wrap"><canvas id="qrFinalCanvas" class="qr-final-canvas"></canvas></div>
          <canvas id="qrRawCanvas" hidden></canvas>
        </section>
      </div>`;

    const root=container;
    const get=id=>root.querySelector(`#${id}`);
    const finalCanvas=get('qrFinalCanvas');
    const rawCanvas=get('qrRawCanvas');
    const finalCtx=finalCanvas.getContext('2d');
    let iconImage=null;
    let iconName='';
    let generating=false;
    let rerun=false;
    let timer=0;

    const setMessage=(text,type='')=>{
      const node=get('qrMessage');
      node.className=`qr-message ${type}`;
      node.textContent=text;
    };

    const renderIconPreview=()=>{
      const preview=get('qrIconPreview');
      if(!iconImage){preview.classList.add('hidden');preview.innerHTML='';return;}
      preview.classList.remove('hidden');
      preview.innerHTML=`<img alt="Logo 预览"><span><b>${iconName||'已上传图标'}</b><small>生成时将放在二维码中心</small></span>`;
      preview.querySelector('img').src=iconImage.src;
    };

    const drawLogo=(ctx,size)=>{
      if(!iconImage)return;
      const ratio=clamp(Number(get('qrIconSize').value)||20,12,28)/100;
      const logoSize=Math.round(size*ratio);
      const padding=Math.max(8,Math.round(logoSize*.16));
      const boxSize=logoSize+padding*2;
      const boxX=Math.round((size-boxSize)/2);
      const boxY=Math.round((size-boxSize)/2);

      ctx.save();
      ctx.fillStyle=get('qrLight').value||'#ffffff';
      roundRect(ctx,boxX,boxY,boxSize,boxSize,Math.round(boxSize*.22));
      ctx.fill();

      const scale=Math.min(logoSize/iconImage.naturalWidth,logoSize/iconImage.naturalHeight);
      const width=Math.max(1,Math.round(iconImage.naturalWidth*scale));
      const height=Math.max(1,Math.round(iconImage.naturalHeight*scale));
      const x=Math.round((size-width)/2);
      const y=Math.round((size-height)/2);
      roundRect(ctx,x,y,width,height,Math.round(Math.min(width,height)*.16));
      ctx.clip();
      ctx.drawImage(iconImage,x,y,width,height);
      ctx.restore();
    };

    const generate=async()=>{
      if(generating){rerun=true;return;}
      const text=get('qrText').value.trim();
      if(!text){setMessage('请输入二维码内容','error');return;}
      generating=true;
      get('qrGenerate').disabled=true;
      setMessage('正在生成…');

      try{
        const size=clamp(Number(get('qrSize').value)||512,128,2048);
        const level=iconImage?'H':get('qrLevel').value;
        if(iconImage)get('qrLevel').value='H';

        await new Promise((resolve,reject)=>{
          QRCode.toCanvas(rawCanvas,text,{
            width:size,
            margin:2,
            errorCorrectionLevel:level,
            color:{dark:get('qrDark').value||'#111827',light:get('qrLight').value||'#ffffff'}
          },error=>error?reject(error):resolve());
        });

        const caption=get('qrCaption').value.trim();
        const fontSize=clamp(Number(get('qrFontSize').value)||26,16,48);
        finalCtx.font=`600 ${fontSize}px -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif`;
        const lines=caption?splitText(finalCtx,caption,size*.86,2):[];
        const lineHeight=Math.round(fontSize*1.42);
        const footerHeight=lines.length?Math.max(58,lines.length*lineHeight+28):0;

        finalCanvas.width=size;
        finalCanvas.height=size+footerHeight;
        finalCtx.fillStyle=get('qrLight').value||'#ffffff';
        finalCtx.fillRect(0,0,finalCanvas.width,finalCanvas.height);
        finalCtx.drawImage(rawCanvas,0,0,size,size);
        drawLogo(finalCtx,size);

        if(lines.length){
          finalCtx.fillStyle=get('qrTextColor').value||'#111827';
          finalCtx.font=`600 ${fontSize}px -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif`;
          finalCtx.textAlign='center';
          finalCtx.textBaseline='middle';
          const startY=size+footerHeight/2-(lines.length-1)*lineHeight/2;
          lines.forEach((line,index)=>finalCtx.fillText(line,size/2,startY+index*lineHeight));
        }

        get('qrMeta').textContent=`${finalCanvas.width} × ${finalCanvas.height} PNG${iconImage?' · 含 Logo':''}${lines.length?' · 含文字':''}`;
        get('qrDownload').disabled=false;
        setMessage(iconImage?'生成完成，已启用最高容错保护 Logo':'生成完成','success');
      }catch(error){
        console.error(error);
        get('qrDownload').disabled=true;
        setMessage(`生成失败：${error.message||'请检查内容'}`,'error');
      }finally{
        generating=false;
        get('qrGenerate').disabled=false;
        if(rerun){rerun=false;generate();}
      }
    };

    const scheduleGenerate=()=>{
      clearTimeout(timer);
      timer=setTimeout(generate,180);
    };

    get('qrIcon').addEventListener('change',async event=>{
      const file=event.target.files?.[0];
      if(!file)return;
      if(file.size>8*1024*1024){event.target.value='';setMessage('Logo 文件不能超过 8MB','error');return;}
      try{
        iconImage=await loadImage(file);
        iconName=file.name;
        renderIconPreview();
        get('qrLevel').value='H';
        generate();
      }catch(error){setMessage(error.message,'error')}
    });

    get('qrClearIcon').onclick=()=>{
      iconImage=null;
      iconName='';
      get('qrIcon').value='';
      renderIconPreview();
      generate();
    };

    get('qrGenerate').onclick=generate;
    get('qrDownload').onclick=()=>{
      finalCanvas.toBlob(blob=>{
        if(blob)download(`qrcode-${Date.now()}.png`,blob);
      },'image/png');
    };

    ['qrText','qrCaption'].forEach(id=>get(id).addEventListener('input',scheduleGenerate));
    ['qrSize','qrLevel','qrDark','qrLight','qrIconSize','qrFontSize','qrTextColor'].forEach(id=>{
      get(id).addEventListener('input',()=>{
        get('qrIconSizeValue').textContent=`${get('qrIconSize').value}%`;
        get('qrFontSizeValue').textContent=`${get('qrFontSize').value}px`;
        scheduleGenerate();
      });
      get(id).addEventListener('change',scheduleGenerate);
    });

    generate();
  };
})();
;
/* image-studio-v2.js */
(()=>{
'use strict';
const fmt=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
const safe=n=>(n||'image').replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]+/g,'-');
const extOf=f=>{const e=(f?.name?.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();return e==='jpeg'?'jpg':e||'png'};
const mimeOf=f=>f?.type==='image/jpeg'?'image/jpeg':'image/png';
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('图片导出失败')),t,q));
const load=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('图片读取失败'))};i.src=u});
const remove=ids=>ids.forEach(id=>{const i=tools.findIndex(t=>t.id===id);if(i>=0)tools.splice(i,1)});
const add=(id,icon,name,desc,render)=>{let t=tools.find(x=>x.id===id);if(t){Object.assign(t,{icon,name,desc,render});return t}t=T(id,'图片工具',icon,name,desc,'image photo editor',render);tools.push(t);return t};
let jpegMod,oxipngMod;
async function oxipngOptimize(input,level=3){oxipngMod ||= import('./vendor/oxipng/index.js?v=20260804-1');const m=await oxipngMod,buf=input instanceof Blob?await input.arrayBuffer():input,out=await m.optimizePngBuffer(buf,{level,interlace:false,optimiseAlpha:false});return new Blob([out],{type:'image/png'})}
async function jpegEncode(c,target,lossy){try{jpegMod ||= import('./vendor/jsquash-browser/jpeg.js?v=3');const m=await jpegMod,d=c.getContext('2d').getImageData(0,0,c.width,c.height);if(!lossy){const a=await m.default(d,{quality:95,progressive:true,optimize_coding:true});return{blob:new Blob([a],{type:'image/jpeg'}),label:'MozJPEG 95%'}}let lo=1,hi=95,best=null,q=1;for(let i=0;i<9;i++){const mid=Math.round((lo+hi)/2),a=await m.default(d,{quality:mid,progressive:true,optimize_coding:true}),b=new Blob([a],{type:'image/jpeg'});if(b.size<=target){best=b;q=mid;lo=mid+1}else hi=mid-1}if(!best){const a=await m.default(d,{quality:1,progressive:true,optimize_coding:true});best=new Blob([a],{type:'image/jpeg'});q=1}return{blob:best,label:`MozJPEG ${q}%`}}catch{const q=lossy?.82:.98;return{blob:await toBlob(c,'image/jpeg',q),label:`浏览器 JPG ${Math.round(q*100)}%`}}}
function style(){if(document.querySelector('#imageStudioV2Style'))return;const s=document.createElement('style');s.id='imageStudioV2Style';s.textContent='.pro-image-workbench{display:grid;grid-template-columns:minmax(300px,420px) minmax(0,1fr);gap:18px}.pro-section{padding:14px 0;border-top:1px solid #e7e8ef}.pro-section h3{margin:0 0 10px;font-size:15px}.pro-compare{display:grid;grid-template-columns:1fr 1fr;gap:14px}.pro-preview{min-height:260px;border:1px solid #e7e8ef;border-radius:16px;background:#f6f7f9;display:flex;align-items:center;justify-content:center;overflow:hidden}.pro-preview img{max-width:100%;max-height:520px;object-fit:contain}.crop-upload-preview{display:grid;grid-template-columns:72px minmax(0,1fr);grid-template-rows:auto auto;gap:3px 12px;align-items:center;text-align:left;padding:10px 12px}.crop-upload-preview img{grid-row:1 / span 2;width:72px;height:72px;object-fit:cover;border-radius:9px}.crop-upload-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;font-weight:700}.crop-upload-meta{color:var(--muted);font-size:11px}.crop-stage{position:relative;overflow:auto;min-height:320px;padding:12px;border-radius:16px;background:#111}.crop-stage canvas{display:block;margin:auto;max-width:100%}.crop-box{position:absolute;border:2px solid #fff;box-shadow:0 0 0 9999px rgba(0,0,0,.5);cursor:move;touch-action:none}.crop-box i{position:absolute;width:16px;height:16px;border-radius:50%;background:#fff;border:2px solid #ff6f91}.crop-box i[data-h=nw]{left:-9px;top:-9px}.crop-box i[data-h=ne]{right:-9px;top:-9px}.crop-box i[data-h=sw]{left:-9px;bottom:-9px}.crop-box i[data-h=se]{right:-9px;bottom:-9px}.grid-preview{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.grid-preview article{padding:10px;border:1px solid #e7e8ef;border-radius:14px;display:flex;flex-direction:column;gap:7px}.grid-preview img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:10px}.info-table{display:grid;grid-template-columns:160px 1fr;gap:1px;background:#e7e8ef;border:1px solid #e7e8ef;border-radius:14px;overflow:hidden}.info-table div{background:var(--panel,#fff);padding:10px 12px}.info-table div:nth-child(odd){font-weight:600}@media(max-width:900px){.pro-image-workbench,.pro-compare{grid-template-columns:1fr}.info-table{grid-template-columns:120px 1fr}}';document.head.appendChild(s)}
function workbench(root){style();root.innerHTML=`<div class="pro-image-workbench"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>压缩、尺寸、格式、旋转和水印统一处理</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="pro-section"><h3>尺寸</h3><div class="control-grid"><label>宽度<input id="w" type="number"></label><label>高度<input id="h" type="number"></label><label class="check-row"><input id="lock" type="checkbox" checked>锁定比例</label></div></div><div class="pro-section"><h3>方向</h3><div class="actions"><button class="secondary" data-r="-90">左转</button><button class="secondary" data-r="90">右转</button><button class="secondary" data-x>水平翻转</button><button class="secondary" data-y>垂直翻转</button></div></div><div class="pro-section"><h3>格式与体积</h3><div class="control-grid"><label>格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label><label>PNG 无损优化<select id="pngMode"><option value="3">OxiPNG 标准无损</option><option value="6">OxiPNG 深度无损（较慢）</option></select></label><label>期望大小<div class="inline-fields"><input id="target" type="number" value="500"><select id="unit"><option value="1024">KB</option><option value="1048576">MB</option></select></div></label><label class="check-row"><input id="lossy" type="checkbox">允许有损压缩达到目标</label></div></div><div class="pro-section"><h3>水印</h3><div class="control-grid"><label class="check-row"><input id="wm" type="checkbox">启用水印</label><label>文字<input id="text" value="Suria Tools"></label><label>字号<input id="font" type="number" value="36"></label><label>透明度<input id="alpha" type="range" min="10" max="100" value="75"></label><label>位置<select id="pos"><option value="br">右下</option><option value="bl">左下</option><option value="tr">右上</option><option value="tl">左上</option><option value="center">居中</option></select></label></div></div><div class="actions"><button id="go" class="primary">生成结果</button><button id="reset" class="secondary">重置</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>原图与处理结果</h3><p id="sum">请选择图片</p></div></div><div class="pro-compare"><article><strong>原图</strong><div id="orig" class="pro-preview empty-state">尚未上传</div><small id="om"></small></article><article><strong>处理后</strong><div id="out" class="pro-preview empty-state">生成后可预览</div><small id="rm"></small><button id="dl" class="secondary hidden">下载结果</button></article></div></section></div>`;const q=s=>root.querySelector(s);let file,img,ratio=1,rot=0,fx=1,fy=1,out,name,url;const reset=()=>{if(!img)return;q('#w').value=img.naturalWidth;q('#h').value=img.naturalHeight;q('#type').value='same';q('#target').value=500;q('#lossy').checked=false;q('#wm').checked=false;rot=0;fx=fy=1};q('#f').onchange=async()=>{file=q('#f').files[0];if(!file)return;img=await load(file);ratio=img.naturalWidth/img.naturalHeight;reset();const u=URL.createObjectURL(file);q('#orig').className='pro-preview';q('#orig').innerHTML=`<img src="${u}">`;q('#om').textContent=`${img.naturalWidth}×${img.naturalHeight} · ${fmt(file.size)} · ${extOf(file).toUpperCase()}`};q('#w').oninput=()=>{if(q('#lock').checked)q('#h').value=Math.round((+q('#w').value||1)/ratio)};q('#h').oninput=()=>{if(q('#lock').checked)q('#w').value=Math.round((+q('#h').value||1)*ratio)};root.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>rot=(rot+(+b.dataset.r)+360)%360);q('[data-x]').onclick=()=>fx*=-1;q('[data-y]').onclick=()=>fy*=-1;q('#reset').onclick=reset;q('#go').onclick=async()=>{if(!img)return toast('请选择图片');const w=+q('#w').value||img.naturalWidth,h=+q('#h').value||img.naturalHeight,swap=rot===90||rot===270,c=cv(swap?h:w,swap?w:h),x=c.getContext('2d');x.save();x.translate(c.width/2,c.height/2);x.scale(fx,fy);x.rotate(rot*Math.PI/180);x.drawImage(img,-w/2,-h/2,w,h);x.restore();if(q('#wm').checked){const s=+q('#font').value||36,a=(+q('#alpha').value||75)/100,p=q('#pos').value,pad=24;x.font=`${s}px sans-serif`;x.fillStyle=`rgba(255,255,255,${a})`;x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=Math.max(1,s/14);x.textBaseline='middle';let px=c.width-pad,py=c.height-pad;x.textAlign='right';if(p==='bl'){px=pad;x.textAlign='left'}if(p==='tr')py=pad;if(p==='tl'){px=pad;py=pad;x.textAlign='left'}if(p==='center'){px=c.width/2;py=c.height/2;x.textAlign='center'}x.strokeText(q('#text').value,px,py);x.fillText(q('#text').value,px,py)}const type=q('#type').value==='same'?mimeOf(file):q('#type').value,target=(+q('#target').value||1)*(+q('#unit').value||1024);let label='PNG 无损';if(type==='image/jpeg'){const r=await jpegEncode(c,target,q('#lossy').checked);out=r.blob;label=r.label}else{q('#out').className='pro-preview';q('#out').textContent='正在执行 OxiPNG 无损优化…';const unchanged=file.type==='image/png'&&w===img.naturalWidth&&h===img.naturalHeight&&rot===0&&fx===1&&fy===1&&!q('#wm').checked&&q('#type').value==='same',source=unchanged?file:await toBlob(c,'image/png'),level=Number(q('#pngMode').value)||3,optimized=await oxipngOptimize(source,level);out=optimized.size<source.size?optimized:source;const saved=source.size>out.size?Math.round((1-out.size/source.size)*100):0;label=`OxiPNG ${level>=6?'深度':'标准'}无损${saved?` · 减少 ${saved}%`:' · 已到无损极限'}`}const e=type==='image/jpeg'?'jpg':'png';name=`${safe(file.name)}-edited.${q('#type').value==='same'?extOf(file):e}`;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(out);q('#out').className='pro-preview';q('#out').innerHTML=`<img src="${url}">`;q('#rm').textContent=`${c.width}×${c.height} · ${fmt(out.size)} · ${label}`;q('#sum').textContent=`原图 ${fmt(file.size)} → 结果 ${fmt(out.size)}`;q('#dl').classList.remove('hidden')};q('#dl').onclick=()=>out&&download(name,out)}
function crop(root){style();root.innerHTML=`<div class="image-studio"><section class="studio-panel"><label class="drop-zone crop-drop-zone" for="f"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP；全程在浏览器本地处理</small><div id="cropUploadPreview" class="crop-upload-preview hidden"><img alt="已选择图片"></div><b id="cropUploadName" class="crop-upload-name hidden"></b><span id="cropUploadMeta" class="crop-upload-meta hidden"></span><input id="f" type="file" accept="image/*"></label><div class="control-grid"><label>比例<select id="ratio"><option value="free">自由</option><option value="1">1:1</option><option value="1.333333">4:3</option><option value="1.777778">16:9</option><option value="0.75">3:4</option><option value="0.5625">9:16</option><option value="manual">手动输入</option></select></label><label>格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><div id="manualCropSize" class="control-grid hidden"><label>裁剪宽度<input id="cropW" type="number" min="1"></label><label>裁剪高度<input id="cropH" type="number" min="1"></label></div><div class="actions"><button id="reset" class="secondary">重置选区</button><button id="go" class="primary">生成裁剪图</button></div></section><section class="studio-panel"><div id="stage" class="crop-stage"><canvas id="canvas"></canvas><div id="box" class="crop-box hidden"><i data-h="nw"></i><i data-h="ne"></i><i data-h="sw"></i><i data-h="se"></i></div></div><div id="meta" class="output">请选择图片</div><div id="out" class="pro-preview empty-state">裁剪后可预览</div><button id="dl" class="secondary hidden">下载裁剪图</button></section></div>`;const q=s=>root.querySelector(s);let file,img,b={x:0,y:0,w:0,h:0},drag,out,name,url;function apply(){const r=q('#ratio').value;if(r==='manual'){const mw=Math.min(img.naturalWidth,Math.max(1,Math.round(+q('#cropW').value||b.w*img.naturalWidth/q('#canvas').width))),mh=Math.min(img.naturalHeight,Math.max(1,Math.round(+q('#cropH').value||b.h*img.naturalHeight/q('#canvas').height)));q('#cropW').value=mw;q('#cropH').value=mh;const n=mw/mh;if(b.w/b.h>n)b.w=b.h*n;else b.h=b.w/n;b.w=Math.min(b.w,q('#canvas').width-b.x);b.h=Math.min(b.h,q('#canvas').height-b.y);return}if(r==='free')return;const n=+r;if(b.w/b.h>n)b.w=b.h*n;else b.h=b.w/n}function draw(){const e=q('#box'),c=q('#canvas');e.classList.remove('hidden');Object.assign(e.style,{left:`${c.offsetLeft+b.x}px`,top:`${c.offsetTop+b.y}px`,width:`${b.w}px`,height:`${b.h}px`})}function fit(){const c=q('#canvas'),scale=Math.min(1,Math.max(300,q('#stage').clientWidth-24)/img.naturalWidth,520/img.naturalHeight);c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);b={x:c.width*.1,y:c.height*.1,w:c.width*.8,h:c.height*.8};apply();draw()}q('#f').onchange=async()=>{file=q('#f').files[0];if(!file)return;img=await load(file);const preview=q('#cropUploadPreview'),nameEl=q('#cropUploadName'),meta=q('#cropUploadMeta');preview.querySelector('img').src=URL.createObjectURL(file);nameEl.textContent=file.name;meta.textContent=`${img.naturalWidth} × ${img.naturalHeight} · ${fmt(file.size)}`;preview.classList.remove('hidden');nameEl.classList.remove('hidden');meta.classList.remove('hidden');q('#manualCropSize').classList.add('hidden');q('#cropW').max=img.naturalWidth;q('#cropH').max=img.naturalHeight;fit()};q('#ratio').onchange=()=>{const manual=q('#ratio').value==='manual';q('#manualCropSize').classList.toggle('hidden',!manual);if(manual){q('#cropW').value=Math.min(img.naturalWidth,Math.round(b.w*img.naturalWidth/q('#canvas').width));q('#cropH').value=Math.min(img.naturalHeight,Math.round(b.h*img.naturalHeight/q('#canvas').height))}apply();draw()};q('#cropW').oninput=()=>{if(q('#ratio').value==='manual'){apply();draw()}};q('#cropH').oninput=()=>{if(q('#ratio').value==='manual'){apply();draw()}};q('#reset').onclick=()=>img&&fit();const dragStart=(e,type)=>{if(type==='mouse'&&e.button!==0)return;e.preventDefault();drag={sx:e.clientX,sy:e.clientY,start:{...b},h:e.target.dataset.h||'move',type};if(type==='mouse'){window.addEventListener('mousemove',dragMove);window.addEventListener('mouseup',dragEnd)}else{try{q('#box').setPointerCapture(e.pointerId)}catch{}}};const dragMove=e=>{if(!drag||e.pointerType&&drag.type==='mouse')return;const c=q('#canvas'),rect=c.getBoundingClientRect(),scaleX=c.width/rect.width,scaleY=c.height/rect.height,dx=(e.clientX-drag.sx)*scaleX,dy=(e.clientY-drag.sy)*scaleY,s=drag.start;let nx=s.x,ny=s.y,nw=s.w,nh=s.h;if(drag.h==='move'){nx=Math.max(0,Math.min(c.width-s.w,s.x+dx));ny=Math.max(0,Math.min(c.height-s.h,s.y+dy));b={...s,x:nx,y:ny}}else{if(drag.h.includes('e'))nw=Math.max(20,Math.min(c.width-s.x,s.w+dx));if(drag.h.includes('s'))nh=Math.max(20,Math.min(c.height-s.y,s.h+dy));if(drag.h.includes('w')){nx=Math.max(0,Math.min(s.x+s.w-20,s.x+dx));nw=s.x+s.w-nx}if(drag.h.includes('n')){ny=Math.max(0,Math.min(s.y+s.h-20,s.y+dy));nh=s.y+s.h-ny}b={x:nx,y:ny,w:nw,h:nh};apply();b.w=Math.min(b.w,c.width-b.x);b.h=Math.min(b.h,c.height-b.y)}draw()};const dragEnd=()=>{if(!drag)return;const type=drag.type;drag=null;if(type==='mouse'){window.removeEventListener('mousemove',dragMove);window.removeEventListener('mouseup',dragEnd)}};q('#box').onmousedown=e=>dragStart(e,'mouse');q('#box').onpointerdown=e=>{if(e.pointerType==='mouse')return;dragStart(e,'pointer')};q('#box').onpointermove=e=>{if(drag?.type==='pointer')dragMove(e)};q('#box').onpointerup=()=>{if(drag?.type==='pointer')dragEnd()};q('#box').onpointercancel=()=>{if(drag?.type==='pointer')dragEnd()};q('#go').onclick=async()=>{if(!img)return toast('请选择图片');const pc=q('#canvas'),sx=img.naturalWidth/pc.width,sy=img.naturalHeight/pc.height,manual=q('#ratio').value==='manual',ow=manual?Math.min(img.naturalWidth,Math.max(1,Math.round(+q('#cropW').value||1))):Math.max(1,Math.round(b.w*sx)),oh=manual?Math.min(img.naturalHeight,Math.max(1,Math.round(+q('#cropH').value||1))):Math.max(1,Math.round(b.h*sy)),c=cv(ow,oh),x=c.getContext('2d');x.drawImage(img,b.x*sx,b.y*sy,b.w*sx,b.h*sy,0,0,ow,oh);const type=q('#type').value==='same'?mimeOf(file):q('#type').value;out=type==='image/jpeg'?(await jpegEncode(c,Infinity,false)).blob:await toBlob(c,'image/png');const e=type==='image/jpeg'?'jpg':'png';name=`${safe(file.name)}-crop.${q('#type').value==='same'?extOf(file):e}`;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(out);q('#out').className='pro-preview';q('#out').innerHTML=`<img src="${url}">`;q('#meta').textContent=`${ow}×${oh} · ${fmt(out.size)}`;q('#dl').classList.remove('hidden')};q('#dl').onclick=()=>out&&download(name,out)}
function crc32(a){let c=-1;for(const v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0}function zipStore(files){const chunks=[],central=[];let off=0;const u16=n=>new Uint8Array([n&255,n>>>8&255]),u32=n=>new Uint8Array([n&255,n>>>8&255,n>>>16&255,n>>>24&255]),enc=new TextEncoder();for(const f of files){const name=enc.encode(f.name),data=f.data,crc=crc32(data),local=[u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data],size=local.reduce((n,x)=>n+x.length,0);chunks.push(...local);central.push(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off),name);off+=size}const csize=central.reduce((n,x)=>n+x.length,0);chunks.push(...central,u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(csize),u32(off),u16(0));return new Blob(chunks,{type:'application/zip'})}
function grid(root){style();root.innerHTML=`<div class="image-studio"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>生成后预览九张，可单独下载或打包 ZIP</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="control-grid"><label>切图方式<select id="mode"><option value="square">居中正方形九宫格</option><option value="full">完整图片 3×3</option></select></label><label>格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><div class="actions"><button id="go" class="primary">生成九宫格</button><button id="zip" class="secondary hidden">打包 ZIP 下载</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>九宫格预览</h3><p id="sum">请选择图片</p></div></div><div id="out" class="grid-preview empty-state">生成后显示九张预览</div></section></div>`;const q=s=>root.querySelector(s);let outs=[];q('#go').onclick=async()=>{const f=q('#f').files[0];if(!f)return toast('请选择图片');const i=await load(f),mode=q('#mode').value,type=q('#type').value==='same'?mimeOf(f):q('#type').value;let sx=0,sy=0,sw=i.naturalWidth,sh=i.naturalHeight;if(mode==='square'){const s=Math.min(sw,sh);sx=(sw-s)/2;sy=(sh-s)/2;sw=sh=s}const pw=Math.floor(sw/3),ph=Math.floor(sh/3);outs=[];q('#out').className='grid-preview';q('#out').innerHTML='';for(let r=0;r<3;r++)for(let c=0;c<3;c++){const xcv=cv(pw,ph),x=xcv.getContext('2d');x.drawImage(i,sx+c*pw,sy+r*ph,pw,ph,0,0,pw,ph);const b=type==='image/jpeg'?(await jpegEncode(xcv,Infinity,false)).blob:await toBlob(xcv,'image/png'),e=type==='image/jpeg'?'jpg':'png',name=`${safe(f.name)}-${r*3+c+1}.${q('#type').value==='same'?extOf(f):e}`,u=URL.createObjectURL(b);outs.push({blob:b,name});q('#out').insertAdjacentHTML('beforeend',`<article><img src="${u}"><strong>第 ${r*3+c+1} 张</strong><small>${fmt(b.size)}</small><button class="secondary" data-i="${outs.length-1}">下载此图</button></article>`)}q('#out').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>download(outs[+b.dataset.i].name,outs[+b.dataset.i].blob));q('#sum').textContent=`已生成 9 张 · 单张 ${pw}×${ph}`;q('#zip').classList.remove('hidden')};q('#zip').onclick=async()=>{if(!outs.length)return;const files=[];for(const o of outs)files.push({name:o.name,data:new Uint8Array(await o.blob.arrayBuffer())});download('nine-grid.zip',zipStore(files))}}
function parseExif(buf){const v=new DataView(buf);if(v.byteLength<4||v.getUint16(0)!==0xffd8)return{};let p=2;while(p+4<v.byteLength){const m=v.getUint16(p);const len=v.getUint16(p+2);if(m===0xffe1&&v.getUint32(p+4)===0x45786966){const t=p+10,little=v.getUint16(t)===0x4949,rd16=o=>v.getUint16(o,little),rd32=o=>v.getUint32(o,little),base=t,ifd=base+rd32(base+4),out={};const readAscii=(o,n)=>new TextDecoder().decode(new Uint8Array(buf,o,n)).replace(/\0+$/,'');function walk(off){const n=rd16(off);for(let i=0;i<n;i++){const e=off+2+i*12,tag=rd16(e),type=rd16(e+2),count=rd32(e+4),size=type===2?1:type===3?2:type===4?4:type===5?8:1,val=size*count<=4?e+8:base+rd32(e+8);if(type===2){const s=readAscii(val,count);if(tag===0x010f)out.make=s;if(tag===0x0110)out.model=s;if(tag===0x0132)out.modify=s;if(tag===0x9003)out.date=s;if(tag===0xa434)out.lens=s}if(tag===0x8769)walk(base+rd32(e+8));}}walk(ifd);return out}p+=2+len}return{}}
function info(root){style();root.innerHTML=`<div class="image-studio"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>读取尺寸、格式、透明度、EXIF 相机与拍摄信息</small><input id="f" type="file" accept="image/*"></label><div id="preview" class="pro-preview empty-state">请选择图片</div></section><section class="studio-panel"><div class="studio-heading"><div><h3>图片全部信息</h3><p>未记录的信息会明确标注</p></div></div><div id="table" class="info-table"></div></section></div>`;const q=s=>root.querySelector(s);let previewUrl='';q('#f').onchange=async()=>{const f=q('#f').files[0];if(!f)return;if(previewUrl)URL.revokeObjectURL(previewUrl);const i=await load(f),u=URL.createObjectURL(f);previewUrl=u;const ex=parseExif(await f.arrayBuffer()),rows=[['文件名',f.name],['格式',f.type||'未知'],['文件大小',fmt(f.size)],['像素尺寸',`${i.naturalWidth}×${i.naturalHeight}`],['宽高比',(i.naturalWidth/i.naturalHeight).toFixed(4)],['相机品牌',ex.make||'未记录'],['相机型号',ex.model||'未记录'],['镜头',ex.lens||'未记录'],['拍摄时间',ex.date||ex.modify||'未记录'],['拍摄地点','未记录或未解析到 GPS'],['最后修改时间',new Date(f.lastModified).toLocaleString()]];q('#preview').className='pro-preview';q('#preview').innerHTML=`<img src="${u}" alt="图片预览">`;q('#table').innerHTML=rows.map(([a,b])=>`<div>${a}</div><div>${esc(b)}</div>`).join('')}}
remove(['image-resize','image-convert','image-watermark','image-rotate','image-crop-square','favicon']);add('image-workbench','🖼','专业图片工作台','压缩、尺寸、格式、旋转和水印统一处理',workbench);add('image-crop','✂','图片裁剪','自由选区、固定比例和拖动裁剪',crop);add('nine-grid','九','九宫格切图','预览九张、单独下载或 ZIP 打包下载',grid);add('image-info','ⓘ','全能图片查看','查看图片基础信息与 EXIF 相机、镜头、时间等元数据',info);
})();
;
/* long-image-stitch.js */
(()=>{
'use strict';

const MAX_SIDE=12000;
// Target-size encoding holds both a canvas and encoder buffers in memory. Keep each export segment conservative.
const MAX_PIXELS=24_000_000;
const fmt=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
const escapeHtml=s=>String(s).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const encode=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('图片导出失败，请更换格式或缩小尺寸')),type,type==='image/png'?undefined:quality));
const load=file=>new Promise((resolve,reject)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error(`无法读取 ${file.name}`))};img.src=url});
const canvas=(width,height)=>{const el=document.createElement('canvas');el.width=Math.max(1,Math.round(width));el.height=Math.max(1,Math.round(height));return el};
const MIN_TARGET_TOLERANCE=10*1024;
const MAX_TARGET_TOLERANCE=200*1024;
let jpegModule,pngModule;
const targetTolerance=target=>Math.min(MAX_TARGET_TOLERANCE,Math.max(MIN_TARGET_TOLERANCE,Math.round(target*.08)));
const withinTarget=(size,target)=>Math.abs(size-target)<=targetTolerance(target);
const setTargetInput=(root,bytes)=>{const target=root.querySelector('#target'),unit=root.querySelector('#unit');if(bytes>=1048576){unit.value='1048576';target.value=(bytes/1048576).toFixed(2)}else{unit.value='1024';target.value=Math.max(1,Math.round(bytes/1024))}};
async function optimizePng(blob){pngModule ||= import('./vendor/oxipng/index.js?v=20260804-2');const module=await pngModule,out=await module.optimizePngBuffer(await blob.arrayBuffer(),{level:3,interlace:false,optimiseAlpha:false});return new Blob([out],{type:'image/png'})}
async function mozjpeg(canvas,quality){jpegModule ||= import('./vendor/jsquash-browser/jpeg.js?v=3');const module=await jpegModule,data=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height),out=await module.default(data,{quality:Math.max(1,Math.min(98,Math.round(quality))),progressive:true,optimize_coding:true,quant_table:3,trellis_multipass:true,trellis_opt_zero:true,trellis_opt_table:true,trellis_loops:2,auto_subsample:true});return new Blob([out],{type:'image/jpeg'})}
async function encodeLossyTarget(source,target,{type,min,max,label},onProgress){let low=min,high=max,bestUnder,best;for(let pass=0;pass<9&&low<=high;pass++){const quality=pass===0?Math.round((min+max)*.8):Math.round((low+high)/2),blob=type==='image/jpeg'?await mozjpeg(source,quality):await encode(source,type,quality/100),sample={quality,blob,size:blob.size};onProgress?.(`正在试算 ${label} 质量 ${quality}% · ${fmt(sample.size)}`);if(!best||Math.abs(sample.size-target)<Math.abs(best.size-target))best=sample;if(sample.size<=target&&(!bestUnder||sample.quality>bestUnder.quality))bestUnder=sample;if(withinTarget(sample.size,target))return{...sample,label:`${label} ${quality}%`,fits:true,tolerance:true};if(sample.size>target)high=quality-1;else low=quality+1}const result=bestUnder||best;return{...result,label:`${label} ${result.quality}%`,fits:result.size<=target,tolerance:withinTarget(result.size,target)}}
const encodeJpegTarget=(source,target,onProgress)=>encodeLossyTarget(source,target,{type:'image/jpeg',min:1,max:98,label:'MozJPEG'},onProgress);
const encodeWebpTarget=(source,target,onProgress)=>encodeLossyTarget(source,target,{type:'image/webp',min:1,max:100,label:'WebP'},onProgress);
async function encodePngTarget(source,target,onProgress){const raw=await encode(source,'image/png'),optimized=await optimizePng(raw),blob=optimized.size<raw.size?optimized:raw;onProgress?.(`正在执行 PNG 无损优化 · ${fmt(blob.size)}`);return{blob,size:blob.size,label:'PNG 无损 + OxiPNG',fits:blob.size<=target,tolerance:withinTarget(blob.size,target),lossless:true}}

function addStyle(){
  if(document.querySelector('#longImageStitchStyle'))return;
  const style=document.createElement('style');style.id='longImageStitchStyle';style.textContent=`
    .long-image-tool{display:grid;grid-template-columns:minmax(310px,430px) minmax(0,1fr);gap:18px;align-items:start}
    .long-image-tool .stitch-section{padding:14px 0;border-top:1px solid #e7e8ef}.long-image-tool .stitch-section:first-of-type{border-top:0;padding-top:0}
    .long-image-tool h3{margin:0 0 10px;font-size:15px}.stitch-drop{cursor:pointer}.stitch-drop input{display:none}
    .stitch-list{display:flex;flex-direction:column;gap:8px;max-height:430px;overflow:auto}.stitch-item{display:grid;grid-template-columns:48px minmax(0,1fr) auto;gap:9px;align-items:center;padding:8px;border:1px solid #e1e4ec;border-radius:8px;background:var(--panel,#fff);cursor:grab}.stitch-item.is-dragging{opacity:.45}.stitch-item img{width:48px;height:48px;object-fit:cover;border-radius:5px;background:#f1f3f6}.stitch-file{min-width:0}.stitch-file b,.stitch-file small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.stitch-file b{font-size:12px}.stitch-file small{margin-top:3px;color:var(--muted);font-size:11px}.stitch-item-actions{display:flex;gap:3px}.stitch-icon{width:28px;height:28px;padding:0;border-radius:5px;border:1px solid #d9dde7;background:transparent;color:inherit;cursor:pointer;font-size:16px;line-height:1}.stitch-icon:disabled{opacity:.35;cursor:not-allowed}
    .stitch-preview{min-height:340px;border:1px solid #e1e4ec;border-radius:8px;background:repeating-conic-gradient(#f6f7f9 0 25%,#fff 0 50%) 50%/18px 18px;display:flex;align-items:center;justify-content:center;overflow:auto;padding:14px}.stitch-preview.empty{background:#f6f7f9;color:var(--muted)}.stitch-preview canvas{display:block;max-width:100%;height:auto;box-shadow:0 2px 12px rgba(15,23,42,.12)}.stitch-result-list{display:grid;gap:8px;margin-top:12px}.stitch-result-list button{text-align:left}.stitch-note{margin:8px 0 0;color:var(--muted);font-size:12px;line-height:1.5}.stitch-status{min-height:20px;margin-top:10px;color:var(--muted);font-size:13px}.stitch-status.error{color:#c2410c}.stitch-output-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.stitch-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}.stitch-heading h3{margin:0}.stitch-toggle{margin:0;white-space:nowrap}.stitch-compress-fields{position:relative;margin-top:10px}.stitch-compress-fields.is-locked>*:not(.stitch-compress-lock){opacity:.48;filter:grayscale(.3)}.stitch-compress-lock{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:10px;border:1px solid rgba(100,116,139,.28);border-radius:8px;background:rgba(241,245,249,.84);color:#0f172a;font-size:13px;font-weight:700;text-align:center}.dark .stitch-compress-lock{background:rgba(15,23,42,.66);color:#f8fafc}.stitch-compress-fields.is-editable .stitch-compress-lock{display:none}.stitch-compress-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end}.stitch-scope-row{margin-top:8px}.stitch-scope-row select{width:100%}.stitch-target-hint{margin:8px 0 0;color:var(--muted);font-size:12px;line-height:1.45}.stitch-result-meta{color:var(--muted);font-size:12px}
    @media(max-width:900px){.long-image-tool{grid-template-columns:1fr}.stitch-preview{min-height:260px}.stitch-list{max-height:300px}}
  `;document.head.appendChild(style);
}

function stitchTool(root){
  addStyle();
  root.innerHTML=`<div class="long-image-tool">
    <section class="studio-panel">
      <div class="stitch-section"><label class="drop-zone stitch-drop" id="drop"><span class="drop-icon">＋</span><strong>选择或拖入多张图片</strong><small>支持 JPG、PNG、WebP；图片只在当前浏览器处理</small><input id="files" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div>
      <div class="stitch-section"><h3>图片顺序</h3><div id="list" class="stitch-list"><div class="stitch-note">添加图片后，可直接拖拽排序。</div></div></div>
      <div class="stitch-section"><h3>拼接设置</h3><div class="control-grid"><label>方向<select id="direction"><option value="vertical">纵向拼接</option><option value="horizontal">横向拼接</option></select></label><label id="sizeLabel">统一宽度<input id="size" type="number" min="1" max="12000" placeholder="默认按第一张图片"></label><label>图片间距<input id="gap" type="number" min="0" max="1000" value="0"></label><label>间距与背景色<input id="background" type="color" value="#ffffff"></label></div><p class="stitch-note">所有图片均按统一宽度或高度等比缩放，不会拉伸变形。PNG 可保留透明背景；导出 JPG 时将使用这里的背景色填充透明区域。</p></div>
      <div class="stitch-section"><h3>导出</h3><div class="control-grid"><label>格式<select id="format"><option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option></select></label></div></div>
      <div class="stitch-section"><div class="stitch-heading"><h3>图片压缩</h3><label class="check-row stitch-toggle"><input id="editCompress" type="checkbox" checked> 启用编辑</label></div><div id="compressFields" class="stitch-compress-fields is-locked"><div class="stitch-compress-row"><label>期望文件大小<div class="inline-fields"><input id="target" type="number" min="1"><select id="unit"><option value="1024">KB</option><option value="1048576">MB</option></select></div></label><button id="recommended" type="button" class="secondary">恢复建议值</button></div><label class="stitch-scope-row">目标范围<select id="targetScope"><option value="total">全部分段总大小</option><option value="segment">每个分段文件</option></select></label><p id="targetHint" class="stitch-target-hint"></p><small id="targetToleranceHint"></small><div class="stitch-compress-lock">启用编辑后可设置期望文件大小并进行体积压缩</div></div></div>
      <div class="stitch-section"><div class="actions"><button id="generate" class="primary" disabled>生成长图</button><button id="clear" class="secondary" disabled>清空图片</button></div><div id="status" class="stitch-status">请先添加至少两张图片</div></div>
    </section>
    <section class="studio-panel"><div class="studio-heading"><div><h3>拼接预览</h3><p id="summary">尚未添加图片</p></div></div><div id="preview" class="stitch-preview empty">生成后可预览</div><div id="result" class="stitch-result-list"></div><div id="outputActions" class="stitch-output-actions"></div></section>
  </div>`;
  const q=s=>root.querySelector(s);
  let items=[],dragIndex=null,outputs=[],busy=false,recommendedBytes=0,targetManuallySet=false;
  const clearOutputs=()=>{outputs.forEach(output=>URL.revokeObjectURL(output.url));outputs=[];q('#result').innerHTML='';q('#outputActions').innerHTML=''};
  const setStatus=(text,error=false)=>{q('#status').textContent=text;q('#status').classList.toggle('error',error)};
  const compressionEditing=()=>q('#editCompress').checked;
  const targetBytes=()=>Math.max(1024,(+q('#target').value||1)*(+q('#unit').value||1024));
  const targetScope=()=>q('#targetScope').value;
  const syncCompressionState=()=>{const enabled=compressionEditing();q('#compressFields').classList.toggle('is-editable',enabled);q('#compressFields').classList.toggle('is-locked',!enabled);if(enabled)updateSuggestion()};
  const dimensions=()=>{
    const vertical=q('#direction').value==='vertical',gap=Math.max(0,+q('#gap').value||0);
    const fallback=items[0]&&(vertical?items[0].img.naturalWidth:items[0].img.naturalHeight);
    const requested=Math.max(1,Math.min(MAX_SIDE,+q('#size').value||fallback||1));
    const entries=items.map(item=>{const sourceWidth=item.img.naturalWidth,sourceHeight=item.img.naturalHeight,scale=vertical?requested/sourceWidth:requested/sourceHeight;return{...item,width:Math.max(1,Math.round(sourceWidth*scale)),height:Math.max(1,Math.round(sourceHeight*scale)),x:0,y:0}});
    // The canvas follows the actual rounded content edge, never a nominal target edge.
    const cross=vertical?entries[0].width:entries[0].height;
    let cursor=0;entries.forEach(item=>{if(vertical){item.y=cursor;cursor+=item.height+gap}else{item.x=cursor;cursor+=item.width+gap}});
    const primary=Math.max(1,cursor-gap);return{vertical,entries,width:vertical?cross:primary,height:vertical?primary:cross,gap};
  };
  const renderList=()=>{
    const list=q('#list');if(!items.length){list.innerHTML='<div class="stitch-note">添加图片后，可直接拖拽排序。</div>';return}
    list.innerHTML=items.map((item,index)=>`<article class="stitch-item" draggable="true" data-index="${index}"><img src="${item.url}" alt=""><div class="stitch-file"><b title="${escapeHtml(item.file.name)}">${escapeHtml(item.file.name)}</b><small>${item.img.naturalWidth} × ${item.img.naturalHeight} · ${fmt(item.file.size)}</small></div><div class="stitch-item-actions"><button class="stitch-icon" type="button" data-move="-1" title="上移" ${index?'':'disabled'}>↑</button><button class="stitch-icon" type="button" data-move="1" title="下移" ${index<items.length-1?'':'disabled'}>↓</button><button class="stitch-icon" type="button" data-remove title="移除">×</button></div></article>`).join('');
    list.querySelectorAll('.stitch-item').forEach(el=>{el.addEventListener('dragstart',()=>{dragIndex=+el.dataset.index;el.classList.add('is-dragging')});el.addEventListener('dragend',()=>{dragIndex=null;el.classList.remove('is-dragging')});el.addEventListener('dragover',event=>event.preventDefault());el.addEventListener('drop',event=>{event.preventDefault();const to=+el.dataset.index;if(dragIndex===null||dragIndex===to)return;const [item]=items.splice(dragIndex,1);items.splice(to,0,item);renderAll()})});
    list.querySelectorAll('[data-move]').forEach(button=>button.onclick=()=>{const from=+button.closest('[data-index]').dataset.index,to=from+(+button.dataset.move);[items[from],items[to]]=[items[to],items[from]];renderAll()});
    list.querySelectorAll('[data-remove]').forEach(button=>button.onclick=()=>{items.splice(+button.closest('[data-index]').dataset.index,1);renderAll()});
  };
  const renderAll=()=>{
    clearOutputs();renderList();const enough=items.length>=2;q('#generate').disabled=!enough||busy;q('#clear').disabled=!items.length;
    if(!items.length){q('#summary').textContent='尚未添加图片';q('#preview').className='stitch-preview empty';q('#preview').textContent='生成后可预览';setStatus('请先添加至少两张图片');return}
    const d=dimensions(),pixels=d.width*d.height,segment=d.width>MAX_SIDE||d.height>MAX_SIDE||pixels>MAX_PIXELS;q('#summary').textContent=`${items.length} 张 · ${d.width} × ${d.height} · 原始画布约 ${fmt(pixels*4)} 内存${segment?' · 将自动分段导出':''}`;q('#preview').className='stitch-preview empty';q('#preview').textContent='参数已更新，点击生成长图';if(compressionEditing())updateSuggestion();setStatus(enough?(segment?'尺寸较大，将自动分段导出 ZIP':'参数已就绪，点击生成长图'):'至少添加两张图片');
  };
  const estimatedTargetBytes=(d,type)=>{const megapixels=Math.max(.1,d.width*d.height/1e6),bytesPerMegapixel=type==='image/png'?900*1024:type==='image/webp'?220*1024:300*1024;return Math.max(100*1024,Math.round(megapixels*bytesPerMegapixel))};
  const updateSuggestion=()=>{if(!items.length)return;const d=dimensions(),segments=buildSegments(d),totalEstimate=estimatedTargetBytes(d,q('#format').value),scope=targetScope();recommendedBytes=scope==='segment'&&segments.length>1?Math.max(1024,Math.round(totalEstimate/segments.length)):totalEstimate;if(!targetManuallySet)setTargetInput(root,recommendedBytes);const target=targetBytes(),scopeText=segments.length>1?(scope==='total'?'全部分段合计':'每个分段文件'):'导出文件',basis=scope==='segment'&&segments.length>1?`总建议 ${fmt(totalEstimate)}，按平均每段估算`:`按最终 ${d.width} × ${d.height} 像素和 ${q('#format').value.replace('image/','').toUpperCase()} 格式估算`;q('#targetHint').textContent=`建议目标：${fmt(recommendedBytes)}（${scopeText}）。${basis}。${targetManuallySet?'当前已保留你的手动目标；点击“恢复建议值”可重新估算。':'会随尺寸、格式和分段数更新。'}`;q('#targetToleranceHint').textContent=segments.length>1&&scope==='total'?'每段按像素占比分配目标，并分别使用自适应误差（目标的 8%，最低 10 KB、最高 200 KB）。':`压缩结果将控制在目标文件大小 ±${fmt(targetTolerance(target))} 范围内。`};
  const addFiles=async files=>{
    const accepted=[...files].filter(file=>/^image\/(jpeg|png|webp)$/.test(file.type));if(!accepted.length){setStatus('请选择 JPG、PNG 或 WebP 图片',true);return}
    const available=Math.max(0,80-items.length),selected=accepted.slice(0,available);if(!selected.length){setStatus('最多可拼接 80 张图片',true);return}
    setStatus(`正在读取 ${selected.length} 张图片…`);const loaded=await Promise.allSettled(selected.map(async file=>({file,img:await load(file),url:URL.createObjectURL(file)})));const failed=loaded.filter(result=>result.status==='rejected').length;items.push(...loaded.filter(result=>result.status==='fulfilled').map(result=>result.value));q('#files').value='';renderAll();if(failed)setStatus(`${failed} 张图片无法读取，已跳过`,true);else if(accepted.length>selected.length)setStatus('最多可拼接 80 张图片，超出的图片未加入',true);
  };
  const drawPreview=d=>{const scale=Math.min(1,760/Math.max(d.width,d.height));const c=canvas(Math.max(1,d.width*scale),Math.max(1,d.height*scale)),ctx=c.getContext('2d');if(q('#format').value!=='image/png'){ctx.fillStyle=q('#background').value;ctx.fillRect(0,0,c.width,c.height)}ctx.scale(scale,scale);d.entries.forEach(item=>ctx.drawImage(item.img,item.x,item.y,item.width,item.height));q('#preview').className='stitch-preview';q('#preview').innerHTML='';q('#preview').append(c)};
  const buildSegments=d=>{
    const primary=d.vertical?d.height:d.width,cross=d.vertical?d.width:d.height,limit=Math.max(1,Math.min(MAX_SIDE,Math.floor(MAX_PIXELS/cross))),segments=[];
    for(let start=0;start<primary;start+=limit)segments.push({start,size:Math.min(limit,primary-start)});return segments;
  };
  const allocateSegmentTargets=(segments,d,total,scope)=>{if(scope==='segment'||segments.length===1)return segments.map(segment=>({...segment,target:total}));const cross=d.vertical?d.width:d.height,totalPixels=cross*(d.vertical?d.height:d.width);return segments.map(segment=>({...segment,target:Math.max(1,Math.round(total*(cross*segment.size)/totalPixels))}))};
  const generate=async()=>{
    if(items.length<2||busy)return;busy=true;clearOutputs();q('#generate').disabled=true;try{
      const d=dimensions(),cross=d.vertical?d.width:d.height;if(cross>MAX_SIDE||cross>MAX_PIXELS)throw new Error(`拼接边为 ${cross}px，超出浏览器安全范围；请调小统一${d.vertical?'宽度':'高度'}`);drawPreview(d);const type=q('#format').value,compress=compressionEditing(),target=targetBytes(),scope=targetScope(),segments=allocateSegmentTargets(buildSegments(d),d,target,scope),base=`拼长图-${new Date().toISOString().slice(0,16).replace(/[-:T]/g,'')}`,ext=type==='image/jpeg'?'jpg':type==='image/webp'?'webp':'png';
      for(let index=0;index<segments.length;index++){
        const segment=segments[index],segmentTarget=segment.target,w=d.vertical?d.width:segment.size,h=d.vertical?segment.size:d.height,c=canvas(w,h),ctx=c.getContext('2d');if(type!=='image/png'){ctx.fillStyle=q('#background').value;ctx.fillRect(0,0,w,h)}if(d.vertical)ctx.translate(0,-segment.start);else ctx.translate(-segment.start,0);d.entries.forEach(item=>ctx.drawImage(item.img,item.x,item.y,item.width,item.height));setStatus(compress?`正在压缩第 ${index+1}/${segments.length} 张…`:`正在生成第 ${index+1}/${segments.length} 张…`);const result=compress?(type==='image/jpeg'?await encodeJpegTarget(c,segmentTarget,message=>setStatus(`${message} · 第 ${index+1}/${segments.length}`)):type==='image/png'?await encodePngTarget(c,segmentTarget,message=>setStatus(`${message} · 第 ${index+1}/${segments.length}`)):await encodeWebpTarget(c,segmentTarget,message=>setStatus(`${message} · 第 ${index+1}/${segments.length}`))):type==='image/jpeg'?{blob:await mozjpeg(c,98),label:'MozJPEG 98%',fits:false}:type==='image/webp'?{blob:await encode(c,type,.92),label:'WebP 92%',fits:false}:{blob:await encode(c,type),label:'PNG 原始质量',fits:false};const name=segments.length===1?`${base}.${ext}`:`${base}-${String(index+1).padStart(2,'0')}.${ext}`;outputs.push({name,blob:result.blob,url:URL.createObjectURL(result.blob),label:result.label,target:segmentTarget,compress,lossless:result.lossless,tolerance:result.tolerance});await new Promise(requestAnimationFrame);
      }
      const totalSize=outputs.reduce((sum,output)=>sum+output.blob.size,0),allocatedTarget=outputs.reduce((sum,output)=>sum+output.target,0),totalMeta=outputs.length>1&&compress?`<p class="stitch-note">分段合计：${fmt(totalSize)} · ${scope==='total'?'总目标':'每段目标合计'} ${fmt(scope==='total'?target:allocatedTarget)} · 差值 ${totalSize-(scope==='total'?target:allocatedTarget)>=0?'+':''}${fmt(Math.abs(totalSize-(scope==='total'?target:allocatedTarget)))}</p>`:'';q('#result').innerHTML=totalMeta+outputs.map((output,index)=>{const delta=output.blob.size-output.target,status=!output.compress?'未启用体积压缩':output.tolerance?'误差在自适应范围内，已通过':output.lossless?(output.blob.size<=output.target?'PNG 无损优化，已小于目标':'PNG 仅无损优化，未达到目标；改用 WebP/JPG 可继续压缩'):output.blob.size<=output.target?'已低于目标，受质量档位限制':'最低质量仍高于目标';return`<button class="secondary" type="button" data-output="${index}">下载 ${escapeHtml(output.name)} · ${fmt(output.blob.size)}<span class="stitch-result-meta">${escapeHtml(output.label)} · ${status}${output.compress?` · 目标 ${fmt(output.target)}，差值 ${delta>=0?'+':''}${fmt(Math.abs(delta))}`:''}</span></button>`}).join('');q('#result').querySelectorAll('[data-output]').forEach(button=>button.onclick=()=>{const output=outputs[+button.dataset.output];download(output.name,output.blob)});
      if(outputs.length>1&&typeof zipStore==='function'){const zip=zipStore(await Promise.all(outputs.map(async output=>({name:output.name,data:new Uint8Array(await output.blob.arrayBuffer())}))));const button=document.createElement('button');button.className='primary';button.type='button';button.textContent='下载全部分段（ZIP）';button.onclick=()=>download(`${base}.zip`,zip);q('#outputActions').append(button)}
      setStatus(outputs.length===1?'生成完成，可下载结果':'生成完成，长图已按尺寸自动分段');
    }catch(error){setStatus(error.message||'生成失败，请缩小尺寸后重试',true)}finally{busy=false;q('#generate').disabled=items.length<2}
  };
  q('#files').onchange=event=>addFiles(event.target.files);const drop=q('#drop');['dragenter','dragover'].forEach(type=>drop.addEventListener(type,event=>{event.preventDefault();drop.classList.add('is-dragover')}));['dragleave','drop'].forEach(type=>drop.addEventListener(type,event=>{event.preventDefault();drop.classList.remove('is-dragover')}));drop.addEventListener('drop',event=>addFiles(event.dataTransfer.files));
  q('#clear').onclick=()=>{items.forEach(item=>URL.revokeObjectURL(item.url));items=[];renderAll()};q('#generate').onclick=generate;
  q('#editCompress').onchange=()=>{syncCompressionState();renderAll()};q('#target').oninput=()=>{targetManuallySet=true;updateSuggestion()};q('#unit').onchange=()=>{targetManuallySet=true;updateSuggestion()};q('#targetScope').onchange=()=>{targetManuallySet=false;updateSuggestion()};q('#recommended').onclick=()=>{if(recommendedBytes){targetManuallySet=false;setTargetInput(root,recommendedBytes);updateSuggestion()}};
  ['direction','size','gap','background','format'].forEach(id=>q(`#${id}`).addEventListener(id==='size'||id==='gap'?'input':'change',()=>{q('#sizeLabel').firstChild.textContent=q('#direction').value==='vertical'?'统一宽度':'统一高度';renderAll()}));
  syncCompressionState();renderAll();
}

X('long-image-stitch','图片工具','▤','拼长图','多张图片自由排序，纵向或横向拼接成长图','拼长图 长图 拼接 图片合并 图片拼图 screenshot stitch image merge',stitchTool);
})();

;
/* vps-carpool-calculators.js */
(()=>{
'use strict';

const DAY=86400000;
const today=()=>new Date().toISOString().slice(0,10);
const addDays=(date,days)=>{const value=new Date(`${date}T00:00:00`);value.setDate(value.getDate()+days);return value.toISOString().slice(0,10)};
const addMonths=(date,months)=>{const value=new Date(`${date}T00:00:00`),day=value.getDate();value.setDate(1);value.setMonth(value.getMonth()+months);value.setDate(Math.min(day,new Date(value.getFullYear(),value.getMonth()+1,0).getDate()));return value.toISOString().slice(0,10)};
const amount=(value,currency)=>`${({CNY:'¥',USD:'$',CAD:'CA$',EUR:'€',GBP:'£',JPY:'¥'}[currency]||'')}${Number.isFinite(value)?value.toLocaleString('zh-CN',{maximumFractionDigits:2,minimumFractionDigits:2}):'0.00'}`;
const daysBetween=(from,to)=>Math.max(0,Math.ceil((new Date(`${to}T00:00:00`)-new Date(`${from}T00:00:00`))/DAY));
const periodOptions=(includeLong=false)=>`<option value="30">月付（30 天）</option><option value="90">季付（90 天）</option><option value="180">半年付（180 天）</option><option value="365" selected>年付（365 天）</option>${includeLong?'<option value="730">两年付（730 天）</option><option value="1095">三年付（1095 天）</option>':''}`;
const currencyOptions=()=>'<option value="CNY">CNY</option><option value="USD">USD</option><option value="CAD">CAD</option><option value="EUR">EUR</option><option value="GBP">GBP</option><option value="JPY">JPY</option>';

function calculatorStyle(){
  if(document.querySelector('#valueCalculatorStyle'))return;
  const style=document.createElement('style');style.id='valueCalculatorStyle';style.textContent=`
    .value-calculator{display:grid;grid-template-columns:minmax(0,420px) minmax(0,1fr);gap:18px;align-items:start;min-width:0}.value-calculator .studio-panel{min-width:0}.value-calculator .calculator-section{padding:14px 0;border-top:1px solid #e7e8ef}.value-calculator .calculator-section:first-child{border-top:0;padding-top:0}.value-calculator h3{margin:0 0 10px;font-size:15px}.value-calculator .control-grid{grid-template-columns:repeat(2,minmax(0,1fr));min-width:0}.value-calculator .control-grid label,.value-calculator .inline-fields{min-width:0}.value-calculator .inline-fields{grid-template-columns:minmax(0,1fr) 82px;gap:8px;margin-top:0}.value-calculator input,.value-calculator select{min-width:0}.value-calculator .inline-fields select{width:82px;min-width:0;padding-left:8px;padding-right:8px}.calc-summary{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.calc-summary article{padding:13px;border:1px solid #e1e4ec;border-radius:8px;background:var(--panel,#fff)}.calc-summary span{display:block;color:var(--muted);font-size:12px}.calc-summary strong{display:block;margin-top:5px;font-size:20px;overflow-wrap:anywhere}.calc-summary article.emphasis{border-color:rgba(255,111,145,.45);background:rgba(255,111,145,.08)}.calc-summary article.wide{grid-column:1/-1}.calc-detail{display:grid;gap:7px;margin-top:14px;color:var(--muted);font-size:13px}.calc-detail b{color:var(--text)}.calc-preview{white-space:pre-wrap;min-height:180px;line-height:1.65}.calc-note{margin:10px 0 0;color:var(--muted);font-size:12px;line-height:1.5}.calc-warning{color:#c2410c}.calc-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}@media(max-width:900px){.value-calculator{grid-template-columns:1fr}.value-calculator .control-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:560px){.value-calculator .control-grid,.calc-summary{grid-template-columns:1fr}.calc-summary article.wide{grid-column:auto}.value-calculator .inline-fields{grid-template-columns:minmax(0,1fr) 96px}.value-calculator .inline-fields select{width:96px}}
  `;document.head.appendChild(style);
}

function vpsCalculator(root){
  calculatorStyle();const start=today(),expiry=addDays(start,365);
  root.innerHTML=`<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>续费与有效期</h3><div class="control-grid"><label>续费价格<div class="inline-fields"><input id="renewal" type="number" min="0" step="0.01" value="50"><select id="currency">${currencyOptions()}</select></div></label><label>计费周期<select id="cycle">${periodOptions()}</select></label><label>当前周期开始<input id="start" type="date" value="${start}"></label><label>到期时间<input id="expiry" type="date" value="${expiry}"></label><label>过户费方式<select id="transferMode"><option value="fixed">固定金额</option><option value="percentage">按剩余价值比例</option></select></label><label id="transferLabel">过户费（PUSH）<input id="transfer" type="number" min="0" step="0.01" value="0"></label><label>明盘价格（选填）<input id="listed" type="number" min="0" step="0.01" placeholder="用于计算溢价"></label></div></div><div class="calculator-section"><h3>VPS 配置（选填）</h3><div class="control-grid"><label>商家<input id="provider" placeholder="如 RackNerd、BuyVM"></label><label>型号<input id="plan" placeholder="如 DC2、KVM"></label><label>CPU（核）<input id="cpu" type="number" min="0" step="0.1"></label><label>内存（GB）<input id="memory" type="number" min="0" step="0.1"></label><label>硬盘（GB）<input id="disk" type="number" min="0" step="1"></label><label>流量 / 带宽<input id="network" placeholder="如 1TB / 1Gbps"></label></div></div><div class="calculator-section"><div class="actions"><button id="copy" class="secondary" type="button">复制出售信息</button></div><p class="calc-note">按今天到到期日的剩余天数折算。实际成交价格还受线路、地区、配置和市场供需影响。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>剩余价值</h3><p id="subtitle">填写信息后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q=s=>root.querySelector(s),value=id=>Math.max(0,Number(q(id).value)||0),currency=()=>q('#currency').value;
  const run=()=>{const cycle=Math.max(1,value('#cycle')),renewal=value('#renewal'),rawTransfer=value('#transfer'),remaining=daysBetween(today(),q('#expiry').value),remainingValue=renewal*remaining/cycle,transferMode=q('#transferMode').value,transfer=transferMode==='percentage'?remainingValue*rawTransfer/100:rawTransfer,transferText=transferMode==='percentage'?`${rawTransfer.toFixed(2)}%（${amount(transfer,currency())}）`:amount(transfer,currency()),suggested=remainingValue+transfer,listed=q('#listed').value===''?null:value('#listed'),premium=listed===null?null:listed-suggested,config=[q('#provider').value&&`商家：${q('#provider').value}`,q('#plan').value&&`型号：${q('#plan').value}`,value('#cpu')&&`CPU：${value('#cpu')} 核`,value('#memory')&&`内存：${value('#memory')} GB`,value('#disk')&&`硬盘：${value('#disk')} GB`,q('#network').value&&`流量 / 带宽：${q('#network').value}`].filter(Boolean),text=`【出】${q('#provider').value||'VPS'}${q('#plan').value?` ${q('#plan').value}`:''}\n\n${config.length?`机器配置：\n${config.map(item=>`- ${item}`).join('\n')}\n\n`:''}计费信息：\n- 续费价格：${amount(renewal,currency())} / ${q('#cycle').selectedOptions[0].text}\n- 到期时间：${q('#expiry').value||'未填写'}\n- 剩余天数：${remaining} 天\n- 每日成本：${amount(renewal/cycle,currency())}\n\n价值计算：\n- 剩余价值：${amount(remainingValue,currency())}\n- 过户费：${transferText}\n- 建议售价：${amount(suggested,currency())}${listed===null?'':`\n- 当前明盘：${amount(listed,currency())}（较建议价${premium>=0?'高':'低'} ${amount(Math.abs(premium),currency())}）`}\n\n本计算仅供参考，实际成交价以双方协商为准。`;
    q('#subtitle').textContent=`按 ${today()} 至 ${q('#expiry').value||'未填写到期日'} 计算`;
    q('#summary').innerHTML=`<article><span>剩余天数</span><strong>${remaining} 天</strong></article><article><span>每日成本</span><strong>${amount(renewal/cycle,currency())}</strong></article><article class="emphasis"><span>剩余价值</span><strong>${amount(remainingValue,currency())}</strong></article><article class="emphasis"><span>建议售价（含过户费）</span><strong>${amount(suggested,currency())}</strong></article>${listed===null?'':`<article class="wide"><span>明盘相对建议价</span><strong class="${premium>0?'calc-warning':''}">${premium>=0?'溢价':'低于'} ${amount(Math.abs(premium),currency())}</strong></article>`}`;
    q('#detail').innerHTML=`<span><b>折算规则：</b>${amount(renewal,currency())} × ${remaining} / ${cycle} 天</span><span><b>过户费：</b>${transferMode==='percentage'?`剩余价值 × ${rawTransfer.toFixed(2)}%`:'固定金额'} = ${amount(transfer,currency())}</span>`;q('#preview').textContent=text;return text};
  const syncTransferLabel=()=>{const proportional=q('#transferMode').value==='percentage';q('#transferLabel').firstChild.textContent=proportional?'过户费比例（%）':'过户费（PUSH）';q('#transfer').step=proportional?'0.1':'0.01';q('#transfer').placeholder=proportional?'如 5':'如 35'};
  root.querySelectorAll('input,select').forEach(input=>input.addEventListener('input',run));q('#transferMode').onchange=()=>{syncTransferLabel();run()};q('#copy').onclick=()=>copy(run());syncTransferLabel();run();
}

function carpoolCalculator(root){
  calculatorStyle();root.innerHTML=`<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>拼车成本</h3><div class="control-grid"><label>平台 / 服务名称<input id="service" placeholder="如 Netflix、RackNerd DC2"></label><label>总包价格<div class="inline-fields"><input id="total" type="number" min="0" step="0.01" value="100"><select id="currency">${currencyOptions()}</select></div></label><label>总包周期<select id="packageCycle">${periodOptions(true)}</select></label><label>总车位数<input id="seats" type="number" min="1" max="1000" value="5"></label><label>乘客付费周期<select id="passengerCycle">${periodOptions()}</select></label><label>平台 / 收款手续费（%）<input id="fee" type="number" min="0" max="99" step="0.1" value="5"></label></div><div class="check-row"><label><input id="ownerUses" type="checkbox" checked> 车主自用</label><label><input id="ownerFree" type="checkbox" checked> 车主免单</label></div></div><div class="calculator-section"><h3>招募信息（选填）</h3><div class="control-grid"><label>资源配额<input id="quota" placeholder="如 2TB 流量 / 1Gbps"></label><label>备注<input id="note" placeholder="如 长期稳定，按月续费"></label></div><div class="actions"><button id="copy" class="secondary" type="button">复制招募文案</button></div><p class="calc-note">建议售价按成本分摊后加上手续费反推；利润为一个总包周期内预计收款减去总包成本。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>拼车 / 合租结果</h3><p id="subtitle">填写信息后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q=s=>root.querySelector(s),number=id=>Math.max(0,Number(q(id).value)||0),currency=()=>q('#currency').value;
  const run=()=>{const total=number('#total'),packageDays=Math.max(1,number('#packageCycle')),passengerDays=Math.max(1,number('#passengerCycle')),seats=Math.max(1,Math.floor(number('#seats'))),ownerUses=q('#ownerUses').checked,ownerFree=q('#ownerFree').checked,fee=Math.min(.99,number('#fee')/100),payingSeats=Math.max(1,seats-(ownerUses&&ownerFree?1:0)),basePerPassenger=total/packageDays*passengerDays/payingSeats,sellPrice=basePerPassenger/(1-fee),cycles=packageDays/passengerDays,revenue=sellPrice*payingSeats*cycles,profit=revenue-total,annualProfit=profit*365/packageDays,available=seats-(ownerUses?1:0),service=q('#service').value||'服务',text=`【车找人】${service} | [缺 ${available} 人] | ${q('#passengerCycle').selectedOptions[0].text} ${amount(sellPrice,currency())}\n\n费用详情：\n- 上车价：${amount(sellPrice,currency())} / ${q('#passengerCycle').selectedOptions[0].text}\n- 成本分摊：${amount(basePerPassenger,currency())} / 人\n- 手续费：${(fee*100).toFixed(1)}%\n- 车位：${seats} 人车，余 ${available} 位${ownerUses?'（车主自用）':''}\n${q('#quota').value?`- 资源配额：${q('#quota').value}\n`:''}\n说明：\n${ownerFree?'✅ 车主免单，乘客分摊总成本\n':''}${q('#note').value?`✅ ${q('#note').value}`:'✅ 按期收款，使用规则请上车前确认'}\n\n本计算仅供参考，实际收费与退款规则请双方确认。`;
    q('#subtitle').textContent=`实际付费人数 ${payingSeats} 人 · 一个总包周期约收 ${cycles.toFixed(2)} 次`;
    q('#summary').innerHTML=`<article class="emphasis"><span>建议售价 / 人 / 周期</span><strong>${amount(sellPrice,currency())}</strong></article><article><span>每人分摊成本</span><strong>${amount(basePerPassenger,currency())}</strong></article><article><span>首期垫付资金</span><strong>${amount(total,currency())}</strong></article><article class="${profit<0?'':'emphasis'}"><span>每总包周期利润</span><strong class="${profit<0?'calc-warning':''}">${profit>=0?'+':''}${amount(profit,currency())}</strong></article><article class="wide"><span>预计年化利润</span><strong class="${annualProfit<0?'calc-warning':''}">${annualProfit>=0?'+':''}${amount(annualProfit,currency())}</strong></article>`;
    q('#detail').innerHTML=`<span><b>实际付费人数：</b>${payingSeats} 人${ownerUses&&ownerFree?'（已扣除车主免单席位）':''}</span><span><b>定价规则：</b>${amount(basePerPassenger,currency())} ÷ (1 - ${(fee*100).toFixed(1)}%) = ${amount(sellPrice,currency())}</span>${profit<0?'<span class="calc-warning">当前周期与手续费设置下预计亏损，请调整价格或车位数。</span>':''}`;q('#preview').textContent=text;return text};
  root.querySelectorAll('input,select').forEach(input=>input.addEventListener('input',run));q('#copy').onclick=()=>copy(run());run();
}

function fareTopUpCalculator(root){
  calculatorStyle();const periodStart=today(),nextBilling=addMonths(periodStart,1);
  root.innerHTML=`<div class="value-calculator"><section class="studio-panel"><div class="calculator-section"><h3>档位与账期</h3><div class="control-grid"><label>租客名称（选填）<input id="tenant" placeholder="如 小明"></label><label>币种<select id="currency">${currencyOptions()}</select></label><label>原档位 / 本期价格<input id="oldPrice" type="number" min="0" step="0.01" value="138"></label><label>升级后档位 / 本期价格<input id="newPrice" type="number" min="0" step="0.01" value="275"></label><label>下期标准应收<input id="nextPrice" type="number" min="0" step="0.01" value="275"></label><label>本期开始日<input id="periodStart" type="date" value="${periodStart}"></label><label>下次固定收款日<input id="nextBilling" type="date" value="${nextBilling}"></label><label>升级生效日<input id="upgradeDate" type="date" value="${periodStart}"></label><label>已收升级款<input id="received" type="number" min="0" step="0.01" placeholder="未收可留空"></label></div></div><div class="calculator-section"><div class="actions"><button id="copy" class="secondary" type="button">复制结算通知</button></div><p class="calc-note">本期补差按本期档位价的实际天数计算；下次收款按“下期标准应收”扣除抵扣。升级生效日计入新档位，下次收款日不计入本期剩余天数。</p></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>补差与下期应收</h3><p id="subtitle">填写账期后自动计算</p></div></div><div id="summary" class="calc-summary"></div><div id="detail" class="calc-detail"></div><pre id="preview" class="panel output calc-preview"></pre></section></div>`;
  const q=s=>root.querySelector(s),number=id=>Math.max(0,Number(q(id).value)||0),currency=()=>q('#currency').value;
  const run=()=>{const oldPrice=number('#oldPrice'),newPrice=number('#newPrice'),nextPrice=number('#nextPrice'),start=q('#periodStart').value,next=q('#nextBilling').value,upgrade=q('#upgradeDate').value,periodDays=daysBetween(start,next),remainingDays=daysBetween(upgrade,next),difference=Math.max(0,newPrice-oldPrice),topUp=periodDays?difference*remainingDays/periodDays:0,hasReceived=q('#received').value!=='',received=hasReceived?number('#received'):0,balance=received-topUp,nextCharge=Math.max(0,nextPrice-balance),carry=Math.max(0,balance-nextPrice),tenant=q('#tenant').value.trim(),invalid=!start||!next||!upgrade||periodDays<=0||upgrade<start||upgrade>=next,settlement=invalid?'请确认账期：升级生效日必须在本期开始日与下次收款日之间。':hasReceived?balance>=0?`已收款 ${amount(received,currency())}，本期应补 ${amount(topUp,currency())}，多收 ${amount(balance,currency())} 将抵扣下期。`:`已收款 ${amount(received,currency())}，本期仍差 ${amount(Math.abs(balance),currency())}。`:`本期升级应补 ${amount(topUp,currency())}。`,notice=`${tenant?`${tenant}，`:''}你的档位已从 ${amount(oldPrice,currency())} 升级至 ${amount(newPrice,currency())}。\n\n本期账期：${start} 至 ${next}（共 ${periodDays} 天）\n升级生效：${upgrade}，剩余 ${remainingDays} 天\n本期档位差：${amount(difference,currency())}\n本期应补：${amount(topUp,currency())}${hasReceived?`\n已收升级款：${amount(received,currency())}${balance>=0?`\n下期抵扣：${amount(balance,currency())}\n下期标准应收：${amount(nextPrice,currency())}\n下次 ${next} 应收：${amount(nextCharge,currency())}${carry?`\n结转余额：${amount(carry,currency())}`:''}`:`\n本期仍需补：${amount(Math.abs(balance),currency())}\n下期标准应收：${amount(nextPrice,currency())}`}`:''}\n\n以上按本期实际天数折算。`;
    q('#subtitle').textContent=invalid?'账期日期需要调整':`本期 ${periodDays} 天 · 升级后剩余 ${remainingDays} 天`;
    q('#summary').innerHTML=invalid?`<article class="wide"><span>无法计算</span><strong class="calc-warning">请检查账期与升级日期</strong></article>`:`<article><span>本期应补</span><strong>${amount(topUp,currency())}</strong></article><article><span>下次收款日</span><strong>${next}</strong></article><article class="emphasis"><span>${hasReceived?'下期抵扣':'升级时应收'}</span><strong>${hasReceived?amount(Math.max(0,balance),currency()):amount(topUp,currency())}</strong></article><article class="emphasis"><span>下次应收</span><strong>${amount(nextCharge,currency())}</strong></article>${carry?`<article class="wide"><span>下期扣完后的结转余额</span><strong>${amount(carry,currency())}</strong></article>`:''}`;
    q('#detail').innerHTML=invalid?`<span class="calc-warning">${settlement}</span>`:`<span><b>补差规则：</b>(${amount(newPrice,currency())} - ${amount(oldPrice,currency())}) × ${remainingDays} / ${periodDays} 天 = ${amount(topUp,currency())}</span><span><b>下期结算：</b>${amount(nextPrice,currency())} - 下期抵扣 = ${amount(nextCharge,currency())}</span><span><b>结算结果：</b>${settlement}</span>`;q('#preview').textContent=invalid?settlement:notice;return invalid?settlement:notice};
  root.querySelectorAll('input,select').forEach(input=>input.addEventListener('input',run));q('#copy').onclick=()=>copy(run());run();
}

X('vps-value','服务器工具','VPS','VPS 剩余价值','按有效期、续费价格与过户费计算建议转让价','vps 剩余价值 转让价 push 过户费 续费',vpsCalculator);
X('carpool-share','服务器工具','拼','拼车合租计算','计算拼车合租建议收费、回本与周期利润','拼车 合租 车位 分摊 收费 利润 netflix vps',carpoolCalculator);
X('fare-top-up','服务器工具','补','车费补差','计算档位升级补差、下期抵扣与固定收款金额','车费补差 升级 补差价 下期抵扣 固定收款日 拼车 合租',fareTopUpCalculator);
})();

;
/* image-target-workbench.js */
(()=>{
'use strict';
const tool=tools.find(t=>t.id==='image-workbench');
if(!tool)return;
const fmt=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
const safe=n=>(n||'image').replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]+/g,'-');
const extOf=f=>{const e=(f?.name?.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();return e==='jpeg'?'jpg':e||'png'};
const mimeOf=f=>f?.type==='image/jpeg'?'image/jpeg':'image/png';
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('图片导出失败')),t,q));
const load=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('图片读取失败'))};i.src=u});
let jpegMod,oxipngMod;
async function oxipng(blob,level=3){
  oxipngMod ||= import('./vendor/oxipng/index.js?v=20260804-2');
  const m=await oxipngMod;
  const out=await m.optimizePngBuffer(await blob.arrayBuffer(),{level,interlace:false,optimiseAlpha:false});
  return new Blob([out],{type:'image/png'});
}
async function mozjpegAt(canvas,quality){
  jpegMod ||= import('./vendor/jsquash-browser/jpeg.js?v=3');
  const m=await jpegMod;
  const data=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height);
  const out=await m.default(data,{quality:Math.max(1,Math.min(100,Math.round(quality))),progressive:true,optimize_coding:true,quant_table:3,trellis_multipass:true,trellis_opt_zero:true,trellis_opt_table:true,trellis_loops:2,auto_subsample:true});
  return new Blob([out],{type:'image/jpeg'});
}
const TARGET_TOLERANCE=200*1024;
const withinTarget=(size,target)=>Math.abs(size-target)<=TARGET_TOLERANCE;
function suggestBytes(width,height,type,original){
  const mp=Math.max(.1,width*height/1e6);
  let kb;
  if(type==='image/jpeg'){
    kb=mp<=.5?120:mp<=1?180:mp<=2?280:mp<=4?450:mp<=8?750:mp<=12?1050:mp<=20?1500:2100;
  }else{
    kb=mp<=.5?180:mp<=1?280:mp<=2?450:mp<=4?700:mp<=8?1100:mp<=12?1550:mp<=20?2200:3000;
  }
  const suggested=Math.max(50*1024,Math.min(kb*1024,Math.round(original*.65)));
  return Math.min(original,suggested);
}
function quantizedCanvas(source,levels){
  if(levels>=256)return source;
  const c=cv(source.width,source.height),x=c.getContext('2d',{willReadFrequently:true});
  x.drawImage(source,0,0);
  const d=x.getImageData(0,0,c.width,c.height),a=d.data,scale=(levels-1)/255;
  for(let i=0;i<a.length;i+=4){
    a[i]=Math.round(a[i]*scale)/scale;
    a[i+1]=Math.round(a[i+1]*scale)/scale;
    a[i+2]=Math.round(a[i+2]*scale)/scale;
  }
  x.putImageData(d,0,0);
  return c;
}
async function encodeJpegTarget(canvas,target,onProgress){
  const cache=new Map();
  const at=async q=>{q=Math.max(1,Math.min(98,Math.round(q)));if(cache.has(q))return cache.get(q);const b=await mozjpegAt(canvas,q);cache.set(q,b);onProgress?.(`正在试算 JPG 质量 ${q}% · ${fmt(b.size)}`);return b};
  const samples=[];
  const record=async q=>{const b=await at(q);const item={q,size:b.size,blob:b};if(!samples.some(x=>x.q===q))samples.push(item);return item};
  const best=()=>samples.reduce((a,b)=>!a||Math.abs(a.size-target)>Math.abs(b.size-target)?b:a,null);
  const pass=item=>withinTarget(item.size,target);
  const probe=async q=>{const item=await record(q);return pass(item)?item:null};
  let hit=await probe(75);if(hit)return{blob:hit.blob,label:'MozJPEG 75%',quality:75,fits:true,tolerance:true};
  const high=await record(98);if(pass(high))return{blob:high.blob,label:'MozJPEG 98%',quality:98,fits:true,tolerance:true};
  const low=await record(1);if(pass(low))return{blob:low.blob,label:'MozJPEG 1%',quality:1,fits:true,tolerance:true};
  let lo=1,hi=98;
  for(let i=0;i<6&&lo<hi;i++){
    const ordered=[...samples].sort((a,b)=>a.q-b.q),a=ordered[0],b=ordered.at(-1);let q=b.size!==a.size?Math.round(a.q+(target-a.size)*(b.q-a.q)/(b.size-a.size)):Math.round((lo+hi)/2);q=Math.max(lo+1,Math.min(hi-1,q));if(samples.some(x=>x.q===q))q=Math.round((lo+hi)/2);const item=await record(q);if(pass(item))return{blob:item.blob,label:`MozJPEG ${q}%`,quality:q,fits:true,tolerance:true};if(item.size>target)hi=q-1;else lo=q+1;
  }
  const item=best();return{blob:item.blob,label:`MozJPEG ${item.q}%`,quality:item.q,fits:item.size<=target,tolerance:withinTarget(item.size,target)};
}
async function encodePngTarget(canvas,target,onProgress){
  const cache=new Map();
  const ensureBlob=result=>{const blob=result?.blob??result;if(!(blob instanceof Blob))throw new TypeError(`PNG 编码结果不是 Blob: ${Object.prototype.toString.call(blob)}`);return blob};
  const at=async levels=>{
    levels=Math.max(2,Math.min(256,Math.round(levels)));
    if(cache.has(levels))return cache.get(levels);
    const qc=quantizedCanvas(canvas,levels),raw=await toBlob(qc,'image/png'),optimized=await oxipng(raw,3),b=optimized.size<raw.size?optimized:raw;
    cache.set(levels,b);onProgress?.(`正在试算 PNG ${levels} 级颜色精度 · ${fmt(b.size)}`);return b;
  };
  const samples=[];
  const record=async levels=>{const b=await at(levels);samples.push({levels,size:b.size,blob:b});return samples.at(-1)};
  const bestOf=()=>samples.reduce((best,item)=>!best||Math.abs(item.size-target)<Math.abs(best.size-target)?item:best,null);
  const nextProbe=(lo,hi)=>{
    const used=new Set(samples.map(item=>item.levels));
    const midpoint=()=>{for(let distance=0;distance<=hi-lo;distance++){const a=Math.floor((lo+hi)/2)-distance,b=Math.floor((lo+hi)/2)+distance;if(a>lo&&a<hi&&!used.has(a))return a;if(b>lo&&b<hi&&!used.has(b))return b}return Math.max(lo+1,Math.min(hi-1,Math.floor((lo+hi)/2)))};
    const ordered=samples.slice(-2);
    if(ordered.length===2){
      const [a,b]=ordered[0].levels<ordered[1].levels?ordered:[ordered[1],ordered[0]];
      if(b.size!==a.size){
        const predicted=a.levels+(target-a.size)*(b.levels-a.levels)/(b.size-a.size),candidate=Math.round(predicted);
        if(Number.isFinite(candidate)&&candidate>lo&&candidate<hi&&!used.has(candidate))return candidate;
      }
    }
    return midpoint();
  };
  const full=await record(256);
  if(withinTarget(full.size,target))return{blob:ensureBlob(full),label:'PNG 高保真 + OxiPNG',levels:256,fits:true,tolerance:true};
  const minimum=await record(2);
  if(withinTarget(minimum.size,target))return{blob:ensureBlob(minimum),label:'PNG 最低颜色精度 + OxiPNG',levels:2,fits:true,tolerance:true};
  let left=2,right=256;
  for(let i=0;i<9;i++){
    const levels=nextProbe(left,right),sample=await record(levels),best=bestOf();
    if(withinTarget(sample.size,target))return{blob:ensureBlob(sample),label:`PNG ${levels} 级颜色精度 + OxiPNG`,levels,fits:true,tolerance:true};
    if(sample.size>target)right=Math.min(right-1,levels-1);else left=Math.max(left+1,levels+1);
    if(left>=right)break;
  }
  const best=bestOf();
  return{blob:ensureBlob(best),label:`PNG ${best.levels} 级颜色精度 + OxiPNG`,levels:best.levels,fits:best.size<=target,tolerance:withinTarget(best.size,target)};
}
async function encodeOriginalQuality(canvas,type){
  if(type==='image/jpeg')return mozjpegAt(canvas,98);
  return toBlob(canvas,'image/png');
}
function addStyle(){
  if(document.querySelector('#targetWorkbenchStyle'))return;
  const s=document.createElement('style');s.id='targetWorkbenchStyle';s.textContent=`
  .target-hint{padding:0;margin:0;background:transparent;font-size:12px;line-height:1.35;color:var(--muted)}
  .target-status{white-space:pre-line;line-height:1.65}
  .target-result-meta{display:grid;gap:5px;margin-top:10px}
  .target-result-meta strong{font-size:14px}
  .target-section-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
  .target-edit-toggle{margin:0;white-space:nowrap;padding:9px 13px;border:1px solid rgba(255,111,145,.45);border-radius:10px;background:rgba(255,111,145,.12);color:var(--text);font-size:14px;font-weight:700;cursor:pointer}
  .target-edit-toggle input{width:18px;height:18px;accent-color:#ff6f91}
  .dimension-control-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}
  .ratio-inline{align-self:end;display:flex;flex-direction:row!important;align-items:center;gap:6px!important;min-height:40px;white-space:nowrap}
  .dimension-edit-fields.is-locked>*{filter:grayscale(.35);opacity:.52}
  .dimension-edit-fields.is-locked .dimension-edit-lock{filter:none;opacity:1}
  .dimension-edit-fields{position:relative}
  .dimension-edit-lock{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:10px;border:1px solid rgba(100,116,139,.28);border-radius:9px;background:rgba(241,245,249,.82);color:#0f172a;font-size:13px;font-weight:800;text-align:center;line-height:1.4}
  .dark .dimension-edit-lock{color:#f8fafc;background:rgba(15,23,42,.58);border-color:rgba(148,163,184,.35)}
  .dimension-edit-fields.is-editable .dimension-edit-lock{display:none}
  .target-edit-body{position:relative;margin-top:10px}
  .target-edit-fields{position:relative}
  .target-edit-fields.is-locked>*{filter:grayscale(.35);opacity:.52}
  .target-edit-fields.is-locked .target-edit-lock{filter:none;opacity:1}
  .target-edit-lock{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:18px;border:1px solid rgba(100,116,139,.28);border-radius:12px;background:rgba(241,245,249,.82);backdrop-filter:blur(1px);color:#0f172a;font-size:15px;font-weight:800;letter-spacing:.01em;text-align:center;line-height:1.5;pointer-events:auto;box-shadow:inset 0 0 0 1px rgba(255,255,255,.5)}
  .dark .target-edit-lock{color:#f8fafc;background:rgba(15,23,42,.58);border-color:rgba(148,163,184,.35)}
  .target-edit-fields.is-editable .target-edit-lock{display:none}
  .pro-image-workbench{grid-template-columns:minmax(0,1fr) minmax(0,1.35fr)}
  .pro-image-workbench .pro-preview-panel{min-width:0}
  .pro-image-workbench .pro-preview-panel>#out{width:100%;height:clamp(260px,42vw,520px);min-height:260px;max-height:520px;overflow:hidden;display:flex;align-items:center;justify-content:center}
  .pro-image-workbench .pro-preview-panel>#out>img{display:block;width:100%;height:100%;min-width:0;min-height:0;object-fit:contain}
  .pro-image-workbench .drop-zone.is-dragover{border-color:var(--accent,#ff6f91);background:rgba(255,111,145,.12);transform:translateY(-1px)}
  @media(max-width:840px){
    .pro-image-workbench{grid-template-columns:minmax(0,1fr)!important;gap:12px!important}
    .pro-image-workbench .pro-controls,.pro-image-workbench .pro-preview-panel{width:100%;min-width:0}
    .pro-image-workbench .dimension-control-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px}
    .pro-image-workbench .dimension-control-grid .ratio-inline{grid-column:1/-1;justify-content:flex-start}
    .pro-image-workbench .compress-inline-row{grid-template-columns:minmax(0,1fr);gap:7px}
    .pro-image-workbench .compress-inline-row>.secondary{width:100%}
    .pro-image-workbench .pro-preview-panel>#out{height:clamp(220px,70vw,420px);min-height:220px;max-height:420px}
  }
  .pro-controls{display:flex;flex-direction:column;gap:5px}
  .pro-controls>.pro-section{margin:0;padding:3px 8px;border:1px solid var(--line);border-radius:9px;background:var(--panel)}
  .pro-controls>.pro-section>h3,.target-section-heading h3{margin:0;font-size:15px;line-height:1.3;letter-spacing:0}

  .pro-controls .control-grid{margin:3px 0 0;gap:7px}
  .pro-controls .control-grid label{gap:6px;margin:0}
  .pro-controls .control-grid input,.pro-controls .control-grid select{min-height:40px}

  .dimension-label{position:relative}
  .dimension-label input{padding-right:34px}
  .dimension-label::after{content:'px';position:absolute;right:12px;bottom:11px;color:var(--muted);font-size:12px;pointer-events:none}
  .pro-controls .target-edit-body{margin-top:3px}
  .pro-controls .target-edit-toggle{font-size:14px}
  .compact-edit-section{padding-bottom:3px!important}
  .compact-edit-section .target-edit-body{margin-top:3px}
  .compact-edit-section .control-grid{margin-top:0}
  .compact-edit-section .target-edit-lock{font-size:13px;padding:12px}
  .format-control-grid{grid-template-columns:minmax(0,1fr)}
  .compress-inline-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:8px}
  .compress-inline-row>label{min-width:0;margin:0}
  .compress-inline-row .inline-fields{align-items:stretch;margin-top:3px}
  .compress-inline-row .inline-fields input,.compress-inline-row .inline-fields select{height:40px;min-height:40px}
  .compress-inline-row>.secondary{align-self:end;height:40px;min-height:40px;margin:0;white-space:nowrap}
  .pro-controls>.actions{margin-top:0;padding-top:0;gap:8px}
  .pro-controls>.actions .primary{flex:1;min-height:44px;font-size:15px;font-weight:700}
  .pro-controls>.actions .secondary{min-height:44px}
  .pro-action-status{margin-top:-7px;color:var(--muted);font-size:12px;text-align:right}
  .target-stale{color:#b45309;font-weight:600}
  .dark .target-stale{color:#fbbf24}
  `;document.head.appendChild(s);
}
tool.name='专业图片工作台';
tool.desc='调整尺寸、压缩体积并转换图片格式';
tool.render=root=>{
  addStyle();
  root.innerHTML=`<div class="image-studio pro-image-workbench" style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:18px;align-items:start">
  <section class="studio-panel pro-controls">
    <label class="drop-zone" for="f"><span class="drop-icon">＋</span><strong>选择或拖入图片</strong><small>支持 JPG、PNG、WebP；全程在浏览器本地处理</small><input id="f" type="file" accept="image/*"></label>
    <div class="pro-section"><div class="target-section-heading"><h3>图片尺寸修改</h3><label class="check-row target-edit-toggle"><input id="editDimension" type="checkbox" checked> 启用编辑</label></div><div class="target-edit-body"><div id="dimensionFields" class="dimension-edit-fields"><div class="control-grid dimension-control-grid"><label class="dimension-label">宽度<input id="w" type="number" min="1"></label><label class="dimension-label">高度<input id="h" type="number" min="1"></label><label class="check-row ratio-inline"><input id="lock" type="checkbox" checked> 锁定比例</label></div><div class="dimension-edit-lock">启用编辑后可修改图片尺寸</div></div></div></div>
    <div class="pro-section compact-edit-section target-section"><div class="target-section-heading"><h3>图片压缩</h3><label class="check-row target-edit-toggle"><input id="editCompress" type="checkbox" checked> 启用编辑</label></div><div class="target-edit-body"><div id="compressFields" class="target-edit-fields"><div class="compress-inline-row"><label>期望文件大小<div class="inline-fields"><input id="target" type="number" min="1"><select id="unit"><option value="1024">KB</option><option value="1048576">MB</option></select></div></label><button id="recommended" class="secondary">恢复建议值</button></div><div id="hint" class="target-hint"></div><small class="target-policy">压缩结果将控制在目标文件大小 ±200 KB 范围内</small><div class="target-edit-lock">启用编辑后可设置期望文件大小并进行体积压缩</div></div></div></div>
    <div class="pro-section compact-edit-section target-section"><div class="target-section-heading"><h3>更改格式</h3><label class="check-row target-edit-toggle"><input id="editFormat" type="checkbox"> 启用编辑</label></div><div class="target-edit-body"><div id="formatFields" class="target-edit-fields"><div class="control-grid format-control-grid"><label>输出格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><div class="target-edit-lock">启用编辑后可选择输出格式</div></div></div></div>
    <div class="actions"><button id="go" class="primary" disabled>开始处理</button><button id="reset" class="secondary">重置参数</button></div><div id="actionStatus" class="pro-action-status">请先选择图片</div>
  </section><section class="studio-panel pro-preview-panel"><div class="studio-heading"><div><h3>处理后结果</h3><p id="sum">请选择图片</p></div></div><div id="out" class="pro-preview empty-state">生成后可预览</div><div id="rm" class="target-result-meta"></div><button id="dl" class="secondary hidden">下载结果</button></section></div>`;
  const q=s=>root.querySelector(s);let file,img,ratio=1,out,name,url,recommendedBytes=0,run=0,targetManuallySet=false;
  const dimensionEditing=()=>q('#editDimension').checked;
  const compressionEditing=()=>q('#editCompress').checked;
  const formatEditing=()=>q('#editFormat').checked;
  const selectedType=()=>formatEditing()&&q('#type').value!=='same'?q('#type').value:mimeOf(file);
  const syncEditState=()=>{const sync=(toggle,fields,label)=>{fields.classList.toggle('is-editable',toggle.checked);fields.classList.toggle('is-locked',!toggle.checked);toggle.closest('label').setAttribute('aria-label',toggle.checked?'已启用编辑':`启用编辑后可编辑${label}`)};sync(q('#editDimension'),q('#dimensionFields'),'图片尺寸');sync(q('#editCompress'),q('#compressFields'),'图片压缩');sync(q('#editFormat'),q('#formatFields'),'更改格式')};
  const syncActionState=()=>{const ready=!!img&&!!file;q('#go').disabled=!ready;q('#actionStatus').textContent=ready?'参数已就绪，点击开始处理':'请先选择图片'};
  const invalidate=()=>{run++;out=null;q('#dl').classList.add('hidden');q('#rm').innerHTML='';if(img){q('#sum').innerHTML='参数已修改 · <span class="target-stale">请重新生成处理结果</span>';}if(q('#out')){q('#out').className='pro-preview empty-state';q('#out').textContent='参数修改后请重新生成';}syncActionState()};

  const setTarget=bytes=>{if(bytes>=1048576){q('#unit').value='1048576';q('#target').value=(bytes/1048576).toFixed(2)}else{q('#unit').value='1024';q('#target').value=Math.max(1,Math.round(bytes/1024))}};
  const updateSuggestion=()=>{if(!file||!img)return;recommendedBytes=suggestBytes(+q('#w').value||img.naturalWidth,+q('#h').value||img.naturalHeight,selectedType(),file.size);if(!targetManuallySet)setTarget(recommendedBytes);q('#hint').textContent=`建议目标：${fmt(recommendedBytes)}。${targetManuallySet?'当前已保留你的手动目标；点击“恢复建议值”可重新跟随尺寸变化。':'修改尺寸或格式后会自动更新期望文件大小。'}`};
  const reset=()=>{if(!img)return;targetManuallySet=false;q('#w').value=img.naturalWidth;q('#h').value=img.naturalHeight;q('#type').value='same';updateSuggestion()};
  q('#f').onchange=async()=>{file=q('#f').files[0];if(!file){img=null;syncActionState();return}try{img=await load(file);ratio=img.naturalWidth/img.naturalHeight;reset();q('#sum').textContent='图片已载入，可开始处理';syncActionState()}catch(error){img=null;q('#sum').textContent=error.message;syncActionState()}};
  q('#w').oninput=()=>{if(q('#lock').checked)q('#h').value=Math.round((+q('#w').value||1)/ratio);updateSuggestion();invalidate()};
  q('#h').oninput=()=>{if(q('#lock').checked)q('#w').value=Math.round((+q('#h').value||1)*ratio);updateSuggestion();invalidate()};
  syncEditState();
  syncActionState();
  q('#editDimension').onchange=()=>{syncEditState();invalidate()};
  q('#editCompress').onchange=()=>{syncEditState();if(compressionEditing())updateSuggestion();invalidate()};
  q('#editFormat').onchange=()=>{syncEditState();updateSuggestion();invalidate()};
  q('#type').onchange=()=>{invalidate();updateSuggestion()};
  q('#target').oninput=()=>{targetManuallySet=true;invalidate()};q('#unit').onchange=()=>{targetManuallySet=true;invalidate()};
  q('#recommended').onclick=()=>{if(recommendedBytes){targetManuallySet=false;setTarget(recommendedBytes);updateSuggestion();invalidate()}};
  q('#reset').onclick=()=>{reset();invalidate()};
  const drop=q('.drop-zone');['dragenter','dragover'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.add('is-dragover')}));['dragleave','drop'].forEach(type=>drop.addEventListener(type,e=>{e.preventDefault();drop.classList.remove('is-dragover') }));drop.addEventListener('drop',e=>{const dropped=[...e.dataTransfer.files].find(f=>/^image\/(png|jpeg)$/.test(f.type));if(!dropped)return toast('请拖入 JPG 或 PNG 图片');const dt=new DataTransfer();dt.items.add(dropped);q('#f').files=dt.files;q('#f').dispatchEvent(new Event('change',{bubbles:true}))});
  q('#go').onclick=async()=>{
    if(!img||!file)return toast('请选择图片');
    const w=+q('#w').value||img.naturalWidth,h=+q('#h').value||img.naturalHeight,c=cv(w,h),x=c.getContext('2d');
    x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(img,0,0,w,h);
    const type=selectedType(),target=Math.max(1024,(+q('#target').value||1)*(+q('#unit').value||1024));
    const current=++run;
    const compress=compressionEditing();
    q('#out').className='pro-preview';q('#out').textContent=compress?'正在根据目标体积试算…':'正在生成高质量结果…';q('#rm').innerHTML='';q('#go').disabled=true;q('#dl').classList.add('hidden');
    try{
      const result=compress
        ?(type==='image/jpeg'?await encodeJpegTarget(c,target,msg=>q('#out').textContent=msg):await encodePngTarget(c,target,msg=>q('#out').textContent=msg))
        :{blob:await encodeOriginalQuality(c,type),label:type==='image/jpeg'?'MozJPEG 98%':'PNG 原始质量',fits:false,tolerance:false};
      if(current!==run)return;
      out=result.blob;const e=type==='image/jpeg'?'jpg':'png';name=`${safe(file.name)}-target.${q('#type').value==='same'?extOf(file):e}`;
      if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(out);q('#out').innerHTML=`<img src="${url}" alt="处理结果">`;
      const delta=out.size-target,within=withinTarget(out.size,target),status=!compress?'未启用体积压缩':within?'误差在 200 KB 内，已通过':result.fits?'已达到且未超过目标':'固定尺寸下无法压到目标';
      q('#rm').innerHTML=`<strong>${c.width}×${c.height} · ${fmt(out.size)}</strong><span>目标：${fmt(target)} · 差值：${delta>=0?'+':''}${fmt(Math.abs(delta))}</span><span>${result.label} · ${status}</span>`;
      q('#sum').textContent=`原图 ${fmt(file.size)} → 结果 ${fmt(out.size)} · 减少 ${Math.max(0,Math.round((1-out.size/file.size)*100))}%`;
      q('#dl').classList.remove('hidden');
    }catch(e){q('#out').className='pro-preview empty-state';q('#out').textContent=`处理失败：${e.message}`}
    finally{q('#go').disabled=false}
  };
  q('#dl').onclick=()=>out&&download(name,out);
};
})();

;
/* image-studio-ux-v3.js */
(()=>{
'use strict';
const fmt=n=>n<1024?`${n} B`:n<1048576?`${(n/1024).toFixed(1)} KB`:`${(n/1048576).toFixed(2)} MB`;
const safe=n=>(n||'image').replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|]+/g,'-');
const extOf=f=>{const e=(f?.name?.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();return e==='jpeg'?'jpg':e||'png'};
const mimeOf=f=>f?.type==='image/jpeg'?'image/jpeg':'image/png';
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const load=f=>new Promise((ok,no)=>{const u=URL.createObjectURL(f),i=new Image();i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);no(new Error('图片读取失败'))};i.src=u});
const toBlob=(c,t,q)=>new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('图片导出失败')),t,q));
let jpegMod,oxipngMod;
async function encode(canvas,type){
 if(type==='image/jpeg'){jpegMod ||= import('./vendor/jsquash-browser/jpeg.js?v=3');const m=await jpegMod,d=canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,canvas.width,canvas.height),a=await m.default(d,{quality:95,progressive:true,optimize_coding:true,quant_table:3,trellis_multipass:true,trellis_opt_zero:true,trellis_opt_table:true,trellis_loops:2,auto_subsample:true});return new Blob([a],{type})}
 const raw=await toBlob(canvas,'image/png');oxipngMod ||= import('./vendor/oxipng/index.js?v=20260804-2');const m=await oxipngMod,a=await m.optimizePngBuffer(await raw.arrayBuffer(),{level:3,interlace:false,optimiseAlpha:false}),b=new Blob([a],{type:'image/png'});return b.size<raw.size?b:raw;
}
function upsert(id,icon,name,desc,render){let t=tools.find(x=>x.id===id);if(t)Object.assign(t,{icon,name,desc,render});else{t=T(id,'图片工具',icon,name,desc,'image photo editor',render);tools.push(t)}return t}
function css(){if(document.querySelector('#imageUxV3Style'))return;const s=document.createElement('style');s.id='imageUxV3Style';s.textContent='.image-live-layout{display:grid;grid-template-columns:minmax(300px,420px) minmax(0,1fr);gap:18px}.image-live-preview{min-height:340px;border:1px solid #e7e8ef;border-radius:16px;background:#f6f7f9;display:flex;align-items:center;justify-content:center;overflow:auto}.image-live-preview canvas{max-width:100%;max-height:620px}.watermark-density-row[hidden],.watermark-position-row[hidden]{display:none!important}.grid-preview .grid-actions{display:flex;gap:7px;flex-wrap:wrap}@media(max-width:900px){.image-live-layout{grid-template-columns:1fr}}';document.head.appendChild(s)}

const wb=tools.find(t=>t.id==='image-workbench');
if(wb){wb.name='专业图片工作台';wb.desc='调整尺寸、压缩体积并转换图片格式'}

function rotate(root){css();root.innerHTML=`<div class="image-live-layout"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>上传后直接预览；点击方向立即更新</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="actions"><button class="secondary" data-op="left">左转 90°</button><button class="secondary" data-op="right">右转 90°</button><button class="secondary" data-op="180">旋转 180°</button><button class="secondary" data-op="x">水平翻转</button><button class="secondary" data-op="y">垂直翻转</button></div><div class="actions"><button id="reset" class="secondary">恢复原方向</button><button id="dl" class="primary" disabled>下载结果</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>实时预览</h3><p id="meta">请选择图片</p></div></div><div id="preview" class="image-live-preview empty-state">上传图片后直接显示</div></section></div>`;const q=s=>root.querySelector(s);let file,img,rot=0,fx=1,fy=1,out,name,job=0;const draw=async()=>{if(!img)return;const swap=rot===90||rot===270,c=cv(swap?img.naturalHeight:img.naturalWidth,swap?img.naturalWidth:img.naturalHeight),x=c.getContext('2d');x.translate(c.width/2,c.height/2);x.scale(fx,fy);x.rotate(rot*Math.PI/180);x.drawImage(img,-img.naturalWidth/2,-img.naturalHeight/2);q('#preview').className='image-live-preview';q('#preview').innerHTML='';q('#preview').append(c);q('#meta').textContent='正在生成下载文件…';const current=++job,b=await encode(c,mimeOf(file));if(current!==job)return;out=b;name=`${safe(file.name)}-rotated.${extOf(file)}`;q('#meta').textContent=`${c.width}×${c.height} · ${fmt(b.size)} · ${extOf(file).toUpperCase()}`;q('#dl').disabled=false};q('#f').onchange=async()=>{file=q('#f').files[0];if(!file)return;img=await load(file);rot=0;fx=fy=1;draw()};root.querySelectorAll('[data-op]').forEach(b=>b.onclick=()=>{const op=b.dataset.op;if(op==='left')rot=(rot+270)%360;else if(op==='right')rot=(rot+90)%360;else if(op==='180')rot=(rot+180)%360;else if(op==='x')fx*=-1;else fy*=-1;draw()});q('#reset').onclick=()=>{rot=0;fx=fy=1;draw()};q('#dl').onclick=()=>out&&download(name,out)}

function watermark(root){css();root.innerHTML=`<div class="image-live-layout"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>单个位置或满屏水印，参数变化实时预览</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="control-grid"><label>水印文字<input id="text" value="Suria Tools"></label><label>模式<select id="mode"><option value="single">单个位置</option><option value="tile">满屏水印</option></select></label><label class="watermark-position-row">位置<select id="pos"><option value="tl">左上</option><option value="tc">上中</option><option value="tr">右上</option><option value="cl">左中</option><option value="center">居中</option><option value="cr">右中</option><option value="bl">左下</option><option value="bc">下中</option><option value="br" selected>右下</option></select></label><label>字号<input id="font" type="number" min="8" value="36"></label><label>透明度 <output id="ao">35%</output><input id="alpha" type="range" min="5" max="100" value="35"></label><label>角度 <output id="go">-25°</output><input id="angle" type="range" min="-90" max="90" value="-25"></label><label class="watermark-density-row" hidden>密度 <output id="do">5</output><input id="density" type="range" min="1" max="10" value="5"></label><label>颜色<input id="color" type="color" value="#ffffff"></label></div><div class="actions"><button id="reset" class="secondary">重置参数</button><button id="dl" class="primary" disabled>下载结果</button></div></section><section class="studio-panel"><div class="studio-heading"><div><h3>实时预览</h3><p id="meta">请选择图片</p></div></div><div id="preview" class="image-live-preview empty-state">上传图片后直接显示</div></section></div>`;const q=s=>root.querySelector(s);let file,img,out,name,job=0,raf;const render=async()=>{if(!img)return;const c=cv(img.naturalWidth,img.naturalHeight),x=c.getContext('2d');x.drawImage(img,0,0);const text=q('#text').value||'Suria Tools',font=Math.max(8,+q('#font').value||36),alpha=(+q('#alpha').value||35)/100,angle=+q('#angle').value||0,color=q('#color').value;x.font=`600 ${font}px sans-serif`;x.fillStyle=color;x.globalAlpha=alpha;x.strokeStyle='rgba(0,0,0,.38)';x.lineWidth=Math.max(1,font/14);x.textBaseline='middle';if(q('#mode').value==='tile'){const density=+q('#density').value||5,gx=Math.max(font*2.8,(12-density)*font*1.05),gy=Math.max(font*2.2,(12-density)*font*.82),d=Math.hypot(c.width,c.height);x.save();x.translate(c.width/2,c.height/2);x.rotate(angle*Math.PI/180);x.textAlign='center';for(let py=-d;py<=d;py+=gy)for(let px=-d;px<=d;px+=gx){x.strokeText(text,px,py);x.fillText(text,px,py)}x.restore()}else{const pad=Math.max(20,font*.75),map={tl:[pad,pad,'left'],tc:[c.width/2,pad,'center'],tr:[c.width-pad,pad,'right'],cl:[pad,c.height/2,'left'],center:[c.width/2,c.height/2,'center'],cr:[c.width-pad,c.height/2,'right'],bl:[pad,c.height-pad,'left'],bc:[c.width/2,c.height-pad,'center'],br:[c.width-pad,c.height-pad,'right']},p=map[q('#pos').value];x.save();x.translate(p[0],p[1]);x.rotate(angle*Math.PI/180);x.textAlign=p[2];x.strokeText(text,0,0);x.fillText(text,0,0);x.restore()}x.globalAlpha=1;q('#preview').className='image-live-preview';q('#preview').innerHTML='';q('#preview').append(c);q('#meta').textContent='正在生成下载文件…';const current=++job,b=await encode(c,mimeOf(file));if(current!==job)return;out=b;name=`${safe(file.name)}-watermark.${extOf(file)}`;q('#meta').textContent=`${c.width}×${c.height} · ${fmt(b.size)} · ${q('#mode').value==='tile'?'满屏水印':'单个水印'}`;q('#dl').disabled=false};const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(render)},sync=()=>{const tile=q('#mode').value==='tile';q('.watermark-density-row').hidden=!tile;q('.watermark-position-row').hidden=tile;schedule()};q('#f').onchange=async()=>{file=q('#f').files[0];if(!file)return;img=await load(file);render()};['text','pos','font','color'].forEach(id=>q(`#${id}`).oninput=schedule);q('#mode').onchange=sync;q('#alpha').oninput=()=>{q('#ao').textContent=`${q('#alpha').value}%`;schedule()};q('#angle').oninput=()=>{q('#go').textContent=`${q('#angle').value}°`;schedule()};q('#density').oninput=()=>{q('#do').textContent=q('#density').value;schedule()};q('#reset').onclick=()=>{q('#text').value='Suria Tools';q('#mode').value='single';q('#pos').value='br';q('#font').value=36;q('#alpha').value=35;q('#ao').textContent='35%';q('#angle').value=-25;q('#go').textContent='-25°';q('#density').value=5;q('#do').textContent='5';q('#color').value='#ffffff';sync()};q('#dl').onclick=()=>out&&download(name,out)}

function crc32(a){let c=-1;for(const v of a){c^=v;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0}
function zipStore(files){const chunks=[],central=[];let off=0;const u16=n=>new Uint8Array([n&255,n>>>8&255]),u32=n=>new Uint8Array([n&255,n>>>8&255,n>>>16&255,n>>>24&255]),enc=new TextEncoder();for(const f of files){const nm=enc.encode(f.name),data=f.data,crc=crc32(data),local=[u32(0x04034b50),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nm.length),u16(0),nm,data],size=local.reduce((n,x)=>n+x.length,0);chunks.push(...local);central.push(u32(0x02014b50),u16(20),u16(20),u16(0),u16(0),u16(0),u16(0),u32(crc),u32(data.length),u32(data.length),u16(nm.length),u16(0),u16(0),u16(0),u16(0),u32(0),u32(off),nm);off+=size}const cs=central.reduce((n,x)=>n+x.length,0);chunks.push(...central,u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),u32(cs),u32(off),u16(0));return new Blob(chunks,{type:'application/zip'})}
function grid(root){css();root.innerHTML=`<div class="image-studio"><section class="studio-panel"><label class="drop-zone"><span class="drop-icon">＋</span><strong>选择图片</strong><small>上传后自动生成九张预览，可单独下载或打包 ZIP</small><input id="f" type="file" accept="image/png,image/jpeg"></label><div class="control-grid"><label>切图方式<select id="mode"><option value="square">居中正方形九宫格</option><option value="full">完整图片 3×3</option></select></label><label>输出格式<select id="type"><option value="same">保持原格式</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></label></div><button id="zip" class="primary" disabled>打包 ZIP 下载</button></section><section class="studio-panel"><div class="studio-heading"><div><h3>九宫格预览</h3><p id="sum">请选择图片</p></div></div><div id="out" class="grid-preview empty-state">上传后自动显示九张预览</div></section></div>`;const q=s=>root.querySelector(s);let file,img,outs=[],urls=[],run=0;const generate=async()=>{if(!img||!file)return;const id=++run;urls.forEach(URL.revokeObjectURL);urls=[];outs=[];q('#zip').disabled=true;q('#out').className='grid-preview';q('#out').innerHTML='<div class="processing">正在生成九宫格预览…</div>';const mode=q('#mode').value,type=q('#type').value==='same'?mimeOf(file):q('#type').value;let sx=0,sy=0,sw=img.naturalWidth,sh=img.naturalHeight;if(mode==='square'){const s=Math.min(sw,sh);sx=(sw-s)/2;sy=(sh-s)/2;sw=sh=s}const pw=Math.floor(sw/3),ph=Math.floor(sh/3),items=[];for(let r=0;r<3;r++)for(let col=0;col<3;col++){const c=cv(pw,ph),x=c.getContext('2d');x.drawImage(img,sx+col*pw,sy+r*ph,pw,ph,0,0,pw,ph);const b=await encode(c,type);if(id!==run)return;const e=type==='image/jpeg'?'jpg':'png',name=`${safe(file.name)}-${r*3+col+1}.${q('#type').value==='same'?extOf(file):e}`,u=URL.createObjectURL(b);urls.push(u);outs.push({blob:b,name});items.push(`<article><img src="${u}" alt="第${r*3+col+1}张"><strong>第 ${r*3+col+1} 张</strong><small>${fmt(b.size)}</small><div class="grid-actions"><button class="secondary" data-i="${outs.length-1}">下载此图</button></div></article>`)}q('#out').innerHTML=items.join('');q('#out').querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>download(outs[+b.dataset.i].name,outs[+b.dataset.i].blob));q('#sum').textContent=`已生成 9 张 · 单张 ${pw}×${ph}`;q('#zip').disabled=false};q('#f').onchange=async()=>{file=q('#f').files[0];if(!file)return;img=await load(file);generate()};q('#mode').onchange=generate;q('#type').onchange=generate;q('#zip').onclick=async()=>{if(!outs.length)return;const files=[];for(const o of outs)files.push({name:o.name,data:new Uint8Array(await o.blob.arrayBuffer())});download(`${safe(file.name)}-nine-grid.zip`,zipStore(files))}}

upsert('image-rotate','⟳','图片旋转翻转','上传后点击方向实时预览并下载',rotate);
upsert('image-watermark','印','图片加水印','支持单个位置、满屏水印、密度、角度和实时预览',watermark);
upsert('nine-grid','九','九宫格切图','上传即生成九张预览，可单独下载或 ZIP 打包',grid);
const first=tools.findIndex(t=>t.cat==='图片工具');if(first>=0){const imgs=tools.filter(t=>t.cat==='图片工具'),others=tools.filter(t=>t.cat!=='图片工具'),rank=['image-workbench','image-rotate','image-watermark','image-crop','nine-grid','icon-size-editor','image-info','base64-image','svg-png'];imgs.sort((a,b)=>{const ra=rank.indexOf(a.id),rb=rank.indexOf(b.id);return(ra<0?999:ra)-(rb<0?999:rb)});tools.splice(0,tools.length,...others.slice(0,first),...imgs,...others.slice(first))}
})();

;
/* tool-experience.js */
(()=>{
  'use strict';

  const DEPENDENCIES={
    qr:{global:'QRCode',src:'vendor/qrcode.min.js',label:'二维码生成组件'},
    'qr-read':{global:'jsQR',src:'vendor/jsQR.min.js',label:'二维码识别组件'},
    'yaml-json':{global:'jsyaml',src:'vendor/js-yaml.min.js',label:'YAML 组件'},
    markdown:{global:'marked',src:'vendor/marked.min.js',label:'Markdown 组件'}
  };

  const GUIDES={
    '图片工具':['选择图片','调整参数','预览并下载'],
    '文本工具':['输入或粘贴','执行处理','复制结果'],
    '编码工具':['输入内容','选择转换方向','复制结果'],
    '开发工具':['填入数据','校验或转换','复制结果'],
    '时间工具':['选择时间','执行计算','查看结果'],
    '设计工具':['调整参数','实时预览','复制样式'],
    '网络工具':['输入地址或参数','解析处理','复制结果'],
    'AI 工具':['输入内容','整理优化','复制结果']
  };

  const SAMPLES={
    json:'{"name":"Suria Tools","features":["local","fast","private"],"enabled":true}',
    'yaml-json':'name: Suria Tools\nfeatures:\n  - local\n  - fast\nenabled: true',
    xml:'<project><name>Suria Tools</name><status>active</status></project>',
    sql:'SELECT id, name FROM tools WHERE category = \'图片工具\' ORDER BY name;',
    base64:'Suria Tools 本地工具箱',
    url:'https://example.com/search?q=Suria Tools&lang=zh-CN',
    unicode:'你好，Suria Tools',
    'html-entity':'<strong>Suria Tools</strong>',
    jwt:'eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJuYW1lIjoiU3VyaWEgVG9vbHMiLCJyb2xlIjoidXNlciJ9.',
    regex:'订单号 A20260804001，金额 399.00 元',
    diff:'第一行\n第二行\n第三行',
    'curl-fetch':"curl -X POST https://api.example.com/tools -H 'Content-Type: application/json' -d '{\"name\":\"Suria Tools\"}'",
    'url-parser':'https://example.com:443/tools/image?quality=80#preview',
    markdown:'# Suria Tools\n\n- 本地处理\n- 即开即用\n- 隐私友好',
    'text-stats':'Suria Tools 是一个轻量、实用、即开即用的在线工具箱。',
    case:'Suria Tools makes daily work easier',
    dedupe:'苹果\n香蕉\n苹果\n橙子\n香蕉',
    'sort-lines':'橙子\n苹果\n香蕉',
    'line-number':'第一项\n第二项\n第三项',
    'trim-lines':'  第一行  \n\n\n 第二行 ',
    replace:'Suria Tools 工具站，Suria Tools 即开即用。',
    'prefix-suffix':'图片压缩\n图标尺寸\n二维码生成',
    reverse:'Suria Tools',
    slug:'Suria Tools 在线工具箱',
    'char-frequency':'Suria Tools Tools',
    'hex-text':'Suria Tools',
    'binary-text':'Suria',
    'json-string':'第一行\n第二行\t缩进',
    'uri-full':'https://example.com/工具箱/图片压缩?q=本地处理',
    'env-json':'APP_NAME=Suria Tools\nAPP_ENV=production\nDEBUG=false',
    'json-path':'{"user":{"profile":{"name":"Suria","role":"admin"}}}',
    'json-sort':'{"z":1,"a":{"d":4,"b":2}}',
    'csv-json':'name,category\n图片压缩,图片工具\nJSON格式化,开发工具',
    'query-builder':'{"q":"Suria Tools","page":1,"category":"图片工具"}',
    'prompt-polish':'帮我设计一个纯前端图片压缩工具，支持批量上传、质量调整和本地下载。',
    'prompt-compress':'请帮我把下面这段需求整理一下，麻烦你尽量写得清楚一些。',
    'token-estimate':'Suria Tools 是一个本地优先的在线工具箱。'
  };

  const loadedScripts=new Map();
  const $one=(selector,root=document)=>root.querySelector(selector);
  const $all=(selector,root=document)=>[...root.querySelectorAll(selector)];

  function loadScript(src){
    if(loadedScripts.has(src))return loadedScripts.get(src);
    const task=new Promise((resolve,reject)=>{
      const existing=[...document.scripts].find(script=>script.src&&script.src.endsWith(src));
      if(existing){resolve(true);return;}
      const script=document.createElement('script');
      const timer=setTimeout(()=>{script.remove();reject(new Error(`加载超时：${src}`))},4500);
      script.src=src;
      script.async=true;
      script.onload=()=>{clearTimeout(timer);resolve(true)};
      script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error(`加载失败：${src}`))};
      document.head.appendChild(script);
    });
    loadedScripts.set(src,task);
    return task;
  }

  async function ensureDependency(tool){
    const dep=DEPENDENCIES[tool.id];
    if(!dep||window[dep.global])return;
    await loadScript(dep.src);
    if(!window[dep.global])throw new Error(`${dep.label}不可用`);
  }

  function toolGuide(tool){
    return GUIDES[tool.cat]||['输入内容','执行处理','查看结果'];
  }

  function status(root,message,type='info'){
    const node=$one('.ux-status',root);
    if(!node)return;
    node.className=`ux-status ${type}`;
    node.textContent=message;
  }

  function meaningfulOutput(root){
    const candidates=$all('.output,pre,code,canvas,.preview,img',root).filter(node=>{
      if(node.closest('.ux-tool-overview,.ux-tool-toolbar'))return false;
      if(node instanceof HTMLCanvasElement)return node.width>0&&node.height>0;
      if(node instanceof HTMLImageElement)return !!node.src;
      return !!node.textContent?.trim();
    });
    return candidates[0]||null;
  }

  async function copyResult(root){
    const output=meaningfulOutput(root);
    if(!output){status(root,'还没有可复制的结果','warning');return;}
    if(output instanceof HTMLCanvasElement){
      try{
        const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
        if(!blob||!navigator.clipboard?.write)throw new Error();
        await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
        status(root,'图片已复制到剪贴板','success');
      }catch{status(root,'当前浏览器不支持复制图片，请使用下载按钮','warning')}
      return;
    }
    const text=output.textContent?.trim()||'';
    if(!text){status(root,'还没有可复制的文本','warning');return;}
    try{await navigator.clipboard.writeText(text);status(root,'结果已复制','success')}
    catch{status(root,'复制失败，请手动选择结果','error')}
  }

  function downloadTextResult(root,tool){
    const output=meaningfulOutput(root);
    const text=output?.textContent?.trim();
    if(!text){status(root,'当前结果不是文本，或还没有生成结果','warning');return;}
    const blob=new Blob([text],{type:'text/plain;charset=utf-8'});
    if(typeof download==='function')download(`${tool.id}-result.txt`,blob);
  }

  function fillSample(root,tool){
    const sample=SAMPLES[tool.id];
    if(!sample){status(root,'这个工具暂未配置示例，请直接输入内容','warning');return;}
    const textarea=$one('textarea',root);
    const textInput=$all('input',root).find(input=>!['file','button','checkbox','radio','range','color','date','datetime-local','number'].includes(input.type));
    const target=textarea||textInput;
    if(!target){status(root,'此工具无需文本示例','warning');return;}
    target.value=sample;
    target.dispatchEvent(new Event('input',{bubbles:true}));
    target.dispatchEvent(new Event('change',{bubbles:true}));
    target.focus();
    status(root,'已填入示例内容','success');
  }

  function resetTool(root,tool){
    status(root,'正在重置…');
    tool.render(root);
  }

  function createOverview(root,tool){
    const guide=toolGuide(tool);
    const overview=document.createElement('section');
    overview.className='ux-tool-overview';
    overview.innerHTML=`
      <div class="ux-overview-icon" aria-hidden="true">${tool.icon}</div>
      <div class="ux-overview-copy">
        <div class="ux-overview-badges"><span>${tool.cat}</span><span>浏览器本地处理</span></div>
        <ol class="ux-steps">${guide.map((step,index)=>`<li><i>${index+1}</i><span>${step}</span></li>`).join('')}</ol>
      </div>`;
    root.prepend(overview);
  }

  function createToolbar(root,tool){
    const toolbar=document.createElement('section');
    toolbar.className='ux-tool-toolbar';
    toolbar.innerHTML=`
      <div class="ux-status info" role="status" aria-live="polite">准备就绪，所有内容优先在当前浏览器处理</div>
      <div class="ux-toolbar-actions">
        ${SAMPLES[tool.id]?'<button type="button" data-ux-action="sample">填入示例</button>':''}
        <button type="button" data-ux-action="copy">复制结果</button>
        <button type="button" data-ux-action="download">导出文本</button>
        <button type="button" data-ux-action="reset">重置</button>
      </div>`;
    root.prepend(toolbar);
    toolbar.addEventListener('click',event=>{
      const action=event.target.closest('[data-ux-action]')?.dataset.uxAction;
      if(action==='sample')fillSample(root,tool);
      if(action==='copy')copyResult(root);
      if(action==='download')downloadTextResult(root,tool);
      if(action==='reset')resetTool(root,tool);
    });
  }

  function addTextareaUtilities(root){
    $all('textarea',root).forEach(textarea=>{
      if(textarea.dataset.uxReady)return;
      textarea.dataset.uxReady='1';
      const meta=document.createElement('div');
      meta.className='ux-input-meta';
      const update=()=>{
        const value=textarea.value||'';
        meta.textContent=`${value.length} 字符 · ${value?value.split(/\r?\n/).length:0} 行`;
      };
      textarea.insertAdjacentElement('afterend',meta);
      textarea.addEventListener('input',update);
      update();
    });
  }

  function addFileUtilities(root,tool){
    $all('input[type="file"]',root).forEach(input=>{
      if(input.dataset.uxReady)return;
      input.dataset.uxReady='1';
      const meta=document.createElement('div');
      meta.className='ux-file-meta';
      meta.textContent='尚未选择文件';
      input.insertAdjacentElement('afterend',meta);

      let preview=null;
      input.addEventListener('change',()=>{
        const files=[...(input.files||[])];
        if(!files.length){meta.textContent='尚未选择文件';preview?.remove();return;}
        const tooLarge=files.find(file=>file.size>40*1024*1024);
        if(tooLarge){input.value='';meta.textContent='文件超过 40MB，已取消读取';status(root,'文件过大，请压缩后重试','error');return;}
        const total=files.reduce((sum,file)=>sum+file.size,0);
        meta.textContent=`${files.length} 个文件 · ${formatBytes(total)}`;
        status(root,files.length>1?`已选择 ${files.length} 个文件`:`已选择 ${files[0].name}`,'success');

        if(tool.cat==='图片工具'&&files[0].type.startsWith('image/')){
          preview?.remove();
          preview=document.createElement('div');
          preview.className='ux-upload-preview';
          const url=URL.createObjectURL(files[0]);
          preview.innerHTML=`<img src="${url}" alt="上传图片预览"><div><b>${escapeHtml(files[0].name)}</b><small>${formatBytes(files[0].size)}</small></div>`;
          preview.querySelector('img').addEventListener('load',event=>{
            const img=event.currentTarget;
            const small=preview.querySelector('small');
            small.textContent+=` · ${img.naturalWidth}×${img.naturalHeight}`;
            URL.revokeObjectURL(url);
          },{once:true});
          meta.insertAdjacentElement('afterend',preview);
        }
      });
    });
  }

  function formatBytes(size){
    if(size<1024)return `${size} B`;
    if(size<1024*1024)return `${(size/1024).toFixed(1)} KB`;
    return `${(size/1024/1024).toFixed(2)} MB`;
  }

  function escapeHtml(value){
    return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  function improveInputs(root,tool){
    $all('button',root).forEach(button=>{if(!button.type)button.type='button'});
    $all('input,textarea,select',root).forEach(control=>{
      if(!control.getAttribute('autocomplete'))control.setAttribute('autocomplete','off');
    });
    addTextareaUtilities(root);
    addFileUtilities(root,tool);

    const today=new Date();
    const dateValue=today.toISOString().slice(0,10);
    const dateTimeValue=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,16);
    $all('input[type="date"]',root).forEach(input=>{if(!input.value)input.value=dateValue});
    $all('input[type="datetime-local"]',root).forEach(input=>{if(!input.value)input.value=dateTimeValue});
  }

  function observeResults(root){
    const outputs=$all('.output,pre,canvas,.preview',root);
    const update=()=>{
      const has=!!meaningfulOutput(root);
      root.classList.toggle('ux-has-result',has);
      if(has)status(root,'处理完成，可以复制或下载结果','success');
    };
    const observer=new MutationObserver(update);
    outputs.forEach(output=>observer.observe(output,{childList:true,subtree:true,characterData:true,attributes:true}));
    update();
  }

  function bindShortcuts(root){
    root.addEventListener('keydown',event=>{
      if((event.metaKey||event.ctrlKey)&&event.key==='Enter'){
        const run=$all('button',root).find(button=>button.matches('.primary,#go,#a,#toDate,#toTs')&&!button.closest('.ux-tool-toolbar'));
        if(run){event.preventDefault();run.click();status(root,'已通过快捷键执行','success')}
      }
    });
  }

  function upgradeTool(root,tool){
    root.className='ux-tool-root';
    createOverview(root,tool);
    createToolbar(root,tool);
    improveInputs(root,tool);
    observeResults(root);
    bindShortcuts(root);
    requestAnimationFrame(()=>root.classList.add('ux-ready'));
  }

  function renderFailure(root,tool,error){
    console.error(`工具 ${tool.id} 初始化失败`,error);
    root.className='ux-tool-root ux-ready';
    root.innerHTML=`
      <section class="ux-error-card">
        <div class="ux-error-icon">!</div>
        <div><h3>${escapeHtml(tool.name)}暂时无法运行</h3><p>${escapeHtml(error?.message||'浏览器未提供所需能力')}</p><small>可刷新页面重试，或使用最新版 Chrome、Edge、Safari。</small></div>
        <button type="button" class="primary" data-retry>重新加载</button>
      </section>`;
    $one('[data-retry]',root)?.addEventListener('click',()=>tool.render(root));
  }

  function patchTools(){
    tools.forEach(tool=>{
      if(tool.__uxPatched)return;
      const original=tool.render;
      tool.render=function enhancedRender(root){
        root.className='ux-tool-root ux-loading';
        root.innerHTML='<div class="ux-loading-card"><span></span><b>正在准备工具…</b></div>';
        Promise.resolve()
          .then(()=>ensureDependency(tool))
          .then(()=>{
            root.innerHTML='';
            original(root);
            upgradeTool(root,tool);
          })
          .catch(error=>renderFailure(root,tool,error));
      };
      tool.__uxPatched=true;
    });
  }

  function improveHomeCards(){
    $all('.tool-card').forEach(card=>{
      if(card.dataset.uxCard)return;
      card.dataset.uxCard='1';
      card.tabIndex=0;
      card.setAttribute('role','button');
      const tool=tools.find(item=>item.id===card.dataset.id);
      if(tool&&!$one('.ux-card-category',card))card.insertAdjacentHTML('beforeend',`<span class="ux-card-category">${escapeHtml(tool.cat)}</span>`);
      card.addEventListener('keydown',event=>{
        if((event.key==='Enter'||event.key===' ')&&!event.target.closest('button')){event.preventDefault();card.click()}
      });
    });
  }

  function improveSearch(){
    const search=document.querySelector('.topbar .search');
    const input=document.querySelector('#search');
    if(!search||!input||search.querySelector('.ux-search-clear'))return;
    const clear=document.createElement('button');
    clear.type='button';
    clear.className='ux-search-clear';
    clear.setAttribute('aria-label','清空搜索');
    clear.textContent='×';
    clear.onclick=()=>{
      input.value='';
      input.dispatchEvent(new Event('input',{bubbles:true}));
      input.focus();
    };
    search.appendChild(clear);
    const sync=()=>clear.classList.toggle('show',!!input.value);
    input.addEventListener('input',sync);
    sync();
  }

  patchTools();

  document.addEventListener('suria:ready',()=>{
    improveHomeCards();
    improveSearch();
    const observer=new MutationObserver(()=>improveHomeCards());
    ['allTools','favorites','recent'].map(id=>document.getElementById(id)).filter(Boolean).forEach(node=>observer.observe(node,{childList:true,subtree:true}));
  },{once:true});
})();
