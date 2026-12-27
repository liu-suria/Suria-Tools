import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import { crc32 } from 'node:zlib';

const context = vm.createContext({ atob, btoa, Blob, Event, TextEncoder, TextDecoder });
for (const path of JSON.parse(readFileSync('runtime-assets.json')).sourceScripts)
  vm.runInContext(readFileSync(path, 'utf8'), context, { filename: path });

function mount(id) {
  const nodes = {};
  const querySelector = (key) => nodes[key] ??= { value: '', dispatchEvent() { this.oninput(); } };
  vm.runInContext('tools', context).find(tool => tool.id === id).render({ querySelector });
  return querySelector;
}

test('word, line, character and token counts retain the original UTF-16 and whitespace rules', () => {
  const stats = mount('text-stats');
  const tokens = mount('token-estimate');
  const fragments = ["'Hello", 'World', "don't", "a'b'c'd", '9', '中文', '🌲', '\r\n', '\n', '\u00a0', '\ufeff', ' ', ''];
  let seed = 42;
  for (let length = 0; length < 128; length++) {
    let s = '';
    for (let i = 0; i < length; i++) {
      seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
      s += fragments[seed % fragments.length];
    }
    for (const q of [stats, tokens]) {
      q('#input').value = s;
      q('#input').oninput();
    }
    const words = (s.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || []).length;
    assert.equal(stats('#output').textContent,
      `字符：${s.length}\n非空格字符：${s.replace(/\s/g, '').length}\n行数：${s ? s.split('\n').length : 0}\n英文单词：${words}`);
    const z = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    const e = (s.match(/[A-Za-z0-9]+/g) || []).join('').length;
    assert.equal(tokens('#output').textContent,
      `字符数：${s.length}\n粗略 Token：${Math.ceil(z * 1.1 + e / 4 + (s.length - z - e) / 3)}`);
  }
});

test('text Base64 preserves BOM, astral symbols and invalid UTF-16 errors', () => {
  const q = mount('base64');
  function run(value, i) {
    q('#input').value = value;
    q('#controls').onclick({ target: { dataset: { i } } });
    return q('#output').textContent;
  }
  for (const text of ['', '\ufeff本地🌲a\0', '中文\n '.repeat(5000)]) {
    const encoded = Buffer.from(text).toString('base64');
    assert.equal(run(text, 0), encoded);
    assert.equal(run(encoded, 1), text);
  }
  assert.match(run('\ud800', 0), /^处理失败：/);
  assert.match(run('/w==', 1), /^处理失败：/);
});

test('regex cap preserves empty Unicode matches and captures', () => {
  const q = mount('regex');
  q('#flags').value = 'u';
  q('#pattern').value = '(?=(🌲))';
  q('#input').value = '🌲'.repeat(550);
  q('#go').onclick();
  assert.equal(q('#regexMeta').textContent, '500 个匹配');
  assert.match(q('#output').innerHTML, /500\. 空匹配<\/b><small>位置 998 · 1 个捕获组/);
  assert.equal(q('#output').innerHTML.match(/<article/g).length, 500);
});

test('stored ZIP contains matching local and central CRCs including empty and non-ASCII entries', async () => {
  const files = [Buffer.alloc(0), Buffer.from('123456789'), Buffer.from(Array.from({ length: 4097 }, (_, i) => i))]
    .map((data, i) => ({ name: `图片-${i}.png`, data }));
  const bytes = Buffer.from(await context.zipStore(files).arrayBuffer());
  let local = 0, central = bytes.readUInt32LE(bytes.length - 6);
  for (const { name, data } of files) {
    assert.equal(bytes.readUInt32LE(local + 14), crc32(data));
    assert.equal(bytes.readUInt32LE(central + 16), crc32(data));
    assert.equal(bytes.readUInt32LE(central + 42), local);
    local += 30 + Buffer.byteLength(name) + data.length;
    central += 46 + Buffer.byteLength(name);
  }
  assert.equal(central, bytes.length - 22);
});
