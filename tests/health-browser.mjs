import assert from 'node:assert/strict';
import test from 'node:test';

export async function verifyHealth(page, base) {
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
}
