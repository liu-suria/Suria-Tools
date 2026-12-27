import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { chromium } from 'playwright-core';
import { verifyEditorRaces } from './editor-races.mjs';

const catalog = JSON.parse(await readFile('tool-catalog.json'));
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.wasm': 'application/wasm' };
const server = createServer(async (req, res) => {
  const file = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html';
  try {
    const data = await readFile(file);
    res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream');
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const page = await browser.newPage({ viewport: { width: 1366, height: 850 } });
  page.setDefaultTimeout(7000);
  const errors = [],
    requests = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) {
      errors.push('External request ' + url.origin);
      return route.abort();
    }
    requests.push(url.pathname);
    return route.continue();
  });
  const home = async () => {
    await page.click('#backBtn');
    await page.waitForSelector('#homeView:not(.hidden)');
  };
  const open = async (id) => {
    await page.locator('#allTools [data-id="' + id + '"]').evaluate((card) => card.querySelector('a').click());
    await page.waitForSelector('#toolBody .ux-tool-toolbar, #toolBody .ux-error-card');
    assert.equal(await page.locator('.ux-error-card').count(), 0, id);
    assert.equal(await page.textContent('#toolTitle'), catalog.find((t) => t.id === id).name);
  };
  await page.goto(origin);
  assert.equal(await page.locator('#allTools .tool-card').count(), catalog.length);
  await page.click('#installBtn');
  assert.match(await page.textContent('#toast'), /安装应用/);
  await page.fill('#search', 'JSON 格式化');
  assert.equal(await page.locator('#allTools .tool-card:visible').count(), 1);
  await page.click('#allTools [data-star=json]');
  await page.fill('#search', '');
  await page.click('#themeBtn');
  assert.ok(await page.locator('body.dark').count());
  assert.ok(!requests.some((p) => /\.(js|css)$/.test(p)));
  await open('json');
  await page.click('#favoriteBtn');
  assert.equal(await page.textContent('#toast'), '已取消收藏');
  await page.click('#favoriteBtn');
  assert.equal(await page.textContent('#toast'), '已收藏');
  await page.fill('#input', '{"测试":1}');
  await page.click('#formatJson');
  assert.equal(await page.textContent('#output'), '{\n  "测试": 1\n}');
  await page.goBack();
  await page.waitForSelector('#favorites [data-id=json]');
  await page.goForward();
  await page.waitForSelector('#formatJson');
  await home();
  console.log('Home, lazy loading, search, theme, favorites, JSON and history passed');
  for (const tool of catalog) {
    await open(tool.id);
    await home();
  }
  console.log(catalog.length, 'tools initialized', errors);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  await page.goto(origin + '/?tool=image-rotate');
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 24;
    return c.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#f', { name: '测试.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
  await page.waitForSelector('#dl:enabled');
  await page.click('[data-op=right]');
  await page.waitForFunction(() => document.querySelector('#meta').textContent.includes('24×32'));
  const download = page.waitForEvent('download');
  await page.click('#dl');
  const png = await readFile(await (await download).path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [24, 32]);
  console.log('390px, deep link and local WASM PNG rotation passed');
  await home();
  const file = { name: '测试.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
  await open('nine-grid');
  await page.setInputFiles('#f', file);
  await page.waitForSelector('#zip:enabled', { timeout: 15000 });
  assert.equal(await page.locator('#out article').count(), 9);
  const zipDownload = page.waitForEvent('download');
  await page.click('#zip');
  const zip = await readFile(await (await zipDownload).path());
  assert.equal(zip.readUInt16LE(zip.length - 12), 9);
  await home();
  await open('image-workbench');
  await page.setInputFiles('#f', file);
  await page.waitForSelector('#go:enabled');
  await page.uncheck('#editCompress');
  await page.check('#editFormat');
  await page.selectOption('#type', 'image/jpeg');
  await page.click('#go');
  await page.waitForSelector('#dl:visible');
  const jpgDownload = page.waitForEvent('download');
  await page.click('#dl');
  const jpg = await readFile(await (await jpgDownload).path());
  assert.equal(jpg.readUInt16BE(0), 0xffd8);
  assert.ok(requests.some((p) => p.endsWith('mozjpeg_enc.wasm')));
  assert.ok(requests.some((p) => p.endsWith('squoosh_oxipng_bg.wasm')));
  console.log('Nine PNG tiles, ZIP directory and JPEG WASM download passed');
  await page.goto(origin + '/?tool=json');
  await page.waitForSelector('#formatJson');
  await page.click('[data-ux-action=reset]');
  await page.waitForSelector('#formatJson');
  const clicks = await page.evaluate(() => {
    let clicks = 0;
    const input = document.querySelector('#input');
    document.querySelector('#formatJson').addEventListener('click', () => clicks++);
    const shortcut = (isComposing) =>
      input.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, ctrlKey: true, key: 'Enter', isComposing }),
      );
    shortcut(true);
    const composing = clicks;
    clicks = 0;
    shortcut(false);
    return [composing, clicks];
  });
  await home();
  const links = await page.locator('#allTools .tool-link').count();
  console.log({ clicks, links, errors });
  assert.deepEqual(errors, []);
  assert.deepEqual(clicks, [0, 1]);
  assert.equal(links, catalog.length);
  await open('markdown');
  await page.fill(
    '#input',
    '# 本地预览\n![图片](https://example.invalid/image.png)\n[链接](https://example.invalid/)',
  );
  await page.waitForSelector('#output h1');
  await page.waitForLoadState('networkidle');
  assert.equal(await page.getAttribute('#output a', 'href'), 'https://example.invalid/');
  assert.equal(await page.getAttribute('#output img', 'src'), null);
  await page.fill('#input', '![图片](data:image/png;base64,' + data + ')');
  await page.waitForFunction(() => document.querySelector('#output img')?.naturalWidth === 32);
  console.log('Markdown allows inline PNG and explicit links with no external requests');

  await page.route('**/runtime.*.js', (r) => r.abort(), { times: 1 });
  await page.goto(origin + '/?tool=json');
  await page.getByText('重新加载', { exact: true }).click();
  await page.waitForSelector('#formatJson');
  await home();
  await page.route('**/vendor/js-yaml.min.js', (r) => r.abort(), { times: 1 });
  await page.locator('#allTools [data-id=yaml-json] a').click();
  await page.click('[data-retry]');
  await page.fill('#input', '工具: 本地');
  await page.click('#a');
  assert.deepEqual(JSON.parse(await page.textContent('#output')), { 工具: '本地' });
  await home();
  const slow = Promise.withResolvers();
  await page.route('**/vendor/marked.min.js', slow.resolve, { times: 1 });
  await page.locator('#allTools [data-id=markdown] a').click();
  const pending = await slow.promise;
  await home();
  await open('json');
  await pending.continue();
  await page.waitForFunction(() => !!window.marked);
  await page.waitForSelector('#formatJson');
  assert.equal(await page.locator('.ux-tool-toolbar').count(), 1);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  console.log('Bundle retry, vendor retry, late dependency isolation passed');

  await home();
  await open('image-crop');
  await page.selectOption('#ratio', 'manual');
  await page.setInputFiles('#f', file);
  await page.waitForSelector('#cropUploadPreview:not(.hidden)');
  assert.ok(await page.isVisible('#manualCropSize'));
  await page.click('#go');
  await page.waitForSelector('#dl:visible');
  await home();
  await open('image-workbench');
  const reads = await page.evaluate(() => {
    const input = document.querySelector('#f');
    let count = 0;
    input.addEventListener('change', () => count++);
    const transfer = new DataTransfer();
    const file = new File(['x'], '大图.png', { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: 41 * 1024 * 1024 });
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return count;
  });
  assert.equal(reads, 0);
  assert.match(await page.textContent('.ux-file-meta'), /40MB/);
  await page.setInputFiles('#f', { ...file, buffer: Buffer.from('invalid') });
  await page.waitForFunction(() => document.querySelector('#sum').textContent === '图片读取失败');
  assert.ok(await page.isDisabled('#go'));
  await home();
  await open('long-image-stitch');
  await page.setInputFiles('#files', [file, { ...file, name: '第二张.png' }]);
  await page.waitForSelector('#generate:enabled');
  await page.uncheck('#editCompress');
  await page.selectOption('#format', 'image/png');
  await page.click('#generate');
  const stitched = page.waitForEvent('download');
  await page.click('#result [data-output]');
  const result = await readFile(await (await stitched).path());
  assert.deepEqual([result.readUInt32BE(16), result.readUInt32BE(20)], [32, 48]);
  console.log('Crop, oversized and invalid file handling, two-image stitch passed');
  await verifyEditorRaces(page, origin, file);
  assert.deepEqual(errors, []);
} catch (error) {
  const page = browser?.contexts()[0]?.pages()[0];
  if (page)
    console.error(
      await page.evaluate(() => ({
        query: location.search,
        toast: document.querySelector('#toast')?.textContent,
        tool: document.querySelector('#toolBody')?.innerText.slice(-500),
        buttons: [...document.querySelectorAll('#toolBody button')].map((b) => [b.id, b.disabled, b.clientWidth]),
      })),
    );
  throw error;
} finally {
  await browser?.close();
  server.close();
}
