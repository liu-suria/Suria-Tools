import assert from 'node:assert/strict';
import test from 'node:test';

export async function verifyHealth(page, base) {
  const open = async id => {
    await page.goto(base + '?tool=' + id);
    await page.waitForSelector('.ux-tool-toolbar');
  };
  const png = async () => {
    const data = await page.evaluate(() => document.createElement('canvas').toDataURL().split(',')[1]);
    return { name: 'test.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
  };
  const oversize = selector => page.evaluate(selector => {
    const input = document.querySelector(selector);
    const data = new DataTransfer();
    const file = new File(['x'], 'large.png', { type: 'image/png' });
    Object.defineProperty(file, 'size', { value: 41 * 1024 * 1024 });
    data.items.add(file);
    input.files = data.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, selector);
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
    await oversize('#f');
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
  await test('SVG dimensions are checked before allocation', async () => {
    await open('svg-png');
    await page.fill('#input', '<svg xmlns="http://www.w3.org/2000/svg" width="15000" height="15000"/>');
    const result = await page.evaluate(async () => {
      const create = document.createElement.bind(document);
      document.createElement = (tag, ...args) => {
        if (tag === 'canvas') throw Error('unexpected allocation');
        return create(tag, ...args);
      };
      await document.querySelector('#go').onclick();
      return document.querySelector('#output').textContent;
    });
    assert.match(result, /12000/);
  });
  await test('recommendation follows effective dimensions and manual target survives toggles', async () => {
    await open('image-workbench');
    const file = await png();
    file.buffer = Buffer.concat([file.buffer, Buffer.alloc(2000000)]);
    await page.setInputFiles('#f', file);
    await page.waitForSelector('#go:enabled');
    const natural = await page.inputValue('#target');
    await page.fill('#w', '3000');
    const edited = await page.inputValue('#target');
    assert.notEqual(edited, natural);
    await page.uncheck('#editDimension');
    assert.equal(await page.inputValue('#target'), natural);
    await page.fill('#target', '333');
    await page.check('#editDimension');
    assert.equal(await page.inputValue('#target'), '333');
    await page.click('#recommended');
    assert.equal(await page.inputValue('#target'), edited);
  });
  await test('invalid drop clears picker, thumbnail and file summary', async () => {
    await load();
    await page.evaluate(() => {
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(new File(['x'], 'bad.gif', { type: 'image/gif' }));
      document.querySelector('.drop-zone').dispatchEvent(new DragEvent('drop', { dataTransfer }));
    });
    assert.equal(await page.locator('#f').evaluate(input => input.files.length), 0);
    assert.equal(await page.locator('.ux-upload-preview').count(), 0);
    assert.doesNotMatch(await page.textContent('.ux-file-meta'), /1 个文件/);
    assert.ok(await page.isDisabled('#go'));
  });
  await test('oversized stitch additions preserve completed and active exports', async () => {
    await open('long-image-stitch');
    const file = await png();
    await page.setInputFiles('#files', [file, { ...file, name: 'second.png' }]);
    await page.waitForSelector('#generate:enabled');
    await page.uncheck('#editCompress');
    await page.click('#generate');
    await page.waitForSelector('#result [data-output]');
    await oversize('#files');
    assert.equal(await page.locator('#result [data-output]').count(), 1);
    assert.match(await page.textContent('.ux-file-meta'), /40MB/);
    await page.evaluate(() => {
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
        window.resumeExport = () => original.call(this, done, ...args);
      };
      window.pendingExport = document.querySelector('#generate').onclick();
    });
    await page.waitForFunction(() => !!window.resumeExport);
    await oversize('#files');
    await page.evaluate(() => { window.resumeExport(); return window.pendingExport; });
    assert.equal(await page.locator('#result [data-output]').count(), 1);
  });
  await test('replacing an editor file clears stale controls and captions on rejection', async () => {
    for (const id of ['image-rotate', 'image-watermark', 'nine-grid']) {
      await open(id);
      await page.setInputFiles('#f', await png());
      const grid = id === 'nine-grid';
      if (grid) await page.waitForSelector('#zip:enabled', { timeout: 15000 });
      else await page.waitForSelector('#dl:enabled');
      await oversize('#f');
      assert.equal(await page.textContent(grid ? '#sum' : '#meta'), '请选择图片');
      assert.equal(await page.locator(grid ? '#out article' : '#preview canvas').count(), 0);
    }
  });
  await test('QR logo rejection regenerates a plain QR and reader rejection clears text', async () => {
    await open('qr');
    await page.setInputFiles('#qrIcon', await png());
    await page.waitForFunction(() => document.querySelector('#qrMeta').textContent.includes('Logo'));
    await oversize('#qrIcon');
    await page.waitForSelector('#qrDownload:enabled');
    assert.doesNotMatch(await page.textContent('#qrMeta'), /Logo/);
    const data = await page.locator('#qrFinalCanvas').evaluate(canvas => canvas.toDataURL().split(',')[1]);
    const text = await page.inputValue('#qrText');
    await open('qr-read');
    await page.setInputFiles('#file', { name: 'qr.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') });
    await page.waitForFunction(text => document.querySelector('#output').textContent === text, text);
    await oversize('#file');
    assert.equal(await page.textContent('#output'), '等待上传');
  });
  await test('selection, Base64 input and stitch spacing reflect current state', async () => {
    await load();
    assert.match(await page.textContent('.ux-status'), /已选择 test.webp/);
    await open('base64-image');
    await page.fill('#base64ImageInput', 'abc');
    assert.match(await page.textContent('#base64ImageDecodeMeta'), /转换并预览/);
    await page.fill('#base64ImageInput', '');
    assert.equal(await page.textContent('#base64ImageDecodeMeta'), '等待输入 Base64');
    await open('long-image-stitch');
    assert.equal(await page.locator('#compressFields').evaluate(el => getComputedStyle(el).marginTop), '10px');
  });
  await test('editors reject oversized decoded dimensions before painting', async () => {
    for (const id of ['image-rotate', 'image-watermark', 'nine-grid', 'image-crop']) {
      await open(id);
      const file = await png();
      await page.evaluate(() => {
        Object.defineProperties(HTMLImageElement.prototype, {
          naturalWidth: { get: () => 6000 },
          naturalHeight: { get: () => 4001 },
        });
        window.painted = false;
        CanvasRenderingContext2D.prototype.drawImage = () => { window.painted = true; };
      });
      await page.setInputFiles('#f', file);
      await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('2400 万'));
      assert.equal(await page.evaluate(() => window.painted), false, id);
    }
  });
}
