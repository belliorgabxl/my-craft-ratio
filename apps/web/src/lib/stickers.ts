import { useSyncExternalStore } from 'react';

export interface StickerDef {
  key: string;
  file?: string;
  label?: string;
  color?: string;
  tags: string[];
}
export interface StickerPack {
  id: string;
  name: string;
  icon: string;
  credit: string;
  stickers: StickerDef[];
}

let packs: StickerPack[] | null = null;
const byKey = new Map<string, StickerDef>();
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

/** manifest เล็ก (~10KB) โหลดตอนเข้าห้อง; รูปโหลดทีละรูปเมื่อแสดง */
export function loadStickerManifest(): Promise<void> {
  loading ??= fetch('/stickers/manifest.json')
    .then((r) => r.json() as Promise<{ packs: StickerPack[] }>)
    .then((m) => {
      packs = m.packs;
      for (const p of m.packs) for (const s of p.stickers) byKey.set(s.key, s);
      for (const fn of listeners) fn();
    })
    .catch(() => {
      loading = null;
    });
  return loading;
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  void loadStickerManifest();
  return () => listeners.delete(fn);
};

export const useStickerPacks = () => useSyncExternalStore(subscribe, () => packs);
export const useStickerDef = (key: string) => useSyncExternalStore(subscribe, () => byKey.get(key));
export const stickerDef = (key: string) => byKey.get(key);
export const stickerUrl = (def: StickerDef) => (def.file ? `/stickers/${def.file}` : null);

export function recentStickers(): string[] {
  try {
    return JSON.parse(localStorage.getItem('retro:recentStickers') ?? '[]') as string[];
  } catch {
    return [];
  }
}
