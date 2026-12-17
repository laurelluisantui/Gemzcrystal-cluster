// Browser checks at 390 / 768 / 1440 px against a running build.
// Usage: npm run build && (npx vite preview --port 4173 &) && npm run e2e
// Requires Playwright with Chromium (pre-installed in Claude Code cloud sessions).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.E2E_URL ?? 'http://localhost:4173';
const OUT = process.env.E2E_SHOTS ?? 'screenshots';
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, ok, extra = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`);
};

const browser = await chromium.launch();
try {
  for (const [w, h, label] of [[390, 844, 'phone'], [768, 1024, 'tablet'], [1440, 900, 'desktop']]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, timezoneId: 'America/Chicago' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    await page.getByRole('heading', { name: 'The Clubhouse' }).waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/clubhouse-${label}-${w}.png`, fullPage: false });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${label}: no horizontal page overflow`, overflow <= 1, `overflow ${overflow}px`);
    check(`${label}: no runtime errors`, errors.length === 0, errors.join('; '));
    for (const [path, name] of [['/the-girls', 'girls'], ['/lineup', 'lineup'], ['/privileges', 'privileges']]) {
      await page.goto(BASE + path);
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${OUT}/${name}-${label}-${w}.png` });
      const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`${label}: ${path} no horizontal overflow`, o <= 1, `overflow ${o}px`);
    }
    await ctx.close();
  }

  // ---- functional flows on desktop ----
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/Chicago' });
  const page = await ctx.newPage();
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'The Clubhouse' }).waitFor();

  // date correctness: highlighted day matches real Chicago weekday
  const expected = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short', day: 'numeric' }).formatToParts(new Date());
  const wd = expected.find((p) => p.type === 'weekday').value;
  const dn = expected.find((p) => p.type === 'day').value;
  const todayText = (await page.locator('[aria-current="date"]').first().innerText()).replace(/\s+/g, ' ');
  check('today header matches real weekday/date', todayText.includes(wd) && todayText.includes(dn), todayText);

  // create
  await page.getByRole('button', { name: 'Quick add Service' }).first().click();
  const dlg = page.getByRole('dialog', { name: 'Add to your calendar' });
  await dlg.getByLabel('Name').fill('E2E lash fill');
  await dlg.getByLabel('Start time').fill('15:00');
  await dlg.getByRole('button', { name: 'Add to calendar' }).click();
  const card = page.getByTestId('event-card').filter({ hasText: 'E2E lash fill' });
  check('event created', (await card.count()) === 1);

  // keyboard move (Alt+ArrowDown = +15 min)
  await card.focus();
  await page.keyboard.press('Alt+ArrowDown');
  const label1 = await page.getByTestId('event-card').filter({ hasText: 'E2E lash fill' }).getAttribute('aria-label');
  check('keyboard move by 15 minutes', /3:15/.test(label1 ?? ''), label1);

  // edit
  await page.getByTestId('event-card').filter({ hasText: 'E2E lash fill' }).press('Enter');
  const ed = page.getByRole('dialog', { name: 'Edit appointment' });
  await ed.getByLabel('Name').fill('E2E lash fill (edited)');
  await ed.getByRole('button', { name: 'Save changes' }).click();
  check('event edited', (await page.getByTestId('event-card').filter({ hasText: '(edited)' }).count()) === 1);

  // sticker persistence (reload)
  const before = await page.getByTestId('sticker').count();
  await page.getByRole('button', { name: 'Sticker tray' }).click();
  await page.getByRole('button', { name: 'Add Crown sticker' }).click();
  await page.reload();
  await page.getByRole('heading', { name: 'The Clubhouse' }).waitFor();
  const after = await page.getByTestId('sticker').count();
  check('sticker persists after reload', after === before + 1, `${before} → ${after}`);
  check('event survives sticker changes', (await page.getByTestId('event-card').filter({ hasText: '(edited)' }).count()) === 1);

  // delete
  await page.getByTestId('event-card').filter({ hasText: '(edited)' }).press('Enter');
  await page.getByRole('dialog', { name: 'Edit appointment' }).getByRole('button', { name: /^Delete$/ }).click();
  check('event deleted', (await page.getByTestId('event-card').filter({ hasText: '(edited)' }).count()) === 0);

  // pipeline change
  await page.goto(BASE + '/lineup');
  const sel = page.locator('select[id^="mv-"]').first();
  const options = await sel.locator('option').allInnerTexts();
  await sel.selectOption({ label: options[options.length - 1] });
  await page.waitForTimeout(200);
  check('pipeline stage change logs activity', (await page.getByText(`Moved to ${options[options.length - 1]}`).count()) > 0);
  await ctx.close();
} finally {
  await browser.close();
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
