import { useMemo } from 'react';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { Face } from './TopBar.tsx';

export function ParticipantsPanel(props: { onClose: () => void; onEditProfile: () => void }) {
  const users = useRoomStore((s) => s.users);
  const youId = useRoomStore((s) => s.you?.id);
  const hostId = useRoomStore((s) => s.room?.hostUserId);
  const isHost = useRoomStore(selectIsHost);
  const writers = useRoomStore((s) => s.progress.writers);
  const api = useRoom();
  const online = useMemo(() => Object.values(users).filter((u) => u.online).sort((a, b) => a.n - b.n), [users]);

  return (
    <div className="popover people">
      <div className="popover-head">
        <strong>ออนไลน์ {online.length} คน</strong>
        <button className="icon-btn" onClick={props.onClose} aria-label="ปิด">
          ✕
        </button>
      </div>
      <ul className="people-list">
        {online.map((u) => (
          <li key={u.id}>
            <Face user={u} />
            <span className="people-name">{u.name}</span>
            {u.id === hostId && <span title="host">👑</span>}
            {writers.includes(u.id) && <span title="เขียนโน๊ตแล้ว">📝</span>}
            {u.id === youId && (
              <button className="link-btn" onClick={props.onEditProfile}>
                (คุณ · แก้ไข)
              </button>
            )}
            {isHost && u.id !== youId && (
              <span className="people-actions">
                <button
                  className="icon-btn"
                  title="ส่งต่อสิทธิ์ host"
                  onClick={() => confirm(`ส่งต่อสิทธิ์ host ให้ ${u.name}?`) && api.host({ t: 'host.transfer', userId: u.id })}
                >
                  👑
                </button>
                <button
                  className="icon-btn"
                  title="เชิญออกจากห้อง"
                  onClick={() => confirm(`เชิญ ${u.name} ออกจากห้อง? (เข้าใหม่ด้วยตัวตนเดิมไม่ได้)`) && api.host({ t: 'host.kick', userId: u.id })}
                >
                  👢
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
