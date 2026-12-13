/**
 * เครื่องเล่นเพลงของห้อง — logic แบบ pure ใช้ที่ server (ตัวจริง) และ test
 * ทุกเครื่องคำนวณตำแหน่งเพลงจากนาฬิกา server: pos = (serverNow - startedAt) / 1000
 */
import { MUSIC_LEAD_MS, MUSIC_PER_USER, MUSIC_QUEUE_MAX } from './config.ts';
import type { MusicIntent, MusicState, MusicTrack } from './types.ts';

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * ดึง video id จากลิงก์ YouTube แบบต่างๆ:
 * youtube.com/watch?v=…, youtu.be/…, /shorts/…, /embed/…, /live/…, music.youtube.com, m.youtube.com
 * หรือ id 11 ตัวล้วนๆ — คืน null ถ้าไม่ใช่ลิงก์ YouTube
 */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (VIDEO_ID.test(s)) return s;
  const m = s.match(/^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\/([^\s]*)$/i);
  if (!m) return null;
  const host = m[1]!.toLowerCase();
  const rest = m[2]!;
  const id =
    host === 'youtu.be'
      ? rest.match(/^([A-Za-z0-9_-]{11})(?:[?&#/]|$)/)?.[1]
      : (rest.match(/^watch\/?\?(?:[^#]*&)?v=([A-Za-z0-9_-]{11})(?:[&#]|$)/) ?? rest.match(/^(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})(?:[?&#/]|$)/))?.[1];
  return id ?? null;
}

export const emptyMusic = (): MusicState => ({ queue: [], playing: false, startedAt: null, pausedAt: 0 });

/** ตำแหน่งเพลงปัจจุบัน (วินาที) — ติดลบได้ช่วงรอเริ่มพร้อมกัน */
export const musicPosition = (m: MusicState, now: number): number =>
  m.playing && m.startedAt !== null ? (now - m.startedAt) / 1000 : m.pausedAt;

export type MusicReason = 'not-allowed' | 'queue-full' | 'user-queue-full' | 'invalid-link' | 'video-unavailable' | 'empty' | 'not-found';

export interface MusicActor {
  userId: string;
  /** host หรือ settings.musicControl === 'everyone' */
  canControl: boolean;
}

export type MusicResult = { ok: true; music: MusicState; changed: boolean } | { ok: false; reason: MusicReason };

/** เพลงแรกในคิวเปลี่ยน → เริ่มที่ 0 (เล่นต่อถ้าเล่นอยู่) */
function advance(m: MusicState, now: number): MusicState {
  const queue = m.queue.slice(1);
  const playing = m.playing && queue.length > 0;
  return { queue, playing, startedAt: playing ? now + MUSIC_LEAD_MS : null, pausedAt: 0 };
}

/** ตรวจก่อนไปดึงชื่อเพลง (async) — เพื่อไม่ยิง request ทิ้งเปล่าๆ */
export function canAddTrack(m: MusicState, userId: string): MusicReason | null {
  if (m.queue.length >= MUSIC_QUEUE_MAX) return 'queue-full';
  if (m.queue.filter((t) => t.addedBy === userId).length >= MUSIC_PER_USER) return 'user-queue-full';
  return null;
}

export function addTrack(m: MusicState, track: MusicTrack): MusicResult {
  const reason = canAddTrack(m, track.addedBy);
  if (reason) return { ok: false, reason };
  return { ok: true, changed: true, music: { ...m, queue: [...m.queue, track] } };
}

export function applyMusic(m: MusicState, i: Exclude<MusicIntent, { t: 'music.add' }>, a: MusicActor, now: number): MusicResult {
  const ok = (music: MusicState, changed = true): MusicResult => ({ ok: true, music, changed });
  const current = m.queue[0];
  switch (i.t) {
    case 'music.play':
      if (!a.canControl) return { ok: false, reason: 'not-allowed' };
      if (!current) return { ok: false, reason: 'empty' };
      if (m.playing) return ok(m, false);
      return ok({ ...m, playing: true, startedAt: now + MUSIC_LEAD_MS - m.pausedAt * 1000 });
    case 'music.pause':
      if (!a.canControl) return { ok: false, reason: 'not-allowed' };
      if (!m.playing) return ok(m, false);
      return ok({ ...m, playing: false, startedAt: null, pausedAt: Math.max(0, musicPosition(m, now)) });
    case 'music.next':
      if (!a.canControl) return { ok: false, reason: 'not-allowed' };
      if (!current) return { ok: false, reason: 'empty' };
      return ok(advance(m, now));
    case 'music.ended':
      // หลายเครื่องแจ้งพร้อมกันได้ — สนใจเฉพาะเพลงที่ยังเป็นเพลงปัจจุบัน
      if (!current || current.id !== i.trackId) return ok(m, false);
      // กันเครื่องเดียวกดข้ามเพลงคนอื่นโดยแกล้งแจ้งว่าจบ: ต้องเล่นมาแล้วจริง (ยกเว้นเล่นไม่ได้)
      if (!i.error && (!m.playing || musicPosition(m, now) < 5)) return ok(m, false);
      return ok(advance(m, now));
    case 'music.remove': {
      const idx = m.queue.findIndex((t) => t.id === i.trackId);
      if (idx < 0) return { ok: false, reason: 'not-found' };
      if (!a.canControl && m.queue[idx]!.addedBy !== a.userId) return { ok: false, reason: 'not-allowed' };
      if (idx === 0) return ok(advance(m, now));
      return ok({ ...m, queue: m.queue.filter((t) => t.id !== i.trackId) });
    }
  }
}
