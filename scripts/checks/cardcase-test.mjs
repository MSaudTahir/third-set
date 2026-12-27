// Opens the deck from the home screen, screenshots every shelf so the art can be reviewed, follows
// the tabs, opens a card and swaps a favourite. Usage: bun scripts/checks/cardcase-test.mjs [output folder]
import { chromePath } from '../lib/chrome.mjs';
import { enter } from '../lib/enter.mjs';
import { chromium } from 'playwright-core';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.argv[2] || process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, extra); };

await Promise.all([['desktop', { width: 1280, height: 860 }], ['phone', { width: 375, height: 740 }]].map(async ([name, viewport]) => {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2 })).newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (e) => check(`${name}: no page errors`, false, e.message));
  await page.goto(URL);
  await enter(page, 'Ann');
  await page.click('[data-tab=decks]');
  await page.waitForSelector('.home-deck');
  await page.waitForTimeout(700);
  await page.locator('.held-box').click();
  check(`${name}: tapping the box opens it`, await page.locator('.held-box .deck-box.open').count() === 1);
  await page.locator('.held-box').click();
  check(`${name}: and closes it`, await page.locator('.held-box .deck-box.open').count() === 0);
  const ms = await page.evaluate(async () => {
    const t = performance.now();
    document.querySelector('.home-deck').click();
    await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)); });
    return Math.round(performance.now() - t);
  });
  check(`${name}: opens quickly`, ms < 150, `${ms} ms`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/deck-${name}-sets.png` });
  const lit = () => page.innerText('.col-jump [aria-current]');
  check(`${name}: the first tab is lit`, await lit() === 'Sets');
  for (const [to, tab] of [[1, 'Money'], [0, 'Sets']]) {
    await page.evaluate((k) => { const el = document.querySelector('.col-shelves'); el.scrollTop = k * (el.scrollHeight - el.clientHeight); }, to);
    await page.waitForTimeout(120);
    const now = await lit();
    check(`${name}: scrolled to ${to * 100}%, the tab follows`, now === tab, now);
  }
  await page.click('.col-jump >> text=Actions');
  check(`${name}: a pressed tab is lit at once`, await lit() === 'Actions');
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${OUT}/deck-${name}-actions.png` });
  const card = page.locator('.col-shelf[data-shelf="actions"] .col-card').first();
  const picked = await card.getAttribute('title');
  await card.click();
  await page.waitForTimeout(500);
  check(`${name}: a card opens ${name === 'phone' ? 'in a sheet' : 'beside the shelves'}`, await page.locator(name === 'phone' ? '.card-sheet .col-big' : '.col-side .col-big').count() === 1);
  check(`${name}: your three are not in the way`, await page.locator('.fave-place').count() === 0);
  await page.screenshot({ path: `${OUT}/deck-${name}-open.png` });
  await page.click('.fave-btn');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/deck-${name}-swap.png` });
  await page.locator('.fave-place').nth(1).click();
  await page.waitForSelector('.fave-sheet', { state: 'detached' }); // it closes itself, and is really gone
  await page.waitForSelector('.fave-btn:has-text("Take off")');
  const fit = await page.evaluate(() => {
    const f = document.querySelector('.col-frame').getBoundingClientRect();
    return [...document.querySelectorAll('.col-side *, .card-sheet *, .col-head *')].every((e) => {
      const r = e.getBoundingClientRect();
      return !r.width || e.closest('svg') || (r.right <= f.right + 1 && r.bottom <= f.bottom + 1 && r.left >= f.left - 1);
    });
  });
  check(`${name}: nothing runs off the popup`, fit);
  if (name === 'phone') { await page.keyboard.press('Escape'); await page.waitForSelector('.card-sheet', { state: 'detached' }); check('phone: Escape closes the card and not the deck', await page.locator('.collection').count() === 1); }
  await page.click('.col-head [aria-label="Close"]');
  await page.waitForTimeout(400);
  await page.click('[data-tab=play]');
  const home = await page.locator('.home-fave').evaluateAll((els) => els.map((e) => e.title));
  check(`${name}: the swapped card is on the home screen`, home.length === 3 && home.includes(picked), home.join(', '));
  check(`${name}: the popup is gone`, await page.locator('.collection').count() === 0);
}));
await browser.close();
console.log(failed ? `${failed} CHECK(S) FAILED` : 'DECK CHECKS PASSED');
process.exit(failed ? 1 : 0);
