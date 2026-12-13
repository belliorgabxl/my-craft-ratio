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
  /** ใครกดเล่น/หยุด/ข้าม/ลบคิวเพลงของคนอื่นได้ (เพิ่มคิวได้ทุกคนเสมอ) */
  musicControl: 'everyone' | 'host';
  maxUsers: number;
}

export interface MusicTrack {
  id: string;
  videoId: string;
  title: string;
  /** ชื่อช่อง YouTube */
  author: string;
  addedBy: string;
}

/** เครื่องเล่นเพลงของห้อง (มีจุดเดียว ทุกคนได้ยินเพลงเดียวกันพร้อมกัน) */
export interface MusicState {
  /** queue[0] = เพลงที่กำลังเล่น/พักอยู่ */
  queue: MusicTrack[];
  playing: boolean;
  /** server time ที่ตรงกับวินาทีที่ 0 ของเพลงปัจจุบัน (ตอนเล่นอยู่) */
  startedAt: number | null;
  /** ตำแหน่ง (วินาที) ตอนหยุดชั่วคราว */
  pausedAt: number;
}

export interface PickState {
  style: PickerStyle;
  winnerId: string;
  pool: string[];
  seed: number;
  /** server time ที่แอนิเมชันเริ่ม */
  startAt: number;
}

// ---------------- เกมปริศนา (ช่วยกันเล่นหลัง retro) ----------------
export type PuzzleId = 'safe' | 'lights' | 'pipes';

/** การ์ดเบาะแสตู้เซฟ: `sym = eq` หรือ `sym = ref + delta` */
export interface SafeCard {
  sym: string;
  eq?: number;
  ref?: string;
  delta?: number;
}

/** ส่วนของโจทย์ที่ทุกคนเห็นเหมือนกัน */
export interface SafePublic {
  kind: 'safe';
  /** สัญลักษณ์บนหน้าปัดแต่ละหลัก */
  lock: string[];
  dials: number[];
  /** หลักที่เปิดด้วยคำใบ้แล้ว (null = ยังไม่เปิด) */
  shown: (number | null)[];
}
export interface LightsPublic {
  kind: 'lights';
  size: number;
  on: boolean[];
  /** ช่องที่คำใบ้บอกให้กด */
  hint: number | null;
}
export interface PipesPublic {
  kind: 'pipes';
  w: number;
  h: number;
  /** แถวของก๊อก (ขอบซ้าย) และกุญแจ (ขอบขวา) */
  src: number;
  dst: number;
  /** รูปท่อตั้งต้น (bit N=1 E=2 S=4 W=8) ก่อนหมุน */
  tiles: number[];
  /** หมุนตามเข็มนาฬิกากี่ครั้ง (0–3) */
  rot: number[];
  /** ช่องที่คำใบ้หมุนให้ถูกแล้ว (หมุนต่อไม่ได้) */
  locked: boolean[];
}
export type PuzzlePublic = SafePublic | LightsPublic | PipesPublic;

/** โจทย์เต็ม (อยู่บน server เท่านั้น — มีเฉลย) */
export interface SafeFull extends SafePublic {
  code: number[];
  cards: SafeCard[];
}
export interface LightsFull extends LightsPublic {
  start: boolean[];
  /** ช่องที่ยังต้องกด (parity) — คำใบ้เลือกจากตรงนี้ */
  need: boolean[];
  needStart: boolean[];
}
export interface PipesFull extends PipesPublic {
  start: number[];
  /** มุมหมุนที่ถูกของท่อบนเส้นทางเฉลย (-1 = ท่อหลอก) */
  sol: number[];
}
export type PuzzleFull = SafeFull | LightsFull | PipesFull;

/** สิ่งที่แต่ละคนเห็น: ตู้เซฟเห็นเฉพาะการ์ดเบาะแสของตัวเอง */
export interface SafeView extends SafePublic {
  myCards: SafeCard[];
  cardTotal: number;
  /** รหัสเฉลย (หลังปลดล็อกแล้วเท่านั้น) */
  code?: number[];
}
export type PuzzleView = SafeView | LightsPublic | PipesPublic;

export type GameStage = 'lobby' | 'playing' | 'solved';

interface GameBase {
  stage: GameStage;
  /** เพิ่มทุกครั้งที่ host เริ่มเกมใหม่ */
  round: number;
  startedAt: number | null;
  solvedAt: number | null;
  moves: number;
  hints: number;
}
export interface GameState extends GameBase {
  /** userId → เกมที่อยากเล่น */
  votes: Record<string, PuzzleId>;
  puzzle: PuzzleFull | null;
  /** userId → จำนวนครั้งที่ช่วยกด */
  helpers: Record<string, number>;
}
export interface GameView extends GameBase {
  votes: Partial<Record<PuzzleId, number>>;
  myVote: PuzzleId | null;
  puzzle: PuzzleView | null;
  /** ไม่มีในโหมด anonymous */
  helpers?: Record<string, number>;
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
  music: MusicState;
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

export interface StickerImage {
  /** id ของรูปใน storage ของห้อง (GET /api/rooms/:roomId/images/:id) */
  id: string;
  w: number;
  h: number;
}

/** ข้อมูลเพิ่มของชิ้นงานที่ผู้ใช้สร้างเอง (ป้ายข้อความ / รูปทรง / รูปภาพ) */
export interface ElementExtra {
  /** ข้อความบนป้าย (custom/text) หรือในบับเบิลคำพูด */
  text?: string;
  /** สีของป้าย / รูปทรง (ELEMENT_COLORS) */
  color?: string;
  /** รูปที่อัปโหลด (custom/image) */
  img?: StickerImage;
}

/**
 * ของที่แปะบนบอร์ดได้ทุกชนิด — key บอกชนิด:
 * - `pack/name` สติ๊กเกอร์จาก manifest
 * - `custom/text` ป้ายข้อความ, `custom/image` รูปภาพ, `shape/*` รูปทรง (ดู elements.ts)
 */
export interface Sticker extends ElementExtra {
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
  | ({ t: 'sticker.add'; id: string; key: string; x: number; y: number; scale: number; rotation: number } & ElementExtra)
  | { t: 'sticker.transform'; id: string; x: number; y: number; scale: number; rotation: number }
  | { t: 'sticker.edit'; id: string; text?: string; color?: string }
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
  | { t: 'host.pickReset' }
  /** open = เปิดหน้าโหวตเลือกเกม (หรือกลับไปหน้าเลือกเกม), close = ปิดเกม */
  | { t: 'host.game'; op: 'open' | 'close' }
  /** host เลือกเกมได้เลยโดยไม่ต้องรอผลโหวต */
  | { t: 'host.gameStart'; puzzle: PuzzleId };

/** เกมปริศนา: ทุกคนในห้องช่วยกันเล่น */
export type GameIntent =
  | { t: 'game.vote'; puzzle: PuzzleId }
  | { t: 'game.dial'; i: number; d: 1 | -1 }
  | { t: 'game.light'; i: number }
  | { t: 'game.pipe'; i: number }
  | { t: 'game.reset' }
  | { t: 'game.hint' };

/** เพลง: เพิ่มคิวได้ทุกคน ส่วนเล่น/หยุด/ข้าม ขึ้นกับ settings.musicControl */
export type MusicIntent =
  | { t: 'music.add'; url: string }
  | { t: 'music.remove'; trackId: string }
  | { t: 'music.play' }
  | { t: 'music.pause' }
  | { t: 'music.next' }
  /** เครื่องที่ฟังอยู่แจ้งว่าเพลงจบ / เล่นไม่ได้ → server ไปเพลงถัดไป (ซ้ำกันได้ ใช้ trackId กันข้ามสองเพลง) */
  | { t: 'music.ended'; trackId: string; error?: boolean };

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
  | (MusicIntent & { cid: string })
  | (GameIntent & { cid: string })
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
  game: GameView | null;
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
  /** state เกมของคนนี้ (ตู้เซฟแต่ละคนเห็นการ์ดไม่เหมือนกัน) */
  | { t: 'game'; game: GameView | null }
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
