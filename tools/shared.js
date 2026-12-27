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
