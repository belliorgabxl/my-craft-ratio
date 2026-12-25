import { useEffect, useState } from 'react';
import type { FatalCode } from '@retro/shared';
import { animateTo } from '../board/camera.ts';
import { Board } from '../board/Board.tsx';
import { AmbientLayer } from '../fx/AmbientLayer.tsx';
import { THEME_FX } from '../fx/themes.ts';
import { loadStickerManifest } from '../lib/stickers.ts';
import type { Identity } from '../lib/identity.ts';
import { navigate } from '../lib/router.ts';
import { GameHost } from '../game/GameHost.tsx';
import { PickerHost } from '../picker/PickerHost.tsx';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, useRoomStore } from '../room/store.ts';
import { selectLite, startFpsMonitor, toast, useUi } from '../room/ui.ts';
import { AdPopup } from '../ui/AdPopup.tsx';
import { ChatInput } from '../ui/ChatInput.tsx';
import { ErrorBoundary } from '../ui/ErrorBoundary.tsx';
import { HostPanel } from '../ui/HostPanel.tsx';
import { MembersPanel } from '../ui/MembersPanel.tsx';
import { MoodWidget } from '../ui/MoodWidget.tsx';
import { MusicDock } from '../ui/MusicDock.tsx';
import { RevealOverlay } from '../ui/RevealOverlay.tsx';
import { Spotlight } from '../ui/Spotlight.tsx';
import { StatusBar } from '../ui/StatusBar.tsx';
import { StickerTray } from '../ui/StickerTray.tsx';
import { Toasts } from '../ui/Toasts.tsx';
import { Toolbar } from '../ui/Toolbar.tsx';
import { TopBar } from '../ui/TopBar.tsx';
import { ProfileForm } from './ProfileForm.tsx';

const FATAL_TEXT: Record<FatalCode, [string, string, string]> = {
  roomNotFound: ['🫥', 'ไม่พบห้องนี้', 'ลิงก์อาจผิด หรือห้องหมดอายุไปแล้ว'],
  kicked: ['👋', 'คุณถูกเชิญออกจากห้อง', 'ติดต่อ host ถ้าคิดว่าเป็นความผิดพลาด'],
  identity: ['🕵️', 'ตัวตนไม่ตรงกัน', 'มีคนใช้ตัวตนนี้อยู่แล้ว ลองล้าง localStorage หรือเปิดในเบราว์เซอร์อื่น'],
  roomFull: ['🈵', 'ห้องเต็มแล้ว', 'จำนวนคนในห้องถึงขีดจำกัด'],
  expired: ['⌛', 'ห้องหมดอายุแล้ว', 'ห้องถูกลบอัตโนมัติหลังครบกำหนด'],
};

export function RoomView(props: { identity: Identity; onIdentityChange: (i: Identity) => void }) {
  const status = useRoomStore((s) => s.status);
  const fatal = useRoomStore((s) => s.fatal);
  const ready = useRoomStore((s) => !!s.room);
  const theme = useRoomStore((s) => s.room?.theme ?? 'everyday');
  const isHost = useRoomStore(selectIsHost);
  const picking = useRoomStore((s) => !!s.room?.pick);
  const gaming = useRoomStore((s) => !!s.game);
  const lite = useUi(selectLite);
  const ambientOn = useUi((s) => s.ambientOn);
  const { updateProfile, connection } = useRoom();
  const [editingProfile, setEditingProfile] = useState(false);

  useEffect(() => {
    void loadStickerManifest();
    return startFpsMonitor();
  }, []);

  // Summon: host ดึง viewport ทุกคนมาที่จุดเดียวกัน
  useEffect(
    () =>
      connection.on('fx', (m) => {
        if (m.kind !== 'summon') return;
        animateTo(m.x, m.y, m.zoom);
        toast('📍 Host เรียกทุกคนมาดูตรงนี้');
      }),
    [connection],
  );

  if (status === 'fatal' && fatal) {
    const [emoji, title, desc] = FATAL_TEXT[fatal];
    return (
      <div className="page">
        <div className="card center">
          <div className="big-emoji">{emoji}</div>
          <h1>{title}</h1>
          <p className="muted">{desc}</p>
          <button className="btn primary" onClick={() => navigate('/')}>
            กลับหน้าแรก
          </button>
        </div>
      </div>
    );
  }

  const fx = THEME_FX[theme];
  return (
    <div className={`room ${picking ? 'picking' : ''} ${gaming ? 'gaming' : ''} ${lite ? 'lite' : ''}`} data-theme={theme}>
      {ready && <Board />}
      {fx.ambient && ambientOn && !lite && <AmbientLayer kind={fx.ambient} />}
      {fx.lights && <div className="string-lights" aria-hidden />}
      <TopBar />
      <StatusBar />
      {ready && (
        <>
          <Toolbar />
          <StickerTray />
          <MoodWidget />
          <ErrorBoundary label="music">
            <MusicDock />
          </ErrorBoundary>
          {/* คอลัมน์ขวา: แผง host (ถ้าเป็น host) + รายชื่อคนในห้อง  เรียงลงมาไม่ทับกัน */}
          <div className="side-col">
            {isHost && <HostPanel />}
            <MembersPanel onEditProfile={() => setEditingProfile(true)} />
          </div>
          <ErrorBoundary label="spotlight">
            <Spotlight />
          </ErrorBoundary>
          <ErrorBoundary label="reveal">
            <RevealOverlay />
          </ErrorBoundary>
          <ErrorBoundary label="picker">
            <PickerHost />
          </ErrorBoundary>
          <ErrorBoundary label="game">
            <GameHost />
          </ErrorBoundary>
          <ChatInput />
        </>
      )}
      <Toasts />
      <AdPopup ready={ready && !picking && !gaming} />
      {status !== 'open' && <div className="conn-banner">{status === 'connecting' ? 'กำลังเชื่อมต่อ…' : 'กำลังเชื่อมต่อใหม่…'}</div>}
      {editingProfile && (
        <div className="modal-backdrop" onClick={() => setEditingProfile(false)}>
          <div className="card modal" onClick={(e) => e.stopPropagation()}>
            <h2>แก้ไขโปรไฟล์</h2>
            <ProfileForm
              initial={props.identity}
              submitLabel="บันทึก"
              onCancel={() => setEditingProfile(false)}
              onSubmit={(p) => {
                props.onIdentityChange({ ...props.identity, ...p });
                updateProfile(p);
                setEditingProfile(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
