import { create } from 'zustand';
import { normalizeNoteColor, type FatalCode, type GameView, type NoteView, type Progress, type RoomView, type ServerMessage, type StickerView, type UserView } from '@retro/shared';

/** โน๊ตในห้องเก่ายังเก็บสีพาสเทลชุดเดิม  แปลงเป็นสีสดชุดใหม่ตอนรับเข้า store */
const withColor = (n: NoteView): NoteView => {
  const color = normalizeNoteColor(n.color);
  return color === n.color ? n : { ...n, color };
};

export type ConnStatus = 'connecting' | 'open' | 'reconnecting' | 'fatal';

export interface RemoteDrag {
  x: number;
  y: number;
  by?: string;
  at: number;
}

export interface RoomState {
  status: ConnStatus;
  fatal: FatalCode | null;
  you: { id: string; n: number } | null;
  room: RoomView | null;
  users: Record<string, UserView>;
  notes: Record<string, NoteView>;
  stickers: Record<string, StickerView>;
  progress: Progress;
  /** เกมปริศนา (null = ไม่มีเกม) */
  game: GameView | null;
  /** คนอื่นกำลังลากการ์ด (ephemeral) */
  remoteDrag: Record<string, RemoteDrag>;
  /** noteId  เวลาที่ได้ typing ล่าสุด */
  typing: Record<string, number>;
  /** แอนิเมชันพลิกการ์ดตอน reveal: noteId  delay (ms) */
  flip: Record<string, number> | null;
  /** การ์ดเลื่อนแบบนุ่มนวล (sort by votes) จนถึงเวลานี้ */
  sortAnimUntil: number;
  /** สติ๊กเกอร์ที่เพิ่งแปะ  เล่น squish */
  freshStickers: Record<string, number>;
}

const initial: RoomState = {
  status: 'connecting',
  fatal: null,
  you: null,
  room: null,
  users: {},
  notes: {},
  stickers: {},
  progress: { notes: 0, writers: [] },
  game: null,
  remoteDrag: {},
  typing: {},
  flip: null,
  sortAnimUntil: 0,
  freshStickers: {},
};

export const useRoomStore = create<RoomState>(() => initial);
export const getRoom = useRoomStore.getState;
export const setRoom = useRoomStore.setState;

export const resetRoomStore = () => setRoom(initial, true);

export function setStatus(status: ConnStatus, fatal: FatalCode | null = null): void {
  setRoom((s) => (s.status === 'fatal' ? s : { status, fatal }));
}

const without = <T,>(rec: Record<string, T>, id: string): Record<string, T> => {
  if (!(id in rec)) return rec;
  const next = { ...rec };
  delete next[id];
  return next;
};

/** ลบ remote drag ของการ์ดที่ได้ตำแหน่งจริงแล้ว */
function upsertNotes(s: RoomState, list: NoteView[]): Partial<RoomState> {
  const notes = { ...s.notes };
  let remoteDrag = s.remoteDrag;
  for (const n of list) {
    notes[n.id] = withColor(n);
    remoteDrag = without(remoteDrag, n.id);
  }
  return { notes, remoteDrag };
}

const FLIP_WAVE_MS = 1200;

/** ข้อความ persistent/presence  state (cursor/react/chat ไม่ผ่านที่นี่) */
export function applyServerMessage(msg: ServerMessage): void {
  switch (msg.t) {
    case 'init':
      setRoom({
        status: 'open',
        you: msg.you,
        room: msg.room,
        users: Object.fromEntries(msg.users.map((u) => [u.id, u])),
        notes: Object.fromEntries(msg.notes.map((n) => [n.id, withColor(n)])),
        stickers: Object.fromEntries(msg.stickers.map((s) => [s.id, s])),
        progress: msg.progress,
        game: msg.game,
        remoteDrag: {},
      });
      return;
    case 'presence.join':
      setRoom((s) => ({ users: { ...s.users, [msg.user.id]: msg.user } }));
      return;
    case 'presence.leave':
      setRoom((s) => {
        const u = s.users[msg.userId];
        return u ? { users: { ...s.users, [u.id]: { ...u, online: false } } } : s;
      });
      return;
    case 'room.patch':
      setRoom((s) => (s.room ? { room: { ...s.room, ...msg.room } } : s));
      return;
    case 'note.upsert':
      setRoom((s) => upsertNotes(s, msg.notes));
      return;
    case 'note.remove':
      setRoom((s) => ({ notes: without(s.notes, msg.id), remoteDrag: without(s.remoteDrag, msg.id) }));
      return;
    case 'sticker.upsert':
      setRoom((s) => ({
        stickers: { ...s.stickers, [msg.sticker.id]: msg.sticker },
        freshStickers: s.stickers[msg.sticker.id] ? s.freshStickers : { ...s.freshStickers, [msg.sticker.id]: Date.now() },
      }));
      return;
    case 'sticker.remove':
      setRoom((s) => ({ stickers: without(s.stickers, msg.id) }));
      return;
    case 'progress':
      setRoom({ progress: msg.progress });
      return;
    case 'game':
      setRoom({ game: msg.game });
      return;
    case 'reveal.countdown':
      setRoom((s) => (s.room ? { room: { ...s.room, revealAt: msg.revealAt } } : s));
      return;
    case 'reveal.payload': {
      const s = getRoom();
      // การ์ดที่เคยคว่ำ/เป็น private  พลิกไล่เป็นคลื่นจากซ้ายไปขวา
      const flipping = Object.values(s.notes).filter((n) => n.hidden || n.visibility === 'private');
      const xs = flipping.map((n) => n.x);
      const minX = Math.min(...xs);
      const span = Math.max(1, Math.max(...xs) - minX);
      const flip = Object.fromEntries(flipping.map((n) => [n.id, Math.round(((n.x - minX) / span) * FLIP_WAVE_MS)]));
      setRoom({
        ...upsertNotes(s, msg.notes),
        room: s.room ? { ...s.room, ...msg.room } : s.room,
        flip: flipping.length ? flip : null,
      });
      setTimeout(() => setRoom({ flip: null }), FLIP_WAVE_MS + 900);
      return;
    }
    case 'fx':
      if (msg.kind === 'typing') setRoom((s) => ({ typing: { ...s.typing, [msg.noteId]: Date.now() } }));
      else if (msg.kind === 'drag')
        setRoom((s) => ({ remoteDrag: { ...s.remoteDrag, [msg.noteId]: { x: msg.x, y: msg.y, by: msg.by, at: Date.now() } } }));
      else if (msg.kind === 'sorted') setRoom({ sortAnimUntil: Date.now() + 1500 });
      return;
    case 'fatal':
      setRoom({ status: 'fatal', fatal: msg.code });
      return;
    default:
      return;
  }
}

// ---- selectors ----
export const selectIsHost = (s: RoomState) => !!s.you && s.room?.hostUserId === s.you.id;
export const selectPhase = (s: RoomState) => s.room?.phase ?? 'writing';
export const selectVotesLeft = (s: RoomState) => {
  const total = s.room?.settings.votesPerPerson ?? 0;
  let used = 0;
  for (const n of Object.values(s.notes)) if (!n.hidden) used += n.myVotes;
  return total - used;
};
