/** Smoke test ของ M1 ผ่าน WebSocket จริง: npm run dev ก่อน แล้ว node tools/bots/smoke-m1.ts */
import assert from 'node:assert/strict';
import { CLOSE } from '../../packages/shared/src/config.ts';
import { Bot, BASE, createRoom, makeIdentity, sleep } from './lib.ts';

const ok = (s: string) => console.log(`  ✅ ${s}`);

const { roomId, hostKey } = await createRoom('Smoke M1');
ok(`สร้างห้อง ${roomId}`);

const info = await (await fetch(`${BASE}/api/rooms/${roomId}`)).json();
assert.equal(info.title, 'Smoke M1');
assert.equal((await fetch(`${BASE}/api/rooms/AAAAAAAAAAAA`)).status, 404);
ok('GET /api/rooms/:id และ 404 สำหรับห้องที่ไม่มี');

// host + 2 participants
const hostId = makeIdentity('Host', 0);
const host = new Bot(roomId, hostId, hostKey);
const hostInit = await host.waitFor('init');
assert.equal(hostInit.room.hostUserId, hostId.userId);
assert.ok(!('hostKeyHash' in hostInit.room), 'ห้ามรั่ว hostKeyHash');
ok('host เข้าด้วย hostKey แล้วได้สิทธิ์ host, ไม่มี hostKeyHash ใน init');

const aId = makeIdentity('A', 1);
const a = new Bot(roomId, aId);
const aInit = await a.waitFor('init');
assert.equal(aInit.room.hostUserId, hostId.userId);
await host.waitFor('presence.join', (m) => m.user.id === aId.userId && m.user.online);
ok('participant เข้า → host ได้ presence.join');

const b = new Bot(roomId, makeIdentity('B', 2));
await b.waitFor('init');

// cursor batch
a.send({ t: 'c', x: 100, y: 200 });
b.send({ t: 'c', x: -50, y: 75 });
const batch = await host.waitFor('cursors', (m) => m.d.length >= 6);
const pairs = new Map<number, [number, number]>();
for (let i = 0; i < batch.d.length; i += 3) pairs.set(batch.d[i]!, [batch.d[i + 1]!, batch.d[i + 2]!]);
assert.deepEqual(pairs.get(aInit.you.n), [100, 200]);
ok('cursor ของ A และ B มาใน batch เดียว (board coords)');

// rate: 20 cursor ใน 1 วินาที → batch ไม่เกิน ~20 ครั้ง
const before = host.inbox.filter((m) => m.t === 'cursors').length;
for (let i = 0; i < 20; i++) {
  a.send({ t: 'c', x: i, y: i });
  await sleep(50);
}
await sleep(100);
const batches = host.inbox.filter((m) => m.t === 'cursors').length - before;
assert.ok(batches <= 24, `batches=${batches}`);
ok(`ส่ง 20 cursor ใน 1 วินาที → ได้ ${batches} batch (TICK 50ms)`);

// invalid message ถูกเมิน (ไม่ทำให้ห้องล่ม)
a.ws.send('not json');
a.ws.send(JSON.stringify({ t: 'c', x: 1.5, y: 'a' }));
a.ws.send(JSON.stringify({ t: 'hello', userId: 'x' }));
a.send({ t: 'ping', t0: 123 });
await a.waitFor('pong', (m) => m.t0 === 123);
ok('message แปลกปลอมถูกเมิน ห้องยังทำงาน (ping/pong ได้)');

// สวมรอย userId ของ A ด้วย secret อื่น → ถูกปฏิเสธ
const spoof = new Bot(roomId, { ...aId, userSecret: makeIdentity('x').userSecret });
assert.equal(await spoof.waitClose(), CLOSE.identity);
ok('สวมรอย userId ของคนอื่นไม่ได้ (close 4409)');

// เปิดแท็บที่สองด้วยตัวตนเดิม → ปิดแท็บแรกแล้วยังไม่ leave
const a2 = new Bot(roomId, aId);
const a2Init = await a2.waitFor('init');
assert.equal(a2Init.you.n, aInit.you.n);
ok('รีเฟรช/แท็บใหม่ด้วยตัวตนเดิม → ได้ userId และ n เดิม');
a.close();
await sleep(300);
assert.ok(!host.inbox.some((m) => m.t === 'presence.leave' && m.userId === aId.userId), 'ยังมีอีกแท็บอยู่ ไม่ควร leave');
a2.close();
await host.waitFor('presence.leave', (m) => m.userId === aId.userId);
ok('ปิดแท็บสุดท้าย → presence.leave');

// participant ที่ไม่มี hostKey ไม่ได้เป็น host, คนถือ hostKey ดึงสิทธิ์คืนได้
const fakeHost = new Bot(roomId, makeIdentity('Fake', 3), 'A'.repeat(24));
const fhInit = await fakeHost.waitFor('init');
assert.equal(fhInit.room.hostUserId, hostId.userId);
ok('hostKey ผิด → ไม่ได้สิทธิ์ host');

// ห้องที่ไม่มีอยู่
const ghost = new Bot('ZZZZZZZZZZZZ', makeIdentity('Ghost'));
assert.equal(await ghost.waitClose(), CLOSE.roomNotFound);
ok('WebSocket เข้าห้องที่ไม่มี → close 4404');

for (const bot of [host, b, fakeHost]) bot.close();
console.log('\nM1 smoke: ผ่านทั้งหมด 🎉');
process.exit(0);
