import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  applyMove,
  editElement,
  normalizeElement,
  randomId,
  type ElementExtra,
  type GameIntent,
  type HostIntent,
  type Mood,
  type MusicIntent,
  type StickerImage,
  type NoteView,
  type StickerView,
  type UserProfile,
  type Visibility,
} from '@retro/shared';
import { RoomConnection } from './connection.ts';
import { getRoom, resetRoomStore, setRoom } from './store.ts';
import type { Identity } from '../lib/identity.ts';
import { uploadImage } from '../lib/images.ts';

type StickerXform = Pick<StickerView, 'x' | 'y' | 'scale' | 'rotation'>;

export interface RoomApi {
  roomId: string;
  connection: RoomConnection;
  moveCursor(x: number, y: number): void;
  updateProfile(p: UserProfile): void;
  createNote(x: number, y: number, color: string): string;
  moveNote(id: string, x: number, y: number): void;
  dragNote(id: string, x: number, y: number): void;
  endDrag(): void;
  setNoteText(id: string, text: string): void;
  setNoteColor(id: string, color: string): void;
  setNoteVisibility(id: string, visibility: Visibility): void;
  deleteNote(id: string): void;
  vote(noteId: string): void;
  typing(noteId: string): void;
  /** คืน id ของชิ้นใหม่ (null ถ้าข้อมูลไม่ถูก)  xform: กำหนดขนาด/องศาเอง (ใช้ตอน paste) */
  addSticker(key: string, x: number, y: number, extra?: ElementExtra, xform?: { scale: number; rotation: number }): string | null;
  transformSticker(id: string, t: StickerXform): void;
  editSticker(id: string, patch: { text?: string; color?: string }): void;
  /** ย่อ + อัปโหลดรูปไปที่ห้อง  ได้ข้อมูลรูปไว้แปะด้วย addSticker(IMAGE_KEY, …) */
  uploadImage(file: Blob): Promise<StickerImage>;
  music(intent: MusicIntent): void;
  /** เกมปริศนา  การกดบนโจทย์แสดงผลทันทีในเครื่อง */
  game(intent: GameIntent): void;
  removeSticker(id: string): void;
  react(emoji: string, x: number, y: number): void;
  chat(text: string): void;
  mood(m: Mood): void;
  host(intent: HostIntent): void;
}

const Ctx = createContext<RoomApi | null>(null);

// ---- optimistic helpers: คืนฟังก์ชันย้อนกลับ ----
function patchNote(id: string, patch: Partial<NoteView>): () => void {
  const prev = getRoom().notes[id];
  if (!prev) return () => {};
  setRoom((s) => ({ notes: { ...s.notes, [id]: { ...prev, ...patch } as NoteView } }));
  return () => setRoom((s) => ({ notes: { ...s.notes, [id]: prev } }));
}
function removeNoteLocal(id: string): () => void {
  const prev = getRoom().notes[id];
  setRoom((s) => {
    const notes = { ...s.notes };
    delete notes[id];
    return { notes };
  });
  return () => prev && setRoom((s) => ({ notes: { ...s.notes, [id]: prev } }));
}
function patchSticker(id: string, patch: Partial<StickerView> | null, create?: StickerView): () => void {
  const prev = getRoom().stickers[id];
  setRoom((s) => {
    const stickers = { ...s.stickers };
    if (create) stickers[id] = create;
    else if (patch === null) delete stickers[id];
    else if (prev) stickers[id] = { ...prev, ...patch };
    return { stickers, ...(create ? { freshStickers: { ...s.freshStickers, [id]: Date.now() } } : {}) };
  });
  return () =>
    setRoom((s) => {
      const stickers = { ...s.stickers };
      if (prev) stickers[id] = prev;
      else delete stickers[id];
      return { stickers };
    });
}

export function RoomProvider(props: { roomId: string; identity: Identity; hostKey?: string; children: ReactNode }) {
  const { roomId, identity, hostKey } = props;
  const [connection, setConnection] = useState<RoomConnection | null>(null);
  // hello ตอน reconnect ต้องใช้โปรไฟล์ล่าสุด
  const idRef = useRef(identity);
  idRef.current = identity;

  useEffect(() => {
    resetRoomStore();
    const conn = new RoomConnection(roomId, () => {
      const id = idRef.current;
      return {
        t: 'hello',
        userId: id.userId,
        userSecret: id.userSecret,
        name: id.name,
        color: id.color,
        avatar: id.avatar,
        ...(hostKey ? { hostKey } : {}),
      };
    });
    setConnection(conn);
    return () => conn.destroy();
    // เชื่อมต่อใหม่เฉพาะเมื่อเปลี่ยนห้อง/ตัวตน (โปรไฟล์ส่งผ่าน updateProfile)
  }, [roomId, identity.userId, hostKey]);

  const api = useMemo<RoomApi | null>(() => {
    if (!connection) return null;
    const c = connection;
    return {
      roomId,
      connection: c,
      moveCursor: (x, y) => c.moveCursor(x, y),
      updateProfile: (p) => c.send({ t: 'profile', ...p }),
      createNote: (x, y, color) => {
        const id = randomId(12);
        const s = getRoom();
        const room = s.room!;
        const youId = s.you?.id;
        c.intent({ t: 'note.create', id, x: Math.round(x), y: Math.round(y), color }, () => {
          const note: NoteView = {
            id, x: Math.round(x), y: Math.round(y), z: Number.MAX_SAFE_INTEGER, color, mine: true,
            ...(room.settings.anonymous || !youId ? {} : { authorId: youId }),
            hidden: false, text: '', votes: 0, myVotes: 0,
            visibility: room.everRevealed ? 'public' : room.settings.defaultVisibility,
          };
          setRoom((st) => ({ notes: { ...st.notes, [id]: note } }));
          return () => removeNoteLocal(id);
        });
        return id;
      },
      moveNote: (id, x, y) => {
        c.endDrag();
        c.intent({ t: 'note.move', id, x: Math.round(x), y: Math.round(y) }, () => patchNote(id, { x: Math.round(x), y: Math.round(y) }));
      },
      dragNote: (id, x, y) => c.dragNote(id, x, y),
      endDrag: () => c.endDrag(),
      setNoteText: (id, text) => c.intent({ t: 'note.text', id, text }, () => patchNote(id, { text })),
      setNoteColor: (id, color) => c.intent({ t: 'note.color', id, color }, () => patchNote(id, { color })),
      setNoteVisibility: (id, visibility) =>
        c.intent({ t: 'note.visibility', id, visibility }, () => patchNote(id, { visibility })),
      deleteNote: (id) => c.intent({ t: 'note.delete', id }, () => removeNoteLocal(id)),
      vote: (noteId) =>
        c.intent({ t: 'vote', noteId }, () => {
          const n = getRoom().notes[noteId];
          if (!n || n.hidden) return () => {};
          const delta = n.myVotes > 0 ? -n.myVotes : 1;
          return patchNote(noteId, { myVotes: n.myVotes + delta, votes: n.votes + delta });
        }),
      typing: (noteId) => c.typing(noteId),
      addSticker: (key, x, y, extra = {}, xform) => {
        const el = normalizeElement(key, extra);
        if (!el) return null;
        const id = randomId(12);
        // ลูกศร/ขีดเส้น/รูปภาพ วางตรงๆ ส่วนสติ๊กเกอร์เอียงนิดๆ ให้ดูแปะมือ
        const tilt = key.startsWith('shape/') || key === 'custom/image' ? 0 : Math.round((Math.random() - 0.5) * 24);
        const t = { x: Math.round(x), y: Math.round(y), scale: xform?.scale ?? 1, rotation: xform?.rotation ?? tilt };
        c.intent({ t: 'sticker.add', id, key, ...t, ...el }, () =>
          patchSticker(id, {}, { id, key, ...t, ...el, z: Number.MAX_SAFE_INTEGER, mine: true }),
        );
        return id;
      },
      editSticker: (id, patch) => {
        const st = getRoom().stickers[id];
        const next = st && editElement(st.key, st, patch);
        if (!next) return;
        c.intent({ t: 'sticker.edit', id, ...patch }, () => patchSticker(id, next));
      },
      uploadImage: (file) => uploadImage(roomId, idRef.current, file),
      music: (intent) => c.intent(intent),
      game: (intent) => {
        if (intent.t !== 'game.dial' && intent.t !== 'game.light' && intent.t !== 'game.pipe') return c.gameIntent(intent);
        c.gameIntent(intent, () => {
          const prev = getRoom().game;
          const next = prev?.puzzle && prev.stage === 'playing' ? applyMove(prev.puzzle, intent) : null;
          if (!prev || !next || typeof next === 'string') return () => {};
          setRoom({ game: { ...prev, puzzle: next, moves: prev.moves + 1 } });
          return () => setRoom({ game: prev });
        });
      },
      transformSticker: (id, t) => {
        const r = { x: Math.round(t.x), y: Math.round(t.y), scale: Math.round(t.scale * 100) / 100, rotation: Math.round(t.rotation) };
        c.intent({ t: 'sticker.transform', id, ...r }, () => patchSticker(id, r));
      },
      removeSticker: (id) => c.intent({ t: 'sticker.remove', id }, () => patchSticker(id, null)),
      react: (emoji, x, y) => c.send({ t: 'react', emoji, x: Math.round(x), y: Math.round(y) } as never),
      chat: (text) => c.send({ t: 'chat', text }),
      mood: (m) => c.send({ t: 'mood', mood: m }),
      host: (intent) => c.send(intent),
    };
  }, [connection, roomId]);

  if (!api) return null;
  return <Ctx.Provider value={api}>{props.children}</Ctx.Provider>;
}

/** จุดเดียวที่ component ใช้คุยกับห้อง */
export function useRoom(): RoomApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useRoom ต้องอยู่ใน <RoomProvider>');
  return api;
}
