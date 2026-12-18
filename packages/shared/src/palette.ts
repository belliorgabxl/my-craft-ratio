import type { ThemeId } from './types.ts';

/** สีประจำตัวผู้ใช้ (cursor / ป้ายชื่อ / หลังการ์ดคว่ำ)  เข้มพอให้ตัวหนังสือขาวอ่านได้ */
export const USER_COLORS = [
  '#E8590C', '#D6336C', '#AE3EC9', '#7048E8', '#4263EB', '#1C7ED6',
  '#0C8599', '#099268', '#2F9E44', '#66A80F', '#E67700', '#C2255C',
] as const;

export const AVATARS = [
  '🐱', '🐶', '🦊', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐧', '🐤', '🦄',
  '🐙', '🦖', '🐳', '🦔', '🐹', '🐰', '🐻', '🐮', '🐷', '🦉', '🐢', '🦋',
] as const;

/** สีโน๊ตพาสเทลตามธีม */
export const NOTE_PALETTES: Record<ThemeId, readonly string[]> = {
  everyday: ['#FFF3B0', '#FFD6E0', '#D7F9D0', '#CDEBFF', '#E5D9FF', '#FFE2C2', '#D9F5F0', '#F1F1F1'],
  'year-end': ['#FFF6E0', '#FBE3A0', '#FFD9C7', '#FFE1EC', '#E8E1FF', '#D9ECFF', '#E3F4D9', '#F4EEE4'],
  christmas: ['#FFE3E0', '#DDF2DA', '#FFF4D6', '#F3E6D6', '#E1ECF7', '#F7DCE9', '#E9F7EF', '#FFFFFF'],
  songkran: ['#D8F1FF', '#E9F7FF', '#FFE7F0', '#FFF6CF', '#DDF7EA', '#EAE4FF', '#FFE9D6', '#FFFFFF'],
};
/** สีโน๊ตเริ่มต้นของแต่ละธีม (ตอนผู้ใช้ยังไม่เคยเลือกสี) — ฟ้าอ่อนของธีมนั้น */
export const DEFAULT_NOTE_COLOR: Record<ThemeId, string> = {
  everyday: '#CDEBFF',
  'year-end': '#D9ECFF',
  christmas: '#E1ECF7',
  songkran: '#D8F1FF',
};
export const ALL_NOTE_COLORS = [...new Set(Object.values(NOTE_PALETTES).flat())] as [string, ...string[]];

/** reaction ปุ่มลัด 1–6 (+ ชุดเต็ม) */
export const REACTIONS = ['❤️', '👍', '😂', '😮', '👏', '🎉', '🔥', '💯', '🙏', '😢'] as const;

export function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}
