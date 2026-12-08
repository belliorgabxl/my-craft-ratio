// ใช้ WebSocket/fetch ในตัวของ Node ≥ 22 — ไม่มี dependency
import type { ClientMessage, CreateRoomResponse, ServerMessage } from '../../packages/shared/src/types.ts';
import { AVATARS, USER_COLORS } from '../../packages/shared/src/palette.ts';
import { randomId } from '../../packages/shared/src/ids.ts';

export const BASE = process.env.BASE ?? 'http://localhost:5173';

export async function createRoom(title = 'Bot room'): Promise<CreateRoomResponse> {
  const res = await fetch(`${BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title, template: 'year-end', theme: 'year-end' }),
  });
  if (!res.ok) throw new Error(`create room failed: ${res.status}`);
  return (await res.json()) as CreateRoomResponse;
}

export interface BotIdentity {
  userId: string;
  userSecret: string;
  name: string;
  color: string;
  avatar: string;
}

export function makeIdentity(name: string, i = 0): BotIdentity {
  return {
    userId: randomId(16),
    userSecret: randomId(32),
    name,
    color: USER_COLORS[i % USER_COLORS.length]!,
    avatar: AVATARS[i % AVATARS.length]!,
  };
}

export class Bot {
  ws: WebSocket;
  inbox: ServerMessage[] = [];
  /** raw frames ทั้งหมดที่ได้รับ (ใช้ใน privacy test) */
  raw: string[] = [];
  closed: { code: number } | null = null;
  private waiters: Array<{ pred: (m: ServerMessage) => boolean; resolve: (m: ServerMessage) => void }> = [];

  id: BotIdentity;

  constructor(roomId: string, id: BotIdentity, hostKey?: string) {
    this.id = id;
    const url = `${BASE.replace(/^http/, 'ws')}/parties/room/${roomId}`;
    this.ws = new WebSocket(url);
    this.ws.addEventListener('open', () =>
      this.send({ t: 'hello', ...id, ...(hostKey ? { hostKey } : {}) } as ClientMessage),
    );
    this.ws.addEventListener('message', (e) => {
      this.raw.push(String(e.data));
      const msg = JSON.parse(String(e.data)) as ServerMessage;
      this.inbox.push(msg);
      this.waiters = this.waiters.filter((w) => (w.pred(msg) ? (w.resolve(msg), false) : true));
    });
    this.ws.addEventListener('close', (e) => (this.closed = { code: e.code }));
  }

  /** intent ที่มี cid แล้วรอ ack/reject */
  async intent(msg: Record<string, unknown>): Promise<{ ok: true } | { ok: false; reason: string }> {
    const cid = Math.random().toString(36).slice(2, 12);
    this.send({ ...msg, cid } as unknown as ClientMessage);
    const m = await this.waitAny((x) => (x.t === 'ack' || x.t === 'reject') && x.cid === cid);
    return m.t === 'reject' ? { ok: false, reason: m.reason } : { ok: true };
  }

  send(msg: ClientMessage): void {
    if (this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  waitFor<T extends ServerMessage['t']>(t: T, pred: (m: Extract<ServerMessage, { t: T }>) => boolean = () => true, ms = 3000) {
    const existing = this.inbox.find((m) => m.t === t && pred(m as Extract<ServerMessage, { t: T }>));
    if (existing) return Promise.resolve(existing as Extract<ServerMessage, { t: T }>);
    return new Promise<Extract<ServerMessage, { t: T }>>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout waiting for ${t} (${this.id.name})`)), ms);
      this.waiters.push({
        pred: (m) => m.t === t && pred(m as Extract<ServerMessage, { t: T }>),
        resolve: (m) => {
          clearTimeout(timer);
          resolve(m as Extract<ServerMessage, { t: T }>);
        },
      });
    });
  }

  waitAny(pred: (m: ServerMessage) => boolean, ms = 3000): Promise<ServerMessage> {
    const existing = this.inbox.find(pred);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout waitAny (${this.id.name})`)), ms);
      this.waiters.push({ pred, resolve: (m) => (clearTimeout(timer), resolve(m)) });
    });
  }

  waitClose(ms = 3000): Promise<number> {
    return new Promise((resolve, reject) => {
      if (this.closed) return resolve(this.closed.code);
      const timer = setTimeout(() => reject(new Error('timeout waiting for close')), ms);
      this.ws.addEventListener('close', (e) => {
        clearTimeout(timer);
        resolve(e.code);
      });
    });
  }

  close(): void {
    this.ws.close();
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
