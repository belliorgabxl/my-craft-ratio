import { describe, expect, it } from 'vitest';
import { ELEMENT_TEXT_MAX } from './config.ts';
import { ELEMENT_COLORS, IMAGE_KEY, TEXT_KEY, editElement, normalizeElement } from './elements.ts';
import { addTrack, applyMusic, canAddTrack, emptyMusic, musicPosition, parseYouTubeId } from './music.ts';
import { applyIntent, type BoardState } from './reducer.ts';
import { checkSticker, type ActorCtx } from './permissions.ts';
import { ClientMessageSchema } from './protocol.ts';
import type { MusicState, MusicTrack, Phase, RoomSettings } from './types.ts';
import { MUSIC_LEAD_MS, MUSIC_PER_USER } from './config.ts';

const settings: RoomSettings = {
  anonymous: false, defaultVisibility: 'private', votesPerPerson: 2, stickersEnabled: true,
  hostCanArrangeWhenLocked: true, pickIncludeNoNotes: false, speakSeconds: 60, musicControl: 'everyone', maxUsers: 150,
};
const ctx = (userId: string, phase: Phase = 'writing', isHost = false): ActorCtx => ({ userId, isHost, phase, everRevealed: false, settings });
const fresh = (): BoardState => ({ notes: new Map(), stickers: new Map(), nextZ: 1 });
const xf = { x: 0, y: 0, scale: 1, rotation: 0 };
const RED = ELEMENT_COLORS[0];
const BLUE = '#1C7ED6';

describe('elements: normalizeElement', () => {
  it('ป้ายข้อความต้องมีข้อความ, ตัดช่องว่างซ้ำ, สีที่ไม่รู้จัก → สีแรก', () => {
    expect(normalizeElement(TEXT_KEY, { text: '   ' })).toBeNull();
    expect(normalizeElement(TEXT_KEY, { text: '  ไว้   คุยกัน \n', color: '#123456' })).toEqual({ text: 'ไว้ คุยกัน', color: RED });
    expect(normalizeElement(TEXT_KEY, { text: 'x'.repeat(200), color: BLUE })!.text).toHaveLength(ELEMENT_TEXT_MAX);
  });

  it('รูปทรง: ต้องเป็น key ที่รู้จัก, ข้อความเฉพาะบับเบิล', () => {
    expect(normalizeElement('shape/nope', { color: BLUE })).toBeNull();
    expect(normalizeElement('shape/arrow', { color: BLUE, text: 'ไม่ควรมี' })).toEqual({ color: BLUE });
    expect(normalizeElement('shape/bubble', { color: BLUE, text: 'สวัสดี' })).toEqual({ color: BLUE, text: 'สวัสดี' });
  });

  it('สติ๊กเกอร์ปกติตัด field เสริมทิ้ง, รูปภาพต้องมี img', () => {
    expect(normalizeElement('retro/fire', { text: 'x', color: BLUE, img: { id: 'a', w: 1, h: 1 } })).toEqual({});
    expect(normalizeElement(IMAGE_KEY, {})).toBeNull();
    expect(normalizeElement(IMAGE_KEY, { img: { id: 'abc', w: 4, h: 3 }, text: 'x' })).toEqual({ img: { id: 'abc', w: 4, h: 3 } });
  });

  it('แก้ไข: ข้อความแก้ได้เฉพาะป้าย/บับเบิล, ล้างข้อความป้ายไม่ได้', () => {
    expect(editElement(TEXT_KEY, { text: 'a', color: RED }, { color: BLUE })).toEqual({ text: 'a', color: BLUE });
    expect(editElement(TEXT_KEY, { text: 'a', color: RED }, { text: ' ' })).toBeNull();
    expect(editElement('shape/arrow', { color: RED }, { text: 'x' })).toBeNull();
    expect(editElement('shape/arrow', { color: RED }, { color: BLUE })).toEqual({ color: BLUE });
    expect(editElement('retro/fire', {}, { color: BLUE })).toBeNull();
  });
});

describe('elements: reducer + permissions', () => {
  it('แปะป้ายข้อความ แล้วเจ้าของแก้ข้อความ/สีได้', () => {
    const s = fresh();
    expect(applyIntent(s, { t: 'sticker.add', id: 'el000001', key: TEXT_KEY, ...xf, text: 'WIP', color: BLUE }, ctx('a'), 0).ok).toBe(true);
    expect(s.stickers.get('el000001')).toMatchObject({ text: 'WIP', color: BLUE, ownerId: 'a' });
    expect(applyIntent(s, { t: 'sticker.edit', id: 'el000001', text: 'Done' }, ctx('a'), 0).ok).toBe(true);
    expect(s.stickers.get('el000001')!.text).toBe('Done');
  });

  it('ป้ายไม่มีข้อความ → invalid', () => {
    const r = applyIntent(fresh(), { t: 'sticker.add', id: 'el000001', key: TEXT_KEY, ...xf, text: '' }, ctx('a'), 0);
    expect(r).toEqual({ ok: false, reason: 'invalid' });
  });

  it('คนอื่น (รวมถึง host) แก้ข้อความไม่ได้, เจ้าของแก้ไม่ได้หลังล็อก', () => {
    expect(checkSticker('sticker.edit', ctx('b'), { ownerId: 'a' })).toBe('not-owner');
    expect(checkSticker('sticker.edit', ctx('h', 'writing', true), { ownerId: 'a' })).toBe('not-owner');
    expect(checkSticker('sticker.edit', ctx('a', 'revealed'), { ownerId: 'a' })).toBe('locked');
    expect(checkSticker('sticker.edit', ctx('a'), { ownerId: 'a' })).toBeNull();
  });
});

describe('protocol: zod', () => {
  const ok = (m: unknown) => ClientMessageSchema.safeParse(m).success;
  it('sticker.add รับ text/color/img ที่ถูกรูปแบบ', () => {
    expect(ok({ t: 'sticker.add', cid: 'c', id: 'el000001', key: 'custom/text', ...xf, text: 'hi', color: BLUE })).toBe(true);
    expect(ok({ t: 'sticker.add', cid: 'c', id: 'el000001', key: 'custom/text', ...xf, text: 'hi', color: '#000000' })).toBe(false);
    expect(ok({ t: 'sticker.add', cid: 'c', id: 'el000001', key: 'custom/image', ...xf, img: { id: 'A'.repeat(16), w: 800, h: 600 } })).toBe(true);
    expect(ok({ t: 'sticker.add', cid: 'c', id: 'el000001', key: 'custom/image', ...xf, img: { id: '../etc', w: 800, h: 600 } })).toBe(false);
  });
  it('music.add / music.ended', () => {
    expect(ok({ t: 'music.add', cid: 'c', url: 'https://youtu.be/dQw4w9WgXcQ' })).toBe(true);
    expect(ok({ t: 'music.add', cid: 'c', url: '' })).toBe(false);
    expect(ok({ t: 'music.ended', cid: 'c', trackId: 'trk00001', error: true })).toBe(true);
  });
});

describe('music: parseYouTubeId', () => {
  const ID = 'dQw4w9WgXcQ';
  it.each([
    ID,
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://www.youtube.com/watch?list=PL123&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://music.youtube.com/watch?v=${ID}&si=abc`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=xyz`,
    `youtu.be/${ID}`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}?autoplay=1`,
    `https://www.youtube.com/live/${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('%s', (url) => expect(parseYouTubeId(url)).toBe(ID));

  it.each(['', 'hello', 'https://vimeo.com/123', 'https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ', 'https://www.youtube.com/watch?v=short', 'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ'])(
    'ไม่ใช่: %s',
    (url) => expect(parseYouTubeId(url)).toBeNull(),
  );
});

describe('music: state', () => {
  const track = (id: string, by = 'a'): MusicTrack => ({ id, videoId: 'dQw4w9WgXcQ', title: id, author: '', addedBy: by });
  const any = { userId: 'a', canControl: true };
  const withQueue = (...ids: string[]): MusicState => ({ ...emptyMusic(), queue: ids.map((i) => track(i)) });
  const run = (m: MusicState, i: Parameters<typeof applyMusic>[1], a = any, now = 0) => {
    const r = applyMusic(m, i, a, now);
    if (!r.ok) throw new Error(r.reason);
    return r.music;
  };

  it('เล่น → ทุกเครื่องเริ่มพร้อมกันหลัง lead time, หยุด → จำตำแหน่ง, เล่นต่อ → ต่อจากเดิม', () => {
    let m = run(withQueue('t1'), { t: 'music.play' }, any, 1000);
    expect(m).toMatchObject({ playing: true, startedAt: 1000 + MUSIC_LEAD_MS });
    m = run(m, { t: 'music.pause' }, any, 1000 + MUSIC_LEAD_MS + 30_000);
    expect(m).toMatchObject({ playing: false, startedAt: null, pausedAt: 30 });
    m = run(m, { t: 'music.play' }, any, 100_000);
    expect(musicPosition(m, 100_000 + MUSIC_LEAD_MS)).toBeCloseTo(30);
  });

  it('เพลงจบ → ไปเพลงถัดไป, แจ้งซ้ำจากหลายเครื่องไม่ข้ามสองเพลง', () => {
    let m = run(withQueue('t1', 't2', 't3'), { t: 'music.play' }, any, 0);
    const t = 200_000;
    m = run(m, { t: 'music.ended', trackId: 't1' }, any, t);
    expect(m.queue.map((x) => x.id)).toEqual(['t2', 't3']);
    expect(m.startedAt).toBe(t + MUSIC_LEAD_MS);
    const again = applyMusic(m, { t: 'music.ended', trackId: 't1' }, any, t + 10);
    expect(again).toMatchObject({ ok: true, changed: false });
  });

  it('แจ้งจบเร็วเกินจริงถูกเมิน (ยกเว้น error)', () => {
    const m = run(withQueue('t1', 't2'), { t: 'music.play' }, any, 0);
    expect(applyMusic(m, { t: 'music.ended', trackId: 't1' }, any, 2000)).toMatchObject({ changed: false });
    expect(run(m, { t: 'music.ended', trackId: 't1', error: true }, any, 2000).queue[0]!.id).toBe('t2');
  });

  it('เพลงสุดท้ายจบ → หยุด', () => {
    const m = run(run(withQueue('t1'), { t: 'music.play' }, any, 0), { t: 'music.next' }, any, 10_000);
    expect(m).toEqual(emptyMusic());
  });

  it('สิทธิ์: musicControl=host → คนอื่นเล่น/ข้ามไม่ได้ แต่ลบเพลงตัวเองได้', () => {
    const guest = { userId: 'b', canControl: false };
    const m: MusicState = { ...emptyMusic(), queue: [track('t1', 'a'), track('t2', 'b')] };
    expect(applyMusic(m, { t: 'music.play' }, guest, 0)).toEqual({ ok: false, reason: 'not-allowed' });
    expect(applyMusic(m, { t: 'music.next' }, guest, 0)).toEqual({ ok: false, reason: 'not-allowed' });
    expect(applyMusic(m, { t: 'music.remove', trackId: 't1' }, guest, 0)).toEqual({ ok: false, reason: 'not-allowed' });
    expect(run(m, { t: 'music.remove', trackId: 't2' }, guest).queue.map((x) => x.id)).toEqual(['t1']);
  });

  it('โควตาคิวต่อคน', () => {
    let m = emptyMusic();
    for (let i = 0; i < MUSIC_PER_USER; i++) {
      const r = addTrack(m, track(`t${i}`));
      if (!r.ok) throw new Error(r.reason);
      m = r.music;
    }
    expect(canAddTrack(m, 'a')).toBe('user-queue-full');
    expect(canAddTrack(m, 'b')).toBeNull();
  });
});
