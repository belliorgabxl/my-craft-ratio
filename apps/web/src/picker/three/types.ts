import type { ThemeId } from '@retro/shared';
import type { SoundName } from '../../fx/sound.ts';

export interface PickPerson {
  id: string;
  name: string;
  avatar: string;
  color: string;
}
export type StageEvent = Extract<SoundName, 'tick' | 'drum' | 'pop' | 'flip'>;

export interface StageOpts {
  people: PickPerson[];
  winnerId: string;
  seed: number;
  theme: ThemeId;
  /** เวลา (ms) นับจาก startAt ตามนาฬิกา server */
  getT: () => number;
  onEvent: (e: StageEvent) => void;
}

/** ฉากที่ render ได้จาก t อย่างเดียว (deterministic) */
export interface Scene3D {
  update(t: number): void;
  dispose(): void;
}
