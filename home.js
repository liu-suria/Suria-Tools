// Homepage only: no tool implementations or network requests until a tool opens.
(()=>{
  'use strict';
  const $=s=>document.querySelector(s), all=[...document.querySelectorAll('#allTools .tool-card')];
  const cards=new Map(all.map(el=>[el.dataset.id,el]));
  const events=new AbortController(), options={signal:events.signal};
  const on=(el,type,fn)=>el.addEventListener(type,fn,options);
  const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
  const list=key=>{const value=get(key,[]);return Array.isArray(value)?value.filter(id=>cards.has(id)):[]};
  const set=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}};
  const notify=text=>{const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>el.classList.remove('show'),2400)};
  function theme(){const dark=get('theme','light')==='dark';document.body.classList.toggle('dark',dark);$('#themeBtn').textContent=dark?'☀️ 浅色模式':'🌙 深色模式'}
  function saved(){
    const favorites=list('favorites'),recent=list('recent');
    for(const [selector,ids] of [['#favorites',favorites],['#recent',recent.slice(0,8)]])$(selector).replaceChildren(...ids.map(id=>cards.get(id).cloneNode(true)));
    $('#recentSection').classList.toggle('hidden',!recent.length||!!$('#search').value);
    $('#favoriteSection').classList.toggle('hidden',!favorites.length||!!$('#search').value);
    document.querySelectorAll('[data-star]').forEach(button=>{const yes=favorites.includes(button.dataset.star);button.classList.toggle('on',yes);button.textContent=yes?'★':'☆';button.setAttribute('aria-pressed',String(yes))});
    const panel=$('#recentMenuPanel');panel.replaceChildren();
    if(!recent.length)panel.textContent='还没有使用记录';
    for(const id of recent.slice(0,10)){const button=document.createElement('button');button.className='recent-menu-item';button.dataset.open=id;button.textContent=cards.get(id).querySelector('h3').textContent;panel.append(button)}
    $('#recentMenuButton').textContent=`最近使用${recent.length?' '+Math.min(recent.length,10):''}`;
  }
  function search(){
    const query=$('#search').value.trim().toLowerCase();let count=0;
    all.forEach(card=>{card.hidden=!card.dataset.search.includes(query);if(!card.hidden)count++});
    document.querySelectorAll('#allTools .category').forEach(group=>{const count=group.querySelectorAll('.tool-card:not([hidden])').length;group.hidden=!count;group.querySelector('.category-title span').textContent=count});
    $('#resultText').textContent=count?`找到 ${count} 个工具`:'没有找到相关工具。';saved();
  }
  function home(){ $('#homeView').classList.remove('hidden');$('#toolView').classList.add('hidden');$('#search').value='';search() }
  let runtime,stylesheet,loading=false;
  function load(tag,url){return new Promise((resolve,reject)=>{const el=document.createElement(tag);if(tag==='script'){el.src=url;el.async=true}else{el.rel='stylesheet';el.href=url}el.onload=resolve;el.onerror=()=>{el.remove();reject(new Error('加载失败，请检查网络后重试'))};document.head.append(el)})}
  async function open(id,push=true){
    if(!cards.has(id))return home();
    if(push)history.pushState({},'',`?tool=${encodeURIComponent(id)}`);
    $('#homeView').classList.add('hidden');$('#toolView').classList.remove('hidden');$('#sidebar').classList.remove('open');
    $('#toolTitle').textContent=cards.get(id).querySelector('h3').textContent;
    $('#toolBody').textContent='正在加载工具…';$('#toolBody').setAttribute('aria-busy','true');
    if(loading)return;
    loading=true;
    try{
      stylesheet ||= load('link','__TOOLS_CSS__').catch(error=>{stylesheet=null;throw error});
      runtime ||= load('script','__RUNTIME__').catch(error=>{runtime=null;throw error});
      await Promise.all([stylesheet,runtime]);
      events.abort();clearTimeout(notify.timer);$('#recentMenuPanel').style.display='none';
      $('#toolBody').removeAttribute('aria-busy');
      window.startSuriaTools();
    }catch(error){
      loading=false;$('#toolBody').removeAttribute('aria-busy');
      const message=document.createElement('p');message.textContent=error.message;
      const retry=document.createElement('button');retry.className='primary';retry.textContent='重新加载';retry.onclick=()=>open(new URLSearchParams(location.search).get('tool'),false);
      $('#toolBody').replaceChildren(message,retry);
    }
  }
  on(document,'click',event=>{
    const star=event.target.closest('[data-star]');
    if(star){event.preventDefault();const id=star.dataset.star,ids=list('favorites');set('favorites',ids.includes(id)?ids.filter(x=>x!==id):[id,...ids]);saved();return}
    const link=event.target.closest('.tool-link'),recent=event.target.closest('[data-open]');
    if(link&&(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0))return;
    if(link||recent){event.preventDefault();open(recent?recent.dataset.open:link.closest('[data-id]').dataset.id);return}
    if(!event.target.closest('#recentMenu'))$('#recentMenuPanel').style.display='none';
  });
  on($('#search'),'input',search);
  on($('#menuBtn'),'click',()=>$('#sidebar').classList.toggle('open'));
  on($('#themeBtn'),'click',()=>{set('theme',document.body.classList.contains('dark')?'light':'dark');theme()});
  on($('#resetBtn'),'click',()=>{if(confirm('清除收藏、常用记录、工作台和主题设置？')){try{['favorites','recent','usage','workspaces','theme'].forEach(key=>localStorage.removeItem(key))}catch{}theme();saved()}});
  const go=()=>{history.pushState({},'',location.pathname);home();scrollTo(0,0)};
  document.querySelectorAll('[data-home],#backBtn').forEach(button=>on(button,'click',go));
  on($('#nav'),'click',event=>{const button=event.target.closest('[data-scroll]');if(!button)return;go();$('#sidebar').classList.remove('open');document.getElementById(button.dataset.scroll)?.scrollIntoView({behavior:'smooth'});document.querySelectorAll('#nav button').forEach(el=>el.classList.toggle('active',el===button))});
  on($('#recentMenuButton'),'click',()=>{const panel=$('#recentMenuPanel'),show=panel.style.display!=='block';panel.style.display=show?'block':'none';$('#recentMenuButton').setAttribute('aria-expanded',String(show))});
  on($('#installBtn'),'click',()=>notify('请使用浏览器菜单中的“安装应用”或“添加到主屏幕”'));
  on(document,'keydown',event=>{if(event.key==='/'&&!/input|textarea|select/i.test(event.target.tagName)&&!event.target.isContentEditable){event.preventDefault();$('#search').focus()}if(event.key==='Escape'){$('#sidebar').classList.remove('open');$('#recentMenuPanel').style.display='none'}});
  const route=()=>{const id=new URLSearchParams(location.search).get('tool');id&&cards.has(id)?open(id,false):home()};
  on(window,'popstate',route);on(window,'storage',()=>{theme();saved()});
  theme();saved();route();
})();
