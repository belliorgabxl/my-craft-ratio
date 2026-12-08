import { ui } from '../room/ui.ts';

/**
 * เสียงเอฟเฟกต์แบบสังเคราะห์ด้วย WebAudio — ไม่มีไฟล์เสียงเลย (0 KB)
 * ปิดเป็นค่าเริ่มต้น เปิดได้ที่ toolbar
 */
let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (!ui().soundOn) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType = 'sine', gain = 0.15, slideTo?: number, delay = 0): void {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(dur: number, gain = 0.12, delay = 0): void {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(800, t);
  f.frequency.exponentialRampToValueAtTime(3000, t + dur);
  const g = a.createGain();
  g.gain.value = gain;
  src.buffer = buf;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export type SoundName = 'pop' | 'flip' | 'tick' | 'go' | 'ding' | 'drum' | 'tada';

export function playSound(name: SoundName): void {
  switch (name) {
    case 'pop':
      return tone(520, 0.12, 'sine', 0.18, 980);
    case 'flip':
      return noise(0.18, 0.08);
    case 'tick':
      return tone(880, 0.08, 'square', 0.05);
    case 'go':
      return tone(660, 0.35, 'triangle', 0.15, 1320);
    case 'ding':
      tone(1046, 0.6, 'sine', 0.15);
      return tone(1568, 0.6, 'sine', 0.08, undefined, 0.05);
    case 'drum':
      for (let i = 0; i < 10; i++) tone(120 + Math.random() * 30, 0.08, 'triangle', 0.12, 60, i * 0.09);
      return;
    case 'tada':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, undefined, i * 0.09));
      return;
  }
}
