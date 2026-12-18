import { useMemo, useState } from 'react';
import { Link2 } from 'lucide-react';
import type { Phase, UserView } from '@retro/shared';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { ExportDialog } from './ExportDialog.tsx';
import { InvitePopover } from './InvitePopover.tsx';
import { TimerRing } from './TimerRing.tsx';
import { ParticipantsPanel } from './ParticipantsPanel.tsx';

const PHASE_LABEL: Record<Phase, string> = {
  writing: 'Writing',
  revealed: 'Revealed',
  voting: 'Voting',
  done: 'Done',
};

const MAX_FACES = 6;

export function TopBar(props: { onEditProfile: () => void }) {
  const room = useRoomStore((s) => s.room);
  const users = useRoomStore((s) => s.users);
  const isHost = useRoomStore(selectIsHost);
  const [open, setOpen] = useState<'invite' | 'people' | null>(null);
  const [exporting, setExporting] = useState(false);
  const noteCount = useRoomStore((s) => Object.keys(s.notes).length);

  const online = useMemo(() => Object.values(users).filter((u) => u.online).sort((a, b) => a.n - b.n), [users]);
  if (!room) return null;

  const toggle = (which: 'invite' | 'people') => setOpen((o) => (o === which ? null : which));

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <span className="brand-emoji small">🎴</span>
          <span className="room-title">{room.title}</span>
          <span className={`phase-pill phase-${room.phase}`}>● {PHASE_LABEL[room.phase]}</span>
          {isHost && <span className="host-badge">👑 คุณเป็น host</span>}
          {!isHost && room.phase === 'writing' && <span className="muted small note-count">📝 {noteCount} ใบ</span>}
        </div>
        <div className="topbar-right">
          <TimerRing />
          {room.phase !== 'writing' && (
            <button className="btn" onClick={() => setExporting(true)} data-testid="export-btn">
              📤 Export
            </button>
          )}
          <button className="faces" onClick={() => toggle('people')} title="ผู้เข้าร่วม">
            {online.slice(0, MAX_FACES).map((u) => (
              <Face key={u.id} user={u} />
            ))}
            {online.length > MAX_FACES && <span className="face more">+{online.length - MAX_FACES}</span>}
          </button>
          <button className="btn primary" onClick={() => toggle('invite')}>
            <Link2 size={17} strokeWidth={2.25} aria-hidden /> Invite
          </button>
        </div>
      </header>
      {open === 'invite' && <InvitePopover onClose={() => setOpen(null)} />}
      {open === 'people' && <ParticipantsPanel onClose={() => setOpen(null)} onEditProfile={props.onEditProfile} />}
      {exporting && <ExportDialog onClose={() => setExporting(false)} />}
    </>
  );
}

export function Face({ user }: { user: UserView }) {
  return (
    <span className="face" style={{ borderColor: user.color }} title={user.name}>
      {user.avatar}
    </span>
  );
}
