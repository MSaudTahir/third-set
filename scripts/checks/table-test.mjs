// The table with 2 to 5 players on phones and a desktop: every card and name on its own mat and on
// screen, nothing on top of anything, names readable, and a name brings its mat closer. The table
// is dressed with a made-up mid-game view.
import { chromium } from 'playwright-core';
import { chromePath } from '../lib/chrome.mjs';
import { enter, toHost } from '../lib/enter.mjs';
const URL = process.env.MD_URL || 'http://localhost:3400';
const OUT = process.env.OUT || '.check-output';
const browser = await chromium.launch({ executablePath: chromePath(), headless: true });
let failed = 0;

async function run([label, width, height]) {
  const phone = width < 600;
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
  ctx.setDefaultTimeout(9000);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => { failed++; console.log('page error', e.message); });
  await p.goto(URL);
  await enter(p, 'Ann');
  await toHost(p); await p.click('.vis-seg >> text=Computer');
  await p.click('.rival-row button:text-is("4")');
  await p.click('text=Play the computer');
  await p.waitForSelector('.table-scene');
  await p.waitForTimeout(2600);
  const full = await p.evaluate(() => structuredClone(window.__mdStore.getState().view));
  for (const n of [2, 3, 4, 5]) {
    for (const each of [5, 9]) {
      await p.evaluate(({ full: view, n: count, each: cards }) => {
        const card = window.__mdCardById;
        view.players = view.players.slice(0, count);
        view.order = view.order.filter((pid) => view.players.some((x) => x.id === pid));
        const mine = new Set(view.players.find((x) => x.id === view.you).hand);
        const free = Array.from({ length: 106 }, (_, i) => `c${i}`).filter((id) => !mine.has(id));
        const props = free.filter((id) => card(id).kind === 'property' && card(id).colors !== 'any');
        const cash = free.filter((id) => card(id).kind === 'money');
        view.players.forEach((x, i) => {
          x.name = ['Ann', 'Benedictinebro', 'Cat', 'Evangeline', 'Dan'][i];
          x.sets = [];
          for (const id of props.splice(0, Math.min(cards, Math.floor(36 / count)))) {
            const [color] = card(id).colors, set = x.sets.find((q) => q.color === color);
            if (set) set.cards.push(id); else x.sets.push({ color, cards: [id], house: null, hotel: null });
          }
          x.bank = cash.splice(0, 3);
        });
        Object.assign(view, { events: [], turn: view.you, pending: null, turnNo: view.turnNo + 40 });
        window.__mdStore.setState({ view, targeting: null });
      }, { full, n, each });
      await p.waitForTimeout(700);
      const { cardWidth, ...faults } = await p.evaluate(() => {
        const box = (e) => e.getBoundingClientRect();
        const inside = (a, b, by = 1) => a.left >= b.left - by && a.right <= b.right + by && a.top >= b.top - by && a.bottom <= b.bottom + by;
        const hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1.5;
        const mats = [...document.querySelectorAll('.seat-zone')], scene = box(document.querySelector('.table-scene'));
        const pairs = (list) => list.reduce((t, a, i) => t + list.slice(i + 1).filter((b) => hit(a, b)).length, 0);
        const cards = [...document.querySelectorAll('.seat-zone .c3')];
        return {
          cardWidth: Math.round(box(cards[0]).width),
          sizes: new Set(cards.map((c) => Math.round(box(c).width))).size - 1,
          offMat: mats.reduce((t, m) => t + [...m.querySelectorAll('.c3, .seat-plate, .felt-tag')].filter((c) => !inside(box(c), box(m))).length, 0),
          offScreen: [...mats, document.querySelector('.center-piles .pile')].filter((m) => !inside(box(m), scene)).length,
          overlaps: pairs([...mats, ...document.querySelectorAll('.pile')].map(box)),
          onNames: mats.reduce((t, m) => { const name = m.querySelector('.seat-plate'); return t + (name ? [...m.querySelectorAll('.c3')].filter((c) => hit(box(c), box(name))).length : 0); }, 0),
          setsTouch: mats.reduce((t, m) => t + pairs([...m.querySelectorAll('.felt-stack, .bank-zone')].map(box)), 0),
          smallNames: [...document.querySelectorAll('.seat-plate strong')].filter((e) => box(e).height < 14 || box(e).width < 18).length,
          namesCut: [...document.querySelectorAll('.seat-plate')].filter((e) => e.scrollWidth > e.clientWidth + 1).length,
          hidden: cards.filter((e) => e.style.visibility === 'hidden').length,
        };
      });
      const ok = Object.values(faults).every((x) => !x);
      if (!ok) failed++;
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${label} ${n} players, ${each} cards each: cards ${cardWidth}px`, ok ? '' : JSON.stringify(faults));
      await p.screenshot({ path: `${OUT}/table-${label}-${n}-${each}.png` });
    }
  }
  // A name brings its mat closer, and the same name puts it back.
  const width0 = await p.locator('.seat-zone').nth(1).boundingBox();
  await p.locator('.seat-plate').first().click();
  await p.waitForTimeout(600);
  const width1 = await p.locator('.seat-zone').nth(1).boundingBox(), scene = await p.locator('.table-scene').boundingBox();
  const near = width1.width > width0.width * 1.1 && width1.x >= scene.x - 2 && width1.y >= scene.y - 2 && width1.x + width1.width <= scene.x + scene.width + 2;
  await p.click('.zoom-out');
  await p.waitForTimeout(600);
  const back = Math.abs((await p.locator('.seat-zone').nth(1).boundingBox()).width - width0.width) < 1;
  if (!near || !back) failed++;
  console.log(`${near && back ? 'ok  ' : 'FAIL'} ${label} a tapped name comes closer and goes back`, near && back ? '' : JSON.stringify([width0, width1, scene]));
  await ctx.close();
}

await Promise.all([['small phone', 360, 640], ['phone', 393, 852], ['desktop', 1440, 900], ['laptop', 1180, 720]].map(run));
await browser.close();
console.log(failed ? `${failed} PROBLEM(S)` : 'EVERY TABLE FITS');
process.exit(failed ? 1 : 0);
