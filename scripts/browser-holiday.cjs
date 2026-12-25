/* Run after `npm run build` and `npm run preview`:
 * PLAYWRIGHT_MODULE=/path/to/playwright node scripts/browser-holiday.cjs
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");

const url = process.env.GAME_URL || "http://127.0.0.1:4173/";
const shotDir = process.env.SHOT_DIR;
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const shot = (page, name) => shotDir ? page.screenshot({ path: `${shotDir}/${name}.png` }) : Promise.resolve();

const base = {
  coins: 40, unlocked: 110, levels: {}, inv: { balloon: 2, eraser: 99, rocket: 2 }, muted: true,
  best: [], theme: "dark", accent: "violet", menuStyle: "classic", holidayMenuUnlocked: false, holidayMenuSeen: false,
};
const save = (page, value) => page.evaluate((p) => localStorage.setItem("cats-in-box-v2", JSON.stringify(p)), value);

async function openLevel(page, n) {
  await page.getByRole("button", { name: "Уровни", exact: true }).click();
  await page.evaluate((n) => [...document.querySelectorAll("button")].find((b) => b.innerText.trim().split("\n")[0] === String(n)).click(), n);
  await page.waitForSelector("[data-box-id]");
  await page.waitForTimeout(250);
}

async function solveWithErasers(page) {
  const ids = await page.locator("[data-box-id]").evaluateAll((els) => els.map((el) => el.getAttribute("data-box-id")));
  for (const id of ids) {
    if (!await page.locator(`[data-box-id="${id}"]`).count()) continue;
    await page.getByRole("button", { name: /Ластик/ }).click();
    await page.locator(`[data-box-id="${id}"] span`).first().click();
    await page.waitForTimeout(120);
  }
}

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(url);
  await save(page, base);
  await page.reload();
  await page.waitForSelector("h1");
  assert.equal((await page.locator(".menu-play").innerText()).trim(), "1");

  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Новогоднее меню", exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: "Обычное меню", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Назад", exact: true }).click();

  await openLevel(page, 100);
  assert.ok(await page.locator('svg[data-terrain="gift"]').count() > 0);
  assert.equal(await page.locator('svg[data-terrain="gift"] rect[width="40"][height="40"]').count(), 0);
  assert.ok(await page.locator('svg[data-terrain="gift"] clipPath').count() > 0);
  if (shotDir) await page.locator(".board-checker").screenshot({ path: `${shotDir}/gifts-dark.png` });

  await solveWithErasers(page);
  await page.getByText("Уровень пройден!", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await page.getByText("Новогоднее меню открыто!", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Новый рекорд!", { exact: true }).count(), 1);
  await page.getByText("Новогоднее меню открыто!", { exact: true }).waitFor({ timeout: 5000 });
  const recordEl = page.getByText("Новый рекорд!", { exact: true });
  const record = await recordEl.boundingBox();
  const recordColors = await recordEl.evaluate((el) => ({ text: getComputedStyle(el).color, bg: getComputedStyle(el).backgroundColor }));
  assert.notEqual(recordColors.text, recordColors.bg, "record text must contrast with its badge");
  const reward = await page.getByText("Новогоднее меню открыто!", { exact: true }).boundingBox();
  assert.ok(reward.y > record.y, "reward must appear below the record");
  await shot(page, "reward");

  await page.getByRole("button", { name: "Посмотреть", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Новогоднее меню", exact: true }).isDisabled(), false);
  await page.getByRole("button", { name: "Новогоднее меню", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "Новогоднее меню", exact: true }).getAttribute("aria-pressed"), "true");
  await page.getByRole("button", { name: "Назад", exact: true }).click();
  assert.equal(await page.locator('[data-testid="holiday-garland"]').count(), 1);
  assert.equal(await page.locator(".holiday-led").count(), 87);
  assert.equal(await page.locator('.menu-logo svg[data-menu-style="holiday"]').count(), 1);
  assert.equal(await page.locator('.menu-logo rect[fill="#FFF8F0"]').count(), 1);
  for (const name of ["Звук", "Настройки"]) {
    const s = await page.getByRole("button", { name, exact: true }).evaluate((el) => ({ bg: getComputedStyle(el).backgroundColor, z: getComputedStyle(el).zIndex }));
    assert.ok(s.bg !== "rgba(0, 0, 0, 0)" && !s.bg.endsWith(", 0)"), `button is opaque: ${s.bg}`);
    assert.equal(s.z, "20");
  }
  await shot(page, "menu-dark-mobile");

  await page.reload();
  await page.waitForSelector("h1");
  assert.equal(await page.locator('[data-testid="holiday-garland"]').count(), 1);
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  await page.getByRole("button", { name: "Обычное меню", exact: true }).click();
  await page.getByRole("button", { name: "Назад", exact: true }).click();
  assert.equal(await page.locator('[data-testid="holiday-garland"]').count(), 0);
  assert.equal(await page.locator('.menu-logo svg[data-menu-style="classic"]').count(), 1);
  await openLevel(page, 100);
  await solveWithErasers(page);
  await page.getByText("Уровень пройден!", { exact: true }).waitFor({ timeout: 5000 });
  await page.waitForTimeout(1400);
  assert.equal(await page.getByText("Новогоднее меню открыто!", { exact: true }).count(), 0);
  await context.close();

  const wide = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const desktop = await wide.newPage();
  desktop.on("pageerror", (e) => errors.push(e.message));
  await desktop.goto(url);
  await save(desktop, { ...base, theme: "light", accent: "peach", menuStyle: "holiday", holidayMenuUnlocked: true, holidayMenuSeen: true, levels: { 99: { stars: 3, moves: 80, score: 1000 } } });
  await desktop.reload();
  await desktop.waitForSelector("h1");
  const bounds = await desktop.locator('[data-testid="holiday-garland"]').boundingBox();
  assert.equal(Math.round(bounds.width), 1280);
  await shot(desktop, "menu-light-desktop");
  await wide.close();

  assert.deepEqual(errors, []);
  console.log("PASS: reward after record, 100-level unlock, settings selection, persistence, classic switch, opaque controls, 87 LEDs, wide viewport");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
