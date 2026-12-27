import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = file => readFileSync(file, 'utf8');
const { scripts } = JSON.parse(read('runtime-assets.json'));
const dates = read('tools/shared.js') + '\n' + read('tools/time.js');

for (const zone of ['Asia/Shanghai', 'America/Los_Angeles']) {
  test('calendar arithmetic and birthdays in ' + zone, t => {
    const previous = process.env.TZ;
    t.after(() => {
      if (previous === undefined) delete process.env.TZ;
      else process.env.TZ = previous;
    });
    process.env.TZ = zone;
    class Today extends Date {
      constructor(...args) { super(...(args.length ? args : [2026, 0, 1, 0, 30])); }
    }
    const nodes = {};
    const root = { querySelector: key => nodes[key] ??= {} };
    const run = code => vm.runInNewContext(dates + '\n' + code, { Date: Today, root });
    run('extraDateAdd(root)');
    root.querySelector('#d').value = '2026-01-01';
    root.querySelector('#n').value = '0';
    nodes['#go'].onclick();
    assert.equal(nodes['#output'].textContent, '2026-01-01');
    for (const value of ['1900-01-01', '12026-01-01', '0096-02-29']) {
      root.querySelector('#d').value = value;
      nodes['#go'].onclick();
      assert.equal(nodes['#output'].textContent, value);
    }
    assert.equal(run("calendarDays(parseLocalDate('1900-01-01'), parseLocalDate('2026-01-01'))"), 46021);
    assert.equal(run("calendarDays(parseLocalDate('12026-01-01'), parseLocalDate('12026-01-02'))"), 1);
    run('ageTool(root)');
    root.querySelector('#birth').value = '2000-01-02';
    nodes['#go'].onclick();
    assert.match(nodes['#output'].textContent, /年龄：25 岁/);
    const count = run('countWorkdays');
    for (let length = 1; length <= 60; length++) {
      const start = new Date(2026, 2, 1), end = new Date(2026, 2, length);
      let expected = 0;
      for (let i = 1; i <= length; i++)
        if (![0, 6].includes(new Date(2026, 2, i).getDay())) expected++;
      assert.equal(count(start, end), expected);
      assert.equal(count(end, start), expected);
    }
  });
}
test('Base64 ships without canvas codecs', () => {
  assert.ok(!read(scripts['tools/image-base64.js']).includes('mozjpegAt'));
});
test('JPEG probes share one pixel read per workbench export', async () => {
  let reads = 0, probes = 0;
  const canvas = { getContext: () => ({ getImageData: () => { reads++; return {}; } }) };
  const encode = vm.runInNewContext([read('tools/image-io.js'), read('tools/image-workbench.js'),
    'mozjpegAt = fake; encodeJpegTarget'].join('\n'), {
    fake: () => { probes++; return { size: 1 }; },
  });
  await encode(canvas, 1000000);
  assert.ok(probes > 1);
  assert.equal(reads, 1);
});
