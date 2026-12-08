import { COLUMN_GAP, COLUMN_H, COLUMN_HEADER_H, COLUMN_W, NOTE_H, NOTE_W } from './config.ts';
import { getTemplate } from './templates.ts';
import type { TemplateId } from './types.ts';

export interface ColumnRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export function columnRects(template: TemplateId): ColumnRect[] {
  return getTemplate(template).columns.map((_, i) => ({ index: i, x: i * (COLUMN_W + COLUMN_GAP), y: 0, w: COLUMN_W, h: COLUMN_H }));
}

/** คอลัมน์ที่จุดกึ่งกลางโน๊ตตกอยู่ (-1 = นอกคอลัมน์) */
export function columnOf(template: TemplateId, x: number, y: number): number {
  const cx = x + NOTE_W / 2;
  const cy = y + NOTE_H / 2;
  for (const c of columnRects(template)) if (cx >= c.x && cx < c.x + c.w && cy >= c.y && cy < c.y + c.h) return c.index;
  return -1;
}

/** จุดเริ่มต้นที่ดีสำหรับกล้อง: กลางคอลัมน์ทั้งหมด */
export function boardCenter(template: TemplateId): { x: number; y: number } {
  const cols = columnRects(template);
  if (!cols.length) return { x: 0, y: 0 };
  const last = cols[cols.length - 1]!;
  return { x: (last.x + last.w) / 2, y: 420 };
}

const GRID_GAP = 20;

/**
 * Sort by votes: เรียงในคอลัมน์เดิม (มากไปน้อย) แบบตาราง 2 คอลัมน์;
 * โน๊ตนอกคอลัมน์เรียงต่อกันด้านล่างบอร์ด
 */
export function sortLayout(
  template: TemplateId,
  notes: ReadonlyArray<{ id: string; x: number; y: number; votes: number }>,
): Map<string, { x: number; y: number }> {
  const cols = columnRects(template);
  const groups = new Map<number, typeof notes[number][]>();
  for (const n of notes) {
    const c = columnOf(template, n.x, n.y);
    groups.set(c, [...(groups.get(c) ?? []), n]);
  }
  const out = new Map<string, { x: number; y: number }>();
  for (const [c, list] of groups) {
    const sorted = [...list].sort((a, b) => b.votes - a.votes || a.y - b.y || a.x - b.x);
    const rect = cols[c];
    const perRow = rect ? Math.max(1, Math.floor((rect.w - GRID_GAP) / (NOTE_W + GRID_GAP))) : 6;
    const ox = rect ? rect.x + (rect.w - perRow * (NOTE_W + GRID_GAP) + GRID_GAP) / 2 : 0;
    const oy = rect ? rect.y + COLUMN_HEADER_H + 16 : (cols.length ? COLUMN_H + 120 : 0);
    sorted.forEach((n, i) => {
      out.set(n.id, { x: Math.round(ox + (i % perRow) * (NOTE_W + GRID_GAP)), y: Math.round(oy + Math.floor(i / perRow) * (NOTE_H + GRID_GAP)) });
    });
  }
  return out;
}
