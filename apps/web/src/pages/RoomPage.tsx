import { useEffect, useState } from 'react';
import { getTemplate, type RoomInfo } from '@retro/shared';
import { getRoomInfo } from '../lib/api.ts';
import { hostKeys, loadIdentity, saveIdentity, type Identity } from '../lib/identity.ts';
import { RoomProvider } from '../room/RoomProvider.tsx';
import { ProfileForm } from './ProfileForm.tsx';
import { SciFiShell } from './SciFiShell.tsx';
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
      <SciFiShell>
        <div className="hx-panel">
          {info === 'loading' ? (
            <p className="hx-sub">กำลังโหลดห้อง…</p>
          ) : info === 'error' ? (
            <div className="hx-error">เชื่อมต่อ server ไม่ได้ ลองรีเฟรชอีกครั้ง</div>
          ) : (
            <div className="hx-panel-head">
              <span className="hx-label">คุณได้รับเชิญเข้าห้อง</span>
              <h2>{info.title}</h2>
              <p className="hx-sub">
                <span className="hx-pill">{getTemplate(info.template).name}</span>
                <span className="hx-online">
                  <span className="hx-live" /> ออนไลน์อยู่ {info.onlineCount} คน
                </span>
              </p>
            </div>
          )}
          <ProfileForm
            initial={identity}
            submitLabel="เข้าห้อง"
            onSubmit={(p) => {
              const next = { ...identity, ...p };
              saveIdentity(next);
              localStorage.setItem(joinedKey(roomId), '1');
              setIdentity(next);
              setJoined(true);
            }}
          />
        </div>
      </SciFiShell>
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
    <SciFiShell>
      <div className="hx-panel">
        <div className="hx-panel-head">
          <span className="hx-label">404 · ROOM NOT FOUND</span>
          <h2>ไม่พบห้องนี้</h2>
          <p className="hx-sub">ลิงก์อาจผิด หรือห้องหมดอายุไปแล้ว</p>
        </div>
        <button className="hx-submit" onClick={() => navigate('/')}>
          สร้างห้องใหม่
        </button>
      </div>
    </SciFiShell>
  );
}
