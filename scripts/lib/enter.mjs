// Gets a fresh browser past the opening and the name dialog, onto the home screen.
export async function enter(page, name) {
  await page.waitForSelector('#name-input');
  await page.fill('#name-input', name);
  await page.click('.name-dialog .btn.block');
  await page.waitForSelector('.name-dialog', { state: 'detached' });
}

// On a phone, hosting and joining each have a screen of their own behind a button on the home screen.
async function go(page, way) {
  await page.waitForSelector('.play-side, .play-screen, .go-row');
  if (await page.locator('.play-side, .play-screen').count()) return;
  await page.click(`.go-${way}`);
  await page.waitForSelector('.play-screen');
}
export const toHost = (page) => go(page, 'host');
export const toJoin = (page) => go(page, 'join');

// A card in a phone's fan is mostly under the next one: touch a part of it that shows. False if none does.
export async function tapCard(page, css) {
  const at = await page.evaluate((q) => {
    const el = document.querySelector(q);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    for (let y = 0.12; y < 0.9; y += 0.08) for (let x = 0.08; x < 0.95; x += 0.06) {
      const [px, py] = [r.left + r.width * x, r.top + r.height * y];
      if ([-9, 9].every((d) => el.contains(document.elementFromPoint(px + d, py)))) return [px, py];
    }
    return null;
  }, css);
  if (at) await page.mouse.click(...at);
  return !!at;
}
