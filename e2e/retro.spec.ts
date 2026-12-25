import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { skipAd } from './skipAd.ts';

const SECRET = 'ความลับสุดยอดของ host 🤫';

async function join(ctx: BrowserContext, url: string, name: string): Promise<{ page: Page; frames: string[] }> {
  const page = await ctx.newPage();
  const frames: string[] = [];
  // ดักทุก WebSocket frame ที่เบราว์เซอร์คนนี้ได้รับ
  page.on('websocket', (ws) => ws.on('framereceived', (f) => frames.push(String(f.payload))));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.fill('.profile-form input', name);
  await page.click('.profile-form button.btn.primary');
  await page.waitForSelector('[data-testid=board]');
  return { page, frames };
}

test('host + 2 participants: private  reveal  lock  vote  picker', async ({ browser, request }) => {
  const res = await request.post('/api/rooms', { data: { title: 'E2E', template: 'went-well', theme: 'everyday' } });
  const { roomId, hostKey } = await res.json();
  const contexts = await Promise.all([0, 1, 2].map(() => browser.newContext()));
  for (const c of contexts) await c.addInitScript(() => localStorage.setItem('retro:lite', '"on"'));
  for (const c of contexts) await skipAd(c);
  const host = await join(contexts[0]!, `/r/${roomId}?k=${hostKey}`, 'Host');
  const a = await join(contexts[1]!, `/r/${roomId}`, 'A');
  const b = await join(contexts[2]!, `/r/${roomId}`, 'B');

  // host เขียนโน๊ต private
  const col = (await host.page.locator('.column').first().boundingBox())!;
  await host.page.mouse.dblclick(col.x + 100, col.y + 150);
  await host.page.keyboard.type(SECRET);
  await host.page.keyboard.press('Escape');
  await expect(a.page.locator('.note[data-hidden=true]')).toHaveCount(1);
  await expect(b.page.locator('.note[data-hidden=true]')).toHaveCount(1);
  await host.page.waitForTimeout(800); // ให้ debounce ส่งข้อความครบ

  // PRIVACY: ไม่มี frame ไหนของ A/B มีข้อความ private และ DOM ก็ไม่มี
  for (const p of [a, b]) {
    expect(p.frames.some((f) => f.includes('ความลับ'))).toBe(false);
    expect(await p.page.content()).not.toContain('ความลับ');
  }
  // host เองต้องเห็นข้อความตัวเอง
  await expect(host.page.locator('.note-text').first()).toContainText('ความลับ');

  // A เขียนโน๊ตด้วยปุ่ม N
  await a.page.mouse.move(col.x + 400, col.y + 300);
  await a.page.keyboard.press('n');
  await a.page.keyboard.type('โน๊ตของ A');
  await a.page.keyboard.press('Escape');
  await expect(host.page.locator('.hp-progress')).toContainText('2');

  // Reveal
  await host.page.click('[data-testid=reveal-btn]');
  await expect(b.page.locator('[data-testid=reveal-countdown]')).toBeVisible();
  await expect(b.page.locator('.note-text', { hasText: SECRET })).toBeVisible({ timeout: 6000 });
  await expect(b.page.locator('.note[data-hidden=true]')).toHaveCount(0);
  expect(b.frames.some((f) => f.includes('ความลับ'))).toBe(true);

  // Lock: A ลากโน๊ตตัวเองไม่ได้
  const aNote = a.page.locator('.note', { hasText: 'โน๊ตของ A' });
  const before = await aNote.boundingBox();
  await a.page.mouse.move(before!.x + 50, before!.y + 50);
  await a.page.mouse.down();
  await a.page.mouse.move(before!.x + 250, before!.y + 250, { steps: 5 });
  await a.page.mouse.up();
  await a.page.waitForTimeout(300);
  expect((await aNote.boundingBox())!.x).toBeCloseTo(before!.x, 0);
  await expect(a.page.locator('.status-bar')).toContainText('ล็อก');

  // Voting
  await host.page.click('[data-testid=start-voting]');
  await b.page.locator('.note', { hasText: SECRET }).click();
  await expect(host.page.locator('.note', { hasText: SECRET }).locator('.vote-badge')).toContainText('1');

  // Speaker picker (lite mode  วงล้อ 2D) ทุกคนได้ผลเดียวกัน
  await host.page.click('[data-testid=spin]');
  const winners = await Promise.all(
    [host, a, b].map(async (p) => {
      await p.page.waitForSelector('[data-testid=picker-winner]', { timeout: 15_000 });
      return p.page.getAttribute('[data-testid=picker-winner]', 'data-winner-id');
    }),
  );
  expect(new Set(winners).size).toBe(1);

  for (const c of contexts) await c.close();
});
