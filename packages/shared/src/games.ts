/**
 * เกมปริศนาหลัง retro (escape-room เล็กๆ) — logic ล้วน ใช้ร่วมกันทั้ง server และ client
 * server สร้างโจทย์ + ตัดสินว่าปลดล็อกแล้วหรือยัง (เฉลยไม่เคยออกจาก server)
 * client ใช้ applyMove ทำ optimistic update และ pipeFlow วาดน้ำไหล
 */
import { GAME_HINTS_MAX, LIGHTS_PRESSES, LIGHTS_SIZE, PIPES_H, PIPES_W, SAFE_DIGITS, SAFE_SYMBOL_COUNT } from './config.ts';
import { shuffled } from './rng.ts';
import type {
  GameIntent,
  GameState,
  GameView,
  LightsFull,
  LightsPublic,
  PipesFull,
  PipesPublic,
  PuzzleFull,
  PuzzleId,
  PuzzlePublic,
  PuzzleView,
  SafeCard,
  SafeFull,
} from './types.ts';

export interface PuzzleMeta {
  id: PuzzleId;
  emoji: string;
  name: string;
  blurb: string;
  /** 1–3 */
  level: number;
}

export const PUZZLES: PuzzleMeta[] = [
  {
    id: 'safe',
    emoji: '🔐',
    name: 'ตู้เซฟสัญลักษณ์',
    blurb: 'รหัส 4 หลักถูกแทนด้วยสัญลักษณ์ เบาะแสกระจายอยู่ในมือทุกคน ต้องรวมข้อมูลกันถึงจะเปิดได้',
    level: 2,
  },
  {
    id: 'lights',
    emoji: '💡',
    name: 'แผงไฟดับ',
    blurb: 'กดสวิตช์หนึ่งดวง ดวงข้างเคียงจะสลับตาม ทำให้ไฟติดครบทั้ง 25 ดวง',
    level: 2,
  },
  {
    id: 'pipes',
    emoji: '🚰',
    name: 'ท่อน้ำปริศนา',
    blurb: 'หมุนท่อต่อเส้นทางจาก IN ไป OUT ทุกคนหมุนพร้อมกันได้',
    level: 1,
  },
];
export const PUZZLE_IDS = PUZZLES.map((p) => p.id) as [PuzzleId, ...PuzzleId[]];

export type GameReason = 'no-game' | 'not-lobby' | 'not-playing' | 'wrong-puzzle' | 'no-hints' | 'tile-locked' | 'out-of-range';

// ================================================================ ตู้เซฟ

export const SAFE_SYMBOLS = ['🌙', '⭐', '🍀', '🔥', '💎', '🍄', '🐟', '🎈', '🔔', '🌵', '🍩', '⚓'];

function makeSafe(rand: () => number): SafeFull {
  const syms = shuffled(SAFE_SYMBOLS, rand).slice(0, SAFE_SYMBOL_COUNT);
  const val = syms.map(() => Math.floor(rand() * 10));
  const order = shuffled(
    syms.map((_, i) => i),
    rand,
  );
  const cards: SafeCard[] = [];
  order.forEach((idx, k) => {
    const sym = syms[idx]!;
    // 2 ใบแรกบอกตรงๆ ที่เหลือส่วนใหญ่อ้างถึงสัญลักษณ์ที่ "บอกไปแล้ว" (ไม่วนกันเอง จึงแก้ได้เสมอ)
    if (k >= 2 && rand() > 0.3) {
      const ref = order[Math.floor(rand() * k)]!;
      const delta = val[idx]! - val[ref]!;
      if (delta !== 0 && Math.abs(delta) <= 6) {
        cards.push({ sym, ref: syms[ref]!, delta });
        return;
      }
    }
    cards.push({ sym, eq: val[idx]! });
  });
  const lockIdx = shuffled(
    syms.map((_, i) => i),
    rand,
  ).slice(0, SAFE_DIGITS);
  const code = lockIdx.map((i) => val[i]!);
  // หน้าปัดเริ่มที่ 0000 — ห้ามเป็นเฉลยตั้งแต่แรก
  if (!code.some((d) => d !== 0)) code[0] = val[lockIdx[0]!] = 1 + Math.floor(rand() * 9);
  return {
    kind: 'safe',
    lock: lockIdx.map((i) => syms[i]!),
    dials: code.map(() => 0),
    shown: code.map(() => null),
    code,
    // แจกแบบสุ่ม ไม่ให้ใบแรก (บอกตรงๆ) ไปอยู่กับคนแรกเสมอ
    cards: shuffled(fixCards(cards, syms, val), rand),
  };
}

/** แก้กรณีเปลี่ยนค่าเฉลยหลังสร้างการ์ด (code 0000) — สร้างการ์ดจากค่าจริงอีกรอบ */
function fixCards(cards: SafeCard[], syms: string[], val: number[]): SafeCard[] {
  const v = (s: string) => val[syms.indexOf(s)]!;
  return cards.map((c) => {
    if (c.eq !== undefined) return { sym: c.sym, eq: v(c.sym) };
    const delta = v(c.sym) - v(c.ref!);
    return delta === 0 ? { sym: c.sym, eq: v(c.sym) } : { sym: c.sym, ref: c.ref!, delta };
  });
}

/**
 * แจกการ์ดให้คนที่ออนไลน์ (เรียงตามลำดับเข้าห้อง):
 * คนน้อยกว่าการ์ด → ถือหลายใบ, คนมากกว่าการ์ด → บางคนถือใบซ้ำกัน
 */
export function safeCardsFor(total: number, holders: readonly string[], userId: string): number[] {
  const idx = holders.indexOf(userId);
  const n = holders.length;
  if (idx < 0 || n === 0 || total === 0) return [];
  if (n >= total) return [idx % total];
  const out: number[] = [];
  for (let i = 0; i < total; i++) if (i % n === idx) out.push(i);
  return out;
}

// ================================================================ แผงไฟ

/** กดสวิตช์ i → สลับตัวเองและช่องติดกัน 4 ทิศ */
export function lightsPress(on: readonly boolean[], size: number, i: number): boolean[] {
  const next = [...on];
  const r = Math.floor(i / size);
  const c = i % size;
  for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const rr = r + dr;
    const cc = c + dc;
    if (rr >= 0 && rr < size && cc >= 0 && cc < size) next[rr * size + cc] = !next[rr * size + cc];
  }
  return next;
}

function makeLights(rand: () => number): LightsFull {
  const n = LIGHTS_SIZE * LIGHTS_SIZE;
  // เริ่มจากไฟติดครบ แล้วกดสุ่ม → กดชุดเดิมซ้ำก็กลับมาติดครบ (แก้ได้เสมอ)
  const presses = shuffled(
    Array.from({ length: n }, (_, i) => i),
    rand,
  ).slice(0, LIGHTS_PRESSES);
  let on = Array<boolean>(n).fill(true);
  const need = Array<boolean>(n).fill(false);
  for (const p of presses) {
    on = lightsPress(on, LIGHTS_SIZE, p);
    need[p] = true;
  }
  return { kind: 'lights', size: LIGHTS_SIZE, on, hint: null, start: [...on], need, needStart: [...need] };
}

// ================================================================ ท่อน้ำ

export const DIR = { N: 1, E: 2, S: 4, W: 8 } as const;

/** หมุนตามเข็มนาฬิกา r ครั้ง: N→E→S→W */
export function rotateMask(m: number, r: number): number {
  let x = m;
  for (let k = 0; k < ((r % 4) + 4) % 4; k++) x = ((x << 1) | (x >> 3)) & 15;
  return x;
}

export function pipeMask(p: Pick<PipesPublic, 'tiles' | 'rot'>, i: number): number {
  return rotateMask(p.tiles[i]!, p.rot[i]!);
}

const STEPS = [
  [DIR.N, -1, 0, DIR.S],
  [DIR.E, 0, 1, DIR.W],
  [DIR.S, 1, 0, DIR.N],
  [DIR.W, 0, -1, DIR.E],
] as const;

/** ช่องที่น้ำไหลถึง (จากก๊อกซ้าย) และน้ำออกถึงแม่กุญแจทางขวาหรือยัง */
export function pipeFlow(p: PipesPublic): { wet: boolean[]; done: boolean } {
  const wet = Array<boolean>(p.w * p.h).fill(false);
  const start = p.src * p.w;
  if (!(pipeMask(p, start) & DIR.W)) return { wet, done: false };
  const stack = [start];
  wet[start] = true;
  while (stack.length) {
    const i = stack.pop()!;
    const m = pipeMask(p, i);
    const r = Math.floor(i / p.w);
    const c = i % p.w;
    for (const [bit, dr, dc, back] of STEPS) {
      if (!(m & bit)) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= p.h || cc < 0 || cc >= p.w) continue;
      const j = rr * p.w + cc;
      if (wet[j] || !(pipeMask(p, j) & back)) continue;
      wet[j] = true;
      stack.push(j);
    }
  }
  const end = p.dst * p.w + p.w - 1;
  return { wet, done: wet[end]! && !!(pipeMask(p, end) & DIR.E) };
}

/** ท่อตรง (N|S) และท่องอ (N|E) — มุมหมุนที่ทำให้ได้ช่องเปิดตามต้องการ */
function shapeFor(mask: number): { base: number; rot: number } {
  for (const base of [DIR.N | DIR.S, DIR.N | DIR.E]) {
    for (let r = 0; r < 4; r++) if (rotateMask(base, r) === mask) return { base, rot: r };
  }
  throw new Error(`no pipe shape for ${mask}`);
}

function makePipes(rand: () => number): PipesFull {
  const w = PIPES_W;
  const h = PIPES_H;
  const src = Math.floor(rand() * h);
  const dst = Math.floor(rand() * h);
  // เส้นทางเฉลย: DFS แบบสุ่มจากก๊อกไปแม่กุญแจ (visited ถาวร → เส้นทางไม่ทับตัวเอง)
  const target = dst * w + w - 1;
  const parent = new Map<number, number>([[src * w, -1]]);
  const stack = [src * w];
  while (stack.length) {
    const i = stack[stack.length - 1]!;
    if (i === target) break;
    const r = Math.floor(i / w);
    const c = i % w;
    const next = shuffled(STEPS, rand)
      .map(([, dr, dc]) => [r + dr, c + dc] as const)
      .filter(([rr, cc]) => rr >= 0 && rr < h && cc >= 0 && cc < w && !parent.has(rr * w + cc));
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [rr, cc] = next[0]!;
    parent.set(rr * w + cc, i);
    stack.push(rr * w + cc);
  }
  const path: number[] = [];
  for (let i = target; i !== -1; i = parent.get(i)!) path.unshift(i);

  const tiles = Array<number>(w * h);
  const sol = Array<number>(w * h).fill(-1);
  const dirTo = (a: number, b: number) => (b === a - w ? DIR.N : b === a + w ? DIR.S : b === a + 1 ? DIR.E : DIR.W);
  path.forEach((cell, k) => {
    const inDir = k === 0 ? DIR.W : dirTo(cell, path[k - 1]!);
    const outDir = k === path.length - 1 ? DIR.E : dirTo(cell, path[k + 1]!);
    const { base, rot } = shapeFor(inDir | outDir);
    tiles[cell] = base;
    sol[cell] = rot;
  });
  // ช่องอื่นเป็นท่อหลอก (ตรง / งอ / สามทาง)
  const decoys = [DIR.N | DIR.S, DIR.N | DIR.E, DIR.N | DIR.E | DIR.S];
  for (let i = 0; i < w * h; i++) if (sol[i] === -1) tiles[i] = decoys[Math.floor(rand() * decoys.length)]!;

  const rot = tiles.map(() => Math.floor(rand() * 4));
  const p: PipesFull = { kind: 'pipes', w, h, src, dst, tiles, rot, locked: tiles.map(() => false), start: [], sol };
  // ห้ามต่อถึงตั้งแต่แรก: หมุนท่อบนเส้นทางให้ผิดไปหนึ่งช่อง
  if (pipeFlow(p).done) {
    const cell = path[Math.floor(path.length / 2)]!;
    rot[cell] = (sol[cell]! + 1) % 4;
  }
  p.start = [...rot];
  return p;
}

// ================================================================ ทั่วไป

export function generatePuzzle(id: PuzzleId, rand: () => number): PuzzleFull {
  switch (id) {
    case 'safe':
      return makeSafe(rand);
    case 'lights':
      return makeLights(rand);
    case 'pipes':
      return makePipes(rand);
  }
}

export function isSolved(p: PuzzleFull): boolean {
  switch (p.kind) {
    case 'safe':
      return p.dials.every((d, i) => d === p.code[i]);
    case 'lights':
      return p.on.every(Boolean);
    case 'pipes':
      return pipeFlow(p).done;
  }
}

type MoveIntent = Extract<GameIntent, { t: 'game.dial' | 'game.light' | 'game.pipe' }>;

/**
 * การกดบนโจทย์ (ใช้ได้ทั้งโจทย์เต็มบน server และโจทย์ที่ client เห็น) — คืน object ใหม่หรือเหตุผลที่กดไม่ได้
 * field ลับ (need) ถูกอัปเดตด้วยถ้ามี
 */
export function applyMove<P extends PuzzlePublic>(p: P, a: MoveIntent): P | GameReason {
  switch (a.t) {
    case 'game.dial': {
      if (p.kind !== 'safe') return 'wrong-puzzle';
      if (a.i < 0 || a.i >= p.dials.length) return 'out-of-range';
      const dials = [...p.dials];
      dials[a.i] = (dials[a.i]! + a.d + 10) % 10;
      return { ...p, dials };
    }
    case 'game.light': {
      if (p.kind !== 'lights') return 'wrong-puzzle';
      if (a.i < 0 || a.i >= p.on.length) return 'out-of-range';
      const next = { ...p, on: lightsPress(p.on, p.size, a.i), hint: p.hint === a.i ? null : p.hint };
      if ('need' in p) {
        const need = [...(p as LightsFull).need];
        need[a.i] = !need[a.i];
        return { ...next, need };
      }
      return next;
    }
    case 'game.pipe': {
      if (p.kind !== 'pipes') return 'wrong-puzzle';
      if (a.i < 0 || a.i >= p.rot.length) return 'out-of-range';
      if (p.locked[a.i]) return 'tile-locked';
      const rot = [...p.rot];
      rot[a.i] = (rot[a.i]! + 1) % 4;
      return { ...p, rot };
    }
  }
}

/** เปิดคำใบ้ 1 ข้อ (server เท่านั้น — ต้องรู้เฉลย) */
function giveHint(p: PuzzleFull, rand: () => number): PuzzleFull | null {
  const pick = <T>(xs: T[]) => (xs.length ? xs[Math.floor(rand() * xs.length)]! : undefined);
  switch (p.kind) {
    case 'safe': {
      // เปิดหลักที่ยังไม่รู้ และหมุนหน้าปัดให้ตรงด้วย
      const i = pick(p.shown.map((s, k) => (s === null ? k : -1)).filter((k) => k >= 0));
      if (i === undefined) return null;
      const shown = [...p.shown];
      shown[i] = p.code[i]!;
      const dials = [...p.dials];
      dials[i] = p.code[i]!;
      return { ...p, shown, dials };
    }
    case 'lights': {
      const i = pick(p.need.map((n, k) => (n ? k : -1)).filter((k) => k >= 0));
      if (i === undefined) return null;
      return { ...p, hint: i };
    }
    case 'pipes': {
      // ท่อบนเส้นทางเฉลยที่ยังหันผิด → หมุนให้ถูกแล้วล็อกไว้
      const wrong = p.sol
        .map((s, k) => (s >= 0 && !p.locked[k] && rotateMask(p.tiles[k]!, p.rot[k]!) !== rotateMask(p.tiles[k]!, s) ? k : -1))
        .filter((k) => k >= 0);
      const i = pick(wrong);
      if (i === undefined) return null;
      const rot = [...p.rot];
      rot[i] = p.sol[i]!;
      const locked = [...p.locked];
      locked[i] = true;
      return { ...p, rot, locked };
    }
  }
}

function resetPuzzle(p: PuzzleFull): PuzzleFull {
  switch (p.kind) {
    case 'safe':
      return { ...p, dials: p.shown.map((s) => s ?? 0) };
    case 'lights':
      return { ...p, on: [...p.start], need: [...p.needStart], hint: null };
    case 'pipes':
      // ท่อที่คำใบ้ล็อกไว้ยังคงถูกอยู่
      return { ...p, rot: p.start.map((r, i) => (p.locked[i] ? p.sol[i]! : r)) };
  }
}

// ================================================================ state ของเกม

export function openLobby(prev: GameState | null): GameState {
  return {
    stage: 'lobby',
    round: prev?.round ?? 0,
    votes: prev?.stage === 'lobby' ? prev.votes : {},
    puzzle: null,
    startedAt: null,
    solvedAt: null,
    moves: 0,
    hints: 0,
    helpers: {},
  };
}

export function startGame(prev: GameState | null, id: PuzzleId, now: number, rand: () => number): GameState {
  return {
    stage: 'playing',
    round: (prev?.round ?? 0) + 1,
    votes: {},
    puzzle: generatePuzzle(id, rand),
    startedAt: now,
    solvedAt: null,
    moves: 0,
    hints: 0,
    helpers: {},
  };
}

export type GameResult = { ok: true; game: GameState; changed: boolean } | { ok: false; reason: GameReason };

/** intent ของผู้เล่น (ทุกคนในห้อง) — server ใช้ตัดสิน */
export function applyGame(g: GameState | null, a: GameIntent, userId: string, now: number, rand: () => number): GameResult {
  if (!g) return { ok: false, reason: 'no-game' };
  if (a.t === 'game.vote') {
    if (g.stage !== 'lobby') return { ok: false, reason: 'not-lobby' };
    const votes = { ...g.votes };
    // กดเกมเดิมซ้ำ = ถอนโหวต
    if (votes[userId] === a.puzzle) delete votes[userId];
    else votes[userId] = a.puzzle;
    return { ok: true, game: { ...g, votes }, changed: true };
  }
  if (g.stage !== 'playing' || !g.puzzle) return { ok: false, reason: 'not-playing' };

  let puzzle: PuzzleFull;
  let counts = true;
  if (a.t === 'game.hint') {
    if (g.hints >= GAME_HINTS_MAX) return { ok: false, reason: 'no-hints' };
    const next = giveHint(g.puzzle, rand);
    if (!next) return { ok: false, reason: 'no-hints' };
    puzzle = next;
    counts = false;
  } else if (a.t === 'game.reset') {
    puzzle = resetPuzzle(g.puzzle);
    counts = false;
  } else {
    const next = applyMove(g.puzzle, a);
    if (typeof next === 'string') return { ok: false, reason: next };
    puzzle = next;
  }

  const solved = isSolved(puzzle);
  return {
    ok: true,
    changed: true,
    game: {
      ...g,
      puzzle,
      stage: solved ? 'solved' : 'playing',
      solvedAt: solved ? now : null,
      moves: g.moves + (counts ? 1 : 0),
      hints: g.hints + (a.t === 'game.hint' ? 1 : 0),
      helpers: { ...g.helpers, [userId]: (g.helpers[userId] ?? 0) + 1 },
    },
  };
}

export interface GameViewer {
  userId: string;
  anonymous: boolean;
}

function projectPuzzle(p: PuzzleFull, solved: boolean, v: GameViewer, holders: readonly string[]): PuzzleView {
  switch (p.kind) {
    case 'safe': {
      const { code, cards, ...pub } = p;
      return {
        ...pub,
        myCards: safeCardsFor(cards.length, holders, v.userId).map((i) => cards[i]!),
        cardTotal: cards.length,
        ...(solved ? { code } : {}),
      };
    }
    case 'lights': {
      const { start: _s, need: _n, needStart: _ns, ...pub } = p;
      return pub;
    }
    case 'pipes': {
      const { start: _s, sol: _sol, ...pub } = p;
      return pub;
    }
  }
}

/**
 * ตัวกรองเกมต่อคน — ทางเดียวที่ state เกมออกจาก server
 * @param holders userId ที่ออนไลน์เรียงตามลำดับเข้าห้อง (ใช้แจกการ์ดตู้เซฟ)
 */
export function projectGame(g: GameState, v: GameViewer, holders: readonly string[]): GameView {
  const votes: Partial<Record<PuzzleId, number>> = {};
  for (const id of Object.values(g.votes)) votes[id] = (votes[id] ?? 0) + 1;
  return {
    stage: g.stage,
    round: g.round,
    startedAt: g.startedAt,
    solvedAt: g.solvedAt,
    moves: g.moves,
    hints: g.hints,
    votes,
    myVote: g.votes[v.userId] ?? null,
    puzzle: g.puzzle ? projectPuzzle(g.puzzle, g.stage === 'solved', v, holders) : null,
    ...(v.anonymous ? {} : { helpers: g.helpers }),
  };
}
