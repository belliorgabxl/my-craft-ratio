import { useMemo, useState } from 'react';
import { LockOpen, Puzzle } from 'lucide-react';
import { THEMES, type PickerStyle } from '@retro/shared';
import { viewCenter } from '../board/camera.ts';
import { prefetchPicker } from '../picker/prefetch.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { useRoomStore } from '../room/store.ts';
import { SettingsDialog } from './SettingsDialog.tsx';

const PICKERS: Array<[PickerStyle, string]> = [
  ['orb', '🔮 ลูกบอล 3D'],
  ['gift', '🎁 กล่องของขวัญ'],
  ['rubik', '🧊 รูบิก'],
  ['wheel', '🎡 วงล้อ'],
];

/** แผงควบคุมของ host (BRIEF §4.7) */
export function HostPanel() {
  const api = useRoom();
  const room = useRoomStore((s) => s.room!);
  const users = useRoomStore((s) => s.users);
  const progress = useRoomStore((s) => s.progress);
  const game = useRoomStore((s) => s.game);
  const [collapsed, setCollapsed] = useState(false);
  const [settings, setSettings] = useState(false);
  const [custom, setCustom] = useState('');
  const defaultPicker = THEMES.find((t) => t.id === room.theme)?.pickerStyle ?? 'orb';
  const [picker, setPicker] = useState<PickerStyle>(defaultPicker);

  const online = useMemo(() => Object.values(users).filter((u) => u.online), [users]);
  const notWritten = online.filter((u) => !progress.writers.includes(u.id));
  const host = (i: Parameters<typeof api.host>[0]) => api.host(i);
  const counting = !!room.revealAt;

  // pool สุ่มคนพูด (แสดงความคืบหน้า)
  const eligible = online.filter((u) => room.settings.pickIncludeNoNotes || progress.writers.includes(u.id));
  const spoken = room.speaker.spoken;

  if (collapsed)
    return (
      <button className="host-panel collapsed" onClick={() => setCollapsed(false)}>
        👑 Host
      </button>
    );

  return (
    <div className="host-panel" onPointerDown={(e) => e.stopPropagation()} data-testid="host-panel">
      <div className="hp-head">
        <strong>👑 Host</strong>
        <div className="row">
          <button className="icon-btn" title="ตั้งค่าห้อง" onClick={() => setSettings(true)}>
            ⚙️
          </button>
          <button className="icon-btn" title="ย่อ" onClick={() => setCollapsed(true)}>
            –
          </button>
        </div>
      </div>

      {room.phase === 'writing' && (
        <>
          <div className="hp-progress">
            เขียนแล้ว <b>{progress.notes}</b> ใบ จาก <b>{progress.writers.length}</b> คน
            {notWritten.length > 0 && (
              <div className="muted small" title={notWritten.map((u) => u.name).join(', ')}>
                ยังไม่เขียน: {notWritten.slice(0, 6).map((u) => `${u.avatar}${u.name}`).join(', ')}
                {notWritten.length > 6 && ` +${notWritten.length - 6}`}
              </div>
            )}
          </div>
          <button className="btn reveal-btn" disabled={counting} onClick={() => host({ t: 'host.phase', phase: 'revealed' })} data-testid="reveal-btn">
            {counting ? 'กำลังนับ…' : room.everRevealed ? 'REVEAL อีกครั้ง' : 'REVEAL'}
          </button>
        </>
      )}

      {room.phase === 'revealed' && (
        <div className="hp-row">
          <button className="btn" onClick={() => host({ t: 'host.phase', phase: 'writing' })} title="ให้ทุกคนเพิ่มโน๊ตได้อีก (โน๊ตใหม่จะเป็น public)">
            <LockOpen size={16} strokeWidth={2.25} aria-hidden /> Unlock
          </button>
          <button className="btn primary" onClick={() => host({ t: 'host.phase', phase: 'voting' })} data-testid="start-voting">
            🗳️ เริ่มโหวต
          </button>
        </div>
      )}
      {room.phase === 'voting' && (
        <div className="hp-row">
          <button className="btn" onClick={() => host({ t: 'host.phase', phase: 'revealed' })}>
            ← ปิดโหวต
          </button>
          <button className="btn" onClick={() => host({ t: 'host.sort' })}>
            ↕️ Sort by votes
          </button>
          <button className="btn primary" onClick={() => host({ t: 'host.phase', phase: 'done' })}>
            ✅ Finish
          </button>
        </div>
      )}
      {room.phase === 'done' && (
        <div className="hp-row">
          <button className="btn" onClick={() => host({ t: 'host.phase', phase: 'voting' })}>
            ← เปิดโหวตต่อ
          </button>
          <button className="btn" onClick={() => host({ t: 'host.sort' })}>
            ↕️ Sort by votes
          </button>
        </div>
      )}

      <div className="hp-section">
        <div className="hp-label">
          🧩 เกมปริศนา
          {game ? `  ${game.stage === 'lobby' ? 'กำลังโหวตเลือกเกม' : game.stage === 'playing' ? 'กำลังเล่น' : 'ปลดล็อกแล้ว'}` : '  ช่วยกันไขหลัง retro'}
        </div>
        <div className="hp-row">
          {game ? (
            <>
              {game.stage !== 'lobby' && (
                <button className="btn small" onClick={() => host({ t: 'host.game', op: 'open' })}>
                  🔁 เลือกเกมใหม่
                </button>
              )}
              <button className="btn small" onClick={() => host({ t: 'host.game', op: 'close' })} data-testid="hp-game-close">
                ✕ ปิดเกม
              </button>
            </>
          ) : (
            <button className="btn primary" onClick={() => host({ t: 'host.game', op: 'open' })} data-testid="game-open">
              <Puzzle size={17} strokeWidth={2.25} aria-hidden /> เริ่มเกม
            </button>
          )}
        </div>
      </div>

      {room.phase !== 'writing' && (
        <div className="hp-section" onPointerEnter={prefetchPicker}>
          <div className="hp-label">
            🎲 สุ่มคนพูด  พูดแล้ว {spoken.length} / {eligible.length} คน
          </div>
          <div className="hp-row">
            <select value={picker} onChange={(e) => setPicker(e.target.value as PickerStyle)}>
              {PICKERS.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <button className="btn primary" onClick={() => host({ t: 'host.pick', style: picker })} disabled={!!room.pick || !!game} title={game ? 'ปิดเกมปริศนาก่อนถึงจะสุ่มคนพูดได้' : undefined} data-testid="spin">
              Spin!
            </button>
            {spoken.length > 0 && (
              <button className="btn small" title="เริ่มนับใหม่" onClick={() => host({ t: 'host.pickReset' })}>
                ↺
              </button>
            )}
          </div>
          <div className="spoken-faces">
            {eligible.map((u) => (
              <span key={u.id} className={`face tiny ${spoken.includes(u.id) ? 'done' : ''}`} title={u.name}>
                {u.avatar}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="hp-section">
        <div className="hp-label">⏱ Timer</div>
        <div className="hp-row">
          {[3, 5, 10].map((m) => (
            <button key={m} className="btn small" onClick={() => host({ t: 'host.timer', seconds: m * 60 })}>
              {m} นาที
            </button>
          ))}
          <input className="mini-input" placeholder="นาที" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ''))} />
          <button className="btn small" disabled={!Number(custom)} onClick={() => host({ t: 'host.timer', seconds: Math.round(Number(custom) * 60) })}>
            ▶
          </button>
          {room.timer.endsAt && (
            <button className="btn small" onClick={() => host({ t: 'host.timer', seconds: null })}>
              ■
            </button>
          )}
        </div>
      </div>

      <button className="btn wide-btn" onClick={() => host({ t: 'host.summon', ...viewCenter() })} title="ดึงจอทุกคนมาที่จุดที่คุณมองอยู่">
        📍 Summon ทุกคนมาที่นี่
      </button>

      {settings && <SettingsDialog onClose={() => setSettings(false)} />}
    </div>
  );
}
