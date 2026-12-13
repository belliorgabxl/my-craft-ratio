import PartySocket from 'partysocket';
import {
  CLOCK_SYNC_SAMPLES,
  CURSOR_HZ,
  CURSOR_HZ_LITE,
  DRAG_HZ,
  FATAL_BY_CODE,
  TYPING_THROTTLE_MS,
  randomId,
  type BoardIntent,
  type ClientMessage,
  type ClockSample,
  type FxMsg,
  type GameIntent,
  type GameView,
  type HelloMsg,
  type MusicIntent,
  type ServerMessage,
  computeClockOffset,
} from '@retro/shared';
import { applyServerMessage, setStatus } from './store.ts';
import { isLite, reasonText, toast } from './ui.ts';

type Listener<T> = (v: T) => void;

/** ส่งไม่เกิน hz ครั้ง/วินาที โดยค่าล่าสุดไม่หาย (trailing) */
class Throttle<T> {
  private pending: T | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  constructor(
    private hz: () => number,
    private emit: (v: T) => void,
  ) {}
  push(v: T): void {
    this.pending = v;
    if (!this.timer) this.flush();
  }
  /** ส่งค่าค้างทันที */
  drain(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
  }
  private flush = (): void => {
    this.timer = null;
    if (this.pending === null) return;
    const v = this.pending;
    this.pending = null;
    this.emit(v);
    this.timer = setTimeout(this.flush, 1000 / this.hz());
  };
}

/**
 * ตัวเดียวที่แตะ WebSocket — component ใช้ผ่าน useRoom()
 */
export class RoomConnection {
  private socket: PartySocket;
  private everOpened = false;
  private listeners = {
    cursors: new Set<Listener<number[]>>(),
    leave: new Set<Listener<string>>(),
    fx: new Set<Listener<FxMsg>>(),
    reveal: new Set<Listener<void>>(),
  };
  /** optimistic update ที่รอ ack: cid → ฟังก์ชันย้อนกลับ */
  private pending = new Map<string, () => void>();
  /**
   * เกม: ระหว่างรอ ack ของการกดตัวเอง เก็บ state จาก server ไว้ก่อน (ไม่ให้ภาพเด้งกลับไปมาตอนกดรัวๆ)
   * แล้วใช้ state ล่าสุดเมื่อ ack ครบ
   */
  private gameCids = new Set<string>();
  private heldGame: { game: GameView | null } | null = null;

  // clock sync
  private clockSamples: ClockSample[] = [];
  clockOffset = 0;

  private lastCursor = '';
  private cursor = new Throttle<[number, number]>(
    () => (isLite() ? CURSOR_HZ_LITE : CURSOR_HZ),
    ([x, y]) => {
      const key = `${x},${y}`;
      if (key === this.lastCursor) return;
      this.lastCursor = key;
      this.send({ t: 'c', x, y });
    },
  );
  private drag = new Throttle<{ id: string; x: number; y: number }>(
    () => DRAG_HZ,
    (d) => this.send({ t: 'note.drag', ...d }),
  );
  private lastTyping = new Map<string, number>();

  constructor(
    roomId: string,
    private hello: () => HelloMsg,
  ) {
    this.socket = new PartySocket({ host: window.location.host, party: 'room', room: roomId });
    this.socket.addEventListener('open', this.onOpen);
    this.socket.addEventListener('message', this.onMessage);
    this.socket.addEventListener('close', this.onClose);
  }

  destroy(): void {
    this.cursor.drain();
    this.drag.drain();
    this.socket.removeEventListener('open', this.onOpen);
    this.socket.removeEventListener('message', this.onMessage);
    this.socket.removeEventListener('close', this.onClose);
    this.socket.close();
  }

  /** เวลาของ server ณ ตอนนี้ (ใช้กับ timer / revealAt / startAt) */
  serverNow(): number {
    return Date.now() + this.clockOffset;
  }

  send(msg: ClientMessage): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(msg));
  }

  /** intent ที่บันทึกถาวร: ทำ optimistic ในเครื่องก่อน ถ้า server ปฏิเสธจะย้อนกลับ */
  intent(i: BoardIntent | MusicIntent, optimistic?: () => () => void): void {
    const cid = randomId(10);
    if (optimistic) this.pending.set(cid, optimistic());
    this.send({ ...i, cid } as ClientMessage);
  }

  /** intent เกม: optimistic เหมือน board แต่ state จริงมาจาก server เสมอ */
  gameIntent(i: GameIntent, optimistic?: () => () => void): void {
    const cid = randomId(10);
    if (optimistic) this.pending.set(cid, optimistic());
    this.gameCids.add(cid);
    this.send({ ...i, cid } as ClientMessage);
  }

  private settleGame(cid: string): void {
    if (!this.gameCids.delete(cid) || this.gameCids.size || !this.heldGame) return;
    applyServerMessage({ t: 'game', game: this.heldGame.game });
    this.heldGame = null;
  }

  moveCursor(x: number, y: number): void {
    this.cursor.push([Math.round(x), Math.round(y)]);
  }

  dragNote(id: string, x: number, y: number): void {
    this.drag.push({ id, x: Math.round(x), y: Math.round(y) });
  }

  endDrag(): void {
    this.drag.drain();
  }

  typing(noteId: string): void {
    const now = Date.now();
    if (now - (this.lastTyping.get(noteId) ?? 0) < TYPING_THROTTLE_MS) return;
    this.lastTyping.set(noteId, now);
    this.send({ t: 'typing', noteId });
  }

  on<K extends keyof RoomConnection['listeners']>(
    kind: K,
    fn: RoomConnection['listeners'][K] extends Set<infer L> ? L : never,
  ): () => void {
    const set = this.listeners[kind] as Set<typeof fn>;
    set.add(fn);
    return () => set.delete(fn);
  }

  // ------------------------------------------------------------------ events

  private onOpen = (): void => {
    if (this.everOpened) setStatus('reconnecting');
    this.everOpened = true;
    this.lastCursor = '';
    // reconnect: optimistic ที่ค้างไม่ต้องย้อน — init ใหม่จะทับ state ทั้งก้อน
    this.pending.clear();
    this.gameCids.clear();
    this.heldGame = null;
    this.send(this.hello());
    this.clockSamples = [];
    this.send({ t: 'ping', t0: Date.now() });
  };

  private onClose = (e: CloseEvent): void => {
    const fatal = FATAL_BY_CODE[e.code];
    if (fatal) {
      setStatus('fatal', fatal);
      this.socket.close(); // หยุด auto-reconnect
      return;
    }
    if (this.everOpened) setStatus('reconnecting');
  };

  private onMessage = (e: MessageEvent<string>): void => {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(e.data) as ServerMessage;
    } catch {
      return;
    }
    switch (msg.t) {
      case 'cursors':
        for (const fn of this.listeners.cursors) fn(msg.d);
        return;
      case 'pong': {
        this.clockSamples.push({ t0: msg.t0, t1: Date.now(), serverNow: msg.serverNow });
        this.clockOffset = computeClockOffset(this.clockSamples).offset;
        if (this.clockSamples.length < CLOCK_SYNC_SAMPLES) this.send({ t: 'ping', t0: Date.now() });
        return;
      }
      case 'ack':
        this.pending.delete(msg.cid);
        this.settleGame(msg.cid);
        return;
      case 'reject': {
        this.pending.get(msg.cid)?.();
        this.pending.delete(msg.cid);
        this.settleGame(msg.cid);
        toast(reasonText(msg.reason));
        return;
      }
      case 'game':
        if (this.gameCids.size) {
          this.heldGame = { game: msg.game };
          return;
        }
        break;
      case 'fx':
        for (const fn of this.listeners.fx) fn(msg);
        if (msg.kind === 'react' || msg.kind === 'chat' || msg.kind === 'summon') return;
        break;
      case 'presence.leave':
        for (const fn of this.listeners.leave) fn(msg.userId);
        break;
      case 'reveal.payload':
        applyServerMessage(msg);
        for (const fn of this.listeners.reveal) fn();
        return;
    }
    applyServerMessage(msg);
  };
}
