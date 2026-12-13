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
export const RATE_LIMIT_BURST = 120;
export const RATE_LIMIT_PER_SEC = 60;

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

// --- บอร์ด / โน๊ต ---
export const NOTE_W = 200;
export const NOTE_H = 170;
export const MAX_NOTES_TOTAL = 2_000;
export const MAX_STICKERS_TOTAL = 3_000;
export const NOTE_TEXT_DEBOUNCE_MS = 300;
export const DRAG_HZ = 20;
export const TYPING_THROTTLE_MS = 1_000;
export const STICKER_SIZE = 96;
export const STICKER_SCALE_MIN = 0.4;
export const STICKER_SCALE_MAX = 3;
/** ป้ายข้อความ / คำพูดในบับเบิลที่ผู้ใช้พิมพ์เอง */
export const ELEMENT_TEXT_MAX = 60;

// --- รูปภาพที่ผู้ใช้อัปโหลด ---
/** ขนาดไฟล์สูงสุดหลังย่อในเครื่อง (GIF ส่งไฟล์เดิม) */
export const MAX_IMAGE_BYTES = 1_500_000;
export const MAX_IMAGES_PER_USER = 20;
export const MAX_IMAGES_TOTAL = 200;
/** client ย่อรูปให้ด้านยาวไม่เกินนี้ก่อนอัปโหลด */
export const IMAGE_MAX_DIM = 1_600;
/** ด้านยาวของรูปบนบอร์ดที่ scale = 1 */
export const IMAGE_BOARD_SIZE = 240;
/** DO storage เก็บค่าละไม่เกิน 128 KiB → แบ่งรูปเป็นชิ้น */
export const IMAGE_CHUNK_BYTES = 120_000;
export const IMAGE_ID_LENGTH = 16;
/** รูปที่อัปโหลดแล้วไม่ได้แปะเกินเวลานี้ถูกลบตอนอัปโหลดรูปถัดไป */
export const IMAGE_ORPHAN_MS = 15 * 60 * 1000;

// --- เพลง (YouTube) ---
export const MUSIC_QUEUE_MAX = 50;
export const MUSIC_PER_USER = 10;
export const MUSIC_TITLE_MAX = 100;
/** เริ่มเล่นล่วงหน้าเท่านี้ ให้ทุกเครื่องเริ่มพร้อมกัน */
export const MUSIC_LEAD_MS = 800;
/** เพลงในเครื่องคลาดจากเวลา server เกินนี้ (วินาที) → seek ให้ตรง */
export const MUSIC_DRIFT_S = 2;

// --- เกมปริศนา (หลัง retro) ---
/** คำใบ้ที่ใช้ได้ต่อหนึ่งเกม */
export const GAME_HINTS_MAX = 3;
/** ตู้เซฟ: จำนวนหลักของรหัส และจำนวนสัญลักษณ์ทั้งหมด (ที่เกินจากรหัส = ตัวหลอก) */
export const SAFE_DIGITS = 4;
export const SAFE_SYMBOL_COUNT = 6;
/** แผงไฟ: ขนาดตาราง และจำนวนสวิตช์ที่สุ่มกดตอนสร้างโจทย์ (= จำนวนครั้งที่กดน้อยสุดเพื่อแก้) */
export const LIGHTS_SIZE = 5;
export const LIGHTS_PRESSES = 4;
/** ท่อน้ำ: ขนาดตาราง */
export const PIPES_W = 6;
export const PIPES_H = 4;

// --- คอลัมน์ template (board coords) ---
export const COLUMN_W = 560;
export const COLUMN_GAP = 48;
export const COLUMN_H = 1_800;
export const COLUMN_HEADER_H = 96;

// --- Phase / effects ---
export const REVEAL_COUNTDOWN_MS = 3_000;
export const PICK_LEAD_MS = 400;
export const REACTION_MAX_ON_SCREEN = 30;
export const REACTION_LIFE_MS = 1_500;
export const CHAT_LIFE_MS = 5_000;
export const REACT_PER_SEC = 8;
export const STORAGE_FLUSH_MS = 1_500;
export const TIMER_MAX_SECONDS = 60 * 60;
export const MAX_VOTES_PER_PERSON = 20;

// --- Lite mode ---
export const LITE_FPS_THRESHOLD = 40;
export const LITE_FPS_WINDOW_MS = 3_000;
export const AMBIENT_MAX_PARTICLES = 150;
export const ANIMATED_STICKERS_MAX = 10;
/** ความยาวแอนิเมชันสุ่มคนพูด ก่อนเริ่มนับเวลาพูด */
export const PICK_ANIM_MS = 6_000;
/** หลังแอนิเมชันจบ: โชว์ชื่อผู้ถูกเลือกค้างไว้ก่อนเข้าโหมด spotlight บนบอร์ด */
export const PICK_ANNOUNCE_MS = 2_200;
