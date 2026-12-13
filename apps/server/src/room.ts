import { Server, type Connection, type WSMessage } from 'partyserver';
import {
  CLOSE,
  DEFAULT_VOTES_PER_PERSON,
  IMAGE_ID_LENGTH,
  IMAGE_KEY,
  IMAGE_ORPHAN_MS,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_USER,
  MAX_IMAGES_TOTAL,
  MAX_MESSAGE_BYTES,
  MAX_USERS_DEFAULT,
  MUSIC_TITLE_MAX,
  PICK_ANIM_MS,
  PICK_ANNOUNCE_MS,
  PICK_LEAD_MS,
  REACT_PER_SEC,
  REVEAL_COUNTDOWN_MS,
  ROOM_TTL_MS,
  STORAGE_FLUSH_MS,
  TICK_MS,
  addTrack,
  applyGame,
  applyIntent,
  applyMusic,
  canAddTrack,
  canTouchNote,
  checkSticker,
  computeProgress,
  emptyMusic,
  mulberry32,
  openLobby,
  parseYouTubeId,
  projectGame,
  randomId,
  projectNote,
  projectSticker,
  sortLayout,
  startGame,
  type ActorCtx,
  type BoardIntent,
  type BoardState,
  type ClientMessage,
  type FatalCode,
  type GameIntent,
  type GameState,
  type GameView,
  type HelloMsg,
  type HostIntent,
  type MusicIntent,
  type MusicReason,
  type MusicTrack,
  type Note,
  type Phase,
  type PickerStyle,
  type RoomInfo,
  type RoomView,
  type ServerMessage,
  type Sticker,
  type TemplateId,
  type ThemeId,
  type UserProfile,
  type UserView,
  type Viewer,
} from '@retro/shared';
import { ClientMessageSchema } from '@retro/shared/protocol';
import { safeEqual, sha256Hex } from './auth.ts';
import { chunkKey, chunkKeys, imageKey, joinChunks, sniffImageType, splitChunks, type ImageType, type StoredImage } from './images.ts';
import { RateLimiter } from './rateLimit.ts';

export type UploadResult = { ok: true; id: string } | { ok: false; status: number; error: string };

/** ข้อมูลห้องที่เก็บใน storage (มี secret) */
interface StoredRoom extends RoomView {
  hostKeyHash: string;
  nextN: number;
  nextZ: number;
  kicked: string[];
  /** เกมปริศนา (มีเฉลย — ส่งออกผ่าน projectGame เท่านั้น) */
  game: GameState | null;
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

/** การเปลี่ยน phase ที่ host ทำได้ (BRIEF §3) — writing→revealed ผ่าน countdown */
const PHASE_EDGES: Record<Phase, Phase[]> = {
  writing: ['revealed'],
  revealed: ['writing', 'voting'],
  voting: ['revealed', 'done'],
  done: ['voting'],
};

const BOARD_INTENTS = new Set<BoardIntent['t']>([
  'note.create', 'note.move', 'note.text', 'note.color', 'note.visibility', 'note.delete',
  'sticker.add', 'sticker.transform', 'sticker.edit', 'sticker.remove', 'vote',
]);

const MUSIC_INTENTS = new Set<MusicIntent['t']>(['music.add', 'music.remove', 'music.play', 'music.pause', 'music.next', 'music.ended']);

const GAME_INTENTS = new Set<GameIntent['t']>(['game.vote', 'game.dial', 'game.light', 'game.pipe', 'game.reset', 'game.hint']);

/** RNG สำหรับสร้างโจทย์/คำใบ้ (seed จาก crypto ทุกครั้ง) */
const gameRand = () => mulberry32(crypto.getRandomValues(new Uint32Array(1))[0]!);

/** ชื่อเพลง + ช่อง จาก YouTube oEmbed (ไม่ต้องใช้ API key) — 401/403/404 = ฝังไม่ได้/ไม่มีคลิปนี้ */
async function fetchVideoInfo(videoId: string): Promise<{ title: string; author: string } | 'unavailable'> {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (res.status === 401 || res.status === 403 || res.status === 404) return 'unavailable';
    if (!res.ok) throw new Error(String(res.status));
    // ไลฟ์สดบางช่องไม่มี title ใน oEmbed → ใช้ชื่อสำรอง
    const j = (await res.json()) as { title?: unknown; author_name?: unknown };
    const s = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, MUSIC_TITLE_MAX) : '');
    return { title: s(j.title) || `YouTube ${videoId}`, author: s(j.author_name) };
  } catch (e) {
    console.warn('oembed failed', videoId, String(e));
    // ดึงชื่อไม่ได้ (เน็ตช้า/ล่ม) ยังเพิ่มคิวได้ — ถ้าเล่นไม่ได้จริง client จะแจ้ง error แล้วข้ามเอง
    return { title: `YouTube ${videoId}`, author: '' };
  }
}

function defaultRoom(id: string, title: string, template: TemplateId, theme: ThemeId, hostKeyHash: string, createdAt: number): StoredRoom {
  return {
    id,
    title,
    hostUserId: null,
    phase: 'writing',
    everRevealed: false,
    revealAt: null,
    template,
    theme,
    settings: {
      anonymous: false,
      defaultVisibility: 'private',
      votesPerPerson: DEFAULT_VOTES_PER_PERSON,
      stickersEnabled: true,
      hostCanArrangeWhenLocked: true,
      pickIncludeNoNotes: false,
      speakSeconds: 120,
      musicControl: 'everyone',
      maxUsers: MAX_USERS_DEFAULT,
    },
    music: emptyMusic(),
    timer: { endsAt: null, total: 0 },
    spotlight: null,
    speaker: { spoken: [], current: null },
    pick: null,
    moods: {},
    createdAt,
    hostKeyHash,
    nextN: 1,
    nextZ: 1,
    kicked: [],
    game: null,
  };
}

export class Room extends Server {
  static override options = { hibernate: true };

  private room: StoredRoom | null = null;
  private users = new Map<string, StoredUser>();
  private board: BoardState = { notes: new Map(), stickers: new Map(), nextZ: 1 };
  /** ข้อมูลรูปที่อัปโหลด (ตัวไฟล์อยู่ใน storage เท่านั้น ไม่ค้างใน memory) */
  private images = new Map<string, StoredImage>();
  private limiter = new RateLimiter();
  private reactLimiter = new RateLimiter();
  private cursorBuf = new Map<number, [number, number]>();
  private cursorTimer: ReturnType<typeof setTimeout> | null = null;
  private revealTimer: ReturnType<typeof setTimeout> | null = null;

  // storage แบบ debounce (BRIEF §6.7)
  private dirty = new Set<string>();
  private deleted = new Set<string>();
  private flushTimer: ReturnType<typeof setTimeout> | null = null;

  // ================================================================ lifecycle

  override async onStart(): Promise<void> {
    const stored = await this.ctx.storage.get<StoredRoom>('room');
    if (!stored) return;
    // migration: เติม field ที่เพิ่มทีหลังให้ห้องเก่า
    const d = defaultRoom(stored.id, stored.title, stored.template, stored.theme, stored.hostKeyHash, stored.createdAt);
    this.room = { ...d, ...stored, settings: { ...d.settings, ...stored.settings }, speaker: stored.speaker ?? d.speaker };
    const [users, notes, stickers, images] = await Promise.all([
      this.ctx.storage.list<StoredUser>({ prefix: 'user:' }),
      this.ctx.storage.list<Note>({ prefix: 'note:' }),
      this.ctx.storage.list<Sticker>({ prefix: 'sticker:' }),
      this.ctx.storage.list<StoredImage>({ prefix: 'img:' }),
    ]);
    this.users = new Map([...users.values()].map((u) => [u.id, u]));
    this.images = new Map([...images.values()].map((m) => [m.id, m]));
    this.board = {
      notes: new Map([...notes.values()].map((n) => [n.id, n])),
      stickers: new Map([...stickers.values()].map((s) => [s.id, s])),
      nextZ: this.room.nextZ ?? 1,
    };
    // DO ถูก restart ระหว่างนับถอยหลัง → reveal ต่อให้จบ
    if (this.room.revealAt) this.scheduleReveal(this.room.revealAt);
  }

  /** RPC จาก Worker ตอน POST /api/rooms */
  async initRoom(p: { title: string; template: TemplateId; theme: ThemeId; hostKeyHash: string }): Promise<void> {
    if (this.room) throw new Error('room already exists');
    const now = Date.now();
    this.room = defaultRoom(this.name, p.title || 'Retro', p.template, p.theme, p.hostKeyHash, now);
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
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.dirty.clear();
    this.deleted.clear();
    await this.ctx.storage.deleteAll();
    this.room = null;
    this.users.clear();
    this.images.clear();
    this.board = { notes: new Map(), stickers: new Map(), nextZ: 1 };
  }

  // ---------------------------------------------------------------- images (RPC จาก Worker)

  /** POST /api/rooms/:id/images — ต้องเป็นสมาชิกห้อง (userId + secret) และแปะสติ๊กเกอร์ได้ตอนนี้ */
  async uploadImage(p: { userId: string; userSecret: string; data: ArrayBuffer }): Promise<UploadResult> {
    const room = this.room;
    if (!room) return { ok: false, status: 404, error: 'room not found' };
    const user = this.users.get(p.userId);
    if (!user || room.kicked.includes(p.userId) || !safeEqual(user.secretHash, await sha256Hex(p.userSecret))) {
      return { ok: false, status: 403, error: 'forbidden' };
    }
    const reason = checkSticker('sticker.add', this.actor(user.id), null);
    if (reason) return { ok: false, status: 409, error: reason };
    const bytes = new Uint8Array(p.data);
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return { ok: false, status: 413, error: 'too-large' };
    const type: ImageType | null = sniffImageType(bytes);
    if (!type) return { ok: false, status: 415, error: 'unsupported' };

    await this.collectOrphanImages(user.id);
    let mine = 0;
    for (const img of this.images.values()) if (img.ownerId === user.id) mine++;
    if (mine >= MAX_IMAGES_PER_USER || this.images.size >= MAX_IMAGES_TOTAL) return { ok: false, status: 409, error: 'limit' };

    const id = randomId(IMAGE_ID_LENGTH);
    const parts = splitChunks(bytes);
    const meta: StoredImage = { id, ownerId: user.id, type, size: bytes.length, chunks: parts.length, createdAt: Date.now() };
    const puts: Record<string, unknown> = { [imageKey(id)]: meta };
    parts.forEach((part, i) => (puts[chunkKey(id, i)] = part));
    await this.ctx.storage.put(puts);
    this.images.set(id, meta);
    return { ok: true, id };
  }

  /** GET /api/rooms/:id/images/:imageId */
  async getImage(id: string): Promise<{ type: ImageType; data: Uint8Array } | null> {
    const meta = this.images.get(id);
    if (!meta) return null;
    const parts = await this.ctx.storage.get<Uint8Array>(chunkKeys(meta));
    const list = chunkKeys(meta).map((k) => parts.get(k));
    if (list.some((x) => !x)) return null;
    return { type: meta.type, data: joinChunks(list as Uint8Array[], meta.size) };
  }

  private imageInUse(id: string): boolean {
    for (const s of this.board.stickers.values()) if (s.img?.id === id) return true;
    return false;
  }

  private async deleteImage(id: string): Promise<void> {
    const meta = this.images.get(id);
    if (!meta) return;
    this.images.delete(id);
    await this.ctx.storage.delete([imageKey(id), ...chunkKeys(meta)]);
  }

  /** รูปที่อัปโหลดแล้วไม่ได้แปะ (ปิดแท็บกลางคัน/แปะไม่ผ่าน) ไม่ให้กินโควตาถาวร */
  private async collectOrphanImages(ownerId: string): Promise<void> {
    const cutoff = Date.now() - IMAGE_ORPHAN_MS;
    for (const img of [...this.images.values()]) {
      if (img.ownerId === ownerId && img.createdAt < cutoff && !this.imageInUse(img.id)) await this.deleteImage(img.id);
    }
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

  // ================================================================ messages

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
    const msg = parsed.data as ClientMessage;

    if (msg.t === 'hello') return this.handleHello(conn, msg);

    const st = conn.state as ConnState | null;
    if (!st) return; // ต้อง hello ก่อน
    const room = this.room;

    if (BOARD_INTENTS.has(msg.t as BoardIntent['t'])) return this.handleIntent(conn, st, msg as BoardIntent & { cid: string });
    if (MUSIC_INTENTS.has(msg.t as MusicIntent['t'])) return this.handleMusic(conn, st, msg as MusicIntent & { cid: string });
    if (GAME_INTENTS.has(msg.t as GameIntent['t'])) return this.handleGame(conn, st, msg as GameIntent & { cid: string });
    if (msg.t.startsWith('host.')) {
      if (room.hostUserId !== st.userId) return; // ต้องเป็น host
      return this.handleHost(conn, st, msg as HostIntent);
    }

    switch (msg.t) {
      case 'c':
        return this.queueCursor(st.n, msg.x, msg.y);
      case 'ping':
        return this.send(conn, { t: 'pong', t0: msg.t0, serverNow: Date.now() });
      case 'profile':
        return this.updateProfile(st.userId, msg);
      case 'note.drag': {
        const note = this.board.notes.get(msg.id);
        if (!note || !canTouchNote(this.actor(st.userId), note, 'drag')) return;
        return this.broadcastMsg(
          { t: 'fx', kind: 'drag', noteId: msg.id, x: msg.x, y: msg.y, ...(room.settings.anonymous ? {} : { by: st.userId }) },
          [conn.id],
        );
      }
      case 'typing': {
        const note = this.board.notes.get(msg.noteId);
        if (!note || !canTouchNote(this.actor(st.userId), note, 'typing')) return;
        return this.broadcastMsg({ t: 'fx', kind: 'typing', noteId: msg.noteId }, [conn.id]);
      }
      case 'react':
        if (!this.reactLimiter.take(conn.id, 60 / REACT_PER_SEC)) return;
        return this.broadcastMsg({ t: 'fx', kind: 'react', emoji: msg.emoji, x: msg.x, y: msg.y, by: st.userId }, [conn.id]);
      case 'chat':
        return this.broadcastMsg({ t: 'fx', kind: 'chat', text: msg.text, by: st.userId }, [conn.id]);
      case 'mood':
        room.moods[st.userId] = msg.mood;
        this.markRoom();
        return this.broadcastMsg({ t: 'room.patch', room: { moods: room.moods } });
    }
  }

  // ---------------------------------------------------------------- hello / presence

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

    if (isNew) this.markRoom();
    if (msg.hostKey && safeEqual(await sha256Hex(msg.hostKey), room.hostKeyHash) && room.hostUserId !== user.id) {
      // hostKey = owner key: ดึงสิทธิ์ host กลับได้เสมอ
      room.hostUserId = user.id;
      this.markRoom();
      this.broadcastMsg({ t: 'room.patch', room: { hostUserId: user.id } });
    }

    conn.setState({ userId: user.id, n: user.n } satisfies ConnState);
    await this.ctx.storage.put(`user:${user.id}`, user);

    this.sendInit(conn, user);
    this.broadcastMsg({ t: 'presence.join', user: this.userView(user, this.onlineUserIds()) }, [conn.id]);
    // ตู้เซฟ: มีคนเข้ามา → แจกการ์ดเบาะแสใหม่ให้ครบทุกคน
    if (this.room?.game?.puzzle?.kind === 'safe') this.broadcastGame();
  }

  private sendInit(conn: Connection, user: StoredUser): void {
    const online = this.onlineUserIds();
    const v = this.viewer(user.id);
    this.send(conn, {
      t: 'init',
      you: { id: user.id, n: user.n },
      room: this.roomView(),
      users: [...this.users.values()].map((u) => this.userView(u, online)),
      notes: [...this.board.notes.values()].map((n) => projectNote(n, v)),
      stickers: [...this.board.stickers.values()].map((s) => projectSticker(s, v)),
      progress: computeProgress(this.board.notes.values()),
      game: this.gameView(user.id, this.cardHolders()),
      serverNow: Date.now(),
    });
  }

  /** ส่ง init ใหม่ทั้งก้อนให้ทุกคน (เช่น เปลี่ยนโหมด anonymous) */
  private resyncAll(): void {
    for (const c of this.getConnections<ConnState>()) {
      const u = c.state?.userId ? this.users.get(c.state.userId) : undefined;
      if (u) this.sendInit(c, u);
    }
  }

  private async updateProfile(userId: string, p: UserProfile): Promise<void> {
    const user = this.users.get(userId);
    if (!user) return;
    Object.assign(user, { name: p.name, color: p.color, avatar: p.avatar });
    await this.ctx.storage.put(`user:${user.id}`, user);
    this.broadcastMsg({ t: 'presence.join', user: this.userView(user, this.onlineUserIds()) });
  }

  private handleDisconnect(conn: Connection): void {
    this.limiter.forget(conn.id);
    this.reactLimiter.forget(conn.id);
    const st = conn.state as ConnState | null;
    if (!st) return;
    // ผู้ใช้คนเดียวอาจเปิดหลายแท็บ — ออกจริงเมื่อไม่เหลือ connection ไหนเลย
    if (this.onlineUserIds(conn.id).has(st.userId)) return;
    this.cursorBuf.delete(st.n);
    this.broadcastMsg({ t: 'presence.leave', userId: st.userId }, [conn.id]);
    // ตู้เซฟ: การ์ดของคนที่ออกไปต้องมีคนอื่นถือแทน
    if (this.room?.game?.puzzle?.kind === 'safe') this.broadcastGame(conn.id);
    if (this.onlineUserIds(conn.id).size === 0) void this.flush();
  }

  // ---------------------------------------------------------------- board intents

  private handleIntent(conn: Connection, st: ConnState, msg: BoardIntent & { cid: string }): void {
    const { cid, ...rest } = msg;
    const intent = rest as BoardIntent;
    // รูปต้องเป็นรูปที่คนนี้อัปโหลดไว้ในห้องนี้จริง
    if (intent.t === 'sticker.add' && intent.key === IMAGE_KEY && this.images.get(intent.img?.id ?? '')?.ownerId !== st.userId) {
      return this.send(conn, { t: 'reject', cid, reason: 'invalid' });
    }
    const removedImage = intent.t === 'sticker.remove' ? this.board.stickers.get(intent.id)?.img?.id : undefined;
    const res = applyIntent(this.board, intent, this.actor(st.userId), Date.now());
    if (!res.ok) return this.send(conn, { t: 'reject', cid, reason: res.reason });
    if (removedImage && !this.imageInUse(removedImage)) void this.deleteImage(removedImage);
    this.send(conn, { t: 'ack', cid });
    this.room!.nextZ = this.board.nextZ;
    this.markRoom();

    if (res.changedNotes) {
      for (const id of res.changedNotes) this.markDirty(`note:${id}`);
      const note = this.board.notes.get(res.changedNotes[0]!)!;
      // แก้ข้อความโน๊ต private ช่วง writing: คนอื่นเห็นแค่การ์ดคว่ำ (ไม่เปลี่ยน) → ส่งให้เจ้าของเท่านั้น
      const onlyAuthor = intent.t === 'note.text' && note.visibility === 'private' && this.room!.phase === 'writing';
      this.broadcastNotes(res.changedNotes, onlyAuthor ? note.authorId : undefined);
      if (intent.t === 'note.create') this.broadcastProgress();
    }
    if (res.removedNote) {
      this.markDeleted(`note:${res.removedNote}`);
      if (this.room!.spotlight === res.removedNote) this.patchRoom({ spotlight: null });
      this.broadcastMsg({ t: 'note.remove', id: res.removedNote });
      this.broadcastProgress();
    }
    if (res.changedSticker) {
      this.markDirty(`sticker:${res.changedSticker}`);
      const s = this.board.stickers.get(res.changedSticker)!;
      this.forEachViewer((c, v) => this.send(c, { t: 'sticker.upsert', sticker: projectSticker(s, v) }));
    }
    if (res.removedSticker) {
      this.markDeleted(`sticker:${res.removedSticker}`);
      this.broadcastMsg({ t: 'sticker.remove', id: res.removedSticker });
    }
  }

  // ---------------------------------------------------------------- music

  private async handleMusic(conn: Connection, st: ConnState, msg: MusicIntent & { cid: string }): Promise<void> {
    const { cid, ...intent } = msg;
    const room = this.room!;
    const reject = (reason: MusicReason) => this.send(conn, { t: 'reject', cid, reason });
    let res;
    if (intent.t === 'music.add') {
      const videoId = parseYouTubeId(intent.url);
      if (!videoId) return reject('invalid-link');
      const early = canAddTrack(room.music, st.userId);
      if (early) return reject(early);
      const info = await fetchVideoInfo(videoId);
      if (info === 'unavailable') return reject('video-unavailable');
      if (!this.room) return;
      const track: MusicTrack = { id: randomId(12), videoId, title: info.title, author: info.author, addedBy: st.userId };
      // ระหว่างรอ oEmbed state อาจเปลี่ยน → ใช้คิวล่าสุด
      res = addTrack(this.room.music, track);
    } else {
      const canControl = room.hostUserId === st.userId || room.settings.musicControl === 'everyone';
      res = applyMusic(room.music, intent, { userId: st.userId, canControl }, Date.now());
    }
    if (!res.ok) return reject(res.reason);
    this.send(conn, { t: 'ack', cid });
    if (res.changed) this.patchRoom({ music: res.music });
  }

  // ---------------------------------------------------------------- game (ปริศนา)

  private handleGame(conn: Connection, st: ConnState, msg: GameIntent & { cid: string }): void {
    const { cid, ...intent } = msg;
    const res = applyGame(this.room!.game, intent as GameIntent, st.userId, Date.now(), gameRand());
    if (!res.ok) return this.send(conn, { t: 'reject', cid, reason: res.reason });
    this.send(conn, { t: 'ack', cid });
    if (res.changed) this.setGame(res.game);
  }

  private setGame(game: GameState | null): void {
    this.room!.game = game;
    this.markRoom();
    this.broadcastGame();
  }

  /** userId ที่ออนไลน์ เรียงตามลำดับเข้าห้อง (ใช้แจกการ์ดตู้เซฟ) */
  private cardHolders(excludeConnId?: string): string[] {
    return [...this.onlineUserIds(excludeConnId)].sort((a, b) => (this.users.get(a)?.n ?? 0) - (this.users.get(b)?.n ?? 0));
  }

  private gameView(userId: string, holders: string[]): GameView | null {
    const g = this.room?.game;
    return g ? projectGame(g, { userId, anonymous: this.room!.settings.anonymous }, holders) : null;
  }

  private broadcastGame(excludeConnId?: string): void {
    const holders = this.cardHolders(excludeConnId);
    for (const c of this.getConnections<ConnState>()) {
      if (c.id === excludeConnId || !c.state?.userId) continue;
      this.send(c, { t: 'game', game: this.gameView(c.state.userId, holders) });
    }
  }

  private broadcastNotes(ids: string[], onlyUserId?: string): void {
    const notes = ids.map((id) => this.board.notes.get(id)).filter((n): n is Note => !!n);
    this.forEachViewer((c, v) => {
      if (onlyUserId && v.userId !== onlyUserId) return;
      this.send(c, { t: 'note.upsert', notes: notes.map((n) => projectNote(n, v)) });
    });
  }

  private broadcastProgress(): void {
    this.broadcastMsg({ t: 'progress', progress: computeProgress(this.board.notes.values()) });
  }

  // ---------------------------------------------------------------- host

  private handleHost(conn: Connection, st: ConnState, msg: HostIntent): void {
    const room = this.room!;
    const now = Date.now();
    switch (msg.t) {
      case 'host.phase': {
        if (!PHASE_EDGES[room.phase].includes(msg.phase)) return;
        if (msg.phase === 'revealed' && room.phase === 'writing') {
          if (room.revealAt) return; // กำลังนับถอยหลังอยู่แล้ว
          const revealAt = now + REVEAL_COUNTDOWN_MS;
          this.patchRoom({ revealAt });
          this.broadcastMsg({ t: 'reveal.countdown', revealAt });
          this.scheduleReveal(revealAt);
          return;
        }
        const patch: Partial<RoomView> = { phase: msg.phase };
        if (msg.phase !== 'revealed' && msg.phase !== 'voting') patch.pick = null;
        return this.patchRoom(patch);
      }
      case 'host.timer':
        return this.patchRoom({ timer: msg.seconds ? { endsAt: now + msg.seconds * 1000, total: msg.seconds } : { endsAt: null, total: 0 } });
      case 'host.summon':
        return this.broadcastMsg({ t: 'fx', kind: 'summon', x: msg.x, y: msg.y, zoom: msg.zoom }, [conn.id]);
      case 'host.spotlight': {
        if (msg.noteId) {
          const n = this.board.notes.get(msg.noteId);
          if (!n || (room.phase === 'writing' && n.visibility === 'private')) return;
        }
        return this.patchRoom({ spotlight: msg.noteId });
      }
      case 'host.kick': {
        if (msg.userId === st.userId || !this.users.has(msg.userId)) return;
        if (!room.kicked.includes(msg.userId)) room.kicked.push(msg.userId);
        this.markRoom();
        for (const c of this.getConnections<ConnState>()) if (c.state?.userId === msg.userId) this.fatal(c, 'kicked');
        return;
      }
      case 'host.transfer':
        if (msg.userId === st.userId || !this.onlineUserIds().has(msg.userId)) return;
        return this.patchRoom({ hostUserId: msg.userId });
      case 'host.settings': {
        const before = room.settings.anonymous;
        room.settings = { ...room.settings, ...msg.settings };
        this.patchRoom({ settings: room.settings });
        if (before !== room.settings.anonymous) this.resyncAll();
        return;
      }
      case 'host.room': {
        const patch: Partial<RoomView> = {};
        if (msg.title) patch.title = msg.title;
        if (msg.theme) patch.theme = msg.theme;
        if (msg.template) patch.template = msg.template;
        return this.patchRoom(patch);
      }
      case 'host.sort': {
        if (room.phase === 'writing') return;
        const items = [...this.board.notes.values()].map((n) => ({ id: n.id, x: n.x, y: n.y, votes: Object.values(n.votes).reduce((a, b) => a + b, 0) }));
        const pos = sortLayout(room.template, items);
        for (const [id, p] of pos) {
          const n = this.board.notes.get(id)!;
          n.x = p.x;
          n.y = p.y;
          this.markDirty(`note:${id}`);
        }
        this.broadcastMsg({ t: 'fx', kind: 'sorted' });
        this.broadcastNotes([...pos.keys()]);
        return;
      }
      case 'host.pick':
        return this.startPick(msg.style);
      case 'host.pickDone':
      case 'host.pickSkip': {
        const current = room.speaker.current;
        const spoken = current && !room.speaker.spoken.includes(current) ? [...room.speaker.spoken, current] : room.speaker.spoken;
        return this.patchRoom({ pick: null, speaker: { spoken, current: null }, spotlight: null, timer: { endsAt: null, total: 0 } });
      }
      case 'host.pickClose':
        return this.patchRoom({ pick: null, speaker: { ...room.speaker, current: null }, timer: { endsAt: null, total: 0 } });
      case 'host.pickReset':
        return this.patchRoom({ speaker: { spoken: [], current: null } });
      case 'host.game':
        if (msg.op === 'close') return this.setGame(null);
        // เปิดเกม = ปิดวงล้อสุ่มคนพูดที่ค้างอยู่ (overlay ซ้อนกันไม่ได้)
        if (room.pick) this.patchRoom({ pick: null, speaker: { ...room.speaker, current: null } });
        return this.setGame(openLobby(room.game));
      case 'host.gameStart':
        if (room.pick) this.patchRoom({ pick: null, speaker: { ...room.speaker, current: null } });
        return this.setGame(startGame(room.game, msg.puzzle, now, gameRand()));
    }
  }

  private scheduleReveal(revealAt: number): void {
    if (this.revealTimer) clearTimeout(this.revealTimer);
    this.revealTimer = setTimeout(() => this.doReveal(), Math.max(0, revealAt - Date.now()));
  }

  /** BRIEF §4.5 ขั้น 2–3: ทุกโน๊ตเป็น public, phase = revealed, บันทึก, ส่ง payload */
  private doReveal(): void {
    this.revealTimer = null;
    const room = this.room;
    if (!room || !room.revealAt) return;
    for (const n of this.board.notes.values()) {
      if (n.visibility !== 'public') {
        n.visibility = 'public';
        this.markDirty(`note:${n.id}`);
      }
    }
    Object.assign(room, { phase: 'revealed', everRevealed: true, revealAt: null } satisfies Partial<RoomView>);
    this.markRoom();
    void this.flush();
    const patch: Partial<RoomView> = { phase: 'revealed', everRevealed: true, revealAt: null };
    this.forEachViewer((c, v) =>
      this.send(c, { t: 'reveal.payload', notes: [...this.board.notes.values()].map((n) => projectNote(n, v)), room: patch }),
    );
  }

  /** Speaker picker (BRIEF §7.4): server สุ่มเอง แล้วทุกเครื่องเล่น timeline เดียวกัน */
  private startPick(style: PickerStyle): void {
    const room = this.room!;
    if (room.phase === 'writing' || room.game) return;
    const online = this.onlineUserIds();
    const writers = new Set([...this.board.notes.values()].map((n) => n.authorId));
    const pool = [...online].filter(
      (id) => !room.speaker.spoken.includes(id) && (room.settings.pickIncludeNoNotes || writers.has(id)),
    );
    if (!pool.length) return;
    const rnd = crypto.getRandomValues(new Uint32Array(2));
    const winnerId = pool[rnd[0]! % pool.length]!;
    const startAt = Date.now() + PICK_LEAD_MS;
    const speak = room.settings.speakSeconds;
    this.patchRoom({
      pick: { style, winnerId, pool, seed: rnd[1]!, startAt },
      speaker: { ...room.speaker, current: winnerId },
      spotlight: null,
      timer: speak ? { endsAt: startAt + PICK_ANIM_MS + PICK_ANNOUNCE_MS + speak * 1000, total: speak } : { endsAt: null, total: 0 },
    });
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
      this.broadcastMsg({ t: 'cursors', d });
    }, TICK_MS);
  }

  // ---------------------------------------------------------------- persistence

  private markDirty(key: string): void {
    this.deleted.delete(key);
    this.dirty.add(key);
    this.scheduleFlush();
  }

  private markDeleted(key: string): void {
    this.dirty.delete(key);
    this.deleted.add(key);
    this.scheduleFlush();
  }

  private markRoom(): void {
    this.markDirty('room');
  }

  private scheduleFlush(): void {
    if (!this.flushTimer) this.flushTimer = setTimeout(() => void this.flush(), STORAGE_FLUSH_MS);
  }

  private async flush(): Promise<void> {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = null;
    if (!this.room) return;
    const puts: Record<string, unknown> = {};
    for (const key of this.dirty) {
      if (key === 'room') puts.room = this.room;
      else if (key.startsWith('note:')) {
        const n = this.board.notes.get(key.slice(5));
        if (n) puts[key] = n;
      } else if (key.startsWith('sticker:')) {
        const s = this.board.stickers.get(key.slice(8));
        if (s) puts[key] = s;
      }
    }
    const dels = [...this.deleted];
    this.dirty.clear();
    this.deleted.clear();
    const entries = Object.entries(puts);
    for (let i = 0; i < entries.length; i += 128) await this.ctx.storage.put(Object.fromEntries(entries.slice(i, i + 128)));
    for (let i = 0; i < dels.length; i += 128) await this.ctx.storage.delete(dels.slice(i, i + 128));
  }

  // ---------------------------------------------------------------- helpers

  private actor(userId: string): ActorCtx {
    const r = this.room!;
    return { userId, isHost: r.hostUserId === userId, phase: r.phase, everRevealed: r.everRevealed, settings: r.settings };
  }

  private viewer(userId: string): Viewer {
    return { userId, phase: this.room!.phase, anonymous: this.room!.settings.anonymous };
  }

  private forEachViewer(fn: (c: Connection, v: Viewer) => void): void {
    for (const c of this.getConnections<ConnState>()) if (c.state?.userId) fn(c, this.viewer(c.state.userId));
  }

  private patchRoom(patch: Partial<RoomView>): void {
    Object.assign(this.room!, patch);
    this.markRoom();
    this.broadcastMsg({ t: 'room.patch', room: patch });
  }

  private onlineUserIds(excludeConnId?: string): Set<string> {
    const ids = new Set<string>();
    for (const c of this.getConnections<ConnState>()) {
      if (c.id !== excludeConnId && c.state?.userId) ids.add(c.state.userId);
    }
    return ids;
  }

  private roomView(): RoomView {
    const { hostKeyHash: _h, nextN: _n, nextZ: _z, kicked: _k, game: _g, ...view } = this.room!;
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
