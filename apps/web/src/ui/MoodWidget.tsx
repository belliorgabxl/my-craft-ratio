import { useState } from 'react';
import type { Mood } from '@retro/shared';
import { useRoom } from '../room/RoomProvider.tsx';
import { useRoomStore } from '../room/store.ts';

const MOODS: Array<[Mood, string, string]> = [
  ['sunny', '☀️', 'สดใส'],
  ['cloudy', '⛅', 'เฉยๆ'],
  ['rainy', '🌧️', 'เหนื่อย'],
  ['stormy', '⛈️', 'พายุเข้า'],
];

/** Mood check-in (Tier B): ทุกคนเลือกสภาพอากาศอารมณ์ แสดงเป็นกราฟแท่งเล็ก */
const NO_MOODS: Record<string, Mood> = {};

export function MoodWidget() {
  const moods = useRoomStore((s) => s.room?.moods ?? NO_MOODS);
  const youId = useRoomStore((s) => s.you?.id ?? '');
  const api = useRoom();
  const mine = moods[youId];
  const [open, setOpen] = useState(!mine);
  const counts = MOODS.map(([m]) => Object.values(moods).filter((v) => v === m).length);
  const max = Math.max(1, ...counts);
  const total = counts.reduce((a, b) => a + b, 0);

  if (!open)
    return (
      <button className="mood-chip" onClick={() => setOpen(true)} title="Mood check-in">
        {mine ? MOODS.find(([m]) => m === mine)![1] : '🌤️'} {total}
      </button>
    );

  return (
    <div className="mood" onPointerDown={(e) => e.stopPropagation()}>
      <div className="mood-head">
        <strong>วันนี้รู้สึกยังไง?</strong>
        <button className="icon-btn" onClick={() => setOpen(false)} aria-label="ย่อ">
          –
        </button>
      </div>
      <div className="mood-row">
        {MOODS.map(([m, e, label], i) => (
          <button
            key={m}
            className={`mood-btn ${mine === m ? 'on' : ''}`}
            onClick={() => {
              api.mood(m);
              setTimeout(() => setOpen(false), 900);
            }}
            title={label}
          >
            <span className="mood-bar" style={{ height: `${(counts[i]! / max) * 36}px` }} />
            <span className="mood-emoji">{e}</span>
            <span className="mood-count">{counts[i]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
