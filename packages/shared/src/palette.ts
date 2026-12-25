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

/**
 * สีโน๊ตตามธีม  โทนสดแบบโพสต์อิทจริง (ส้มแซลมอน / มิ้นท์ / เหลือง / ฟ้าม่วง / ชมพู / ไลม์)
 * ยังอ่อนพอให้ตัวหนังสือสีเข้ม (#3b3226) อ่านง่าย   6 สีแรกคือสีที่โชว์ในแถบเลือกสี
 */
export const NOTE_PALETTES: Record<ThemeId, readonly string[]> = {
  everyday: ['#FFD43B', '#FF9F7A', '#7DE2C9', '#A6BFF7', '#FFB0CB', '#C9EE7C', '#C7B2F7', '#FFE0BF'],
  'year-end': ['#FFE3A3', '#FFC93C', '#FF9F7A', '#FFB0CB', '#C7B2F7', '#9FC3F7', '#B7E67A', '#F5E6D3'],
  christmas: ['#FF8A80', '#8FDB9B', '#FFD66B', '#E8C9A8', '#A9CBF2', '#FFA8C5', '#9FE5C9', '#FFFFFF'],
  songkran: ['#7FD3FF', '#B5ECFF', '#FFA8C8', '#FFE066', '#7DE2C9', '#BBA8FF', '#FFB98A', '#FFFFFF'],
};
/** สีโน๊ตเริ่มต้นของแต่ละธีม (ตอนผู้ใช้ยังไม่เคยเลือกสี) — ฟ้าของธีมนั้น */
export const DEFAULT_NOTE_COLOR: Record<ThemeId, string> = {
  everyday: '#A6BFF7',
  'year-end': '#9FC3F7',
  christmas: '#A9CBF2',
  songkran: '#7FD3FF',
};

/** สีพาสเทลชุดเก่า → สีสดชุดใหม่ (โน๊ตในห้องเดิม / client เวอร์ชันเก่า / ของที่ copy ไว้) */
export const LEGACY_NOTE_COLORS: Readonly<Record<string, string>> = {
  // everyday
  '#FFF3B0': '#FFD43B', '#FFD6E0': '#FFB0CB', '#D7F9D0': '#C9EE7C', '#CDEBFF': '#A6BFF7',
  '#E5D9FF': '#C7B2F7', '#FFE2C2': '#FF9F7A', '#D9F5F0': '#7DE2C9', '#F1F1F1': '#FFE0BF',
  // year-end
  '#FFF6E0': '#FFE3A3', '#FBE3A0': '#FFC93C', '#FFD9C7': '#FF9F7A', '#FFE1EC': '#FFB0CB',
  '#E8E1FF': '#C7B2F7', '#D9ECFF': '#9FC3F7', '#E3F4D9': '#B7E67A', '#F4EEE4': '#F5E6D3',
  // christmas
  '#FFE3E0': '#FF8A80', '#DDF2DA': '#8FDB9B', '#FFF4D6': '#FFD66B', '#F3E6D6': '#E8C9A8',
  '#E1ECF7': '#A9CBF2', '#F7DCE9': '#FFA8C5', '#E9F7EF': '#9FE5C9',
  // songkran
  '#D8F1FF': '#7FD3FF', '#E9F7FF': '#B5ECFF', '#FFE7F0': '#FFA8C8', '#FFF6CF': '#FFE066',
  '#DDF7EA': '#7DE2C9', '#EAE4FF': '#BBA8FF', '#FFE9D6': '#FFB98A',
};
/** แปลงสีโน๊ตชุดเก่าเป็นสีใหม่  สีอื่นคืนค่าเดิม */
export function normalizeNoteColor(color: string): string {
  return LEGACY_NOTE_COLORS[color.toUpperCase()] ?? color;
}
/** สีที่ยอมรับใน protocol: ชุดใหม่ + ชุดเก่า (ชุดเก่าถูกแปลงเป็นชุดใหม่ตอน parse) */
export const ALL_NOTE_COLORS = [
  ...new Set([...Object.values(NOTE_PALETTES).flat(), ...Object.keys(LEGACY_NOTE_COLORS)]),
] as [string, ...string[]];

/** reaction ปุ่มลัด 1–6 (+ ชุดเต็ม) */
export const REACTIONS = ['❤️', '👍', '😂', '😮', '👏', '🎉', '🔥', '💯', '🙏', '😢'] as const;

export function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}
