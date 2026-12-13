/**
 * Smoke test: ชิ้นงานที่สร้างเอง (ป้าย/รูปทรง), รูปภาพที่อัปโหลด, เพลง YouTube — ผ่าน server จริง (ต้อง npm run dev อยู่)
 *   node --experimental-strip-types tools/bots/smoke-elements.ts
 */
import assert from 'node:assert/strict';
import { MUSIC_LEAD_MS } from '../../packages/shared/src/config.ts';
import type { MusicState, RoomView } from '../../packages/shared/src/types.ts';
import { BASE, Bot, createRoom, makeIdentity, sleep, type BotIdentity } from './lib.ts';

const ok = (s: string) => console.log(`  ✅ ${s}`);
const id = (p: string) => `${p}${Math.random().toString(36).slice(2, 10)}`.padEnd(10, 'x');

const { roomId, hostKey } = await createRoom('Smoke elements');
const hostId = makeIdentity('Host', 0);
const host = new Bot(roomId, hostId, hostKey);
await host.waitFor('init');
const aId = makeIdentity('A', 1);
const a = new Bot(roomId, aId);
await a.waitFor('init');
const bId = makeIdentity('B', 2);
const b = new Bot(roomId, bId);
await b.waitFor('init');
ok(`ห้อง ${roomId}: host + A + B`);

// ---------- ป้ายข้อความ / รูปทรง ----------
const t1 = id('t1');
assert.deepEqual(await a.intent({ t: 'sticker.add', id: t1, key: 'custom/text', x: 0, y: 0, scale: 1, rotation: 0, text: 'ไว้คุยกัน', color: '#1C7ED6' }), { ok: true });
await b.waitFor('sticker.upsert', (m) => m.sticker.id === t1 && m.sticker.text === 'ไว้คุยกัน' && m.sticker.color === '#1C7ED6');
ok('A แปะป้ายข้อความ → B เห็นข้อความ + สี');

assert.deepEqual(await a.intent({ t: 'sticker.edit', id: t1, text: 'คุยแล้ว ✅', color: '#2F9E44' }), { ok: true });
await b.waitFor('sticker.upsert', (m) => m.sticker.id === t1 && m.sticker.text === 'คุยแล้ว ✅' && m.sticker.color === '#2F9E44');
assert.equal((await b.intent({ t: 'sticker.edit', id: t1, text: 'hack' })).ok, false);
ok('A แก้ข้อความ/สีป้ายตัวเองได้, B แก้ป้ายของ A ไม่ได้');

const sh = id('sh');
assert.deepEqual(await a.intent({ t: 'sticker.add', id: sh, key: 'shape/bubble', x: 50, y: 0, scale: 1, rotation: 0, text: 'เย้!', color: '#E8590C' }), { ok: true });
assert.deepEqual(await a.intent({ t: 'sticker.add', id: id('ar'), key: 'shape/arrow', x: 50, y: 0, scale: 1, rotation: 0, color: '#7048E8' }), { ok: true });
assert.deepEqual(await a.intent({ t: 'sticker.add', id: id('bd'), key: 'shape/nope', x: 0, y: 0, scale: 1, rotation: 0 }), { ok: false, reason: 'invalid' });
assert.deepEqual(await a.intent({ t: 'sticker.add', id: id('em'), key: 'custom/text', x: 0, y: 0, scale: 1, rotation: 0, text: '   ' }), { ok: false, reason: 'invalid' });
ok('รูปทรง (บับเบิล+ข้อความ, ลูกศร) แปะได้; รูปทรงที่ไม่รู้จัก / ป้ายว่าง ถูกปฏิเสธ');

// ---------- รูปภาพ ----------
// PNG 1×1 จริง
const PNG = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64'));
const upload = (who: BotIdentity, body: Uint8Array, type = 'image/png') =>
  fetch(`${BASE}/api/rooms/${roomId}/images`, { method: 'POST', headers: { 'content-type': type, 'x-user-id': who.userId, 'x-user-secret': who.userSecret }, body });

assert.equal((await upload({ ...aId, userSecret: 'x'.repeat(32) }, PNG)).status, 403);
assert.equal((await upload(makeIdentity('ghost', 9), PNG)).status, 403);
ok('อัปโหลดรูป: secret ผิด / ไม่ได้อยู่ในห้อง → 403');

assert.equal((await upload(aId, new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), 'image/svg+xml')).status, 415);
assert.equal((await upload(aId, new Uint8Array(1_600_000).fill(1))).status, 413);
ok('อัปโหลดรูป: SVG/ไฟล์ปลอม → 415, ใหญ่เกิน → 413');

const big = new Uint8Array(300_000);
big.set(PNG);
for (let i = PNG.length; i < big.length; i++) big[i] = (i * 31) & 255;
const up = await upload(aId, big);
assert.equal(up.status, 201);
const { id: imageId } = (await up.json()) as { id: string };
const got = await fetch(`${BASE}/api/rooms/${roomId}/images/${imageId}`);
assert.equal(got.status, 200);
assert.equal(got.headers.get('content-type'), 'image/png');
assert.equal(got.headers.get('x-content-type-options'), 'nosniff');
assert.deepEqual(new Uint8Array(await got.arrayBuffer()), big);
ok('อัปโหลดรูป 300 KB (หลาย chunk) แล้วโหลดกลับมาได้ไบต์ตรงกัน + header ปลอดภัย');

const im = id('im');
assert.deepEqual(await b.intent({ t: 'sticker.add', id: id('ib'), key: 'custom/image', x: 0, y: 0, scale: 1, rotation: 0, img: { id: imageId, w: 800, h: 600 } }), { ok: false, reason: 'invalid' });
assert.deepEqual(await a.intent({ t: 'sticker.add', id: im, key: 'custom/image', x: 300, y: 300, scale: 1, rotation: 0, img: { id: imageId, w: 800, h: 600 } }), { ok: true });
await b.waitFor('sticker.upsert', (m) => m.sticker.id === im && m.sticker.img?.id === imageId);
ok('A แปะรูปของตัวเองได้ → B เห็น; B เอารูปของ A ไปแปะเองไม่ได้');

assert.deepEqual(await a.intent({ t: 'sticker.remove', id: im }), { ok: true });
await sleep(300);
assert.equal((await fetch(`${BASE}/api/rooms/${roomId}/images/${imageId}`)).status, 404);
ok('ลบรูปออกจากบอร์ด → ไฟล์รูปถูกลบจาก storage ด้วย');

// ---------- เพลง ----------
const musicOf = (bot: Bot): MusicState | undefined => {
  let m: MusicState | undefined;
  for (const x of bot.inbox) {
    if (x.t === 'init') m = x.room.music;
    if (x.t === 'room.patch' && x.room.music) m = x.room.music;
  }
  return m;
};
const waitMusic = (bot: Bot, pred: (m: MusicState) => boolean) =>
  bot.waitFor('room.patch', (x) => !!(x.room as Partial<RoomView>).music && pred((x.room as RoomView).music), 8000);

assert.deepEqual(await a.intent({ t: 'music.add', url: 'https://vimeo.com/123' }), { ok: false, reason: 'invalid-link' });
assert.deepEqual(await a.intent({ t: 'music.add', url: 'https://youtu.be/dQw4w9WgXcQ?si=abc' }), { ok: true });
await waitMusic(b, (m) => m.queue.length === 1 && m.queue[0]!.videoId === 'dQw4w9WgXcQ');
const title = musicOf(b)!.queue[0]!.title;
assert.match(title, /Never Gonna Give You Up/);
ok(`A เพิ่มเพลงจากลิงก์ youtu.be → ทุกคนเห็นคิว (ชื่อเพลง: "${title}")`);

assert.deepEqual(await b.intent({ t: 'music.add', url: 'https://www.youtube.com/watch?v=9bZkp7q19f0' }), { ok: true });
const before = Date.now();
assert.deepEqual(await b.intent({ t: 'music.play' }), { ok: true });
const playing = await waitMusic(a, (m) => m.playing);
const sa = (playing.room as RoomView).music.startedAt!;
assert.ok(sa >= before + MUSIC_LEAD_MS - 50 && sa <= Date.now() + MUSIC_LEAD_MS + 50);
ok('B กดเล่น → ทุกคนได้ startedAt เดียวกัน (เริ่มพร้อมกันล่วงหน้า lead time)');

const first = musicOf(a)!.queue[0]!.id;
assert.deepEqual(await a.intent({ t: 'music.ended', trackId: first }), { ok: true });
await sleep(150);
assert.equal(musicOf(b)!.queue[0]!.id, first, 'แจ้งจบทั้งที่เพิ่งเล่น ต้องไม่ข้าม');
assert.deepEqual(await b.intent({ t: 'music.next' }), { ok: true });
await waitMusic(a, (m) => m.queue.length === 1 && m.queue[0]!.videoId === '9bZkp7q19f0' && m.playing);
ok('แจ้งจบก่อนเวลาถูกเมิน; กดข้าม → เล่นเพลงถัดไปต่อทันที');

host.send({ t: 'host.settings', settings: { musicControl: 'host' } });
await a.waitFor('room.patch', (x) => x.room.settings?.musicControl === 'host');
assert.deepEqual(await a.intent({ t: 'music.pause' }), { ok: false, reason: 'not-allowed' });
assert.deepEqual(await host.intent({ t: 'music.pause' }), { ok: true });
await waitMusic(a, (m) => !m.playing);
ok('host ตั้งให้เฉพาะ host คุมเพลง → A กดหยุดไม่ได้, host หยุดได้');

// เข้าห้องทีหลังได้ state เพลงใน init
const late = new Bot(roomId, makeIdentity('Late', 3));
const init = await late.waitFor('init');
assert.equal(init.room.music.queue.length, 1);
ok('คนเข้ามาทีหลังได้คิวเพลงปัจจุบันใน init');

for (const bot of [host, a, b, late]) bot.close();
console.log('\n🎉 smoke-elements ผ่านทั้งหมด');
process.exit(0);
