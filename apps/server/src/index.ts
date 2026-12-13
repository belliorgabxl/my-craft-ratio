import { getServerByName, routePartykitRequest } from 'partyserver';
import {
  HOST_KEY_LENGTH,
  IMAGE_ID_LENGTH,
  MAX_IMAGE_BYTES,
  ROOM_ID_LENGTH,
  USER_ID_LENGTH,
  USER_SECRET_LENGTH,
  randomId,
  type CreateRoomResponse,
} from '@retro/shared';
import { CreateRoomSchema } from '@retro/shared/protocol';
import { sha256Hex } from './auth.ts';

export { Room } from './room.ts';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

async function createRoom(req: Request, env: Cloudflare.Env): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  const parsed = CreateRoomSchema.safeParse(body);
  if (!parsed.success) return json({ error: 'invalid body' }, 400);

  const roomId = randomId(ROOM_ID_LENGTH);
  const hostKey = randomId(HOST_KEY_LENGTH);
  const stub = await getServerByName(env.Room, roomId);
  await stub.initRoom({ ...parsed.data, hostKeyHash: await sha256Hex(hostKey) });
  return json({ roomId, hostKey } satisfies CreateRoomResponse, 201);
}

async function roomInfo(roomId: string, env: Cloudflare.Env): Promise<Response> {
  const stub = await getServerByName(env.Room, roomId);
  const info = await stub.getInfo();
  return info ? json(info) : json({ error: 'room not found' }, 404);
}

/** POST /api/rooms/:id/images — body = ไฟล์รูปดิบ, ตัวตนอยู่ใน header (เหมือน hello ทาง WebSocket) */
async function uploadImage(req: Request, roomId: string, env: Cloudflare.Env): Promise<Response> {
  const userId = req.headers.get('x-user-id') ?? '';
  const userSecret = req.headers.get('x-user-secret') ?? '';
  if (!new RegExp(`^[A-Za-z0-9_-]{${USER_ID_LENGTH}}$`).test(userId) || !new RegExp(`^[A-Za-z0-9_-]{${USER_SECRET_LENGTH}}$`).test(userSecret)) {
    return json({ error: 'forbidden' }, 403);
  }
  const declared = Number(req.headers.get('content-length') ?? '0');
  if (declared > MAX_IMAGE_BYTES) return json({ error: 'too-large' }, 413);
  const data = await req.arrayBuffer();
  if (data.byteLength > MAX_IMAGE_BYTES) return json({ error: 'too-large' }, 413);
  const stub = await getServerByName(env.Room, roomId);
  const res = await stub.uploadImage({ userId, userSecret, data });
  return res.ok ? json({ id: res.id }, 201) : json({ error: res.error }, res.status);
}

async function getImage(roomId: string, imageId: string, env: Cloudflare.Env): Promise<Response> {
  const stub = await getServerByName(env.Room, roomId);
  const img = await stub.getImage(imageId);
  if (!img) return json({ error: 'not found' }, 404);
  return new Response(img.data, {
    headers: {
      'content-type': img.type,
      // id สุ่มและไฟล์ไม่เคยถูกแก้ → cache ได้ตลอด
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'",
    },
  });
}

const VALID_ROOM_ID = new RegExp(`^[A-Za-z0-9_-]{${ROOM_ID_LENGTH}}$`);
const ROOM_PATH = new RegExp(`^/api/rooms/([A-Za-z0-9_-]{${ROOM_ID_LENGTH}})$`);
const IMAGES_PATH = new RegExp(`^/api/rooms/([A-Za-z0-9_-]{${ROOM_ID_LENGTH}})/images$`);
const IMAGE_PATH = new RegExp(`^/api/rooms/([A-Za-z0-9_-]{${ROOM_ID_LENGTH}})/images/([A-Za-z0-9_-]{${IMAGE_ID_LENGTH}})$`);

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/rooms' && req.method === 'POST') return createRoom(req, env);
    const m = url.pathname.match(ROOM_PATH);
    if (m && req.method === 'GET') return roomInfo(m[1]!, env);
    const up = url.pathname.match(IMAGES_PATH);
    if (up && req.method === 'POST') return uploadImage(req, up[1]!, env);
    const img = url.pathname.match(IMAGE_PATH);
    if (img && req.method === 'GET') return getImage(img[1]!, img[2]!, env);
    if (url.pathname === '/api/health') return json({ ok: true });
    // WebSocket: /parties/room/:roomId
    const res = await routePartykitRequest(req, env, {
      // ชื่อห้องต้องเป็นรูปแบบที่เราออกให้เท่านั้น
      onBeforeConnect: (_req, lobby) => (VALID_ROOM_ID.test(lobby.name) ? undefined : json({ error: 'not found' }, 404)),
    });
    return res ?? json({ error: 'not found' }, 404);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
