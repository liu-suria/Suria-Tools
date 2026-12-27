// Template contents are inert. Drop resource-bearing markup before attaching any nodes.
function markdownPreview(source) {
  const template = document.createElement('template');
  template.innerHTML = marked.parse(source);
  const fragment = template.content;
  fragment
    .querySelectorAll('script,style,iframe,object,embed,form,link,meta,base,svg,math,template')
    .forEach((node) => node.remove());
  for (const node of fragment.querySelectorAll('*')) {
    for (const { name, value } of [...node.attributes]) {
      if (name === 'href' && node.localName === 'a') {
        try {
          if (
            ['http:', 'https:', 'mailto:', 'tel:'].includes(new URL(value, document.baseURI).protocol) ||
            value.startsWith('#')
          )
            continue;
        } catch {}
      }
      if (name === 'src' && node.localName === 'img' && /^data:image\//i.test(value)) continue;
      if (['alt', 'title', 'colspan', 'rowspan', 'align', 'start', 'disabled', 'checked', 'type'].includes(name))
        continue;
      if (name === 'class' && node.localName === 'code' && /^language-[\w-]+$/.test(value)) continue;
      node.removeAttribute(name);
    }
  }
  return fragment;
}
function base64Tool(el) {
  textButtons(
    el,
    ['编码', (s) => {
      // TextEncoder replaces lone surrogates. Keep the original error for malformed input.
      if (Uint8Array.prototype.toBase64 && s.isWellFormed?.()) return new TextEncoder().encode(s).toBase64();
      return btoa(unescape(encodeURIComponent(s)));
    }],
    ['解码', (s) => decodeURIComponent(escape(atob(s.trim())))],
  );
}
function urlTool(el) {
  textButtons(el, ['编码', encodeURIComponent], ['解码', decodeURIComponent]);
}
function unicodeTool(el) {
  textButtons(
    el,
    ['转 Unicode', (s) => [...s].map((c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`).join('')],
    ['转文本', (s) => s.replace(/\\u([\da-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)))],
  );
}
function htmlEntityTool(el) {
  const d = document.createElement('textarea');
  textButtons(
    el,
    ['编码', esc],
    [
      '解码',
      (s) => {
        d.innerHTML = s;
        return d.value;
      },
    ],
  );
}
function markdownTool(el) {
  el.innerHTML = panel('Markdown', '预览');
  el.querySelector('#input').oninput = () =>
    el.querySelector('#output').replaceChildren(markdownPreview(el.querySelector('#input').value));
  el.querySelector('#input').value = '# Suria Tools\n\n输入 Markdown 即时预览。';
  el.querySelector('#input').dispatchEvent(new Event('input'));
}
function textStatsTool(el) {
  el.innerHTML = `<div class="panel"><textarea id="input"></textarea><div id="output" class="output"></div></div>`;
  const r = () => {
    const s = el.querySelector('#input').value;
    const words = /[A-Za-z]+(?:'[A-Za-z]+)?/g;
    let wordCount = 0, spaces = 0;
    while (words.test(s)) wordCount++;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code === 32 || (code >= 9 && code <= 13) || (code >= 160 && /\s/.test(s[i]))) spaces++;
    }
    el.querySelector('#output').textContent =
      `字符：${s.length}\n非空格字符：${s.length - spaces}\n行数：${countLines(s)}\n英文单词：${wordCount}`;
  };
  el.querySelector('#input').oninput = r;
  r();
}
function caseTool(el) {
  textButtons(el, ['转大写', (s) => s.toUpperCase()], ['转小写', (s) => s.toLowerCase()]);
  el.querySelector('#controls').insertAdjacentHTML(
    'beforeend',
    '<button class="secondary" id="title">标题格式</button>',
  );
  el.querySelector('#title').onclick = () =>
    (el.querySelector('#output').textContent = el
      .querySelector('#input')
      .value.toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase()));
}
function dedupeTool(el) {
  textButtons(
    el,
    ['去重', (s) => [...new Set(s.split('\n'))].join('\n')],
    [
      '去空行',
      (s) =>
        s
          .split('\n')
          .filter((x) => x.trim())
          .join('\n'),
    ],
  );
}
function sortLinesTool(el) {
  textButtons(
    el,
    [
      '升序',
      (s) =>
        s
          .split('\n')
          .sort((a, b) => a.localeCompare(b, 'zh-CN'))
          .join('\n'),
    ],
    [
      '降序',
      (s) =>
        s
          .split('\n')
          .sort((a, b) => b.localeCompare(a, 'zh-CN'))
          .join('\n'),
    ],
  );
}
function lineNumberTool(el) {
  textButtons(
    el,
    [
      '添加行号',
      (s) =>
        s
          .split('\n')
          .map((x, i) => `${i + 1}. ${x}`)
          .join('\n'),
    ],
    [
      '移除行号',
      (s) =>
        s
          .split('\n')
          .map((x) => x.replace(/^\s*\d+[.、)]\s*/, ''))
          .join('\n'),
    ],
  );
}
function extraPrompt(el) {
  el.innerHTML = panel('原始需求', '结构化 Prompt');
  el.querySelector('#controls').innerHTML = '<button id="go" class="primary">生成</button>';
  el.querySelector('#go').onclick = () =>
    (el.querySelector('#output').textContent =
      `角色：你是一名擅长该任务的专业助手。\n\n目标：${el.querySelector('#input').value.trim()}\n\n要求：\n1. 理解目标和约束。\n2. 输出可直接使用的结果。\n3. 对不确定内容说明假设。\n4. 使用清晰结构。`);
}
function extraToken(el) {
  el.innerHTML = panel('文本', '估算结果');
  el.querySelector('#input').oninput = () => {
    const s = el.querySelector('#input').value;
    let z = 0, e = 0;
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code >= 0x4e00 && code <= 0x9fff) z++;
      else if ((code >= 48 && code <= 57) || (code >= 65 && code <= 90) || (code >= 97 && code <= 122)) e++;
    }
    el.querySelector('#output').textContent =
      `字符数：${s.length}\n粗略 Token：${Math.ceil(z * 1.1 + e / 4 + (s.length - z - e) / 3)}`;
  };
  el.querySelector('#input').dispatchEvent(new Event('input'));
}
const replaceTool = (el) => {
  el.innerHTML = `<div class="panel"><textarea id="input"></textarea><div class="form-grid"><input id="find" placeholder="查找"><input id="rep" placeholder="替换为"></div><button id="go" class="primary">替换</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const find = el.querySelector('#find').value;
    if (!find) return (el.querySelector('#output').textContent = '请输入查找内容');
    el.querySelector('#output').textContent = el
      .querySelector('#input')
      .value.split(find)
      .join(el.querySelector('#rep').value);
  };
};
const trimLinesTool = xText((s) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter((x, i, a) => x || a[i - 1])
    .join('\n'),
);
const prefixSuffixTool = (el) => {
  el.innerHTML = `<div class="panel"><textarea id="input"></textarea><div class="form-grid"><input id="pre" placeholder="前缀"><input id="suf" placeholder="后缀"></div><button id="go" class="primary">处理</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () =>
    (el.querySelector('#output').textContent = el
      .querySelector('#input')
      .value.split(/\r?\n/)
      .map((x) => el.querySelector('#pre').value + x + el.querySelector('#suf').value)
      .join('\n'));
};
const slugTool = xText((s) =>
  s
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, ''),
);
const reverseTool = xText(
  (s, i) =>
    i === 0
      ? [...s].reverse().join('')
      : i === 1
        ? s.split(/\s+/).reverse().join(' ')
        : s.split(/\r?\n/).reverse().join('\n'),
  ['字符反转', '单词反转', '行反转'],
);
const charFrequencyTool = xText((s) => {
  const m = {};
  [...s].filter((x) => !/\s/.test(x)).forEach((c) => (m[c] = (m[c] || 0) + 1));
  return Object.entries(m)
    .sort((a, b) => b[1] - a[1])
    .map((x) => `${x[0]}：${x[1]}`)
    .join('\n');
});
const jsonStringTool = xText(
  (s, i) => (i === 0 ? JSON.stringify(s).slice(1, -1) : JSON.parse(`"${s.replace(/"/g, '\\"')}"`)),
  ['转义', '反转义'],
);
const hexTextTool = xText(
  (s, i) =>
    i === 0
      ? [...new TextEncoder().encode(s)].map((x) => x.toString(16).padStart(2, '0')).join(' ')
      : new TextDecoder().decode(
          new Uint8Array(
            s
              .trim()
              .split(/\s+/)
              .map((x) => parseInt(x, 16)),
          ),
        ),
  ['文本转 Hex', 'Hex 转文本'],
);
const binaryTextTool = xText(
  (s, i) =>
    i === 0
      ? [...new TextEncoder().encode(s)].map((x) => x.toString(2).padStart(8, '0')).join(' ')
      : new TextDecoder().decode(
          new Uint8Array(
            s
              .trim()
              .split(/\s+/)
              .map((x) => parseInt(x, 2)),
          ),
        ),
  ['文本转二进制', '二进制转文本'],
);
const promptCompressTool = xText((s) =>
  s
    .replace(/\s+/g, ' ')
    .replace(/(?:请|帮我|麻烦你)[，,]?/g, '')
    .trim(),
);
const uriFullTool = xText((s, i) => (i === 0 ? encodeURI(s) : decodeURI(s)), ['编码', '解码']);
