import type { LightsPublic } from '@retro/shared';
import { playSound } from '../fx/sound.ts';
import { useRoom } from '../room/RoomProvider.tsx';

const COLS = 'ABCDEFGH';

/** แผงไฟ: กดแล้วไฟดวงนั้นและ 4 ดวงรอบๆ สลับ — ทำให้ติดครบทุกดวง */
export function LightsPuzzle({ p, playing }: { p: LightsPublic; playing: boolean }) {
  const api = useRoom();
  const lit = p.on.filter(Boolean).length;
  const cols = Array.from({ length: p.size }, (_, c) => COLS[c]);
  return (
    <div className="lights">
      <div className="lights-unit">
        <div className="lights-grid" style={{ gridTemplateColumns: `16px repeat(${p.size}, 1fr)` }}>
          <span />
          {cols.map((c) => (
            <span key={c} className="lights-axis">
              {c}
            </span>
          ))}
          {p.on.map((on, i) => {
            const r = Math.floor(i / p.size);
            const c = i % p.size;
            return [
              c === 0 && (
                <span key={`r${r}`} className="lights-axis">
                  {r + 1}
                </span>
              ),
              <button
                key={i}
                className={`bulb ${on ? 'on' : ''} ${p.hint === i ? 'hint' : ''}`}
                disabled={!playing}
                onClick={() => {
                  playSound('pop');
                  api.game({ t: 'game.light', i });
                }}
                title={`${cols[c]}${r + 1}`}
                aria-label={`สวิตช์ ${cols[c]}${r + 1} ${on ? 'ติด' : 'ดับ'}`}
                data-testid={`light-${i}`}
              />,
            ];
          })}
        </div>
      </div>
      <div className="lights-meter">
        <span className="g-eyebrow">POWER</span>
        <div className="lights-cells">
          {p.on.map((_, k) => (
            <i key={k} className={k < lit ? 'on' : ''} />
          ))}
        </div>
        <span className="g-mono">
          {lit}/{p.on.length}
        </span>
      </div>
      <p className="g-help">
        กดดวงไหน ดวงนั้นกับดวงบน ล่าง ซ้าย ขวา จะสลับติด/ดับ กดซ้ำดวงเดิมเพื่อย้อนกลับ
        {p.hint !== null && ' · ดวงที่มีกรอบกระพริบคือคำใบ้'}
      </p>
    </div>
  );
}
