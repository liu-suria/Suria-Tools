import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (file) => readFileSync(file, 'utf8');
const manifest = JSON.parse(read('runtime-assets.json'));
const catalog = JSON.parse(read('tool-catalog.json'));
const source = manifest.sourceScripts.map(read).join('\n;\n');
const context = vm.createContext({ atob, btoa, Blob, TextEncoder, TextDecoder });
const run = (expression) => vm.runInContext(expression, context);
run(source);

test('registry initializes without a DOM and matches the published catalog and shortcuts', () => {
  assert.ok(run('Object.isFrozen(tools) && tools.every(t=>Object.isFrozen(t)&&typeof t.render==="function")'));
  assert.deepEqual(
    JSON.parse(run('JSON.stringify(tools.map(({render,sample,dependency,...metadata})=>metadata))')),
    catalog,
  );
  const ids = catalog.map((t) => t.id);
  assert.deepEqual(
    [...read('index.html').matchAll(/<article class="tool-card" data-id="([^"]+)"/g)].map((m) => m[1]),
    ids,
  );
  for (const { url } of JSON.parse(read('manifest.webmanifest')).shortcuts)
    assert.ok(ids.includes(new URL(url, 'https://localhost/').searchParams.get('tool')));
});

test('JSON sorting preserves nested arrays, nulls and literal property names', () => {
  const json = '{"z":[null,{"b":2,"a":1}],"__proto__":true}';
  context.json = json;
  assert.equal(
    run('JSON.stringify(sortJsonKeys(JSON.parse(json)))'),
    '{"__proto__":true,"z":[null,{"a":1,"b":2}]}',
  );
});
test('Base64 image decoding recognizes a PNG signature and rejects malformed input', () => {
  assert.equal(run("decodeBase64('iVBORw0KGgo=').mime"), 'image/png');
  assert.throws(() => run("decodeBase64('%%%')"), /Base64 内容格式无效/);
  assert.throws(() => run("decodeBase64('data:text/plain;base64,SGk=')"), /无法识别图片格式/);
});
test('file labels and workbench tolerance keep their binary units', () => {
  assert.equal(run('formatBytes(1024)'), '1.0 KB');
  assert.equal(run('formatBytes(1048576)'), '1.00 MB');
  assert.ok(run('withinTarget(204800,0)&&!withinTarget(204801,0)'));
});
test('a completed read never paints into a newer selection or an unmounted tool', async () => {
  const bind = run('bindImageInput');
  const input = { files: [], addEventListener() {} };
  const root = { isConnected: true, querySelector: () => input };
  const pending = [],
    painted = [];
  context.loadImageFile = (file) => new Promise((resolve) => pending.push(() => resolve(file)));
  bind(
    root,
    (_, image) => painted.push(image),
    () => {},
    assert.fail,
  );
  for (let i = 0; i < 8; i++) {
    input.files = [{ i }];
    input.onchange();
  }
  for (const index of [3, 1, 6, 7, 2, 5, 4, 0]) pending[index]();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(painted, [input.files[0]]);
  const final = input.onchange();
  root.isConnected = false;
  pending.at(-1)();
  await final;
  assert.equal(painted.length, 1);
});
