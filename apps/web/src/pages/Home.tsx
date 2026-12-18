import { useState } from 'react';
import { ArrowRight, EyeOff, Gift, MousePointer2, Vote } from 'lucide-react';
import { TEMPLATES, THEMES, suggestTheme, type TemplateId, type ThemeId } from '@retro/shared';
import { createRoom } from '../lib/api.ts';
import { hostKeys } from '../lib/identity.ts';
import { navigate } from '../lib/router.ts';
import { SciFiShell } from './SciFiShell.tsx';

const FEATURES = [
  // { icon: EyeOff, text: 'เขียนลับ ไม่มีใครเห็นจนกว่าจะ Reveal' },
  // { icon: MousePointer2, text: 'เห็น cursor ทุกคนสดๆ บนบอร์ด' },
  // { icon: Gift, text: 'สุ่มคนพูดด้วยกล่องของขวัญ / รูบิก 3D' },
  // { icon: Vote, text: 'โหวต จับเวลา แล้ว export เป็น Markdown หรือ PNG' },
];

export function Home() {
  const suggested = suggestTheme(new Date());
  const [title, setTitle] = useState('');
  const [template, setTemplate] = useState<TemplateId>(suggested === 'year-end' ? 'year-end' : 'went-well');
  const [theme, setTheme] = useState<ThemeId>(suggested);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { roomId, hostKey } = await createRoom({ title: title.trim(), template, theme });
      hostKeys.set(roomId, hostKey);
      navigate(`/r/${roomId}${window.location.search}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <SciFiShell
      hero={
        <>
          {/* <div className="hx-eyebrow">
            <span className="hx-live" /> REAL-TIME RETRO BOARD
          </div> */}
          {/* <p className="hx-tagline">รีโทรแบบ real-time เขียนลับ แล้วเปิดพร้อมกัน</p> */}
          {/* <ul className="hx-features">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text}>
                <span className="hx-feat-icon">
                  <Icon size={16} strokeWidth={2} aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul> */}
        </>
      }
    >
        <form className="hx-panel" onSubmit={submit}>
          <div className="hx-panel-head">
            {/* <span className="hx-mono">// NEW SESSION</span> */}
            <h2>สร้างห้องใหม่</h2>
          </div>

          <label className="hx-field">
            <span className="hx-label">ชื่อห้อง</span>
            <input className="hx-input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น Sprint 42 Retro" maxLength={60} autoFocus />
          </label>

          <div className="hx-field">
            <span className="hx-label">Template</span>
            <div className="hx-templates">
              {TEMPLATES.map((t) => (
                <button type="button" key={t.id} className={`hx-template ${t.id === template ? 'on' : ''}`} aria-pressed={t.id === template} onClick={() => setTemplate(t.id)}>
                  <span className="hx-template-name">{t.name}</span>
                  <span className="hx-template-cols">{t.columns.length ? t.columns.map((c) => c.emoji).join(' ') : '⬜'}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="hx-field">
            <span className="hx-label">ธีม</span>
            <div className="hx-chips">
              {THEMES.map((t) => (
                <button type="button" key={t.id} className={`hx-chip ${t.id === theme ? 'on' : ''}`} aria-pressed={t.id === theme} onClick={() => setTheme(t.id)}>
                  {t.emoji} {t.name}
                  {t.id === suggested && <span className="hx-badge">แนะนำ</span>}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="hx-error">{error}</div>}
          <button className="hx-submit" disabled={busy}>
            {busy ? 'กำลังสร้าง…' : 'สร้างห้อง'}
            {!busy && <ArrowRight size={18} strokeWidth={2.25} aria-hidden />}
          </button>
        </form>
    </SciFiShell>
  );
}
