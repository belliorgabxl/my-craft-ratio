import { useEffect, useMemo, useRef, useState } from 'react';
import { PICK_ANIM_MS, type PickState } from '@retro/shared';
import { celebrate } from '../fx/celebrate.ts';
import { playSound } from '../fx/sound.ts';
import { THEME_FX } from '../fx/themes.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, useRoomStore } from '../room/store.ts';
import { selectLite, useUi } from '../room/ui.ts';
import { TimerRing } from '../ui/TimerRing.tsx';
import { hasWebGL } from './prefetch.ts';
import { Wheel } from './Wheel.tsx';
import type { PickPerson, StageEvent } from './three/types.ts';

export default function PickerOverlay({ pick }: { pick: PickState }) {
  const api = useRoom();
  const users = useRoomStore((s) => s.users);
  const isHost = useRoomStore(selectIsHost);
  const lite = useUi(selectLite);
  const anonymous = useRoomStore((s) => s.room?.settings.anonymous ?? false);
  const notes = useRoomStore((s) => s.notes);
  const winnerNotes = useMemo(
    () => Object.values(notes).filter((n) => !n.hidden && n.authorId === pick.winnerId && n.text.trim()),
    [notes, pick.winnerId],
  );
  const getT = () => api.connection.serverNow() - pick.startAt;
  const [done, setDone] = useState(() => getT() >= PICK_ANIM_MS);
  const [skipped, setSkipped] = useState(false);
  const [failed3d, setFailed3d] = useState(false);

  const people: PickPerson[] = useMemo(
    () =>
      pick.pool.map((id) => {
        const u = users[id];
        return { id, name: u?.name ?? '?', avatar: u?.avatar ?? '🙂', color: u?.color ?? '#888' };
      }),
    // pool ไม่เปลี่ยนระหว่าง pick
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pick],
  );
  const winner = people.find((p) => p.id === pick.winnerId) ?? people[0]!;

  useEffect(() => {
    if (done) return;
    const t = setTimeout(() => setDone(true), Math.max(0, PICK_ANIM_MS - getT()));
    return () => clearTimeout(t);
  });

  // จบแอนิเมชัน: เสียง + confetti ครั้งเดียว (ไม่ยิงซ้ำสำหรับ late joiner ที่มาหลังจบนานแล้ว)
  const celebrated = useRef(false);
  useEffect(() => {
    if (!done || celebrated.current) return;
    celebrated.current = true;
    if (getT() > PICK_ANIM_MS + 3000) return;
    playSound('tada');
    const fx = THEME_FX[getRoom().room?.theme ?? 'everyday'];
    if (!lite) void celebrate('confetti', fx.confettiColors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  const onEvent = (e: StageEvent) => playSound(e);
  const use3D = pick.style !== 'wheel' && hasWebGL() && !lite && !failed3d;
  const showResult = done || skipped;

  return (
    <div className={`picker-overlay ${showResult ? 'result' : ''}`} data-testid="picker">
      {use3D ? (
        <Stage3D pick={pick} people={people} getT={getT} onEvent={onEvent} onFail={() => setFailed3d(true)} />
      ) : (
        !showResult && <Wheel people={people} pick={pick} getT={getT} onEvent={onEvent} />
      )}

      {!showResult && (
        <button className="btn picker-skip" onClick={() => setSkipped(true)}>
          ข้ามแอนิเมชัน ⏭
        </button>
      )}

      {showResult && (
        <div className="picker-result" data-testid="picker-winner" data-winner-id={winner.id}>
          <div className="winner-avatar" style={{ borderColor: winner.color }}>
            {winner.avatar}
          </div>
          <div className="winner-name">{winner.name}</div>
          <div className="winner-sub">ถึงตาคุณเล่าแล้ว! 🎤</div>
          <TimerRing big />
          {!anonymous && winnerNotes.length > 0 && (
            <div className="winner-notes">
              {winnerNotes.map((n) => (
                <div key={n.id} className="winner-note" style={{ background: n.color }}>
                  {!n.hidden && n.text}
                </div>
              ))}
            </div>
          )}
          {isHost ? (
            <div className="row center-row">
              <button className="btn primary" onClick={() => api.host({ t: 'host.pickDone' })} data-testid="pick-next">
                ✅ ถัดไป
              </button>
              <button className="btn" onClick={() => api.host({ t: 'host.pick', style: pick.style })}>
                🎲 สุ่มใหม่
              </button>
              <button className="btn" onClick={() => api.host({ t: 'host.pickSkip' })}>
                ⏭ ข้ามคนนี้
              </button>
              <button className="btn" onClick={() => api.host({ t: 'host.pickClose' })}>
                ✕ ปิด
              </button>
            </div>
          ) : (
            <div className="muted small light">ส่ง reaction ได้ตลอด — กด 1–6</div>
          )}
        </div>
      )}
    </div>
  );
}

function Stage3D(props: { pick: PickState; people: PickPerson[]; getT: () => number; onEvent: (e: StageEvent) => void; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const theme = useRoomStore((s) => s.room?.theme ?? 'everyday');
  useEffect(() => {
    let disposed = false;
    let stage: { dispose(): void } | null = null;
    import('./three/stage.ts')
      .then((m) => {
        if (disposed) return;
        stage = m.createStage(props.pick.style as 'gift' | 'rubik', ref.current!, {
          people: props.people,
          winnerId: props.pick.winnerId,
          seed: props.pick.seed,
          theme,
          getT: props.getT,
          onEvent: props.onEvent,
        });
      })
      .catch(props.onFail);
    return () => {
      disposed = true;
      stage?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <canvas ref={ref} className="picker-canvas" />;
}
