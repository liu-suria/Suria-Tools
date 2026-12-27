'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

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

return {
"markdown":{...{"id":"markdown","name":"Markdown 预览","cat":"文本工具","icon":"M↓","sample":"# Suria Tools\n\n- 本地处理\n- 即开即用\n- 隐私友好","dependency":{"global":"marked","src":"vendor/marked.min.js","label":"Markdown 组件"}},render:markdownTool},
"text-stats":{...{"id":"text-stats","name":"字数统计","cat":"文本工具","icon":"字","sample":"Suria Tools 是一个轻量、实用、即开即用的在线工具箱。"},render:textStatsTool},
"replace":{...{"id":"replace","name":"批量替换","cat":"文本工具","icon":"⇄","sample":"Suria Tools 工具站，Suria Tools 即开即用。"},render:replaceTool},
"trim-lines":{...{"id":"trim-lines","name":"清理空白","cat":"文本工具","icon":"⌫","sample":"  第一行  \n\n\n 第二行 "},render:trimLinesTool},
"dedupe":{...{"id":"dedupe","name":"文本去重","cat":"文本工具","icon":"≡","sample":"苹果\n香蕉\n苹果\n橙子\n香蕉"},render:dedupeTool},
"sort-lines":{...{"id":"sort-lines","name":"文本排序","cat":"文本工具","icon":"↕","sample":"橙子\n苹果\n香蕉"},render:sortLinesTool},
"case":{...{"id":"case","name":"大小写转换","cat":"文本工具","icon":"Aa","sample":"Suria Tools makes daily work easier"},render:caseTool},
"line-number":{...{"id":"line-number","name":"添加行号","cat":"文本工具","icon":"№","sample":"第一项\n第二项\n第三项"},render:lineNumberTool},
"prefix-suffix":{...{"id":"prefix-suffix","name":"前后缀处理","cat":"文本工具","icon":"±","sample":"图片压缩\n图标尺寸\n二维码生成"},render:prefixSuffixTool},
"slug":{...{"id":"slug","name":"Slug 生成","cat":"文本工具","icon":"/","sample":"Suria Tools 在线工具箱"},render:slugTool},
"reverse":{...{"id":"reverse","name":"文本反转","cat":"文本工具","icon":"↶","sample":"Suria Tools"},render:reverseTool},
"char-frequency":{...{"id":"char-frequency","name":"字符频率","cat":"文本工具","icon":"频","sample":"Suria Tools Tools"},render:charFrequencyTool},
"base64":{...{"id":"base64","name":"Base64 编解码","cat":"编码工具","icon":"B64","sample":"Suria Tools 本地工具箱"},render:base64Tool},
"url":{...{"id":"url","name":"URL 编解码","cat":"编码工具","icon":"%","sample":"https://example.com/search?q=Suria Tools&lang=zh-CN"},render:urlTool},
"uri-full":{...{"id":"uri-full","name":"完整 URI 编解码","cat":"编码工具","icon":"URI","sample":"https://example.com/工具箱/图片压缩?q=本地处理"},render:uriFullTool},
"unicode":{...{"id":"unicode","name":"Unicode 转换","cat":"编码工具","icon":"U+","sample":"你好，Suria Tools"},render:unicodeTool},
"html-entity":{...{"id":"html-entity","name":"HTML 实体转换","cat":"编码工具","icon":"&;","sample":"<strong>Suria Tools</strong>"},render:htmlEntityTool},
"json-string":{...{"id":"json-string","name":"JSON 字符串转义","cat":"编码工具","icon":"J\"","sample":"第一行\n第二行\t缩进"},render:jsonStringTool},
"hex-text":{...{"id":"hex-text","name":"Hex 文本转换","cat":"编码工具","icon":"0x","sample":"Suria Tools"},render:hexTextTool},
"binary-text":{...{"id":"binary-text","name":"二进制文本","cat":"编码工具","icon":"01","sample":"Suria"},render:binaryTextTool},
"prompt-polish":{...{"id":"prompt-polish","name":"Prompt 结构化","cat":"AI 工具","icon":"✨","sample":"帮我设计一个纯前端图片压缩工具，支持批量上传、质量调整和本地下载。"},render:extraPrompt},
"prompt-compress":{...{"id":"prompt-compress","name":"Prompt 压缩","cat":"AI 工具","icon":"压","sample":"请帮我把下面这段需求整理一下，麻烦你尽量写得清楚一些。"},render:promptCompressTool},
"token-estimate":{...{"id":"token-estimate","name":"Token 估算","cat":"AI 工具","icon":"T","sample":"Suria Tools 是一个本地优先的在线工具箱。"},render:extraToken}
};
};
