// Run from the repository root with a clean git archive in .perf-base (see docs/perf-first-principles.md).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { hostname } from 'node:os';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright-core';

const roots = { base: '.perf-base', control: '.perf-base', candidate: '.' };
const labels = process.argv.includes('--baseline') ? ['base'] : Object.keys(roots);
const runs = 5;
const focus = process.argv.includes('--focus');
const results = {};
const expected = new Map();
function check(key, value) {
  const digest = createHash('sha256').update(value).digest('hex');
  if (!expected.has(key)) expected.set(key, digest);
  assert.equal(digest, expected.get(key), key);
}
const server = createServer((req, res) => {
  const [, label, ...parts] = new URL(req.url, 'http://localhost').pathname.split('/');
  try {
    const root = resolve(roots[label]);
    const file = resolve(root, parts.join('/') || 'index.html');
    assert.ok(file.startsWith(root + sep));
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm' }[extname(file)];
    const data = readFileSync(file);
    if (type?.startsWith('text/')) res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Content-Type', type || 'application/octet-stream');
    res.end(type?.startsWith('text/') ? gzipSync(data) : data);
  } catch {
    res.writeHead(404).end();
  }
});
const batch = Array.from({ length: 9 }, (_, i) => ({
  name: 'tile-' + i + '.png',
  data: Uint8Array.from({ length: 1024 ** 2 }, (_, j) => ((j * 31) ^ (j >>> 8) ^ i) & 255),
}));
const zip = {};
for (const label of labels) {
  zip[label] = runInNewContext(readFileSync(roots[label] + '/tools/shared.js', 'utf8') + '\nzipStore', { Blob, TextEncoder });
}
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
console.log(hostname(), process.version, browser.version());
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;

async function sample(label) {
  const times = {};
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    errors.push(route.request().url());
    return route.abort();
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  const throttle = (slow) => cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: slow ? 300 : 0,
    downloadThroughput: slow ? 125000 : -1, uploadThroughput: slow ? 125000 : -1,
  });
  await throttle(true);
  await page.goto(origin + '/' + label + '/');
  await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length);
  times.fcp = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0].startTime);
  const open = async (id) => {
    await page.evaluate((id) => {
      if (location.search) document.querySelector('#backBtn').click();
      const observer = new MutationObserver(() => {
        if (!document.querySelector('#toolBody .ux-tool-toolbar')) return;
        performance.mark('mounted');
        observer.disconnect();
      });
      observer.observe(document.querySelector('#toolView'), { childList: true, subtree: true });
      performance.mark('open');
      document.querySelector('#allTools [data-id="' + id + '"] a').click();
    }, id);
    await page.waitForSelector('#toolBody .ux-tool-toolbar', { state: 'attached' });
  };
  await open('json');
  Object.assign(times, await page.evaluate(() => ({
    openJson: performance.measure('tool', 'open', 'mounted').duration,
    toolBytes: performance.getEntriesByType('resource').filter(e => /\.(js|css)$/.test(e.name))
      .reduce((n, e) => n + e.encodedBodySize, 0),
  })));
  await throttle(false);
  await page.goto(origin + '/' + label + '/?tool=json');
  await page.waitForSelector('#formatJson');
  times.search = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('#allTools article')].map(c => c.dataset.id);
    localStorage.setItem('favorites', JSON.stringify(ids.slice(0, 30)));
    localStorage.setItem('recent', JSON.stringify(ids.slice(0, 20)));
    dispatchEvent(new Event('storage'));
    document.querySelector('#backBtn').click();
    const input = document.querySelector('#search');
    const queries = ['j', 'js', 'jso', 'json', '图', '图片', '图片压', '图片压缩', ''];
    const start = performance.now();
    for (let i = 0; i < 5; i++) for (const query of queries) {
      input.value = query;
      input.dispatchEvent(new Event('input'));
    }
    return performance.now() - start;
  });
  for (const id of ['json', 'diff', 'text-stats', 'token-estimate', 'base64', 'regex', 'regexDense', 'markdown', 'qr']) {
    if (focus && ['diff', 'json', 'markdown', 'qr'].includes(id)) continue;
    await open(id === 'regexDense' ? 'regex' : id);
    const [duration, digest] = await page.evaluate(async (id) => {
      const el = (s) => document.querySelector('#toolBody ' + s);
      const input = el('#input');
      const text = "Suria 中文 don't 123.45 678 912 345 678 901 234 567 890\n".repeat(60000);
      if (id === 'diff') {
        el('#a').value = text;
        el('#b').value = text.replace('123.45', '0');
      } else if (id === 'qr') {
        el('#qrText').value = 'local-1234'.repeat(50);
      } else {
        input.value = id === 'json' ? JSON.stringify(Array.from({ length: 50000 }, (_, i) => ({ i, name: '测试', tags: [1,2,3] })))
          : id === 'markdown' ? '## 工具\n\n**Suria** [本地](#a)\n\n'.repeat(2000) : text;
      }
      if (id === 'regexDense') el('#pattern').value = '\\S';
      const button = { regexDense: '#go', json: '#formatJson', diff: '#go', base64: '#a', regex: '#go' }[id];
      const start = performance.now();
      if (id === 'qr') await el('#qrGenerate').onclick();
      else if (button) el(button).click();
      else input.dispatchEvent(new Event('input'));
      const ms = performance.now() - start;
      const output = id === 'qr' ? el('#qrFinalCanvas').toDataURL() : el('#output').innerHTML;
      if (!output || (id.startsWith('regex') && document.querySelectorAll('.quality-match').length !== 500)
        || (id === 'qr' && !el('#qrMessage.success'))) throw Error(id);
      // The timer covers the event handler through the DOM write, not subsequent layout.
      document.querySelector('#backBtn').click();
      const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(output));
      return [ms, [...new Uint8Array(hash)].join(',')];
    }, id);
    times[id] = duration;
    check(id, digest);
  }
  await images(page, open, times);
  await page.close();
  assert.deepEqual(errors, []);
  const start = performance.now();
  const blob = zip[label](batch);
  times.zip = performance.now() - start;
  check('zip', new Uint8Array(await blob.arrayBuffer()));
  console.log(label, JSON.stringify(times));
  for (const [key, value] of Object.entries(times)) ((results[key] ??= {})[label] ??= []).push(value);
}
async function images(page, open, times) {
  const files = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 1536;
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < 2048; i++) {
      ctx.fillStyle = 'rgb(' + (i % 256) + ',96,' + (i % 127) + ')';
      ctx.fillRect(i, 0, 1, 1536);
    }
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 1000; i++) ctx.fillRect(i * 73 % 2048, i * 53 % 1536, 49, 13);
    return Promise.all(['png','jpeg'].map(async ext =>
      new File([await new Promise(done => canvas.toBlob(done, 'image/' + ext))], 'test.' + ext, { type: 'image/' + ext })
    )).then(files => { window.fixtures = files; return files.map(f => f.size); });
  });
  check('images', JSON.stringify(files));
  for (const [key, id] of [['crop','image-crop'], ['stitch','long-image-stitch'], ['grid','nine-grid'], ['jpeg','image-workbench'], ['png','image-workbench'], ['cancelPng','image-workbench']]) {
    if (focus && key !== 'cancelPng') continue;
    await open(id);
    times[key] = await page.evaluate(async (key) => {
      const q = s => document.querySelector('#toolBody ' + s);
      const wait = async (selector) => {
        while (!q(selector)) {
          if (performance.now() - start > 120000) throw Error(key + ' timeout: ' + selector);
          await new Promise(requestAnimationFrame);
        }
      };
      const input = q(key === 'stitch' ? '#files' : '#f');
      const transfer = new DataTransfer();
      transfer.items.add(window.fixtures[+(key === 'jpeg')]);
      if (key === 'stitch') transfer.items.add(window.fixtures[1]);
      input.files = transfer.files;
      const start = performance.now();
      input.dispatchEvent(new Event('change', { bubbles: true }));
      if (key === 'stitch') {
        await wait('#generate:enabled');
        if (q('#editCompress').checked) q('#editCompress').click();
        q('#format').value = 'image/png';
        q('#format').dispatchEvent(new Event('change'));
        q('#generate').click();
        await wait('#result [data-output]');
      } else if (key === 'grid') {
        await wait('#zip:enabled');
        if (q('#out').children.length !== 9) throw Error(key);
      } else {
        await wait(key === 'crop' ? '#cropUploadPreview:not(.hidden)' : '#go:enabled');
        if (key === 'cancelPng') {
          q('#unit').value = '1024';
          q('#target').value = '100';
          q('#target').dispatchEvent(new Event('input'));
          const pending = q('#go').onclick();
          const reset = performance.now();
          q('#reset').click();
          await pending;
          if (!q('#dl.hidden') || !q('#go:enabled')) throw Error('Stale export');
          return performance.now() - reset;
        }
        q('#go').click();
        await wait('#dl:not(.hidden):enabled');
      }
      return performance.now() - start;
    }, key);
    if (['jpeg', 'png', 'crop', 'grid'].includes(key)) {
      const digests = await page.evaluate(async () => Promise.all(
        [...document.querySelectorAll('#out img')].map(async img => {
          const bytes = await (await fetch(img.src)).arrayBuffer();
          return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))];
        })
      ));
      assert.equal(digests.length, key === 'grid' ? 9 : 1);
      check(key, JSON.stringify(digests));
    }
  }
}
function stats(values) {
  const sorted = values.toSorted((a,b) => a-b);
  const mean = values.reduce((a,b) => a+b) / runs;
  return [sorted[Math.floor(runs / 2)], sorted[Math.ceil(runs * .95) - 1], values.reduce((n,v) => n + (v-mean)**2, 0) / runs];
}
try {
  for (let i = 0; i < runs; i++) {
    for (const label of [...labels.slice(i % labels.length), ...labels.slice(0, i % labels.length)]) await sample(label);
  }
  for (const [key, group] of Object.entries(results)) {
    const [base, control, candidate] = labels.map(label => stats(group[label]));
    const row = [base, control, candidate].filter(Boolean).map(values => values.map(n => n.toFixed(2)).join(' / '));
    console.log('|', key, '|', row.join(' | '), '|', candidate ? (base[0] / candidate[0]).toFixed(3) + '× |' : '');
  }
} finally {
  await browser.close();
  server.close();
}
