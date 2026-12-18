import { DEFAULT_NOTE_COLOR, NOTE_PALETTES, type ThemeId } from '@retro/shared';

/** สีโน๊ตใหม่: สีล่าสุดที่ผู้ใช้เลือก (ถ้ามีในธีมนี้) ไม่งั้นใช้สีฟ้าเริ่มต้นของธีม */
export function newNoteColor(theme: ThemeId = 'everyday'): string {
  const picked = localStorage.getItem('retro:noteColor');
  return picked && NOTE_PALETTES[theme].includes(picked) ? picked : DEFAULT_NOTE_COLOR[theme];
}
