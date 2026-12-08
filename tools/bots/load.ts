/**
 * Load test: N bots ขยับ cursor 20Hz พร้อมกัน แล้ววัด latency ของ cursor ปลายทาง
 *   node tools/bots/load.ts [จำนวน=100] [วินาที=15] [roomId]
 */
import { CURSOR_HZ } from '../../packages/shared/src/config.ts';
import { Bot, BASE, createRoom, makeIdentity, sleep } from './lib.ts';

const N = Number(process.argv[2] ?? 100);
const SECONDS = Number(process.argv[3] ?? 15);
let roomId = process.argv[4];
if (!roomId) {
  roomId = (await createRoom(`Load ${N}`)).roomId;
}
console.log(`ห้อง: ${BASE}/r/${roomId} — ${N} bots, ${SECONDS}s`);

// ทยอยเข้าห้องครั้งละ 20 (เหมือนคนจริงที่ไม่ได้กดลิงก์พร้อมกันเป๊ะ)
const bots: Bot[] = [];
for (let i = 0; i < N; i += 20) {
  const batch = Array.from({ length: Math.min(20, N - i) }, (_, k) => new Bot(roomId!, makeIdentity(`bot${i + k}`, i + k)));
  await Promise.all(batch.map((b) => b.waitFor('init', () => true, 20_000)));
  bots.push(...batch);
}
console.log('ทุก bot เข้าห้องแล้ว');

const probe = bots[0]!;
const observer = bots[N - 1]!;
const probeN = (probe.inbox.find((m) => m.t === 'init') as { you: { n: number } }).you.n;
const sentAt = new Map<number, number>();
const lat: number[] = [];
let batches = 0;
let bytes = 0;
const rawStart = observer.raw.length;
observer.ws.addEventListener('message', (e) => {
  const msg = JSON.parse(String(e.data));
  if (msg.t !== 'cursors') return;
  batches++;
  const d: number[] = msg.d;
  for (let i = 0; i < d.length; i += 3) {
    if (d[i] !== probeN) continue;
    const t = sentAt.get(d[i + 1]!);
    if (t) lat.push(performance.now() - t);
  }
});

let seq = 0;
const start = Date.now();
const timer = setInterval(() => {
  const t = (Date.now() - start) / 1000;
  bots.forEach((b, i) => {
    if (b === probe) {
      const x = 90_000 + (seq++ % 9_999);
      sentAt.set(x, performance.now());
      b.send({ t: 'c', x, y: 0 });
      return;
    }
    const ph = (i / N) * Math.PI * 2;
    const r = 200 + (i % 5) * 60;
    b.send({ t: 'c', x: Math.round(600 + Math.cos(t + ph) * r), y: Math.round(450 + Math.sin(t + ph) * r * 0.6) });
  });
}, 1000 / CURSOR_HZ);

await sleep(SECONDS * 1000);
clearInterval(timer);
for (const f of observer.raw.slice(rawStart)) bytes += f.length;

lat.sort((a, b) => a - b);
const pct = (p: number) => lat[Math.min(lat.length - 1, Math.floor(lat.length * p))]!.toFixed(1);
console.log(`cursor latency (ส่ง → อีกคนได้รับ): p50 ${pct(0.5)}ms · p95 ${pct(0.95)}ms · max ${lat[lat.length - 1]!.toFixed(1)}ms (n=${lat.length})`);
console.log(`ฝั่งผู้รับ: ${(batches / SECONDS).toFixed(1)} batch/วินาที · ${((bytes / SECONDS) / 1024).toFixed(1)} KB/วินาที`);
for (const b of bots) b.close();
process.exit(0);
