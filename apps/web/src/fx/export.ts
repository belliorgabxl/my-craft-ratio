import {
  COLUMN_HEADER_H,
  ELEMENT_COLORS,
  NOTE_H,
  NOTE_W,
  STICKER_SIZE,
  columnOf,
  columnRects,
  elementInk,
  elementKind,
  getTemplate,
  type NoteView,
  type RoomView,
  type ShapeKey,
  type StickerView,
  type UserView,
} from '@retro/shared';
import { imageUrl } from '../lib/images.ts';
import { SHAPE_DEFS, elementBox, shapeDataUrl } from '../lib/shapes.ts';
import { stickerDef, stickerUrl } from '../lib/stickers.ts';

type Visible = Extract<NoteView, { hidden: false }>;

export function toMarkdown(room: RoomView, notes: NoteView[], users: Record<string, UserView>): string {
  const t = getTemplate(room.template);
  const visible = notes.filter((n): n is Visible => !n.hidden && n.text.trim() !== '');
  const groups = new Map<number, Visible[]>();
  for (const n of visible) {
    const c = columnOf(room.template, n.x, n.y);
    groups.set(c, [...(groups.get(c) ?? []), n]);
  }
  const date = new Date().toLocaleDateString('th-TH', { dateStyle: 'long' });
  const people = Object.values(users).filter((u) => visible.some((n) => n.authorId === u.id)).length;
  const lines = [`# ${room.title}`, '', `${date}  ${visible.length} โน๊ต${room.settings.anonymous ? '' : `  ${people} คน`}`, ''];
  const section = (title: string, list: Visible[] | undefined) => {
    if (!list?.length) return;
    lines.push(`## ${title}`, '');
    for (const n of [...list].sort((a, b) => b.votes - a.votes || a.y - b.y)) {
      const who = !room.settings.anonymous && n.authorId ? users[n.authorId]?.name : undefined;
      const text = n.text.trim().replace(/\n+/g, ' / ');
      lines.push(`- ${text}${n.votes ? ` **(${n.votes} แต้ม)**` : ''}${who ? `  ${who}` : ''}`);
    }
    lines.push('');
  };
  t.columns.forEach((c, i) => section(`${c.emoji} ${c.title}`, groups.get(i)));
  section(t.columns.length ? 'อื่นๆ' : 'โน๊ต', groups.get(-1));
  return lines.join('\n');
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    // ภาษาไทยไม่มีช่องว่างระหว่างคำ  ตัดทีละตัวอักษร (ใช้ Intl.Segmenter ถ้ามี)
    const seg = typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(para)].map((s) => s.segment) : [...para];
    for (const w of seg) {
      if (ctx.measureText(line + w).width > maxW && line) {
        out.push(line);
        line = w.trimStart();
      } else line += w;
    }
    out.push(line);
  }
  return out;
}

const loadImg = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** PNG ของบอร์ด  วาดเองด้วย canvas (ไม่ต้องใช้ไลบรารี) */
export async function toPng(room: RoomView, notes: NoteView[], stickers: StickerView[], users: Record<string, UserView>): Promise<Blob> {
  await document.fonts.ready;
  const cols = columnRects(room.template);
  const tmpl = getTemplate(room.template);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const c of cols) xs.push(c.x, c.x + c.w), ys.push(c.y, c.y + Math.max(600, Math.min(c.h, maxNoteBottom(notes) + 40)));
  for (const n of notes) xs.push(n.x, n.x + NOTE_W), ys.push(n.y, n.y + NOTE_H);
  for (const s of stickers) {
    // ป้ายข้อความไม่มีขนาดตายตัว  ประมาณจากความยาวข้อความ
    const b = elementBox(s) ?? { w: 40 + (s.text?.length ?? 4) * 14, h: 40 };
    const r = (Math.max(b.w, b.h) * s.scale) / 2;
    xs.push(s.x - r, s.x + r);
    ys.push(s.y - r, s.y + r);
  }
  if (!xs.length) xs.push(0, 800), ys.push(0, 600);
  const pad = 60;
  const minX = Math.min(...xs) - pad;
  const minY = Math.min(...ys) - pad - 70;
  const w = Math.max(...xs) + pad - minX;
  const h = Math.max(...ys) + pad - minY;
  const scale = Math.min(2, 4000 / w, 4000 / h);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  ctx.translate(-minX, -minY);
  const css = getComputedStyle(document.querySelector('.room') ?? document.body);
  ctx.fillStyle = css.getPropertyValue('--bg').trim() || '#fbf6ee';
  ctx.fillRect(minX, minY, w, h);

  ctx.fillStyle = css.getPropertyValue('--board-ink').trim() || '#3b3226';
  ctx.font = '600 36px "IBM Plex Sans Thai", sans-serif';
  ctx.fillText(room.title, minX + pad, minY + pad + 20);

  cols.forEach((c, i) => {
    const colH = Math.max(...ys) - c.y;
    ctx.globalAlpha = Math.min(0.55, Number(css.getPropertyValue('--column-alpha')) + 0.1 || 0.55);
    ctx.fillStyle = tmpl.columns[i]!.tint;
    roundRect(ctx, c.x, c.y, c.w, colH, 24);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = css.getPropertyValue('--column-head').trim() || '#3b3226';
    ctx.font = '600 30px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`${tmpl.columns[i]!.emoji} ${tmpl.columns[i]!.title}`, c.x + 24, c.y + COLUMN_HEADER_H / 2 + 12);
  });

  const items = [
    ...notes.map((n) => ({ z: n.z, draw: () => drawNote(ctx, n, users, room.settings.anonymous) })),
    ...stickers.map((s) => ({ z: s.z, draw: () => drawSticker(ctx, s, room.id) })),
  ].sort((a, b) => a.z - b.z);
  for (const it of items) await it.draw();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'));
}

const maxNoteBottom = (notes: NoteView[]) => Math.max(0, ...notes.map((n) => n.y + NOTE_H));

function drawNote(ctx: CanvasRenderingContext2D, n: NoteView, users: Record<string, UserView>, anonymous: boolean) {
  ctx.save();
  ctx.shadowColor = 'rgba(80,60,30,0.18)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = n.color;
  roundRect(ctx, n.x, n.y, NOTE_W, NOTE_H, 2);
  ctx.fill();
  ctx.restore();
  if (n.hidden) return;
  ctx.fillStyle = '#3b3226';
  const size = n.text.length < 40 ? 20 : n.text.length < 90 ? 17 : n.text.length < 180 ? 15 : 13;
  ctx.font = `${size}px Itim, "IBM Plex Sans Thai", cursive`;
  const lines = wrap(ctx, n.text, NOTE_W - 24);
  const maxLines = Math.floor((NOTE_H - 44) / (size * 1.3));
  lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, n.x + 12, n.y + 14 + size + i * size * 1.3));
  ctx.font = '12px "IBM Plex Sans Thai", sans-serif';
  ctx.fillStyle = 'rgba(59,50,38,0.65)';
  const who = !anonymous && n.authorId ? users[n.authorId] : undefined;
  if (who) ctx.fillText(`${who.avatar} ${who.name}`, n.x + 12, n.y + NOTE_H - 12);
  if (n.votes) {
    ctx.fillStyle = '#e8590c';
    ctx.font = '600 13px "IBM Plex Sans Thai", sans-serif';
    ctx.fillText(`● ${n.votes}`, n.x + NOTE_W - 44, n.y + NOTE_H - 12);
  }
}

function drawPill(ctx: CanvasRenderingContext2D, text: string, bg: string, ink: string) {
  ctx.font = '600 20px "IBM Plex Sans Thai", sans-serif';
  const tw = ctx.measureText(text).width + 28;
  ctx.fillStyle = bg;
  roundRect(ctx, -tw / 2, -20, tw, 40, 20);
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.fillText(text, -tw / 2 + 14, 7);
}

async function drawSticker(ctx: CanvasRenderingContext2D, s: StickerView, roomId: string) {
  const kind = elementKind(s.key);
  const color = s.color ?? ELEMENT_COLORS[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate((s.rotation * Math.PI) / 180);
  ctx.scale(s.scale, s.scale);
  if (kind === 'text' && s.text) {
    drawPill(ctx, s.text, color, elementInk(color));
  } else if (kind === 'image' && s.img) {
    const b = elementBox(s)!;
    const img = await loadImg(imageUrl(roomId, s.img.id));
    if (img) {
      // กรอบขาวแบบโพลารอยด์ให้เหมือนบนบอร์ด
      ctx.fillStyle = '#fff';
      ctx.fillRect(-b.w / 2 - 5, -b.h / 2 - 5, b.w + 10, b.h + 10);
      ctx.drawImage(img, -b.w / 2, -b.h / 2, b.w, b.h);
    }
  } else if (kind === 'shape') {
    const sd = SHAPE_DEFS[s.key as ShapeKey];
    const url = shapeDataUrl(s.key, color);
    const img = url ? await loadImg(url) : null;
    if (sd && img) {
      ctx.drawImage(img, -sd.w / 2, -sd.h / 2, sd.w, sd.h);
      if (sd.textBox && s.text) {
        const tb = sd.textBox;
        const size = s.text.length <= 10 ? 26 : s.text.length <= 20 ? 20 : s.text.length <= 36 ? 16 : 13;
        ctx.font = `${size}px Itim, "IBM Plex Sans Thai", cursive`;
        ctx.fillStyle = sd.textInk?.(color) ?? '#3b3226';
        ctx.textAlign = 'center';
        const lines = wrap(ctx, s.text, tb.w * sd.w).slice(0, Math.max(1, Math.floor((tb.h * sd.h) / (size * 1.2))));
        const cx = -sd.w / 2 + (tb.x + tb.w / 2) * sd.w;
        const cy = -sd.h / 2 + (tb.y + tb.h / 2) * sd.h - ((lines.length - 1) * size * 1.2) / 2 + size * 0.35;
        lines.forEach((l, i) => ctx.fillText(l, cx, cy + i * size * 1.2));
      }
    }
  } else {
    const def = stickerDef(s.key);
    const url = def && stickerUrl(def);
    if (url) {
      const img = await loadImg(url);
      if (img) ctx.drawImage(img, -STICKER_SIZE / 2, -STICKER_SIZE / 2, STICKER_SIZE, STICKER_SIZE);
    } else if (def?.label) {
      drawPill(ctx, def.label, def.color ?? '#333', '#fff');
    }
  }
  ctx.restore();
}

export function download(blob: Blob, name: string): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
