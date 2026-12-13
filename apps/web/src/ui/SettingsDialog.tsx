import { useState } from 'react';
import { TEMPLATES, THEMES, type RoomSettings } from '@retro/shared';
import { useRoom } from '../room/RoomProvider.tsx';
import { useRoomStore } from '../room/store.ts';

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const api = useRoom();
  const room = useRoomStore((s) => s.room!);
  const [title, setTitle] = useState(room.title);
  const set = (settings: Partial<RoomSettings>) => api.host({ t: 'host.settings', settings });
  const s = room.settings;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal wide settings" onClick={(e) => e.stopPropagation()}>
        <h2>⚙️ ตั้งค่าห้อง</h2>
        <label className="field">
          <span>ชื่อห้อง</span>
          <div className="row">
            <input value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} />
            <button className="btn" disabled={!title.trim() || title === room.title} onClick={() => api.host({ t: 'host.room', title: title.trim() })}>
              บันทึก
            </button>
          </div>
        </label>
        <div className="field">
          <span>ธีม (ทุกคนเปลี่ยนตามทันที)</span>
          <div className="chips">
            {THEMES.map((t) => (
              <button key={t.id} className={`chip ${t.id === room.theme ? 'selected' : ''}`} onClick={() => api.host({ t: 'host.room', theme: t.id })}>
                {t.emoji} {t.name}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span>Template คอลัมน์</span>
          <select value={room.template} onChange={(e) => api.host({ t: 'host.room', template: e.target.value as typeof room.template })}>
            {TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <div className="settings-grid">
          <Toggle label="🎭 Anonymous (ซ่อนชื่อเจ้าของโน๊ต)" value={s.anonymous} onChange={(v) => set({ anonymous: v })} />
          <Toggle label="🔒 โน๊ตใหม่เป็น private" value={s.defaultVisibility === 'private'} onChange={(v) => set({ defaultVisibility: v ? 'private' : 'public' })} />
          <Toggle label="😀 อนุญาตให้แปะสติ๊กเกอร์" value={s.stickersEnabled} onChange={(v) => set({ stickersEnabled: v })} />
          <Toggle label="🧲 Host จัดเรียงการ์ดได้ตอนล็อก" value={s.hostCanArrangeWhenLocked} onChange={(v) => set({ hostCanArrangeWhenLocked: v })} />
          <Toggle label="🎲 สุ่มคนพูดรวมคนที่ไม่มีโน๊ต" value={s.pickIncludeNoNotes} onChange={(v) => set({ pickIncludeNoNotes: v })} />
          <Toggle
            label="🎵 ทุกคนกดเล่น/หยุด/ข้ามเพลงได้ (ปิด = เฉพาะ host, แต่ทุกคนยังเพิ่มคิวได้)"
            value={s.musicControl !== 'host'}
            onChange={(v) => set({ musicControl: v ? 'everyone' : 'host' })}
          />
          <label className="pref">
            <span>🗳️ แต้มโหวตต่อคน</span>
            <input type="number" min={1} max={20} value={s.votesPerPerson} onChange={(e) => set({ votesPerPerson: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} />
          </label>
          <label className="pref">
            <span>⏱ เวลาพูดต่อคน (วินาที, 0 = ไม่จับเวลา)</span>
            <input type="number" min={0} max={600} step={15} value={s.speakSeconds} onChange={(e) => set({ speakSeconds: Math.max(0, Math.min(600, Number(e.target.value) || 0)) })} />
          </label>
        </div>
        <div className="row end">
          <button className="btn primary" onClick={onClose}>
            เสร็จ
          </button>
        </div>
      </div>
    </div>
  );
}

function Toggle(props: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="pref">
      <span>{props.label}</span>
      <input type="checkbox" checked={props.value} onChange={(e) => props.onChange(e.target.checked)} />
    </label>
  );
}
