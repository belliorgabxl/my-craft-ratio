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

/** PNG สีสันสดใสขนาด 320×200 วาดในเบราว์เซอร์ */
async function makePng(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 200;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 320, 200);
    grad.addColorStop(0, '#ff7a59');
    grad.addColorStop(1, '#7048e8');
    g.fillStyle = grad;
    g.fillRect(0, 0, 320, 200);
    g.fillStyle = '#fff';
    g.font = 'bold 40px sans-serif';
    g.fillText('TEAM 🎉', 70, 115);
    return c.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1]!, 'base64');
}

test('ป้ายข้อความ + รูปทรง + อัปโหลดรูป + คิวเพลง เห็นตรงกันสองคน', async ({ browser, request }) => {
  const res = await request.post('/api/rooms', { data: { title: 'E2E elements', template: 'went-well', theme: 'everyday' } });
  const { roomId, hostKey } = await res.json();
  const contexts = await Promise.all([0, 1].map(() => browser.newContext()));
  for (const c of contexts) await c.addInitScript(() => localStorage.setItem('retro:lite', '"on"'));
  for (const c of contexts) await skipAd(c);
  const host = await join(contexts[0]!, `/r/${roomId}?k=${hostKey}`, 'Host');
  const a = await join(contexts[1]!, `/r/${roomId}`, 'A');
  const col = (await host.locator('.column').first().boundingBox())!;

  // ---- ป้ายข้อความ ----
  await host.keyboard.press('s');
  await host.getByTestId('tray-create').click();
  await host.getByTestId('composer-text').fill('ไว้คุยกัน');
  await host.getByTestId('composer-label').click();
  await host.mouse.click(col.x + 200, col.y + 200);
  await expect(a.locator('[data-sticker-key="custom/text"]')).toContainText('ไว้คุยกัน');

  // ---- บับเบิลคำพูด (ใช้ข้อความเดียวกัน) + ลูกศร ----
  await host.locator('.composer-grid button[title="บับเบิลคำพูด"]').click();
  await host.mouse.click(col.x + 260, col.y + 360);
  await host.locator('.composer-grid button[title="ลูกศร"]').click();
  await host.mouse.click(col.x + 420, col.y + 300);
  await host.keyboard.press('Escape');
  await expect(a.locator('[data-sticker-key="shape/bubble"]')).toContainText('ไว้คุยกัน');
  await expect(a.locator('[data-sticker-key="shape/arrow"]')).toHaveCount(1);

  // ---- แก้ข้อความป้ายด้วยดับเบิลคลิก ----
  await host.locator('[data-sticker-key="custom/text"] .label-sticker').dblclick();
  const input = host.locator('.el-text-input');
  await input.fill('คุยแล้ว ✅');
  await input.press('Enter');
  await expect(a.locator('[data-sticker-key="custom/text"]')).toContainText('คุยแล้ว ✅');

  // ---- เปลี่ยนสีจากแถบสีของชิ้นที่เลือก ----
  await host.locator('[data-sticker-key="custom/text"] .label-sticker').click();
  await host.locator('.el-colors .el-color').nth(3).click();
  await expect(a.locator('[data-sticker-key="custom/text"] .label-sticker')).toHaveCSS('background-color', 'rgb(47, 158, 68)');

  // ---- อัปโหลดรูป ----
  await host.getByTestId('add-image').evaluate((el) => el.scrollIntoView());
  await host.locator('.toolbar input[type=file]').setInputFiles({ name: 'team.png', mimeType: 'image/png', buffer: await makePng(host) });
  const img = a.locator('[data-sticker-key="custom/image"] img');
  await expect(img).toHaveCount(1, { timeout: 10_000 });
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);

  // ---- คิวเพลง ----
  await host.getByTestId('music-toggle').click();
  await host.getByTestId('music-url').fill('https://youtu.be/dQw4w9WgXcQ');
  await host.getByTestId('music-url').press('Enter');
  await expect(a.getByTestId('music-dock')).toContainText('Never Gonna Give You Up', { timeout: 10_000 });
  await a.getByTestId('music-play').click();
  await expect(host.getByTestId('music-dock')).toContainText('กำลังเล่น');

  await host.waitForTimeout(400);
  await host.screenshot({ path: 'test-results/elements-host.png' });
  await a.screenshot({ path: 'test-results/elements-a.png' });

  // ---- ลบรูป  หายจากอีกเครื่อง ----
  await host.locator('[data-sticker-key="custom/image"] .sticker-body').click();
  await host.keyboard.press('Delete');
  await expect(a.locator('[data-sticker-key="custom/image"]')).toHaveCount(0);

  for (const c of contexts) await c.close();
});
