import { useEffect, useRef } from 'react';
import { AMBIENT_MAX_PARTICLES } from '@retro/shared';
import type { Ambient } from './themes.ts';

interface P {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  phase: number;
}

/** canvas 2D แผ่นเดียว ≤150 อนุภาค, หยุดเมื่อแท็บไม่ได้เปิด (BRIEF §7.5) */
export function AmbientLayer({ kind }: { kind: Exclude<Ambient, null> }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let w = 0;
    let h = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      w = canvas.width = Math.floor(innerWidth * dpr);
      h = canvas.height = Math.floor(innerHeight * dpr);
    };
    resize();
    const count = Math.min(AMBIENT_MAX_PARTICLES, Math.round((innerWidth * innerHeight) / 14000));
    const make = (init: boolean): P => {
      const rising = kind === 'bubbles';
      return {
        x: Math.random() * w,
        y: init ? Math.random() * h : rising ? h + 20 : -20,
        r: (kind === 'sparkles' ? 1 + Math.random() * 2 : kind === 'bubbles' ? 3 + Math.random() * 7 : 1.5 + Math.random() * 3) * dpr,
        vx: (Math.random() - 0.5) * 0.3 * dpr,
        vy: (rising ? -(0.3 + Math.random() * 0.6) : kind === 'sparkles' ? 0 : 0.3 + Math.random() * 0.8) * dpr,
        a: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
      };
    };
    const ps = Array.from({ length: count }, () => make(true));
    let raf = 0;
    let t = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      t += 0.016;
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < ps.length; i++) {
        const p = ps[i]!;
        p.x += p.vx + Math.sin(t + p.phase) * 0.25 * dpr;
        p.y += p.vy;
        if (p.y > h + 30 || p.y < -30 || p.x < -30 || p.x > w + 30) ps[i] = make(false);
        let alpha = p.a;
        if (kind === 'sparkles') alpha = p.a * (0.5 + 0.5 * Math.sin(t * 3 + p.phase));
        ctx.globalAlpha = alpha;
        if (kind === 'petals') {
          ctx.fillStyle = '#FFC9DE';
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.r * 1.6, p.r, t + p.phase, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'bubbles') {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = dpr;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = kind === 'sparkles' ? '#FFE8A3' : '#ffffff';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };
    raf = requestAnimationFrame(frame);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [kind]);

  return <canvas ref={ref} className="ambient" aria-hidden />;
}
