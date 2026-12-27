import assert from 'node:assert/strict';

export async function verifyStitchRaces(page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 24;
    return canvas.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#files', ['a.png', 'b.png'].map(name => ({
    name, mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })));
  await page.waitForSelector('#generate:enabled');

  // Pause a real encode at its callback. Await the job itself, not a timing delay.
  const observations = await page.evaluate(async () => {
    const q = selector => document.querySelector('#toolBody ' + selector);
    const change = (selector, value, type = 'change') => {
      q(selector).value = value;
      q(selector).dispatchEvent(new Event(type));
    };
    const original = HTMLCanvasElement.prototype.toBlob;
    const results = [];
    try {
      for (const edit of [
        () => change('#direction', 'horizontal'),
        () => change('#target', '250', 'input'),
        () => q('#clear').click(),
      ]) {
        change('#format', results.length < 2 ? 'image/webp' : 'image/png');
        const held = Promise.withResolvers();
        let calls = 0;
        HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
          if (++calls > 1) return original.call(this, done, ...args);
          original.call(this, blob => held.resolve(() => done(blob)), ...args);
        };
        if (q('#generate').disabled) throw Error('Unexpected disabled export');
        const pending = q('#generate').onclick();
        const release = await held.promise;
        edit();
        // Start a replacement while the previous callback is still held.
        let newer;
        if (!results.length) {
          q('#editCompress').click();
          const second = Promise.withResolvers();
          HTMLCanvasElement.prototype.toBlob = function (done, ...args) {
            original.call(this, blob => second.resolve(() => done(blob)), ...args);
          };
          if (q('#generate').disabled) throw Error('Cannot start a replacement');
          const replacement = q('#generate').onclick();
          const finish = await second.promise;
          HTMLCanvasElement.prototype.toBlob = original;
          newer = { pending: replacement, finish };
        }
        const status = q('#status').textContent;
        release();
        await pending;
        results.push({
          calls,
          sameStatus: q('#status').textContent === status,
          downloads: q('#result').childElementCount + q('#outputActions').childElementCount,
          disabled: q('#generate').disabled,
        });
        if (newer) {
          newer.finish();
          await newer.pending;
          if (!q('#result [data-output]') || q('#generate').disabled) throw Error('Missing replacement');
          q('#editCompress').click();
        }
      }
    } finally {
      HTMLCanvasElement.prototype.toBlob = original;
    }
    return results;
  });
  assert.deepEqual(observations, [true, false, true].map(disabled => ({
    calls: 1, sameStatus: true, downloads: 0, disabled,
  })));
}
