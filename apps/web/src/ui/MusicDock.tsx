import { useEffect, useRef, useState } from 'react';
import { MUSIC_DRIFT_S, musicPosition, parseYouTubeId, type MusicState, type MusicTrack } from '@retro/shared';
import { fmtTime, loadYouTube, ytLink, ytThumb, YT_STATE, type YTPlayer } from '../lib/youtube.ts';
import { useServerNow } from '../lib/useNow.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, useRoomStore } from '../room/store.ts';
import { persistPref, setUi, toast, useUi } from '../room/ui.ts';

const EMPTY: MusicState = { queue: [], playing: false, startedAt: null, pausedAt: 0 };

/**
 * เครื่องเล่นเพลงของห้อง — มีจุดเดียวมุมขวาล่าง ทุกคนเห็นเพลงเดียวกัน
 * ใครอยากได้ยินต้องกด "ฟังด้วย" ในเครื่องตัวเอง (เบราว์เซอร์ไม่ให้เปิดเสียงเองโดยไม่กด)
 */
export function MusicDock() {
  const api = useRoom();
  const music = useRoomStore((s) => s.room?.music ?? EMPTY);
  const isHost = useRoomStore(selectIsHost);
  const anyone = useRoomStore((s) => s.room?.settings.musicControl !== 'host');
  const open = useUi((s) => s.musicOpen);
  const listening = useUi((s) => s.musicListening);
  const volume = useUi((s) => s.musicVolume);
  const canControl = isHost || anyone;
  const current = music.queue[0];
  const now = useServerNow(!!current && music.playing, 1000);
  const pos = current ? Math.max(0, musicPosition(music, now)) : 0;

  return (
    <div className={`music-dock ${open ? 'open' : ''}`} onPointerDown={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} data-testid="music-dock">
      {open && <MusicPanel canControl={canControl} />}
      <div className="music-bar">
        <div className="music-screen">
          {listening && current ? (
            <YouTubeSync />
          ) : current ? (
            <button className="music-thumb" onClick={() => setUi({ musicListening: true })} title="เปิดเสียงในเครื่องนี้">
              <img src={ytThumb(current.videoId)} alt="" />
              <span className="music-listen">🔊 ฟังด้วย</span>
            </button>
          ) : (
            <button className="music-thumb empty" onClick={() => setUi({ musicOpen: true })} title="เพิ่มเพลง">
              🎵
            </button>
          )}
        </div>
        <div className="music-info" onClick={() => setUi({ musicOpen: !open })} role="button" title={open ? 'ย่อ' : 'ดูคิวเพลง'}>
          {current ? (
            <>
              <div className="music-title">
                {music.playing && <EqBars />}
                <span>{current.title}</span>
              </div>
              <div className="music-sub muted small">
                {fmtTime(pos)} · {music.playing ? 'กำลังเล่น' : 'หยุดอยู่'}
                {music.queue.length > 1 && ` · ต่อไปอีก ${music.queue.length - 1} เพลง`}
              </div>
            </>
          ) : (
            <>
              <div className="music-title">
                <span>เพลงประกอบห้อง</span>
              </div>
              <div className="music-sub muted small">วางลิงก์ YouTube เพื่อเพิ่มคิว</div>
            </>
          )}
        </div>
        <div className="music-ctrls">
          {current && (
            <>
              <button
                className="icon-btn"
                disabled={!canControl}
                title={canControl ? (music.playing ? 'หยุดชั่วคราว (ทุกคน)' : 'เล่น (ทุกคน)') : 'host ตั้งให้เฉพาะ host ควบคุมเพลง'}
                onClick={() => api.music({ t: music.playing ? 'music.pause' : 'music.play' })}
                data-testid="music-play"
              >
                {music.playing ? '⏸' : '▶️'}
              </button>
              <button className="icon-btn" disabled={!canControl} title="ข้ามเพลง (ทุกคน)" onClick={() => api.music({ t: 'music.next' })}>
                ⏭
              </button>
              <button
                className={`icon-btn ${listening ? 'on' : ''}`}
                title={listening ? 'ปิดเสียงในเครื่องนี้' : 'ฟังด้วยในเครื่องนี้'}
                onClick={() => setUi({ musicListening: !listening })}
                data-testid="music-listen"
              >
                {listening ? '🔊' : '🔇'}
              </button>
            </>
          )}
          <button className={`icon-btn ${open ? 'on' : ''}`} title="คิวเพลง" onClick={() => setUi({ musicOpen: !open })} data-testid="music-toggle">
            {open ? '▾' : '☰'}
          </button>
        </div>
      </div>
      {listening && current && (
        <input
          className="music-volume"
          type="range"
          min={0}
          max={100}
          value={volume}
          onChange={(e) => persistPref('musicVolume', Number(e.target.value))}
          aria-label="ระดับเสียง (เฉพาะเครื่องนี้)"
          title={`ระดับเสียงในเครื่องนี้ ${volume}%`}
        />
      )}
    </div>
  );
}

function EqBars() {
  return (
    <span className="eq" aria-hidden>
      <i />
      <i />
      <i />
    </span>
  );
}

function MusicPanel({ canControl }: { canControl: boolean }) {
  const api = useRoom();
  const queue = useRoomStore((s) => s.room?.music.queue ?? EMPTY.queue);
  const users = useRoomStore((s) => s.users);
  const youId = useRoomStore((s) => s.you?.id);
  const anonymous = useRoomStore((s) => s.room?.settings.anonymous ?? false);
  const [url, setUrl] = useState('');

  const add = () => {
    const link = url.trim();
    if (!link) return;
    if (!parseYouTubeId(link)) return toast('🎵 วางลิงก์ YouTube เช่น https://youtu.be/… หรือ youtube.com/watch?v=…');
    api.music({ t: 'music.add', url: link });
    setUrl('');
    toast('🎵 เพิ่มเข้าคิวแล้ว', 1500);
  };

  return (
    <div className="music-panel">
      <div className="music-add">
        <input
          placeholder="วางลิงก์ YouTube แล้วกด Enter"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          onPaste={(e) => {
            // วางลิงก์แล้วเพิ่มเลย ไม่ต้องกดอีกที
            const text = e.clipboardData.getData('text');
            if (parseYouTubeId(text) && !url.trim()) {
              e.preventDefault();
              api.music({ t: 'music.add', url: text.trim() });
              toast('🎵 เพิ่มเข้าคิวแล้ว', 1500);
            }
          }}
          data-testid="music-url"
        />
        <button className="btn primary small" onClick={add} disabled={!url.trim()}>
          ➕
        </button>
      </div>
      {queue.length === 0 ? (
        <div className="music-empty muted small">ยังไม่มีเพลงในคิว — ทุกคนเพิ่มเพลงได้ (คนละไม่เกิน 10 เพลง)</div>
      ) : (
        <ol className="music-queue">
          {queue.map((t, i) => (
            <QueueRow
              key={t.id}
              track={t}
              now={i === 0}
              who={anonymous ? undefined : users[t.addedBy]}
              removable={canControl || t.addedBy === youId}
              onRemove={() => api.music({ t: 'music.remove', trackId: t.id })}
            />
          ))}
        </ol>
      )}
      {!canControl && <div className="muted small">host ตั้งให้เฉพาะ host กดเล่น/หยุด/ข้ามเพลงได้</div>}
    </div>
  );
}

function QueueRow(props: { track: MusicTrack; now: boolean; who?: { avatar: string; name: string }; removable: boolean; onRemove: () => void }) {
  const { track, now, who } = props;
  return (
    <li className={`music-row ${now ? 'now' : ''}`}>
      <img src={ytThumb(track.videoId)} alt="" loading="lazy" />
      <div className="music-row-text">
        <a href={ytLink(track.videoId)} target="_blank" rel="noreferrer noopener" title="เปิดใน YouTube">
          {now && '▶ '}
          {track.title}
        </a>
        <span className="muted small">
          {track.author}
          {who && ` · ${who.avatar} ${who.name}`}
        </span>
      </div>
      {props.removable && (
        <button className="icon-btn" title={now ? 'ข้าม/ลบเพลงนี้' : 'ลบออกจากคิว'} onClick={props.onRemove}>
          ✕
        </button>
      )}
    </li>
  );
}

/**
 * ตัวเล่นจริง (iframe ของ YouTube) — ซิงก์ตำแหน่งกับเวลา server
 * pos เป้าหมาย = (serverNow - startedAt) / 1000; คลาดเกิน MUSIC_DRIFT_S → seek
 */
function YouTubeSync() {
  const api = useRoom();
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  /** id ของเพลง (MusicTrack.id) ที่โหลดอยู่ในตัวเล่น */
  const loadedRef = useRef<string | null>(null);
  const endedSentRef = useRef<string | null>(null);
  const music = useRoomStore((s) => s.room?.music);
  const volume = useUi((s) => s.musicVolume);
  const [ready, setReady] = useState(false);

  const reportEnded = (trackId: string, error = false) => {
    if (endedSentRef.current === trackId) return;
    endedSentRef.current = trackId;
    api.music({ t: 'music.ended', trackId, ...(error ? { error: true } : {}) });
  };

  const sync = () => {
    const p = playerRef.current;
    const m = getRoom().room?.music;
    if (!p || !m) return;
    const cur = m.queue[0];
    if (!cur) {
      p.stopVideo();
      loadedRef.current = null;
      return;
    }
    const target = musicPosition(m, api.connection.serverNow());
    if (loadedRef.current !== cur.id) {
      loadedRef.current = cur.id;
      const start = Math.max(0, target);
      if (m.playing && target >= 0) p.loadVideoById({ videoId: cur.videoId, startSeconds: start });
      else p.cueVideoById({ videoId: cur.videoId, startSeconds: start });
      return;
    }
    const state = p.getPlayerState();
    if (m.playing) {
      if (target < 0) return; // รอเวลาเริ่มพร้อมกัน — interval จะเรียกอีกรอบ
      if (state === YT_STATE.ENDED) return reportEnded(cur.id);
      const duration = p.getDuration();
      if (duration > 0 && target > duration + 1) return reportEnded(cur.id); // มาทีหลังจนเพลงจบไปแล้ว
      if (Math.abs(p.getCurrentTime() - target) > MUSIC_DRIFT_S) p.seekTo(target, true);
      if (state !== YT_STATE.PLAYING && state !== YT_STATE.BUFFERING) p.playVideo();
    } else {
      if (state === YT_STATE.PLAYING || state === YT_STATE.BUFFERING) p.pauseVideo();
      // seekTo ตอน cued จะทำให้เริ่มเล่น → seek เฉพาะตอน paused
      if (state === YT_STATE.PAUSED && Math.abs(p.getCurrentTime() - m.pausedAt) > 1) p.seekTo(m.pausedAt, true);
    }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;

  // สร้างตัวเล่นครั้งเดียวต่อการกด "ฟังด้วย"
  useEffect(() => {
    let cancelled = false;
    const host = hostRef.current!;
    loadYouTube()
      .then((YT) => {
        if (cancelled) return;
        const el = document.createElement('div');
        host.appendChild(el);
        const player = new YT.Player(el, {
          host: 'https://www.youtube-nocookie.com',
          width: '100%',
          height: '100%',
          playerVars: { controls: 0, disablekb: 1, fs: 0, rel: 0, playsinline: 1, iv_load_policy: 3, modestbranding: 1 },
          events: {
            onReady: () => {
              if (cancelled) return;
              playerRef.current = player;
              setReady(true);
            },
            onStateChange: (e) => {
              const cur = getRoom().room?.music.queue[0];
              if (e.data === YT_STATE.ENDED && cur && loadedRef.current === cur.id) reportEnded(cur.id);
            },
            onError: () => {
              const cur = getRoom().room?.music.queue[0];
              if (!cur || loadedRef.current !== cur.id) return;
              toast(`🎵 เล่น "${cur.title.slice(0, 40)}" ไม่ได้ (เจ้าของคลิปไม่อนุญาตให้เล่นนอก YouTube) — ข้ามไปเพลงถัดไป`, 4000);
              reportEnded(cur.id, true);
            },
          },
        });
      })
      .catch(() => {
        toast('โหลดเครื่องเล่น YouTube ไม่ได้ — เช็กอินเทอร์เน็ตหรือ ad blocker');
        setUi({ musicListening: false });
      });
    return () => {
      cancelled = true;
      playerRef.current?.destroy();
      playerRef.current = null;
      loadedRef.current = null;
      host.innerHTML = '';
    };
  }, []);

  // state เพลงของห้องเปลี่ยน / ตัวเล่นพร้อม → ซิงก์ทันที แล้วเช็กซ้ำทุก 2 วิ (กันเพลงคลาด + เริ่มตาม startAt)
  useEffect(() => {
    if (!ready) return;
    syncRef.current();
    const t = setInterval(() => syncRef.current(), 2000);
    // เริ่มให้ตรงเวลา startAt พอดี แทนที่จะรอรอบ interval
    const wait = music?.playing && music.startedAt ? music.startedAt - api.connection.serverNow() : 0;
    const t2 = wait > 0 ? setTimeout(() => syncRef.current(), wait + 30) : undefined;
    return () => {
      clearInterval(t);
      clearTimeout(t2);
    };
  }, [ready, music, api.connection]);

  useEffect(() => {
    if (ready) playerRef.current?.setVolume(volume);
  }, [ready, volume]);

  return <div ref={hostRef} className="music-player" />;
}
