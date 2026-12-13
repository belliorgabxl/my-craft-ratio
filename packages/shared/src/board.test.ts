import { describe, expect, it } from 'vitest';
import { applyIntent, type BoardState } from './reducer.ts';
import { checkNote, checkSticker, type ActorCtx } from './permissions.ts';
import { projectNote, projectSticker } from './projection.ts';
import { sortLayout } from './layout.ts';
import type { Note, Phase, RoomSettings } from './types.ts';

const settings: RoomSettings = {
  anonymous: false, defaultVisibility: 'private', votesPerPerson: 2, stickersEnabled: true,
  hostCanArrangeWhenLocked: true, pickIncludeNoNotes: false, speakSeconds: 60, musicControl: 'everyone', maxUsers: 150,
};
const ctx = (userId: string, phase: Phase, isHost = false, extra: Partial<ActorCtx> = {}): ActorCtx => ({
  userId, isHost, phase, everRevealed: false, settings, ...extra,
});
const fresh = (): BoardState => ({ notes: new Map(), stickers: new Map(), nextZ: 1 });
const COLOR = '#FFF3B0';

function withNote(author = 'alice', text = 'ความลับ'): BoardState {
  const s = fresh();
  applyIntent(s, { t: 'note.create', id: 'note00001', x: 10, y: 20, color: COLOR }, ctx(author, 'writing'), 0);
  applyIntent(s, { t: 'note.text', id: 'note00001', text }, ctx(author, 'writing'), 0);
  return s;
}

describe('permissions: role × phase', () => {
  const own = { authorId: 'p' };
  const other = { authorId: 'x' };
  const phases: Phase[] = ['writing', 'revealed', 'voting', 'done'];

  it.each(phases)('participant ในช่วง %s', (phase) => {
    const c = ctx('p', phase);
    const w = phase === 'writing';
    expect(checkNote('note.create', c, null) === null).toBe(w);
    for (const t of ['note.move', 'note.text', 'note.color', 'note.visibility', 'note.delete'] as const) {
      expect(checkNote(t, c, own) === null, `${t} own`).toBe(w);
      expect(checkNote(t, c, other), `${t} other`).not.toBeNull();
    }
    expect(checkNote('vote', c, other) === null).toBe(phase === 'voting');
    expect(checkSticker('sticker.add', c, null) === null).toBe(w);
    expect(checkSticker('sticker.remove', c, { ownerId: 'p' }) === null).toBe(w);
    expect(checkSticker('sticker.remove', c, { ownerId: 'x' })).not.toBeNull();
  });

  it.each(phases)('host ในช่วง %s', (phase) => {
    const c = ctx('h', phase, true);
    expect(checkNote('note.delete', c, other)).toBeNull(); // ลบของคนอื่นได้ทุกช่วง
    expect(checkNote('note.move', c, other)).toBeNull(); // จัดเรียงได้ (setting เปิด)
    expect(checkNote('note.text', c, other)).toBe('not-owner'); // แก้ข้อความคนอื่นไม่ได้
    expect(checkSticker('sticker.remove', c, { ownerId: 'x' })).toBeNull();
  });

  it('ปิด hostCanArrangeWhenLocked → host ย้ายการ์ดตอนล็อกไม่ได้', () => {
    const c = ctx('h', 'revealed', true, { settings: { ...settings, hostCanArrangeWhenLocked: false } });
    expect(checkNote('note.move', c, { authorId: 'x' })).not.toBeNull();
  });

  it('ปิดสติ๊กเกอร์ → participant แปะไม่ได้ แต่ host ได้', () => {
    const off = { ...settings, stickersEnabled: false };
    expect(checkSticker('sticker.add', ctx('p', 'writing', false, { settings: off }), null)).toBe('stickers-disabled');
    expect(checkSticker('sticker.add', ctx('h', 'writing', true, { settings: off }), null)).toBeNull();
  });
});

describe('reducer', () => {
  it('โน๊ตใหม่ใช้ defaultVisibility, หลังเคย reveal เป็น public', () => {
    const s = fresh();
    applyIntent(s, { t: 'note.create', id: 'aaaaaaaa1', x: 0, y: 0, color: COLOR }, ctx('a', 'writing'), 0);
    applyIntent(s, { t: 'note.create', id: 'aaaaaaaa2', x: 0, y: 0, color: COLOR }, ctx('a', 'writing', false, { everRevealed: true }), 0);
    expect(s.notes.get('aaaaaaaa1')!.visibility).toBe('private');
    expect(s.notes.get('aaaaaaaa2')!.visibility).toBe('public');
  });

  it('หลังล็อก participant แก้/ย้าย/ลบไม่ได้', () => {
    const s = withNote('a');
    for (const i of [
      { t: 'note.text', id: 'note00001', text: 'x' },
      { t: 'note.move', id: 'note00001', x: 1, y: 1 },
      { t: 'note.delete', id: 'note00001' },
    ] as const) {
      expect(applyIntent(s, i, ctx('a', 'revealed'), 0)).toEqual({ ok: false, reason: 'locked' });
    }
    expect(s.notes.get('note00001')!.text).toBe('ความลับ');
  });

  it('id ซ้ำถูกปฏิเสธ', () => {
    const s = withNote();
    expect(applyIntent(s, { t: 'note.create', id: 'note00001', x: 0, y: 0, color: COLOR }, ctx('b', 'writing'), 0)).toEqual({ ok: false, reason: 'exists' });
  });

  it('โหวต: กด = +1, กดซ้ำ = ถอน, จำกัดแต้มต่อคน', () => {
    const s = fresh();
    for (const id of ['vvvvvvvv1', 'vvvvvvvv2', 'vvvvvvvv3'])
      applyIntent(s, { t: 'note.create', id, x: 0, y: 0, color: COLOR }, ctx('a', 'writing'), 0);
    const v = ctx('b', 'voting');
    expect(applyIntent(s, { t: 'vote', noteId: 'vvvvvvvv1' }, v, 0).ok).toBe(true);
    expect(applyIntent(s, { t: 'vote', noteId: 'vvvvvvvv2' }, v, 0).ok).toBe(true);
    expect(applyIntent(s, { t: 'vote', noteId: 'vvvvvvvv3' }, v, 0)).toEqual({ ok: false, reason: 'no-votes-left' });
    applyIntent(s, { t: 'vote', noteId: 'vvvvvvvv1' }, v, 0); // ถอน
    expect(s.notes.get('vvvvvvvv1')!.votes).toEqual({});
    expect(applyIntent(s, { t: 'vote', noteId: 'vvvvvvvv3' }, v, 0).ok).toBe(true);
  });

  it('จำกัดจำนวนโน๊ตต่อคน', () => {
    const s = fresh();
    let last;
    for (let i = 0; i < 51; i++) last = applyIntent(s, { t: 'note.create', id: `lim${String(i).padStart(6, '0')}`, x: 0, y: 0, color: COLOR }, ctx('a', 'writing'), 0);
    expect(last).toEqual({ ok: false, reason: 'limit' });
  });
});

describe('projection (privacy)', () => {
  const note = (): Note => withNote('alice', 'ความลับสุดยอด').notes.get('note00001')!;

  it('โน๊ต private ของคนอื่นช่วง writing: ไม่มี text/ความยาว/votes', () => {
    const v = projectNote(note(), { userId: 'bob', phase: 'writing', anonymous: false });
    expect(v).toEqual({ id: 'note00001', x: 10, y: 20, z: 1, color: COLOR, mine: false, authorId: 'alice', hidden: true });
    expect(JSON.stringify(v)).not.toContain('ความลับ');
  });

  it('เจ้าของเห็นข้อความตัวเอง', () => {
    const v = projectNote(note(), { userId: 'alice', phase: 'writing', anonymous: false });
    expect(v.hidden).toBe(false);
    expect(v.mine).toBe(true);
  });

  it('anonymous ตัด authorId ทุก phase แต่ยังบอก mine', () => {
    for (const phase of ['writing', 'revealed'] as const) {
      expect(projectNote(note(), { userId: 'bob', phase, anonymous: true })).not.toHaveProperty('authorId');
    }
    expect(projectNote(note(), { userId: 'alice', phase: 'writing', anonymous: true }).mine).toBe(true);
    const st = projectSticker({ id: 's1', ownerId: 'alice', key: 'retro/fire', x: 0, y: 0, z: 1, scale: 1, rotation: 0 }, { userId: 'bob', phase: 'writing', anonymous: true });
    expect(st).not.toHaveProperty('ownerId');
  });

  it('โน๊ต public เห็นได้ทุกคน พร้อม votes รวม และ myVotes', () => {
    const n = { ...note(), visibility: 'public' as const, votes: { bob: 1, carol: 1 } };
    const v = projectNote(n, { userId: 'bob', phase: 'voting', anonymous: false });
    expect(v).toMatchObject({ hidden: false, text: 'ความลับสุดยอด', votes: 2, myVotes: 1 });
  });
});

describe('sortLayout', () => {
  it('เรียงตามคะแนนในคอลัมน์เดิม', () => {
    const pos = sortLayout('went-well', [
      { id: 'a', x: 50, y: 900, votes: 1 },
      { id: 'b', x: 60, y: 300, votes: 5 },
      { id: 'c', x: 700, y: 300, votes: 0 },
    ]);
    expect(pos.get('b')!.y).toBeLessThanOrEqual(pos.get('a')!.y);
    expect(pos.get('b')!.x).toBeLessThan(pos.get('a')!.x + 1);
    expect(pos.get('c')!.x).toBeGreaterThan(560);
  });
});
