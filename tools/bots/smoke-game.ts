/**
 * Smoke test: เกมปริศนาหลัง retro — ผ่าน server จริง (ต้อง npm run dev อยู่)
 *   node --experimental-strip-types tools/bots/smoke-game.ts
 */
import assert from 'node:assert/strict';
import { GAME_HINTS_MAX } from '../../packages/shared/src/config.ts';
import type { GameView, LightsPublic, PipesPublic, SafeCard, SafeView } from '../../packages/shared/src/types.ts';
import { Bot, createRoom, makeIdentity, sleep } from './lib.ts';

const ok = (s: string) => console.log(`  ✅ ${s}`);

/** state เกมล่าสุดที่บอทได้รับ */
function gameOf(bot: Bot): GameView | null {
  for (let i = bot.inbox.length - 1; i >= 0; i--) {
    const m = bot.inbox[i]!;
    if (m.t === 'game') return m.game;
    if (m.t === 'init') return m.game;
  }
  return null;
}
/** รอจน state เกมล่าสุดของบอทตรงเงื่อนไข (ดูเฉพาะล่าสุด ไม่ใช่ข้อความเก่าใน inbox) */
async function until(bot: Bot, pred: (g: GameView | null) => boolean, ms = 3000): Promise<void> {
  const end = Date.now() + ms;
  while (!pred(gameOf(bot))) {
    if (Date.now() > end) throw new Error(`timeout waiting for game state (${bot.id.name}): ${JSON.stringify(gameOf(bot))?.slice(0, 300)}`);
    await sleep(20);
  }
}

const { roomId, hostKey } = await createRoom('Smoke game');
const host = new Bot(roomId, makeIdentity('Host', 0), hostKey);
await host.waitFor('init');
const a = new Bot(roomId, makeIdentity('A', 1));
await a.waitFor('init');
const b = new Bot(roomId, makeIdentity('B', 2));
await b.waitFor('init');
assert.equal(gameOf(a), null);
ok(`ห้อง ${roomId}: host + A + B, ยังไม่มีเกม`);

// ---------- เปิดเกม / โหวต ----------
a.send({ t: 'host.game', op: 'open' });
await sleep(300);
assert.equal(gameOf(b), null);
assert.deepEqual(await a.intent({ t: 'game.vote', puzzle: 'safe' }), { ok: false, reason: 'no-game' });
ok('คนที่ไม่ใช่ host เปิดเกมไม่ได้');

host.send({ t: 'host.game', op: 'open' });
await Promise.all([host, a, b].map((x) => until(x, (g) => g?.stage === 'lobby')));
assert.deepEqual(await a.intent({ t: 'game.vote', puzzle: 'safe' }), { ok: true });
assert.deepEqual(await b.intent({ t: 'game.vote', puzzle: 'pipes' }), { ok: true });
await until(host, (g) => g?.votes.safe === 1 && g.votes.pipes === 1);
await until(b, (g) => g?.myVote === 'pipes');
assert.equal(gameOf(host)!.myVote, null);
ok('host เปิดหน้าเลือกเกม → ทุกคนโหวตได้ และเห็นคะแนนรวม');

// ---------- ตู้เซฟ ----------
host.send({ t: 'host.gameStart', puzzle: 'lights' });
await until(a, (g) => g?.stage === 'playing' && g.puzzle?.kind === 'lights');
host.send({ t: 'host.gameStart', puzzle: 'safe' });
await Promise.all([host, a, b].map((x) => until(x, (g) => g?.puzzle?.kind === 'safe')));
assert.equal(gameOf(a)!.round, 2);
ok('host เลือกเกมได้เลยโดยไม่สนผลโหวต (และเปลี่ยนเกมกลางทางได้)');

const c = new Bot(roomId, makeIdentity('C', 3));
await c.waitFor('init');
await sleep(200);
const views = [host, a, b, c].map((x) => gameOf(x)!.puzzle as SafeView);
const cards = new Map<string, SafeCard>();
for (const v of views) {
  assert.ok(v.myCards.length >= 1, 'ทุกคนต้องมีการ์ดอย่างน้อย 1 ใบ');
  for (const card of v.myCards) cards.set(JSON.stringify(card), card);
}
assert.equal(cards.size, views[0]!.cardTotal);
assert.ok(views.every((v) => v.myCards.length < v.cardTotal), 'ไม่มีใครถือการ์ดครบคนเดียว');
for (const x of [host, a, b, c]) assert.ok(!x.raw.some((r) => r.includes('"code"') || r.includes('"cards"')), 'เฉลยรั่วไปที่ client');
ok(`คนที่เข้ามาทีหลังได้การ์ดด้วย, การ์ด ${cards.size} ใบกระจายครบ 4 คน, ไม่มีรหัสเฉลยหลุดไป client`);

// ทีมเอาการ์ดมารวมกันแล้วแก้
const val = new Map<string, number>();
for (let k = 0; k < 10; k++)
  for (const card of cards.values()) {
    if (card.eq !== undefined) val.set(card.sym, card.eq);
    else if (val.has(card.ref!)) val.set(card.sym, val.get(card.ref!)! + card.delta!);
  }
const safe = views[0]!;
const code = safe.lock.map((s) => val.get(s)!);
const players = [a, b, c, host];
for (let i = 0; i < code.length; i++) {
  for (let k = 0; k < code[i]!; k++) {
    if (gameOf(a)?.stage === 'solved') break;
    assert.deepEqual(await players[(i + k) % players.length]!.intent({ t: 'game.dial', i, d: 1 }), { ok: true });
  }
}
await Promise.all([host, a, b, c].map((x) => until(x, (g) => g?.stage === 'solved')));
const solved = gameOf(b)!;
assert.deepEqual((solved.puzzle as SafeView).code, code);
assert.ok(solved.solvedAt! >= solved.startedAt!);
assert.ok(Object.keys(solved.helpers ?? {}).length >= 2);
assert.deepEqual(await a.intent({ t: 'game.dial', i: 0, d: 1 }), { ok: false, reason: 'not-playing' });
ok(`4 คนรวมการ์ดแล้วหมุนรหัส ${code.join('')} → ปลดล็อกพร้อมกันทุกเครื่อง, หลังจบกดต่อไม่ได้`);

// ---------- แผงไฟ ----------
host.send({ t: 'host.game', op: 'open' });
await until(a, (g) => g?.stage === 'lobby');
host.send({ t: 'host.gameStart', puzzle: 'lights' });
await until(a, (g) => g?.puzzle?.kind === 'lights' && g.round === 3);
const lights = gameOf(a)!.puzzle as LightsPublic;
assert.ok(!a.raw.at(-1)!.includes('"need"'));
// แก้ด้วย Gaussian elimination บน GF(2) (คนเล่นจริงลองผิดลองถูกเอา)
const n = lights.size * lights.size;
const rows = Array.from({ length: n }, (_, i) => {
  const row = Array<number>(n + 1).fill(0);
  const r = Math.floor(i / lights.size);
  const cc = i % lights.size;
  for (let j = 0; j < n; j++) {
    const rj = Math.floor(j / lights.size);
    const cj = j % lights.size;
    if (Math.abs(r - rj) + Math.abs(cc - cj) <= 1) row[j] = 1;
  }
  row[n] = lights.on[i] ? 0 : 1;
  return row;
});
const pivots: number[] = [];
let pr = 0;
for (let col = 0; col < n && pr < n; col++) {
  const sel = rows.findIndex((row, k) => k >= pr && row[col] === 1);
  if (sel < 0) continue;
  [rows[pr], rows[sel]] = [rows[sel]!, rows[pr]!];
  for (let k = 0; k < n; k++) if (k !== pr && rows[k]![col]) rows[k] = rows[k]!.map((v, j) => v ^ rows[pr]![j]!);
  pivots.push(col);
  pr++;
}
const presses = pivots.filter((col, k) => rows[k]![n] === 1);
for (const [k, i] of presses.entries()) assert.deepEqual(await [a, b][k % 2]!.intent({ t: 'game.light', i }), { ok: true });
await until(host, (g) => g?.stage === 'solved');
ok(`แผงไฟ: กด ${presses.length} สวิตช์แล้วไฟติดครบ → ปลดล็อก`);

// ---------- ท่อน้ำ + คำใบ้ + เริ่มใหม่ ----------
host.send({ t: 'host.gameStart', puzzle: 'pipes' });
await until(a, (g) => g?.puzzle?.kind === 'pipes' && g.round === 4);
assert.deepEqual(await b.intent({ t: 'game.light', i: 0 }), { ok: false, reason: 'wrong-puzzle' });
for (let k = 0; k < GAME_HINTS_MAX; k++) assert.deepEqual(await a.intent({ t: 'game.hint' }), { ok: true });
assert.deepEqual(await a.intent({ t: 'game.hint' }), { ok: false, reason: 'no-hints' });
await until(b, (g) => g?.hints === GAME_HINTS_MAX);
const pipes = gameOf(b)!.puzzle as PipesPublic;
const locked = pipes.locked.indexOf(true);
assert.ok(locked >= 0);
assert.deepEqual(await b.intent({ t: 'game.pipe', i: locked }), { ok: false, reason: 'tile-locked' });
const free = pipes.locked.indexOf(false);
const before = pipes.rot[free]!;
assert.deepEqual(await b.intent({ t: 'game.pipe', i: free }), { ok: true });
await until(a, (g) => (g?.puzzle as PipesPublic | undefined)?.rot[free] === (before + 1) % 4);
assert.deepEqual(await c.intent({ t: 'game.reset' }), { ok: true });
await until(a, (g) => (g?.puzzle as PipesPublic | undefined)?.rot[free] !== (before + 1) % 4 || g?.stage !== 'playing');
assert.ok((gameOf(a)!.puzzle as PipesPublic).locked[locked]);
ok(`ท่อน้ำ: คำใบ้ ${GAME_HINTS_MAX} ครั้งแล้วหมด, ท่อที่คำใบ้ล็อกหมุนไม่ได้, เริ่มใหม่แล้วท่อที่ล็อกยังอยู่`);

// ---------- ปิดเกม ----------
host.send({ t: 'host.game', op: 'close' });
await Promise.all([host, a, b, c].map((x) => until(x, (g) => g === null)));
const late = new Bot(roomId, makeIdentity('D', 4));
const init = await late.waitFor('init');
assert.equal(init.game, null);
ok('host ปิดเกม → ทุกคนกลับไปที่บอร์ด');

for (const x of [host, a, b, c, late]) x.close();
console.log('smoke-game: ผ่านทั้งหมด');
