import { useEffect, useState } from 'react';
import { hostKeys } from '../lib/identity.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';

export function InvitePopover({ onClose }: { onClose: () => void }) {
  const { roomId } = useRoom();
  const isHost = useRoomStore(selectIsHost);
  const guestLink = `${window.location.origin}/r/${roomId}`;
  const hostKey = hostKeys.get(roomId);
  const hostLink = hostKey ? `${guestLink}?k=${hostKey}` : null;
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    // โหลด QR library เฉพาะตอนเปิด popover (ไม่อยู่ใน bundle แรก)
    import('qrcode-generator').then(({ default: qrcode }) => {
      const q = qrcode(0, 'M');
      q.addData(guestLink);
      q.make();
      if (alive) setQr(q.createDataURL(6, 2));
    });
    return () => {
      alive = false;
    };
  }, [guestLink]);

  return (
    <div className="popover invite" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="popover-head">
        <strong>ชวนเพื่อนเข้าห้อง</strong>
        <button className="icon-btn" onClick={onClose} aria-label="ปิด">
          ✕
        </button>
      </div>
      <CopyRow label="ลิงก์สำหรับทีม" value={guestLink} />
      <div className="qr">{qr ? <img src={qr} alt="QR code ลิงก์ห้อง" /> : <div className="qr-placeholder" />}</div>
      {isHost && hostLink && (
        <details className="host-link">
          <summary>🔑 ลิงก์ host (เปิดบนเครื่องอื่นของคุณ — ห้ามแชร์)</summary>
          <CopyRow label="" value={hostLink} />
        </details>
      )}
    </div>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-row">
      {label && <span className="muted small">{label}</span>}
      <div className="row">
        <input readOnly value={value} onFocus={(e) => e.currentTarget.select()} />
        <button
          className="btn"
          onClick={async () => {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? 'คัดลอกแล้ว ✓' : 'Copy'}
        </button>
      </div>
    </div>
  );
}
