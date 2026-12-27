'use strict';
document.currentScript.suria = ({MAX_FILE_BYTES,formatBytes,esc,copy,download,panel,textButtons,countLines,zipStore,xText,q,qa,dateInput,setResult}) => {

function gradientTool(el) {
  el.innerHTML = `<div class="panel"><label>颜色 1</label><input id="a" type="color" value="#ff6f91"><label>颜色 2</label><input id="b" type="color" value="#7568ff"><label>角度</label><input id="deg" type="range" min="0" max="360" value="135"><div id="preview" style="height:150px;border-radius:16px;margin-top:14px"></div><div id="output" class="output"></div></div>`;
  const r = () => {
    const s = `linear-gradient(${el.querySelector('#deg').value}deg, ${el.querySelector('#a').value}, ${el.querySelector('#b').value})`;
    el.querySelector('#preview').style.background = s;
    el.querySelector('#output').textContent = `background: ${s};`;
  };
  ['a', 'b', 'deg'].forEach((id) => (el.querySelector(`#${id}`).oninput = r));
  r();
}
function shadowTool(el) {
  el.innerHTML = `<div class="panel"><label>水平</label><input id="x" type="range" min="-30" max="30" value="0"><label>垂直</label><input id="y" type="range" min="-30" max="30" value="12"><label>模糊</label><input id="blur" type="range" min="0" max="80" value="35"><div id="preview" style="height:150px;background:var(--panel);border-radius:18px;margin:30px"></div><div id="output" class="output"></div></div>`;
  const r = () => {
    const s = `${el.querySelector('#x').value}px ${el.querySelector('#y').value}px ${el.querySelector('#blur').value}px rgba(0,0,0,.22)`;
    el.querySelector('#preview').style.boxShadow = s;
    el.querySelector('#output').textContent = `box-shadow: ${s};`;
  };
  ['x', 'y', 'blur'].forEach((id) => (el.querySelector(`#${id}`).oninput = r));
  r();
}
function radiusTool(el) {
  el.innerHTML = `<div class="panel"><label>圆角</label><input id="r" type="range" min="0" max="100" value="24"><div id="preview" style="height:150px;background:linear-gradient(135deg,#ff6f91,#7568ff);margin-top:20px"></div><div id="output" class="output"></div></div>`;
  const r = () => {
    el.querySelector('#preview').style.borderRadius = el.querySelector('#r').value + 'px';
    el.querySelector('#output').textContent = `border-radius: ${el.querySelector('#r').value}px;`;
  };
  el.querySelector('#r').oninput = r;
  r();
}
function parseColorHex(value) {
  let h = String(value || '')
    .trim()
    .replace('#', '');
  if (h.length === 3) h = [...h].map((x) => x + x).join('');
  return /^[\da-f]{6}$/i.test(h) ? h.toLowerCase() : null;
}
function extraPalette(el) {
  el.innerHTML = `<div class="panel"><input id="c" value="#ff6f91"><button id="go" class="primary">生成</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const h = parseColorHex(el.querySelector('#c').value);
    if (!h) return (el.querySelector('#output').textContent = '请输入有效 HEX 颜色');
    const n = parseInt(h, 16),
      rgb = [n >> 16, (n >> 8) & 255, n & 255];
    el.querySelector('#output').innerHTML = Array.from({ length: 9 }, (_, i) => {
      const p = (i - 4) * 0.12,
        v = rgb.map((x) => Math.round(p < 0 ? x * (1 + p) : x + (255 - x) * p)),
        hex = '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
      return `<div style="padding:10px;background:${hex};color:${i < 4 ? 'white' : 'black'}">${hex}</div>`;
    }).join('');
  };
}
function extraLum(h) {
  const value = parseColorHex(h);
  if (!value) return NaN;
  return [0, 2, 4]
    .map((i) => parseInt(value.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((a, x, i) => a + x * [0.2126, 0.7152, 0.0722][i], 0);
}
function extraContrast(el) {
  el.innerHTML = `<div class="panel"><input id="a" value="#ffffff"><input id="b" value="#202330"><button id="go" class="primary">计算</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const a = extraLum(el.querySelector('#a').value),
      b = extraLum(el.querySelector('#b').value);
    if (!Number.isFinite(a) || !Number.isFinite(b))
      return (el.querySelector('#output').textContent = '请输入有效 HEX 颜色');
    const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    el.querySelector('#output').textContent =
      `对比度：${r.toFixed(2)}:1\n普通文本 AA：${r >= 4.5 ? '通过' : '不通过'}\n大文本 AA：${r >= 3 ? '通过' : '不通过'}`;
  };
}
function extraCssUnit(el) {
  el.innerHTML = `<div class="panel"><input id="base" type="number" min="0.0001" value="16"><input id="px" type="number" value="24"><button id="go" class="primary">换算</button><div id="output" class="output"></div></div>`;
  el.querySelector('#go').onclick = () => {
    const base = Number(el.querySelector('#base').value),
      px = Number(el.querySelector('#px').value);
    if (!Number.isFinite(base) || base <= 0 || !Number.isFinite(px))
      return (el.querySelector('#output').textContent = '请输入有效数字');
    el.querySelector('#output').textContent =
      `${px}px = ${(px / base).toFixed(4)}rem = ${(px / base).toFixed(4)}em`;
  };
}
function colorWorkbench(root) {
  root.innerHTML = `<div class="form-grid quality-color"><section class="panel"><label>选择颜色<input id="picker" type="color" value="#ff6f91"></label><label>HEX<input id="hex" value="#ff6f91" maxlength="9"></label><div class="actions"><button id="go" class="primary">应用颜色</button><button id="randomColor" class="secondary">随机颜色</button></div></section><section class="panel"><div id="colorPreview" class="quality-color-preview"></div><div class="quality-color-values"><button data-copy-color="hex"></button><button data-copy-color="rgb"></button><button data-copy-color="hsl"></button></div><div id="output" class="output"></div></section></div>`;
  const apply = (value) => {
    const rgb = parseHex(value);
    if (!rgb) return (q(root, '#output').textContent = '请输入 #RGB、#RRGGBB 或 #RRGGBBAA');
    const hex = toHex(rgb),
      hsl = rgbToHsl(rgb);
    q(root, '#picker').value = hex.slice(0, 7);
    q(root, '#hex').value = hex;
    q(root, '#colorPreview').style.background = hex;
    const values = { hex, rgb: `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`, hsl: `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)` };
    qa(root, '[data-copy-color]').forEach((button) => {
      const key = button.dataset.copyColor;
      button.textContent = values[key];
      button.onclick = () => navigator.clipboard?.writeText(values[key]);
    });
    q(root, '#output').textContent = `CSS 变量：\n--color: ${hex};\n--color-rgb: ${rgb.r} ${rgb.g} ${rgb.b};`;
  };
  q(root, '#picker').oninput = (event) => apply(event.target.value);
  q(root, '#go').onclick = () => apply(q(root, '#hex').value);
  q(root, '#randomColor').onclick = () =>
    apply(
      `#${crypto.getRandomValues(new Uint8Array(3)).reduce((text, n) => text + n.toString(16).padStart(2, '0'), '')}`,
    );
  apply('#ff6f91');
}

function parseHex(value) {
  let hex = value.trim().replace('#', '');
  if (hex.length === 3) hex = [...hex].map((char) => char + char).join('');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
    a: hex.length === 8 ? parseInt(hex.slice(6, 8), 16) : 255,
  };
}
function toHex({ r, g, b, a }) {
  const base = `#${[r, g, b].map((value) => value.toString(16).padStart(2, '0')).join('')}`;
  return a < 255 ? `${base}${a.toString(16).padStart(2, '0')}` : base;
}
function rgbToHsl({ r, g, b }) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2;
  let h = 0,
    s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = max === r ? 60 * (((g - b) / d) % 6) : max === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  }
  if (h < 0) h += 360;
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

return {
"color":{...{"id":"color","name":"颜色转换","cat":"设计工具","icon":"◉"},render:colorWorkbench},
"gradient":{...{"id":"gradient","name":"渐变生成器","cat":"设计工具","icon":"▰"},render:gradientTool},
"contrast":{...{"id":"contrast","name":"颜色对比度","cat":"设计工具","icon":"◐"},render:extraContrast},
"palette":{...{"id":"palette","name":"调色板生成","cat":"设计工具","icon":"🎨"},render:extraPalette},
"shadow":{...{"id":"shadow","name":"阴影生成器","cat":"设计工具","icon":"▱"},render:shadowTool},
"radius":{...{"id":"radius","name":"圆角生成器","cat":"设计工具","icon":"◜"},render:radiusTool},
"css-unit":{...{"id":"css-unit","name":"CSS 单位换算","cat":"设计工具","icon":"px"},render:extraCssUnit}
};
};
