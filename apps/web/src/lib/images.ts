import { IMAGE_BOARD_SIZE, IMAGE_MAX_DIM, MAX_IMAGE_BYTES, type StickerImage } from '@retro/shared';
import type { Identity } from './identity.ts';

export const imageUrl = (roomId: string, id: string) => `/api/rooms/${roomId}/images/${id}`;

/** ขนาดบนบอร์ดที่ scale = 1 (ด้านยาว = IMAGE_BOARD_SIZE) */
export function imageBoardSize(img: Pick<StickerImage, 'w' | 'h'>): { w: number; h: number } {
  const k = IMAGE_BOARD_SIZE / Math.max(img.w, img.h, 1);
  return { w: Math.max(24, Math.round(img.w * k)), h: Math.max(24, Math.round(img.h * k)) };
}

export class ImageError extends Error {}

const ACCEPTED = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp', 'image/avif'];
export const isAcceptedImage = (f: Blob) => ACCEPTED.includes(f.type);

const toBlob = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob | null>((resolve) => c.toBlob(resolve, type, q));

/**
 * ย่อรูปในเครื่องก่อนอัปโหลด (ด้านยาว ≤ IMAGE_MAX_DIM, WebP) — ไฟล์เล็ก บอร์ดโหลดเร็ว
 * GIF ที่ไม่ใหญ่เกินส่งไฟล์เดิมเพื่อให้ยังขยับได้
 */
export async function prepareImage(file: Blob): Promise<{ blob: Blob; w: number; h: number }> {
  if (!isAcceptedImage(file)) throw new ImageError('รองรับเฉพาะไฟล์ PNG, JPG, GIF, WebP');
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw new ImageError('เปิดไฟล์รูปนี้ไม่ได้');
  const w0 = bmp.width;
  const h0 = bmp.height;
  if (file.type === 'image/gif' && file.size <= MAX_IMAGE_BYTES) {
    bmp.close();
    return { blob: file, w: w0, h: h0 };
  }
  let k = Math.min(1, IMAGE_MAX_DIM / Math.max(w0, h0));
  for (let attempt = 0; attempt < 5; attempt++, k *= 0.75) {
    const w = Math.max(1, Math.round(w0 * k));
    const h = Math.max(1, Math.round(h0 * k));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bmp, 0, 0, w, h);
    let blob = await toBlob(canvas, 'image/webp', 0.86);
    // เบราว์เซอร์ที่เข้ารหัส WebP ไม่ได้จะคืน PNG มาแทน → ใช้ JPEG (ต้องมีพื้นขาวเพราะ JPEG ไม่มีความโปร่งใส)
    if (blob?.type !== 'image/webp') {
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      blob = await toBlob(canvas, 'image/jpeg', 0.86);
    }
    if (blob && blob.size <= MAX_IMAGE_BYTES) {
      bmp.close();
      return { blob, w, h };
    }
  }
  bmp.close();
  throw new ImageError('รูปใหญ่เกินไป');
}

const UPLOAD_ERRORS: Record<string, string> = {
  'too-large': 'รูปใหญ่เกินไป (สูงสุด 1.5 MB หลังย่อ)',
  unsupported: 'รองรับเฉพาะไฟล์ PNG, JPG, GIF, WebP',
  limit: 'อัปโหลดรูปครบจำนวนสูงสุดของห้องแล้ว — ลบรูปเก่าบนบอร์ดก่อน',
  locked: '🔒 บอร์ดถูกล็อกอยู่ — แปะรูปไม่ได้',
  'stickers-disabled': 'host ปิดการแปะสติ๊กเกอร์/รูปไว้',
  forbidden: 'ยังไม่ได้เข้าห้อง ลองรีเฟรชหน้า',
};

export async function uploadImage(roomId: string, identity: Pick<Identity, 'userId' | 'userSecret'>, file: Blob): Promise<StickerImage> {
  const { blob, w, h } = await prepareImage(file);
  const res = await fetch(`/api/rooms/${roomId}/images`, {
    method: 'POST',
    headers: { 'content-type': blob.type, 'x-user-id': identity.userId, 'x-user-secret': identity.userSecret },
    body: blob,
  }).catch(() => null);
  if (!res) throw new ImageError('อัปโหลดไม่สำเร็จ — เช็กอินเทอร์เน็ตแล้วลองใหม่');
  const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!res.ok || !body.id) throw new ImageError(UPLOAD_ERRORS[body.error ?? ''] ?? `อัปโหลดไม่สำเร็จ (${res.status})`);
  return { id: body.id, w, h };
}
