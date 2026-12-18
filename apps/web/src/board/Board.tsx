import { memo, useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { NOTE_H, NOTE_W, boardCenter, columnRects, getTemplate } from '@retro/shared';
import { CursorLayer } from '../cursors/CursorLayer.tsx';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, selectPhase, useRoomStore } from '../room/store.ts';
import { setUi, toast, ui, useUi } from '../room/ui.ts';
import { camera, fitRect, onCameraChange, panBy, screenToBoard, zoomAt } from './camera.ts';
import { CLIP_MIME, copySelection, pasteClip } from './clipboard.ts';
import { newNoteColor } from './noteColor.ts';
import { NoteCard } from './NoteCard.tsx';
import { placeImages, viewCenterPoint } from './placeImages.ts';
import { pointer } from './pointer.ts';
import { ReactionLayer } from './ReactionLayer.tsx';
import { StickerItem } from './StickerItem.tsx';

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);

export function Board() {
  const api = useRoom();
  const boardRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const template = useRoomStore((s) => s.room?.template ?? 'blank');
  const stampKey = useUi((s) => s.stampKey);
  const locked = useRoomStore((s) => selectPhase(s) !== 'writing');
  const isHost = useRoomStore(selectIsHost);

  // กล้อง  transform ของ world + ลายพื้นหลัง (imperative ไม่ผ่าน React)
  // ขนาดลายมาจาก CSS (--board-tile × --zoom) เพราะแต่ละธีมใช้ลายขนาดต่างกัน
  useEffect(() => {
    const board = boardRef.current!;
    const world = worldRef.current!;
    let lastZoom = NaN;
    const apply = () => {
      world.style.transform = `translate3d(${-camera.x * camera.zoom}px, ${-camera.y * camera.zoom}px, 0) scale(${camera.zoom})`;
      if (camera.zoom !== lastZoom) board.style.setProperty('--zoom', String((lastZoom = camera.zoom)));
      board.style.backgroundPosition = `${-camera.x * camera.zoom}px ${-camera.y * camera.zoom}px`;
    };
    // เปิดห้องครั้งแรก: ให้คอลัมน์ทั้งหมดพอดีจอ
    const cols = columnRects(getRoom().room?.template ?? 'blank');
    if (cols.length) {
      const last = cols[cols.length - 1]!;
      fitRect(0, 0, last.x + last.w, 900);
    } else {
      const c = boardCenter('blank');
      fitRect(c.x - 600, c.y - 400, 1200, 800);
    }
    apply();
    return onCameraChange(apply);
  }, []);

  // pan / zoom ด้วย wheel (ctrl+wheel และ pinch บน trackpad = zoom)
  useEffect(() => {
    const board = boardRef.current!;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as HTMLElement).closest('.note-text, .tray, .popover, .host-panel, .spotlight')) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.01));
      else panBy(-e.deltaX, -e.deltaY);
    };
    board.addEventListener('wheel', onWheel, { passive: false });
    return () => board.removeEventListener('wheel', onWheel);
  }, []);

  // ปุ่มลัด (BRIEF §9)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' && !isTyping(e.target)) {
        boardRef.current!.classList.toggle('space-pan', e.type === 'keydown');
        if (e.type === 'keydown') e.preventDefault();
        return;
      }
      if (e.type !== 'keydown' || isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'escape') {
        setUi({ stampKey: null, stampExtra: null, selected: null, trayOpen: false, chatOpen: false });
      } else if (k === 'n' || k === 'น') {
        e.preventDefault();
        createNoteAt(pointer.inside ? pointer.x - NOTE_W / 2 : screenToBoard(innerWidth / 2, innerHeight / 2).x - NOTE_W / 2, pointer.inside ? pointer.y - 30 : screenToBoard(innerWidth / 2, innerHeight / 2).y - NOTE_H / 2);
      } else if (k === 's' || k === 'ห') {
        setUi((s) => ({ trayOpen: !s.trayOpen }));
      } else if (k === '/') {
        e.preventDefault();
        setUi({ chatOpen: true });
      } else if (k === 'delete' || k === 'backspace') {
        const sel = ui().selected;
        if (!sel) return;
        if (sel.kind === 'note') api.deleteNote(sel.id);
        else api.removeSticker(sel.id);
        setUi({ selected: null });
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKey);
    };
  });

  // Ctrl+C: คัดลอกโน๊ต/สติ๊กเกอร์/ป้าย/รูปทรง/รูป ที่เลือกอยู่
  useEffect(() => {
    const onCopy = (e: ClipboardEvent) => {
      if (isTyping(e.target) || !window.getSelection()?.isCollapsed) return;
      const token = copySelection();
      if (!token || !e.clipboardData) return;
      e.preventDefault();
      e.clipboardData.setData(CLIP_MIME, token);
    };
    window.addEventListener('copy', onCopy);
    return () => window.removeEventListener('copy', onCopy);
  }, []);

  // Ctrl+V: รูปจาก clipboard ของระบบมาก่อน  ไม่งั้นวางของที่ก๊อปจากบอร์ด
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (isTyping(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])].filter((f) => f.type.startsWith('image/'));
      if (files.length) {
        e.preventDefault();
        void placeImages(api, files, pointer.inside ? { x: pointer.x, y: pointer.y } : viewCenterPoint());
        return;
      }
      // บางเบราว์เซอร์ไม่ส่ง MIME เฉพาะกลับมา  ถ้า clipboard ว่าง (ไม่มีข้อความอื่นทับ) ก็ใช้ของที่ก๊อปไว้
      const data = e.clipboardData;
      const token = data?.getData(CLIP_MIME) || (data && !data.getData('text/plain') ? null : undefined);
      if (token === undefined) return;
      if (pasteClip(api, token)) e.preventDefault();
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [api]);

  // ลากไฟล์รูปจากเครื่องมาวางบนบอร์ด
  const [dropping, setDropping] = useState(false);
  const hasFiles = (e: React.DragEvent) => e.dataTransfer.types.includes('Files');
  const onDragOver = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!dropping) setDropping(true);
  };
  const onDrop = (e: React.DragEvent) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    setDropping(false);
    void placeImages(api, [...e.dataTransfer.files], screenToBoard(e.clientX, e.clientY));
  };

  const createNoteAt = (x: number, y: number) => {
    const s = getRoom();
    if (selectPhase(s) !== 'writing') return toast('🔒 บอร์ดถูกล็อกอยู่  เพิ่มโน๊ตไม่ได้');
    const id = api.createNote(x, y, newNoteColor(s.room?.theme));
    setUi({ editingNoteId: id, selected: { kind: 'note', id } });
  };

  // ---- pointer: pan (space/middle/ลากพื้นหลัง), stamp, pinch ----
  const gesture = useRef<{ mode: 'pan'; x: number; y: number; id: number } | null>(null);
  const touches = useRef(new Map<number, { x: number; y: number }>());

  const onPointerDown = (e: React.PointerEvent) => {
    const onBackground = e.target === boardRef.current || (e.target as HTMLElement).classList.contains('world') || (e.target as HTMLElement).closest('.column');
    if (e.pointerType === 'touch') touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const spacePan = boardRef.current!.classList.contains('space-pan');
    if (e.button === 1 || spacePan || (onBackground && e.button === 0 && !ui().stampKey)) {
      if (onBackground && !spacePan && e.button === 0) setUi({ selected: null, editingNoteId: null });
      gesture.current = { mode: 'pan', x: e.clientX, y: e.clientY, id: e.pointerId };
      boardRef.current!.setPointerCapture(e.pointerId);
      boardRef.current!.classList.add('panning');
      e.preventDefault();
      return;
    }
    if (ui().stampKey && e.button === 0 && !(e.target as HTMLElement).closest('.tray')) {
      const p = screenToBoard(e.clientX, e.clientY);
      const key = ui().stampKey!;
      api.addSticker(key, p.x, p.y, ui().stampExtra ?? undefined);
      // ของที่สร้างเอง (ป้าย/รูปทรง) ไม่เก็บใน "ล่าสุด" เพราะข้อความ/สีต่างกันทุกครั้ง
      if (!key.startsWith('custom/') && !key.startsWith('shape/')) addRecentSticker(key);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = screenToBoard(e.clientX, e.clientY);
    Object.assign(pointer, { x: p.x, y: p.y, sx: e.clientX, sy: e.clientY, inside: true });
    if (e.pointerType === 'touch' && touches.current.has(e.pointerId)) {
      const prev = touches.current.get(e.pointerId)!;
      touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (touches.current.size === 2) {
        // pinch zoom
        const [a, b] = [...touches.current.values()];
        const other = a === touches.current.get(e.pointerId) ? b! : a!;
        const before = Math.hypot(prev.x - other.x, prev.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        if (before > 0) zoomAt((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, after / before);
        return;
      }
    }
    const g = gesture.current;
    if (g && g.id === e.pointerId) {
      panBy(e.clientX - g.x, e.clientY - g.y);
      g.x = e.clientX;
      g.y = e.clientY;
      return;
    }
    if (e.pointerType !== 'touch') api.moveCursor(p.x, p.y);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (gesture.current?.id === e.pointerId) {
      gesture.current = null;
      boardRef.current!.classList.remove('panning');
    }
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t !== boardRef.current && !t.classList.contains('world') && !t.closest('.column')) return;
    const p = screenToBoard(e.clientX, e.clientY);
    createNoteAt(p.x - NOTE_W / 2, p.y - 30);
  };

  return (
    <div
      ref={boardRef}
      className={`board ${stampKey ? 'stamping' : ''} ${locked && !isHost ? 'locked' : ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => (pointer.inside = false)}
      onDoubleClick={onDoubleClick}
      onDragOver={onDragOver}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setDropping(false)}
      onDrop={onDrop}
      data-testid="board"
    >
      {dropping && <div className="drop-hint">🖼️ วางรูปตรงนี้เพื่อแปะบนบอร์ด</div>}
      <div ref={worldRef} className="world">
        <Columns template={template} />
        <StickersLayer />
        <NotesLayer />
        <FocusDim />
        <ReactionLayer />
      </div>
      <CursorLayer />
    </div>
  );
}

const Columns = memo(function Columns({ template }: { template: Parameters<typeof getTemplate>[0] }) {
  const t = getTemplate(template);
  const rects = columnRects(template);
  return (
    <>
      {t.columns.map((c, i) => (
        <div key={i} className="column" style={{ transform: `translate(${rects[i]!.x}px, ${rects[i]!.y}px)`, width: rects[i]!.w, height: rects[i]!.h, ['--tint' as string]: c.tint }}>
          <div className="column-head">
            <span className="column-emoji">{c.emoji}</span> {c.title}
          </div>
        </div>
      ))}
    </>
  );
});

/** ม่านหรี่ทั้งบอร์ด  อยู่ใต้ของที่ .lit (z-index สูงกว่า) */
function FocusDim() {
  const on = useUi((s) => !!s.speakerFocus);
  return on ? <div className="focus-dim" /> : null;
}

function NotesLayer() {
  const ids = useRoomStore(useShallow((s) => Object.keys(s.notes)));
  return (
    <>
      {ids.map((id) => (
        <NoteCard key={id} id={id} />
      ))}
    </>
  );
}

function StickersLayer() {
  const ids = useRoomStore(useShallow((s) => Object.keys(s.stickers)));
  return (
    <>
      {ids.map((id) => (
        <StickerItem key={id} id={id} />
      ))}
    </>
  );
}

export function addRecentSticker(key: string): void {
  const list = JSON.parse(localStorage.getItem('retro:recentStickers') ?? '[]') as string[];
  localStorage.setItem('retro:recentStickers', JSON.stringify([key, ...list.filter((k) => k !== key)].slice(0, 16)));
}
