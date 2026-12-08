import { lazy, Suspense, useEffect } from 'react';
import { useRoomStore } from '../room/store.ts';
import { prefetchPicker } from './prefetch.ts';

const PickerOverlay = lazy(() => import('./PickerOverlay.tsx'));

/** อยู่ใน bundle แรก (เล็กมาก) — โหลด overlay จริงเมื่อมี pick.start */
export function PickerHost() {
  const pick = useRoomStore((s) => s.room?.pick ?? null);
  const phase = useRoomStore((s) => s.room?.phase);
  useEffect(() => {
    if (phase && phase !== 'writing') prefetchPicker();
  }, [phase]);
  if (!pick) return null;
  return (
    <Suspense fallback={<div className="picker-overlay" />}>
      <PickerOverlay key={`${pick.seed}-${pick.startAt}`} pick={pick} />
    </Suspense>
  );
}
