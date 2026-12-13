import { IMAGE_CHUNK_BYTES } from '@retro/shared';

/** ชนิดรูปที่รับ — ไม่รับ SVG (มีสคริปต์ได้) */
export type ImageType = 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';

/** ตรวจชนิดจาก magic bytes จริง ไม่เชื่อ content-type ที่ client ส่งมา */
export function sniffImageType(b: Uint8Array): ImageType | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((v, k) => b[i + k] === v);
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

/** ข้อมูลรูปใน storage (`img:{id}`) — ตัวไฟล์แบ่งเป็นชิ้น `imgc:{id}:{i}` */
export interface StoredImage {
  id: string;
  ownerId: string;
  type: ImageType;
  size: number;
  chunks: number;
  createdAt: number;
}

export const imageKey = (id: string) => `img:${id}`;
export const chunkKey = (id: string, i: number) => `imgc:${id}:${i}`;
export const chunkKeys = (img: Pick<StoredImage, 'id' | 'chunks'>) => Array.from({ length: img.chunks }, (_, i) => chunkKey(img.id, i));

export function splitChunks(bytes: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  for (let i = 0; i < bytes.length; i += IMAGE_CHUNK_BYTES) out.push(bytes.slice(i, i + IMAGE_CHUNK_BYTES));
  return out;
}

export function joinChunks(parts: Uint8Array[], size: number): Uint8Array {
  const out = new Uint8Array(size);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}
