import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';
import { parse } from 'acorn';
import { analyze } from 'eslint-scope';
import globals from 'globals';

const { scripts, onDemand } = JSON.parse(await readFile('runtime-assets.json'));
const [shared, css] = onDemand;
// A reference can be legal in the full source registry but absent from the shipped chunk.
const libraries = new Set(['QRCode', 'jsQR', 'marked', 'jsyaml', 'toast']);
for (const file of [shared, ...Object.values(scripts)]) {
  const tree = parse(await readFile(file, 'utf8'), { ecmaVersion: 'latest', ranges: true });
  const scope = analyze(tree, { ecmaVersion: 2022, optimistic: true }).globalScope;
  for (const { identifier: { name } } of scope.through) {
    assert.ok(Object.hasOwn(globals.browser, name) || Object.hasOwn(globals.es2022, name) || libraries.has(name),
      file + ' missing ' + name);
  }
}
const developer = scripts['tools/developer.js'];
const text = scripts['tools/text.js'];
const base = 'http://127.0.0.1/studio/';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(7000);
  const requests = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => {
    const url = route.request().url();
    if (url.startsWith('file:')) return route.continue();
    if (!url.startsWith(base)) {
      errors.push(url);
      return route.abort();
    }
    const path = new URL(url).pathname.slice('/studio/'.length) || 'index.html';
    requests.push(path);
    return route.fulfill({ path });
  });
  const assets = () => requests.filter(path => /\.(js|css)$/.test(path));
  const card = id => page.locator(`#allTools [data-id="${id}"] a`);
  await page.goto(base);
  await page.click('#allTools [data-star="json"]');
  const star = await page.locator('#favorites [data-star="json"]').elementHandle();
  await page.evaluate(() => {
    const search = document.querySelector('#search');
    search.value = '图';
    search.dispatchEvent(new InputEvent('input', { isComposing: true }));
  });
  assert.equal(await page.locator('#allTools article:visible').count(), 81);
  await page.dispatchEvent('#search', 'compositionend');
  assert.ok(await page.locator('#allTools article:visible').count() < 81);
  assert.equal(await page.isVisible('#favoriteSection'), false);
  await page.fill('#search', '');
  assert.ok(await star.evaluate(el => el.isConnected && el.getAttribute('aria-pressed') === 'true'));
  const catalog = JSON.parse(await readFile('tool-catalog.json'));
  for (const term of [' JSON ', '图', 'base64', '没有这个工具', '']) {
    await page.fill('#search', term);
    const visible = await page.locator('#allTools article:visible').evaluateAll(cards => cards.map(c => c.dataset.id));
    const expected = catalog.filter(t =>
      [t.name, t.desc, t.cat, t.keys].join(' ').toLowerCase().includes(term.trim().toLowerCase()));
    assert.deepEqual(visible, expected.map(t => t.id));
    assert.equal(await page.isVisible('#favoriteSection'), !term);
  }
  assert.deepEqual(assets(), []);

  // Hold a real module response while switching to an unrelated tool.
  const delayed = Promise.withResolvers();
  await page.route(base + text, delayed.resolve, { times: 1 });
  const requested = page.waitForRequest(base + text);
  await card('markdown').focus();
  await requested;
  const pending = await delayed.promise;
  await card('markdown').evaluate(link => link.click());
  await page.click('#backBtn');
  await card('json').evaluate(link => link.click());
  await page.waitForSelector('#formatJson');
  await pending.fallback();
  await page.waitForLoadState('networkidle');
  assert.deepEqual(assets().sort(), [shared, css, developer, text].sort());
  assert.equal(await page.locator('#toolBody .ux-tool-toolbar').count(), 1);
  assert.equal(await page.isVisible('#formatJson'), true);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.recent)), ['json']);

  await page.click('#backBtn');
  const time = scripts['tools/time.js'];
  const warm = page.waitForResponse(base + time);
  await card('timestamp').hover();
  await warm;
  await card('timestamp').click();
  await page.waitForSelector('#toolBody .ux-tool-toolbar');
  assert.equal(assets().filter(url => url === time).length, 1);

  await page.click('#backBtn');
  const design = scripts['tools/design.js'];
  await page.route(base + design, route => route.abort(), { times: 1 });
  await card('color').evaluate(link => link.click());
  await page.getByText('重新加载', { exact: true }).click();
  await page.waitForSelector('#toolBody .ux-tool-toolbar');
  assert.equal(assets().filter(url => url === shared).length, 1);

  await page.goto(pathToFileURL('index.html').href + '?tool=json');
  await page.waitForSelector('#formatJson');
  await page.fill('#input', '{"原样":true}');
  await page.click('#minifyJson');
  assert.equal(await page.textContent('#output'), '{"原样":true}');
  assert.deepEqual(errors, []);
  console.log('IME, stable favorites, chunk isolation, hover/focus reuse, retry, subpath and file: passed');
} finally {
  await browser.close();
}
