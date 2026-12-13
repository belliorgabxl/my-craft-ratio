import { useMemo, useRef } from 'react';
import { DIR, pipeFlow, type PipesPublic } from '@retro/shared';
import { playSound } from '../fx/sound.ts';
import { useRoom } from '../room/RoomProvider.tsx';

const T = 64;
const ARMS: Array<[number, number, number]> = [
  [DIR.N, T / 2, 0],
  [DIR.E, T, T / 2],
  [DIR.S, T / 2, T],
  [DIR.W, 0, T / 2],
];

function Arms({ mask, wet }: { mask: number; wet: boolean }) {
  const lines = ARMS.filter(([bit]) => mask & bit);
  return (
    <>
      {lines.map(([bit, x, y]) => (
        <line key={`o${bit}`} x1={T / 2} y1={T / 2} x2={x} y2={y} className="pipe-outer" />
      ))}
      <circle cx={T / 2} cy={T / 2} r={9} className="pipe-joint" />
      {lines.map(([bit, x, y]) => (
        <line key={`i${bit}`} x1={T / 2} y1={T / 2} x2={x} y2={y} className={`pipe-inner ${wet ? 'wet' : ''}`} />
      ))}
      <circle cx={T / 2} cy={T / 2} r={4} className={`pipe-inner-dot ${wet ? 'wet' : ''}`} />
    </>
  );
}

/** ปลายท่อ IN / OUT นอกตาราง */
function Port({ x, y, label, live }: { x: number; y: number; label: string; live: boolean }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <rect x={-22} y={-15} width={44} height={30} rx={7} className={`pipe-port ${label === 'OUT' ? 'out' : ''} ${live ? 'live' : ''}`} />
      <text className="pipe-port-text" textAnchor="middle" dominantBaseline="central">
        {label}
      </text>
    </g>
  );
}

/** ท่อน้ำ: คลิกท่อเพื่อหมุน 90° ให้น้ำไหลจาก IN (ซ้าย) ถึง OUT (ขวา) */
export function PipesPuzzle({ p, playing }: { p: PipesPublic; playing: boolean }) {
  const api = useRoom();
  const { wet, done } = useMemo(() => pipeFlow(p), [p]);

  // หมุนไปข้างหน้าเสมอ (3 → 0 ไม่หมุนย้อน 270°)
  const deg = useRef<number[]>([]);
  const last = useRef<number[]>([]);
  p.rot.forEach((r, i) => {
    if (last.current[i] === undefined) deg.current[i] = r * 90;
    else if (last.current[i] !== r) deg.current[i]! += ((r - last.current[i]! + 4) % 4) * 90;
    last.current[i] = r;
  });

  const W = p.w * T;
  const H = p.h * T;
  const pad = 62;
  const srcY = p.src * T + T / 2;
  const dstY = p.dst * T + T / 2;
  const wetCount = wet.filter(Boolean).length;

  return (
    <div className="pipes">
      <svg className="pipes-svg" viewBox={`${-pad} -4 ${W + pad * 2} ${H + 8}`} role="group" aria-label="ท่อน้ำ">
        <rect x={-2} y={-2} width={W + 4} height={H + 4} rx={12} className="pipe-board" />
        <line x1={-pad + 40} y1={srcY} x2={0} y2={srcY} className="pipe-outer" />
        <line x1={-pad + 40} y1={srcY} x2={0} y2={srcY} className="pipe-inner wet" />
        <line x1={W} y1={dstY} x2={W + pad - 40} y2={dstY} className="pipe-outer" />
        <line x1={W} y1={dstY} x2={W + pad - 40} y2={dstY} className={`pipe-inner ${done ? 'wet' : ''}`} />
        <Port x={-pad + 24} y={srcY} label="IN" live />
        <Port x={W + pad - 24} y={dstY} label="OUT" live={done} />

        {p.tiles.map((base, i) => {
          const r = Math.floor(i / p.w);
          const c = i % p.w;
          const locked = p.locked[i];
          return (
            <g
              key={i}
              transform={`translate(${c * T},${r * T})`}
              className={`pipe-tile ${locked ? 'locked' : ''} ${playing && !locked ? 'can' : ''}`}
              onClick={() => {
                if (!playing || locked) return;
                playSound('tick');
                api.game({ t: 'game.pipe', i });
              }}
              data-testid={`pipe-${i}`}
            >
              <rect x={1.5} y={1.5} width={T - 3} height={T - 3} rx={8} className="pipe-cell" />
              <g className="pipe-rot" style={{ transform: `rotate(${deg.current[i]}deg)` }}>
                <rect width={T} height={T} fill="transparent" />
                <Arms mask={base} wet={wet[i]!} />
              </g>
              {locked && <circle cx={T - 9} cy={9} r={3.5} className="pipe-lock" />}
            </g>
          );
        })}
      </svg>
      <div className="pipes-meta">
        <span className="g-eyebrow">FLOW</span>
        <span className="g-mono">
          {wetCount}/{p.tiles.length}
        </span>
        <span className="g-help">คลิกท่อเพื่อหมุน 90° · ไม่จำเป็นต้องใช้ทุกท่อ · จุดสีเขียว = ยึดไว้ด้วยคำใบ้</span>
      </div>
    </div>
  );
}
