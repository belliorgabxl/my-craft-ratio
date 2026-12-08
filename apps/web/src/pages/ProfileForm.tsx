import { useState } from 'react';
import { AVATARS, NAME_MAX, USER_COLORS, type UserProfile } from '@retro/shared';

export function ProfileForm(props: {
  initial: UserProfile;
  submitLabel: string;
  onSubmit: (p: UserProfile) => void;
  onCancel?: () => void;
}) {
  const [name, setName] = useState(props.initial.name);
  const [color, setColor] = useState(props.initial.color);
  const [avatar, setAvatar] = useState(props.initial.avatar);
  const trimmed = name.trim();

  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed) props.onSubmit({ name: trimmed, color, avatar });
      }}
    >
      <div className="profile-preview">
        <span className="cursor-label static" style={{ background: color }}>
          {avatar} {trimmed || 'ชื่อของคุณ'}
        </span>
      </div>
      <label className="field">
        <span>ชื่อที่จะแสดง</span>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={NAME_MAX} placeholder="เช่น มิ้นท์" autoFocus />
      </label>
      <div className="field">
        <span>สี</span>
        <div className="swatches">
          {USER_COLORS.map((c) => (
            <button type="button" key={c} aria-label={c} className={`swatch ${c === color ? 'selected' : ''}`} style={{ background: c }} onClick={() => setColor(c)} />
          ))}
        </div>
      </div>
      <div className="field">
        <span>Avatar</span>
        <div className="avatars">
          {AVATARS.map((a) => (
            <button type="button" key={a} className={`avatar-btn ${a === avatar ? 'selected' : ''}`} onClick={() => setAvatar(a)}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="row end">
        {props.onCancel && (
          <button type="button" className="btn" onClick={props.onCancel}>
            ยกเลิก
          </button>
        )}
        <button className="btn primary" disabled={!trimmed}>
          {props.submitLabel}
        </button>
      </div>
    </form>
  );
}
