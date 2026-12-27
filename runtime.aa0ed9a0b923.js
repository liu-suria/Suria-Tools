'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

function uaTool(el) {
  el.innerHTML = `<div class="panel"><div class="output">${esc(navigator.userAgent)}</div><div class="actions"><button class="secondary" id="cp">复制</button></div></div>`;
  el.querySelector('#cp').onclick = () => copy(navigator.userAgent);
}
function extraQuery(el) {
  el.innerHTML = panel('JSON 对象', '查询字符串');
  el.querySelector('#controls').innerHTML = '<button id="go" class="primary">生成</button>';
  el.querySelector('#go').onclick = () => {
    try {
      el.querySelector('#output').textContent = new URLSearchParams(
        JSON.parse(el.querySelector('#input').value),
      ).toString();
    } catch (x) {
      el.querySelector('#output').textContent = x.message;
    }
  };
}
function extraIp(ip) {
  return ip.split('.').reduce((a, x) => (a << 8) + +x, 0) >>> 0;
}
function extraIpText(n) {
  return [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
}
function extraCidr(el) {
  el.innerHTML = `<div class="panel"><input id="cidr" value="192.168.1.10/24"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const parts = el.querySelector('#cidr').value.trim().split('/'),
      ip = parts[0],
      bits = Number(parts[1]),
      octets = ip.split('.').map(Number);
    if (
      parts.length !== 2 ||
      octets.length !== 4 ||
      octets.some((x) => !Number.isInteger(x) || x < 0 || x > 255) ||
      !Number.isInteger(bits) ||
      bits < 0 ||
      bits > 32
    )
      return (el.querySelector('#output').textContent = '请输入有效 IPv4/CIDR，例如 192.168.1.10/24');
    const mask = bits === 0 ? 0 : (0xffffffff << (32 - bits)) >>> 0,
      n = extraIp(ip),
      net = n & mask,
      b = (net | ~mask) >>> 0;
    el.querySelector('#output').textContent =
      `子网掩码：${extraIpText(mask)}\n网络地址：${extraIpText(net)}\n广播地址：${extraIpText(b)}\n地址数：${2 ** (32 - bits)}`;
  };
}
function urlParserWorkbench(root) {
  root.innerHTML = `<div class="quality-stack"><section class="panel"><label>URL 地址<input id="urlValue" value="https://example.com/tools/image?quality=80&format=webp#preview"></label><div class="actions"><button id="go" class="primary">解析 URL</button></div></section><section class="panel"><div id="output" class="output quality-url-output"></div></section></div>`;
  q(root, '#go').onclick = () => {
    try {
      const url = new URL(q(root, '#urlValue').value.trim());
      const rows = [
        ['协议', url.protocol],
        ['主机', url.host],
        ['域名', url.hostname],
        ['端口', url.port || '默认'],
        ['路径', url.pathname],
        ['查询字符串', url.search || '无'],
        ['锚点', url.hash || '无'],
      ];
      const params = [...url.searchParams.entries()];
      q(root, '#output').innerHTML =
        `<div class="quality-table">${rows.map(([key, value]) => `<div><b>${key}</b><code>${esc(value)}</code></div>`).join('')}</div>${params.length ? `<h4>查询参数</h4><div class="quality-table">${params.map(([key, value]) => `<div><b>${esc(key)}</b><code>${esc(value)}</code></div>`).join('')}</div>` : ''}`;
    } catch (error) {
      q(root, '#output').textContent = `URL 无效：${error.message}`;
    }
  };
  q(root, '#go').click();
}

return {
"url-parser":{...{"id":"url-parser","name":"URL 解析","cat":"网络工具","icon":"⛓","sample":"https://example.com:443/tools/image?quality=80#preview"},render:urlParserWorkbench},
"query-builder":{...{"id":"query-builder","name":"查询参数构建","cat":"网络工具","icon":"?","sample":"{\"q\":\"Suria Tools\",\"page\":1,\"category\":\"图片工具\"}"},render:extraQuery},
"ip-cidr":{...{"id":"ip-cidr","name":"IPv4 CIDR 计算","cat":"网络工具","icon":"CIDR"},render:extraCidr},
"ua":{...{"id":"ua","name":"User-Agent","cat":"网络工具","icon":"UA"},render:uaTool}
};
};
