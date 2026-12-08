import type { FatalCode } from './config.ts';

export type Phase = 'writing' | 'revealed' | 'voting' | 'done';
export type TemplateId = 'went-well' | 'start-stop-continue' | 'mad-sad-glad' | '4ls' | 'year-end' | 'blank';
export type ThemeId = 'everyday' | 'year-end' | 'christmas' | 'songkran';
export type PickerStyle = 'orb' | 'gift' | 'rubik' | 'wheel';
export type Visibility = 'private' | 'public';
export type Mood = 'sunny' | 'cloudy' | 'rainy' | 'stormy';

export interface RoomSettings {
  anonymous: boolean;
  defaultVisibility: Visibility;
  votesPerPerson: number;
  stickersEnabled: boolean;
  /** host จัดเรียงการ์ดได้ช่วงล็อก */
  hostCanArrangeWhenLocked: boolean;
  /** สุ่มคนพูด: รวมคนที่ไม่มีโน๊ตด้วยไหม */
  pickIncludeNoNotes: boolean;
  /** เวลาพูดต่อคน (วินาที) หลังสุ่มได้ */
  speakSeconds: number;
  maxUsers: number;
}

export interface PickState {
  style: PickerStyle;
  winnerId: string;
  pool: string[];
  seed: number;
  /** server time ที่แอนิเมชันเริ่ม */
  startAt: number;
}

/** ข้อมูลห้องที่ client เห็นได้ (ไม่มี hostKeyHash) */
export interface RoomView {
  id: string;
  title: string;
  hostUserId: string | null;
  phase: Phase;
  /** เคย reveal แล้ว — หลัง Unlock โน๊ตใหม่เป็น public ทันที */
  everRevealed: boolean;
  /** server time ที่ reveal จะเกิด (ระหว่างนับถอยหลัง) */
  revealAt: number | null;
  template: TemplateId;
  theme: ThemeId;
  settings: RoomSettings;
  timer: { endsAt: number | null; total: number };
  spotlight: string | null;
  speaker: { spoken: string[]; current: string | null };
  pick: PickState | null;
  /** userId → mood (check-in) — แสดงเป็นกราฟรวม */
  moods: Record<string, Mood>;
  createdAt: number;
}

export interface UserProfile {
  name: string;
  color: string;
  avatar: string;
}

export interface UserView extends UserProfile {
  id: string;
  /** เลขประจำตัวสั้นๆ ในห้อง ใช้ใน cursor batch */
  n: number;
  online: boolean;
}

// ---------------- Board entities (server เต็ม) ----------------
export interface Note {
  id: string;
  authorId: string;
  x: number;
  y: number;
  z: number;
  color: string;
  text: string;
  visibility: Visibility;
  /** userId → จำนวนแต้ม */
  votes: Record<string, number>;
  updatedAt: number;
}

export interface Sticker {
  id: string;
  ownerId: string;
  key: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotation: number;
}

// ---------------- Board entities (ที่ client ได้รับ — กรองแล้ว) ----------------
interface NoteViewBase {
  id: string;
  x: number;
  y: number;
  z: number;
  color: string;
  mine: boolean;
  /** ไม่มีในโหมด anonymous */
  authorId?: string;
}
/** การ์ดคว่ำ: ไม่มี text และไม่มีอะไรบอกความยาวข้อความ */
export interface HiddenNoteView extends NoteViewBase {
  hidden: true;
}
export interface VisibleNoteView extends NoteViewBase {
  hidden: false;
  text: string;
  visibility: Visibility;
  votes: number;
  myVotes: number;
}
export type NoteView = HiddenNoteView | VisibleNoteView;

export interface StickerView extends Omit<Sticker, 'ownerId'> {
  mine: boolean;
  ownerId?: string;
}

export interface Progress {
  notes: number;
  /** userId ของคนที่เขียนแล้วอย่างน้อย 1 ใบ */
  writers: string[];
}

// ---------------- Intents (client → server, persistent) ----------------
export type BoardIntent =
  | { t: 'note.create'; id: string; x: number; y: number; color: string }
  | { t: 'note.move'; id: string; x: number; y: number }
  | { t: 'note.text'; id: string; text: string }
  | { t: 'note.color'; id: string; color: string }
  | { t: 'note.visibility'; id: string; visibility: Visibility }
  | { t: 'note.delete'; id: string }
  | { t: 'sticker.add'; id: string; key: string; x: number; y: number; scale: number; rotation: number }
  | { t: 'sticker.transform'; id: string; x: number; y: number; scale: number; rotation: number }
  | { t: 'sticker.remove'; id: string }
  | { t: 'vote'; noteId: string };

export type HostIntent =
  | { t: 'host.phase'; phase: Phase }
  | { t: 'host.timer'; seconds: number | null }
  | { t: 'host.summon'; x: number; y: number; zoom: number }
  | { t: 'host.spotlight'; noteId: string | null }
  | { t: 'host.kick'; userId: string }
  | { t: 'host.transfer'; userId: string }
  | { t: 'host.settings'; settings: Partial<Omit<RoomSettings, 'maxUsers'>> }
  | { t: 'host.room'; title?: string; theme?: ThemeId; template?: TemplateId }
  | { t: 'host.sort' }
  | { t: 'host.pick'; style: PickerStyle }
  | { t: 'host.pickDone' }
  | { t: 'host.pickSkip' }
  | { t: 'host.pickClose' }
  | { t: 'host.pickReset' };

// ---------------- Client → Server ----------------
export interface HelloMsg extends UserProfile {
  t: 'hello';
  userId: string;
  userSecret: string;
  hostKey?: string;
}
export type EphemeralMsg =
  | { t: 'c'; x: number; y: number }
  | { t: 'note.drag'; id: string; x: number; y: number }
  | { t: 'typing'; noteId: string }
  | { t: 'react'; emoji: string; x: number; y: number }
  | { t: 'chat'; text: string }
  | { t: 'mood'; mood: Mood };

export type ClientMessage =
  | HelloMsg
  | EphemeralMsg
  | ({ t: 'profile' } & UserProfile)
  | { t: 'ping'; t0: number }
  | (BoardIntent & { cid: string })
  | HostIntent;

// ---------------- Server → Client ----------------
export interface InitMsg {
  t: 'init';
  you: { id: string; n: number };
  room: RoomView;
  users: UserView[];
  notes: NoteView[];
  stickers: StickerView[];
  progress: Progress;
  serverNow: number;
}

export type FxMsg =
  | { t: 'fx'; kind: 'react'; emoji: string; x: number; y: number; by: string }
  | { t: 'fx'; kind: 'chat'; text: string; by: string }
  | { t: 'fx'; kind: 'typing'; noteId: string }
  | { t: 'fx'; kind: 'drag'; noteId: string; x: number; y: number; by?: string }
  | { t: 'fx'; kind: 'summon'; x: number; y: number; zoom: number }
  | { t: 'fx'; kind: 'sorted' };

export type ServerMessage =
  | InitMsg
  | { t: 'presence.join'; user: UserView }
  | { t: 'presence.leave'; userId: string }
  /** cursor batch แบบ flat: [n, x, y, n, x, y, …] */
  | { t: 'cursors'; d: number[] }
  | { t: 'room.patch'; room: Partial<RoomView> }
  | { t: 'note.upsert'; notes: NoteView[] }
  | { t: 'note.remove'; id: string }
  | { t: 'sticker.upsert'; sticker: StickerView }
  | { t: 'sticker.remove'; id: string }
  | { t: 'progress'; progress: Progress }
  | { t: 'ack'; cid: string }
  | { t: 'reject'; cid: string; reason: string }
  | { t: 'reveal.countdown'; revealAt: number }
  | { t: 'reveal.payload'; notes: NoteView[]; room: Partial<RoomView> }
  | FxMsg
  | { t: 'pong'; t0: number; serverNow: number }
  | { t: 'fatal'; code: FatalCode };

// ---------------- HTTP ----------------
export interface CreateRoomRequest {
  title: string;
  template: TemplateId;
  theme: ThemeId;
}
export interface CreateRoomResponse {
  roomId: string;
  hostKey: string;
}
/** GET /api/rooms/:id — ข้อมูลสาธารณะสำหรับหน้า join */
export interface RoomInfo {
  title: string;
  template: TemplateId;
  theme: ThemeId;
  onlineCount: number;
}
