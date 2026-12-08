import { Server, type Connection, type WSMessage } from 'partyserver';
import {
  CLOSE,
  DEFAULT_VOTES_PER_PERSON,
  MAX_MESSAGE_BYTES,
  MAX_USERS_DEFAULT,
  ROOM_TTL_MS,
  TICK_MS,
  type ClientMessage,
  type FatalCode,
  type HelloMsg,
  type RoomInfo,
  type RoomView,
  type ServerMessage,
  type TemplateId,
  type ThemeId,
  type UserProfile,
  type UserView,
} from '@retro/shared';
import { ClientMessageSchema } from '@retro/shared/protocol';
import { safeEqual, sha256Hex } from './auth.ts';
import { RateLimiter } from './rateLimit.ts';

/** ข้อมูลห้องที่เก็บใน storage (มี secret) */
interface StoredRoom extends RoomView {
  hostKeyHash: string;
  nextN: number;
  kicked: string[];
}

interface StoredUser extends UserProfile {
  id: string;
  n: number;
  secretHash: string;
  joinedAt: number;
}

interface ConnState {
  userId: string;
  n: number;
}

const encoder = new TextEncoder();

export class Room extends Server {
  static override options = { hibernate: true };

  private room: StoredRoom | null = null;
  private users = new Map<string, StoredUser>();
  private limiter = new RateLimiter();
  private cursorBuf = new Map<number, [number, number]>();
  private cursorTimer: ReturnType<typeof setTimeout> | null = null;

  // ---------------------------------------------------------------- lifecycle

  override async onStart(): Promise<void> {
    this.room = (await this.ctx.storage.get<StoredRoom>('room')) ?? null;
    const users = await this.ctx.storage.list<StoredUser>({ prefix: 'user:' });
    this.users = new Map([...users.values()].map((u) => [u.id, u]));
  }

  /** RPC จาก Worker ตอน POST /api/rooms */
  async initRoom(p: { title: string; template: TemplateId; theme: ThemeId; hostKeyHash: string }): Promise<void> {
    if (this.room) throw new Error('room already exists');
    const now = Date.now();
    this.room = {
      id: this.name,
      title: p.title || 'Retro',
      hostUserId: null,
      phase: 'writing',
      everRevealed: false,
      template: p.template,
      theme: p.theme,
      settings: {
        anonymous: false,
        defaultVisibility: 'private',
        votesPerPerson: DEFAULT_VOTES_PER_PERSON,
        stickersEnabled: true,
        hostCanArrangeWhenLocked: true,
        maxUsers: MAX_USERS_DEFAULT,
      },
      timer: { endsAt: null },
      createdAt: now,
      hostKeyHash: p.hostKeyHash,
      nextN: 1,
      kicked: [],
    };
    await this.ctx.storage.put('room', this.room);
    await this.ctx.storage.setAlarm(now + ROOM_TTL_MS);
  }

  /** RPC: ข้อมูลสาธารณะของห้อง (null = ไม่มีห้องนี้) */
  getInfo(): RoomInfo | null {
    if (!this.room) return null;
    const { title, template, theme } = this.room;
    return { title, template, theme, onlineCount: this.onlineUserIds().size };
  }

  /** ห้องหมดอายุ → ลบทุกอย่าง */
  override async onAlarm(): Promise<void> {
    for (const conn of this.getConnections()) conn.close(CLOSE.expired, 'expired');
    await this.ctx.storage.deleteAll();
    this.room = null;
    this.users.clear();
  }

  override onConnect(conn: Connection): void {
    // ยังไม่ส่งอะไรจนกว่าจะได้ hello ที่ผ่านการตรวจ
    if (!this.room) this.fatal(conn, 'roomNotFound');
  }

  override onClose(conn: Connection): void {
    this.handleDisconnect(conn);
  }

  override onError(conn: Connection): void {
    this.handleDisconnect(conn);
  }

  // ---------------------------------------------------------------- messages

  override async onMessage(conn: Connection, raw: WSMessage): Promise<void> {
    if (!this.room) return this.fatal(conn, 'roomNotFound');
    if (typeof raw !== 'string') return;
    // ตัวอักษรไทยใช้ 3 byte ใน UTF-8 — นับ byte จริงเมื่อความยาวเข้าใกล้ขีดจำกัด
    if (raw.length > MAX_MESSAGE_BYTES || (raw.length > MAX_MESSAGE_BYTES / 3 && encoder.encode(raw).length > MAX_MESSAGE_BYTES)) return;
    if (!this.limiter.take(conn.id)) return;

    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return;
    }
    const parsed = ClientMessageSchema.safeParse(json);
    if (!parsed.success) return;
    const msg: ClientMessage = parsed.data;

    if (msg.t === 'hello') return this.handleHello(conn, msg);

    const st = conn.state as ConnState | null;
    if (!st) return; // ต้อง hello ก่อน

    switch (msg.t) {
      case 'c':
        return this.queueCursor(st.n, msg.x, msg.y);
      case 'ping':
        return this.send(conn, { t: 'pong', t0: msg.t0, serverNow: Date.now() });
      case 'profile':
        return this.updateProfile(st.userId, msg);
    }
  }

  private async handleHello(conn: Connection, msg: HelloMsg): Promise<void> {
    const room = this.room!;
    if ((conn.state as ConnState | null)?.userId) return; // hello ซ้ำบน connection เดิม

    if (room.kicked.includes(msg.userId)) return this.fatal(conn, 'kicked');

    const secretHash = await sha256Hex(msg.userSecret);
    let user = this.users.get(msg.userId);
    const isNew = !user;
    if (user) {
      // กันการสวมรอย: userId ถูก broadcast ให้ทุกคนเห็น แต่ secret รู้แค่เจ้าของ
      if (!safeEqual(user.secretHash, secretHash)) return this.fatal(conn, 'identity');
    } else {
      if (this.onlineUserIds().size >= room.settings.maxUsers) return this.fatal(conn, 'roomFull');
      user = { id: msg.userId, n: room.nextN++, secretHash, joinedAt: Date.now(), name: '', color: '', avatar: '' };
      this.users.set(user.id, user);
    }
    user.name = msg.name;
    user.color = msg.color;
    user.avatar = msg.avatar;

    let roomChanged = isNew; // nextN เปลี่ยน
    if (msg.hostKey && safeEqual(await sha256Hex(msg.hostKey), room.hostKeyHash) && room.hostUserId !== user.id) {
      // hostKey = owner key: ดึงสิทธิ์ host กลับได้เสมอ
      room.hostUserId = user.id;
      roomChanged = true;
      this.broadcastMsg({ t: 'room.patch', room: { hostUserId: user.id } });
    }

    conn.setState({ userId: user.id, n: user.n } satisfies ConnState);
    await this.ctx.storage.put(`user:${user.id}`, user);
    if (roomChanged) await this.ctx.storage.put('room', room);

    const online = this.onlineUserIds();
    this.send(conn, {
      t: 'init',
      you: { id: user.id, n: user.n },
      room: this.roomView(),
      users: [...this.users.values()].map((u) => this.userView(u, online)),
      serverNow: Date.now(),
    });
    this.broadcastMsg({ t: 'presence.join', user: this.userView(user, online) }, [conn.id]);
  }

  private async updateProfile(userId: string, p: UserProfile): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    user.name = p.name;
    user.color = p.color;
    user.avatar = p.avatar;
    await this.ctx.storage.put(`user:${user.id}`, user);
    this.broadcastMsg({ t: 'presence.join', user: this.userView(user, this.onlineUserIds()) });
  }

  private handleDisconnect(conn: Connection): void {
    this.limiter.forget(conn.id);
    const st = conn.state as ConnState | null;
    if (!st) return;
    // ผู้ใช้คนเดียวอาจเปิดหลายแท็บ — ออกจริงเมื่อไม่เหลือ connection ไหนเลย
    if (this.onlineUserIds(conn.id).has(st.userId)) return;
    this.cursorBuf.delete(st.n);
    this.broadcastMsg({ t: 'presence.leave', userId: st.userId }, [conn.id]);
  }

  // ---------------------------------------------------------------- cursors

  /** ไม่ relay ทันที — รวบเป็น batch เดียวทุก TICK_MS (BRIEF §6.1) */
  private queueCursor(n: number, x: number, y: number): void {
    this.cursorBuf.set(n, [x, y]);
    if (this.cursorTimer) return;
    this.cursorTimer = setTimeout(() => {
      this.cursorTimer = null;
      if (this.cursorBuf.size === 0) return;
      const d: number[] = [];
      for (const [cn, [cx, cy]] of this.cursorBuf) d.push(cn, cx, cy);
      this.cursorBuf.clear();
      this.broadcast(JSON.stringify({ t: 'cursors', d } satisfies ServerMessage));
    }, TICK_MS);
  }

  // ---------------------------------------------------------------- helpers

  private onlineUserIds(excludeConnId?: string): Set<string> {
    const ids = new Set<string>();
    for (const c of this.getConnections<ConnState>()) {
      if (c.id !== excludeConnId && c.state?.userId) ids.add(c.state.userId);
    }
    return ids;
  }

  private roomView(): RoomView {
    const { hostKeyHash: _h, nextN: _n, kicked: _k, ...view } = this.room!;
    return view;
  }

  private userView(u: StoredUser, online: Set<string>): UserView {
    return { id: u.id, n: u.n, name: u.name, color: u.color, avatar: u.avatar, online: online.has(u.id) };
  }

  private send(conn: Connection, msg: ServerMessage): void {
    conn.send(JSON.stringify(msg));
  }

  /** ส่งเฉพาะ connection ที่ hello แล้ว */
  private broadcastMsg(msg: ServerMessage, without: string[] = []): void {
    const data = JSON.stringify(msg);
    for (const c of this.getConnections<ConnState>()) {
      if (c.state?.userId && !without.includes(c.id)) c.send(data);
    }
  }

  private fatal(conn: Connection, code: FatalCode): void {
    this.send(conn, { t: 'fatal', code });
    conn.close(CLOSE[code], code);
  }
}
