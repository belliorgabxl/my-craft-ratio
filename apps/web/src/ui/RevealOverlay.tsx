import { useEffect, useRef } from 'react';
import { celebrate, prefetchCelebrate } from '../fx/celebrate.ts';
import { playSound } from '../fx/sound.ts';
import { THEME_FX } from '../fx/themes.ts';
import { useServerNow } from '../lib/useNow.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, useRoomStore } from '../room/store.ts';
import { isLite } from '../room/ui.ts';

/** Reveal show: นับถอยหลัง 3-2-1 กลางจอ → การ์ดพลิกเป็นคลื่น → effect ตามธีม */
export function RevealOverlay() {
  const revealAt = useRoomStore((s) => s.room?.revealAt ?? null);
  const theme = useRoomStore((s) => s.room?.theme ?? 'everyday');
  const now = useServerNow(!!revealAt, 50);
  const { connection } = useRoom();
  const lastN = useRef(0);

  useEffect(() => {
    if (revealAt) prefetchCelebrate();
  }, [revealAt]);

  useEffect(
    () =>
      connection.on('reveal', () => {
        const fx = THEME_FX[getRoom().room?.theme ?? 'everyday'];
        playSound('tada');
        setTimeout(() => playSound('flip'), 150);
        if (!isLite()) void celebrate(fx.revealEffect, fx.confettiColors);
      }),
    [connection],
  );

  const n = revealAt ? Math.ceil((revealAt - now) / 1000) : 0;
  useEffect(() => {
    if (n > 0 && n !== lastN.current) playSound('tick');
    lastN.current = n;
  }, [n]);

  if (!revealAt || n <= 0) return null;
  return (
    <div className="reveal-overlay" data-testid="reveal-countdown">
      <div className="reveal-title">{THEME_FX[theme].countdownTitle}</div>
      <div key={n} className="reveal-number">
        {n}
      </div>
    </div>
  );
}
