import { useMemo } from 'react';
import { useRoomStore } from '../room/store.ts';
import { Face } from './TopBar.tsx';

export function ParticipantsPanel(props: { onClose: () => void; onEditProfile: () => void }) {
  const users = useRoomStore((s) => s.users);
  const youId = useRoomStore((s) => s.you?.id);
  const hostId = useRoomStore((s) => s.room?.hostUserId);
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
            {u.id === youId && (
              <button className="link-btn" onClick={props.onEditProfile}>
                (คุณ · แก้ไข)
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
