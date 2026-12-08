import type { PickerStyle, ThemeId } from './types.ts';

/** metadata ของธีมที่ทั้งสองฝั่งต้องรู้ (ส่วนหน้าตาเต็มๆ อยู่ใน apps/web) */
export interface ThemeMeta {
  id: ThemeId;
  name: string;
  emoji: string;
  pickerStyle: PickerStyle;
  /** ['MM-DD', 'MM-DD'] ช่วงที่ระบบแนะนำ (ข้ามปีได้) */
  suggestBetween?: [string, string];
}

/** เรียงตามลำดับความสำคัญเวลาแนะนำ */
export const THEMES: ThemeMeta[] = [
  { id: 'year-end', name: 'ส่งท้ายปี', emoji: '🎆', pickerStyle: 'gift', suggestBetween: ['12-01', '01-15'] },
  { id: 'christmas', name: 'คริสต์มาสอบอุ่น', emoji: '🎄', pickerStyle: 'snowglobe', suggestBetween: ['12-01', '12-26'] },
  { id: 'songkran', name: 'สงกรานต์', emoji: '💦', pickerStyle: 'siamsi', suggestBetween: ['04-01', '04-30'] },
  { id: 'everyday', name: 'Everyday', emoji: '☁️', pickerStyle: 'rubik' },
];

export const THEME_IDS = THEMES.map((t) => t.id) as [ThemeId, ...ThemeId[]];

export function suggestTheme(date: Date): ThemeId {
  const md = `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  for (const t of THEMES) {
    if (!t.suggestBetween) continue;
    const [from, to] = t.suggestBetween;
    const inRange = from <= to ? md >= from && md <= to : md >= from || md <= to;
    if (inRange) return t.id;
  }
  return 'everyday';
}
