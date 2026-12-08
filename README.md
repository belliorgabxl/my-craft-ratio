# Retro Room

เว็บทำ Retrospective แบบ real-time — สเปกเต็มอยู่ใน [BRIEF.md](BRIEF.md)

## รันบนเครื่อง

```bash
npm install
npm run dev          # wrangler (8787) + vite (5173) พร้อมกัน → เปิด http://localhost:5173
```

ไม่ต้องมีบัญชี Cloudflare สำหรับ dev (Durable Object รันใน workerd บนเครื่อง ข้อมูลอยู่ใน `apps/server/.wrangler/`)

### ทดสอบหลายคนในเครื่องเดียว
ตัวตนเก็บใน `localStorage` ดังนั้นทุกแท็บในเบราว์เซอร์เดียวคือ "คนเดียวกัน" ให้ใช้อย่างใดอย่างหนึ่ง:
- เปิดใน incognito / เบราว์เซอร์อื่น
- เติม `?as=<อะไรก็ได้>` ท้ายลิงก์ห้อง เช่น `/r/abc123?as=2` เพื่อใช้ตัวตนแยก

### Bots
```bash
npm run bots -- <roomId> 20   # 20 bots ขยับ cursor เป็นวงในห้องที่ระบุ (ไม่ใส่ roomId = สร้างห้องใหม่)
npm run smoke                 # smoke test ของ M1 ผ่าน WebSocket จริง (ต้องรัน npm run dev อยู่)
npm test                      # unit tests (vitest)
npm run typecheck
```

## Deploy (เมื่อมีบัญชี Cloudflare แล้ว)

```bash
npx wrangler login            # ครั้งแรกครั้งเดียว
npm run deploy                # build เว็บ → deploy Worker + static assets
```
Free plan ใช้ได้ (Durable Objects แบบ SQLite) ได้ URL `https://retro-room.<subdomain>.workers.dev`

## โครงสร้าง

```
apps/web          React + Vite (UI, cursor renderer, useRoom)
apps/server       Worker router + Room Durable Object (partyserver)
packages/shared   types, zod protocol, config (ค่าคงที่ทั้งหมด), templates, themes
tools/bots        demo/load bots + smoke tests
```

## การตัดสินใจด้านการออกแบบ

| เรื่อง | ตัดสินใจ | เหตุผล |
|---|---|---|
| ตัวตน | client สร้าง `userId` + `userSecret`; server ผูก `userId → sha256(secret)` | `userId` ถูก broadcast — ถ้าไม่มี secret ใครก็สวมรอยแล้วอ่านโน๊ต private ของคนอื่นได้ |
| Host | `hostUserId` คือตัวจริง, `hostKey` = owner key ดึงสิทธิ์คืนได้เสมอ | รองรับการส่งต่อสิทธิ์ host (M5) โดยเจ้าของห้องไม่หลุดสิทธิ์ถาวร |
| Cursor | ส่งเลข `n` สั้นๆ แทน userId, batch แบบ flat array ทุก 50ms | ประหยัด bandwidth ~3 เท่าที่ 100 คน |
| Protocol ขาออก | server ส่ง entity ที่กรองต่อคนแล้ว (`note.upsert`) แทน relay op ดิบ (เริ่ม M2/M3) | ทางออกของข้อมูลมีทางเดียว → privacy test ง่ายและพลาดยาก |
| zod | ใช้ฝั่ง server เท่านั้น, client import แค่ types | ไม่ลาก zod เข้า bundle แรก |
| Dev server | Vite proxy → `wrangler dev` | Hot reload ทั้งสองฝั่ง; production เสิร์ฟจาก Worker ตัวเดียว |
| ห้องที่ไม่มีอยู่ | ตอบ 404 / ปิด socket 4404 ถ้าไม่ได้สร้างผ่าน `POST /api/rooms` | กันการสร้างห้องผีจากการเดา URL |
| Anonymous mode | ค่าเริ่มต้น **ปิด** | — |
| อายุห้อง | 30 วัน (DO alarm) | — |
| สุ่มคนพูด | เฉพาะคนที่มีโน๊ตและออนไลน์อยู่ (host ตั้งให้รวมทุกคนได้) | — |
| Unlock หลัง reveal | เพิ่มโน๊ตได้ และโน๊ตใหม่เป็น public ทันที (`everRevealed`) | ตาม BRIEF §13.2 |
| ลำดับงาน | Fast track (BRIEF §7.6) ให้ทันรีโทรส่งท้ายปี | — |
# my-craft-ratio
