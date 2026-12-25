import { expect, test, type Page } from '@playwright/test';

async function enter(page: Page, roomId: string): Promise<void> {
  await page.goto(`/r/${roomId}`, { waitUntil: 'domcontentloaded' });
  await page.fill('.profile-form input', 'A');
  await page.click('.profile-form button.btn.primary');
}

test('โฆษณา: เด้งหลังเข้าห้อง  ปิดได้  ติ๊กไม่แสดงอีกแล้วไม่กลับมา', async ({ page, request }) => {
  const res = await request.post('/api/rooms', { data: { title: 'E2E ad', template: 'went-well', theme: 'everyday' } });
  const { roomId } = await res.json();
  const ad = page.getByTestId('ad-popup');

  await enter(page, roomId);
  await expect(ad).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/ad-desktop.png' });

  // ปุ่มลัดของบอร์ดต้องไม่ทำงานอยู่ข้างหลัง
  await page.keyboard.press('n');
  await expect(page.locator('.note')).toHaveCount(0);

  // ปิดเฉยๆ (Esc)  เข้าใหม่ยังเห็น
  await page.keyboard.press('Escape');
  await expect(ad).toHaveCount(0);
  await page.reload();
  await expect(ad).toBeVisible();

  // คลิกฉากหลังก็ปิด
  await page.mouse.click(5, 400);
  await expect(ad).toHaveCount(0);

  // มือถือ + ติ๊กไม่แสดงอีก (ด้วยคีย์บอร์ด Space)
  await page.setViewportSize({ width: 375, height: 667 });
  await page.reload();
  await expect(ad).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/ad-mobile.png' });
  await page.getByTestId('ad-dont-show').focus();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('ad-dont-show')).toBeChecked();
  await page.getByTestId('ad-close').click();
  await expect(ad).toHaveCount(0);

  await page.reload();
  await page.waitForSelector('[data-testid=board]');
  await page.waitForTimeout(2000);
  await expect(ad).toHaveCount(0);
});
