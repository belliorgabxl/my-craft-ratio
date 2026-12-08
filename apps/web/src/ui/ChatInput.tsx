import { useEffect, useState } from 'react';
import { CHAT_LIFE_MS, CHAT_MAX } from '@retro/shared';
import { pointer } from '../board/pointer.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { setUi, useUi } from '../room/ui.ts';

/** กด / → พิมพ์ข้อความสั้นที่ลอยข้าง cursor (แบบ Figma) */
export function ChatInput() {
  const open = useUi((s) => s.chatOpen);
  const api = useRoom();
  const [text, setText] = useState('');
  const [mine, setMine] = useState<{ text: string; x: number; y: number } | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (open) setPos({ x: pointer.sx, y: pointer.sy });
  }, [open]);

  useEffect(() => {
    if (!mine) return;
    const t = setTimeout(() => setMine(null), CHAT_LIFE_MS);
    return () => clearTimeout(t);
  }, [mine]);

  return (
    <>
      {open && (
        <input
          className="chat-input"
          style={{ left: pos.x + 18, top: pos.y + 18 }}
          autoFocus
          maxLength={CHAT_MAX}
          value={text}
          placeholder="พิมพ์แล้วกด Enter"
          onChange={(e) => setText(e.target.value)}
          onBlur={() => setUi({ chatOpen: false })}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') setUi({ chatOpen: false });
            if (e.key === 'Enter' && text.trim()) {
              api.chat(text.trim());
              setMine({ text: text.trim(), ...pos });
              setText('');
              setUi({ chatOpen: false });
            }
          }}
        />
      )}
      {mine && (
        <div className="cursor-chat own" style={{ left: mine.x + 18, top: mine.y + 18 }}>
          {mine.text}
        </div>
      )}
    </>
  );
}
