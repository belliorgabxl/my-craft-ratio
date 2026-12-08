/** เติมบอร์ด: โน๊ต N ใบ + สติ๊กเกอร์ M ตัว (สำหรับทดสอบ performance)
 *   node tools/bots/fill.ts <roomId> [notes=300] [stickers=200] */
import { Bot, makeIdentity } from './lib.ts';
import { NOTE_PALETTES } from '../../packages/shared/src/palette.ts';

const [roomId, notes = '300', stickers = '200'] = process.argv.slice(2);
const KEYS = ['retro/fire', 'retro/bug', 'reactions/heart', 'yearend/gift', 'animals/cat', 'thai/bubble-tea', 'label/well-done'];
const writers = Array.from({ length: Math.ceil(Number(notes) / 45) }, (_, i) => new Bot(roomId!, makeIdentity(`writer${i}`, i)));
await Promise.all(writers.map((w) => w.waitFor('init')));
const jobs: Promise<unknown>[] = [];
for (let i = 0; i < Number(notes); i++) {
  const w = writers[i % writers.length]!;
  const id = `fill${String(i).padStart(6, '0')}`;
  jobs.push(
    w.intent({ t: 'note.create', id, x: (i % 4) * 608 + 20 + ((i * 37) % 300), y: 110 + Math.floor(i / 16) * 90 + ((i * 13) % 60), color: NOTE_PALETTES['year-end'][i % 8] }).then(() =>
      w.intent({ t: 'note.text', id, text: `โน๊ตทดสอบหมายเลข ${i} — ข้อความยาวพอประมาณเพื่อดูการ render ภาษาไทย` }),
    ),
  );
  if (i % 40 === 39) await Promise.all(jobs.splice(0));
}
for (let i = 0; i < Number(stickers); i++) {
  const w = writers[i % writers.length]!;
  jobs.push(w.intent({ t: 'sticker.add', id: `stk${String(i).padStart(6, '0')}`, key: KEYS[i % KEYS.length], x: (i * 97) % 2400, y: 100 + ((i * 53) % 1600), scale: 0.7 + (i % 5) * 0.15, rotation: (i * 17) % 40 - 20 }));
  if (i % 40 === 39) await Promise.all(jobs.splice(0));
}
await Promise.all(jobs);
for (const w of writers) w.close();
console.log(`เติม ${notes} โน๊ต + ${stickers} สติ๊กเกอร์ ในห้อง ${roomId}`);
process.exit(0);
