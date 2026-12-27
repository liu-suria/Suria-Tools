import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

test('guards reject stale files, duplicate IDs, cross-tool imports and network calls', (t) => {
  const cwd = mkdtempSync(join(tmpdir(), 'suria-guards-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const path of [
    'scripts',
    'tools',
    'vendor',
    'home.js',
    'base.css',
    'home.css',
    'navigation.css',
    'polish.css',
  ]) {
    cpSync(path, join(cwd, path), { recursive: true });
  }
  function invoke(...args) {
    return spawnSync(process.execPath, args, { cwd, encoding: 'utf8' });
  }
  const build = invoke('scripts/build.mjs');
  assert.equal(build.status, 0, build.stderr);
  appendFileSync(join(cwd, 'index.html'), 'stale');
  const stale = invoke('scripts/build.mjs', '--check');
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /index.html is stale/);
  const probe = join(cwd, 'tools', 'probe.js');
  writeFileSync(probe, "function probe(){ return [jsonWorkbench,fetch('/anything')]; }");
  const boundary = invoke(resolve('tests/boundaries.mjs'));
  assert.notEqual(boundary.status, 0);
  assert.match(boundary.stderr, /probe.js -> developer.js/);
  assert.match(boundary.stderr, /unexpected global fetch/);
  const registry = join(cwd, 'tools', 'registry.js');
  writeFileSync(registry, readFileSync(registry, 'utf8').replace("'image-rotate'", "'image-workbench'"));
  const duplicate = invoke('scripts/build.mjs');
  assert.notEqual(duplicate.status, 0);
  assert.match(duplicate.stderr, /Duplicate tool IDs/);
});
