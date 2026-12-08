/** สีประจำตัวผู้ใช้ (cursor / ป้ายชื่อ / หลังการ์ดคว่ำ) — เข้มพอให้ตัวหนังสือขาวอ่านได้ */
export const USER_COLORS = [
  '#E8590C', '#D6336C', '#AE3EC9', '#7048E8', '#4263EB', '#1C7ED6',
  '#0C8599', '#099268', '#2F9E44', '#66A80F', '#E67700', '#C2255C',
] as const;
export type UserColor = (typeof USER_COLORS)[number];

export const AVATARS = [
  '🐱', '🐶', '🦊', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐧', '🐤', '🦄',
  '🐙', '🦖', '🐳', '🦔', '🐹', '🐰', '🐻', '🐮', '🐷', '🦉', '🐢', '🦋',
] as const;
export type Avatar = (typeof AVATARS)[number];

/** สีโน๊ตพาสเทล (ใช้ใน M2) */
export const NOTE_COLORS = ['#FFF3B0', '#FFD6E0', '#D7F9D0', '#CDEBFF', '#E5D9FF', '#FFE2C2', '#D9F5F0', '#F1F1F1'] as const;

export function randomOf<T>(list: readonly T[]): T {
  return list[Math.floor(Math.random() * list.length)]!;
}
