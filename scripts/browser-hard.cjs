/* Run after npm run build. Set PLAYWRIGHT_MODULE or CHROMIUM_PATH for an external installation. */
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const key = "cats-in-box-v2";
const url = pathToFileURL(`${__dirname}/../dist/index.html`).href;
const button = (scope, name) => scope.getByRole("button", { name, exact: true });
const snapshot = (page, name) => process.env.SHOT_DIR && page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const skip = (p, ms) => p.evaluate((amount) => { window.testOffset += amount; }, ms);

async function drag(page, x, y, dx, dy) {
  const cdp = await page.context().newCDPSession(page);
  const field = page.locator(".board-checker");
  const board = await field.boundingBox();
  const cell = await field.evaluate((el) => Number(el.style.getPropertyValue("--cell")));
  const point = (t) => ({ x: board.x + cell * (x + 0.5 + t * dx), y: board.y + cell * (y + 0.5 + t * dy), id: 1 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
  for (let i = 1; i <= 6; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(i / 6)] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function tapBox(p, id) {
  const badge = await p.locator(`[data-box-id="${id}"] span`).boundingBox();
  await p.touchscreen.tap(badge.x + badge.width / 2, badge.y + badge.height / 2);
}

async function openLast(p) {
  await button(p, "Уровни").tap();
  await p.waitForTimeout(150);
  await button(p, "110").tap();
  await p.waitForSelector("[data-box-id]");
  await p.waitForTimeout(360);
}

async function run(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(() => {
    window.testOffset = 0;
    const realNow = performance.now.bind(performance);
    performance.now = () => realNow() + window.testOffset;
  });
  await page.goto(url);
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({
    coins: 40, coinsTotal: 90, levels: {}, unlocked: 110, inv: { balloon: 2, eraser: 10, rocket: 2 },
    muted: true, theme: "dark", accent: "violet", best: [],
  })), key);
  await page.reload();
  const mode = button(page, "hard mode");
  const modal = page.getByRole("dialog");
  const timer = page.locator(".round-timer [role=timer]");
  const cat = page.locator("[data-cat-timer]");
  const play = (label) => button(modal, label).tap();
  await page.waitForSelector("h1");
  assert.equal(await mode.count(), 0);
  await openLast(page);
  assert.equal(await timer.count(), 0);
  await button(page, "Назад").tap();
  assert.equal(await mode.count(), 0);
  await openLast(page);
  for (const id of await page.locator("[data-box-id]").evaluateAll((els) => els.map((el) => el.dataset.boxId))) {
    await page.getByRole("button", { name: /Ластик/ }).tap();
    await tapBox(page, id);
  }
  await modal.waitFor();
  await page.waitForTimeout(1200);
  assert.doesNotMatch(await modal.innerText(), /hard mode|открыт/i);
  await play("В меню");
  await mode.waitFor();
  await page.reload();
  await mode.waitFor();
  const original = await saved(page);
  assert.deepEqual(Object.keys(original.levels), ["109"]);
  assert.ok((await mode.boundingBox()).y > (await page.locator(".menu-play").boundingBox()).y);
  assert.ok((await mode.boundingBox()).width < (await page.locator(".menu-play").boundingBox()).width);
  assert.equal(await mode.locator("svg").count(), 0);
  console.log("PASS: only a win on level 110 unlocks the button, without a notification");

  // Force the ends of the random pool without special test hooks in the game.
  await page.evaluate(() => { Math.random = () => 0; });
  await mode.tap();
  await timer.waitFor();
  assert.equal(await timer.innerText(), "00:20");
  assert.equal(await cat.innerText(), "14");
  assert.equal(await page.locator("[data-axis=y]").count(), 1);
  assert.doesNotMatch(await page.locator("body").innerText(), /Ищем|Ходы|3★|Подсказ|Выбери/);
  assert.equal(await page.locator("[title]").count(), 0);
  await page.waitForTimeout(1100);
  await button(page, "Пауза").tap();
  const paused = await timer.innerText();
  const catPaused = await cat.innerText();
  await skip(page, 65000);
  await page.waitForTimeout(1150);
  assert.equal(await timer.innerText(), paused);
  assert.equal(await cat.innerText(), catPaused);
  await play("Продолжить");
  const box = page.locator("[data-box-id='0']");
  const block = page.locator("[data-block-id='-1']");
  assert.equal(await block.locator("svg.lucide-move").count(), 1);
  const pos = (el) => el.evaluate((e) => e.style.transform);
  const start = await pos(box);
  const snow = await pos(block);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  assert.equal(await pos(box), start);
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  assert.notEqual(await pos(block), snow);
  await button(page, "Отменить ход").tap();
  assert.equal(await pos(block), snow);
  assert.notEqual(await timer.innerText(), "00:20");
  await drag(page, 1, 2, -1, 0);
  assert.notEqual(await pos(block), snow);
  await drag(page, 2, 3, 0, -2);
  await modal.waitFor();
  assert.doesNotMatch(await modal.innerText(), /Ходы/);
  assert.match(await modal.innerText(), /00:\d\d,\d\d/);
  const win = await saved(page);
  assert.ok(win.hardBest[0].timeMs >= 1000 && win.hardBest[0].timeMs < 14000);
  assert.equal(win.hardScoreTotal, win.hardBest[0].score);
  assert.deepEqual(win.levels, original.levels);
  assert.deepEqual(win.best, original.best);
  assert.equal(win.coinsTotal, original.coinsTotal + 4);
  await snapshot(page, "hard-win");
  console.log("PASS: clocks, pause, input, axis, block collisions, undo, speed record and no hints");

  await play("Заново");
  await timer.waitFor();
  assert.equal(await cat.innerText(), "14");
  await skip(page, 14100);
  await modal.waitFor();
  assert.match(await modal.innerText(), /Котик не дождался/);
  await snapshot(page, "late-cat");
  await page.keyboard.press("Escape");
  assert.ok(await modal.isVisible());
  await page.keyboard.press("r");
  assert.equal(await timer.innerText(), "00:20");
  await page.keyboard.press("Escape");
  await play("Другой уровень");
  assert.equal(await timer.innerText(), "00:30");
  assert.equal(await cat.count(), 0);
  await skip(page, 31000);
  await modal.waitFor();
  assert.match(await modal.innerText(), /Время вышло/);
  assert.deepEqual((await saved(page)).hardBest, win.hardBest);
  assert.equal((await saved(page)).hardScoreTotal, win.hardScoreTotal);
  await play("В меню");
  await page.reload();
  await button(page, "Рекорды").tap();
  await mode.tap();
  assert.equal(await mode.locator("svg").count(), 0);
  assert.equal(await page.locator(".lucide-coins,.lucide-star").count(), 0);
  assert.equal(await page.getByRole("listitem").count(), 1);
  assert.equal(await page.getByText("Суммарный счёт").count(), 1);
  assert.match(await page.locator("body").innerText(), /Уровень 1\s+00:\d\d,\d\d/);
  await snapshot(page, "hard-records");
  await button(page, "Назад").tap();
  await page.evaluate(() => { Math.random = () => 0.999999; });
  await mode.tap();
  assert.match(await page.locator("header").innerText(), /Уровень 110/);
  await button(page, "Назад").tap();
  await openLast(page);
  assert.match(await page.locator("header").innerText(), /Ходы/);
  assert.equal(await page.locator("[data-block-id],[role=timer],[data-axis]").count(), 0);
  console.log("PASS: deadline and round losses, retry, shuffle, persistent results and clean return to classic");

  await button(page, "Назад").tap();
  await button(page, "Рекорды").tap();
  const previous = await saved(page);
  const openWarning = async () => {
    await button(page, "Сбросить прогресс").tap();
    assert.equal(await modal.count(), 0);
    await button(page, "Точно сбросить весь прогресс?").tap();
    await modal.waitFor();
    await page.waitForTimeout(350);
    assert.deepEqual(await saved(page), previous);
  };
  await openWarning();
  await play("Отмена");
  await openWarning();
  const thumb = page.getByRole("slider");
  await thumb.tap();
  const cdp = await page.context().newCDPSession(page);
  const swipe = async (fraction) => {
    const r = await thumb.boundingBox();
    const travel = await thumb.evaluate((el) => el.parentElement.clientWidth - el.offsetWidth);
    const point = (t) => ({ x: r.x + r.width / 2 + travel * t, y: r.y + r.height / 2 });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(0)] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(fraction)] });
    assert.deepEqual(await saved(page), previous, "no reset before release");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(250);
  };
  await swipe(0.5);
  assert.equal(await thumb.getAttribute("aria-valuenow"), "0");
  assert.deepEqual(await saved(page), previous);
  await swipe(1);
  await cdp.detach();
  await page.reload();
  await page.waitForSelector("h1");
  const reset = await saved(page);
  assert.deepEqual(reset.levels, {});
  assert.deepEqual(reset.hardBest, []);
  assert.equal(reset.hardScoreTotal, 0);
  assert.equal(reset.theme, previous.theme);
  assert.equal(await mode.count(), 0);
  assert.deepEqual(errors, []);
  console.log("PASS: two taps and a short drag are safe, a full rightward swipe confirms reset");
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ["--no-sandbox"] });
  try { await run(browser); } finally { await browser.close(); }
})().catch((e) => { console.error(e); process.exitCode = 1; });