import assert from 'node:assert/strict';
import test from 'node:test';

export async function verifyHealth(page, base) {
  const open = async id => {
    await page.goto(base + '?tool=' + id);
    await page.waitForSelector('.ux-tool-toolbar');
  };
  const load = async () => {
    await open('image-workbench');
    const data = await page.evaluate(() => document.createElement('canvas').toDataURL('image/webp').split(',')[1]);
    await page.setInputFiles('#f', { name: 'test.webp', mimeType: 'image/webp', buffer: Buffer.from(data, 'base64') });
    await page.waitForSelector('#go:enabled');
    await page.uncheck('#editCompress');
  };
  const generate = async () => {
    await load();
    await page.click('#go');
    await page.waitForSelector('#dl:visible');
  };
  await test('mobile navigation follows viewport and returns focus', async () => {
    await page.goto(base);
    for (const width of [1440, 1280, 1024, 768, 390]) {
      await page.setViewportSize({ width, height: 850 });
      await page.waitForFunction(mobile => document.querySelector('#sidebar').inert === mobile, width <= 840);
      if (width > 840) continue;
      await page.click('#menuBtn');
      assert.equal(await page.getAttribute('#menuBtn', 'aria-expanded'), 'true');
      await page.focus('#themeBtn');
      await page.keyboard.press('Escape');
      assert.ok(await page.locator('#menuBtn:focus').count());
      assert.equal(await page.getAttribute('#menuBtn', 'aria-expanded'), 'false');
    }
  });
  await page.setViewportSize({ width: 1280, height: 850 });
  await test('QR edits disable stale downloads synchronously', async () => {
    await open('qr');
    await page.waitForSelector('#qrDownload:enabled');
    await page.fill('#qrText', '');
    assert.ok(await page.isDisabled('#qrDownload'));
    await page.fill('#qrText', 'new');
    await page.waitForSelector('#qrDownload:enabled');
  });
  await test('locked fields preserve values and cannot receive focus', async () => {
    for (const id of ['image-workbench', 'long-image-stitch']) {
      await open(id);
      await page.fill('#target', '321');
      await page.uncheck('#editCompress');
      assert.ok(await page.isDisabled('#target'));
      await page.check('#editCompress');
      assert.equal(await page.inputValue('#target'), '321');
    }
  });
  await test('WebP defaults to PNG and releases its preview on edit', async () => {
    await generate();
    const download = page.waitForEvent('download');
    await page.click('#dl');
    assert.equal((await download).suggestedFilename(), 'test-target.png');
    const url = await page.getAttribute('#out img', 'src');
    await page.fill('#w', '100');
    assert.equal(await page.evaluate(url => fetch(url).then(() => true, () => false), url), false);
  });
  await test('upload previews are not results and oversized replacement cancels downloads', async () => {
    await load();
    await page.click('[data-ux-action="copy"]');
    assert.match(await page.textContent('.ux-status'), /还没有可复制的结果/);
    await page.click('#go');
    await page.waitForSelector('#dl:visible');
    await page.evaluate(() => {
      const file = new File(['x'], 'big.png', { type: 'image/png' });
      Object.defineProperty(file, 'size', { value: 41 * 1024 * 1024 });
      const data = new DataTransfer();
      data.items.add(file);
      const input = document.querySelector('#f');
      input.files = data.files;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    });
    assert.ok(await page.isHidden('#dl'));
    assert.ok(await page.isDisabled('#go'));
  });
  await test('dimensions are checked before canvas allocation', async () => {
    await load();
    await page.uncheck('#lock');
    await page.evaluate(() => {
      const create = document.createElement.bind(document);
      document.createElement = (tag, ...args) => {
        if (tag === 'canvas') throw Error('unexpected allocation');
        return create(tag, ...args);
      };
    });
    for (const [w, h] of [[12001, 1], [6000, 4001]]) {
      await page.fill('#w', String(w));
      await page.fill('#h', String(h));
      await page.click('#go');
      assert.match(await page.textContent('#out'), /12000|2400 万/);
    }
  });
  await test('late Base64 reads cannot restore cleared or edited results', async () => {
    await open('base64-image');
    const state = await page.evaluate(async () => {
      const q = id => document.getElementById(id);
      const pending = [];
      window.Image = class {
        set src(value) { pending.push(() => this.onload()); }
      };
      q('base64ImageInput').value = 'iVBORw0KGgo=';
      const job = q('decodeBase64Image').onclick();
      q('base64ImageInput').dispatchEvent(new Event('input'));
      pending.shift()();
      await job;
      return q('downloadDecodedImage').disabled;
    });
    assert.ok(state);
  });
  await test('Base64 encode ignores stale success and failure after replacement or clear', async () => {
    await open('base64-image');
    const state = await page.evaluate(async () => {
      const q = id => document.getElementById(id);
      const readers = [];
      window.FileReader = class {
        readAsDataURL() { readers.push(this); }
      };
      const input = q('imageBase64File');
      const select = name => {
        const data = new DataTransfer();
        data.items.add(new File(['x'], name, { type: 'image/png' }));
        input.files = data.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return readers.at(-1);
      };
      const late = select('late.png');
      const failed = select('failed.png');
      const current = select('current.png');
      const source = document.createElement('canvas').toDataURL();
      const ready = new Promise(resolve => {
        const observer = new MutationObserver(() => {
          if (q('imageBase64EncodeMeta').dataset.state === 'success') {
            observer.disconnect();
            resolve();
          }
        });
        observer.observe(q('imageBase64EncodeMeta'), { attributes: true });
      });
      current.result = source;
      current.onload();
      await ready;
      failed.onerror();
      await Promise.resolve();
      const status = q('imageBase64EncodeMeta').dataset.state;
      const value = q('imageBase64Output').value;
      q('clearImageBase64').click();
      late.result = source;
      late.onload();
      await new Promise(requestAnimationFrame);
      return [status, value === source, q('imageBase64Output').value, q('imageBase64EncodeMeta').textContent];
    });
    assert.deepEqual(state, ['success', true, '', '等待选择图片']);
  });
}
