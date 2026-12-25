import type { BrowserContext } from '@playwright/test';
import { AD } from '../apps/web/src/ui/ad.ts';

/** ทำเหมือนผู้ใช้เคยติ๊ก "ไม่แสดงอีก"  โฆษณาจะได้ไม่บังเทสต์อื่น */
export async function skipAd(ctx: BrowserContext): Promise<void> {
  if (AD) await ctx.addInitScript((id) => localStorage.setItem('retro:adHidden', id), AD.id);
}
