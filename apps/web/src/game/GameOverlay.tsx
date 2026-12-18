import { useEffect, useMemo, useRef, useState } from 'react';
import { CHAT_MAX, GAME_HINTS_MAX, PUZZLES, type GameStage, type GameView, type PuzzleId } from '@retro/shared';
import { celebrate } from '../fx/celebrate.ts';
import { playSound } from '../fx/sound.ts';
import { useServerNow } from '../lib/useNow.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { IconArrow, IconCheck, IconClose, IconHint, IconMinus, IconReset, IconRoom, IconSwap, PUZZLE_ICON } from './icons.tsx';
import { LightsPuzzle } from './LightsPuzzle.tsx';
import { PipesPuzzle } from './PipesPuzzle.tsx';
import { SafePuzzle } from './SafePuzzle.tsx';

const CONFETTI = ['#ffd166', '#3bc9db', '#ff7a59', '#2f9e44', '#ffffff'];
const metaOf = (id: PuzzleId | undefined) => PUZZLES.find((p) => p.id === id);
const pad2 = (n: number) => String(n).padStart(2, '0');

/** mm:ss แบบเลขสองหลักเสมอ */
export function clock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`;
}

const STATUS: Record<GameStage, [string, string]> = {
  lobby: ['voting', 'VOTING'],
  playing: ['locked', 'LOCKED'],
  solved: ['open', 'UNLOCKED'],
};

/** หน้าเกมปริศนา: เลือกเกม  ช่วยกันไข  ปลดล็อก (ทุกคนเห็นพร้อมกัน) */
export default function GameOverlay() {
  const game = useRoomStore((s) => s.game!);
  const [min, setMin] = useState(false);
  const meta = metaOf(game.puzzle?.kind);
  const [statusCls, statusText] = STATUS[game.stage];

  // เกมเปลี่ยนรอบ/เปลี่ยนขั้น  เปิดหน้าเกมให้ทุกคนเห็น
  useEffect(() => setMin(false), [game.stage, game.round]);

  // ปลดล็อกสำเร็จ  confetti (เฉพาะตอนเห็นการเปลี่ยนจริง ไม่ยิงซ้ำตอนเข้าห้องทีหลัง)
  const prevStage = useRef(game.stage);
  useEffect(() => {
    if (prevStage.current === 'playing' && game.stage === 'solved') {
      void celebrate('confetti', CONFETTI);
      playSound('tada');
    }
    prevStage.current = game.stage;
  }, [game.stage]);

  useEffect(() => {
    if (min) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMin(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [min]);

  if (min)
    return (
      <button className="game-pill" onClick={() => setMin(false)} data-testid="game-pill">
        <span className={`g-dot ${statusCls}`} />
        <span className="g-mono">{statusText}</span>
        <span className="game-pill-sep" />
        {game.stage === 'lobby' ? 'กำลังเลือกปริศนา' : meta?.name}
        <span className="game-pill-open">เปิด</span>
      </button>
    );

  const Icon = meta ? PUZZLE_ICON[meta.id] : null;
  return (
    <div className="game-backdrop" onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
      <div className="game-card" role="dialog" aria-label="เกมปริศนา" data-testid="game-overlay">
        <header className="game-head">
          <div className="gh-icon">{Icon ? <Icon size={22} /> : <IconRoom size={22} />}</div>
          <div className="gh-text">
            <div className="g-eyebrow">
              PUZZLE ROOM{game.round > 0 && game.stage !== 'lobby' ? ` / R${pad2(game.round)}` : ''}
            </div>
            <div className="game-title">{game.stage === 'lobby' ? 'เลือกปริศนา' : meta?.name}</div>
          </div>
          <span className={`g-status ${statusCls}`}>
            <span className={`g-dot ${statusCls}`} />
            {statusText}
          </span>
          <button className="g-iconbtn" title="ย่อไว้ก่อน (Esc)" onClick={() => setMin(true)} data-testid="game-minimize">
            <IconMinus />
          </button>
        </header>
        {game.stage === 'lobby' ? <Lobby game={game} /> : <Play game={game} />}
        <TeamChat />
      </div>
    </div>
  );
}

function Lobby({ game }: { game: GameView }) {
  const api = useRoom();
  const isHost = useRoomStore(selectIsHost);
  const online = useRoomStore((s) => Object.values(s.users).filter((u) => u.online).length);
  const voted = Object.values(game.votes).reduce((a, b) => a + (b ?? 0), 0);
  const top = Math.max(0, ...Object.values(game.votes).map((n) => n ?? 0));

  return (
    <div className="game-body">
      <p className="game-intro">
        โหวตปริศนาที่อยากเล่น
        {isHost ? '  คุณเริ่มเกมไหนก็ได้ทันที ไม่ต้องรอโหวตครบ' : ' แล้วรอหัวหน้าห้องเริ่มเกม'}
      </p>
      <div className="puzzle-cards">
        {PUZZLES.map((p, idx) => {
          const n = game.votes[p.id] ?? 0;
          const mine = game.myVote === p.id;
          const Icon = PUZZLE_ICON[p.id];
          return (
            <div key={p.id} className={`puzzle-card ${mine ? 'mine' : ''} ${n > 0 && n === top ? 'top' : ''}`} data-testid={`puzzle-${p.id}`}>
              <div className="pc-top">
                <span className="g-mono pc-index">{pad2(idx + 1)}</span>
                <span className="pc-level" title={`ความยาก ${p.level}/3`}>
                  <span className="g-eyebrow">DIFF</span>
                  {[1, 2, 3].map((k) => (
                    <i key={k} className={k <= p.level ? 'on' : ''} />
                  ))}
                </span>
              </div>
              <div className="pc-icon">
                <Icon size={28} />
              </div>
              <div className="pc-name">{p.name}</div>
              <p className="pc-blurb">{p.blurb}</p>
              <div className="pc-votes">
                <div className="pc-bar">
                  <span style={{ width: `${online ? (n / online) * 100 : 0}%` }} />
                </div>
                <span className="g-mono">{n} โหวต</span>
              </div>
              <div className="pc-actions">
                <button className={`gbtn ${mine ? 'active' : ''}`} onClick={() => api.game({ t: 'game.vote', puzzle: p.id })} data-testid={`vote-${p.id}`}>
                  {mine && <IconCheck />}
                  {mine ? 'โหวตแล้ว' : 'โหวต'}
                </button>
                {isHost && (
                  <button className="gbtn primary" onClick={() => api.host({ t: 'host.gameStart', puzzle: p.id })} data-testid={`start-${p.id}`}>
                    เริ่มเกม <IconArrow />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="game-foot">
        <span className="g-mono muted">
          {voted}/{online} โหวตแล้ว
        </span>
        {isHost && (
          <button className="gbtn ghost" onClick={() => api.host({ t: 'host.game', op: 'close' })}>
            <IconClose /> ปิดเกม
          </button>
        )}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="g-stat">
      <span className="g-eyebrow">{k}</span>
      <span className="g-mono">{v}</span>
    </div>
  );
}

function Play({ game }: { game: GameView }) {
  const api = useRoom();
  const isHost = useRoomStore(selectIsHost);
  const playing = game.stage === 'playing';
  const now = useServerNow(playing, 1000);
  const end = game.solvedAt ?? now;
  const elapsed = game.startedAt ? (end - game.startedAt) / 1000 : 0;
  const p = game.puzzle!;
  const hintsLeft = GAME_HINTS_MAX - game.hints;

  return (
    <div className="game-body">
      <div className="g-stats">
        <Stat k="TIME" v={clock(elapsed)} />
        <Stat k="MOVES" v={String(game.moves)} />
        <Stat k="HINTS" v={`${game.hints}/${GAME_HINTS_MAX}`} />
      </div>
      <div className="game-stage" key={game.round}>
        {p.kind === 'safe' && <SafePuzzle p={p} playing={playing} />}
        {p.kind === 'lights' && <LightsPuzzle p={p} playing={playing} />}
        {p.kind === 'pipes' && <PipesPuzzle p={p} playing={playing} />}
      </div>
      {playing ? (
        <div className="game-actions">
          <div className="ga-group">
            <button className="gbtn" disabled={hintsLeft <= 0} onClick={() => api.game({ t: 'game.hint' })} data-testid="game-hint">
              <IconHint /> คำใบ้ <span className="g-mono muted">{hintsLeft}</span>
            </button>
            <button className="gbtn" onClick={() => window.confirm('เริ่มโจทย์นี้ใหม่สำหรับทุกคน?') && api.game({ t: 'game.reset' })} data-testid="game-reset">
              <IconReset /> เริ่มใหม่
            </button>
          </div>
          {isHost && (
            <div className="ga-group">
              <button className="gbtn ghost" onClick={() => api.host({ t: 'host.game', op: 'open' })} data-testid="game-switch">
                <IconSwap /> เปลี่ยนเกม
              </button>
              <button className="gbtn ghost" onClick={() => api.host({ t: 'host.game', op: 'close' })}>
                <IconClose /> ปิดเกม
              </button>
            </div>
          )}
        </div>
      ) : (
        <Solved game={game} elapsed={elapsed} />
      )}
    </div>
  );
}

function Solved({ game, elapsed }: { game: GameView; elapsed: number }) {
  const api = useRoom();
  const isHost = useRoomStore(selectIsHost);
  const users = useRoomStore((s) => s.users);
  const heroes = useMemo(
    () =>
      Object.entries(game.helpers ?? {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id, n]) => ({ u: users[id], n }))
        .filter((h) => h.u),
    [game.helpers, users],
  );
  return (
    <div className="game-solved" data-testid="game-solved">
      <div className="solved-line">
        <span className="g-status open">
          <span className="g-dot open" />
          UNLOCKED
        </span>
        <span>
          ทีมไขได้ใน <b className="g-mono">{clock(elapsed)}</b>  กด <b className="g-mono">{game.moves}</b> ครั้ง  คำใบ้{' '}
          <b className="g-mono">{game.hints}</b>
        </span>
      </div>
      {heroes.length > 0 && (
        <ol className="solved-heroes">
          {heroes.map(({ u, n }, i) => (
            <li key={u!.id}>
              <span className="g-mono muted">{i + 1}</span>
              <span className="hero-dot" style={{ background: u!.color }} />
              <span className="hero-name">{u!.name}</span>
              <span className="g-mono muted">{n}</span>
            </li>
          ))}
        </ol>
      )}
      {isHost ? (
        <div className="game-actions center">
          <button className="gbtn primary" onClick={() => api.host({ t: 'host.game', op: 'open' })} data-testid="game-again">
            เล่นเกมอื่น <IconArrow />
          </button>
          <button className="gbtn ghost" onClick={() => api.host({ t: 'host.game', op: 'close' })} data-testid="game-close">
            <IconClose /> ปิดเกม
          </button>
        </div>
      ) : (
        <div className="muted small">รอหัวหน้าห้องเลือกเกมถัดไป</div>
      )}
    </div>
  );
}

interface ChatLine {
  id: number;
  by: string;
  text: string;
  at: number;
}

const hhmm = (t: number) => {
  const d = new Date(t);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

/** แชทของทีมในหน้าเกม (ข้อความเดียวกับแชทข้าง cursor แต่ cursor ถูกหน้าเกมบังอยู่) */
function TeamChat() {
  const api = useRoom();
  const you = useRoomStore((s) => s.you?.id);
  const users = useRoomStore((s) => s.users);
  const [lines, setLines] = useState<ChatLine[]>([]);
  const [text, setText] = useState('');
  const seq = useRef(0);
  const push = (by: string, t: string) => setLines((l) => [...l.slice(-5), { id: seq.current++, by, text: t, at: Date.now() }]);

  useEffect(
    () =>
      api.connection.on('fx', (m) => {
        if (m.kind === 'chat') push(m.by, m.text);
      }),
    [api.connection],
  );

  const send = () => {
    const t = text.trim();
    if (!t) return;
    api.chat(t);
    if (you) push(you, t);
    setText('');
  };

  return (
    <div className="team-chat">
      <div className="g-eyebrow">TEAM CHAT</div>
      {lines.length > 0 && (
        <div className="team-lines" aria-live="polite">
          {lines.map((l) => (
            <div key={l.id} className="team-line">
              <span className="g-mono muted">{hhmm(l.at)}</span>
              <b style={{ color: `color-mix(in srgb, ${users[l.by]?.color ?? '#000'} 70%, #000)` }}>{users[l.by]?.name ?? '?'}</b>
              <span>{l.text}</span>
            </div>
          ))}
        </div>
      )}
      <label className="team-input">
        <span className="g-mono">›</span>
        <input
          value={text}
          maxLength={CHAT_MAX}
          placeholder="บอกเบาะแสให้ทีม เช่น 🌙 = 3 แล้วกด Enter"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') send();
          }}
          data-testid="team-chat"
        />
      </label>
    </div>
  );
}
