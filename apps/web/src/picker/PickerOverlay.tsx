import { useEffect, useMemo, useRef, useState } from 'react';
import { NOTE_H, NOTE_W, PICK_ANIM_MS, PICK_ANNOUNCE_MS, STICKER_SIZE, type PickState } from '@retro/shared';
import { focusRect } from '../board/camera.ts';
import { celebrate } from '../fx/celebrate.ts';
import { playSound } from '../fx/sound.ts';
import { THEME_FX } from '../fx/themes.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, useRoomStore } from '../room/store.ts';
import { selectLite, setUi, useUi } from '../room/ui.ts';
import { TimerRing } from '../ui/TimerRing.tsx';
import { hasWebGL } from './prefetch.ts';
import type { Style3D } from './three/stage.ts';
import { Wheel } from './Wheel.tsx';
import type { PickPerson, StageEvent } from './three/types.ts';

type Stage = 'spin' | 'announce' | 'focus';
const FADE_MS = 700;

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * ลำดับ (ทุกเครื่องตรงกันเพราะคิดจากนาฬิกา server):
 *  spin (หมุน) → announce (ชื่อค้างบนฉาก 3D) → focus (overlay จางหาย บอร์ดหรี่ สว่างเฉพาะของคนนั้น)
 */
export default function PickerOverlay({ pick }: { pick: PickState }) {
  const api = useRoom();
  const users = useRoomStore((s) => s.users);
  const lite = useUi(selectLite);
  const getT = () => api.connection.serverNow() - pick.startAt;
  const stageAt = (t: number): Stage => (t < PICK_ANIM_MS ? 'spin' : t < PICK_ANIM_MS + PICK_ANNOUNCE_MS ? 'announce' : 'focus');
  const [stage, setStage] = useState<Stage>(() => stageAt(getT()));
  const [failed3d, setFailed3d] = useState(false);
  // overlay ค้างไว้ให้ fade ออกก่อน unmount (late joiner ที่เข้ามาตอน focus แล้วไม่ต้องเห็น)
  const [overlayGone, setOverlayGone] = useState(stage === 'focus');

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

  // เลื่อน stage ตามเวลา
  useEffect(() => {
    if (stage === 'focus') return;
    const next = stage === 'spin' ? PICK_ANIM_MS : PICK_ANIM_MS + PICK_ANNOUNCE_MS;
    const id = setTimeout(() => setStage(stageAt(getT())), Math.max(0, next - getT()) + 10);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  useEffect(() => {
    if (stage !== 'focus' || overlayGone) return;
    const id = setTimeout(() => setOverlayGone(true), FADE_MS);
    return () => clearTimeout(id);
  }, [stage, overlayGone]);

  // จบการหมุน: เสียง + confetti ครั้งเดียว (ไม่ยิงซ้ำสำหรับ late joiner)
  const celebrated = useRef(false);
  useEffect(() => {
    if (stage === 'spin' || celebrated.current) return;
    celebrated.current = true;
    if (getT() > PICK_ANIM_MS + 3000) return;
    playSound('tada');
    const fx = THEME_FX[getRoom().room?.theme ?? 'everyday'];
    if (!lite) void celebrate('confetti', fx.confettiColors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  const onEvent = (e: StageEvent) => playSound(e);
  const use3D = pick.style !== 'wheel' && hasWebGL() && !lite && !failed3d;

  return (
    <>
      {!overlayGone && (
        <div className={`picker-overlay ${stage === 'focus' ? 'closing' : ''}`} data-testid="picker">
          {use3D ? (
            <Stage3D pick={pick} people={people} getT={getT} onEvent={onEvent} onFail={() => setFailed3d(true)} />
          ) : (
            stage === 'spin' && <Wheel people={people} pick={pick} getT={getT} onEvent={onEvent} />
          )}

          {stage === 'spin' && (
            <button className="btn picker-skip" onClick={() => setStage('focus')}>
              ข้ามแอนิเมชัน ⏭
            </button>
          )}

          {stage !== 'spin' && (
            <div className={`picker-announce ${use3D ? 'lower' : ''}`}>
              {!use3D && (
                <div className="winner-avatar" style={{ borderColor: winner.color }}>
                  {winner.avatar}
                </div>
              )}
              <div className="announce-kicker">🎤 ถึงตาเล่าแล้ว</div>
              <div className="winner-name">{winner.name}</div>
            </div>
          )}
        </div>
      )}
      {stage === 'focus' && <SpeakerFocus pick={pick} winner={winner} />}
    </>
  );
}

/** หรี่บอร์ด + สว่างเฉพาะโน๊ต/สติ๊กเกอร์ของผู้ถูกเลือก + แถบควบคุมด้านล่าง */
function SpeakerFocus({ pick, winner }: { pick: PickState; winner: PickPerson }) {
  const api = useRoom();
  const isHost = useRoomStore(selectIsHost);
  const anonymous = useRoomStore((s) => s.room?.settings.anonymous ?? false);
  const notesMap = useRoomStore((s) => s.notes);
  const stickersMap = useRoomStore((s) => s.stickers);
  const dimOn = useUi((s) => s.speakerFocus === winner.id);
  const [dimOff, setDimOff] = useState(false);
  const [idx, setIdx] = useState(-1);

  // ในโหมด anonymous client ไม่รู้ว่าใครเขียนอะไร → ไม่ spotlight (และไม่ควรเปิดเผยด้วย)
  const notes = useMemo(
    () =>
      anonymous
        ? []
        : Object.values(notesMap)
            .filter((n) => n.authorId === winner.id)
            .sort((a, b) => a.x - b.x || a.y - b.y),
    [notesMap, winner.id, anonymous],
  );
  const stickers = useMemo(
    () => (anonymous ? [] : Object.values(stickersMap).filter((s) => s.ownerId === winner.id)),
    [stickersMap, winner.id, anonymous],
  );
  const hasItems = notes.length + stickers.length > 0;

  useEffect(() => {
    setUi({ speakerFocus: hasItems && !dimOff ? winner.id : null });
  }, [hasItems, dimOff, winner.id]);
  useEffect(() => () => setUi({ speakerFocus: null }), []);

  const bounds = (): Rect | null => {
    const rects: Rect[] = [
      ...notes.map((n) => ({ x: n.x, y: n.y, w: NOTE_W, h: NOTE_H })),
      ...stickers.map((s) => {
        const half = (STICKER_SIZE / 2) * s.scale;
        return { x: s.x - half, y: s.y - half, w: half * 2, h: half * 2 };
      }),
    ];
    if (!rects.length) return null;
    const x0 = Math.min(...rects.map((r) => r.x));
    const y0 = Math.min(...rects.map((r) => r.y));
    const x1 = Math.max(...rects.map((r) => r.x + r.w));
    const y1 = Math.max(...rects.map((r) => r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  };
  const showAll = () => {
    const b = bounds();
    if (b) focusRect(b.x, b.y, b.w, b.h);
    setIdx(-1);
  };
  const go = (d: number) => {
    if (!notes.length) return;
    const i = ((idx < 0 ? (d > 0 ? -1 : 0) : idx) + d + notes.length) % notes.length;
    const n = notes[i]!;
    focusRect(n.x, n.y, NOTE_W, NOTE_H, 1.7, 650);
    setIdx(i);
  };

  // บินกล้องไปหาของคนนั้นครั้งเดียวตอนเข้า focus
  const flown = useRef(false);
  useEffect(() => {
    if (flown.current || !hasItems) return;
    flown.current = true;
    showAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasItems]);

  // ← → เลื่อนดูทีละใบ, Esc = ดูทั้งบอร์ด (เฉพาะเครื่องตัวเอง)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, [contenteditable=true]')) return;
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') setDimOff((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="speaker-bar" onPointerDown={(e) => e.stopPropagation()} data-testid="picker-winner" data-winner-id={winner.id}>
      <div className="speaker-who">
        <div className="speaker-avatar" style={{ borderColor: winner.color }}>
          {winner.avatar}
        </div>
        <div>
          <div className="speaker-name">🎤 {winner.name}</div>
          <div className="speaker-sub">
            {anonymous
              ? 'โหมดไม่ระบุชื่อ — ไม่ไฮไลต์โน๊ต'
              : hasItems
                ? `โน๊ต ${notes.length} ใบ${stickers.length ? ` · สติ๊กเกอร์ ${stickers.length}` : ''}`
                : 'ยังไม่มีโน๊ตบนบอร์ด — เล่าสดได้เลย'}
          </div>
        </div>
      </div>

      {notes.length > 0 && (
        <div className="speaker-nav">
          <button className="icon-btn" title="ใบก่อนหน้า (←)" onClick={() => go(-1)}>
            ◀
          </button>
          <button className="btn small" onClick={showAll} title="ดูทั้งหมดของคนนี้">
            {idx < 0 ? 'ทั้งหมด' : `${idx + 1} / ${notes.length}`}
          </button>
          <button className="icon-btn" title="ใบถัดไป (→)" onClick={() => go(1)}>
            ▶
          </button>
          {hasItems && (
            <button className="icon-btn" title={dimOn ? 'ดูทั้งบอร์ด (Esc)' : 'กลับไป spotlight (Esc)'} onClick={() => setDimOff((v) => !v)}>
              {dimOn ? '💡' : '🔦'}
            </button>
          )}
        </div>
      )}

      <TimerRing />

      {isHost ? (
        <div className="row">
          <button className="btn primary" onClick={() => api.host({ t: 'host.pickDone' })} data-testid="pick-next">
            ✅ ถัดไป
          </button>
          <button className="btn" onClick={() => api.host({ t: 'host.pick', style: pick.style })} title="สุ่มใหม่">
            🎲
          </button>
          <button className="btn" onClick={() => api.host({ t: 'host.pickSkip' })} title="ข้ามคนนี้">
            ⏭
          </button>
          <button className="btn" onClick={() => api.host({ t: 'host.pickClose' })} title="ปิด">
            ✕
          </button>
        </div>
      ) : (
        <div className="muted small">ส่ง reaction ได้ตลอด — กด 1–6</div>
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
        stage = m.createStage(props.pick.style as Style3D, ref.current!, {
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
