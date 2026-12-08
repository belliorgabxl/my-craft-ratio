/** ห้องจำลอง: 8 คนเข้าห้อง เขียนโน๊ตคนละ 1–3 ใบ + สติ๊กเกอร์ แล้วออนไลน์ค้างไว้ (ไว้ลองสุ่มคนพูดคนเดียว)
 *   npm run crowd -- <roomId> [นาที=10] */
import { Bot, makeIdentity, sleep } from './lib.ts';
import { NOTE_PALETTES } from '../../packages/shared/src/palette.ts';
const roomId = process.argv[2]!;
const minutes = Number(process.argv[3] ?? 10);
const NAMES = ['มายด์', 'บอส', 'แพร', 'ต้น', 'เจได', 'ฟ้า', 'Nat', 'Ploy'];
const TEXTS = ['ปีนี้ปล่อยฟีเจอร์ใหญ่ทันเดดไลน์ 🎉', 'อยากให้ review PR เร็วขึ้น', 'ขอบคุณทีม QA ที่ช่วยจับบั๊ก', 'ปีหน้าอยากลองทำ design system', 'Daily standup ยาวไป', 'ได้เรียน Cloudflare Workers', 'เอกสาร onboarding ช่วยได้มาก', 'อยากให้มี pair programming มากขึ้น'];
const STK = ['yearend/gift', 'retro/fire', 'reactions/heart', 'animals/cat', 'thai/bubble-tea', 'label/well-done'];
const bots = NAMES.map((n, i) => new Bot(roomId, makeIdentity(n, i)));
await Promise.all(bots.map((b) => b.waitFor('init')));
let k = 0;
for (const [i, b] of bots.entries()) {
  const count = 1 + (i % 3);
  for (let j = 0; j < count; j++) {
    const id = `crowd${i}note${j}xx`;
    const col = (i + j) % 4;
    await b.intent({ t: 'note.create', id, x: col * 608 + 40 + (j % 2) * 230, y: 140 + Math.floor(k / 4) * 200, color: NOTE_PALETTES['year-end'][(i * 3 + j) % 8] });
    await b.intent({ t: 'note.text', id, text: TEXTS[(i + j * 3) % TEXTS.length] });
    k++;
  }
  if (i % 2 === 0) await b.intent({ t: 'sticker.add', id: `crowd${i}stickerx`, key: STK[i % STK.length], x: ((i + 1) % 4) * 608 + 480, y: 180 + i * 120, scale: 1, rotation: -10 + i * 4 });
}
console.log('ready');
console.log(`8 คนออนไลน์อยู่ในห้อง ${roomId} อีก ${minutes} นาที (Ctrl+C เพื่อออก)`);
await sleep(minutes * 60_000);
process.exit(0);
