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

### Bots และการทดสอบ
```bash
npm run bots -- <roomId> 20           # 20 bots ขยับ cursor เป็นวงในห้องที่ระบุ (ไม่ใส่ roomId = สร้างห้องใหม่)
npm run smoke                         # smoke test ผ่าน WebSocket จริง: ห้อง/ตัวตน + บอร์ด (privacy, lock, vote, picker, kick, …) + ป้าย/รูป/เพลง + เกมปริศนา
npm run load -- 100 45 [roomId]       # load test: 100 bots × 45 วิ → รายงาน latency cursor p50/p95 + bandwidth
npm run fill -- <roomId> 300 200      # เติมโน๊ต 300 + สติ๊กเกอร์ 200 ไว้วัด fps
npm run crowd -- <roomId> [นาที]      # 8 คนจำลองเขียนโน๊ต + ออนไลน์ค้าง (ลองสุ่มคนพูดคนเดียวได้)
npm run e2e                           # Playwright (ใช้ Chrome ในเครื่อง)
npm test                              # unit tests (vitest)
npm run typecheck
```
smoke/load/fill ต้องรัน `npm run dev` ค้างไว้ก่อน ถ้าทดสอบ 100 bots ให้ตั้ง `BASE=http://localhost:8787` เพื่อต่อ wrangler ตรงๆ ไม่ผ่าน Vite proxy

### Lite mode
เปิดอัตโนมัติเมื่อ `prefers-reduced-motion` หรือ fps < 40 ติดกัน 3 วิ (ปิดแสง/particle/flip wave) สลับเองได้จากปุ่มใน Toolbar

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
| โหวต | ผลรวมโหวตเห็นสดทุกคน, กดซ้ำ = ถอนโหวต (1 โน๊ตได้ 1 เสียงต่อคน) | เรียบง่ายสุดสำหรับทีมเล็ก; โหวตแบบลับค่อยทำทีหลังถ้าต้องการ |
| อัปเดตแบบ optimistic | client ใส่ `cid` ทุก intent → server ตอบ `ack`/`reject` → client revert เอง | รู้สึกเร็วแต่ server ยังเป็นผู้ตัดสิน |
| เขียน storage | debounce 1.5 วิ + flush ตอนคนสุดท้ายออก | ลดการเขียน DO storage ตอนลาก/พิมพ์ถี่ |
| 3D | three.js ล้วน (ไม่ใช้ r3f/drei), lazy-load + prefetch ตอน host เปิดเมนูสุ่ม | ไม่อยู่ใน bundle แรก (99 KB gzip), chunk 3D 139 KB gzip |
| Picker sync | server ประกาศ `startAt` (ล่วงหน้า 400ms) + seed + ผู้ชนะ; ทุกเครื่องคำนวณ `timeline(t)` จากนาฬิกา server | ทุกคนเห็นเฟรมเดียวกันและจบที่คนเดียวกันแม้มาทีหลัง |
| Picker หลัก | 🔮 ลูกบอล 3D (ค่าเริ่มต้นทุกธีม): ป้ายชื่อรอบลูกบอล หมุนสองแกนแล้วหยุดที่ผู้ถูกเลือกหน้าเป้า; กล่องของขวัญ/รูบิกยังเลือกได้ | ตาม feedback ผู้ใช้ 8 ธ.ค. |
| หลังสุ่มได้ | โชว์ชื่อ 2.2 วิ → บอร์ดหรี่ สว่างเฉพาะโน๊ต + สติ๊กเกอร์ของคนนั้น, กล้องบินไปหา, ←/→ ดูทีละใบ, Esc ดูทั้งบอร์ด (เฉพาะเครื่องตัวเอง); เวลาพูดเริ่มนับหลังโชว์ชื่อ | ให้ทุกคนตามสิ่งที่คนพูดเขียนไว้บนบอร์ดจริง; โหมด anonymous ไม่ไฮไลต์ (กันเปิดเผยว่าใครเขียน) |
| Picker สำรอง | วงล้อ 2D (canvas) เมื่อไม่มี WebGL หรืออยู่ใน Lite mode | — |
| เสียง | สังเคราะห์ด้วย WebAudio (ไม่มีไฟล์เสียง), ปิดเป็นค่าเริ่มต้นจนกว่าจะกด | ไม่เพิ่มขนาดดาวน์โหลด + ไม่ติดลิขสิทธิ์ |
| สติ๊กเกอร์ | Microsoft Fluent Emoji 3D (MIT) 6 แพ็ก 116 ตัว, build ด้วย `tools/build-stickers` | ใช้ได้เชิงพาณิชย์, สไตล์เดียวกันทั้งชุด |
| Confetti | `canvas-confetti` lazy-load (4 KB gzip) | เล็กกว่า 30 KB ตามกฎ dependency |
| สติ๊กเกอร์เพิ่ม (13 ธ.ค.) | 12 แพ็ก 260 ตัว (+ทำงาน, ของกิน, ฟ้า&ธรรมชาติ, ของเล่น, มือ&ท่าทาง, หัวใจ&สัญลักษณ์, ป้ายคำ 28) | ยังเป็น Fluent Emoji (MIT) ชุดเดียวกัน |
| ชิ้นงานที่สร้างเอง | ป้ายข้อความ (`custom/text`), รูปทรง 15 แบบ (`shape/*` เช่น ลูกศร วงกลมไฮไลต์ บับเบิลคำพูด เทปกาว), รูปภาพ (`custom/image`) — ใช้ entity `Sticker` เดิม + field `text`/`color`/`img` | ลาก/หมุน/ย่อขยาย/ลบ/สิทธิ์/export ใช้ของเดิมได้หมด; แก้ข้อความ/สีด้วย `sticker.edit` (เจ้าของเท่านั้น ช่วง writing) |
| รูปภาพ | client ย่อเป็น WebP ≤1600px ≤1.5 MB → `POST /api/rooms/:id/images` (header `x-user-id`/`x-user-secret`) → เก็บใน DO storage แบ่งชิ้น 120 KB | WebSocket จำกัด 4 KB; ไม่ต้องตั้ง R2 เพิ่ม; ตรวจชนิดจาก magic bytes (ไม่รับ SVG), เสิร์ฟพร้อม `nosniff` + CSP; ลบสติ๊กเกอร์ = ลบไฟล์; รูปที่อัปแล้วไม่ได้แปะถูกเก็บกวาดหลัง 15 นาที; โควตา 20 รูป/คน, 200 รูป/ห้อง |
| เพลง | เครื่องเล่น YouTube จุดเดียวมุมขวาล่าง, คิวเป็น state ของห้อง, ตำแหน่งเพลงคำนวณจาก `startedAt` เวลา server (ซิงก์ทุก 2 วิ คลาดเกิน 2 วิ → seek) | ทุกคนได้ยินเพลงเดียวกัน; ต้องกด "ฟังด้วย" เองในแต่ละเครื่อง (นโยบาย autoplay) และปรับเสียงได้เฉพาะเครื่อง; IFrame API โหลดเมื่อกดฟังเท่านั้น |
| เกมปริศนา | host กด "🧩 เริ่มเกม" ได้ทุก phase → ทุกคนโหวต → host เลือกเกมได้เลยไม่ต้องรอโหวต; 3 เกม: ตู้เซฟสัญลักษณ์ (การ์ดเบาะแสแจกคนละใบ), แผงไฟดับ (lights out 5×5), ท่อน้ำปริศนา (หมุนท่อ 6×4) | โจทย์สร้างที่ server และเฉลยไม่เคยออกจาก server (`projectGame` กรองต่อคนเหมือนโน๊ต); ทุกคนกดพร้อมกันได้, server ตัดสินว่าปลดล็อกแล้ว; คำใบ้ 3 ครั้ง/เกม; มีแชทของทีมในหน้าเกมเพราะหน้าเกมบัง cursor chat |
| สิทธิ์เพลง | ทุกคนเพิ่มคิวได้ (คนละ ≤10, คิว ≤50); เล่น/หยุด/ข้าม = ทุกคน (host ตั้งเป็น "เฉพาะ host" ได้) | ชื่อเพลงดึงจาก YouTube oEmbed ที่ server (ไม่ต้องมี API key); คลิปที่ปิดการฝังถูกปฏิเสธตั้งแต่ตอนเพิ่ม หรือข้ามอัตโนมัติถ้าเล่นไม่ได้ |
| Cursor ทุกคน | ซ่อนป้ายชื่อเมื่อเกิน 30 คน, วาดด้วย DOM transform ใน rAF (ไม่ผ่าน React) | 100 cursor + 300 โน๊ต ยังได้ 120 fps |
# my-craft-ratio
