import { create } from 'zustand';
import { LITE_FPS_THRESHOLD, LITE_FPS_WINDOW_MS } from '@retro/shared';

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

export function persistPref(key: 'litePref' | 'ambientOn' | 'soundOn', value: UiState[typeof key]): void {
  setUi({ [key]: value } as Partial<UiState>);
  const storageKey = { litePref: 'retro:lite', ambientOn: 'retro:ambient', soundOn: 'retro:sound' }[key];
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

/** เฝ้า fps: ต่ำกว่า 40 ต่อเนื่อง 3 วินาที → เปิด Lite mode อัตโนมัติ (BRIEF §6.6) */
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
          if (ui().litePref === 'auto') toast('เครื่องเริ่มหน่วง — เปิด Lite mode ให้อัตโนมัติ');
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
  'no-votes-left': 'แต้มโหวตหมดแล้ว — กดการ์ดที่โหวตไว้เพื่อถอน',
  'stickers-disabled': 'host ปิดการแปะสติ๊กเกอร์ไว้',
  'already-public': 'หลัง reveal แล้วโน๊ตเป็น public ถาวร',
};
export const reasonText = (r: string) => REASON_TEXT[r] ?? r;
