import { getServerByName, routePartykitRequest } from 'partyserver';
import { HOST_KEY_LENGTH, ROOM_ID_LENGTH, randomId, type CreateRoomResponse } from '@retro/shared';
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

const VALID_ROOM_ID = new RegExp(`^[A-Za-z0-9_-]{${ROOM_ID_LENGTH}}$`);
const ROOM_PATH = new RegExp(`^/api/rooms/([A-Za-z0-9_-]{${ROOM_ID_LENGTH}})$`);

export default {
  async fetch(req, env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/rooms' && req.method === 'POST') return createRoom(req, env);
    const m = url.pathname.match(ROOM_PATH);
    if (m && req.method === 'GET') return roomInfo(m[1]!, env);
    if (url.pathname === '/api/health') return json({ ok: true });
    // WebSocket: /parties/room/:roomId
    const res = await routePartykitRequest(req, env, {
      // ชื่อห้องต้องเป็นรูปแบบที่เราออกให้เท่านั้น
      onBeforeConnect: (_req, lobby) => (VALID_ROOM_ID.test(lobby.name) ? undefined : json({ error: 'not found' }, 404)),
    });
    return res ?? json({ error: 'not found' }, 404);
  },
} satisfies ExportedHandler<Cloudflare.Env>;
