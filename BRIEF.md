# Retro Room — Project Brief สำหรับ Claude Code

> เว็บสำหรับทำ Retrospective ของทีมแบบ real-time
> host สร้างห้อง → ส่งลิงก์ → ทีมเข้ามาได้ทันที → เขียนโน๊ตแบบลับ → host กด **Reveal** → ทุกโน๊ตพลิกเปิดพร้อมกัน และบอร์ดถูกล็อก

---

## 0. วิธีใช้ไฟล์นี้กับ Claude Code

1. วางไฟล์นี้ไว้ที่ root ของ repo ใหม่ ตั้งชื่อเป็น `BRIEF.md`
2. Prompt แรกที่แนะนำ:
   ```
   อ่าน BRIEF.md ทั้งไฟล์ แล้วเสนอ (1) โครงสร้างโฟลเดอร์ (2) message protocol
   (3) แผนงานตาม milestone ในหัวข้อ 11 ยังไม่ต้องเขียนโค้ด ถ้ามีจุดไหนไม่ชัด ให้ถามผมก่อน
   ```
3. จากนั้นสั่งทีละ milestone: `ทำ Milestone 1 ตาม BRIEF.md แล้วหยุดให้ผมทดสอบ`
4. ทุกครั้งที่จบ milestone ให้ Claude Code อัปเดตหัวข้อ "สถานะ" ท้ายไฟล์นี้

---

## 1. ภาพรวมผลิตภัณฑ์

| หัวข้อ | รายละเอียด |
|---|---|
| ผู้ใช้หลัก | ทีมขนาด 5–50 คน (ต้องรองรับได้ถึง ~100 คนต่อห้องโดยยังลื่น) |
| การเข้าห้อง | ไม่ต้องสมัคร ไม่ต้อง login แค่เปิดลิงก์ → ใส่ชื่อ → เลือกสี/avatar → เข้าห้อง |
| หัวใจของประสบการณ์ | เห็น cursor ทุกคนขยับลื่นๆ, แปะโน๊ต, แปะสติ๊กเกอร์น่ารัก, โน๊ต private/public, ช็อต Reveal ที่ตื่นเต้น |
| อุปกรณ์ | Desktop เป็นหลัก / มือถือ: ดูได้ + เพิ่มโน๊ต/สติ๊กเกอร์ได้ (ไม่ต้องสมบูรณ์ใน v1) |

### Non-goals (v1)
- ระบบบัญชีผู้ใช้ / ประวัติข้ามห้อง (มีแค่ export)
- Integration กับ Jira, Slack ฯลฯ
- การแก้โน๊ตพร้อมกันหลายคนในใบเดียว (ใบละ 1 เจ้าของ จึงไม่ต้องใช้ CRDT)

---

## 2. บทบาทและสิทธิ์

| การกระทำ | Host | Participant |
|---|---|---|
| สร้างห้อง / ได้ host link | ✅ | – |
| เพิ่ม/ย้าย/ลบโน๊ตของตัวเอง | ✅ | ✅ (เฉพาะช่วง `writing`) |
| แก้ข้อความโน๊ต | เฉพาะของตัวเอง | เฉพาะของตัวเอง |
| สลับโน๊ตตัวเอง private ⇄ public | ✅ | ✅ (เฉพาะช่วง `writing`) |
| เพิ่ม/ย้าย/ลบสติ๊กเกอร์ | ✅ (ลบของทุกคนได้) | ✅ ของตัวเอง (เฉพาะช่วง `writing`) |
| ส่ง emoji reaction / cursor chat | ✅ | ✅ (ทุกช่วง แม้บอร์ดล็อก) |
| กด Reveal / Lock / Unlock / เปลี่ยน phase | ✅ | ❌ |
| ตั้ง timer, Summon ทุกคน, Spotlight การ์ด | ✅ | ❌ |
| เตะคนออก, ลบโน๊ตของคนอื่น | ✅ | ❌ |
| ส่งต่อสิทธิ์ host | ✅ | ❌ |

**กติกาสำคัญ:** ทุก action ต้องตรวจสิทธิ์ที่ **server** เสมอ (client แค่ซ่อนปุ่ม)

---

## 3. Phase ของห้อง (State machine)

```
  writing ──(host: Reveal)──▶ revealed ──(host: Start voting)──▶ voting ──(host: Finish)──▶ done
     ▲                           │
     └──────(host: Unlock)───────┘   (โน๊ตยังคง public ทั้งหมด ไม่กลับเป็น private)
```

| Phase | โน๊ต private | แก้/ย้าย/ลบ โน๊ต+สติ๊กเกอร์ | โหวต | Reaction/Cursor chat |
|---|---|---|---|---|
| `writing` | ซ่อนจากคนอื่น (เห็นเป็นการ์ดคว่ำ) | ✅ | ❌ | ✅ |
| `revealed` | **เปิดหมด** | ❌ **ล็อก** | ❌ | ✅ |
| `voting` | เปิดหมด | ❌ | ✅ (dot vote คนละ N แต้ม) | ✅ |
| `done` | เปิดหมด | ❌ | ❌ | ✅ + ปุ่ม Export |

Host เท่านั้นที่ขยับ (pan) / จัดเรียงการ์ดได้ในช่วงล็อก (เพื่อจับกลุ่มระหว่างคุย) — ตั้งค่าได้

---

## 4. ฟีเจอร์ MVP

### 4.1 ห้องและการเข้าร่วม
- `POST /api/rooms` → คืน `{ roomId, hostKey }`
  - `roomId` = nanoid ≥ 10 ตัว (เดาไม่ได้)
  - `hostKey` = secret เก็บใน `localStorage` ของ host และอยู่ใน **host link** เท่านั้น
- Guest link: `/r/{roomId}` · Host link: `/r/{roomId}?k={hostKey}` (หลังเปิดครั้งแรกให้ลบ `k` ออกจาก URL bar)
- หน้า join: ชื่อ, สี (auto สุ่มจาก palette), avatar emoji
- ปุ่ม "Copy invite link" + QR code (สำหรับเปิดบนจอประชุม)
- Template ตอนสร้างห้อง: *Went well / To improve / Action items*, *Start / Stop / Continue*, *Mad / Sad / Glad*, *4Ls*, **ส่งท้ายปี** (🏆 ภูมิใจที่สุดปีนี้ / 📚 บทเรียน / 🙏 อยากขอบคุณใคร / 🎯 ปีหน้าอยากให้…) หรือบอร์ดเปล่า
- เลือกธีมตอนสร้างห้อง (ดูหัวข้อ 7.5) ระบบเสนอธีมตามช่วงวันที่ให้อัตโนมัติ
- ห้องหมดอายุอัตโนมัติ (เช่น 30 วัน) ผ่าน Durable Object alarm

### 4.2 Live cursors
- เห็น cursor ทุกคน พร้อมป้ายชื่อ + สีของคนนั้น
- ส่งพิกัดเป็น **board coordinates** (ไม่ใช่ screen) เพื่อให้ถูกต้องแม้ zoom ต่างกัน
- รายละเอียดการทำให้ลื่น อยู่ในหัวข้อ 6

### 4.3 บอร์ด (Canvas)
- Infinite canvas แบบ pan/zoom (ลากด้วย Space+drag หรือ middle mouse, zoom ด้วย Ctrl+wheel / pinch)
- พื้นหลังมี "โซนคอลัมน์" ตาม template (เป็นแค่ภาพพื้นหลัง+หัวข้อ โน๊ตวางที่ไหนก็ได้)
- Mini-map มุมขวาล่าง (optional ใน MVP)

### 4.4 โน๊ต
- สร้างด้วยการ double-click บนบอร์ด หรือกด `N`
- มีสีให้เลือก 6–8 สีพาสเทล, ฟอนต์ลายมือน่ารัก (เช่น `Itim` หรือ `Mali` จาก Google Fonts ซึ่งรองรับภาษาไทย)
- ลากย้ายได้, resize ไม่จำเป็นใน MVP (ขนาดคงที่ + ข้อความล้นให้ scroll หรือย่อฟอนต์อัตโนมัติ)
- ค่าเริ่มต้นของโน๊ตใหม่ = **private** (ตั้งค่าได้ในห้อง)
- ไอคอน 🔒/🌐 บนโน๊ตเพื่อสลับ private ⇄ public

### 4.5 Private / Public และการ Reveal (สำคัญที่สุด)

**ข้อกำหนดด้านความปลอดภัย:** เนื้อหาโน๊ต private **ต้องไม่ถูกส่งไปที่เครื่องของคนอื่นเลย** จนกว่าจะ reveal
(ห้ามส่งไปแล้วแค่ซ่อนด้วย CSS เพราะคนเปิด DevTools ก็แอบดูได้)

- Server ถือ state เต็ม แล้ว **กรองก่อนส่งให้แต่ละ client**:
  - ถ้า `note.visibility === 'private'` และ `note.authorId !== viewer.userId` และห้องยังไม่ reveal
    → ส่งแค่ `{ id, x, y, color, authorId, hidden: true }` ไม่มี `text` และไม่มีความยาวข้อความ
  - ถ้าห้องเปิดโหมด Anonymous → ตัด `authorId` ออกด้วย (ทุก phase)
- คนอื่นเห็นโน๊ต private เป็น **การ์ดคว่ำ** (ลวดลายหลังการ์ด + สีของเจ้าของ) และการ์ดจะ "ดุ๊กดิ๊ก" เบาๆ ตอนเจ้าของกำลังพิมพ์ (ส่ง event `typing` แบบ ephemeral)
- เมื่อ host กด **Reveal**:
  1. Server ส่ง `reveal.countdown` (3…2…1) ให้ทุกคน
  2. Server เปลี่ยนทุกโน๊ตเป็น public, ตั้ง `phase = 'revealed'`, บันทึกลง storage
  3. Broadcast `reveal.payload` พร้อมข้อความโน๊ตทั้งหมด → client เล่นแอนิเมชันพลิกการ์ด
  4. ตั้งแต่นี้ server ปฏิเสธทุก action ที่แก้บอร์ด (ยกเว้นของ host ตามข้อ 3)
- Host เห็นตัวนับ "เขียนแล้ว 23 ใบ จาก 8 คน" + รายชื่อคนที่ยังไม่ได้เขียน เพื่อรู้ว่าพร้อม reveal หรือยัง

### 4.6 สติ๊กเกอร์
- ถาดสติ๊กเกอร์ด้านล่าง แบ่งเป็นแพ็ก (แท็บ) + ช่องค้นหา + "ใช้ล่าสุด"
- คลิกเลือกแล้วคลิกบนบอร์ด = แปะ (โหมด stamp: แปะได้ต่อเนื่องจนกด Esc)
- หมุน/ย่อขยายได้ด้วย handle, แปะทับโน๊ตได้
- แปะแล้วมีแอนิเมชัน "squish/bounce" สั้นๆ
- รายละเอียดแหล่งสติ๊กเกอร์และ manifest อยู่ในหัวข้อ 8

### 4.7 แผงควบคุมของ Host
- ปุ่ม Reveal (ใหญ่ เด่น), Lock/Unlock, Start voting, Finish
- Timer (3/5/10 นาที หรือกำหนดเอง) แสดงให้ทุกคนเห็นพร้อมกัน — ใช้เวลาจาก server (`endsAt`) ไม่ใช่นับในเครื่อง
- Summon: ดึง viewport ทุกคนมาที่จุดที่ host มองอยู่
- ตั้งค่าห้อง: anonymous mode, จำนวนแต้มโหวต, ค่าเริ่มต้น private/public, ห้ามแปะสติ๊กเกอร์
- รายชื่อผู้เข้าร่วม + ปุ่มเตะออก + ส่งต่อสิทธิ์ host

### 4.8 โหวตและสรุป
- Dot vote: คนละ N แต้ม (ค่าเริ่ม 3) กดที่การ์ด, กดซ้ำเพื่อถอน
- Host กด "Sort by votes" → การ์ดเลื่อนเรียงลำดับด้วยแอนิเมชัน (FLIP)
- Export: Markdown (copy ได้เลย) + PNG ของบอร์ด

---

## 5. สถาปัตยกรรม

### 5.1 Stack ที่แนะนำ

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| Frontend | React + Vite + TypeScript | คุ้นมือ, เร็ว |
| State บน client | Zustand (ข้อมูลบอร์ด) + ref/DOM ตรงๆ (cursor) | cursor ไม่ผ่าน React render |
| Realtime server | **Cloudflare Workers + Durable Objects** (1 ห้อง = 1 Durable Object) ผ่านไลบรารี `partyserver` / client `partysocket` | WebSocket ในตัว, ห้องแยกกันชัดเจน, ใช้ Hibernation API ประหยัด, deploy ง่าย |
| Storage | Durable Object storage (SQLite) เก็บ snapshot ห้อง | ไม่ต้องมี DB แยก |
| Validation | `zod` (ใช้ schema ร่วมกันทั้ง client/server) | กัน message แปลกปลอม |
| Animation | CSS transforms + Web Animations API, `canvas-confetti` (เล็ก) | ไม่ต้องลากไลบรารีใหญ่ |
| Hosting | Cloudflare (static assets + Worker) | ที่เดียวจบ |

**ทำไมไม่ใช้ Yjs / storage แบบ CRDT ของบริการ realtime สำเร็จรูป:** พวกนั้นซิงก์ข้อมูลทั้งก้อนให้ทุกคนในห้อง ทำให้โน๊ต private รั่วไปถึงเครื่องคนอื่น เราต้องการ server ที่ **กรองข้อมูลรายคน** ได้ และเนื่องจากโน๊ตแต่ละใบแก้ได้คนเดียว จึงไม่จำเป็นต้องใช้ CRDT

**ทางเลือกสำรอง:** Supabase (Realtime Broadcast สำหรับ cursor + Postgres พร้อม Row Level Security สำหรับโน๊ต private)

### 5.2 แผนภาพ

```
 Browser (Host)  ─┐
 Browser (A)     ─┼── WebSocket ──▶  Worker (router)  ──▶  RoomDO[roomId]
 Browser (B…N)   ─┘                                         ├─ state เต็ม (notes, stickers, phase, votes)
                                                            ├─ presence (ใครออนไลน์, cursor ล่าสุด)
                                                            ├─ tick ทุก 50ms → ส่ง cursor batch
                                                            └─ storage snapshot (debounce 1–2 วินาที)
```

### 5.3 โครงสร้าง repo

```
/apps/web          React app
/apps/server       Worker + RoomDO
/packages/shared   types, zod schemas, reducer (applyOp), permission rules
/tools/bots        สคริปต์จำลองผู้ใช้ N คน (load test + demo)
```

`packages/shared/reducer.ts` ใช้ทั้งสองฝั่ง: client ใช้ทำ optimistic update, server ใช้เป็นตัวจริง

### 5.4 Data model

```ts
type Phase = 'writing' | 'revealed' | 'voting' | 'done';

interface Room {
  id: string;
  hostUserId: string;
  hostKeyHash: string;          // เก็บแค่ hash
  phase: Phase;
  template: TemplateId;
  theme: ThemeId;               // 'everyday' | 'year-end' | 'christmas' | 'songkran' | …
  speaker: {
    spoken: string[];           // userId ที่พูดไปแล้ว
    current: string | null;     // คนที่กำลังพูด
    includeNoNotes: boolean;    // สุ่มรวมคนที่ไม่มีโน๊ตด้วยไหม
  };
  settings: {
    anonymous: boolean;
    defaultVisibility: 'private' | 'public';
    votesPerPerson: number;
    stickersEnabled: boolean;
    maxUsers: number;           // ค่าเริ่ม 150
  };
  timer: { endsAt: number | null };
  createdAt: number;
}

interface User {
  id: string;                   // สร้างครั้งแรกแล้วเก็บใน localStorage (กลับเข้าห้องได้ตัวเดิม)
  name: string;
  color: string;
  avatar: string;               // emoji
}

interface Note {
  id: string;
  authorId: string;
  x: number; y: number; z: number;
  color: string;
  text: string;                 // ≤ 500 ตัวอักษร
  visibility: 'private' | 'public';
  votes: Record<string, number>; // userId → จำนวนแต้ม
  updatedAt: number;
}

interface Sticker {
  id: string;
  ownerId: string;
  stickerKey: string;           // อ้างอิง manifest เช่น "fluent/party-popper"
  x: number; y: number; z: number;
  scale: number; rotation: number;
}
```

### 5.5 Message protocol (ร่าง)

แยก **ephemeral** (ไม่บันทึก) กับ **persistent** (บันทึก) ให้ชัด

**Client → Server**
| type | ประเภท | หมายเหตุ |
|---|---|---|
| `hello { userId, name, color, avatar, hostKey? }` | – | ครั้งแรกหลังต่อ socket |
| `cursor { x, y }` | ephemeral | ≤ 20 ครั้ง/วินาที |
| `typing { noteId }` | ephemeral | throttle 1 ครั้ง/วินาที |
| `react { emoji, x, y }` | ephemeral | rate limit |
| `chat { text }` | ephemeral | cursor chat, ≤ 80 ตัวอักษร |
| `note.create / note.move / note.text / note.visibility / note.delete` | persistent | |
| `sticker.add / sticker.transform / sticker.remove` | persistent | |
| `vote { noteId, delta }` | persistent | |
| `host.phase { phase }`, `host.timer`, `host.summon { viewport }`, `host.spotlight { noteId \| null }`, `host.kick`, `host.settings` | – | ต้องเป็น host |
| `host.pick { style }`, `host.pickDone`, `host.pickSkip`, `host.pickReroll` | persistent | สุ่มคนพูด (หัวข้อ 7.4) |
| `ping { t }` | – | ใช้ sync นาฬิกากับ server |

**Server → Client**
| type | หมายเหตุ |
|---|---|
| `init { you, room, users, notes, stickers }` | snapshot ที่ **กรองแล้วสำหรับคนนี้** |
| `presence.join / presence.leave` | |
| `cursors [[userId, x, y], …]` | batch ทุก 50ms เฉพาะคนที่ขยับ |
| `op { …, by, seq }` | การเปลี่ยนแปลง persistent (กรองแล้ว) |
| `ack { clientOpId } / reject { clientOpId, reason }` | ให้ client rollback optimistic update ได้ |
| `reveal.countdown`, `reveal.payload` | |
| `fx { kind, … }` | reaction, chat, typing, summon, spotlight |
| `pick.start { style, winnerId, pool, seed, startAt }` | ทุกเครื่องเล่นแอนิเมชันสุ่มชุดเดียวกันพร้อมกัน |
| `pong { t, serverNow }` | client คำนวณ clock offset |

ทุก message ต้องผ่าน zod validation และ permission check ตาม role + phase ก่อนใช้

---

## 6. งบประสิทธิภาพ (ต้องไม่กระตุก)

### เป้าหมาย
- **60fps** บนโน้ตบุ๊กระดับกลาง ที่ 50 คนขยับเมาส์พร้อมกัน + 300 โน๊ต + 200 สติ๊กเกอร์
- 100 คน: ยังใช้งานได้ลื่น โดยลดรายละเอียดอัตโนมัติ
- JS เริ่มต้น < 200 KB (gzip), แพ็กสติ๊กเกอร์โหลดเมื่อเปิดแท็บนั้น

### กฎที่ Claude Code ต้องทำตาม
1. **Cursor**
   - ส่งเฉพาะตอนขยับ, ≤ 20Hz, ปัดเป็นจำนวนเต็ม
   - Server ไม่ relay ทันที แต่รวบเป็น batch ทุก 50ms แล้วส่งครั้งเดียวต่อ client
   - Client ทำ interpolation (lerp/spring) ใน `requestAnimationFrame` ให้ลื่นเป็น 60fps
   - อัปเดต DOM ด้วย `transform: translate3d()` ผ่าน ref ตรงๆ **ห้ามทำให้ React re-render ทุกครั้งที่ cursor ขยับ**
   - ป้ายชื่อจางหายเมื่อนิ่ง 3 วินาที, ซ่อน cursor ที่นิ่งเกิน 10 วินาที
   - เกิน 30 คน: วาดเฉพาะ cursor ที่อยู่ใน viewport
2. **การลากโน๊ต/สติ๊กเกอร์**: ขยับในเครื่องทันที (optimistic), ส่งตำแหน่งระหว่างลาก ≤ 20Hz, ส่งตำแหน่งสุดท้ายตอนปล่อย; คนอื่นเห็นป้าย "X กำลังลาก" บนการ์ดนั้น
3. **ข้อความโน๊ต**: debounce 300ms ก่อนส่ง
4. **Render**: โน๊ต/สติ๊กเกอร์เป็น div วางตำแหน่งด้วย transform, `React.memo` ทุกใบ, ใช้ `will-change` เฉพาะตอนลาก, ไม่ใช้ box-shadow หนักๆ หรือ `filter: blur` บนของจำนวนมาก
5. **Animation**: ใช้เฉพาะ `transform` และ `opacity`; สติ๊กเกอร์เคลื่อนไหว (Lottie/APNG/WebP) เล่นแค่ 2 วินาทีหลังแปะ และตอน hover, จำกัดให้เล่นพร้อมกันได้ไม่เกิน ~10 ตัว
6. **Lite mode**: เปิดอัตโนมัติเมื่อ `prefers-reduced-motion` หรือ fps ต่ำกว่า 40 ต่อเนื่อง 3 วินาที → ปิด confetti, ปิดสติ๊กเกอร์เคลื่อนไหว, ลด cursor เหลือ 10Hz
7. **Server**: rate limit ต่อ connection, จำกัดจำนวนโน๊ต (เช่น 50/คน) และสติ๊กเกอร์ (เช่น 100/คน), บันทึก storage แบบ debounce ไม่ใช่ทุก op
8. **Reconnect**: `partysocket` ต่อใหม่อัตโนมัติ → ได้ `init` ใหม่ทั้งก้อน แสดงแถบ "กำลังเชื่อมต่อใหม่…"

---

## 7. ฟีเจอร์ "ว้าว" ที่ยังเบา

จัดตามความคุ้มค่า (ผลกระทบสูง / ต้นทุนต่ำ ก่อน)

### Tier A — ควรมีตั้งแต่เวอร์ชันแรก
| ฟีเจอร์ | ทำไมว้าว | ทำให้เบาอย่างไร |
|---|---|---|
| **Reveal show** | นับถอยหลัง 3-2-1 กลางจอ → การ์ดพลิก 3D ไล่เป็นคลื่นจากซ้ายไปขวา → confetti | CSS `rotateY` + delay ตามตำแหน่ง x, confetti ยิงครั้งเดียว |
| **การ์ดคว่ำดุ๊กดิ๊กตอนมีคนพิมพ์** | สร้างความลุ้นก่อน reveal | event `typing` 1 ครั้ง/วินาที + CSS keyframe |
| **Emoji reaction burst** | กด `R` หรือเลข 1–6 → emoji ลอยพุ่งจาก cursor | ephemeral, DOM element อายุ 1.5 วินาที, จำกัด 30 ตัวบนจอ |
| **Cursor chat** | กด `/` พิมพ์ข้อความสั้นที่ลอยข้าง cursor (แบบ Figma) | ephemeral, หายไปเองใน 5 วินาที |
| **Shared timer** | วงแหวนนับถอยหลัง, 10 วินาทีสุดท้ายเต้นเป็นจังหวะ | ใช้ `endsAt` จาก server, วาดด้วย SVG |
| **Sort by votes แบบ FLIP** | การ์ดไหลไปเรียงตามคะแนนอย่างนุ่มนวล | เทคนิค FLIP ใช้แค่ transform |
| **ตัวนับความคืบหน้า** | "เขียนแล้ว 23 ใบ · 2 คนยังไม่เขียน" | คำนวณจาก state ที่มีอยู่ |

### Tier B — รอบถัดไป
| ฟีเจอร์ | รายละเอียด |
|---|---|
| **Summon / Follow host** | host กดแล้วจอทุกคนเลื่อนมาที่จุดเดียวกัน (animate pan/zoom) |
| **Spotlight** | host คลิกการ์ด → การ์ดนั้นขยายกลางจอ ที่เหลือหรี่ลง ใช้ตอนคุยทีละใบ |
| **วงล้อสุ่มคนพูด** | วงล้อชื่อผู้เข้าร่วมหมุนแล้วหยุดที่คนต่อไป (CSS rotate + easing) |
| **High-five** | cursor 2 คนชนกันแล้วกดคลิกพร้อมกัน → ประกายเล็กๆ ✋✨ |
| **Mood check-in** | เปิดห้องมาทุกคนเลือกสภาพอากาศอารมณ์ ☀️⛅🌧️⛈️ แสดงเป็นกราฟแท่งเล็ก |
| **ธีมตามเทศกาล** | สงกรานต์, ลอยกระทง, ปีใหม่ — เปลี่ยนแค่ CSS variables + พื้นหลัง SVG |
| **เสียงเอฟเฟกต์** | ป๊อปตอนแปะ, ฟึ่บตอนพลิกการ์ด (ไฟล์เล็ก < 10KB, ปิดได้, ปิดเป็นค่าเริ่มต้นสำหรับ participant) |

### Tier C — อนาคต
- AI ช่วยจับกลุ่มโน๊ตที่คล้ายกัน + สรุป action items (เรียก LLM ครั้งเดียวตอน `done` ไม่กระทบ real-time)
- Replay: ดูย้อนการเปลี่ยนแปลงของบอร์ดแบบ timelapse (เก็บ op log อยู่แล้ว)
- อัปโหลดสติ๊กเกอร์ประจำทีม (รูปหน้าเพื่อนร่วมทีม, โลโก้ทีม)

---

## 7.4 สุ่มคนออกมาพูดแบบ 3D (Speaker Picker)

ใช้หลัง Reveal เพื่อสุ่มว่าใครจะออกมาเล่าโน๊ตของตัวเองเป็นคนต่อไป ทุกคนเห็นแอนิเมชัน 3D เดียวกันพร้อมกัน

### Flow
1. หลัง Reveal host กดปุ่ม **🎲 สุ่มคนพูด** แล้วเลือกสไตล์ (ค่าเริ่มต้นตามธีม)
2. Pool = คนที่มีโน๊ต ≥ 1 ใบ และยังไม่ได้พูด (ตั้งค่าให้รวมทุกคนได้)
3. Host กด **Spin** → **server เป็นคนสุ่ม** (`crypto.getRandomValues`) แล้วส่ง `pick.start { style, winnerId, pool, seed, startAt }` โดย `startAt = serverNow + 400ms`
4. ทุก client เล่นแอนิเมชันจากฟังก์ชัน `timeline(t, seed, winnerId)` ที่ **deterministic** ทุกเครื่องจึงเห็นภาพเดียวกัน และแอนิเมชันถูกออกแบบให้ "ไปจบ" ที่ผู้ถูกเลือกเสมอ
5. ตอนจบ: avatar + ชื่อผู้ถูกเลือกขึ้นใหญ่กลางจอ → โน๊ตทั้งหมดของคนนั้นบินมาเรียงกลางจอ (ใช้ Spotlight เดิม) → timer พูด (ตั้งได้ เช่น 2 นาที) เริ่มนับ คนอื่นส่ง reaction ได้ตลอด
6. Host กด **ถัดไป** (บันทึกว่าพูดแล้ว + กลับบอร์ด) / **สุ่มใหม่** / **ข้าม**
7. แสดงความคืบหน้า "พูดแล้ว 4 / 9 คน" + avatar ของคนที่พูดแล้วเป็นสีเทา
8. Late joiner (เข้าห้องระหว่างแอนิเมชัน): ได้ state ปัจจุบัน ถ้าแอนิเมชันยังไม่จบให้กระโดดไปที่เวลาปัจจุบันของ timeline

**Clock sync:** ตอนเชื่อมต่อให้ ping 5 ครั้ง เอาค่า RTT ต่ำสุดมาคำนวณ `offset = serverNow - (clientSend + rtt/2)` แล้วใช้ `Date.now() + offset` ทุกครั้งที่อ้าง `startAt`

### สไตล์ที่ให้เลือก

| สไตล์ | ภาพที่เห็น | วิธีสร้าง (เบา) | ความยาก | ธีมที่เข้า |
|---|---|---|---|---|
| **🎁 กล่องของขวัญ** ⭐ ทำก่อน | กล่องของขวัญ 1 กล่องต่อ 1 คน (มีป้ายชื่อห้อยติด) วางเป็นกองบนพื้นหิมะ → แสงไฟส่องไล่ทีละกล่องแบบ roulette ช้าลงเรื่อยๆ → กล่องที่ถูกเลือกสั่น 3 จังหวะ → ริบบิ้นคลาย ฝาเด้งขึ้น → avatar ลอยออกมาพร้อมประกายดาวและ confetti | กล่อง = `RoundedBox` 2 ชิ้น (ตัว + ฝา), ริบบิ้น = box บางๆ, สีกล่องสุ่มจาก seed, ไม่ต้องโหลดโมเดล | ⭐⭐ | ส่งท้ายปี / คริสต์มาส |
| **🧊 รูบิก** ⭐ ทำก่อน | รูบิกลอยหมุนกลางจอ → สลับหน้ารัวๆ 2 วินาที → ค่อยๆ หมุนแก้จนหน้าหนึ่งเป็นสีของผู้ถูกเลือก ตรงกลางเป็น avatar → กล้องโคจรรอบแล้วซูมเข้า | 27 ลูกเต๋าเล็กแบบ procedural, หมุนทีละชั้นด้วย pivot group; **เคล็ดลับ:** ไม่ต้องเขียน solver จริง สร้างลำดับการสลับจาก seed แล้วเล่นย้อนกลับ = "แก้" ส่วนสีหน้าสุดท้ายกำหนดได้ตั้งแต่สร้าง | ⭐⭐⭐ | ทุกธีม |
| **🎋 เซียมซี** | กระบอกเซียมซีเขย่า (มีเสียงไม้กระทบ) → ไม้หนึ่งอันค่อยๆ เลื่อนหล่นลงพื้น → กล้องซูมอ่านชื่อบนไม้ → ใบเซียมซีขึ้นมาเป็นคำทำนายขำๆ เกี่ยวกับ sprint หน้า | cylinder หลายอัน, ชื่อเขียนลง canvas texture, คำทำนายดึงจากรายการที่ทีมเขียนเองได้ (`fortunes.json`) | ⭐⭐ | ปีใหม่ / สงกรานต์ |
| **🎆 พลุ** | จรวดพุ่งขึ้นฟ้ามืด → ระเบิดเป็นอนุภาค → อนุภาคเรียงตัวเป็น avatar + ชื่อ | `Points` 2,000–4,000 จุด, ตำแหน่งปลายทาง sample จากการวาดชื่อลง canvas | ⭐⭐⭐ | ส่งท้ายปี |
| **🔮 ตู้กาชาปอง** | หมุนลูกบิด → แคปซูลกลิ้งลงช่อง → ฝาแคปซูลเปิด avatar เด้งออกมา | ครึ่งทรงกลม 2 ชิ้น + ตู้ทรงกล่อง | ⭐⭐ | ทุกธีม |
| **❄️ ลูกแก้วหิมะ** | ลูกแก้วถูกเขย่า หิมะฟุ้ง → หิมะค่อยๆ ตกลง เห็นตุ๊กตา avatar ข้างใน | ทรงกลมโปร่งแบบ alpha ธรรมดา (ห้ามใช้ transmission material เพราะหนัก) | ⭐⭐ | คริสต์มาส |
| ~~ตู้คีบตุ๊กตา~~ | สนุกแต่ต้องใช้ physics | ไม่แนะนำในรอบแรก | ⭐⭐⭐⭐ | – |

**ลำดับที่แนะนำ:** กล่องของขวัญ (เข้ากับช่วงปีใหม่และทำง่ายสุด) → รูบิก → เซียมซี → ที่เหลือ

### กฎ 3D ไม่ให้กระตุก
- ใช้ `three` + `@react-three/fiber` + `@react-three/drei` โดย **lazy-load** (`import()`) เฉพาะตอน host เปิด picker หรือตอนได้รับ `pick.start` ห้ามอยู่ใน bundle แรก (ให้ prefetch ตอนเข้า phase `revealed`)
- สร้างวัตถุแบบ procedural เป็นหลัก ถ้าจำเป็นต้องใช้โมเดล ให้ใช้ GLB บีบด้วย meshopt/Draco ขนาด ≤ 300KB ต่อชิ้น
- แสง: hemisphere 1 ดวง + directional 1 ดวง, ไม่ใช้ HDRI ใหญ่, ไม่ใช้ shadow map (ใช้เงาวงรีจางๆ ใต้วัตถุแทน)
- Canvas เต็มจอ 1 อันเป็น overlay, จำกัด DPR ที่ `[1, 1.75]`, ใช้ `frameloop="demand"` และหยุด render เมื่อแอนิเมชันจบ, `dispose()` geometry/texture ตอนปิด
- แอนิเมชันรวม 4–7 วินาที host กดข้ามได้
- ระหว่างเล่น 3D: หยุดวาด cursor ของบอร์ดด้านหลัง (แต่ยังส่ง reaction ได้ ลอยทับ overlay)
- Avatar emoji ให้วาดลง canvas แล้วทำเป็น texture (cache ไว้)
- **Fallback:** ไม่มี WebGL / Lite mode → เวอร์ชัน 2D (การ์ดชื่อสับไพ่ด้วย CSS) ผลลัพธ์เดียวกัน
- ทดสอบบนโน้ตบุ๊กที่ไม่มีการ์ดจอแยก ต้องได้ ≥ 50fps

---

## 7.5 ระบบธีม

ธีม 1 อัน = แพ็กเกจเดียวที่เปลี่ยนบรรยากาศทั้งห้อง host เลือกตอนสร้างห้องและเปลี่ยนได้ทุกเมื่อ (ทุกคนเปลี่ยนตามทันที)

```ts
interface Theme {
  id: ThemeId;
  name: string;
  cssVars: Record<string, string>;   // พาเลตสี, เงา, มุมโค้ง
  background: string;                // SVG/CSS layers
  ambient?: 'snow' | 'sparkles' | 'petals' | 'bubbles' | null;
  noteColors: string[];
  stickerPacks: string[];            // แพ็กที่ขึ้นแท็บแรก
  pickerStyle: PickerStyle;          // สไตล์สุ่มคนพูดค่าเริ่มต้น
  revealEffect: 'confetti' | 'fireworks' | 'snowburst' | 'splash';
  sounds?: { reveal?: string; pop?: string };
  suggestBetween?: [string, string]; // ช่วงวันที่ให้ระบบแนะนำ เช่น ['12-01', '01-15']
}
```

**Ambient effect** (หิมะ, ประกายไฟ): วาดบน canvas 2D แผ่นเดียว ≤ 150 อนุภาค, หยุดเมื่อแท็บไม่ได้เปิดอยู่, ปิดใน Lite mode, ผู้ใช้แต่ละคนปิดเองได้

### ธีมที่วางแผนไว้

| ธีม | บรรยากาศ | Reveal | Picker | ช่วงที่ใช้ |
|---|---|---|---|---|
| **🎆 ส่งท้ายปี (Year-End Countdown)** ⭐ ทำก่อน | ท้องฟ้ากลางคืนสีกรมท่า + ทอง, สายไฟประดับห้อยขอบบน, หิมะบางๆ (ปิดได้), โน๊ตสีครีม/ทอง/ชมพูพีช | นับถอยหลังแบบเคาต์ดาวน์ปีใหม่ 3-2-1 → พลุ + การ์ดพลิก | 🎁 กล่องของขวัญ | 1 ธ.ค. – 15 ม.ค. |
| 🎄 คริสต์มาสอบอุ่น (สลับจากธีมบนได้) | แดง-เขียว-ไม้, กระท่อมหิมะ | snowburst | ❄️ ลูกแก้วหิมะ | 1–26 ธ.ค. |
| ☁️ Everyday (ค่าเริ่มต้น) | ครีมพาสเทล สะอาดตา | confetti | 🧊 รูบิก | ทั้งปี |
| 💦 สงกรานต์ | ฟ้า-ขาว ลายดอกไม้ | น้ำสาด (splash) | 🎋 เซียมซี | เม.ย. |
| 🏮 อนาคต | ลอยกระทง, ฮาโลวีน ฯลฯ | – | – | – |

**สติ๊กเกอร์แพ็ก "ส่งท้ายปี":** 🎆 🎁 🥂 ⛄ 🎄 🧧 🍾 ✨ 🕛 📅, ป้ายคำ "Happy New Year", "ปีหน้าปังกว่าเดิม", "ขอบคุณที่อยู่ด้วยกันทั้งปี", "2027 มาเลย!"

---

## 7.6 Fast track ให้ทันรีโทรส่งท้ายปี

ถ้าอยากใช้จริงก่อนสิ้นเดือนธันวาคม ให้ทำตามลำดับนี้ แล้วค่อยกลับไปทำส่วนที่เหลือทีหลัง:

1. M0 → M1 → M2 → M3 (ห้อง, cursor, โน๊ต, private + Reveal)
2. สติ๊กเกอร์แบบย่อ: 3 แพ็ก (ส่งท้ายปี, Retro, Reactions)
3. ระบบธีม + ธีม **ส่งท้ายปี** + template **ส่งท้ายปี**
4. Reveal show (Tier A)
5. Speaker Picker: **กล่องของขวัญ** + fallback 2D
6. ข้ามไปก่อน: voting, export PNG, Tier B, picker สไตล์อื่น

---

## 8. สติ๊กเกอร์

### แหล่งที่ใช้ได้ (ต้องตรวจ license ล่าสุดก่อนใช้จริง และใส่ credit ตามเงื่อนไข)
| แพ็ก | สไตล์ | License (ณ ตอนเขียน) |
|---|---|---|
| Microsoft Fluent Emoji | 3D / flat / น่ารักมาก | MIT |
| Twemoji | flat สดใส | CC BY 4.0 (ต้องให้ credit) |
| OpenMoji | เส้นสะอาด มีหมวดพิเศษเยอะ | CC BY-SA 4.0 |
| Google Noto Emoji | ทั่วไป | Apache 2.0 (ส่วนแบบเคลื่อนไหวให้ตรวจ license แยก) |
| แพ็กของทีมเอง | วาดเอง / AI gen แล้วแต่งเอง | ของเราเอง |

### หมวดที่แนะนำ
- **Retro**: 🔥 ปัง, 🐛 บั๊ก, 🧯 ดับไฟ, 💡 ไอเดีย, 🙏 ขอบคุณ, ⚠️ ระวัง, 🚀 shipped, 🧱 blocker, ⏰ ไม่ทัน
- **Reactions**: ❤️ 👍 😂 😮 😢 👏 💯
- **สัตว์น่ารัก**: แมว หมา ไดโนเสาร์ แพนด้า เพนกวิน
- **ไทยๆ**: ชานมไข่มุก, ช้าง, ตุ๊กตุ๊ก, ข้าวเหนียวมะม่วง, พวงมาลัย
- **ป้ายคำ**: "ทำดีมาก!", "ไว้คุยกัน", "+1", "WIP", "Done ✅"

### Manifest (`/apps/web/public/stickers/manifest.json`)
```json
{
  "packs": [
    {
      "id": "retro",
      "name": "Retro",
      "icon": "retro/fire.svg",
      "credit": "Microsoft Fluent Emoji (MIT)",
      "stickers": [
        { "key": "retro/fire", "file": "retro/fire.svg", "tags": ["fire", "ปัง", "hot"] },
        { "key": "retro/bug",  "file": "retro/bug.svg",  "tags": ["bug", "บั๊ก"], "animated": "retro/bug.webp" }
      ]
    }
  ]
}
```
- ไฟล์นิ่งเป็น SVG หรือ WebP ≤ 256px, ไฟล์เคลื่อนไหวเป็น animated WebP หรือ Lottie (โหลดเมื่อจำเป็น)
- เขียนสคริปต์ `tools/build-stickers` ที่อ่านโฟลเดอร์แล้วสร้าง manifest + optimize ไฟล์ให้อัตโนมัติ

---

## 9. UI / UX

```
┌─────────────────────────────────────────────────────────────────────┐
│ Sprint 42 Retro   [● Writing]   ⏱ 04:32   👤👤👤👤 +8   [🔗 Invite] │  ← top bar
├──┬──────────────────────────────────────────────────────────────────┤
│✋│                                                                  │
│📝│                       บอร์ด (pan / zoom)                          │
│🎨│                                                                  │
│😀│                                                        ┌──────┐  │
│  │                                                        │ map  │  │
├──┴──────────────────────────────────────────────────────────────────┤
│  [Retro] [Reactions] [สัตว์] [ไทยๆ] [ป้ายคำ]   🔍   ถาดสติ๊กเกอร์       │
└─────────────────────────────────────────────────────────────────────┘
                     Host panel ลอยมุมขวาบน: [ 🎴 REVEAL ] [🔒] [🗳️] [⏱] [📍 Summon]
```

- โทนสี: พาสเทลอบอุ่น, มุมโค้ง, เงานุ่ม (เงาเดียวทั้งระบบ ไม่ซ้อนหลายชั้น)
- ฟอนต์ UI: `IBM Plex Sans Thai` หรือ `Noto Sans Thai` · ฟอนต์บนโน๊ต: `Itim` หรือ `Mali`
- Phase pill สีต่างกันชัดเจน (เขียว = writing, ม่วง = revealed, ส้ม = voting, เทา = done)
- เมื่อบอร์ดล็อก: แสดงแถบบางๆ ด้านบน "🔒 Host ล็อกบอร์ดแล้ว" และ cursor เปลี่ยนเป็นรูปแม่กุญแจตอน hover บนการ์ด

### Keyboard shortcuts
| ปุ่ม | การทำงาน |
|---|---|
| `N` | โน๊ตใหม่ที่ตำแหน่ง cursor |
| `S` | เปิดถาดสติ๊กเกอร์ |
| `R` หรือ `1`–`6` | ส่ง reaction |
| `/` | Cursor chat |
| `Space` + ลาก | Pan |
| `Esc` | ยกเลิกโหมด / ปิดถาด |
| `Delete` | ลบสิ่งที่เลือก (ของตัวเอง) |

---

## 10. ความปลอดภัย

- `hostKey` เก็บเป็น hash ฝั่ง server, ไม่เคยอยู่ใน guest link, ไม่ถูก broadcast
- เนื้อหาโน๊ต private ไม่ออกจาก server ไปหาคนอื่นจนกว่าจะ reveal (มี automated test ยืนยัน)
- Render ข้อความเป็น text เสมอ ห้ามใช้ `dangerouslySetInnerHTML`
- Validate ทุก message ด้วย zod + ตรวจ role/phase
- Rate limit + จำกัดขนาด message (เช่น ≤ 4KB) + จำกัดจำนวนคนในห้อง
- (Optional) รหัสผ่านห้อง

---

## 11. Milestones และเกณฑ์ผ่าน

| # | งาน | เกณฑ์ผ่าน (Acceptance criteria) |
|---|---|---|
| **M0** | ตั้ง monorepo, Vite app, Worker + RoomDO, shared package, deploy "hello" ขึ้น Cloudflare | เปิดเว็บที่ deploy แล้วได้, `npm run dev` รันทั้งสองฝั่งพร้อมกัน |
| **M1** | สร้างห้อง, host link / guest link, หน้า join, presence, **live cursors** | เปิด 3 แท็บ เห็น cursor กันลื่น, ปิดแท็บแล้วคนหายจากรายชื่อ, รีเฟรชแล้วได้ตัวตนเดิม |
| **M2** | Canvas pan/zoom, โน๊ต (สร้าง/แก้/ลาก/ลบ), template คอลัมน์, บันทึก storage | ปิดทุกแท็บแล้วเปิดใหม่ โน๊ตยังอยู่ครบ |
| **M3** | Private/public, การ์ดคว่ำ, typing indicator, **Reveal + Lock**, ตัวนับความคืบหน้า | Test อัตโนมัติยืนยันว่า WebSocket ของคนอื่นไม่มีข้อความโน๊ต private ก่อน reveal; หลัง reveal participant แก้/ย้าย/ลบไม่ได้ (server ปฏิเสธ) |
| **M4** | สติ๊กเกอร์: manifest, ถาด, stamp, transform, แพ็กเริ่มต้นอย่างน้อย 5 แพ็ก × 20 ตัว | แปะ 200 ตัวแล้วยังลาก/pan ได้ 60fps |
| **M5** | Timer, voting, sort FLIP, export Markdown/PNG, host settings, kick, transfer host | จบ flow retro ได้ครบตั้งแต่ต้นจนจบ |
| **M6** | ความว้าว Tier A ทั้งหมด + Lite mode + ระบบธีม + ธีมส่งท้ายปี | Reveal show สวยและไม่ตกเฟรมที่ 300 การ์ด, เปลี่ยนธีมแล้วทุกคนเปลี่ยนตามทันที |
| **M7** | Speaker Picker 3D: กล่องของขวัญ + รูบิก + fallback 2D + clock sync | 5 เครื่องเห็นแอนิเมชันเริ่มพร้อมกัน (ต่างกัน < 100ms) และจบที่คนเดียวกัน, bundle แรกไม่มี three.js, ≥ 50fps บนการ์ดจอออนบอร์ด |
| **M8** | Load test ด้วย bots, ปรับจูน, ปรับมือถือ, หน้า landing | 100 bots ขยับเมาส์พร้อมกัน: client ยัง ≥ 50fps, latency cursor < 150ms ภายในประเทศ |
| **M9** | Tier B + picker สไตล์อื่น (เซียมซี, พลุ, กาชาปอง, ลูกแก้วหิมะ) + ธีมอื่น | – |

> ถ้าต้องการใช้ทันรีโทรส่งท้ายปี ให้ทำตามลำดับในหัวข้อ 7.6 แทน

---

## 12. การทดสอบ

- **Unit** (Vitest): reducer, permission rules ทุก role × phase, ฟังก์ชันกรองข้อมูล private
- **Multiplayer E2E** (Playwright): เปิดหลาย browser context ในเทสต์เดียว — host + 2 participants ทำ flow เต็ม
- **Privacy test**: ดัก WebSocket frame ของ participant B แล้วยืนยันว่าไม่มีข้อความโน๊ต private ของ A ก่อน reveal
- **Load / demo bots** (`tools/bots`): สคริปต์ Node ที่สร้าง N client ขยับ cursor เป็นวง, แปะโน๊ตสุ่ม, ส่ง reaction — ใช้ทั้งทดสอบโหลดและโชว์เดโม่

---

## 13. คำถามที่เจ้าของโปรเจ็คต้องตัดสินใจ

1. ชื่อเว็บและ domain
2. หลัง reveal แล้ว host ควร unlock ให้ทุกคนเพิ่มโน๊ตได้อีกไหม (brief นี้ตั้งเป็น "ได้" และโน๊ตใหม่จะเป็น public ทันที)
3. ค่าเริ่มต้นของโหมด anonymous: เปิดหรือปิด
4. อายุของห้องก่อนลบอัตโนมัติ (ตั้งไว้ 30 วัน)
5. ต้องการหน้าประวัติห้องของ host หรือไม่ (ต้องมีระบบ login ในอนาคต)
6. แพ็กสติ๊กเกอร์ประจำทีมที่อยากมี
7. สุ่มคนพูดเฉพาะคนที่มีโน๊ต หรือรวมทุกคน
8. คำทำนายเซียมซีขำๆ ของทีม (เขียนลง `fortunes.json` ได้เลย)

---

## 14. แนวทางเขียนโค้ดสำหรับ Claude Code

- TypeScript strict ทั้ง repo, ห้ามใช้ `any` ใน `packages/shared`
- Logic ของบอร์ดทั้งหมดอยู่ใน reducer ที่เป็น pure function → test ง่าย ใช้ได้ทั้งสองฝั่ง
- Component ไม่คุยกับ WebSocket ตรงๆ ให้ผ่าน `useRoom()` hook ตัวเดียว
- ใส่ค่าคงที่ประสิทธิภาพไว้ที่ไฟล์เดียว (`packages/shared/config.ts`) เช่น `CURSOR_HZ`, `TICK_MS`, `MAX_NOTES_PER_USER`
- ทุก milestone: อัปเดต README (วิธีรัน, วิธี deploy) และหัวข้อสถานะด้านล่าง
- ก่อนเพิ่ม dependency ใหม่ที่ใหญ่กว่า 30KB gzip ให้ถามก่อน

---

## สถานะ

- [x] M0 · [x] M1 · [x] M2 · [x] M3 · [x] M4 · [x] M5 · [x] M6 · [x] M7 · [x] M8 · [ ] M9 (บางส่วน)
- เดินตาม **Fast track (§7.6)** · การตัดสินใจทั้งหมดบันทึกใน README หัวข้อ "การตัดสินใจด้านการออกแบบ"

**M0 (6 ธ.ค. 2026)** — monorepo (npm workspaces), Vite + React, Worker + Room DO (partyserver, hibernation), shared package, `npm run dev` รันทั้งสองฝั่ง · ⏸ ยังไม่ deploy เพราะยังไม่มีบัญชี Cloudflare (`npm run deploy` พร้อมแล้ว)

**M1 (6 ธ.ค. 2026)** — สร้างห้อง, host/guest link (ลบ `?k=` ออกจาก URL), หน้า join (ชื่อ/สี/avatar), presence หลายแท็บ, live cursors (batch 50ms + smoothing ใน rAF, ป้ายชื่อจาง 3 วิ, ซ่อน 10 วิ, culling เกิน 30 คน), invite link + QR (lazy), clock sync, rate limit, กันสวมรอยตัวตน, ห้องหมดอายุ 30 วัน · ทดสอบ: `npm run smoke` 12 ข้อผ่าน, `npm test` 12 ข้อผ่าน, ทดสอบ 2 เบราว์เซอร์ผ่าน Playwright · bundle แรก 81 KB gzip

**M2 (7 ธ.ค. 2026)** — canvas pan/zoom (ลากพื้นหลัง, ล้อเมาส์, pinch), โน๊ต สร้าง/แก้/ลาก/ลบ, template 6 แบบ, บันทึก storage (debounce 1.5 วิ) · ทดสอบ: ปิดทุก client แล้วต่อใหม่ โน๊ตครบ, รีสตาร์ท wrangler แล้ว 300 โน๊ต + 200 สติ๊กเกอร์ยังอยู่

**M3 (7 ธ.ค. 2026)** — private/public, การ์ดคว่ำ, typing indicator, Reveal (นับถอยหลัง 3 วิ + flip wave) + Lock, ตัวนับความคืบหน้า · ทดสอบ: `smoke-board` ยืนยันว่า WebSocket ของคนอื่นไม่มีข้อความ private ก่อน reveal และ participant แก้/ย้าย/ลบหลัง lock ไม่ได้ (server reject)

**M4 (7 ธ.ค. 2026)** — สติ๊กเกอร์ 6 แพ็ก (ส่งท้ายปี 24, retro 20, reactions 20, สัตว์ 20, ไทย 20, ป้าย 12), ถาด + ค้นหา + ล่าสุด, stamp, ลาก/หมุน/ย่อขยาย · วัดผล: 300 โน๊ต + 200 สติ๊กเกอร์ 120 fps (p95 frame 9.3ms)

**M5 (8 ธ.ค. 2026)** — timer (วงแหวน + เสียง), voting, sort FLIP, export Markdown/PNG, host settings, kick, transfer host, spotlight, anonymous mode, mood check-in · ทดสอบ: `smoke-board` 24 ข้อผ่าน, Playwright e2e จบ flow ครบ

**M6 (8 ธ.ค. 2026)** — Tier A: reveal show, confetti, reactions ลอย, ambient particles (≤150), ไฟประดับ, เสียง WebAudio, Lite mode (อัตโนมัติ + ปุ่ม), ธีม ส่งท้ายปี / คริสต์มาส / สงกรานต์ / Everyday ที่ host เปลี่ยนแล้วทุกคนเปลี่ยนตาม

**M7 (8 ธ.ค. 2026)** — Speaker Picker: กล่องของขวัญ 3D, รูบิก 3D, วงล้อ 2D (fallback), clock sync (ping 5 ครั้ง เลือก RTT ต่ำสุด), ผลลัพธ์กำหนดโดย server · ทดสอบ: หลาย client ได้ผู้ชนะคนเดียวกัน; bundle แรกไม่มี three.js · ⚠ ยังไม่ได้วัด fps บนการ์ดจอออนบอร์ดจริง (วัดบน Mac เท่านั้น)

**M8 (8 ธ.ค. 2026)** — load test 100 bots: latency cursor p95 73ms (localhost), ~16 KB/s ต่อ client; browser ที่มี 100 cursor ขยับพร้อม 300 โน๊ต + 200 สติ๊กเกอร์ได้ 120 fps ทั้งตอนนิ่ง pan และซูมออก; ปรับ layout มือถือ; หน้า landing มีจุดเด่น 4 ข้อ · ⚠ latency วัดบนเครื่องเดียว ยังไม่ได้วัดผ่านเน็ตจริงเพราะยังไม่ deploy

**เพิ่มเติม (13 ธ.ค. 2026)** — สติ๊กเกอร์ 12 แพ็ก 260 ตัว; แท็บ "✏️ สร้างเอง": ป้ายข้อความ + รูปทรง 15 แบบ (เลือกสีได้, แก้ข้อความ/สีหลังแปะได้); แปะรูปจากเครื่อง (ปุ่ม 🖼️ / ลากไฟล์มาวาง / Ctrl+V) เก็บใน DO storage; เครื่องเล่นเพลง YouTube จุดเดียวของห้อง (คิวเพลง, เล่นพร้อมกันทุกคน, host ล็อกการควบคุมได้) · ทดสอบ: unit 66 ข้อ, `smoke-elements` 14 ข้อ, Playwright `elements.spec` ผ่าน · bundle แรก 109 KB gzip

**เกมปริศนาหลัง retro (13 ธ.ค. 2026)** — host เปิดเกมจากแผง Host → ทุกคนโหวตเลือก → host กดเล่นเกมไหนก็ได้ทันที; ตู้เซฟสัญลักษณ์ / แผงไฟดับ / ท่อน้ำปริศนา, คำใบ้ 3 ครั้ง, เริ่มใหม่, แชทของทีม, ฉลองตอนปลดล็อก (เวลา/จำนวนครั้ง/คนที่ช่วยกดมากสุด); logic อยู่ `packages/shared/src/games.ts` · ทดสอบ: unit รวม 89 ข้อ, `smoke-game` 9 ข้อ, Playwright `game.spec` ผ่าน · bundle แรก 111 KB gzip (หน้าเกม lazy 4.7 KB)

**ยังไม่ได้ทำ** — deploy ขึ้น Cloudflare (รอบัญชี; `wrangler deploy --dry-run` ผ่าน), M9: high-five, picker เซียมซี/พลุ/กาชาปอง/ลูกแก้วหิมะ, สติ๊กเกอร์ขยับได้, ธีมลอยกระทง/ฮาโลวีน
