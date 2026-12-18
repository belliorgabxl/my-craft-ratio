import { useEffect, useMemo, useRef } from 'react';
import { mulberry32, shuffled, type PickState } from '@retro/shared';
import type { PickPerson, StageEvent } from './three/types.ts';

const SPIN_MS = 5200;
const easeOutQuart = (x: number) => 1 - Math.pow(1 - x, 4);

/**
 * วงล้อ 2D (สไตล์ "วงล้อ" และ fallback เมื่อไม่มี WebGL / Lite mode)
 * มุมคำนวณจาก t อย่างเดียว  ทุกเครื่องหมุนตรงกัน และหยุดที่ผู้ถูกเลือกเสมอ
 */
export function Wheel(props: { people: PickPerson[]; pick: PickState; getT: () => number; onEvent: (e: StageEvent) => void }) {
  const ref = useRef<SVGGElement>(null);
  const order = useMemo(() => shuffled(props.people, mulberry32(props.pick.seed)), [props.people, props.pick.seed]);
  const n = order.length;
  const seg = 360 / n;
  const wi = order.findIndex((p) => p.id === props.pick.winnerId);
  const rand = mulberry32(props.pick.seed ^ 0x9e3779b9);
  // จุดหยุด: กลาง segment ของผู้ชนะอยู่ใต้ลูกศรด้านบน (+ ขยับในช่องเล็กน้อยแบบสุ่มจาก seed)
  const final = 360 * 6 + (360 - (wi * seg + seg / 2)) + (rand() - 0.5) * seg * 0.6;

  useEffect(() => {
    let raf = 0;
    let lastSeg = -1;
    const frame = () => {
      const t = Math.max(0, props.getT());
      const angle = final * easeOutQuart(Math.min(1, t / SPIN_MS));
      ref.current?.setAttribute('transform', `rotate(${angle} 200 200)`);
      const cur = Math.floor(angle / seg);
      if (cur !== lastSeg && t < SPIN_MS) {
        if (lastSeg >= 0) props.onEvent('tick');
        lastSeg = cur;
      }
      if (t < SPIN_MS + 100) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const r = 190;
  return (
    <div className="wheel-wrap">
      <svg viewBox="0 0 400 420" className="wheel">
        <g ref={ref}>
          {order.map((p, i) => {
            const a0 = ((i * seg - 90) * Math.PI) / 180;
            const a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
            const large = seg > 180 ? 1 : 0;
            const mid = ((i + 0.5) * seg - 90) * (Math.PI / 180);
            const d =
              n === 1
                ? `M200 10 A190 190 0 1 1 199.9 10 Z`
                : `M200 200 L${200 + r * Math.cos(a0)} ${200 + r * Math.sin(a0)} A${r} ${r} 0 ${large} 1 ${200 + r * Math.cos(a1)} ${200 + r * Math.sin(a1)} Z`;
            return (
              <g key={p.id}>
                <path d={d} fill={p.color} stroke="#fff" strokeWidth={2} opacity={i % 2 ? 0.88 : 1} />
                <text
                  x={200 + Math.cos(mid) * r * 0.62}
                  y={200 + Math.sin(mid) * r * 0.62}
                  transform={`rotate(${(i + 0.5) * seg} ${200 + Math.cos(mid) * r * 0.62} ${200 + Math.sin(mid) * r * 0.62})`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#fff"
                  stroke="rgba(0, 0, 0, 0.35)"
                  strokeWidth={3}
                  paintOrder="stroke"
                  fontSize={n > 20 ? 10 : n > 10 ? 13 : 16}
                  fontWeight={600}
                >
                  {p.avatar} {p.name.slice(0, 10)}
                </text>
              </g>
            );
          })}
          <circle cx="200" cy="200" r="26" fill="#fff" />
        </g>
        <polygon points="200,28 186,0 214,0" fill="#3b3226" />
      </svg>
    </div>
  );
}
