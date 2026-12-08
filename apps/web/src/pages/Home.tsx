import { useState } from 'react';
import { TEMPLATES, THEMES, suggestTheme, type TemplateId, type ThemeId } from '@retro/shared';
import { createRoom } from '../lib/api.ts';
import { hostKeys } from '../lib/identity.ts';
import { navigate } from '../lib/router.ts';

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
    <div className="page">
      <form className="card home" onSubmit={submit}>
        <div className="brand">
          <span className="brand-emoji">🎴</span>
          <div>
            <h1>Retro Room</h1>
            <p className="muted">รีโทรแบบ real-time · เขียนลับ แล้วเปิดพร้อมกัน</p>
          </div>
        </div>

        <ul className="features">
          <li>🙈 เขียนลับ ไม่มีใครเห็นจนกว่าจะ Reveal</li>
          <li>🖱️ เห็น cursor ทุกคนสด ๆ บนบอร์ด</li>
          <li>🎁 สุ่มคนพูดด้วยกล่องของขวัญ / รูบิก 3D</li>
          <li>🗳️ โหวต จับเวลา แล้ว export เป็น Markdown หรือ PNG</li>
        </ul>

        <label className="field">
          <span>ชื่อห้อง</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="เช่น Sprint 42 Retro" maxLength={60} autoFocus />
        </label>

        <div className="field">
          <span>Template</span>
          <div className="template-grid">
            {TEMPLATES.map((t) => (
              <button type="button" key={t.id} className={`template ${t.id === template ? 'selected' : ''}`} onClick={() => setTemplate(t.id)}>
                <div className="template-name">{t.name}</div>
                <div className="template-cols">{t.columns.length ? t.columns.map((c) => c.emoji).join(' ') : '⬜'}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>ธีม</span>
          <div className="chips">
            {THEMES.map((t) => (
              <button type="button" key={t.id} className={`chip ${t.id === theme ? 'selected' : ''}`} onClick={() => setTheme(t.id)}>
                {t.emoji} {t.name}
                {t.id === suggested && <span className="chip-badge">แนะนำช่วงนี้</span>}
              </button>
            ))}
          </div>
        </div>

        {error && <div className="error">{error}</div>}
        <button className="btn primary big" disabled={busy}>
          {busy ? 'กำลังสร้าง…' : 'สร้างห้อง ✨'}
        </button>
      </form>
    </div>
  );
}
