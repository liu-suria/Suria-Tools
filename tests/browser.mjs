import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {extname} from 'node:path';
import {chromium} from 'playwright-core';

const catalog = JSON.parse(await readFile('tool-catalog.json'));
const types = {'.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.wasm':'application/wasm'};
const server = createServer(async (req,res) => {
  const file = new URL(req.url,'http://localhost').pathname.slice(1) || 'index.html';
  try {
    const data = await readFile(file);
    res.setHeader('Content-Type',types[extname(file)] || 'application/octet-stream');
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({executablePath:process.env.CHROMIUM || undefined});
  const page = await browser.newPage({viewport:{width:1366,height:850}});
  page.setDefaultTimeout(7000);
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*',route=>{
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
  const open = async id => {
    await page.locator('#allTools [data-id="'+id+'"]').evaluate(card => (card.querySelector('a') || card).click());
    await page.waitForSelector('#toolBody .ux-tool-toolbar, #toolBody .ux-error-card');
    assert.equal(await page.locator('.ux-error-card').count(),0,id);
    assert.equal(await page.textContent('#toolTitle'),catalog.find(t=>t.id===id).name);
  };
  await page.goto(origin);
  assert.equal(await page.locator('#allTools .tool-card').count(),catalog.length);
  await page.fill('#search','JSON 格式化');
  assert.equal(await page.locator('#allTools .tool-card:visible').count(),1);
  await page.click('#allTools [data-star=json]');
  await page.fill('#search','');
  await page.click('#themeBtn');
  assert.ok(await page.locator('body.dark').count());
  assert.ok(!requests.some(p=>/\.(js|css)$/.test(p)));
  await open('json');
  await page.fill('#input','{"测试":1}');
  await page.click('#formatJson');
  assert.equal(await page.textContent('#output'),'{\n  "测试": 1\n}');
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
  console.log(catalog.length,'tools initialized',errors);
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.goto(origin+'/?tool=image-rotate');
  const data = await page.evaluate(()=>{
    const c=document.createElement('canvas');
    c.width=32; c.height=24;
    return c.toDataURL().split(',')[1];
  });
  await page.setInputFiles('#f',{name:'测试.png',mimeType:'image/png',buffer:Buffer.from(data,'base64')});
  await page.waitForSelector('#dl:enabled');
  await page.click('[data-op=right]');
  await page.waitForFunction(()=>document.querySelector('#meta').textContent.includes('24×32'));
  const download = page.waitForEvent('download');
  await page.click('#dl');
  const png = await readFile(await (await download).path());
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[24,32]);
  console.log('390px, deep link and local WASM PNG rotation passed');
  await page.goto(origin+'/?tool=json');
  await page.waitForSelector('#formatJson');
  await page.click('[data-ux-action=reset]');
  await page.waitForSelector('#formatJson');
  const clicks = await page.evaluate(()=>{
    let clicks=0;
    const input=document.querySelector('#input');
    document.querySelector('#formatJson').addEventListener('click',()=>clicks++);
    const shortcut=isComposing=>input.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,ctrlKey:true,key:'Enter',isComposing}));
    shortcut(true);
    const composing=clicks;
    clicks=0;
    shortcut(false);
    return [composing,clicks];
  });
  await home();
  const links=await page.locator('#allTools .tool-link').count();
  console.log({clicks,links,errors});
  assert.deepEqual(errors,[]);
  assert.deepEqual(clicks,[0,1]);
  assert.equal(links,catalog.length);
} finally {
  await browser?.close();
  server.close();
}
