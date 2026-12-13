import {
  BOARD_LIMIT,
  MAX_NOTES_PER_USER,
  MAX_NOTES_TOTAL,
  MAX_STICKERS_PER_USER,
  MAX_STICKERS_TOTAL,
  STICKER_SCALE_MAX,
  STICKER_SCALE_MIN,
} from './config.ts';
import { editElement, normalizeElement } from './elements.ts';
import { checkNote, checkSticker, type ActorCtx, type Reason } from './permissions.ts';
import type { BoardIntent, Note, Sticker } from './types.ts';

export interface BoardState {
  notes: Map<string, Note>;
  stickers: Map<string, Sticker>;
  nextZ: number;
}

export type ApplyResult =
  | {
      ok: true;
      changedNotes?: string[];
      removedNote?: string;
      changedSticker?: string;
      removedSticker?: string;
    }
  | { ok: false; reason: Reason };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const coord = (v: number) => clamp(Math.round(v), -BOARD_LIMIT, BOARD_LIMIT);

/**
 * ตัวจริงของ logic บอร์ด: ตรวจสิทธิ์ แล้วแก้ state (mutate เพื่อความเร็วฝั่ง server)
 * client ใช้ checkNote/checkSticker ชุดเดียวกันสำหรับ optimistic update
 */
export function applyIntent(s: BoardState, i: BoardIntent, c: ActorCtx, now: number): ApplyResult {
  const fail = (reason: Reason): ApplyResult => ({ ok: false, reason });

  if (i.t.startsWith('note.') || i.t === 'vote') {
    const id = i.t === 'vote' ? i.noteId : (i as { id: string }).id;
    const note = s.notes.get(id) ?? null;
    if (i.t === 'note.create' && note) return fail('exists');
    const reason = checkNote(i.t, c, note);
    if (reason) return fail(reason);

    switch (i.t) {
      case 'note.create': {
        let mine = 0;
        for (const n of s.notes.values()) if (n.authorId === c.userId) mine++;
        if (mine >= MAX_NOTES_PER_USER || s.notes.size >= MAX_NOTES_TOTAL) return fail('limit');
        s.notes.set(i.id, {
          id: i.id,
          authorId: c.userId,
          x: coord(i.x),
          y: coord(i.y),
          z: s.nextZ++,
          color: i.color,
          text: '',
          // หลังเคย reveal แล้ว โน๊ตใหม่เป็น public ทันที (BRIEF §13.2)
          visibility: c.everRevealed ? 'public' : c.settings.defaultVisibility,
          votes: {},
          updatedAt: now,
        });
        return { ok: true, changedNotes: [i.id] };
      }
      case 'note.move':
        note!.x = coord(i.x);
        note!.y = coord(i.y);
        note!.z = s.nextZ++;
        break;
      case 'note.text':
        note!.text = i.text;
        break;
      case 'note.color':
        note!.color = i.color;
        break;
      case 'note.visibility':
        if (c.everRevealed && i.visibility === 'private') return fail('already-public');
        note!.visibility = i.visibility;
        break;
      case 'note.delete':
        s.notes.delete(id);
        return { ok: true, removedNote: id };
      case 'vote': {
        // กดการ์ด = ให้ 1 แต้ม, กดซ้ำ = ถอน (BRIEF §4.8)
        const mineHere = note!.votes[c.userId] ?? 0;
        if (mineHere > 0) {
          delete note!.votes[c.userId];
        } else {
          let used = 0;
          for (const n of s.notes.values()) used += n.votes[c.userId] ?? 0;
          if (used >= c.settings.votesPerPerson) return fail('no-votes-left');
          note!.votes[c.userId] = 1;
        }
        break;
      }
    }
    note!.updatedAt = now;
    return { ok: true, changedNotes: [id] };
  }

  // stickers
  const sticker = s.stickers.get(i.id) ?? null;
  if (i.t === 'sticker.add' && sticker) return fail('exists');
  const reason = checkSticker(i.t, c, sticker);
  if (reason) return fail(reason);
  switch (i.t) {
    case 'sticker.add': {
      let mine = 0;
      for (const st of s.stickers.values()) if (st.ownerId === c.userId) mine++;
      if (mine >= MAX_STICKERS_PER_USER || s.stickers.size >= MAX_STICKERS_TOTAL) return fail('limit');
      const extra = normalizeElement(i.key, i);
      if (!extra) return fail('invalid');
      s.stickers.set(i.id, {
        ...extra,
        id: i.id,
        ownerId: c.userId,
        key: i.key,
        x: coord(i.x),
        y: coord(i.y),
        z: s.nextZ++,
        scale: clamp(i.scale, STICKER_SCALE_MIN, STICKER_SCALE_MAX),
        rotation: i.rotation % 360,
      });
      return { ok: true, changedSticker: i.id };
    }
    case 'sticker.transform':
      Object.assign(sticker!, {
        x: coord(i.x),
        y: coord(i.y),
        z: s.nextZ++,
        scale: clamp(i.scale, STICKER_SCALE_MIN, STICKER_SCALE_MAX),
        rotation: i.rotation % 360,
      });
      return { ok: true, changedSticker: i.id };
    case 'sticker.edit': {
      const extra = editElement(sticker!.key, sticker!, i);
      if (!extra) return fail('invalid');
      Object.assign(sticker!, extra);
      return { ok: true, changedSticker: i.id };
    }
    case 'sticker.remove':
      s.stickers.delete(i.id);
      return { ok: true, removedSticker: i.id };
  }
  return fail('not-found');
}
