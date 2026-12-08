/**
 * Demo / load bots: N คนขยับ cursor เป็นวงกลม
 *   npm run bots -- <roomId> [จำนวน=10]
 *   npm run bots                 (สร้างห้องใหม่ให้)
 */
import { CURSOR_HZ } from '../../packages/shared/src/config.ts';
import { Bot, BASE, createRoom, makeIdentity } from './lib.ts';

const NAMES = ['บอทมิ้นท์', 'บอทต้น', 'บอทแพร', 'บอทเจ', 'บอทฝน', 'บอทบีม', 'บอทโอ๊ต', 'บอทปุ๊ก', 'บอทนัท', 'บอทแบม'];

let roomId = process.argv[2];
const count = Number(process.argv[3] ?? 10);
if (!roomId) {
  const r = await createRoom('Bot demo');
  roomId = r.roomId;
  console.log(`สร้างห้องใหม่: ${BASE}/r/${roomId}`);
  console.log(`host link:    ${BASE}/r/${roomId}?k=${r.hostKey}`);
}

const bots = Array.from({ length: count }, (_, i) => new Bot(roomId!, makeIdentity(`${NAMES[i % NAMES.length]}${i >= NAMES.length ? i : ''}`, i)));
console.log(`${count} bots กำลังเข้าห้อง ${roomId} … (Ctrl+C เพื่อหยุด)`);

const start = Date.now();
setInterval(() => {
  const t = (Date.now() - start) / 1000;
  bots.forEach((b, i) => {
    const phase = (i / count) * Math.PI * 2;
    const r = 180 + (i % 3) * 70;
    b.send({ t: 'c', x: Math.round(500 + Math.cos(t * 0.8 + phase) * r), y: Math.round(380 + Math.sin(t * 0.8 + phase) * r * 0.7) });
  });
}, 1000 / CURSOR_HZ);
