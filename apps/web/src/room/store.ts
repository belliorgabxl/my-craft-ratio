import { create } from 'zustand';
import type { FatalCode, RoomView, ServerMessage, UserView } from '@retro/shared';

export type ConnStatus = 'connecting' | 'open' | 'reconnecting' | 'fatal';

export interface RoomState {
  status: ConnStatus;
  fatal: FatalCode | null;
  you: { id: string; n: number } | null;
  room: RoomView | null;
  users: Record<string, UserView>;
}

const initial: RoomState = { status: 'connecting', fatal: null, you: null, room: null, users: {} };

export const useRoomStore = create<RoomState>(() => initial);

export const resetRoomStore = () => useRoomStore.setState(initial, true);

export function setStatus(status: ConnStatus, fatal: FatalCode | null = null): void {
  useRoomStore.setState((s) => (s.status === 'fatal' ? s : { status, fatal }));
}

/** ข้อความ persistent/presence → state (cursor ไม่ผ่านที่นี่) */
export function applyServerMessage(msg: ServerMessage): void {
  switch (msg.t) {
    case 'init':
      useRoomStore.setState({
        status: 'open',
        you: msg.you,
        room: msg.room,
        users: Object.fromEntries(msg.users.map((u) => [u.id, u])),
      });
      return;
    case 'presence.join':
      useRoomStore.setState((s) => ({ users: { ...s.users, [msg.user.id]: msg.user } }));
      return;
    case 'presence.leave':
      useRoomStore.setState((s) => {
        const u = s.users[msg.userId];
        return u ? { users: { ...s.users, [u.id]: { ...u, online: false } } } : s;
      });
      return;
    case 'room.patch':
      useRoomStore.setState((s) => (s.room ? { room: { ...s.room, ...msg.room } } : s));
      return;
    case 'fatal':
      useRoomStore.setState({ status: 'fatal', fatal: msg.code });
      return;
    default:
      return;
  }
}

// ---- selectors ----
export const selectIsHost = (s: RoomState) => !!s.you && s.room?.hostUserId === s.you.id;
