import PartySocket from 'partysocket';
import {
  CLOCK_SYNC_SAMPLES,
  CURSOR_HZ,
  FATAL_BY_CODE,
  type ClientMessage,
  type ClockSample,
  type HelloMsg,
  type ServerMessage,
  computeClockOffset,
} from '@retro/shared';
import { applyServerMessage, setStatus } from './store.ts';

type CursorListener = (d: number[]) => void;
type LeaveListener = (userId: string) => void;

/**
 * ตัวเดียวที่แตะ WebSocket — component ใช้ผ่าน useRoom()
 */
export class RoomConnection {
  private socket: PartySocket;
  private everOpened = false;
  private cursorListeners = new Set<CursorListener>();
  private leaveListeners = new Set<LeaveListener>();

  // clock sync
  private clockSamples: ClockSample[] = [];
  clockOffset = 0;

  // cursor throttle
  private cursorPending: [number, number] | null = null;
  private cursorLastSent: [number, number] | null = null;
  private cursorTimer: ReturnType<typeof setTimeout> | null = null;
  cursorHz = CURSOR_HZ;

  constructor(roomId: string, private hello: () => HelloMsg) {
    this.socket = new PartySocket({ host: window.location.host, party: 'room', room: roomId });
    this.socket.addEventListener('open', this.onOpen);
    this.socket.addEventListener('message', this.onMessage);
    this.socket.addEventListener('close', this.onClose);
  }

  destroy(): void {
    if (this.cursorTimer) clearTimeout(this.cursorTimer);
    this.socket.removeEventListener('open', this.onOpen);
    this.socket.removeEventListener('message', this.onMessage);
    this.socket.removeEventListener('close', this.onClose);
    this.socket.close();
  }

  /** เวลาของ server ณ ตอนนี้ (ใช้กับ timer / startAt) */
  serverNow(): number {
    return Date.now() + this.clockOffset;
  }

  send(msg: ClientMessage): void {
    if (this.socket.readyState === WebSocket.OPEN) this.socket.send(JSON.stringify(msg));
  }

  /** เรียกได้ทุก pointermove — จะส่งจริงไม่เกิน cursorHz ครั้ง/วินาที */
  moveCursor(x: number, y: number): void {
    this.cursorPending = [Math.round(x), Math.round(y)];
    if (!this.cursorTimer) this.flushCursor();
  }

  private flushCursor = (): void => {
    this.cursorTimer = null;
    const p = this.cursorPending;
    if (!p) return;
    this.cursorPending = null;
    if (this.cursorLastSent && this.cursorLastSent[0] === p[0] && this.cursorLastSent[1] === p[1]) return;
    this.cursorLastSent = p;
    this.send({ t: 'c', x: p[0], y: p[1] });
    this.cursorTimer = setTimeout(this.flushCursor, 1000 / this.cursorHz);
  };

  onCursors(fn: CursorListener): () => void {
    this.cursorListeners.add(fn);
    return () => this.cursorListeners.delete(fn);
  }

  onLeave(fn: LeaveListener): () => void {
    this.leaveListeners.add(fn);
    return () => this.leaveListeners.delete(fn);
  }

  // ------------------------------------------------------------------ events

  private onOpen = (): void => {
    if (this.everOpened) setStatus('reconnecting');
    this.everOpened = true;
    this.cursorLastSent = null;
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
        for (const fn of this.cursorListeners) fn(msg.d);
        return;
      case 'pong': {
        this.clockSamples.push({ t0: msg.t0, t1: Date.now(), serverNow: msg.serverNow });
        this.clockOffset = computeClockOffset(this.clockSamples).offset;
        if (this.clockSamples.length < CLOCK_SYNC_SAMPLES) this.send({ t: 'ping', t0: Date.now() });
        return;
      }
      case 'presence.leave':
        for (const fn of this.leaveListeners) fn(msg.userId);
        break;
    }
    applyServerMessage(msg);
  };
}
