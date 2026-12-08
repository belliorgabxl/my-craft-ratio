/**
 * Smoke test M2–M7 ผ่าน WebSocket จริง (ต้อง npm run dev อยู่)
 *   node tools/bots/smoke-board.ts
 */
import assert from 'node:assert/strict';
import { CLOSE, REVEAL_COUNTDOWN_MS } from '../../packages/shared/src/config.ts';
import type { NoteView } from '../../packages/shared/src/types.ts';
import { Bot, createRoom, makeIdentity, sleep } from './lib.ts';

const ok = (s: string) => console.log(`  ✅ ${s}`);
const SECRET = 'ความลับของ A ห้ามรั่ว 🤫';
const COLOR = '#FFF6E0';
const id = (p: string) => `${p}${Math.random().toString(36).slice(2, 10)}`.padEnd(10, 'x');

const { roomId, hostKey } = await createRoom('Smoke board');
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

// ---------- M2: โน๊ต ----------
const n1 = id('n1');
assert.deepEqual(await a.intent({ t: 'note.create', id: n1, x: 40, y: 120, color: COLOR }), { ok: true });
assert.deepEqual(await a.intent({ t: 'note.text', id: n1, text: SECRET }), { ok: true });
const upB = await b.waitFor('note.upsert', (m) => m.notes.some((n) => n.id === n1));
const seen = upB.notes.find((n) => n.id === n1)!;
assert.equal(seen.hidden, true);
assert.ok(!('text' in seen));
ok('A สร้างโน๊ต private → B ได้การ์ดคว่ำ (hidden, ไม่มี text)');

a.send({ t: 'typing', noteId: n1 });
await b.waitFor('fx', (m) => m.kind === 'typing' && m.noteId === n1);
ok('A พิมพ์ → B ได้ fx typing (การ์ดดุ๊กดิ๊ก)');

assert.equal((await b.intent({ t: 'note.text', id: n1, text: 'hack' })).ok, false);
assert.equal((await b.intent({ t: 'note.move', id: n1, x: 0, y: 0 })).ok, false);
assert.equal((await b.intent({ t: 'note.delete', id: n1 })).ok, false);
ok('B แก้/ย้าย/ลบโน๊ตของ A ไม่ได้ (server ปฏิเสธ)');

const n2 = id('n2');
await a.intent({ t: 'note.create', id: n2, x: 300, y: 120, color: COLOR });
await a.intent({ t: 'note.text', id: n2, text: 'public ของ A' });
await a.intent({ t: 'note.visibility', id: n2, visibility: 'public' });
await b.waitFor('note.upsert', (m) => m.notes.some((n) => n.id === n2 && !n.hidden && n.text === 'public ของ A'));
ok('A สลับเป็น public → B เห็นข้อความ');

a.send({ t: 'note.drag', id: n2, x: 333, y: 140 });
const drag = await b.waitFor('fx', (m) => m.kind === 'drag' && m.noteId === n2);
assert.equal((drag as { by?: string }).by, aId.userId);
await a.intent({ t: 'note.move', id: n2, x: 340, y: 150 });
await b.waitFor('note.upsert', (m) => m.notes.some((n) => n.id === n2 && n.x === 340));
ok('ลากโน๊ต: B เห็นระหว่างลาก (fx drag + ชื่อคนลาก) และตำแหน่งสุดท้าย');

const prog = await host.waitFor('progress', (m) => m.progress.notes === 2);
assert.deepEqual(prog.progress.writers, [aId.userId]);
ok('ตัวนับความคืบหน้า: 2 ใบ จาก 1 คน');

// ---------- privacy: ดัก frame ทั้งหมดของ B และ host ----------
await sleep(200);
for (const bot of [b, host]) assert.ok(!bot.raw.some((f) => f.includes('ความลับ')), `${bot.id.name} เห็นข้อความ private ก่อน reveal!`);
ok('PRIVACY: ไม่มี frame ไหนของ B/host มีข้อความ private ของ A ก่อน reveal');

// ---------- M4: สติ๊กเกอร์ ----------
const s1 = id('s1');
assert.deepEqual(await a.intent({ t: 'sticker.add', id: s1, key: 'retro/fire', x: 100, y: 100, scale: 1, rotation: 5 }), { ok: true });
await b.waitFor('sticker.upsert', (m) => m.sticker.id === s1);
assert.equal((await b.intent({ t: 'sticker.remove', id: s1 })).ok, false);
assert.deepEqual(await a.intent({ t: 'sticker.transform', id: s1, x: 120, y: 90, scale: 1.6, rotation: 30 }), { ok: true });
ok('สติ๊กเกอร์: แปะ / transform ของตัวเองได้, ลบของคนอื่นไม่ได้');

// ---------- M3: Reveal + Lock ----------
const t0 = Date.now();
host.send({ t: 'host.phase', phase: 'revealed' });
const cd = await b.waitFor('reveal.countdown');
assert.ok(cd.revealAt >= t0 + REVEAL_COUNTDOWN_MS - 200);
const payload = await b.waitFor('reveal.payload', () => true, REVEAL_COUNTDOWN_MS + 2000);
const revealed = payload.notes.find((n) => n.id === n1) as NoteView & { text: string };
assert.equal(revealed.hidden, false);
assert.equal(revealed.text, SECRET);
assert.equal(payload.room.phase, 'revealed');
ok(`Reveal: countdown → payload หลัง ${Date.now() - t0}ms, B เห็นข้อความของ A แล้ว`);

for (const i of [
  { t: 'note.text', id: n1, text: 'แก้หลังล็อก' },
  { t: 'note.move', id: n1, x: 1, y: 1 },
  { t: 'note.delete', id: n1 },
  { t: 'note.create', id: id('n3'), x: 0, y: 0, color: COLOR },
  { t: 'sticker.add', id: id('s2'), key: 'retro/bug', x: 0, y: 0, scale: 1, rotation: 0 },
]) {
  assert.deepEqual(await a.intent(i), { ok: false, reason: 'locked' }, i.t);
}
ok('หลัง reveal: participant สร้าง/แก้/ย้าย/ลบ ไม่ได้ (reason=locked)');
assert.deepEqual(await host.intent({ t: 'note.move', id: n1, x: 60, y: 160 }), { ok: true });
ok('host ยังจัดเรียงการ์ดได้ช่วงล็อก');

a.send({ t: 'react', emoji: '🎉', x: 10, y: 10 });
await b.waitFor('fx', (m) => m.kind === 'react');
a.send({ t: 'chat', text: 'สวัสดี' });
await b.waitFor('fx', (m) => m.kind === 'chat' && m.text === 'สวัสดี');
ok('reaction / cursor chat ใช้ได้แม้บอร์ดล็อก');

// ---------- Unlock ----------
host.send({ t: 'host.phase', phase: 'writing' });
await a.waitFor('room.patch', (m) => m.room.phase === 'writing');
const n4 = id('n4');
await a.intent({ t: 'note.create', id: n4, x: 600, y: 120, color: COLOR });
await b.waitFor('note.upsert', (m) => m.notes.some((n) => n.id === n4 && !n.hidden));
assert.deepEqual(await a.intent({ t: 'note.visibility', id: n4, visibility: 'private' }), { ok: false, reason: 'already-public' });
ok('Unlock: โน๊ตใหม่เป็น public ทันที และกลับเป็น private ไม่ได้');

// ---------- M5: voting ----------
host.send({ t: 'host.phase', phase: 'revealed' });
await b.waitFor('reveal.payload', (m) => m.room.phase === 'revealed' && b.inbox.filter((x) => x.t === 'reveal.payload').length >= 2, REVEAL_COUNTDOWN_MS + 2000);
host.send({ t: 'host.phase', phase: 'voting' });
await b.waitFor('room.patch', (m) => m.room.phase === 'voting');
assert.deepEqual(await b.intent({ t: 'vote', noteId: n1 }), { ok: true });
assert.deepEqual(await b.intent({ t: 'vote', noteId: n2 }), { ok: true });
assert.deepEqual(await b.intent({ t: 'vote', noteId: n4 }), { ok: true });
assert.deepEqual(await b.intent({ t: 'vote', noteId: n4 }), { ok: true }); // ถอน
const n4again = await a.intent({ t: 'vote', noteId: n4 });
assert.ok(n4again.ok);
const votedA = await a.waitFor('note.upsert', (m) => m.notes.some((n) => n.id === n1 && !n.hidden && n.votes === 1));
assert.equal((votedA.notes.find((n) => n.id === n1) as { myVotes: number }).myVotes, 0);
ok('โหวต: กด = +1, กดซ้ำ = ถอน, A เห็นคะแนนรวมแต่ myVotes ของตัวเอง');

host.send({ t: 'host.sort' });
await b.waitFor('fx', (m) => m.kind === 'sorted');
ok('Sort by votes → fx sorted + ตำแหน่งใหม่');

host.send({ t: 'host.timer', seconds: 180 });
const timer = await b.waitFor('room.patch', (m) => !!m.room.timer?.endsAt);
assert.ok(Math.abs(timer.room.timer!.endsAt! - (Date.now() + 180_000)) < 2000);
ok('Timer: endsAt จาก server');

// participant สั่ง host.* ไม่ได้
const before = b.inbox.length;
a.send({ t: 'host.phase', phase: 'done' });
await sleep(300);
assert.ok(!b.inbox.slice(before).some((m) => m.t === 'room.patch' && m.room.phase === 'done'));
ok('participant ส่ง host.* → ถูกเมิน');

// ---------- M7: speaker picker ----------
host.send({ t: 'host.pick', style: 'gift' });
const picks = await Promise.all([a, b, host].map((x) => x.waitFor('room.patch', (m) => !!m.room.pick)));
const winners = new Set(picks.map((p) => p.room.pick!.winnerId));
assert.equal(winners.size, 1);
const pick = picks[0]!.room.pick!;
assert.deepEqual(pick.pool, [aId.userId]); // มีโน๊ตแค่ A
assert.ok(pick.startAt > Date.now() - 1000);
ok(`Picker: ทุกเครื่องได้ winner/seed/startAt เดียวกัน (pool เฉพาะคนที่มีโน๊ต)`);
host.send({ t: 'host.pickDone' });
await b.waitFor('room.patch', (m) => m.room.pick === null && m.room.speaker?.spoken.includes(aId.userId) === true);
ok('pickDone → บันทึกว่าพูดแล้ว');

// ---------- anonymous ----------
host.send({ t: 'host.settings', settings: { anonymous: true } });
const re = await b.waitFor('init', (m) => m.room.settings.anonymous);
assert.ok(re.notes.every((n) => !('authorId' in n)));
assert.ok(re.notes.find((n) => n.id === n1)!.mine === false);
ok('Anonymous: init ใหม่ไม่มี authorId');
host.send({ t: 'host.settings', settings: { anonymous: false } });

// ---------- kick / transfer ----------
host.send({ t: 'host.kick', userId: bId.userId });
assert.equal(await b.waitClose(), CLOSE.kicked);
const b2 = new Bot(roomId, bId);
assert.equal(await b2.waitClose(), CLOSE.kicked);
ok('Kick: B ถูกปิด 4403 และกลับเข้าด้วยตัวตนเดิมไม่ได้');

host.send({ t: 'host.transfer', userId: aId.userId });
await a.waitFor('room.patch', (m) => m.room.hostUserId === aId.userId);
host.send({ t: 'host.phase', phase: 'done' });
await sleep(300);
assert.ok(!a.inbox.some((m) => m.t === 'room.patch' && m.room.phase === 'done'));
a.send({ t: 'host.phase', phase: 'done' });
await a.waitFor('room.patch', (m) => m.room.phase === 'done');
ok('Transfer host: A เป็น host, host เดิมสั่งไม่ได้แล้ว');

// ---------- persistence ----------
host.close();
a.close();
await sleep(800);
const c = new Bot(roomId, makeIdentity('C', 4));
const cInit = await c.waitFor('init');
assert.equal(cInit.notes.length, 3);
assert.equal(cInit.stickers.length, 1);
assert.equal(cInit.room.phase, 'done');
c.close();
ok('ปิดทุกแท็บแล้วเปิดใหม่: โน๊ต/สติ๊กเกอร์/phase อยู่ครบ');

console.log(`\nM2–M7 smoke: ผ่านทั้งหมด 🎉  (room ${roomId})`);
process.exit(0);
