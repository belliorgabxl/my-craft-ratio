import { selectIsHost, selectVotesLeft, useRoomStore } from '../room/store.ts';

/** แถบบางๆ ใต้ top bar บอกสถานะล็อก / โหวต */
export function StatusBar() {
  const phase = useRoomStore((s) => s.room?.phase);
  const votesLeft = useRoomStore(selectVotesLeft);
  const isHost = useRoomStore(selectIsHost);
  if (!phase || phase === 'writing') return null;
  const text =
    phase === 'voting'
      ? `🗳️ ช่วงโหวต — กดการ์ดเพื่อให้แต้ม กดซ้ำเพื่อถอน · เหลือ ${votesLeft} แต้ม`
      : phase === 'done'
        ? '✅ จบรีโทรแล้ว — Export สรุปได้ที่ปุ่มด้านบน'
        : `🔒 Host ล็อกบอร์ดแล้ว${isHost ? ' (คุณยังจัดเรียงการ์ดได้)' : ''}`;
  return <div className={`status-bar phase-${phase}`}>{text}</div>;
}
