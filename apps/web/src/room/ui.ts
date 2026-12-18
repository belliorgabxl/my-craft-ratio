import { create } from 'zustand';
import { LITE_FPS_THRESHOLD, LITE_FPS_WINDOW_MS, type ElementExtra } from '@retro/shared';

export type Selection = { kind: 'note' | 'sticker'; id: string } | null;

interface Toast {
  id: number;
  text: string;
}

interface UiState {
  selected: Selection;
  editingNoteId: string | null;
  /** โหมดแปะสติ๊กเกอร์ (stamp) */
  stampKey: string | null;
  /** ข้อความ/สีของชิ้นงานที่สร้างเอง (ป้ายข้อความ, รูปทรง) ที่จะแปะ */
  stampExtra: ElementExtra | null;
  /** ชิ้นงาน (ป้าย/บับเบิล) ที่กำลังแก้ข้อความบนบอร์ด */
  editingStickerId: string | null;
  musicOpen: boolean;
  /** แถบรายชื่อคนในห้อง (ขวามือ) */
  membersOpen: boolean;
  /** เปิดฟังเพลงในเครื่องนี้ (ต้องกดเองทุกครั้งที่เข้าห้อง  นโยบาย autoplay ของเบราว์เซอร์) */
  musicListening: boolean;
  musicVolume: number;
  trayOpen: boolean;
  chatOpen: boolean;
  toasts: Toast[];
  /** Lite mode: 'auto' เปิดเองเมื่อ fps ต่ำ / reduced motion */
  litePref: 'auto' | 'on' | 'off';
  liteAuto: boolean;
  ambientOn: boolean;
  soundOn: boolean;
  /** ปิด spotlight ดูเฉพาะเครื่องตัวเอง */
  spotlightDismissed: string | null;
  /** หลังสุ่มคนพูด: หรี่บอร์ด สว่างเฉพาะโน๊ต/สติ๊กเกอร์ของ userId นี้ */
  speakerFocus: string | null;
}

const stored = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
};

/** z-index ของโน๊ต/สติ๊กเกอร์ที่ถูก spotlight (ม่านหรี่อยู่ที่ LIT_Z พอดี) */
export const LIT_Z = 1e8;

export const useUi = create<UiState>(() => ({
  selected: null,
  editingNoteId: null,
  stampKey: null,
  stampExtra: null,
  editingStickerId: null,
  musicOpen: false,
  // เปิดไว้ก่อน  ยกเว้นจอแคบ (มือถือ) ที่แถบจะบังบอร์ด
  membersOpen: stored('retro:membersOpen', typeof innerWidth === 'undefined' || innerWidth > 720),
  musicListening: false,
  musicVolume: stored('retro:musicVolume', 60),
  trayOpen: false,
  chatOpen: false,
  toasts: [],
  litePref: stored('retro:lite', 'auto'),
  liteAuto: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  ambientOn: stored('retro:ambient', true),
  soundOn: stored('retro:sound', false),
  spotlightDismissed: null,
  speakerFocus: null,
}));

export const ui = useUi.getState;
export const setUi = useUi.setState;

export function persistPref(key: 'litePref' | 'ambientOn' | 'soundOn' | 'musicVolume' | 'membersOpen', value: UiState[typeof key]): void {
  setUi({ [key]: value } as Partial<UiState>);
  const storageKey = { litePref: 'retro:lite', ambientOn: 'retro:ambient', soundOn: 'retro:sound', musicVolume: 'retro:musicVolume', membersOpen: 'retro:membersOpen' }[key];
  localStorage.setItem(storageKey, JSON.stringify(value));
}

export const selectLite = (s: UiState) => (s.litePref === 'auto' ? s.liteAuto : s.litePref === 'on');
export const isLite = () => selectLite(ui());

let toastSeq = 0;
export function toast(text: string, ms = 2600): void {
  const id = ++toastSeq;
  setUi((s) => ({ toasts: [...s.toasts.slice(-3), { id, text }] }));
  setTimeout(() => setUi((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), ms);
}

/** เฝ้า fps: ต่ำกว่า 40 ต่อเนื่อง 3 วินาที  เปิด Lite mode อัตโนมัติ (BRIEF §6.6) */
export function startFpsMonitor(): () => void {
  let raf = 0;
  let frames = 0;
  let windowStart = performance.now();
  let lowSince: number | null = null;
  const tick = (now: number) => {
    frames++;
    const elapsed = now - windowStart;
    if (elapsed >= 500) {
      const fps = (frames * 1000) / elapsed;
      frames = 0;
      windowStart = now;
      // ข้ามช่วงแท็บถูกพัก (elapsed ยาวผิดปกติ)
      if (elapsed < 1500 && fps < LITE_FPS_THRESHOLD) {
        lowSince ??= now;
        if (now - lowSince >= LITE_FPS_WINDOW_MS && !ui().liteAuto) {
          setUi({ liteAuto: true });
          if (ui().litePref === 'auto') toast('เครื่องเริ่มหน่วง  เปิด Lite mode ให้อัตโนมัติ');
        }
      } else lowSince = null;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

const REASON_TEXT: Record<string, string> = {
  locked: '🔒 บอร์ดถูกล็อกอยู่',
  'not-owner': 'แก้ได้เฉพาะของตัวเอง',
  'not-found': 'ไม่พบรายการนี้แล้ว',
  exists: 'มีรายการนี้อยู่แล้ว',
  limit: 'ถึงจำนวนสูงสุดแล้ว',
  'not-voting': 'ยังไม่ถึงช่วงโหวต',
  'no-votes-left': 'แต้มโหวตหมดแล้ว  กดการ์ดที่โหวตไว้เพื่อถอน',
  'stickers-disabled': 'host ปิดการแปะสติ๊กเกอร์ไว้',
  'already-public': 'หลัง reveal แล้วโน๊ตเป็น public ถาวร',
  invalid: 'ข้อมูลชิ้นงานไม่ถูกต้อง',
  // เพลง
  'not-allowed': '🎵 host ตั้งให้เฉพาะ host ควบคุมเพลงได้',
  'queue-full': '🎵 คิวเพลงเต็มแล้ว',
  'user-queue-full': '🎵 คุณเพิ่มเพลงในคิวครบโควตาแล้ว  รอให้เพลงของคุณเล่นก่อนนะ',
  'invalid-link': '🎵 ลิงก์นี้ไม่ใช่ลิงก์ YouTube',
  'video-unavailable': '🎵 คลิปนี้เล่นนอก YouTube ไม่ได้ (ถูกลบ / ตั้งเป็นส่วนตัว / ปิดการฝัง)',
  empty: '🎵 ยังไม่มีเพลงในคิว',
  // เกมปริศนา
  'no-game': '🧩 ตอนนี้ไม่มีเกมเปิดอยู่',
  'not-lobby': '🧩 เลือกเกมไปแล้ว  โหวตไม่ได้แล้ว',
  'not-playing': '🧩 เกมนี้จบไปแล้ว',
  'wrong-puzzle': '🧩 เกมเปลี่ยนไปแล้ว',
  'no-hints': '💡 คำใบ้หมดแล้ว',
  'tile-locked': '🔩 ท่อนี้ถูกยึดไว้ด้วยคำใบ้แล้ว',
  'out-of-range': '🧩 ข้อมูลไม่ถูกต้อง',
};
export const reasonText = (r: string) => REASON_TEXT[r] ?? r;
