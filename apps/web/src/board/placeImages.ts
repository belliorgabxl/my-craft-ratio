import { IMAGE_KEY, checkSticker } from '@retro/shared';
import { ImageError, isAcceptedImage } from '../lib/images.ts';
import type { RoomApi } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost } from '../room/store.ts';
import { reasonText, toast } from '../room/ui.ts';
import { screenToBoard } from './camera.ts';

const MAX_PER_DROP = 10;

/** จุดกลางจอ (board coords) */
export const viewCenterPoint = () => screenToBoard(window.innerWidth / 2, window.innerHeight / 2);

/** อัปโหลดรูปแล้วแปะลงบอร์ดที่ (x, y) — ใช้กับปุ่มอัปโหลด, ลากไฟล์มาวาง, Ctrl+V */
export async function placeImages(api: RoomApi, files: Blob[], at: { x: number; y: number }): Promise<void> {
  const s = getRoom();
  if (!s.room || !s.you) return;
  const actor = { userId: s.you.id, isHost: selectIsHost(s), phase: s.room.phase, everRevealed: s.room.everRevealed, settings: s.room.settings };
  const reason = checkSticker('sticker.add', actor, null);
  if (reason) return toast(reason === 'locked' ? '🔒 บอร์ดถูกล็อกอยู่ — แปะรูปไม่ได้' : reasonText(reason));

  const images = files.filter(isAcceptedImage).slice(0, MAX_PER_DROP);
  if (!images.length) return toast('รองรับเฉพาะไฟล์รูป PNG, JPG, GIF, WebP');
  toast(images.length > 1 ? `📷 กำลังอัปโหลด ${images.length} รูป…` : '📷 กำลังอัปโหลดรูป…', 1800);
  await Promise.all(
    images.map(async (file, i) => {
      try {
        const img = await api.uploadImage(file);
        api.addSticker(IMAGE_KEY, at.x + i * 36, at.y + i * 36, { img });
      } catch (e) {
        toast(e instanceof ImageError ? e.message : 'อัปโหลดรูปไม่สำเร็จ');
      }
    }),
  );
}
