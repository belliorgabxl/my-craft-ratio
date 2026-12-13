import { lazy, Suspense } from 'react';
import { useRoomStore } from '../room/store.ts';

const GameOverlay = lazy(() => import('./GameOverlay.tsx'));

/** อยู่ใน bundle แรก (เล็กมาก) — โหลดหน้าเกมจริงเมื่อ host เปิดเกม */
export function GameHost() {
  const open = useRoomStore((s) => !!s.game);
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <GameOverlay />
    </Suspense>
  );
}
