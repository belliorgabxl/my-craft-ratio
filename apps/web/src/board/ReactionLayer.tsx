import { useEffect, useRef } from 'react';
import { REACTION_LIFE_MS, REACTION_MAX_ON_SCREEN, REACTIONS } from '@retro/shared';
import { useRoom } from '../room/RoomProvider.tsx';
import { isLite } from '../room/ui.ts';
import { pointer } from './pointer.ts';
import { playSound } from '../fx/sound.ts';

/** emoji ลอยพุ่งจาก cursor (board coords) — DOM อายุสั้น จำกัดจำนวน */
export function ReactionLayer() {
  const ref = useRef<HTMLDivElement>(null);
  const api = useRoom();

  useEffect(() => {
    const root = ref.current!;
    const spawn = (emoji: string, x: number, y: number) => {
      const max = isLite() ? 10 : REACTION_MAX_ON_SCREEN;
      while (root.childElementCount >= max) root.firstElementChild!.remove();
      const el = document.createElement('div');
      el.className = 'reaction';
      el.textContent = emoji;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.setProperty('--dx', `${Math.round((Math.random() - 0.5) * 80)}px`);
      root.appendChild(el);
      setTimeout(() => el.remove(), REACTION_LIFE_MS);
    };
    const off = api.connection.on('fx', (m) => {
      if (m.kind === 'react') spawn(m.emoji, m.x, m.y);
    });
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || e.metaKey || e.ctrlKey || e.altKey) return;
      const idx = '123456'.indexOf(e.key);
      const emoji = idx >= 0 ? REACTIONS[idx] : e.key === 'r' || e.key === 'R' || e.key === 'พ' ? '🎉' : null;
      if (!emoji || !pointer.inside) return;
      sendReaction(emoji);
    };
    const sendReaction = (emoji: string) => {
      spawn(emoji, pointer.x, pointer.y);
      api.react(emoji, pointer.x, pointer.y);
      playSound('pop');
    };
    window.addEventListener('keydown', onKey);
    reactionBus.send = sendReaction;
    return () => {
      off();
      window.removeEventListener('keydown', onKey);
      reactionBus.send = null;
    };
  }, [api]);

  return <div ref={ref} className="reaction-layer" />;
}

/** ให้ปุ่มใน toolbar ส่ง reaction ได้ */
export const reactionBus: { send: ((emoji: string) => void) | null } = { send: null };
