/**
 * zod schema ของทุก message ที่ server รับ — import เฉพาะฝั่ง server
 * (client ใช้แค่ types จึงไม่ลาก zod เข้า bundle)
 */
import { z } from 'zod';
import {
  BOARD_LIMIT,
  CHAT_MAX,
  HOST_KEY_LENGTH,
  MAX_VOTES_PER_PERSON,
  NAME_MAX,
  NOTE_TEXT_MAX,
  STICKER_SCALE_MAX,
  STICKER_SCALE_MIN,
  TIMER_MAX_SECONDS,
  TITLE_MAX,
  USER_ID_LENGTH,
  USER_SECRET_LENGTH,
} from './config.ts';
import type { ClientMessage, CreateRoomRequest } from './types.ts';
import { ALL_NOTE_COLORS, AVATARS, REACTIONS, USER_COLORS } from './palette.ts';
import { TEMPLATE_IDS } from './templates.ts';
import { THEME_IDS } from './themes.ts';

const token = (len: number) => z.string().regex(/^[A-Za-z0-9_-]+$/).length(len);
const entityId = z.string().regex(/^[A-Za-z0-9_-]{8,24}$/);
const coord = z.number().int().min(-BOARD_LIMIT).max(BOARD_LIMIT);
const cid = z.string().max(24);
const userId = token(USER_ID_LENGTH);
const phase = z.enum(['writing', 'revealed', 'voting', 'done']);
const pickerStyle = z.enum(['orb', 'gift', 'rubik', 'wheel']);
const visibility = z.enum(['private', 'public']);

const profile = {
  name: z.string().trim().min(1).max(NAME_MAX),
  color: z.enum(USER_COLORS),
  avatar: z.enum(AVATARS),
};
const stickerXform = {
  x: coord,
  y: coord,
  scale: z.number().min(STICKER_SCALE_MIN).max(STICKER_SCALE_MAX),
  rotation: z.number().min(-720).max(720),
};

export const ClientMessageSchema = z.discriminatedUnion('t', [
  z.object({ t: z.literal('hello'), userId, userSecret: token(USER_SECRET_LENGTH), hostKey: token(HOST_KEY_LENGTH).optional(), ...profile }),
  z.object({ t: z.literal('profile'), ...profile }),
  z.object({ t: z.literal('ping'), t0: z.number().finite() }),

  // ephemeral
  z.object({ t: z.literal('c'), x: coord, y: coord }),
  z.object({ t: z.literal('note.drag'), id: entityId, x: coord, y: coord }),
  z.object({ t: z.literal('typing'), noteId: entityId }),
  z.object({ t: z.literal('react'), emoji: z.enum(REACTIONS), x: coord, y: coord }),
  z.object({ t: z.literal('chat'), text: z.string().trim().min(1).max(CHAT_MAX) }),
  z.object({ t: z.literal('mood'), mood: z.enum(['sunny', 'cloudy', 'rainy', 'stormy']) }),

  // board (persistent)
  z.object({ t: z.literal('note.create'), cid, id: entityId, x: coord, y: coord, color: z.enum(ALL_NOTE_COLORS) }),
  z.object({ t: z.literal('note.move'), cid, id: entityId, x: coord, y: coord }),
  z.object({ t: z.literal('note.text'), cid, id: entityId, text: z.string().max(NOTE_TEXT_MAX) }),
  z.object({ t: z.literal('note.color'), cid, id: entityId, color: z.enum(ALL_NOTE_COLORS) }),
  z.object({ t: z.literal('note.visibility'), cid, id: entityId, visibility }),
  z.object({ t: z.literal('note.delete'), cid, id: entityId }),
  z.object({ t: z.literal('sticker.add'), cid, id: entityId, key: z.string().regex(/^[a-z0-9-]+\/[a-z0-9-]+$/).max(64), ...stickerXform }),
  z.object({ t: z.literal('sticker.transform'), cid, id: entityId, ...stickerXform }),
  z.object({ t: z.literal('sticker.remove'), cid, id: entityId }),
  z.object({ t: z.literal('vote'), cid, noteId: entityId }),

  // host
  z.object({ t: z.literal('host.phase'), phase }),
  z.object({ t: z.literal('host.timer'), seconds: z.number().int().min(1).max(TIMER_MAX_SECONDS).nullable() }),
  z.object({ t: z.literal('host.summon'), x: coord, y: coord, zoom: z.number().min(0.1).max(4) }),
  z.object({ t: z.literal('host.spotlight'), noteId: entityId.nullable() }),
  z.object({ t: z.literal('host.kick'), userId }),
  z.object({ t: z.literal('host.transfer'), userId }),
  z.object({
    t: z.literal('host.settings'),
    settings: z
      .object({
        anonymous: z.boolean(),
        defaultVisibility: visibility,
        votesPerPerson: z.number().int().min(1).max(MAX_VOTES_PER_PERSON),
        stickersEnabled: z.boolean(),
        hostCanArrangeWhenLocked: z.boolean(),
        pickIncludeNoNotes: z.boolean(),
        speakSeconds: z.number().int().min(0).max(600),
      })
      .partial(),
  }),
  z.object({
    t: z.literal('host.room'),
    title: z.string().trim().min(1).max(TITLE_MAX).optional(),
    theme: z.enum(THEME_IDS).optional(),
    template: z.enum(TEMPLATE_IDS).optional(),
  }),
  z.object({ t: z.literal('host.sort') }),
  z.object({ t: z.literal('host.pick'), style: pickerStyle }),
  z.object({ t: z.literal('host.pickDone') }),
  z.object({ t: z.literal('host.pickSkip') }),
  z.object({ t: z.literal('host.pickClose') }),
  z.object({ t: z.literal('host.pickReset') }),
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
