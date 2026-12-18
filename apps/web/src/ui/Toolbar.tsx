import { useRef, useState } from 'react';
import { ImagePlus, Keyboard, MessageCircle, PartyPopper, Settings, Smile, StickyNote } from 'lucide-react';
import { NOTE_H, NOTE_W, REACTIONS } from '@retro/shared';
import { screenToBoard } from '../board/camera.ts';
import { newNoteColor } from '../board/noteColor.ts';
import { placeImages, viewCenterPoint } from '../board/placeImages.ts';
import { reactionBus } from '../board/ReactionLayer.tsx';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectPhase, useRoomStore } from '../room/store.ts';
import { persistPref, selectLite, setUi, toast, useUi } from '../room/ui.ts';

/** ไอคอนเส้นชุดเดียวกับหน้าเกม (lucide) — สีตาม currentColor */
const ICON = { size: 22, strokeWidth: 1.75, 'aria-hidden': true } as const;

/** แถบเครื่องมือซ้าย (BRIEF §9) */
export function Toolbar() {
  const api = useRoom();
  const trayOpen = useUi((s) => s.trayOpen);
  const writing = useRoomStore((s) => selectPhase(s) === 'writing');
  const [open, setOpen] = useState<'react' | 'prefs' | 'help' | null>(null);
  const lite = useUi(selectLite);
  const litePref = useUi((s) => s.litePref);
  const ambientOn = useUi((s) => s.ambientOn);
  const soundOn = useUi((s) => s.soundOn);
  const fileRef = useRef<HTMLInputElement>(null);

  const newNote = () => {
    if (!writing) return toast('🔒 บอร์ดถูกล็อกอยู่  เพิ่มโน๊ตไม่ได้');
    const c = screenToBoard(window.innerWidth / 2, window.innerHeight / 2);
    const theme = getRoom().room?.theme ?? 'everyday';
    const jitter = () => (Math.random() - 0.5) * 120;
    const id = api.createNote(c.x - NOTE_W / 2 + jitter(), c.y - NOTE_H / 2 + jitter(), newNoteColor(theme));
    setUi({ editingNoteId: id, selected: { kind: 'note', id } });
  };

  const toggle = (k: typeof open) => setOpen((o) => (o === k ? null : k));

  return (
    <div className="toolbar" onPointerDown={(e) => e.stopPropagation()}>
      <button className="tool" title="โน๊ตใหม่ (N หรือดับเบิลคลิกบนบอร์ด)" onClick={newNote} disabled={!writing} data-testid="new-note">
        <StickyNote {...ICON} />
      </button>
      <button className={`tool ${trayOpen ? 'on' : ''}`} title="สติ๊กเกอร์ / ป้าย / รูปทรง (S)" onClick={() => setUi({ trayOpen: !trayOpen, stampKey: null, stampExtra: null })}>
        <Smile {...ICON} />
      </button>
      <button className="tool" title="แปะรูปจากเครื่อง (หรือลากไฟล์มาวาง / Ctrl+V)" onClick={() => fileRef.current?.click()} disabled={!writing} data-testid="add-image">
        <ImagePlus {...ICON} />
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          if (files.length) void placeImages(api, files, viewCenterPoint());
        }}
      />
      <button className={`tool ${open === 'react' ? 'on' : ''}`} title="Reaction (R หรือ 1–6)" onClick={() => toggle('react')}>
        <PartyPopper {...ICON} />
      </button>
      <button className="tool" title="Cursor chat (/)" onClick={() => setUi({ chatOpen: true })}>
        <MessageCircle {...ICON} />
      </button>
      <div className="tool-sep" />
      <button className={`tool ${open === 'prefs' ? 'on' : ''}`} title="ตั้งค่าเครื่องนี้" onClick={() => toggle('prefs')}>
        <Settings {...ICON} />
      </button>
      <button className={`tool ${open === 'help' ? 'on' : ''}`} title="ปุ่มลัด" onClick={() => toggle('help')}>
        <Keyboard {...ICON} />
      </button>

      {open === 'react' && (
        <div className="tool-pop">
          {REACTIONS.map((e, i) => (
            <button key={e} className="react-btn" title={i < 6 ? `ปุ่ม ${i + 1}` : ''} onClick={() => reactionBus.send?.(e)}>
              {e}
            </button>
          ))}
        </div>
      )}
      {open === 'prefs' && (
        <div className="tool-pop prefs">
          <label className="pref">
            <span>Lite mode {litePref === 'auto' && <span className="muted small">(อัตโนมัติ: {lite ? 'เปิด' : 'ปิด'})</span>}</span>
            <select value={litePref} onChange={(e) => persistPref('litePref', e.target.value as typeof litePref)}>
              <option value="auto">อัตโนมัติ</option>
              <option value="on">เปิด</option>
              <option value="off">ปิด</option>
            </select>
          </label>
          <label className="pref">
            <span>เอฟเฟกต์บรรยากาศ (หิมะ ฯลฯ)</span>
            <input type="checkbox" checked={ambientOn} onChange={(e) => persistPref('ambientOn', e.target.checked)} />
          </label>
          <label className="pref">
            <span>เสียงเอฟเฟกต์</span>
            <input type="checkbox" checked={soundOn} onChange={(e) => persistPref('soundOn', e.target.checked)} />
          </label>
        </div>
      )}
      {open === 'help' && (
        <div className="tool-pop help">
          {[
            ['N', 'โน๊ตใหม่ที่ cursor'],
            ['ดับเบิลคลิก', 'โน๊ตใหม่ / แก้โน๊ต'],
            ['S', 'ถาดสติ๊กเกอร์ / ป้าย / รูปทรง'],
            ['Ctrl + C / V', 'คัดลอก / วางของที่เลือก (วางรูปจาก clipboard ได้ด้วย)'],
            ['ดับเบิลคลิกป้าย', 'แก้ข้อความป้าย / บับเบิล'],
            ['R, 1–6', 'ส่ง reaction'],
            ['/', 'Cursor chat'],
            ['Space + ลาก', 'เลื่อนบอร์ด (หรือลากพื้นที่ว่าง)'],
            ['Ctrl + wheel', 'ซูม (หรือ pinch)'],
            ['Delete', 'ลบสิ่งที่เลือก'],
            ['Esc', 'ยกเลิก / ปิด'],
          ].map(([k, v]) => (
            <div key={k} className="help-row">
              <kbd>{k}</kbd> <span>{v}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
