'use strict';
document.currentScript.suria = (() => {
const MAX_FILE_BYTES = 40 * 1024 * 1024;
const formatBytes = (n) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;
const esc = (s) =>
  String(s).replace(
    /[&<>'"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[c],
  );
const copy = async (s) => {
  try {
    await navigator.clipboard.writeText(s);
    toast('已复制');
  } catch {
    toast('复制失败');
  }
};
const download = (name, blob) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const panel = (a = '输入', b = '结果') =>
  `<div class="form-grid"><div class="panel"><label>${a}</label><textarea id="input"></textarea><div id="controls" class="actions"></div></div><div class="panel"><label>${b}</label><div id="output" class="output"></div><div id="outActions" class="actions"></div></div></div>`;
function textButtons(el, ...actions) {
  xText(
    (value, index) => actions[index][1](value),
    actions.map(([label]) => label),
    '处理失败：',
  )(el);
}
function countLines(text) {
  let count = text ? 1 : 0;
  for (let i = text.indexOf('\n'); i !== -1; i = text.indexOf('\n', i + 1)) count++;
  return count;
}

// ZIP stores the reflected CRC-32 of each uncompressed entry.
let crcTable;
function zipStore(files) {
  crcTable ??= Uint32Array.from({ length: 256 }, (_, c) => {
    for (let bit = 0; bit < 8; bit++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    return c;
  });
  const chunks = [],
    central = [];
  let offset = 0;
  const u16 = (n) => new Uint8Array([n & 255, (n >>> 8) & 255]),
    u32 = (n) => new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]),
    enc = new TextEncoder();
  const crc32 = (data) => {
    let c = -1;
    for (let i = 0; i < data.length; i++) c = (c >>> 8) ^ crcTable[(c ^ data[i]) & 255];
    return (c ^ -1) >>> 0;
  };
  for (const file of files) {
    const name = enc.encode(file.name),
      data = file.data,
      crc = crc32(data),
      local = [
        u32(0x04034b50),
        u16(20),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        u32(crc),
        u32(data.length),
        u32(data.length),
        u16(name.length),
        u16(0),
        name,
        data,
      ],
      size = local.reduce((sum, item) => sum + item.length, 0);
    chunks.push(...local);
    central.push(
      u32(0x02014b50),
      u16(20),
      u16(20),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(crc),
      u32(data.length),
      u32(data.length),
      u16(name.length),
      u16(0),
      u16(0),
      u16(0),
      u16(0),
      u32(0),
      u32(offset),
      name,
    );
    offset += size;
  }
  const centralSize = central.reduce((sum, item) => sum + item.length, 0);
  chunks.push(
    ...central,
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(files.length),
    u16(files.length),
    u32(centralSize),
    u32(offset),
    u16(0),
  );
  return new Blob(chunks, { type: 'application/zip' });
}
function xText(fn, labels = ['处理'], errorPrefix = '') {
  return (el) => {
    el.innerHTML = panel();
    el.querySelector('#controls').innerHTML = labels
      .map(
        (x, i) =>
          `<button class="${i ? 'secondary' : 'primary'}" id="${['a', 'b', 'c'][i] ?? 'action-' + i}" data-i="${i}">${x}</button>`,
      )
      .join('');
    el.querySelector('#controls').onclick = (e) => {
      if (e.target.dataset.i === undefined) return;
      try {
        el.querySelector('#output').textContent = fn(el.querySelector('#input').value, +e.target.dataset.i);
      } catch (x) {
        el.querySelector('#output').textContent = errorPrefix + x.message;
      }
    };
  };
}
const q = (root, selector) => root.querySelector(selector);
const qa = (root, selector) => [...root.querySelectorAll(selector)];

function dateInput(date) {
  const year = String(date.getFullYear()).padStart(4, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function setResult(root, result) {
  root.toolResult = result;
  root.dispatchEvent(new Event('result-change'));
}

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

  function loadScript(src) {
    if (loadedScripts.has(src)) return loadedScripts.get(src);
    const task = new Promise((resolve, reject) => {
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
    if (!window[dep.global]) {
      loadedScripts.delete(dep.src);
      throw new Error(`${dep.label}不可用`);
    }
  }

  function toolGuide(tool) {
    return GUIDES[tool.cat] || ['输入内容', '执行处理', '查看结果'];
  }

  function status(root, message, type = 'info') {
    const node = q(root, '.ux-status');
    if (!node) return;
    node.className = `ux-status ${type}`;
    node.textContent = message;
  }

  function meaningfulOutput(root) {
    if ('toolResult' in root) return root.toolResult;
    return qa(root, '.output,pre').find(node => node.textContent?.trim())?.textContent.trim();
  }

  async function clipboardPng(output) {
    if (output instanceof Blob && output.type === 'image/png') return output;
    let canvas = output;
    if (output instanceof Blob) {
      const image = await createImageBitmap(output);
      try {
        canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d').drawImage(image, 0, 0);
      } finally {
        image.close();
      }
    }
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  async function copyResult(root) {
    const output = meaningfulOutput(root);
    if (!output) {
      status(root, '还没有可复制的结果', 'warning');
      return;
    }
    if (output instanceof HTMLCanvasElement || output instanceof Blob) {
      try {
        const blob = await clipboardPng(output);
        if (!blob || !navigator.clipboard?.write) throw new Error();
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        status(root, '图片已复制到剪贴板', 'success');
      } catch {
        status(root, '当前浏览器不支持复制图片，请使用下载按钮', 'warning');
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(output);
      status(root, '结果已复制', 'success');
    } catch {
      status(root, '复制失败，请手动选择结果', 'error');
    }
  }

  function downloadTextResult(root, tool) {
    const output = meaningfulOutput(root);
    const text = typeof output === 'string' && output;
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
    const textarea = q(root, 'textarea');
    const textInput = qa(root, 'input').find(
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
    qa(root, 'textarea').forEach((textarea) => {
      if (textarea.dataset.uxReady) return;
      textarea.dataset.uxReady = '1';
      const meta = document.createElement('div');
      meta.className = 'ux-input-meta';
      const update = () => {
        const value = textarea.value || '';
        meta.textContent = `${value.length} 字符 · ${countLines(value)} 行`;
      };
      textarea.insertAdjacentElement('afterend', meta);
      textarea.addEventListener('input', update);
      update();
    });
  }

  function addFileUtilities(root, tool) {
    qa(root, 'input[type="file"]').forEach((input) => {
      if (input.dataset.uxReady) return;
      input.dataset.uxReady = '1';
      const meta = document.createElement('div');
      meta.className = 'ux-file-meta';
      meta.textContent = '尚未选择文件';
      input.insertAdjacentElement('afterend', meta);

      let preview = null;
      input.addEventListener('file-rejected', (event) => {
        input.value = '';
        preview?.remove();
        preview = null;
        meta.textContent = event.detail;
        status(root, event.detail, 'error');
      }, { capture: true });
      input.addEventListener(
        'change',
        (event) => {
          preview?.remove();
          const files = [...(input.files || [])];
          if (!files.length) {
            meta.textContent = '尚未选择文件';
            return;
          }
          const tooLarge = files.find((file) => file.size > MAX_FILE_BYTES);
          if (tooLarge) {
            event.stopImmediatePropagation();
            input.dispatchEvent(new CustomEvent('file-rejected', { detail: '文件超过 40MB，已取消读取' }));
            return;
          }
          const total = files.reduce((sum, file) => sum + file.size, 0);
          meta.textContent = `${files.length} 个文件 · ${formatBytes(total)}`;
          status(root, files.length > 1 ? `已选择 ${files.length} 个文件` : `已选择 ${files[0].name}`, 'success');

          if (tool.cat === '图片工具' && files[0].type.startsWith('image/')) {
            preview = document.createElement('div');
            preview.className = 'ux-upload-preview';
            const url = URL.createObjectURL(files[0]);
            preview.innerHTML = `<img src="${url}" alt="上传图片预览"><div><b>${esc(files[0].name)}</b><small>${formatBytes(files[0].size)}</small></div>`;
            const img = preview.querySelector('img');
            img.onerror = () => URL.revokeObjectURL(url);
            img.addEventListener(
              'load',
              (event) => {
                const img = event.currentTarget;
                const small = img.parentElement.querySelector('small');
                small.textContent += ` · ${img.naturalWidth}×${img.naturalHeight}`;
                URL.revokeObjectURL(url);
              },
              { once: true },
            );
            meta.insertAdjacentElement('afterend', preview);
          }
        },
        { capture: true },
      );
    });
  }

  function improveInputs(root, tool) {
    qa(root, 'button').forEach((button) => {
      if (!button.type) button.type = 'button';
    });
    qa(root, 'input,textarea,select').forEach((control) => {
      if (!control.getAttribute('autocomplete')) control.setAttribute('autocomplete', 'off');
    });
    addTextareaUtilities(root);
    addFileUtilities(root, tool);

    const today = new Date();
    const dateValue = dateInput(today);
    const dateTimeValue = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    qa(root, 'input[type="date"]').forEach((input) => {
      if (!input.value) input.value = dateValue;
    });
    qa(root, 'input[type="datetime-local"]').forEach((input) => {
      if (!input.value) input.value = dateTimeValue;
    });
  }

  function observeResults(root) {
    const outputs = qa(root, '.output,pre');
    const update = () => {
      const has = !!meaningfulOutput(root);
      root.classList.toggle('ux-has-result', has);
      if (has) status(root, '处理完成，可以复制或下载结果', 'success result-ready');
      else if (q(root, '.ux-status.result-ready')) status(root, '等待生成结果');
    };
    root.addEventListener('result-change', update);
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
        const run = qa(root, 'button').find(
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
    q(root, '[data-retry]')?.addEventListener('click', reset);
  }

  return async (tool, root, reset) => {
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

return {mountTool,MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult};
})();
