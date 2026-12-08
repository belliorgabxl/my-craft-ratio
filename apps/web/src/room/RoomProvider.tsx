import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { UserProfile } from '@retro/shared';
import { RoomConnection } from './connection.ts';
import { resetRoomStore } from './store.ts';
import type { Identity } from '../lib/identity.ts';

export interface RoomApi {
  roomId: string;
  connection: RoomConnection;
  moveCursor(x: number, y: number): void;
  updateProfile(p: UserProfile): void;
}

const Ctx = createContext<RoomApi | null>(null);

export function RoomProvider(props: { roomId: string; identity: Identity; hostKey?: string; children: ReactNode }) {
  const { roomId, identity, hostKey } = props;
  const [connection, setConnection] = useState<RoomConnection | null>(null);
  // hello ตอน reconnect ต้องใช้โปรไฟล์ล่าสุด
  const idRef = useRef(identity);
  idRef.current = identity;

  useEffect(() => {
    resetRoomStore();
    const conn = new RoomConnection(roomId, () => {
      const id = idRef.current;
      return {
        t: 'hello',
        userId: id.userId,
        userSecret: id.userSecret,
        name: id.name,
        color: id.color,
        avatar: id.avatar,
        ...(hostKey ? { hostKey } : {}),
      };
    });
    setConnection(conn);
    return () => conn.destroy();
    // เชื่อมต่อใหม่เฉพาะเมื่อเปลี่ยนห้อง/ตัวตน (โปรไฟล์ส่งผ่าน updateProfile)
  }, [roomId, identity.userId, hostKey]);

  const api = useMemo<RoomApi | null>(
    () =>
      connection && {
        roomId,
        connection,
        moveCursor: (x, y) => connection.moveCursor(x, y),
        updateProfile: (p) => connection.send({ t: 'profile', ...p }),
      },
    [connection, roomId],
  );

  if (!api) return null;
  return <Ctx.Provider value={api}>{props.children}</Ctx.Provider>;
}

/** จุดเดียวที่ component ใช้คุยกับห้อง */
export function useRoom(): RoomApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useRoom ต้องอยู่ใน <RoomProvider>');
  return api;
}
