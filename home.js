const toast = (s) => {
  const el = document.getElementById('toast');
  el.textContent = s;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 1700);
};
// The static catalog stays mounted, including while the tool bundle is loading.
(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const cards = new Map([...document.querySelectorAll('#allTools .tool-card')].map((el) => [el.dataset.id, el]));
  const input = $('#search'),
    menu = $('#recentMenu'),
    panel = $('#recentMenuPanel');
  const get = (key, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  const set = (key, value) => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  };
  function list(key) {
    const ids = get(key, []);
    return Array.isArray(ids) ? [...new Set(ids.filter((id) => cards.has(id)))] : [];
  }
  let current = null;
  function theme() {
    const dark = get('theme', 'light') === 'dark';
    document.body.classList.toggle('dark', dark);
    $('#themeBtn').textContent = dark ? '☀️ 浅色模式' : '🌙 深色模式';
  }
  function saved() {
    const favorites = list('favorites'),
      recent = list('recent');
    for (const [selector, ids] of [
      ['#favorites', favorites],
      ['#recent', recent.slice(0, 8)],
    ]) {
      $(selector).replaceChildren(
        ...ids.map((id) => {
          const card = cards.get(id).cloneNode(true);
          card.hidden = false;
          return card;
        }),
      );
    }
    showSavedSections();
    document.querySelectorAll('[data-star]').forEach((button) => {
      const yes = favorites.includes(button.dataset.star);
      button.classList.toggle('on', yes);
      button.textContent = yes ? '★' : '☆';
      button.setAttribute('aria-pressed', String(yes));
    });
    $('#favoriteBtn').textContent = favorites.includes(current) ? '★ 已收藏' : '☆ 收藏';
    panel.replaceChildren();
    if (!recent.length) panel.textContent = '还没有使用记录';
    for (const id of recent.slice(0, 10)) {
      const card = cards.get(id),
        button = document.createElement('button');
      button.className = 'recent-menu-item';
      button.dataset.open = id;
      button.innerHTML = '<span class="recent-menu-icon"></span><span><b></b><small></small></span>';
      button.firstChild.textContent = card.querySelector('.tool-icon').textContent;
      button.querySelector('b').textContent = card.querySelector('h3').textContent;
      button.querySelector('small').textContent = card.querySelector('.ux-card-category').textContent;
      panel.append(button);
    }
    $('#recentMenuButton').innerHTML =
      '最近使用' + (recent.length ? ' <span>' + Math.min(recent.length, 10) + '</span>' : '');
  }
  function toggleFavorite(id) {
    if (!cards.has(id)) return;
    const ids = list('favorites'),
      remove = ids.includes(id);
    set('favorites', remove ? ids.filter((x) => x !== id) : [id, ...ids]);
    saved();
    if (mountTool) toast(remove ? '已取消收藏' : '已收藏');
  }
  function recordUsage(id) {
    const value = get('usage', {});
    const usage = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    usage[id] = { count: (Number(usage[id]?.count) || 0) + 1, last: Date.now() };
    set('usage', usage);
    set('recent', [id, ...list('recent').filter((x) => x !== id)].slice(0, 20));
    saved();
  }
  function showSavedSections() {
    const searching = !!input.value.trim();
    $('#recentSection').classList.toggle('hidden', searching || !$('#recent').childElementCount);
    $('#favoriteSection').classList.toggle('hidden', searching || !$('#favorites').childElementCount);
  }
  const groups = [...document.querySelectorAll('#allTools .category')].map((group) => ({
    group,
    label: group.querySelector('.category-title span'),
    entries: [...group.querySelectorAll('.tool-card')].map((card) => ({ card, text: card.dataset.search })),
  }));
  function search() {
    const query = input.value.trim().toLowerCase();
    let count = 0;
    $('.ux-search-clear').classList.toggle('show', !!input.value);
    for (const { group, label, entries } of groups) {
      let visible = 0;
      for (const { card, text } of entries) {
        const match = text.includes(query);
        if (card.hidden === match) card.hidden = !match;
        if (match) visible++;
      }
      if (group.hidden !== !visible) group.hidden = !visible;
      if (label.textContent !== String(visible)) label.textContent = visible;
      count += visible;
    }
    $('#resultText').textContent = count ? '找到 ' + count + ' 个工具' : '没有找到相关工具。';
    showSavedSections();
  }

  const chunks = '__CHUNKS__';
  const runtime = '__RUNTIME__', styles = '__TOOLS_CSS__';
  const assets = new Map(), modules = new Map();
  let mountTool;
  function load(tag, url) {
    if (assets.has(url)) return assets.get(url);
    const task = new Promise((resolve, reject) => {
      const el = document.createElement(tag);
      if (tag === 'script') {
        el.src = url;
        el.async = true;
      } else {
        el.rel = 'stylesheet';
        el.href = url;
      }
      el.onload = () => {
        if (tag === 'script' && !el.suria) return el.onerror();
        resolve(el.suria);
      };
      el.onerror = () => {
        assets.delete(url);
        el.remove();
        reject(new Error('加载失败，请检查网络后重试'));
      };
      document.head.append(el);
    });
    assets.set(url, task);
    return task;
  }
  function prepare(card) {
    const [, url] = chunks[card.dataset.chunk];
    if (modules.has(url)) return modules.get(url);
    const task = Promise.all([load('script', runtime), load('script', url)])
      .then(([shared, create]) => {
        const tools = create(shared);
        mountTool = shared.mountTool;
        return tools;
      })
      .catch((error) => {
        modules.delete(url);
        throw error;
      });
    modules.set(url, task);
    return task;
  }
  async function loadTool(card, root) {
    const loadAssets = () => Promise.all([prepare(card), load('link', styles)]);
    try {
      return await loadAssets();
    } catch (error) {
      if (!root.isConnected || location.protocol === 'file:') throw error;
      // The published order may have changed. Only hot-swap a module compatible with this shell.
      const manifest = await window
        .fetch('runtime-assets.json', { cache: 'no-store', mode: 'same-origin', redirect: 'error' })
        .then((response) => response.ok ? response.json() : null)
        .catch(() => null);
      const [file, old] = chunks[card.dataset.chunk];
      const next = manifest?.scripts?.[file];
      if (!root.isConnected || manifest?.onDemand?.[0] !== runtime || manifest.onDemand[1] !== styles)
        throw error;
      if (typeof next !== 'string' || !/^runtime\.[0-9a-f]{12}\.js$/.test(next) || next === old) throw error;
      chunks[card.dataset.chunk] = [file, next];
      return loadAssets();
    }
  }
  // Ignore incidental pointer travel and short tab stops. Never load vendor code speculatively.
  let warmTimer;
  function warm(event) {
    if (event.type === 'pointerover' && event.pointerType !== 'mouse') return;
    const link = event.target.closest('.tool-link');
    if (!link || link.contains(event.relatedTarget) || current || navigator.connection?.saveData) return;
    clearTimeout(warmTimer);
    warmTimer = setTimeout(() => {
      if (!current && (link.matches(':hover') || link === document.activeElement))
        prepare(link.closest('[data-id]')).catch(() => {});
    }, 150);
  }
  $('#homeView').addEventListener('pointerover', warm);
  $('#homeView').addEventListener('focusin', warm);
  function freshBody() {
    const previous = $('#toolBody'),
      root = document.createElement('div');
    previous.dispatchEvent(new Event('dispose'));
    root.id = 'toolBody';
    previous.replaceWith(root);
    return root;
  }
  function resolvedToolId() {
    const id = new URLSearchParams(location.search).get('tool');
    return cards.has(id) ? id : null;
  }
  const mobile = matchMedia('(max-width: 840px)');
  const sidebar = $('#sidebar'), menuButton = $('#menuBtn');
  function setSidebar(open) {
    sidebar.classList.toggle('open', mobile.matches && open);
    sidebar.inert = mobile.matches && !open;
    menuButton.setAttribute('aria-expanded', String(!sidebar.inert));
    menuButton.setAttribute('aria-label', open ? '关闭分类导航' : '打开分类导航');
  }
  mobile.addEventListener('change', () => setSidebar(false));
  async function route() {
    const id = resolvedToolId();
    const card = cards.get(id);
    current = id;
    showMenu(false);
    setSidebar(false);
    $('#homeView').classList.toggle('hidden', !!card);
    $('#toolView').classList.toggle('hidden', !card);
    const root = freshBody();
    scrollTo(0, 0);
    if (!card) {
      input.value = '';
      search();
      return;
    }
    $('#toolTitle').textContent = card.querySelector('h3').textContent;
    $('#toolDescription').textContent = card.querySelector('p').textContent;
    $('#toolCategory').textContent = card.querySelector('.ux-card-category').textContent;
    $('#favoriteBtn').disabled = true;
    root.textContent = '正在加载工具…';
    root.setAttribute('aria-busy', 'true');
    try {
      const [tools] = await loadTool(card, root);
      if (!root.isConnected) return;
      if (!tools[id]) throw new Error('工具已更新，请刷新页面');
      root.removeAttribute('aria-busy');
      $('#favoriteBtn').disabled = false;
      recordUsage(id);
      const reset = () => mountTool(tools[id], freshBody(), reset);
      mountTool(tools[id], root, reset);
    } catch (error) {
      if (!root.isConnected) return;
      root.removeAttribute('aria-busy');
      const message = document.createElement('p');
      message.textContent = error.message;
      const retry = document.createElement('button');
      retry.className = 'primary';
      retry.textContent = '重新加载';
      retry.onclick = route;
      const reload = document.createElement('button');
      reload.className = 'secondary';
      reload.textContent = '刷新页面';
      reload.onclick = () => location.reload();
      root.replaceChildren(message, retry, reload);
    }
  }
  function navigate(id) {
    history.pushState({}, '', id ? '?tool=' + encodeURIComponent(id) : location.pathname);
    route();
  }
  let closeTimer;
  function showMenu(show) {
    clearTimeout(closeTimer);
    menu.classList.toggle('open', show);
    $('#recentMenuButton').setAttribute('aria-expanded', String(show));
  }
  menu.onpointerenter = (event) => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(closeTimer);
    if (!menu.classList.contains('open')) closeTimer = setTimeout(() => showMenu(true), 150);
  };
  menu.onmouseleave = () => {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => showMenu(false), 90);
  };
  menu.onfocusout = (event) => {
    if (!menu.contains(event.relatedTarget)) showMenu(false);
  };
  $('#recentMenuButton').onclick = () => showMenu(!menu.classList.contains('open'));
  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target)) showMenu(false);
    if (event.target.closest('#toolBody')) return;
    const star = event.target.closest('[data-star]');
    if (star) {
      event.preventDefault();
      toggleFavorite(star.dataset.star);
      return;
    }
    const link = event.target.closest('.tool-link'),
      recent = event.target.closest('[data-open]');
    if (link && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)) return;
    if (link || recent) {
      event.preventDefault();
      navigate(recent ? recent.dataset.open : link.closest('[data-id]').dataset.id);
    }
  });
  $('#favoriteBtn').onclick = () => toggleFavorite(current);
  input.oninput = (event) => {
    if (!event.isComposing) search();
  };
  input.addEventListener('compositionend', search);
  $('.ux-search-clear').onclick = () => {
    input.value = '';
    search();
    input.focus();
  };
  menuButton.onclick = () => setSidebar(sidebar.inert);
  $('#themeBtn').onclick = () => {
    set('theme', document.body.classList.contains('dark') ? 'light' : 'dark');
    theme();
  };
  $('#resetBtn').onclick = () => {
    if (confirm('清除收藏、常用记录、工作台和主题设置？')) {
      try {
        ['favorites', 'recent', 'usage', 'workspaces', 'theme'].forEach((key) => localStorage.removeItem(key));
      } catch {}
      theme();
      saved();
    }
  };
  document.querySelectorAll('[data-home],#backBtn').forEach((button) => (button.onclick = () => navigate()));
  const active = (id) =>
    document
      .querySelectorAll('#nav button')
      .forEach((el) => el.classList.toggle('active', el.dataset.scroll === id));
  $('#nav').onclick = (event) => {
    const button = event.target.closest('[data-scroll]');
    if (!button) return;
    navigate();
    document.getElementById(button.dataset.scroll)?.scrollIntoView({ behavior: 'smooth' });
    active(button.dataset.scroll);
  };
  addEventListener(
    'scroll',
    () => {
      if (current) return;
      const top = $('.topbar').getBoundingClientRect().bottom + 56;
      let id = '';
      for (const group of document.querySelectorAll('#allTools .category:not([hidden])')) {
        if (group.getBoundingClientRect().top > top) break;
        id = group.id;
      }
      active(id);
    },
    { passive: true },
  );
  let installPrompt;
  addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
  });
  $('#installBtn').onclick = async () => {
    if (installPrompt) {
      try {
        await installPrompt.prompt();
        await installPrompt.userChoice;
        installPrompt = null;
        return;
      } catch {
        installPrompt = null;
      }
    }
    toast('请使用浏览器菜单中的“安装应用”或“添加到主屏幕”');
  };
  document.addEventListener('keydown', (event) => {
    if (event.isComposing || event.keyCode === 229) return;
    if (
      event.key === '/' &&
      !/input|textarea|select/i.test(event.target.tagName) &&
      !event.target.isContentEditable
    ) {
      event.preventDefault();
      input.focus();
    }
    if (event.key === 'Escape') {
      if (mobile.matches && !sidebar.inert) {
        setSidebar(false);
        menuButton.focus();
      }
      showMenu(false);
    }
  });
  addEventListener('popstate', () => {
    // Fragment navigation belongs to the browser. Keep the live editor and its unsaved input.
    if (resolvedToolId() !== current) route();
  });
  addEventListener('storage', () => {
    theme();
    saved();
  });
  theme();
  saved();
  route();
})();
