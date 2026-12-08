import { fontSizeFor } from '../board/NoteCard.tsx';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { setUi, useUi } from '../room/ui.ts';

/** host คลิกการ์ด → ขยายกลางจอ ที่เหลือหรี่ลง */
export function Spotlight() {
  const id = useRoomStore((s) => s.room?.spotlight ?? null);
  const note = useRoomStore((s) => (id ? s.notes[id] : undefined));
  const author = useRoomStore((s) => (note?.authorId ? s.users[note.authorId] : undefined));
  const anonymous = useRoomStore((s) => s.room?.settings.anonymous ?? false);
  const isHost = useRoomStore(selectIsHost);
  const picking = useRoomStore((s) => !!s.room?.pick);
  const dismissed = useUi((s) => s.spotlightDismissed);
  const api = useRoom();

  if (!id || !note || note.hidden || picking || dismissed === id) return null;
  return (
    <div className="spotlight" onPointerDown={(e) => e.stopPropagation()}>
      <div className="spotlight-card" style={{ background: note.color }}>
        <div className="spotlight-text" style={{ fontSize: fontSizeFor(note.text.length) * 1.8 }}>
          {note.text}
        </div>
        <div className="note-foot">
          <span className="note-author">{author && !anonymous ? `${author.avatar} ${author.name}` : ''}</span>
          {note.votes > 0 && <span className="vote-badge">● {note.votes}</span>}
        </div>
      </div>
      {isHost ? (
        <button className="btn primary" onClick={() => api.host({ t: 'host.spotlight', noteId: null })}>
          ปิด Spotlight
        </button>
      ) : (
        <button className="btn" onClick={() => setUi({ spotlightDismissed: id })}>
          ดูบอร์ด
        </button>
      )}
    </div>
  );
}
