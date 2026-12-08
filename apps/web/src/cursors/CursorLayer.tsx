import { useEffect, useRef } from 'react';
import { useRoom } from '../room/RoomProvider.tsx';
import { useRoomStore } from '../room/store.ts';
import { CursorRenderer } from './CursorRenderer.ts';

/** React mount ครั้งเดียว แล้วปล่อยให้ CursorRenderer จัดการ DOM เอง */
export function CursorLayer() {
  const ref = useRef<HTMLDivElement>(null);
  const { connection } = useRoom();

  useEffect(() => {
    const byN = new Map<number, string>();
    const rebuild = () => {
      byN.clear();
      for (const u of Object.values(useRoomStore.getState().users)) byN.set(u.n, u.id);
    };
    rebuild();
    const renderer = new CursorRenderer(
      ref.current!,
      () => useRoomStore.getState().you?.n,
      (n) => {
        const id = byN.get(n);
        return id ? useRoomStore.getState().users[id] : undefined;
      },
    );
    const offCursors = connection.on('cursors', (d) => renderer.ingest(d));
    const offLeave = connection.on('leave', (id) => renderer.removeUser(id));
    const offFx = connection.on('fx', (m) => {
      if (m.kind !== 'chat') return;
      const u = useRoomStore.getState().users[m.by];
      if (u) renderer.showChat(u.n, m.text);
    });
    const offStore = useRoomStore.subscribe((s, prev) => {
      if (s.users !== prev.users) {
        rebuild();
        renderer.syncProfiles();
      }
    });
    return () => {
      offCursors();
      offLeave();
      offFx();
      offStore();
      renderer.destroy();
    };
  }, [connection]);

  return <div ref={ref} className="cursor-layer" aria-hidden />;
}
