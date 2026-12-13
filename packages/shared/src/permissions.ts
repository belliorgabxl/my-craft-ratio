import type { BoardIntent, Note, Phase, RoomSettings, Sticker } from './types.ts';

export interface ActorCtx {
  userId: string;
  isHost: boolean;
  phase: Phase;
  everRevealed: boolean;
  settings: RoomSettings;
}

export type Reason =
  | 'locked'
  | 'not-owner'
  | 'not-found'
  | 'exists'
  | 'limit'
  | 'not-voting'
  | 'no-votes-left'
  | 'stickers-disabled'
  | 'already-public'
  /** ข้อมูลชิ้นงานไม่ครบ/ไม่ถูก (เช่น ป้ายไม่มีข้อความ, รูปที่ไม่ได้อัปโหลดไว้) */
  | 'invalid';

const writing = (c: ActorCtx) => c.phase === 'writing';
const hostArranging = (c: ActorCtx) => c.isHost && (writing(c) || c.settings.hostCanArrangeWhenLocked);

/**
 * กติกาสิทธิ์ทั้งหมด (BRIEF §2, §3) — ใช้ทั้ง server (ตัวจริง) และ client (ซ่อนปุ่ม)
 * คืน null = ทำได้
 */
export function checkNote(intent: BoardIntent['t'], c: ActorCtx, note: Pick<Note, 'authorId'> | null): Reason | null {
  const own = !!note && note.authorId === c.userId;
  switch (intent) {
    case 'note.create':
      return writing(c) ? null : 'locked';
    case 'note.move':
      if (!note) return 'not-found';
      if (own && writing(c)) return null;
      return hostArranging(c) ? null : own ? 'locked' : 'not-owner';
    case 'note.text':
    case 'note.color':
    case 'note.visibility':
      if (!note) return 'not-found';
      if (!own) return 'not-owner';
      return writing(c) ? null : 'locked';
    case 'note.delete':
      if (!note) return 'not-found';
      if (c.isHost) return null;
      if (!own) return 'not-owner';
      return writing(c) ? null : 'locked';
    case 'vote':
      if (!note) return 'not-found';
      return c.phase === 'voting' ? null : 'not-voting';
    default:
      return null;
  }
}

export function checkSticker(intent: BoardIntent['t'], c: ActorCtx, sticker: Pick<Sticker, 'ownerId'> | null): Reason | null {
  const own = !!sticker && sticker.ownerId === c.userId;
  switch (intent) {
    case 'sticker.add':
      if (!writing(c)) return 'locked';
      return c.settings.stickersEnabled || c.isHost ? null : 'stickers-disabled';
    case 'sticker.transform':
      if (!sticker) return 'not-found';
      if (own && writing(c)) return null;
      return hostArranging(c) ? null : own ? 'locked' : 'not-owner';
    case 'sticker.edit':
      // แก้ข้อความ/สีได้เฉพาะเจ้าของ ช่วง writing
      if (!sticker) return 'not-found';
      if (!own) return 'not-owner';
      return writing(c) ? null : 'locked';
    case 'sticker.remove':
      if (!sticker) return 'not-found';
      if (c.isHost) return null;
      if (!own) return 'not-owner';
      return writing(c) ? null : 'locked';
    default:
      return null;
  }
}

/** ส่ง typing / drag ได้ไหม (ephemeral) */
export const canTouchNote = (c: ActorCtx, note: Pick<Note, 'authorId'>, kind: 'typing' | 'drag'): boolean =>
  kind === 'typing' ? note.authorId === c.userId && writing(c) : checkNote('note.move', c, note) === null;
