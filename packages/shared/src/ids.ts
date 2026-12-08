// shared ไม่มี lib DOM/Workers — ประกาศเฉพาะส่วนที่ใช้ (มีจริงทั้ง browser และ Worker)
declare const crypto: { getRandomValues<T extends Uint8Array>(array: T): T };

const ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_-';

/** id แบบ url-safe จาก crypto.getRandomValues (ใช้ได้ทั้ง browser และ Worker) */
export function randomId(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i]! & 63];
  return out;
}
