import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Hold one real browser result until a newer selection has finished, without timing sleeps.
async function holdResult(page, method) {
  await page.evaluate((method) => {
    if (method === 'toBlob') {
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
        HTMLCanvasElement.prototype.toBlob = original;
        original.call(this, (blob) => (window.releaseResult = () => callback(blob)), ...args);
      };
    } else {
      const original = File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = async function () {
        delete File.prototype.arrayBuffer;
        const bytes = await original.call(this);
        await new Promise((resolve) => (window.releaseResult = resolve));
        return bytes;
      };
    }
  }, method);
}

async function releaseResult(page) {
  await page.evaluate(() => {
    window.releaseResult();
    delete window.releaseResult;
    return new Promise(requestAnimationFrame);
  });
}

export async function verifyEditorRaces(page, origin, file) {
  const a = { ...file, name: 'A.png' };
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 60;
    canvas.height = 40;
    return canvas.toDataURL().split(',')[1];
  });
  const b = { ...file, name: 'B.png', buffer: Buffer.from(data, 'base64') };
  const observed = {};
  await page.goto(origin + '/?tool=image-crop');
  await page.setInputFiles('#f', a);
  await page.waitForSelector('#cropUploadName:visible');
  await holdResult(page, 'toBlob');
  await page.click('#go');
  await page.waitForFunction(() => !!window.releaseResult);
  await page.setInputFiles('#f', b);
  await page.waitForFunction(() => document.querySelector('#cropUploadName').textContent === 'B.png');
  await releaseResult(page);
  observed.staleCrop = await page.isVisible('#dl');
  // The default crop spans 80% of B. Inspect the actual download as well as its name.
  await page.click('#go');
  await page.waitForSelector('#out img');
  const download = page.waitForEvent('download');
  await page.click('#dl');
  const crop = await download;
  assert.equal(crop.suggestedFilename(), 'B-crop.png');
  const png = await readFile(await crop.path());
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [48, 32]);

  await page.goto(origin + '/?tool=image-info');
  await holdResult(page, 'arrayBuffer');
  await page.setInputFiles('#f', a);
  await page.waitForFunction(() => !!window.releaseResult);
  await page.setInputFiles('#f', b);
  await page.waitForSelector('#table :text-is("B.png")');
  await releaseResult(page);
  observed.infoName = await page.textContent('#table > div:nth-child(2)');

  await page.goto(origin + '/?tool=icon-size-editor');
  await page.setInputFiles('#iconFile', a);
  await page.locator('.size-chips input').evaluateAll((inputs) => {
    for (const input of inputs) input.checked = input.value === '32';
  });
  await holdResult(page, 'toBlob');
  await page.click('#generateIcons');
  await page.waitForFunction(() => !!window.releaseResult);
  await page.click('#clearIcons');
  await releaseResult(page);
  observed.iconsAfterClear = await page.locator('#iconResults article').count();
  await page.setInputFiles('#iconFile', b);
  await page.click('#generateIcons');
  const icon = page.waitForEvent('download');
  await page.click('[data-icon-download="0"]');
  assert.equal((await icon).suggestedFilename(), 'B-32x32.png');

  const url = origin + '/?tool=markdown';
  await page.goto(url);
  const draft = '未保存的草稿\n\n[跳到预览](#output)';
  await page.fill('#input', draft);
  const usage = () => page.evaluate(() => JSON.parse(localStorage.usage).markdown.count);
  const before = await usage();
  await page.click('#output a');
  await page.waitForURL(url + '#output');
  observed.afterClick = await page.inputValue('#input');
  await page.goBack();
  await page.waitForURL(url);
  observed.afterBack = await page.inputValue('#input');
  await page.goForward();
  await page.waitForURL(url + '#output');
  observed.afterForward = await page.inputValue('#input');
  observed.extraVisits = (await usage()) - before;
  assert.deepEqual(observed, {
    staleCrop: false,
    infoName: 'B.png',
    iconsAfterClear: 0,
    afterClick: draft,
    afterBack: draft,
    afterForward: draft,
    extraVisits: 0,
  });
  console.log('Crop, EXIF, icon invalidation and Markdown fragment history passed');
}
