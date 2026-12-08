import type { ThemeId } from '@retro/shared';

export type Ambient = 'snow' | 'sparkles' | 'petals' | 'bubbles' | null;
export type RevealEffect = 'confetti' | 'fireworks' | 'snowburst' | 'splash';

/** ส่วนที่ไม่ใช่ CSS ของธีม (CSS vars อยู่ใน styles.css → [data-theme]) */
export interface ThemeFx {
  ambient: Ambient;
  revealEffect: RevealEffect;
  /** สายไฟประดับขอบบน */
  lights: boolean;
  confettiColors: string[];
  countdownTitle: string;
}

export const THEME_FX: Record<ThemeId, ThemeFx> = {
  everyday: { ambient: null, revealEffect: 'confetti', lights: false, confettiColors: ['#FF7A59', '#FFD43B', '#69DB7C', '#74C0FC', '#B197FC'], countdownTitle: 'พร้อมเปิดการ์ด!' },
  'year-end': { ambient: 'snow', revealEffect: 'fireworks', lights: true, confettiColors: ['#FFD166', '#FFE8A3', '#FFFFFF', '#FFB4A2', '#F4A261'], countdownTitle: '🎆 Countdown!' },
  christmas: { ambient: 'snow', revealEffect: 'snowburst', lights: true, confettiColors: ['#E03131', '#2F9E44', '#FFFFFF', '#FFD43B'], countdownTitle: '🎄 Merry Retro!' },
  songkran: { ambient: 'bubbles', revealEffect: 'splash', lights: false, confettiColors: ['#4DABF7', '#A5D8FF', '#FFFFFF', '#FFC9E3'], countdownTitle: '💦 สาดน้ำเปิดการ์ด!' },
};
