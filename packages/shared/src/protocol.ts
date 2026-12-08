/**
 * zod schema ของทุก message ที่ server รับ — import เฉพาะฝั่ง server
 * (client ใช้แค่ types จึงไม่ลาก zod เข้า bundle)
 */
import { z } from 'zod';
import { BOARD_LIMIT, HOST_KEY_LENGTH, NAME_MAX, TITLE_MAX, USER_ID_LENGTH, USER_SECRET_LENGTH } from './config.ts';
import type { ClientMessage, CreateRoomRequest } from './types.ts';
import { AVATARS, USER_COLORS } from './palette.ts';
import { TEMPLATE_IDS } from './templates.ts';
import { THEME_IDS } from './themes.ts';

const id = (len: number) => z.string().regex(/^[A-Za-z0-9_-]+$/).length(len);
const coord = z.number().int().min(-BOARD_LIMIT).max(BOARD_LIMIT);

const profile = {
  name: z.string().trim().min(1).max(NAME_MAX),
  color: z.enum(USER_COLORS),
  avatar: z.enum(AVATARS),
};

export const ClientMessageSchema = z.discriminatedUnion('t', [
  z.object({
    t: z.literal('hello'),
    userId: id(USER_ID_LENGTH),
    userSecret: id(USER_SECRET_LENGTH),
    hostKey: id(HOST_KEY_LENGTH).optional(),
    ...profile,
  }),
  z.object({ t: z.literal('c'), x: coord, y: coord }),
  z.object({ t: z.literal('profile'), ...profile }),
  z.object({ t: z.literal('ping'), t0: z.number().finite() }),
]);

export const CreateRoomSchema = z.object({
  title: z.string().trim().max(TITLE_MAX).default(''),
  template: z.enum(TEMPLATE_IDS),
  theme: z.enum(THEME_IDS),
});

// ตรวจตอน compile ว่าข้อมูลที่ผ่าน schema ใช้เป็น type ของเราได้ (schema เข้มกว่าได้)
type Fits<A, B> = [A] extends [B] ? true : false;
const _msgCheck: Fits<z.infer<typeof ClientMessageSchema>, ClientMessage> = true;
const _roomCheck: Fits<z.infer<typeof CreateRoomSchema>, CreateRoomRequest> = true;
void _msgCheck;
void _roomCheck;
