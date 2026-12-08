import type { FatalCode } from './config.ts';

export type Phase = 'writing' | 'revealed' | 'voting' | 'done';
export type TemplateId = 'went-well' | 'start-stop-continue' | 'mad-sad-glad' | '4ls' | 'year-end' | 'blank';
export type ThemeId = 'everyday' | 'year-end' | 'christmas' | 'songkran';
export type PickerStyle = 'gift' | 'rubik' | 'siamsi' | 'fireworks' | 'gacha' | 'snowglobe';
export type Visibility = 'private' | 'public';

export interface RoomSettings {
  anonymous: boolean;
  defaultVisibility: Visibility;
  votesPerPerson: number;
  stickersEnabled: boolean;
  /** host เท่านั้นที่จัดเรียงการ์ดได้ช่วงล็อก */
  hostCanArrangeWhenLocked: boolean;
  maxUsers: number;
}

/** ข้อมูลห้องที่ client เห็นได้ (ไม่มี hostKeyHash) */
export interface RoomView {
  id: string;
  title: string;
  hostUserId: string | null;
  phase: Phase;
  /** เคย reveal แล้วหรือยัง — หลัง Unlock โน๊ตใหม่จะเป็น public ทันที */
  everRevealed: boolean;
  template: TemplateId;
  theme: ThemeId;
  settings: RoomSettings;
  timer: { endsAt: number | null };
  createdAt: number;
}

export interface UserProfile {
  name: string;
  color: string;
  avatar: string;
}

export interface UserView extends UserProfile {
  id: string;
  /** เลขประจำตัวสั้นๆ ในห้อง ใช้ใน cursor batch เพื่อประหยัด bandwidth */
  n: number;
  online: boolean;
}

// ---------------- Client → Server ----------------
export interface HelloMsg extends UserProfile {
  t: 'hello';
  userId: string;
  userSecret: string;
  hostKey?: string;
}
export interface CursorMsg { t: 'c'; x: number; y: number }
export interface ProfileMsg extends UserProfile { t: 'profile' }
export interface PingMsg { t: 'ping'; t0: number }

export type ClientMessage = HelloMsg | CursorMsg | ProfileMsg | PingMsg;

// ---------------- Server → Client ----------------
export interface InitMsg {
  t: 'init';
  you: { id: string; n: number };
  room: RoomView;
  users: UserView[];
  serverNow: number;
}
export interface PresenceJoinMsg { t: 'presence.join'; user: UserView }
export interface PresenceLeaveMsg { t: 'presence.leave'; userId: string }
/** cursor batch แบบ flat: [n, x, y, n, x, y, …] */
export interface CursorsMsg { t: 'cursors'; d: number[] }
export interface RoomPatchMsg { t: 'room.patch'; room: Partial<RoomView> }
export interface PongMsg { t: 'pong'; t0: number; serverNow: number }
export interface FatalMsg { t: 'fatal'; code: FatalCode }

export type ServerMessage =
  | InitMsg
  | PresenceJoinMsg
  | PresenceLeaveMsg
  | CursorsMsg
  | RoomPatchMsg
  | PongMsg
  | FatalMsg;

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
