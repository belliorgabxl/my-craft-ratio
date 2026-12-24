import { useMemo, useState } from 'react';
import { download, toMarkdown, toPng } from '../fx/export.ts';
import { getRoom, useRoomStore } from '../room/store.ts';

export function ExportDialog({ onClose }: { onClose: () => void }) {
  const room = useRoomStore((s) => s.room!);
  const notes = useRoomStore((s) => s.notes);
  const users = useRoomStore((s) => s.users);
  const md = useMemo(() => toMarkdown(room, Object.values(notes), users), [room, notes, users]);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const slug = room.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'retro';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal wide" onClick={(e) => e.stopPropagation()}>
        <h2>Export Retro Summary</h2>
        <textarea className="export-md" readOnly value={md} />
        <div className="row end">
          <button className="btn" onClick={onClose}>
            ปิด
          </button>
          <button className="btn" onClick={() => download(new Blob([md], { type: 'text/markdown' }), `${slug}.md`)}>
            ⬇️ .md
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const s = getRoom();
              try {
                download(await toPng(s.room!, Object.values(s.notes), Object.values(s.stickers), s.users), `${slug}.png`);
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? 'กำลังสร้าง…' : '🖼️ PNG'}
          </button>
          <button
            className="btn primary"
            onClick={async () => {
              await navigator.clipboard.writeText(md);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
          >
            {copied ? 'คัดลอกแล้ว ✓' : '📋 Copy Markdown'}
          </button>
        </div>
      </div>
    </div>
  );
}
