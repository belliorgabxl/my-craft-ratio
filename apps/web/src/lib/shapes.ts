/**
 * รูปทรงที่ผู้ใช้สร้างเอง (shape/*) — SVG สร้างจากโค้ด ไม่ต้องโหลดไฟล์
 * ใช้ทั้งบนบอร์ด (<img src=data:…>) และตอน export PNG (drawImage)
 */
import { STICKER_SIZE, elementInk, elementKind, type ShapeKey, type StickerView } from '@retro/shared';
import { imageBoardSize } from './images.ts';

export interface ShapeDef {
  /** ขนาดบนบอร์ดที่ scale = 1 */
  w: number;
  h: number;
  svg: (c: string) => string;
  /** กรอบข้อความ (สัดส่วนของ w/h) สำหรับรูปทรงที่มีข้อความ */
  textBox?: { x: number; y: number; w: number; h: number };
  textInk?: (c: string) => string;
}

const INK = '#3B3226';
const stroke = (c: string, w: number) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

export const SHAPE_DEFS: Record<ShapeKey, ShapeDef> = {
  'shape/arrow': {
    w: 160, h: 70,
    svg: (c) => `<path d="M12 40 Q 70 26 142 36" ${stroke(c, 10)}/><path d="M116 14 L146 36 L118 58" ${stroke(c, 10)}/>`,
  },
  'shape/arrow-curve': {
    w: 140, h: 110,
    svg: (c) => `<path d="M16 96 C 26 30, 84 8, 122 46" ${stroke(c, 10)}/><path d="M92 44 L124 48 L122 16" ${stroke(c, 10)}/>`,
  },
  'shape/circle': {
    w: 180, h: 120,
    svg: (c) => `<path d="M40 26 C 92 2, 172 18, 172 60 C 172 102, 52 118, 16 74 C -2 46, 40 16, 104 12" ${stroke(c, 7)}/>`,
  },
  'shape/underline': {
    w: 180, h: 40,
    svg: (c) => `<path d="M8 22 Q 30 6 52 22 T 96 22 T 140 22 T 174 20" ${stroke(c, 8)}/>`,
  },
  'shape/highlight': {
    w: 180, h: 50,
    svg: (c) => `<rect x="6" y="9" width="168" height="32" rx="8" fill="${c}" opacity="0.42" transform="rotate(-2 90 25)"/>`,
  },
  'shape/check': {
    w: 96, h: 96,
    svg: (c) => `<path d="M16 52 L40 76 L82 20" ${stroke(c, 14)}/>`,
  },
  'shape/cross': {
    w: 96, h: 96,
    svg: (c) => `<path d="M22 22 L74 74 M74 22 L22 74" ${stroke(c, 14)}/>`,
  },
  'shape/heart': {
    w: 96, h: 88,
    svg: (c) =>
      `<path d="M48 82 C 20 62, 4 46, 4 28 C 4 14, 15 4, 28 4 C 37 4, 44 9, 48 17 C 52 9, 59 4, 68 4 C 81 4, 92 14, 92 28 C 92 46, 76 62, 48 82 Z" fill="${c}"/>` +
      `<ellipse cx="26" cy="24" rx="9" ry="6" fill="#fff" opacity="0.45" transform="rotate(-30 26 24)"/>`,
  },
  'shape/star': {
    w: 96, h: 92,
    svg: (c) =>
      `<path d="M48 6 L60 34 L90 36 L67 56 L75 86 L48 70 L21 86 L29 56 L6 36 L36 34 Z" fill="${c}" stroke="${c}" stroke-width="6" stroke-linejoin="round"/>`,
  },
  'shape/sparkle': {
    w: 90, h: 90,
    svg: (c) => `<path d="M45 4 C 49 32, 58 41, 86 45 C 58 49, 49 58, 45 86 C 41 58, 32 49, 4 45 C 32 41, 41 32, 45 4 Z" fill="${c}"/>`,
  },
  'shape/burst': {
    w: 160, h: 130,
    svg: (c) =>
      `<path d="M80 4 L94 32 L124 14 L118 46 L156 50 L126 70 L150 98 L112 96 L110 126 L84 104 L58 126 L52 96 L12 104 L32 74 L4 52 L40 44 L30 12 L64 30 Z" fill="${c}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`,
    textBox: { x: 0.24, y: 0.3, w: 0.52, h: 0.42 },
    textInk: elementInk,
  },
  'shape/bubble': {
    w: 180, h: 124,
    svg: (c) =>
      `<path d="M24 6 H156 C 167 6, 174 13, 174 24 V 78 C 174 89, 167 96, 156 96 H 70 L 40 120 L 46 96 H 24 C 13 96, 6 89, 6 78 V 24 C 6 13, 13 6, 24 6 Z" fill="#fff" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>`,
    textBox: { x: 0.07, y: 0.08, w: 0.86, h: 0.66 },
    textInk: () => INK,
  },
  'shape/thought': {
    w: 180, h: 136,
    svg: (c) =>
      `<path d="M46 96 C 20 98, 6 80, 14 62 C 2 46, 14 22, 38 24 C 44 8, 70 2, 88 12 C 104 0, 134 4, 142 22 C 166 20, 180 42, 168 60 C 178 78, 160 98, 136 94 C 124 106, 96 108, 84 98 C 72 106, 54 104, 46 96 Z" fill="#fff" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>` +
      `<circle cx="40" cy="112" r="8" fill="#fff" stroke="${c}" stroke-width="4"/><circle cx="22" cy="128" r="5" fill="#fff" stroke="${c}" stroke-width="3"/>`,
    textBox: { x: 0.14, y: 0.18, w: 0.72, h: 0.5 },
    textInk: () => INK,
  },
  'shape/tape': {
    w: 130, h: 40,
    svg: (c) =>
      `<path d="M4 6 L10 12 L4 18 L10 24 L4 30 L8 36 H126 L120 30 L126 24 L120 18 L126 12 L120 6 L124 4 H6 Z" fill="${c}" opacity="0.62"/>` +
      `<rect x="10" y="9" width="110" height="4" fill="#fff" opacity="0.35"/>`,
  },
  'shape/pin': {
    w: 56, h: 76,
    svg: (c) =>
      `<path d="M28 44 L28 72" stroke="#8a8f98" stroke-width="4" stroke-linecap="round"/>` +
      `<ellipse cx="28" cy="44" rx="18" ry="6" fill="${c}"/><path d="M18 12 H38 L34 40 H22 Z" fill="${c}"/>` +
      `<ellipse cx="28" cy="12" rx="16" ry="8" fill="${c}"/><ellipse cx="23" cy="10" rx="5" ry="3" fill="#fff" opacity="0.5"/>`,
  },
};

/** ขนาดกล่องบนบอร์ด (scale = 1) ของของที่แปะทุกชนิด — null = ตามเนื้อหา (ป้ายข้อความ) */
export function elementBox(st: Pick<StickerView, 'key' | 'img'>): { w: number; h: number } | null {
  switch (elementKind(st.key)) {
    case 'image':
      return st.img ? imageBoardSize(st.img) : { w: STICKER_SIZE, h: STICKER_SIZE };
    case 'shape': {
      const d = SHAPE_DEFS[st.key as ShapeKey];
      return d ? { w: d.w, h: d.h } : { w: STICKER_SIZE, h: STICKER_SIZE };
    }
    case 'text':
      return null;
    default:
      return { w: STICKER_SIZE, h: STICKER_SIZE };
  }
}

const cache = new Map<string, string>();

/** data URL ของรูปทรง (cache ตามสี) */
export function shapeDataUrl(key: string, color: string): string | null {
  const def = SHAPE_DEFS[key as ShapeKey];
  if (!def) return null;
  const k = `${key}|${color}`;
  let url = cache.get(k);
  if (!url) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${def.w} ${def.h}" width="${def.w}" height="${def.h}">${def.svg(color)}</svg>`;
    url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    cache.set(k, url);
  }
  return url;
}
