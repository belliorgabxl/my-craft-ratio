import { useEffect, useRef } from 'react';
import { useServerNow } from '../lib/useNow.ts';
import { playSound } from '../fx/sound.ts';
import { useRoomStore } from '../room/store.ts';

const R = 15;
const C = 2 * Math.PI * R;
const fmt = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** วงแหวนนับถอยหลังจาก endsAt ของ server (ไม่นับในเครื่อง) — 10 วิสุดท้ายเต้นเป็นจังหวะ */
export function TimerRing({ big = false }: { big?: boolean }) {
  const timer = useRoomStore((s) => s.room?.timer);
  const active = !!timer?.endsAt;
  const now = useServerNow(active);
  const rang = useRef<number | null>(null);

  const left = timer?.endsAt ? timer.endsAt - now : 0;
  const total = Math.max(1, (timer?.total ?? 1) * 1000);
  const frac = Math.min(1, Math.max(0, left / total));
  const ending = active && left > 0 && left <= 10_000;
  const over = active && left <= 0;

  useEffect(() => {
    if (over && rang.current !== timer?.endsAt) {
      rang.current = timer?.endsAt ?? null;
      if (!big) playSound('ding');
    }
  }, [over, timer?.endsAt, big]);

  if (!active || !timer?.endsAt) return null;
  // timer ของ speaker picker เริ่มนับหลังแอนิเมชันจบ
  if (left > total) return null;
  return (
    <div className={`timer ${ending ? 'ending' : ''} ${over ? 'over' : ''} ${big ? 'big' : ''}`} title="Timer">
      <svg viewBox="0 0 36 36" width={big ? 64 : 34} height={big ? 64 : 34}>
        <circle cx="18" cy="18" r={R} className="timer-track" />
        <circle cx="18" cy="18" r={R} className="timer-fill" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 18 18)" />
      </svg>
      <span className="timer-text">{over ? 'หมดเวลา!' : fmt(left)}</span>
    </div>
  );
}
