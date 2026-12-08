import type { RevealEffect } from './themes.ts';

/** ยิง effect ครั้งเดียวตอน reveal — โหลด canvas-confetti เฉพาะตอนใช้ */
export async function celebrate(kind: RevealEffect, colors: string[]): Promise<void> {
  const { default: confetti } = await import('canvas-confetti');
  const base = { colors, disableForReducedMotion: true, zIndex: 60 };
  switch (kind) {
    case 'confetti':
      confetti({ ...base, particleCount: 90, angle: 60, spread: 70, origin: { x: 0, y: 0.75 } });
      confetti({ ...base, particleCount: 90, angle: 120, spread: 70, origin: { x: 1, y: 0.75 } });
      return;
    case 'fireworks': {
      // พลุแตกหลายลูกบนท้องฟ้า
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          confetti({
            ...base,
            particleCount: 70,
            startVelocity: 28,
            spread: 360,
            ticks: 90,
            gravity: 0.7,
            scalar: 0.9,
            shapes: ['star', 'circle'],
            origin: { x: 0.15 + Math.random() * 0.7, y: 0.15 + Math.random() * 0.3 },
          });
        }, i * 320);
      }
      return;
    }
    case 'snowburst':
      confetti({ ...base, particleCount: 160, spread: 160, startVelocity: 35, gravity: 0.35, ticks: 260, shapes: ['circle'], scalar: 0.8, origin: { x: 0.5, y: 0.4 } });
      return;
    case 'splash':
      for (const x of [0.2, 0.5, 0.8]) {
        confetti({ ...base, particleCount: 60, angle: 90, spread: 55, startVelocity: 55, gravity: 1.3, shapes: ['circle'], scalar: 1.1, origin: { x, y: 1 } });
      }
      return;
  }
}

/** prefetch ล่วงหน้าตอนเริ่มนับถอยหลัง */
export const prefetchCelebrate = () => void import('canvas-confetti');
