import { describe, expect, it } from 'vitest';
import { GAME_HINTS_MAX, LIGHTS_PRESSES, LIGHTS_SIZE, PIPES_H, PIPES_W, SAFE_DIGITS, SAFE_SYMBOL_COUNT } from './config.ts';
import {
  applyGame,
  applyMove,
  generatePuzzle,
  isSolved,
  lightsPress,
  openLobby,
  pipeFlow,
  projectGame,
  rotateMask,
  safeCardsFor,
  startGame,
  type GameResult,
} from './games.ts';
import { ClientMessageSchema } from './protocol.ts';
import { mulberry32 } from './rng.ts';
import type { GameState, LightsFull, PipesFull, SafeCard, SafeFull, SafeView } from './types.ts';

const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 1);

/** แก้ตู้เซฟจากการ์ดทั้งหมด (แบบที่ทีมต้องทำ) */
function solveCards(cards: SafeCard[]): Map<string, number> {
  const val = new Map<string, number>();
  for (let round = 0; round < cards.length; round++) {
    for (const c of cards) {
      if (c.eq !== undefined) val.set(c.sym, c.eq);
      else if (val.has(c.ref!)) val.set(c.sym, val.get(c.ref!)! + c.delta!);
    }
  }
  return val;
}

const ok = (r: GameResult): GameState => {
  if (!r.ok) throw new Error(r.reason);
  return r.game;
};

const playing = (p: GameState['puzzle']): GameState => ({ ...startGame(null, 'safe', 1000, mulberry32(1)), puzzle: p });

describe('สร้างโจทย์', () => {
  it('ตู้เซฟ: แก้ได้จากการ์ดเสมอ และยังไม่ปลดล็อกตอนเริ่ม', () => {
    for (const seed of SEEDS) {
      const p = generatePuzzle('safe', mulberry32(seed)) as SafeFull;
      expect(p.lock).toHaveLength(SAFE_DIGITS);
      expect(new Set(p.lock).size).toBe(SAFE_DIGITS);
      expect(p.cards).toHaveLength(SAFE_SYMBOL_COUNT);
      const val = solveCards(p.cards);
      expect(p.lock.map((s) => val.get(s))).toEqual(p.code);
      for (const d of p.code) expect(d).toBeGreaterThanOrEqual(0), expect(d).toBeLessThanOrEqual(9);
      expect(isSolved(p)).toBe(false);
    }
  });

  it('แผงไฟ: กดตามชุดที่สุ่มไว้แล้วไฟติดครบ', () => {
    for (const seed of SEEDS) {
      const p = generatePuzzle('lights', mulberry32(seed)) as LightsFull;
      expect(p.on).toHaveLength(LIGHTS_SIZE * LIGHTS_SIZE);
      expect(p.need.filter(Boolean)).toHaveLength(LIGHTS_PRESSES);
      expect(isSolved(p)).toBe(false);
      let on = p.on;
      p.need.forEach((n, i) => n && (on = lightsPress(on, p.size, i)));
      expect(on.every(Boolean)).toBe(true);
    }
  });

  it('ท่อน้ำ: หมุนตามเฉลยแล้วน้ำไหลถึง และตอนเริ่มยังไม่ถึง', () => {
    for (const seed of SEEDS) {
      const p = generatePuzzle('pipes', mulberry32(seed)) as PipesFull;
      expect(p.tiles).toHaveLength(PIPES_W * PIPES_H);
      expect(pipeFlow(p).done).toBe(false);
      expect(p.sol.filter((s) => s >= 0).length).toBeGreaterThanOrEqual(PIPES_W);
      const rot = p.rot.map((r, i) => (p.sol[i]! >= 0 ? p.sol[i]! : r));
      expect(pipeFlow({ ...p, rot }).done).toBe(true);
    }
  });

  it('rotateMask หมุนตามเข็ม N→E→S→W', () => {
    expect(rotateMask(1, 1)).toBe(2);
    expect(rotateMask(8, 1)).toBe(1);
    expect(rotateMask(0b0011, 2)).toBe(0b1100);
    expect(rotateMask(5, 4)).toBe(5);
  });
});

describe('แจกการ์ดตู้เซฟ', () => {
  it.each([1, 2, 4, 6, 9])('%i คน: การ์ดครบทุกใบ และทุกคนมีการ์ด', (n) => {
    const holders = Array.from({ length: n }, (_, i) => `u${i}`);
    const all = new Set<number>();
    for (const u of holders) {
      const mine = safeCardsFor(6, holders, u);
      expect(mine.length).toBeGreaterThan(0);
      mine.forEach((i) => all.add(i));
    }
    expect(all.size).toBe(6);
  });
  it('คนที่ไม่ได้ออนไลน์ไม่ได้การ์ด', () => {
    expect(safeCardsFor(6, ['a', 'b'], 'zzz')).toEqual([]);
  });
});

describe('applyGame', () => {
  it('ไม่มีเกม → no-game', () => {
    expect(applyGame(null, { t: 'game.hint' }, 'u', 0, Math.random)).toEqual({ ok: false, reason: 'no-game' });
  });

  it('โหวตได้เฉพาะหน้าเลือกเกม กดซ้ำ = ถอน', () => {
    let g = openLobby(null);
    g = ok(applyGame(g, { t: 'game.vote', puzzle: 'pipes' }, 'a', 0, Math.random));
    g = ok(applyGame(g, { t: 'game.vote', puzzle: 'pipes' }, 'b', 0, Math.random));
    g = ok(applyGame(g, { t: 'game.vote', puzzle: 'safe' }, 'b', 0, Math.random));
    expect(g.votes).toEqual({ a: 'pipes', b: 'safe' });
    g = ok(applyGame(g, { t: 'game.vote', puzzle: 'pipes' }, 'a', 0, Math.random));
    expect(g.votes).toEqual({ b: 'safe' });
    // เปิดหน้าเลือกเกมซ้ำไม่ล้างโหวต
    expect(openLobby(g).votes).toEqual({ b: 'safe' });
    const started = startGame(g, 'lights', 5, mulberry32(3));
    expect(started.round).toBe(1);
    expect(applyGame(started, { t: 'game.vote', puzzle: 'safe' }, 'a', 0, Math.random)).toEqual({ ok: false, reason: 'not-lobby' });
  });

  it('ตู้เซฟ: หมุนหน้าปัดวนรอบ 0↔9 และหมุนถูกครบ = ปลดล็อก', () => {
    const p = generatePuzzle('safe', mulberry32(42)) as SafeFull;
    let g = playing(p);
    g = ok(applyGame(g, { t: 'game.dial', i: 0, d: -1 }, 'a', 10, Math.random));
    expect((g.puzzle as SafeFull).dials[0]).toBe(9);
    g = ok(applyGame(g, { t: 'game.dial', i: 0, d: 1 }, 'a', 10, Math.random));
    for (let i = 0; i < SAFE_DIGITS; i++) {
      for (let k = 0; k < p.code[i]!; k++) g = ok(applyGame(g, { t: 'game.dial', i, d: 1 }, i % 2 ? 'a' : 'b', 99, Math.random));
    }
    expect(g.stage).toBe('solved');
    expect(g.solvedAt).toBe(99);
    expect(g.helpers.a! + g.helpers.b!).toBe(g.moves);
    expect(applyGame(g, { t: 'game.dial', i: 0, d: 1 }, 'a', 100, Math.random)).toEqual({ ok: false, reason: 'not-playing' });
  });

  it('กดผิดเกม / เกินขอบ ถูกปฏิเสธ', () => {
    const g = playing(generatePuzzle('lights', mulberry32(1)));
    expect(applyGame(g, { t: 'game.dial', i: 0, d: 1 }, 'a', 0, Math.random)).toEqual({ ok: false, reason: 'wrong-puzzle' });
    expect(applyGame(g, { t: 'game.light', i: 999 }, 'a', 0, Math.random)).toEqual({ ok: false, reason: 'out-of-range' });
  });

  it('แผงไฟ: คำใบ้ชี้ช่องที่ต้องกด กดตามคำใบ้จนครบ = ปลดล็อก', () => {
    let g = playing(generatePuzzle('lights', mulberry32(9)));
    let presses = 0;
    while (g.stage === 'playing' && presses < 50) {
      const p = g.puzzle as LightsFull;
      const i = p.need.indexOf(true);
      g = ok(applyGame(g, { t: 'game.light', i }, 'a', 1, Math.random));
      presses++;
    }
    expect(g.stage).toBe('solved');
    expect(presses).toBe(LIGHTS_PRESSES);

    let h = playing(generatePuzzle('lights', mulberry32(10)));
    h = ok(applyGame(h, { t: 'game.hint' }, 'a', 1, Math.random));
    const hp = h.puzzle as LightsFull;
    expect(hp.hint).not.toBeNull();
    expect(hp.need[hp.hint!]).toBe(true);
    h = ok(applyGame(h, { t: 'game.light', i: hp.hint! }, 'a', 1, Math.random));
    expect((h.puzzle as LightsFull).hint).toBeNull();
    expect(h.hints).toBe(1);
  });

  it('ท่อน้ำ: คำใบ้หมุนท่อให้ถูกแล้วล็อก, เริ่มใหม่ไม่ปลดล็อกท่อนั้น', () => {
    let g = playing(generatePuzzle('pipes', mulberry32(5)));
    g = ok(applyGame(g, { t: 'game.hint' }, 'a', 1, Math.random));
    const p = g.puzzle as PipesFull;
    const i = p.locked.indexOf(true);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(rotateMask(p.tiles[i]!, p.rot[i]!)).toBe(rotateMask(p.tiles[i]!, p.sol[i]!));
    expect(applyGame(g, { t: 'game.pipe', i }, 'a', 1, Math.random)).toEqual({ ok: false, reason: 'tile-locked' });
    const other = p.locked.indexOf(false);
    g = ok(applyGame(g, { t: 'game.pipe', i: other }, 'a', 1, Math.random));
    g = ok(applyGame(g, { t: 'game.reset' }, 'a', 1, Math.random));
    const r = g.puzzle as PipesFull;
    expect(r.rot[other]).toBe(r.start[other]);
    expect(r.rot[i]).toBe(r.sol[i]);
    expect(g.moves).toBe(1);
  });

  it(`คำใบ้ใช้ได้ไม่เกิน ${GAME_HINTS_MAX} ครั้ง; ตู้เซฟเปิดทีละหลัก`, () => {
    const start = generatePuzzle('safe', mulberry32(77)) as SafeFull;
    // หน้าปัดทุกหลักผิดไว้ก่อน — หลักที่คำใบ้ไม่ได้เปิดจะยังผิด เกมจึงยังไม่จบ
    let g = playing({ ...start, dials: start.code.map((c) => (c + 1) % 10) });
    for (let k = 0; k < GAME_HINTS_MAX; k++) g = ok(applyGame(g, { t: 'game.hint' }, 'a', 1, Math.random));
    const p = g.puzzle as SafeFull;
    expect(p.shown.filter((s) => s !== null)).toHaveLength(GAME_HINTS_MAX);
    p.shown.forEach((s, i) => s !== null && expect(p.dials[i]).toBe(p.code[i]));
    expect(applyGame(g, { t: 'game.hint' }, 'a', 1, Math.random)).toEqual({ ok: false, reason: 'no-hints' });
  });
});

describe('applyMove (optimistic ฝั่ง client)', () => {
  it('ใช้กับโจทย์ที่ไม่มีเฉลยได้ และไม่แก้ object เดิม', () => {
    const full = generatePuzzle('lights', mulberry32(4)) as LightsFull;
    const { start: _s, need: _n, needStart: _ns, ...view } = full;
    const next = applyMove(view, { t: 'game.light', i: 12 });
    expect(typeof next).toBe('object');
    expect(next).not.toHaveProperty('need');
    expect(view.on).toEqual(full.on);
  });
});

describe('projectGame', () => {
  it('ตู้เซฟ: ไม่ส่งรหัส/การ์ดของคนอื่น จนกว่าจะปลดล็อก', () => {
    const p = generatePuzzle('safe', mulberry32(8)) as SafeFull;
    const g = playing(p);
    const holders = ['a', 'b', 'c'];
    const views = holders.map((u) => projectGame(g, { userId: u, anonymous: false }, holders));
    for (const v of views) {
      const json = JSON.stringify(v);
      expect(json).not.toContain('"code"');
      expect(json).not.toContain('"cards"');
      expect((v.puzzle as SafeView).myCards).toHaveLength(2);
      expect((v.puzzle as SafeView).cardTotal).toBe(6);
    }
    const solved = projectGame({ ...g, stage: 'solved' }, { userId: 'a', anonymous: false }, holders);
    expect((solved.puzzle as SafeView).code).toEqual(p.code);
  });

  it('แผงไฟ/ท่อน้ำ: ไม่ส่ง field เฉลย', () => {
    for (const id of ['lights', 'pipes'] as const) {
      const v = projectGame(playing(generatePuzzle(id, mulberry32(2))), { userId: 'a', anonymous: false }, ['a']);
      const json = JSON.stringify(v);
      for (const k of ['need', 'needStart', 'start', 'sol']) expect(json).not.toContain(`"${k}"`);
    }
  });

  it('โหวตเป็นจำนวนรวม + โหวตของตัวเอง, anonymous ไม่ส่งรายชื่อคนช่วย', () => {
    const g: GameState = { ...openLobby(null), votes: { a: 'safe', b: 'safe', c: 'pipes' }, helpers: { a: 3 } };
    const v = projectGame(g, { userId: 'c', anonymous: true }, ['a', 'b', 'c']);
    expect(v.votes).toEqual({ safe: 2, pipes: 1 });
    expect(v.myVote).toBe('pipes');
    expect(v).not.toHaveProperty('helpers');
    expect(projectGame(g, { userId: 'c', anonymous: false }, []).helpers).toEqual({ a: 3 });
  });
});

describe('zod', () => {
  const parse = (m: unknown) => ClientMessageSchema.safeParse(m).success;
  it('รับ intent เกมที่ถูกต้อง', () => {
    expect(parse({ t: 'game.vote', cid: 'x', puzzle: 'safe' })).toBe(true);
    expect(parse({ t: 'game.dial', cid: 'x', i: 3, d: -1 })).toBe(true);
    expect(parse({ t: 'game.light', cid: 'x', i: LIGHTS_SIZE * LIGHTS_SIZE - 1 })).toBe(true);
    expect(parse({ t: 'game.pipe', cid: 'x', i: 0 })).toBe(true);
    expect(parse({ t: 'host.game', op: 'open' })).toBe(true);
    expect(parse({ t: 'host.gameStart', puzzle: 'pipes' })).toBe(true);
  });
  it('ปฏิเสธค่าที่เกินขอบ / ไม่รู้จัก', () => {
    expect(parse({ t: 'game.vote', cid: 'x', puzzle: 'chess' })).toBe(false);
    expect(parse({ t: 'game.dial', cid: 'x', i: 0, d: 2 })).toBe(false);
    expect(parse({ t: 'game.dial', cid: 'x', i: SAFE_DIGITS, d: 1 })).toBe(false);
    expect(parse({ t: 'game.light', cid: 'x', i: LIGHTS_SIZE * LIGHTS_SIZE })).toBe(false);
    expect(parse({ t: 'game.pipe', cid: 'x', i: 1.5 })).toBe(false);
    expect(parse({ t: 'host.game', op: 'explode' })).toBe(false);
  });
});
