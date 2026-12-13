/**
 * ชิ้นงานที่ผู้ใช้สร้างเองบนบอร์ด (นอกเหนือจากสติ๊กเกอร์ใน manifest)
 * ใช้ entity Sticker ตัวเดิม จึงลาก/หมุน/ย่อขยาย/ลบ/export ได้เหมือนสติ๊กเกอร์ทุกอย่าง
 */
import { ELEMENT_TEXT_MAX } from './config.ts';
import type { ElementExtra } from './types.ts';

/** สีของป้ายข้อความ / รูปทรง — ข้อความบนป้ายเป็นสีขาว ยกเว้นสีอ่อน (ดู elementInk) */
export const ELEMENT_COLORS = [
  '#E03131', '#E8590C', '#F2B705', '#2F9E44', '#0C8599', '#1C7ED6',
  '#7048E8', '#D6336C', '#3B3226', '#FFFFFF',
] as const;
const LIGHT_COLORS = new Set<string>(['#F2B705', '#FFFFFF']);
/** สีตัวอักษรที่อ่านออกบนพื้นสีนั้น */
export const elementInk = (color: string) => (LIGHT_COLORS.has(color) ? '#3B3226' : '#FFFFFF');

export const TEXT_KEY = 'custom/text';
export const IMAGE_KEY = 'custom/image';

export const SHAPES = [
  { key: 'shape/arrow', name: 'ลูกศร' },
  { key: 'shape/arrow-curve', name: 'ลูกศรโค้ง' },
  { key: 'shape/circle', name: 'วงกลมไฮไลต์' },
  { key: 'shape/underline', name: 'ขีดเส้นใต้' },
  { key: 'shape/highlight', name: 'ปากกาเน้นข้อความ' },
  { key: 'shape/check', name: 'ถูก' },
  { key: 'shape/cross', name: 'ผิด' },
  { key: 'shape/heart', name: 'หัวใจ' },
  { key: 'shape/star', name: 'ดาว' },
  { key: 'shape/sparkle', name: 'ประกาย' },
  { key: 'shape/burst', name: 'ระเบิด!' },
  { key: 'shape/bubble', name: 'บับเบิลคำพูด' },
  { key: 'shape/thought', name: 'บับเบิลความคิด' },
  { key: 'shape/tape', name: 'เทปกาว' },
  { key: 'shape/pin', name: 'หมุด' },
] as const;
export type ShapeKey = (typeof SHAPES)[number]['key'];
const SHAPE_KEYS = new Set<string>(SHAPES.map((s) => s.key));

/** รูปทรงที่มีข้อความข้างใน */
export const shapeHasText = (key: string) => key === 'shape/bubble' || key === 'shape/thought' || key === 'shape/burst';

export type ElementKind = 'sticker' | 'text' | 'image' | 'shape';
export function elementKind(key: string): ElementKind {
  if (key === TEXT_KEY) return 'text';
  if (key === IMAGE_KEY) return 'image';
  if (key.startsWith('shape/')) return 'shape';
  return 'sticker';
}

/** ข้อความบรรทัดเดียว ตัดช่องว่างซ้ำ */
export const cleanElementText = (text: string) => text.replace(/\s+/g, ' ').trim().slice(0, ELEMENT_TEXT_MAX);

const isColor = (c: string | undefined): c is string => !!c && (ELEMENT_COLORS as readonly string[]).includes(c);

/**
 * เก็บเฉพาะ field ที่ชนิดนั้นใช้ — คืน null เมื่อข้อมูลไม่ครบ/ไม่ถูก
 * (ใช้ทั้ง reducer ฝั่ง server และฝั่ง client ก่อนส่ง)
 */
export function normalizeElement(key: string, e: ElementExtra): ElementExtra | null {
  switch (elementKind(key)) {
    case 'sticker':
      return {};
    case 'image':
      return e.img ? { img: { id: e.img.id, w: e.img.w, h: e.img.h } } : null;
    case 'text': {
      const text = cleanElementText(e.text ?? '');
      if (!text) return null;
      return { text, color: isColor(e.color) ? e.color : ELEMENT_COLORS[0] };
    }
    case 'shape': {
      if (!SHAPE_KEYS.has(key)) return null;
      const out: ElementExtra = { color: isColor(e.color) ? e.color : ELEMENT_COLORS[0] };
      if (shapeHasText(key)) {
        const text = cleanElementText(e.text ?? '');
        if (text) out.text = text;
      }
      return out;
    }
  }
}

/** แก้ข้อความ/สีของชิ้นงานที่แปะแล้ว — คืน null ถ้าชนิดนั้นแก้ไม่ได้ */
export function editElement(key: string, current: ElementExtra, patch: { text?: string; color?: string }): ElementExtra | null {
  const kind = elementKind(key);
  if (kind !== 'text' && kind !== 'shape') return null;
  if (patch.text !== undefined && kind === 'shape' && !shapeHasText(key)) return null;
  return normalizeElement(key, {
    text: patch.text ?? current.text,
    color: patch.color ?? current.color,
  });
}
