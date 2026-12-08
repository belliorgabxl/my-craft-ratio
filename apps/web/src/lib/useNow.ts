import { useEffect, useState } from 'react';
import { useRoom } from '../room/RoomProvider.tsx';

/** เวลาของ server ที่อัปเดตทุก intervalMs (ใช้กับ timer / countdown) — active=false หยุดนับ */
export function useServerNow(active: boolean, intervalMs = 250): number {
  const { connection } = useRoom();
  const [now, setNow] = useState(() => connection.serverNow());
  useEffect(() => {
    if (!active) return;
    setNow(connection.serverNow());
    const t = setInterval(() => setNow(connection.serverNow()), intervalMs);
    return () => clearInterval(t);
  }, [active, intervalMs, connection]);
  return now;
}
