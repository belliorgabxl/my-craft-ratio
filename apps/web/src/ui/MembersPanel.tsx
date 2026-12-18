import { useMemo } from 'react';
import { ChevronRight, Crown, PencilLine, UserX, Users } from 'lucide-react';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { persistPref, useUi } from '../room/ui.ts';
import { Face } from './TopBar.tsx';

/** แถบรายชื่อคนที่อยู่ในห้องตอนนี้ (ขวามือ)  พับได้  จำสถานะไว้ในเครื่อง */
export function MembersPanel(props: { onEditProfile: () => void }) {
  const open = useUi((s) => s.membersOpen);
  const users = useRoomStore((s) => s.users);
  const youId = useRoomStore((s) => s.you?.id);
  const hostId = useRoomStore((s) => s.room?.hostUserId);
  const writing = useRoomStore((s) => s.room?.phase === 'writing');
  const isHost = useRoomStore(selectIsHost);
  const writers = useRoomStore((s) => s.progress.writers);
  const api = useRoom();
  // host ขึ้นก่อน  ตามด้วยตัวเรา  ที่เหลือเรียงตามลำดับเข้าห้อง
  const online = useMemo(() => {
    const rank = (id: string) => (id === hostId ? 0 : id === youId ? 1 : 2);
    return Object.values(users)
      .filter((u) => u.online)
      .sort((a, b) => rank(a.id) - rank(b.id) || a.n - b.n);
  }, [users, hostId, youId]);

  if (!open)
    return (
      <button className="members collapsed" onClick={() => persistPref('membersOpen', true)} title="แสดงรายชื่อคนในห้อง" data-testid="members-open">
        <Users size={16} strokeWidth={2} aria-hidden />
        <span>{online.length}</span>
      </button>
    );

  return (
    <section className="members" onPointerDown={(e) => e.stopPropagation()} aria-label="คนในห้อง" data-testid="members-panel">
      <header className="members-head">
        <Users size={16} strokeWidth={2} aria-hidden />
        <strong>ในห้อง</strong>
        <span className="members-count">{online.length}</span>
        <button className="icon-btn members-fold" onClick={() => persistPref('membersOpen', false)} aria-label="พับแถบรายชื่อ" title="พับ">
          <ChevronRight size={16} strokeWidth={2} aria-hidden />
        </button>
      </header>
      <ul className="members-list">
        {online.map((u) => (
          <li key={u.id} className="member">
            <Face user={u} />
            <span className="member-text">
              <span className="member-name">
                {u.name}
                {u.id === hostId && (
                  <span className="member-host" title="host">
                    <Crown size={13} strokeWidth={2.25} aria-label="host" />
                  </span>
                )}
              </span>
              {u.id === youId ? (
                <button className="link-btn member-sub" onClick={props.onEditProfile}>
                  คุณ · แก้โปรไฟล์
                </button>
              ) : (
                writing && (
                  <span className={`member-sub ${writers.includes(u.id) ? 'done' : ''}`}>
                    {writers.includes(u.id) ? (
                      <>
                        <PencilLine size={12} strokeWidth={2.25} aria-hidden /> เขียนแล้ว
                      </>
                    ) : (
                      'ยังไม่เขียน'
                    )}
                  </span>
                )
              )}
            </span>
            {isHost && u.id !== youId && (
              <span className="member-actions">
                <button
                  className="icon-btn"
                  title={`ส่งต่อสิทธิ์ host ให้ ${u.name}`}
                  aria-label={`ส่งต่อสิทธิ์ host ให้ ${u.name}`}
                  onClick={() => confirm(`ส่งต่อสิทธิ์ host ให้ ${u.name}?`) && api.host({ t: 'host.transfer', userId: u.id })}
                >
                  <Crown size={15} strokeWidth={2} aria-hidden />
                </button>
                <button
                  className="icon-btn"
                  title={`เชิญ ${u.name} ออกจากห้อง`}
                  aria-label={`เชิญ ${u.name} ออกจากห้อง`}
                  onClick={() => confirm(`เชิญ ${u.name} ออกจากห้อง? (เข้าใหม่ด้วยตัวตนเดิมไม่ได้)`) && api.host({ t: 'host.kick', userId: u.id })}
                >
                  <UserX size={15} strokeWidth={2} aria-hidden />
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
