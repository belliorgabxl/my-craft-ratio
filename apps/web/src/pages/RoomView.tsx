import { useState } from 'react';
import type { FatalCode } from '@retro/shared';
import { Board } from '../board/Board.tsx';
import type { Identity } from '../lib/identity.ts';
import { navigate } from '../lib/router.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { useRoomStore } from '../room/store.ts';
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
  const { updateProfile } = useRoom();
  const [editingProfile, setEditingProfile] = useState(false);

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

  return (
    <div className="room">
      <Board />
      <TopBar onEditProfile={() => setEditingProfile(true)} />
      {status !== 'open' && (
        <div className="conn-banner">{status === 'connecting' ? 'กำลังเชื่อมต่อ…' : 'กำลังเชื่อมต่อใหม่…'}</div>
      )}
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
