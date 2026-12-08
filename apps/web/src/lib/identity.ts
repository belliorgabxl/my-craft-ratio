import { AVATARS, USER_COLORS, USER_ID_LENGTH, USER_SECRET_LENGTH, randomId, randomOf, type UserProfile } from '@retro/shared';

export interface Identity extends UserProfile {
  userId: string;
  userSecret: string;
}

/**
 * ตัวตนเก็บใน localStorage (กลับเข้าห้องได้ตัวเดิม)
 * ทดสอบหลายคนในเบราว์เซอร์เดียว: เติม ?as=<ชื่อ> ท้ายลิงก์ เพื่อใช้ตัวตนแยกกัน
 */
function slot(): string {
  const as = new URLSearchParams(window.location.search).get('as');
  return as ? `retro:identity:${as}` : 'retro:identity';
}

export function loadIdentity(): Identity {
  try {
    const raw = localStorage.getItem(slot());
    if (raw) {
      const v = JSON.parse(raw) as Identity;
      if (v.userId?.length === USER_ID_LENGTH && v.userSecret?.length === USER_SECRET_LENGTH) return v;
    }
  } catch {
    /* ใช้ตัวใหม่ */
  }
  const fresh: Identity = {
    userId: randomId(USER_ID_LENGTH),
    userSecret: randomId(USER_SECRET_LENGTH),
    name: '',
    color: randomOf(USER_COLORS),
    avatar: randomOf(AVATARS),
  };
  saveIdentity(fresh);
  return fresh;
}

export function saveIdentity(i: Identity): void {
  localStorage.setItem(slot(), JSON.stringify(i));
}

export const hostKeys = {
  get: (roomId: string) => localStorage.getItem(`retro:host:${roomId}`) ?? undefined,
  set: (roomId: string, key: string) => localStorage.setItem(`retro:host:${roomId}`, key),
};
