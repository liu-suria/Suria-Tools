const mountTool = (() => {
  'use strict';

  const GUIDES = {
    图片工具: ['选择图片', '调整参数', '预览并下载'],
    文本工具: ['输入或粘贴', '执行处理', '复制结果'],
    编码工具: ['输入内容', '选择转换方向', '复制结果'],
    开发工具: ['填入数据', '校验或转换', '复制结果'],
    时间工具: ['选择时间', '执行计算', '查看结果'],
    设计工具: ['调整参数', '实时预览', '复制样式'],
    网络工具: ['输入地址或参数', '解析处理', '复制结果'],
    'AI 工具': ['输入内容', '整理优化', '复制结果'],
  };

  const loadedScripts = new Map();
  const $one = (selector, root = document) => root.querySelector(selector);
  const $all = (selector, root = document) => [...root.querySelectorAll(selector)];

  function loadScript(src) {
    if (loadedScripts.has(src)) return loadedScripts.get(src);
    const task = new Promise((resolve, reject) => {
      const existing = [...document.scripts].find((script) => script.src && script.src.endsWith(src));
      if (existing) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      const timer = setTimeout(() => {
        script.remove();
        reject(new Error(`加载超时：${src}`));
      }, 4500);
      script.src = src;
      script.async = true;
      script.onload = () => {
        clearTimeout(timer);
        resolve(true);
      };
      script.onerror = () => {
        clearTimeout(timer);
        script.remove();
        reject(new Error(`加载失败：${src}`));
      };
      document.head.appendChild(script);
    });
    task.catch(() => loadedScripts.delete(src));
    loadedScripts.set(src, task);
    return task;
  }

  async function ensureDependency(tool) {
    const dep = tool.dependency;
    if (!dep || window[dep.global]) return;
    await loadScript(dep.src);
    if (!window[dep.global]) throw new Error(`${dep.label}不可用`);
  }

  function toolGuide(tool) {
    return GUIDES[tool.cat] || ['输入内容', '执行处理', '查看结果'];
  }

  function status(root, message, type = 'info') {
    const node = $one('.ux-status', root);
    if (!node) return;
    node.className = `ux-status ${type}`;
    node.textContent = message;
  }

  function meaningfulOutput(root) {
    const candidates = $all('.output,pre,code,canvas,.preview,img', root).filter((node) => {
      if (node.closest('.ux-tool-overview,.ux-tool-toolbar')) return false;
      if (node instanceof HTMLCanvasElement) return node.width > 0 && node.height > 0;
      if (node instanceof HTMLImageElement) return !!node.src;
      return !!node.textContent?.trim();
    });
    return candidates[0] || null;
  }

  async function copyResult(root) {
    const output = meaningfulOutput(root);
    if (!output) {
      status(root, '还没有可复制的结果', 'warning');
      return;
    }
    if (output instanceof HTMLCanvasElement) {
      try {
        const blob = await new Promise((resolve) => output.toBlob(resolve, 'image/png'));
        if (!blob || !navigator.clipboard?.write) throw new Error();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        status(root, '图片已复制到剪贴板', 'success');
      } catch {
        status(root, '当前浏览器不支持复制图片，请使用下载按钮', 'warning');
      }
      return;
    }
    const text = output.textContent?.trim() || '';
    if (!text) {
      status(root, '还没有可复制的文本', 'warning');
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      status(root, '结果已复制', 'success');
    } catch {
      status(root, '复制失败，请手动选择结果', 'error');
    }
  }

  function downloadTextResult(root, tool) {
    const output = meaningfulOutput(root);
    const text = output?.textContent?.trim();
    if (!text) {
      status(root, '当前结果不是文本，或还没有生成结果', 'warning');
      return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    download(`${tool.id}-result.txt`, blob);
  }

  function fillSample(root, tool) {
    const sample = tool.sample;
    if (!sample) {
      status(root, '这个工具暂未配置示例，请直接输入内容', 'warning');
      return;
    }
    const textarea = $one('textarea', root);
    const textInput = $all('input', root).find(
      (input) =>
        !['file', 'button', 'checkbox', 'radio', 'range', 'color', 'date', 'datetime-local', 'number'].includes(
          input.type,
        ),
    );
    const target = textarea || textInput;
    if (!target) {
      status(root, '此工具无需文本示例', 'warning');
      return;
    }
    target.value = sample;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    target.dispatchEvent(new Event('change', { bubbles: true }));
    target.focus();
    status(root, '已填入示例内容', 'success');
  }

  function createOverview(root, tool) {
    const guide = toolGuide(tool);
    const overview = document.createElement('section');
    overview.className = 'ux-tool-overview';
    overview.innerHTML = `
      <div class="ux-overview-icon" aria-hidden="true">${tool.icon}</div>
      <div class="ux-overview-copy">
        <div class="ux-overview-badges"><span>${tool.cat}</span><span>浏览器本地处理</span></div>
        <ol class="ux-steps">${guide.map((step, index) => `<li><i>${index + 1}</i><span>${step}</span></li>`).join('')}</ol>
      </div>`;
    root.prepend(overview);
  }

  function createToolbar(root, tool, reset) {
    const toolbar = document.createElement('section');
    toolbar.className = 'ux-tool-toolbar';
    toolbar.innerHTML = `
      <div class="ux-status info" role="status" aria-live="polite">准备就绪，所有内容优先在当前浏览器处理</div>
      <div class="ux-toolbar-actions">
        ${tool.sample ? '<button type="button" data-ux-action="sample">填入示例</button>' : ''}
        <button type="button" data-ux-action="copy">复制结果</button>
        <button type="button" data-ux-action="download">导出文本</button>
        <button type="button" data-ux-action="reset">重置</button>
      </div>`;
    root.prepend(toolbar);
    toolbar.addEventListener('click', (event) => {
      const action = event.target.closest('[data-ux-action]')?.dataset.uxAction;
      if (action === 'sample') fillSample(root, tool);
      if (action === 'copy') copyResult(root);
      if (action === 'download') downloadTextResult(root, tool);
      if (action === 'reset') {
        status(root, '正在重置…');
        reset();
      }
    });
  }

  function addTextareaUtilities(root) {
    $all('textarea', root).forEach((textarea) => {
      if (textarea.dataset.uxReady) return;
      textarea.dataset.uxReady = '1';
      const meta = document.createElement('div');
      meta.className = 'ux-input-meta';
      const update = () => {
        const value = textarea.value || '';
        meta.textContent = `${value.length} 字符 · ${value ? value.split(/\r?\n/).length : 0} 行`;
      };
      textarea.insertAdjacentElement('afterend', meta);
      textarea.addEventListener('input', update);
      update();
    });
  }

  function addFileUtilities(root, tool) {
    $all('input[type="file"]', root).forEach((input) => {
      if (input.dataset.uxReady) return;
      input.dataset.uxReady = '1';
      const meta = document.createElement('div');
      meta.className = 'ux-file-meta';
      meta.textContent = '尚未选择文件';
      input.insertAdjacentElement('afterend', meta);

      let preview = null;
      input.addEventListener('change', () => {
        const files = [...(input.files || [])];
        if (!files.length) {
          meta.textContent = '尚未选择文件';
          preview?.remove();
          return;
        }
        const tooLarge = files.find((file) => file.size > MAX_FILE_BYTES);
        if (tooLarge) {
          input.value = '';
          meta.textContent = '文件超过 40MB，已取消读取';
          status(root, '文件过大，请压缩后重试', 'error');
          return;
        }
        const total = files.reduce((sum, file) => sum + file.size, 0);
        meta.textContent = `${files.length} 个文件 · ${formatBytes(total)}`;
        status(root, files.length > 1 ? `已选择 ${files.length} 个文件` : `已选择 ${files[0].name}`, 'success');

        if (tool.cat === '图片工具' && files[0].type.startsWith('image/')) {
          preview?.remove();
          preview = document.createElement('div');
          preview.className = 'ux-upload-preview';
          const url = URL.createObjectURL(files[0]);
          preview.innerHTML = `<img src="${url}" alt="上传图片预览"><div><b>${esc(files[0].name)}</b><small>${formatBytes(files[0].size)}</small></div>`;
          preview.querySelector('img').addEventListener(
            'load',
            (event) => {
              const img = event.currentTarget;
              const small = preview.querySelector('small');
              small.textContent += ` · ${img.naturalWidth}×${img.naturalHeight}`;
              URL.revokeObjectURL(url);
            },
            { once: true },
          );
          meta.insertAdjacentElement('afterend', preview);
        }
      });
    });
  }

  function improveInputs(root, tool) {
    $all('button', root).forEach((button) => {
      if (!button.type) button.type = 'button';
    });
    $all('input,textarea,select', root).forEach((control) => {
      if (!control.getAttribute('autocomplete')) control.setAttribute('autocomplete', 'off');
    });
    addTextareaUtilities(root);
    addFileUtilities(root, tool);

    const today = new Date();
    const dateValue = today.toISOString().slice(0, 10);
    const dateTimeValue = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    $all('input[type="date"]', root).forEach((input) => {
      if (!input.value) input.value = dateValue;
    });
    $all('input[type="datetime-local"]', root).forEach((input) => {
      if (!input.value) input.value = dateTimeValue;
    });
  }

  function observeResults(root) {
    const outputs = $all('.output,pre,canvas,.preview', root);
    const update = () => {
      const has = !!meaningfulOutput(root);
      root.classList.toggle('ux-has-result', has);
      if (has) status(root, '处理完成，可以复制或下载结果', 'success');
    };
    const observer = new MutationObserver(update);
    root.addEventListener('dispose', () => observer.disconnect(), { once: true });
    outputs.forEach((output) =>
      observer.observe(output, { childList: true, subtree: true, characterData: true, attributes: true }),
    );
    update();
  }

  function bindShortcuts(root) {
    root.addEventListener('keydown', (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
        const run = $all('button', root).find(
          (button) => button.matches('.primary,#go,#a,#toDate,#toTs') && !button.closest('.ux-tool-toolbar'),
        );
        if (run) {
          event.preventDefault();
          run.click();
          status(root, '已通过快捷键执行', 'success');
        }
      }
    });
  }

  function upgradeTool(root, tool, reset) {
    root.className = 'ux-tool-root';
    createOverview(root, tool);
    createToolbar(root, tool, reset);
    improveInputs(root, tool);
    observeResults(root);
    bindShortcuts(root);
    requestAnimationFrame(() => root.classList.add('ux-ready'));
  }

  function renderFailure(root, tool, error, reset) {
    console.error(`工具 ${tool.id} 初始化失败`, error);
    root.className = 'ux-tool-root ux-ready';
    root.innerHTML = `
      <section class="ux-error-card">
        <div class="ux-error-icon">!</div>
        <div><h3>${esc(tool.name)}暂时无法运行</h3><p>${esc(error?.message || '浏览器未提供所需能力')}</p><small>可刷新页面重试，或使用最新版 Chrome、Edge、Safari。</small></div>
        <button type="button" class="primary" data-retry>重新加载</button>
      </section>`;
    $one('[data-retry]', root)?.addEventListener('click', reset);
  }

  return async (id, root, reset) => {
    const tool = tools.find((tool) => tool.id === id);
    root.className = 'ux-tool-root ux-loading';
    root.innerHTML = '<div class="ux-loading-card"><span></span><b>正在准备工具…</b></div>';
    try {
      await ensureDependency(tool);
      if (!root.isConnected) return;
      root.replaceChildren();
      tool.render(root);
      upgradeTool(root, tool, reset);
    } catch (error) {
      if (root.isConnected) renderFailure(root, tool, error, reset);
    }
  };
})();
