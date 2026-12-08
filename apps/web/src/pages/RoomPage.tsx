import { useEffect, useState } from 'react';
import { getTemplate, type RoomInfo } from '@retro/shared';
import { getRoomInfo } from '../lib/api.ts';
import { hostKeys, loadIdentity, saveIdentity, type Identity } from '../lib/identity.ts';
import { RoomProvider } from '../room/RoomProvider.tsx';
import { ProfileForm } from './ProfileForm.tsx';
import { RoomView } from './RoomView.tsx';
import { navigate } from '../lib/router.ts';

/** อ่าน ?k= (host link) เก็บลง localStorage แล้วลบออกจาก URL bar ทันที */
function consumeHostKeyParam(roomId: string): void {
  const url = new URL(window.location.href);
  const k = url.searchParams.get('k');
  if (!k) return;
  hostKeys.set(roomId, k);
  url.searchParams.delete('k');
  window.history.replaceState(null, '', url.pathname + url.search);
}

const joinedKey = (roomId: string) => `retro:joined:${roomId}:${new URLSearchParams(window.location.search).get('as') ?? ''}`;

export function RoomPage({ roomId }: { roomId: string }) {
  consumeHostKeyParam(roomId);
  const [identity, setIdentity] = useState<Identity>(loadIdentity);
  const [joined, setJoined] = useState(() => !!identity.name && localStorage.getItem(joinedKey(roomId)) === '1');
  const [info, setInfo] = useState<RoomInfo | null | 'loading' | 'error'>('loading');

  useEffect(() => {
    getRoomInfo(roomId).then(setInfo, () => setInfo('error'));
  }, [roomId]);

  if (info === null) return <NotFound />;

  if (!joined) {
    return (
      <div className="page">
        <div className="card join">
          {info === 'loading' ? (
            <p className="muted">กำลังโหลดห้อง…</p>
          ) : info === 'error' ? (
            <p className="error">เชื่อมต่อ server ไม่ได้ ลองรีเฟรชอีกครั้ง</p>
          ) : (
            <div>
              <h1>{info.title}</h1>
              <p className="muted join-sub">
                {getTemplate(info.template).name} · ออนไลน์อยู่ {info.onlineCount} คน
              </p>
            </div>
          )}
          <ProfileForm
            initial={identity}
            submitLabel="เข้าห้อง →"
            onSubmit={(p) => {
              const next = { ...identity, ...p };
              saveIdentity(next);
              localStorage.setItem(joinedKey(roomId), '1');
              setIdentity(next);
              setJoined(true);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <RoomProvider roomId={roomId} identity={identity} hostKey={hostKeys.get(roomId)}>
      <RoomView
        identity={identity}
        onIdentityChange={(next) => {
          saveIdentity(next);
          setIdentity(next);
        }}
      />
    </RoomProvider>
  );
}

function NotFound() {
  return (
    <div className="page">
      <div className="card center">
        <div className="big-emoji">🫥</div>
        <h1>ไม่พบห้องนี้</h1>
        <p className="muted">ลิงก์อาจผิด หรือห้องหมดอายุไปแล้ว</p>
        <button className="btn primary" onClick={() => navigate('/')}>
          สร้างห้องใหม่
        </button>
      </div>
    </div>
  );
}
