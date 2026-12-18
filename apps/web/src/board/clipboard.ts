import { NOTE_H, NOTE_W, type ElementExtra } from '@retro/shared';
import type { RoomApi } from '../room/RoomProvider.tsx';
import { getRoom, selectPhase } from '../room/store.ts';
import { setUi, toast, ui } from '../room/ui.ts';
import { pointer } from './pointer.ts';

/**
 * คัดลอก / วาง ของบนบอร์ด (Ctrl+C / Ctrl+V)
 * ข้อมูลเก็บในหน่วยความจำของแท็บ  ส่วน clipboard ของระบบใส่แค่ตัวระบุ (MIME เฉพาะ)
 * เพื่อให้ "ก๊อปอะไรล่าสุด ได้อันนั้น": ถ้าไปก๊อปรูป/ข้อความจากที่อื่นมาทีหลัง ตัวระบุจะหายเอง
 */
export const CLIP_MIME = 'application/x-retro-element';

type Clip =
  | { kind: 'note'; x: number; y: number; color: string; text: string }
  | ({ kind: 'sticker'; key: string; x: number; y: number; scale: number; rotation: number } & ElementExtra);

let clip: { token: string; item: Clip; pastes: number } | null = null;

/** คัดลอกสิ่งที่เลือกอยู่  คืน token ไว้ใส่ใน clipboard ของระบบ (null = ไม่มีอะไรให้ก๊อป) */
export function copySelection(): string | null {
  const sel = ui().selected;
  if (!sel) return null;
  const s = getRoom();
  let item: Clip | null = null;
  if (sel.kind === 'note') {
    const n = s.notes[sel.id];
    if (n && !n.hidden) item = { kind: 'note', x: n.x, y: n.y, color: n.color, text: n.text };
  } else {
    const st = s.stickers[sel.id];
    if (st) {
      const { key, x, y, scale, rotation, text, color, img } = st;
      item = { kind: 'sticker', key, x, y, scale, rotation, text, color, img };
    }
  }
  if (!item) return null;
  clip = { token: Math.random().toString(36).slice(2), item, pastes: 0 };
  toast('📋 คัดลอกแล้ว  กด Ctrl+V เพื่อวาง');
  return clip.token;
}

/** วางของที่ก๊อปไว้: ที่ตำแหน่ง cursor ถ้าอยู่บนบอร์ด ไม่งั้นเยื้องจากของเดิมทีละนิด */
export function pasteClip(api: RoomApi, token: string | null): boolean {
  if (!clip || (token !== null && token !== clip.token)) return false;
  if (selectPhase(getRoom()) !== 'writing') {
    toast('🔒 บอร์ดถูกล็อกอยู่  วางไม่ได้');
    return true;
  }
  const { item } = clip;
  clip.pastes++;
  const off = 28 * clip.pastes;
  if (item.kind === 'note') {
    const x = pointer.inside ? pointer.x - NOTE_W / 2 : item.x + off;
    const y = pointer.inside ? pointer.y - NOTE_H / 2 : item.y + off;
    const id = api.createNote(x, y, item.color);
    if (item.text) api.setNoteText(id, item.text);
    setUi({ selected: { kind: 'note', id } });
  } else {
    const { key, scale, rotation, text, color, img } = item;
    const x = pointer.inside ? pointer.x : item.x + off;
    const y = pointer.inside ? pointer.y : item.y + off;
    const id = api.addSticker(key, x, y, { text, color, img }, { scale, rotation });
    if (id) setUi({ selected: { kind: 'sticker', id } });
  }
  return true;
}
