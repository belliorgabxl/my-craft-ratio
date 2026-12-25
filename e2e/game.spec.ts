import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { skipAd } from './skipAd.ts';

async function join(ctx: BrowserContext, url: string, name: string): Promise<Page> {
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.fill('.profile-form input', name);
  await page.click('.profile-form button.btn.primary');
  await page.waitForSelector('[data-testid=board]');
  return page;
}

const shot = (p: Page, name: string) => p.screenshot({ path: `test-results/game-${name}.png` });

/** อ่านการ์ดเบาะแสในจอ เช่น "🌙 = 3", "⭐ = 🌙 + 2" */
async function readCards(p: Page): Promise<string[]> {
  return p.locator('.clue-card').allTextContents();
}

function solveCode(cards: string[], lock: string[]): number[] {
  const val = new Map<string, number>();
  const parsed = cards.map((t) => t.replace(/^#\d+/, '').replace(/\s+/g, ' ').trim().match(/^(\S+) ?= ?(\S+?)(?: ?([+−]) ?(\d+))?$/u)!);
  for (let k = 0; k < 10; k++)
    for (const [, sym, rhs, op, d] of parsed) {
      if (!op) val.set(sym!, Number(rhs));
      else if (val.has(rhs!)) val.set(sym!, val.get(rhs!)! + (op === '+' ? 1 : -1) * Number(d));
    }
  return lock.map((s) => val.get(s)!);
}

test('เกมปริศนา: host เปิดเกม  โหวต  เล่นตู้เซฟด้วยกัน  ปลดล็อก', async ({ browser, request }) => {
  const res = await request.post('/api/rooms', { data: { title: 'E2E game', template: 'went-well', theme: 'year-end' } });
  const { roomId, hostKey } = await res.json();
  const contexts = await Promise.all([0, 1].map(() => browser.newContext()));
  for (const c of contexts) await c.addInitScript(() => localStorage.setItem('retro:lite', '"on"'));
  for (const c of contexts) await skipAd(c);
  const host = await join(contexts[0]!, `/r/${roomId}?k=${hostKey}`, 'Host');
  const a = await join(contexts[1]!, `/r/${roomId}`, 'A');

  // ---- เปิดหน้าเลือกเกม + โหวต ----
  await host.getByTestId('game-open').click();
  await expect(a.getByTestId('game-overlay')).toBeVisible();
  await expect(a.getByTestId('start-safe')).toHaveCount(0); // เฉพาะ host เลือกเกมได้
  await a.getByTestId('vote-pipes').click();
  await expect(host.getByTestId('puzzle-pipes')).toContainText('1 โหวต');
  await expect(a.getByTestId('vote-pipes')).toContainText('โหวตแล้ว');
  await shot(host, 'lobby');

  // ---- แผงไฟ ----
  await host.getByTestId('start-lights').click();
  await expect(a.locator('.bulb')).toHaveCount(25);
  const before = await a.locator('.bulb.on').count();
  await a.getByTestId('light-12').click();
  await expect(host.locator('.bulb.on')).not.toHaveCount(before);
  await host.getByTestId('game-hint').click();
  await expect(a.locator('.bulb.hint')).toHaveCount(1);
  await shot(a, 'lights');

  // ---- ท่อน้ำ (host เปลี่ยนเกมจากในหน้าเกม) ----
  await host.getByTestId('game-switch').click();
  await expect(a.getByTestId('puzzle-safe')).toBeVisible();
  await host.getByTestId('start-pipes').click();
  await expect(a.locator('.pipe-tile')).toHaveCount(24);
  await a.getByTestId('pipe-0').click();
  await a.getByTestId('pipe-7').click();
  await host.waitForTimeout(400);
  await shot(host, 'pipes');

  // ---- ตู้เซฟ: การ์ดแบ่งกันคนละครึ่ง, คุยกันในแชทของเกม ----
  await host.getByTestId('game-switch').click();
  await host.getByTestId('start-safe').click();
  await expect(a.locator('.safe-dial')).toHaveCount(4);
  await expect(host.locator('.clue-card')).toHaveCount(3);
  await expect(a.locator('.clue-card')).toHaveCount(3);
  const cards = [...(await readCards(host)), ...(await readCards(a))];
  expect(new Set(cards).size).toBeGreaterThanOrEqual(5);

  const hostCards = await readCards(host);
  await host.getByTestId('team-chat').fill(`ฉันมี ${hostCards.join(', ')}`);
  await host.getByTestId('team-chat').press('Enter');
  await expect(a.locator('.team-line')).toContainText('ฉันมี');
  await shot(a, 'safe');

  const lock = await a.locator('.safe-sym').allTextContents();
  const code = solveCode(cards, lock);
  for (let i = 0; i < 4; i++) {
    const cur = Number(await a.getByTestId(`dial-${i}`).textContent());
    const clicks = (code[i]! - cur + 10) % 10;
    const up = a.locator('.safe-dial').nth(i).locator('.dial-btn').first();
    for (let k = 0; k < clicks; k++) await up.click();
  }
  await expect(host.getByTestId('game-solved')).toBeVisible();
  await expect(a.locator('.safe-code')).toContainText(code.join(' '));
  await expect(a.getByTestId('game-again')).toHaveCount(0);
  await host.waitForTimeout(900);
  await shot(host, 'solved');

  // ---- ย่อ / เปิดกลับ / ปิดเกม ----
  await a.getByTestId('game-minimize').click();
  await expect(a.getByTestId('game-pill')).toContainText('UNLOCKED');
  await a.getByTestId('game-pill').click();
  await expect(a.getByTestId('game-overlay')).toBeVisible();
  await host.getByTestId('game-close').click();
  await expect(a.getByTestId('game-overlay')).toHaveCount(0);
  await expect(host.getByTestId('game-open')).toBeVisible();

  for (const c of contexts) await c.close();
});
