/** ค่าคงที่ด้านประสิทธิภาพ/ขีดจำกัดทั้งหมดอยู่ที่นี่ที่เดียว (BRIEF §14) */

// --- Cursor ---
export const CURSOR_HZ = 20;
export const CURSOR_HZ_LITE = 10;
/** server รวบ cursor เป็น batch ทุก TICK_MS */
export const TICK_MS = 50;
export const CURSOR_LABEL_FADE_MS = 3_000;
export const CURSOR_HIDE_MS = 10_000;
/** เกินจำนวนนี้ วาดเฉพาะ cursor ที่อยู่ใน viewport */
export const CURSOR_CULL_THRESHOLD = 30;
/** ค่าคงที่เวลา (ms) ของการ smooth cursor ฝั่ง client */
export const CURSOR_SMOOTHING_MS = 55;

// --- ข้อความ / ขนาด ---
export const MAX_MESSAGE_BYTES = 4_096;
export const NAME_MAX = 24;
export const TITLE_MAX = 60;
export const NOTE_TEXT_MAX = 500;
export const CHAT_MAX = 80;
/** board coordinates ถูกจำกัดในกรอบนี้ กันค่าเพี้ยน */
export const BOARD_LIMIT = 100_000;

// --- ห้อง ---
export const MAX_USERS_DEFAULT = 150;
export const MAX_NOTES_PER_USER = 50;
export const MAX_STICKERS_PER_USER = 100;
export const DEFAULT_VOTES_PER_PERSON = 3;
export const ROOM_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const ROOM_ID_LENGTH = 12;
export const HOST_KEY_LENGTH = 24;
export const USER_ID_LENGTH = 16;
export const USER_SECRET_LENGTH = 32;

// --- Rate limit ต่อ connection (token bucket) ---
export const RATE_LIMIT_BURST = 60;
export const RATE_LIMIT_PER_SEC = 40;

// --- Clock sync ---
export const CLOCK_SYNC_SAMPLES = 5;

// --- WebSocket close codes (fatal = client ไม่ต้องต่อใหม่) ---
export const CLOSE = {
  roomNotFound: 4404,
  kicked: 4403,
  identity: 4409,
  roomFull: 4429,
  expired: 4410,
} as const;
export type FatalCode = keyof typeof CLOSE;
export const FATAL_BY_CODE: Record<number, FatalCode> = Object.fromEntries(
  Object.entries(CLOSE).map(([k, v]) => [v, k as FatalCode]),
);
