import type { SafeCard, SafeView } from '@retro/shared';
import { playSound } from '../fx/sound.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { IconDown, IconUp } from './icons.tsx';

function CardExpr({ c }: { c: SafeCard }) {
  if (c.eq !== undefined)
    return (
      <>
        <span className="sym">{c.sym}</span>
        <span className="op">=</span>
        <span className="num">{c.eq}</span>
      </>
    );
  return (
    <>
      <span className="sym">{c.sym}</span>
      <span className="op">=</span>
      <span className="sym">{c.ref}</span>
      <span className="op">{c.delta! > 0 ? '+' : '−'}</span>
      <span className="num">{Math.abs(c.delta!)}</span>
    </>
  );
}

/** ตู้เซฟ: หมุนหน้าปัดให้ตรงรหัส — เบาะแสกระจายอยู่ในมือทุกคน */
export function SafePuzzle({ p, playing }: { p: SafeView; playing: boolean }) {
  const api = useRoom();
  const solved = !playing;
  const dial = (i: number, d: 1 | -1) => {
    if (!playing) return;
    playSound('tick');
    api.game({ t: 'game.dial', i, d });
  };
  const all = p.myCards.length >= p.cardTotal;

  return (
    <div className={`safe ${solved ? 'open' : ''}`}>
      <div className="safe-unit">
        <div className="safe-plate">
          <span className="g-eyebrow">VAULT · 4-DIGIT</span>
          <span className={`safe-led ${solved ? 'open' : ''}`}>
            <i />
            {solved ? 'OPEN' : 'LOCKED'}
          </span>
        </div>
        <div className="safe-dials">
          {p.lock.map((sym, i) => (
            <div key={i} className="safe-dial" onWheel={(e) => dial(i, e.deltaY < 0 ? 1 : -1)} title="คลิกลูกศร หรือเลื่อนลูกกลิ้งเมาส์เพื่อหมุน">
              <div className="safe-sym">{sym}</div>
              <button className="dial-btn" disabled={!playing} onClick={() => dial(i, 1)} aria-label={`หมุนหลักที่ ${i + 1} ขึ้น`}>
                <IconUp size={14} />
              </button>
              <div className={`dial-digit ${p.shown[i] !== null ? 'hinted' : ''}`} data-testid={`dial-${i}`}>
                {p.dials[i]}
              </div>
              <button className="dial-btn" disabled={!playing} onClick={() => dial(i, -1)} aria-label={`หมุนหลักที่ ${i + 1} ลง`}>
                <IconDown size={14} />
              </button>
              <div className="dial-pos">{p.shown[i] !== null ? 'HINT' : `D${i + 1}`}</div>
            </div>
          ))}
        </div>
        {solved && p.code && (
          <div className="safe-code">
            <span className="g-eyebrow">CODE</span> <span className="g-mono">{p.code.join(' ')}</span>
          </div>
        )}
      </div>

      <div className="clue-area">
        <div className="clue-head">
          <span className="g-eyebrow">YOUR CLUES</span>
          <span className="g-mono muted">
            {p.myCards.length}/{p.cardTotal}
          </span>
        </div>
        <div className="clue-cards" data-testid="clue-cards">
          {p.myCards.map((c, i) => (
            <div key={i} className="clue-card">
              <span className="clue-idx">#{i + 1}</span>
              <CardExpr c={c} />
            </div>
          ))}
        </div>
        <p className="clue-note">
          {all ? 'คุณถือเบาะแสครบทุกใบ ถ้ามีคนเข้ามาเพิ่ม เบาะแสจะถูกแบ่งกันถือ' : 'เบาะแสที่เหลืออยู่กับเพื่อนในห้อง แลกข้อมูลกันในแชทด้านล่าง'}{' '}
          บางสัญลักษณ์ไม่ได้อยู่บนตู้เซฟ
        </p>
      </div>
    </div>
  );
}
