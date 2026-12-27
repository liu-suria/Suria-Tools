'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

function yamlTool(el) {
  textButtons(
    el,
    ['YAML → JSON', (s) => JSON.stringify(jsyaml.load(s), null, 2)],
    ['JSON → YAML', (s) => jsyaml.dump(JSON.parse(s))],
  );
}
function xmlTool(el) {
  el.innerHTML = panel();
  el.querySelector('#controls').innerHTML = '<button class="primary" id="go">格式化</button>';
  el.querySelector('#go').onclick = () => {
    const s = el.querySelector('#input').value.replace(/>\s*</g, '><'),
      parts = s.replace(/</g, '\n<').trim().split('\n');
    let n = 0;
    el.querySelector('#output').textContent = parts
      .map((p) => {
        if (/^<\//.test(p)) n--;
        const r = '  '.repeat(Math.max(n, 0)) + p;
        if (/^<[^!?/][^>]*[^/]?>/.test(p) && !/<\/[^>]+>$/.test(p)) n++;
        return r;
      })
      .join('\n');
  };
}
function sqlTool(el) {
  textButtons(
    el,
    [
      '格式化',
      (s) =>
        s
          .replace(/\s+/g, ' ')
          .replace(
            /\b(SELECT|FROM|WHERE|LEFT JOIN|RIGHT JOIN|INNER JOIN|ORDER BY|GROUP BY|HAVING|LIMIT|VALUES|SET|AND|OR)\b/gi,
            '\n$1',
          )
          .trim(),
    ],
    ['压缩', (s) => s.replace(/\s+/g, ' ').trim()],
  );
}
function jwtTool(el) {
  el.innerHTML = panel('JWT Token', '解析结果');
  el.querySelector('#controls').innerHTML = '<button class="primary" id="go">解析</button>';
  el.querySelector('#go').onclick = () => {
    try {
      const dec = (s) =>
          JSON.parse(
            decodeURIComponent(
              escape(
                atob(
                  s
                    .replace(/-/g, '+')
                    .replace(/_/g, '/')
                    .padEnd(Math.ceil(s.length / 4) * 4, '='),
                ),
              ),
            ),
          ),
        [h, p] = el.querySelector('#input').value.trim().split('.');
      el.querySelector('#output').textContent =
        'Header\n' + JSON.stringify(dec(h), null, 2) + '\n\nPayload\n' + JSON.stringify(dec(p), null, 2);
    } catch {
      el.querySelector('#output').textContent = 'JWT 格式无效';
    }
  };
}
function uuidTool(el) {
  el.innerHTML = `<div class="panel"><label>数量</label><input id="num" type="number" min="1" max="100" value="5"><div class="actions"><button id="go" class="primary">生成</button><button id="cp" class="secondary">复制</button></div><pre id="output" class="output"></pre></div>`;
  const go = () =>
    (el.querySelector('#output').textContent = Array.from(
      { length: Math.min(100, +el.querySelector('#num').value || 1) },
      () => crypto.randomUUID(),
    ).join('\n'));
  el.querySelector('#go').onclick = go;
  el.querySelector('#cp').onclick = () => copy(el.querySelector('#output').textContent);
  go();
}
function hashTool(el) {
  digestUI(el, false);
}
function hmacTool(el) {
  digestUI(el, true);
}
function digestUI(el, hmac) {
  el.innerHTML = `<div class="panel"><label>文本</label><textarea id="input"></textarea>${hmac ? '<label>密钥</label><input id="key">' : ''}<label>算法</label><select id="alg"><option>SHA-256</option><option>SHA-1</option><option>SHA-512</option></select><div class="actions"><button id="go" class="primary">生成</button></div><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = async () => {
    const alg = el.querySelector('#alg').value,
      data = new TextEncoder().encode(el.querySelector('#input').value);
    let b;
    if (hmac) {
      const key = await crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(el.querySelector('#key').value),
        { name: 'HMAC', hash: alg },
        false,
        ['sign'],
      );
      b = await crypto.subtle.sign('HMAC', key, data);
    } else b = await crypto.subtle.digest(alg, data);
    el.querySelector('#output').textContent = [...new Uint8Array(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
  };
}
function diffTool(el) {
  el.innerHTML = `<div class="form-grid"><div class="panel"><label>文本 A</label><textarea id="a"></textarea></div><div class="panel"><label>文本 B</label><textarea id="b"></textarea></div></div><div class="actions"><button id="go" class="primary">比较</button></div><pre id="output" class="panel output"></pre>`;
  el.querySelector('#go').onclick = () => {
    const a = el.querySelector('#a').value.split('\n'),
      b = el.querySelector('#b').value.split('\n'),
      n = Math.max(a.length, b.length);
    el.querySelector('#output').textContent = Array.from({ length: n }, (_, i) =>
      a[i] === b[i] ? `  ${a[i] ?? ''}` : `- ${a[i] ?? ''}\n+ ${b[i] ?? ''}`,
    ).join('\n');
  };
}
function curlFetchTool(el) {
  el.innerHTML = panel('Curl 命令', 'Fetch 代码');
  el.querySelector('#controls').innerHTML = '<button id="go" class="primary">转换</button>';
  el.querySelector('#go').onclick = () => {
    const s = el.querySelector('#input').value,
      url = (s.match(/https?:\/\/[^\s'\"]+/) || [])[0] || '',
      method = (s.match(/-X\s+(\w+)/) || [])[1] || 'GET',
      body = (s.match(/(?:-d|--data)\s+['"]([^'"]+)['"]/) || [])[1];
    el.querySelector('#output').textContent =
      `fetch(${JSON.stringify(url)}, {\n  method: ${JSON.stringify(method)},${body ? `\n  body: ${JSON.stringify(body)},` : ''}\n}).then(r => r.json()).then(console.log);`;
  };
}
function extraParseCurl(s) {
  const url = (s.match(/https?:\/\/[^\s'"\\]+/) || [])[0] || '',
    method = (s.match(/-X\s+(\w+)/i) || [])[1] || 'GET',
    headers = {};
  [...s.matchAll(/-H\s+['"]([^:'"]+):\s*([^'"]+)['"]/g)].forEach((m) => (headers[m[1]] = m[2]));
  const body = (s.match(/(?:--data(?:-raw)?|-d)\s+['"]([\s\S]*?)['"](?:\s|$)/) || [])[1];
  return { url, method, headers, body };
}
function extraCurl(type) {
  return (el) => {
    el.innerHTML = panel('Curl', '结果');
    el.querySelector('#controls').innerHTML = '<button id="go" class="primary">转换</button>';
    el.querySelector('#go').onclick = () => {
      const x = extraParseCurl(el.querySelector('#input').value);
      el.querySelector('#output').textContent =
        type === 'axios'
          ? `axios({\n  url: ${JSON.stringify(x.url)},\n  method: ${JSON.stringify(x.method.toLowerCase())},\n  headers: ${JSON.stringify(x.headers, null, 2)}${x.body ? `,\n  data: ${JSON.stringify(x.body)}` : ''}\n});`
          : `requests.request(${JSON.stringify(x.method)}, ${JSON.stringify(x.url)}, headers=${JSON.stringify(x.headers)}${x.body ? `, data=${JSON.stringify(x.body)}` : ''})`;
    };
  };
}
function extraEnv(el) {
  el.innerHTML = panel('.env 或 JSON', '结果');
  el.querySelector('#controls').innerHTML =
    '<button id="a" class="primary">.env → JSON</button><button id="b" class="secondary">JSON → .env</button>';
  el.querySelector('#a').onclick = () => {
    const o = {};
    el.querySelector('#input')
      .value.split(/\r?\n/)
      .filter((x) => x && !x.trim().startsWith('#'))
      .forEach((l) => {
        const i = l.indexOf('=');
        if (i > 0)
          o[l.slice(0, i).trim()] = l
            .slice(i + 1)
            .trim()
            .replace(/^['"]|['"]$/g, '');
      });
    el.querySelector('#output').textContent = JSON.stringify(o, null, 2);
  };
  el.querySelector('#b').onclick = () => {
    try {
      el.querySelector('#output').textContent = Object.entries(JSON.parse(el.querySelector('#input').value))
        .map(([k, v]) => `${k}=${String(v).includes(' ') ? JSON.stringify(v) : v}`)
        .join('\n');
    } catch (x) {
      el.querySelector('#output').textContent = x.message;
    }
  };
}
function extraJsonPath(el) {
  el.innerHTML = `<div class="panel"><textarea id="input"></textarea><input id="path" placeholder="user.profile.name"><button id="go" class="primary">提取</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    try {
      const v = el
        .querySelector('#path')
        .value.split('.')
        .filter(Boolean)
        .reduce((o, k) => o?.[k], JSON.parse(el.querySelector('#input').value));
      el.querySelector('#output').textContent = typeof v === 'string' ? v : JSON.stringify(v, null, 2);
    } catch (x) {
      el.querySelector('#output').textContent = x.message;
    }
  };
}
function extraBase(el) {
  el.innerHTML = `<div class="panel"><input id="value" value="255"><select id="from"><option>2</option><option>8</option><option selected>10</option><option>16</option></select><button id="go" class="primary">转换</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const raw = el.querySelector('#value').value.trim(),
      base = +el.querySelector('#from').value,
      n = /^-?(?:0b[01]+|0o[0-7]+|0x[\da-f]+|\d+)$/i.test(raw) ? parseInt(raw, base) : NaN;
    el.querySelector('#output').textContent = Number.isSafeInteger(n)
      ? `二进制：${n.toString(2)}\n八进制：${n.toString(8)}\n十进制：${n}\n十六进制：${n.toString(16).toUpperCase()}`
      : '请输入有效整数';
  };
}
function extraRandom(el) {
  el.innerHTML = `<div class="panel"><div class="form-grid"><input id="min" type="number" value="1"><input id="max" type="number" value="100"></div><input id="num" type="number" value="10"><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const a = Number(el.querySelector('#min').value),
      b = Number(el.querySelector('#max').value),
      n = Number(el.querySelector('#num').value);
    if (!Number.isInteger(a) || !Number.isInteger(b) || a > b)
      return (el.querySelector('#output').textContent = '请输入有效范围：最小值不能大于最大值');
    if (!Number.isInteger(n) || n < 1 || n > 1000)
      return (el.querySelector('#output').textContent = '数量请输入 1～1000 的整数');
    el.querySelector('#output').textContent = Array.from(
      { length: n },
      () => Math.floor(Math.random() * (b - a + 1)) + a,
    ).join(', ');
  };
}
function extraLorem(el) {
  el.innerHTML = `<div class="panel"><input id="num" type="number" value="3"><select id="lang"><option value="zh">中文</option><option value="en">English</option></select><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const z = '这是用于排版和界面测试的示例文字，可以帮助检查字号、行距和阅读体验。',
      e = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Integer posuere erat a ante.';
    el.querySelector('#output').textContent = Array.from(
      { length: Math.min(20, +el.querySelector('#num').value || 1) },
      () => (el.querySelector('#lang').value === 'zh' ? z : e),
    ).join('\n\n');
  };
}
const EXTRA_MIME = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  gif: 'image/gif',
  pdf: 'application/pdf',
  json: 'application/json',
  xml: 'application/xml',
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  csv: 'text/csv',
  zip: 'application/zip',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
};
function extraMime(el) {
  el.innerHTML = `<div class="panel"><input id="ext" placeholder="png"><button id="go" class="primary">查询</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () =>
    (el.querySelector('#output').textContent =
      EXTRA_MIME[el.querySelector('#ext').value.toLowerCase().replace('.', '')] || '未收录');
}
const EXTRA_STATUS = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  301: 'Moved Permanently',
  302: 'Found',
  304: 'Not Modified',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  408: 'Request Timeout',
  409: 'Conflict',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};
function extraStatus(el) {
  el.innerHTML = `<div class="panel"><input id="code" value="404"><button id="go" class="primary">查询</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () =>
    (el.querySelector('#output').textContent = EXTRA_STATUS[el.querySelector('#code').value] || '未收录');
}
function sortJsonKeys(value, compare) {
  if (Array.isArray(value)) return value.map((item) => sortJsonKeys(item, compare));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.keys(value)
      .sort(compare)
      .map((key) => [key, sortJsonKeys(value[key], compare)]),
  );
}
function parseCsvLine(line) {
  const cells = [];
  let cell = '',
    quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && line[i + 1] === '"') {
      cell += '"';
      i++;
      continue;
    }
    if (char === '"') {
      quoted = !quoted;
      continue;
    }
    if (char === ',' && !quoted) {
      cells.push(cell);
      cell = '';
      continue;
    }
    cell += char;
  }
  if (quoted) throw new Error('CSV 引号未闭合');
  cells.push(cell);
  return cells;
}
function csvEscape(value) {
  const text = String(value ?? '');
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
function extraCsv(el) {
  el.innerHTML = panel('CSV 或 JSON', '结果');
  el.querySelector('#controls').innerHTML =
    '<button id="a" class="primary">CSV → JSON</button><button id="b" class="secondary">JSON → CSV</button>';
  el.querySelector('#a').onclick = () => {
    try {
      const lines = el.querySelector('#input').value.trim().split(/\r?\n/).filter(Boolean),
        headers = parseCsvLine(lines.shift() || '');
      if (!headers.length) throw new Error('CSV 缺少表头');
      el.querySelector('#output').textContent = JSON.stringify(
        lines.map((line) => {
          const values = parseCsvLine(line);
          return Object.fromEntries(headers.map((key, i) => [key, values[i] ?? '']));
        }),
        null,
        2,
      );
    } catch (error) {
      el.querySelector('#output').textContent = `CSV 错误：${error.message}`;
    }
  };
  el.querySelector('#b').onclick = () => {
    try {
      const data = JSON.parse(el.querySelector('#input').value);
      if (!Array.isArray(data) || data.some((row) => !row || typeof row !== 'object' || Array.isArray(row)))
        throw new Error('请输入对象数组');
      const headers = [...new Set(data.flatMap(Object.keys))];
      el.querySelector('#output').textContent = [
        headers.map(csvEscape).join(','),
        ...data.map((row) => headers.map((key) => csvEscape(row[key])).join(',')),
      ].join('\n');
    } catch (x) {
      el.querySelector('#output').textContent = x.message;
    }
  };
}
function jsonWorkbench(root) {
  root.innerHTML = `<div class="form-grid quality-json"><section class="panel"><label for="input">JSON 输入</label><textarea id="input" spellcheck="false" placeholder='{"name":"Suria Tools"}'></textarea><div class="actions"><button id="formatJson" class="primary">格式化</button><button id="minifyJson" class="secondary">压缩</button><button id="sortJson" class="secondary">键排序</button><button id="validateJson" class="secondary">校验</button></div></section><section class="panel"><div class="quality-result-head"><label>处理结果</label><span id="jsonMeta">等待输入</span></div><pre id="output" class="output"></pre></section></div>`;
  const input = q(root, '#input'),
    output = q(root, '#output'),
    meta = q(root, '#jsonMeta');
  const parse = () => JSON.parse(input.value);
  const show = (value, message) => {
    output.textContent = value;
    meta.textContent = message;
  };
  const run = (mode) => {
    try {
      const data = parse();
      const value =
        mode === 'minify'
          ? JSON.stringify(data)
          : JSON.stringify(mode === 'sort' ? sortJsonKeys(data, (a, b) => a.localeCompare(b)) : data, null, 2);
      show(
        value,
        mode === 'validate'
          ? 'JSON 格式正确'
          : `${Object.keys(data && typeof data === 'object' && !Array.isArray(data) ? data : {}).length} 个顶层字段`,
      );
    } catch (error) {
      show(`第 ${jsonErrorPosition(error, input.value)} 附近存在问题\n${error.message}`, '格式错误');
    }
  };
  q(root, '#formatJson').onclick = () => run('format');
  q(root, '#minifyJson').onclick = () => run('minify');
  q(root, '#sortJson').onclick = () => run('sort');
  q(root, '#validateJson').onclick = () => run('validate');
}

function jsonErrorPosition(error, text) {
  const match = String(error.message).match(/position\s+(\d+)/i);
  if (!match) return '未知位置';
  const pos = Number(match[1]),
    before = text.slice(0, pos),
    line = before.split('\n').length,
    column = pos - before.lastIndexOf('\n');
  return `${line} 行 ${column} 列`;
}

function regexWorkbench(root) {
  root.innerHTML = `<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>正则表达式<input id="pattern" value="\\d+(?:\\.\\d+)?"></label><label>标志<input id="flags" value="g" maxlength="6" placeholder="gim"></label></div><label>测试文本<textarea id="input" spellcheck="false" placeholder="输入要匹配的文本"></textarea></label><div class="actions"><button id="go" class="primary">测试匹配</button><button id="escapeRegex" class="secondary">转义所选文本</button></div></section><section class="panel"><div class="quality-result-head"><label>匹配结果</label><span id="regexMeta">等待测试</span></div><div id="output" class="output quality-match-list"></div></section></div>`;
  const input = q(root, '#input'),
    pattern = q(root, '#pattern'),
    flags = q(root, '#flags'),
    output = q(root, '#output'),
    meta = q(root, '#regexMeta');
  const run = () => {
    try {
      let f = [...new Set(flags.value.replace(/[^dgimsuvy]/g, ''))].join('');
      if (!f.includes('g')) f += 'g';
      const regex = new RegExp(pattern.value, f);
      const matches = [];
      for (const match of input.value.matchAll(regex)) {
        matches.push(match);
        if (matches.length === 500) break;
      }
      meta.textContent = `${matches.length} 个匹配`;
      output.innerHTML = matches.length
        ? matches
            .map(
              (match, index) =>
                `<article class="quality-match"><b>${index + 1}. ${esc(match[0] || '空匹配')}</b><small>位置 ${match.index}${match.length > 1 ? ` · ${match.length - 1} 个捕获组` : ''}</small>${match.length > 1 ? `<code>${esc(JSON.stringify(match.slice(1)))}</code>` : ''}</article>`,
            )
            .join('')
        : '没有匹配结果';
    } catch (error) {
      meta.textContent = '表达式错误';
      output.textContent = error.message;
    }
  };
  q(root, '#go').onclick = run;
  q(root, '#escapeRegex').onclick = () => {
    const selected = input.value.slice(input.selectionStart, input.selectionEnd) || input.value;
    pattern.value = selected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    run();
  };
}

function passwordWorkbench(root) {
  root.innerHTML = `<div class="quality-stack"><section class="panel"><div class="quality-inline"><label>密码长度 <output id="lengthText">20</output><input id="length" type="range" min="6" max="128" value="20"></label><label>生成数量<input id="count" type="number" min="1" max="50" value="5"></label></div><div class="quality-options"><label><input id="upper" type="checkbox" checked> 大写字母</label><label><input id="lower" type="checkbox" checked> 小写字母</label><label><input id="number" type="checkbox" checked> 数字</label><label><input id="symbol" type="checkbox" checked> 符号</label><label><input id="ambiguous" type="checkbox"> 排除易混淆字符</label></div><div class="actions"><button id="go" class="primary">生成密码</button></div></section><section class="panel"><div class="quality-result-head"><label>生成结果</label><span id="strength"></span></div><pre id="output" class="output"></pre></section></div>`;
  const length = q(root, '#length');
  length.oninput = () => (q(root, '#lengthText').textContent = length.value);
  q(root, '#go').onclick = () => {
    let chars =
      (q(root, '#upper').checked ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' : '') +
      (q(root, '#lower').checked ? 'abcdefghijklmnopqrstuvwxyz' : '') +
      (q(root, '#number').checked ? '0123456789' : '') +
      (q(root, '#symbol').checked ? '!@#$%^&*_-+=.?' : '');
    if (q(root, '#ambiguous').checked) chars = chars.replace(/[Il1O0o]/g, '');
    if (!chars) return (q(root, '#output').textContent = '至少选择一种字符类型');
    const size = Number(length.value),
      count = Math.min(50, Math.max(1, Number(q(root, '#count').value) || 1)),
      lines = Array.from({ length: count }, () => secureString(chars, size));
    q(root, '#output').textContent = lines.join('\n');
    const entropy = Math.log2(chars.length) * size;
    q(root, '#strength').textContent =
      entropy >= 100 ? '强度：很强' : entropy >= 70 ? '强度：强' : entropy >= 45 ? '强度：中等' : '强度：较弱';
  };
  q(root, '#go').click();
}

function secureString(chars, length) {
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return [...values].map((value) => chars[value % chars.length]).join('');
}
const curlAxiosTool = extraCurl('axios');
const curlPythonTool = extraCurl('python');
const jsonSortTool = xText((s) => JSON.stringify(sortJsonKeys(JSON.parse(s)), null, 2));

return {
"json":{...{"id":"json","name":"JSON 格式化","cat":"开发工具","icon":"{}","sample":"{\"name\":\"Suria Tools\",\"features\":[\"local\",\"fast\",\"private\"],\"enabled\":true}"},render:jsonWorkbench},
"yaml-json":{...{"id":"yaml-json","name":"YAML / JSON","cat":"开发工具","icon":"Y","sample":"name: Suria Tools\nfeatures:\n  - local\n  - fast\nenabled: true","dependency":{"global":"jsyaml","src":"vendor/js-yaml.min.js","label":"YAML 组件"}},render:yamlTool},
"regex":{...{"id":"regex","name":"正则测试","cat":"开发工具","icon":".*","sample":"订单号 A20260804001，金额 399.00 元"},render:regexWorkbench},
"jwt":{...{"id":"jwt","name":"JWT 解析","cat":"开发工具","icon":"JWT","sample":"eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJuYW1lIjoiU3VyaWEgVG9vbHMiLCJyb2xlIjoidXNlciJ9."},render:jwtTool},
"uuid":{...{"id":"uuid","name":"UUID 生成","cat":"开发工具","icon":"#"},render:uuidTool},
"password":{...{"id":"password","name":"随机密码","cat":"开发工具","icon":"✦"},render:passwordWorkbench},
"hash":{...{"id":"hash","name":"SHA 哈希","cat":"开发工具","icon":"⌁"},render:hashTool},
"hmac":{...{"id":"hmac","name":"HMAC 生成","cat":"开发工具","icon":"H"},render:hmacTool},
"xml":{...{"id":"xml","name":"XML 格式化","cat":"开发工具","icon":"<>","sample":"<project><name>Suria Tools</name><status>active</status></project>"},render:xmlTool},
"sql":{...{"id":"sql","name":"SQL 格式化","cat":"开发工具","icon":"SQL","sample":"SELECT id, name FROM tools WHERE category = '图片工具' ORDER BY name;"},render:sqlTool},
"curl-fetch":{...{"id":"curl-fetch","name":"Curl 转 Fetch","cat":"开发工具","icon":"↗","sample":"curl -X POST https://api.example.com/tools -H 'Content-Type: application/json' -d '{\"name\":\"Suria Tools\"}'"},render:curlFetchTool},
"curl-axios":{...{"id":"curl-axios","name":"Curl 转 Axios","cat":"开发工具","icon":"Ax"},render:curlAxiosTool},
"curl-python":{...{"id":"curl-python","name":"Curl 转 Python","cat":"开发工具","icon":"Py"},render:curlPythonTool},
"env-json":{...{"id":"env-json","name":".env / JSON","cat":"开发工具","icon":".env","sample":"APP_NAME=Suria Tools\nAPP_ENV=production\nDEBUG=false"},render:extraEnv},
"json-path":{...{"id":"json-path","name":"JSON 路径提取","cat":"开发工具","icon":"$.","sample":"{\"user\":{\"profile\":{\"name\":\"Suria\",\"role\":\"admin\"}}}"},render:extraJsonPath},
"json-sort":{...{"id":"json-sort","name":"JSON 键排序","cat":"开发工具","icon":"JS","sample":"{\"z\":1,\"a\":{\"d\":4,\"b\":2}}"},render:jsonSortTool},
"csv-json":{...{"id":"csv-json","name":"CSV / JSON","cat":"开发工具","icon":"CSV","sample":"name,category\n图片压缩,图片工具\nJSON格式化,开发工具"},render:extraCsv},
"number-base":{...{"id":"number-base","name":"进制转换","cat":"开发工具","icon":"进"},render:extraBase},
"random-number":{...{"id":"random-number","name":"随机数生成","cat":"开发工具","icon":"骰"},render:extraRandom},
"http-status":{...{"id":"http-status","name":"HTTP 状态码","cat":"开发工具","icon":"HTTP"},render:extraStatus},
"mime":{...{"id":"mime","name":"MIME 查询","cat":"开发工具","icon":"MIME"},render:extraMime},
"lorem":{...{"id":"lorem","name":"占位文本","cat":"开发工具","icon":"¶"},render:extraLorem},
"diff":{...{"id":"diff","name":"文本 Diff","cat":"开发工具","icon":"≠","sample":"第一行\n第二行\n第三行"},render:diffTool}
};
};
