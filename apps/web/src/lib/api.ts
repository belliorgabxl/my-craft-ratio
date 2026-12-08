import type { CreateRoomRequest, CreateRoomResponse, RoomInfo } from '@retro/shared';

export async function createRoom(body: CreateRoomRequest): Promise<CreateRoomResponse> {
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`สร้างห้องไม่สำเร็จ (${res.status})`);
  return res.json() as Promise<CreateRoomResponse>;
}

/** null = ไม่พบห้อง */
export async function getRoomInfo(roomId: string): Promise<RoomInfo | null> {
  const res = await fetch(`/api/rooms/${roomId}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`โหลดห้องไม่สำเร็จ (${res.status})`);
  return res.json() as Promise<RoomInfo>;
}
