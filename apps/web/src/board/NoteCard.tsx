import { memo, useEffect, useRef, useState } from 'react';
import { Lock, LockOpen } from 'lucide-react';
import { NOTE_PALETTES, NOTE_TEXT_DEBOUNCE_MS, NOTE_TEXT_MAX, checkNote, type ActorCtx } from '@retro/shared';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, selectPhase, useRoomStore } from '../room/store.ts';
import { LIT_Z, setUi, toast, ui, useUi } from '../room/ui.ts';
import { screenToBoard } from './camera.ts';

const fontSizeFor = (len: number) => (len < 40 ? 20 : len < 90 ? 17 : len < 180 ? 15 : 13);
const DRAG_THRESHOLD = 4;

function actor(): ActorCtx | null {
  const s = getRoom();
  if (!s.room || !s.you) return null;
  return { userId: s.you.id, isHost: selectIsHost(s), phase: s.room.phase, everRevealed: s.room.everRevealed, settings: s.room.settings };
}

/** ความกว้าง (%) ของแถบเซ็นเซอร์แต่ละบรรทัด — เลือกตาม id ให้โน๊ตแต่ละใบไม่เหมือนกันหมด */
const REDACT_PATTERNS = [[92, 78, 85, 40], [88, 95, 60], [70, 90, 82, 55], [95, 66], [84, 72, 90, 48]] as const;
const hashId = (s: string) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

export const NoteCard = memo(function NoteCard({ id }: { id: string }) {
  const api = useRoom();
  const note = useRoomStore((s) => s.notes[id]);
  const remote = useRoomStore((s) => s.remoteDrag[id]);
  const typingAt = useRoomStore((s) => s.typing[id]);
  const flipDelay = useRoomStore((s) => s.flip?.[id]);
  const sorting = useRoomStore((s) => s.sortAnimUntil > Date.now());
  const author = useRoomStore((s) => (note?.authorId ? s.users[note.authorId] : undefined));
  const dragger = useRoomStore((s) => (remote?.by ? s.users[remote.by] : undefined));
  const phase = useRoomStore(selectPhase);
  const isHost = useRoomStore(selectIsHost);
  const theme = useRoomStore((s) => s.room?.theme ?? 'everyday');
  const anonymous = useRoomStore((s) => s.room?.settings.anonymous ?? false);
  const everRevealed = useRoomStore((s) => s.room?.everRevealed ?? false);
  const lit = useUi((s) => !!s.speakerFocus && s.speakerFocus === note?.authorId);
  const selected = useUi((s) => s.selected?.kind === 'note' && s.selected.id === id);
  const editing = useUi((s) => s.editingNoteId === id);

  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef<{ px: number; py: number; ox: number; oy: number; x: number; y: number; moved: boolean; pid: number } | null>(null);
  const [draft, setDraft] = useState(note && !note.hidden ? note.text : '');
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ข้อความจาก server  draft (เมื่อไม่ได้แก้อยู่)
  const serverText = note && !note.hidden ? note.text : '';
  useEffect(() => {
    if (!editing) setDraft(serverText);
  }, [serverText, editing]);

  useEffect(() => () => {
    if (sendTimer.current) clearTimeout(sendTimer.current);
  }, []);

  if (!note) return null;

  const writing = phase === 'writing';
  const canEdit = note.mine && writing;
  const canMove = (() => {
    const a = actor();
    return !!a && checkNote('note.move', a, { authorId: note.mine ? a.userId : '__other__' }) === null;
  })();

  const remoteFresh = remote && Date.now() - remote.at < 5000 ? remote : undefined;
  const pos = drag.current?.moved ? drag.current : remoteFresh ?? note;

  const flushText = (text: string) => {
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = null;
    if (!note.hidden && text !== note.text) api.setNoteText(id, text);
  };

  const onChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value.slice(0, NOTE_TEXT_MAX);
    setDraft(text);
    if (!note.hidden && note.visibility === 'private') api.typing(id);
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => flushText(text), NOTE_TEXT_DEBOUNCE_MS);
  };

  // ---- drag ----
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || ui().stampKey || (e.target as HTMLElement).closest('textarea, button')) return;
    e.stopPropagation();
    setUi({ selected: { kind: 'note', id } });
    const p = screenToBoard(e.clientX, e.clientY);
    drag.current = { px: e.clientX, py: e.clientY, ox: p.x - note.x, oy: p.y - note.y, x: note.x, y: note.y, moved: false, pid: e.pointerId };
    ref.current!.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pid !== e.pointerId) return;
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.px, e.clientY - d.py) < DRAG_THRESHOLD) return;
      if (!canMove) return;
      d.moved = true;
      ref.current!.classList.add('dragging');
    }
    const p = screenToBoard(e.clientX, e.clientY);
    d.x = p.x - d.ox;
    d.y = p.y - d.oy;
    // อัปเดต DOM ตรงๆ ระหว่างลาก (ไม่ re-render)
    ref.current!.style.transform = `translate3d(${d.x}px, ${d.y}px, 0)`;
    api.dragNote(id, d.x, d.y);
    api.moveCursor(p.x, p.y);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pid !== e.pointerId) return;
    drag.current = null;
    ref.current!.classList.remove('dragging');
    if (d.moved) {
      api.moveNote(id, d.x, d.y);
      return;
    }
    // คลิก (ไม่ได้ลาก)
    if (phase === 'voting' && !note.hidden) api.vote(id);
    else if (!canMove && !writing && !isHost && phase !== 'voting') toast('🔒 Host ล็อกบอร์ดแล้ว');
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (canEdit) setUi({ editingNoteId: id });
  };

  const wiggle = typingAt && Date.now() - typingAt < 1500;
  const len = draft.length;

  // โน๊ตที่ยังซ่อน: หน้าตาโน๊ตปกติ สีเดิม แต่ตัวหนังสือถูกเซ็นเซอร์
  // (แถบเป็นลายปลอมจาก id — server ไม่ส่งความยาวข้อความมา และเราก็ไม่ควรเดา)
  const back = (
    <div className="note-back" style={{ background: note.color }}>
      <div className="note-redacted" aria-label="ข้อความถูกซ่อนไว้จนกว่า host จะ reveal">
        {REDACT_PATTERNS[hashId(id) % REDACT_PATTERNS.length]!.map((w, i) => (
          <i key={i} style={{ width: `${w}%` }} />
        ))}
      </div>
      <div className="note-foot">
        {author && !anonymous ? (
          <span className="note-author">
            {author.avatar} {author.name}
          </span>
        ) : (
          <span />
        )}
        <span className="note-lock" title="private  คนอื่นยังไม่เห็น">
          <Lock size={14} strokeWidth={2.25} aria-hidden />
        </span>
      </div>
    </div>
  );

  return (
    <div
      ref={ref}
      className={[
        'note',
        selected ? 'selected' : '',
        flipDelay !== undefined ? 'flipping' : '',
        sorting ? 'sorting' : '',
        remoteFresh ? 'remote-drag' : '',
        phase === 'voting' && !note.hidden ? 'votable' : '',
        note.mine ? 'mine' : '',
        lit ? 'lit' : '',
      ].join(' ')}
      style={{ transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`, zIndex: drag.current?.moved ? 1e9 : lit ? LIT_Z + note.z : note.z, ['--d' as string]: `${flipDelay ?? 0}ms` }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      data-note-id={id}
      data-hidden={note.hidden}
    >
      {remoteFresh && <div className="drag-label">✋ {dragger && !anonymous ? dragger.name : 'มีคน'} กำลังลาก</div>}
      <div className="note-inner">
        {note.hidden ? (
          <div key={typingAt} className={`note-face ${wiggle ? 'wiggle' : ''}`}>
            {back}
          </div>
        ) : (
          <div className="note-face note-front" style={{ background: note.color }}>
            {editing && canEdit ? (
              <textarea
                className="note-text"
                value={draft}
                autoFocus
                maxLength={NOTE_TEXT_MAX}
                placeholder="พิมพ์อะไรก็ได้…"
                style={{ fontSize: fontSizeFor(len) }}
                onChange={onChange}
                onBlur={() => {
                  flushText(draft);
                  setUi({ editingNoteId: null });
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) (e.target as HTMLTextAreaElement).blur();
                  e.stopPropagation();
                }}
              />
            ) : (
              <div className="note-text" style={{ fontSize: fontSizeFor(len) }}>
                {draft || (canEdit ? <span className="placeholder">ดับเบิลคลิกเพื่อเขียน</span> : '')}
              </div>
            )}
            <div className="note-foot">
              {note.mine ? (
                <span className="note-author">คุณ</span>
              ) : author && !anonymous ? (
                <span className="note-author">
                  {author.avatar} {author.name}
                </span>
              ) : (
                <span />
              )}
              <span className="note-badges">
                {note.visibility === 'private' && (
                  <span className="note-lock" title="private  คนอื่นยังไม่เห็น">
                    <Lock size={14} strokeWidth={2.25} aria-hidden />
                  </span>
                )}
                {(phase === 'voting' || phase === 'done') && note.votes > 0 && (
                  <span className={`vote-badge ${note.myVotes ? 'mine' : ''}`}>● {note.votes}</span>
                )}
                {phase === 'voting' && note.votes === 0 && <span className="vote-badge empty">○</span>}
              </span>
            </div>
          </div>
        )}
        {flipDelay !== undefined && !note.hidden && <div className="note-face note-backface">{back}</div>}
      </div>

      {selected && !note.hidden && (canEdit || (isHost && !writing)) && (
        <div className="note-tools" onPointerDown={(e) => e.stopPropagation()}>
          {canEdit && (
            <>
              {NOTE_PALETTES[theme].slice(0, 6).map((c) => (
                <button
                  key={c}
                  className={`tool-swatch ${c === note.color ? 'on' : ''}`}
                  style={{ background: c }}
                  aria-label="เปลี่ยนสี"
                  onClick={() => {
                    localStorage.setItem('retro:noteColor', c);
                    api.setNoteColor(id, c);
                  }}
                />
              ))}
              <button
                className="tool-btn"
                title={note.visibility === 'private' ? 'Private: เฉพาะคุณเห็น (กดเพื่อเปิดให้ทุกคนเห็น)' : 'Public: ทุกคนเห็น'}
                disabled={everRevealed}
                onClick={() => api.setNoteVisibility(id, note.visibility === 'private' ? 'public' : 'private')}
              >
                {note.visibility === 'private' ? <Lock size={16} strokeWidth={2} aria-hidden /> : <LockOpen size={16} strokeWidth={2} aria-hidden />}
              </button>
              <button className="tool-btn" title="แก้ไข" onClick={() => setUi({ editingNoteId: id })}>
                ✏️
              </button>
            </>
          )}
          {isHost && !writing && (
            <button className="tool-btn" title="Spotlight การ์ดนี้" onClick={() => api.host({ t: 'host.spotlight', noteId: id })}>
              🔦
            </button>
          )}
          {(canEdit || isHost) && (
            <button
              className="tool-btn"
              title="ลบ"
              onClick={() => {
                api.deleteNote(id);
                setUi({ selected: null });
              }}
            >
              🗑️
            </button>
          )}
        </div>
      )}
    </div>
  );
});

export { fontSizeFor };
