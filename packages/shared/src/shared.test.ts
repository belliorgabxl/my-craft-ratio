import { describe, expect, it } from 'vitest';
import { computeClockOffset } from './clock.ts';
import { suggestTheme } from './themes.ts';
import { randomId } from './ids.ts';
import { ClientMessageSchema } from './protocol.ts';

describe('computeClockOffset', () => {
  it('ใช้ sample ที่ RTT ต่ำสุด', () => {
    const r = computeClockOffset([
      { t0: 0, t1: 200, serverNow: 1100 }, // rtt 200
      { t0: 1000, t1: 1040, serverNow: 2020 }, // rtt 40  offset = 2020 - 1020 = 1000
    ]);
    expect(r).toEqual({ offset: 1000, rtt: 40 });
  });
  it('ไม่มี sample  0', () => expect(computeClockOffset([]).offset).toBe(0));
});

describe('suggestTheme', () => {
  it.each([
    ['2026-12-06', 'year-end'],
    ['2027-01-10', 'year-end'],
    ['2027-01-20', 'everyday'],
    ['2027-04-13', 'songkran'],
    ['2027-07-01', 'everyday'],
  ])('%s  %s', (d, theme) => expect(suggestTheme(new Date(`${d}T12:00:00`))).toBe(theme));
});

describe('randomId', () => {
  it('ยาวตามที่ขอและ url-safe', () => {
    const id = randomId(12);
    expect(id).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(randomId(12)).not.toBe(id);
  });
});

describe('ClientMessageSchema', () => {
  const hello = { t: 'hello', userId: randomId(16), userSecret: randomId(32), name: 'มิ้นท์', color: '#E8590C', avatar: '🐱' };
  it('รับ hello ที่ถูกต้อง', () => expect(ClientMessageSchema.safeParse(hello).success).toBe(true));
  it('ปฏิเสธสี/avatar นอก palette และชื่อว่าง', () => {
    expect(ClientMessageSchema.safeParse({ ...hello, color: 'red' }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...hello, avatar: '<img>' }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ ...hello, name: '   ' }).success).toBe(false);
  });
  it('cursor ต้องเป็นจำนวนเต็มในกรอบบอร์ด', () => {
    expect(ClientMessageSchema.safeParse({ t: 'c', x: 10, y: -5 }).success).toBe(true);
    expect(ClientMessageSchema.safeParse({ t: 'c', x: 1.5, y: 0 }).success).toBe(false);
    expect(ClientMessageSchema.safeParse({ t: 'c', x: 1e9, y: 0 }).success).toBe(false);
  });
  it('สีโน๊ตชุดเก่าถูกแปลงเป็นสีสดชุดใหม่ สีนอก palette ถูกปฏิเสธ', () => {
    const msg = { t: 'note.color', cid: 'c1', id: 'note00001' };
    const old = ClientMessageSchema.safeParse({ ...msg, color: '#FFF3B0' });
    expect(old.success && old.data.t === 'note.color' && old.data.color).toBe('#FFD43B');
    const cur = ClientMessageSchema.safeParse({ ...msg, color: '#7DE2C9' });
    expect(cur.success && cur.data.t === 'note.color' && cur.data.color).toBe('#7DE2C9');
    expect(ClientMessageSchema.safeParse({ ...msg, color: '#123456' }).success).toBe(false);
  });
  it('ปฏิเสธ type ที่ไม่รู้จัก', () => expect(ClientMessageSchema.safeParse({ t: 'nope' }).success).toBe(false));
});
