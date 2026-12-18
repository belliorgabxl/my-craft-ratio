import { memo, useRef } from 'react';
import {
  ELEMENT_COLORS,
  ELEMENT_TEXT_MAX,
  STICKER_SCALE_MAX,
  STICKER_SCALE_MIN,
  STICKER_SIZE,
  checkSticker,
  cleanElementText,
  elementInk,
  elementKind,
  shapeHasText,
  type ShapeKey,
} from '@retro/shared';
import { imageUrl } from '../lib/images.ts';
import { SHAPE_DEFS, elementBox, shapeDataUrl } from '../lib/shapes.ts';
import { stickerUrl, useStickerDef } from '../lib/stickers.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { getRoom, selectIsHost, useRoomStore } from '../room/store.ts';
import { LIT_Z, setUi, ui, useUi } from '../room/ui.ts';
import { screenToBoard } from './camera.ts';

function can(intent: 'sticker.transform' | 'sticker.edit', mine: boolean): boolean {
  const s = getRoom();
  if (!s.room || !s.you) return false;
  const a = { userId: s.you.id, isHost: selectIsHost(s), phase: s.room.phase, everRevealed: s.room.everRevealed, settings: s.room.settings };
  return checkSticker(intent, a, { ownerId: mine ? a.userId : '__other__' }) === null;
}

/** ฟอนต์ในบับเบิลเล็กลงตามความยาวข้อความ */
const bubbleFont = (text: string) => (text.length <= 10 ? 26 : text.length <= 20 ? 20 : text.length <= 36 ? 16 : 13);

type Gesture =
  | { kind: 'move'; pid: number; ox: number; oy: number; x: number; y: number; moved: boolean }
  | { kind: 'xform'; pid: number; a0: number; d0: number; r0: number; s0: number; rotation: number; scale: number };

export const StickerItem = memo(function StickerItem({ id }: { id: string }) {
  const api = useRoom();
  const st = useRoomStore((s) => s.stickers[id]);
  const lit = useUi((s) => !!s.speakerFocus && s.speakerFocus === st?.ownerId);
  const fresh = useRoomStore((s) => (s.freshStickers[id] ?? 0) > Date.now() - 1000);
  const def = useStickerDef(st?.key ?? '');
  const selected = useUi((s) => s.selected?.kind === 'sticker' && s.selected.id === id);
  const editingText = useUi((s) => s.editingStickerId === id);
  const ref = useRef<HTMLDivElement>(null);
  const g = useRef<Gesture | null>(null);

  if (!st) return null;
  const kind = elementKind(st.key);
  const editable = can('sticker.transform', st.mine);
  const textEditable = (kind === 'text' || (kind === 'shape' && shapeHasText(st.key))) && can('sticker.edit', st.mine);
  const colorEditable = (kind === 'text' || kind === 'shape') && can('sticker.edit', st.mine);

  const apply = (x: number, y: number, rotation: number, scale: number) => {
    ref.current!.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${rotation}deg) scale(${scale})`;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || ui().stampKey) return; // โหมด stamp: ปล่อยให้บอร์ดแปะทับได้
    if ((e.target as HTMLElement).closest('.el-colors, .el-text-input')) return;
    e.stopPropagation();
    setUi({ selected: { kind: 'sticker', id } });
    if (!editable) return;
    const p = screenToBoard(e.clientX, e.clientY);
    const isHandle = (e.target as HTMLElement).classList.contains('sticker-handle');
    if (isHandle) {
      const dx = p.x - st.x;
      const dy = p.y - st.y;
      g.current = { kind: 'xform', pid: e.pointerId, a0: Math.atan2(dy, dx), d0: Math.hypot(dx, dy), r0: st.rotation, s0: st.scale, rotation: st.rotation, scale: st.scale };
    } else {
      g.current = { kind: 'move', pid: e.pointerId, ox: p.x - st.x, oy: p.y - st.y, x: st.x, y: st.y, moved: false };
    }
    ref.current!.setPointerCapture(e.pointerId);
    ref.current!.classList.add('dragging');
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.pid !== e.pointerId) return;
    const p = screenToBoard(e.clientX, e.clientY);
    if (cur.kind === 'move') {
      cur.x = p.x - cur.ox;
      cur.y = p.y - cur.oy;
      cur.moved = true;
      apply(cur.x, cur.y, st.rotation, st.scale);
    } else {
      const dx = p.x - st.x;
      const dy = p.y - st.y;
      cur.rotation = cur.r0 + ((Math.atan2(dy, dx) - cur.a0) * 180) / Math.PI;
      cur.scale = Math.min(STICKER_SCALE_MAX, Math.max(STICKER_SCALE_MIN, (cur.s0 * Math.hypot(dx, dy)) / Math.max(1, cur.d0)));
      apply(st.x, st.y, cur.rotation, cur.scale);
    }
    api.moveCursor(p.x, p.y);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const cur = g.current;
    if (!cur || cur.pid !== e.pointerId) return;
    g.current = null;
    ref.current!.classList.remove('dragging');
    if (cur.kind === 'move' && cur.moved) api.transformSticker(id, { x: cur.x, y: cur.y, rotation: st.rotation, scale: st.scale });
    if (cur.kind === 'xform') api.transformSticker(id, { x: st.x, y: st.y, rotation: cur.rotation, scale: cur.scale });
  };

  const onDoubleClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // ไม่ให้บอร์ดสร้างโน๊ตใหม่
    if (textEditable) setUi({ editingStickerId: id, selected: { kind: 'sticker', id } });
  };

  const commitText = (value: string) => {
    setUi({ editingStickerId: null });
    const text = cleanElementText(value);
    if (text === (st.text ?? '') || (kind === 'text' && !text)) return;
    api.editSticker(id, { text });
  };

  const textInput = editingText ? (
    <input
      className="el-text-input"
      defaultValue={st.text ?? ''}
      maxLength={ELEMENT_TEXT_MAX}
      autoFocus
      onFocus={(e) => e.currentTarget.select()}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') {
          e.currentTarget.value = st.text ?? '';
          e.currentTarget.blur();
        }
      }}
      onBlur={(e) => commitText(e.currentTarget.value)}
    />
  ) : null;

  const box = elementBox(st);
  const color = st.color ?? ELEMENT_COLORS[0];
  let content: React.ReactNode;
  if (kind === 'image' && st.img) {
    content = <img src={imageUrl(api.roomId, st.img.id)} width={box!.w} height={box!.h} alt="" draggable={false} />;
  } else if (kind === 'shape') {
    const sd = SHAPE_DEFS[st.key as ShapeKey];
    const url = shapeDataUrl(st.key, color);
    content = (
      <>
        {url && <img src={url} width={box!.w} height={box!.h} alt="" draggable={false} />}
        {sd?.textBox && (textInput || st.text) && (
          <div
            className={`el-shape-text${sd.textInk?.(color) === '#FFFFFF' ? ' ink-light' : ''}`}
            style={{
              left: `${sd.textBox.x * 100}%`, top: `${sd.textBox.y * 100}%`, width: `${sd.textBox.w * 100}%`, height: `${sd.textBox.h * 100}%`,
              color: sd.textInk?.(color), fontSize: bubbleFont(st.text ?? ''),
            }}
          >
            {textInput ?? st.text}
          </div>
        )}
      </>
    );
  } else if (kind === 'text') {
    content = (
      <span className={`label-sticker custom${elementInk(color) === '#FFFFFF' ? ' ink-light' : ''}`} style={{ background: color, color: elementInk(color) }}>
        {textInput ?? st.text}
      </span>
    );
  } else {
    const url = def ? stickerUrl(def) : null;
    content = url ? (
      <img src={url} width={STICKER_SIZE} height={STICKER_SIZE} alt="" draggable={false} />
    ) : def?.label ? (
      <span className="label-sticker" style={{ background: def.color }}>
        {def.label}
      </span>
    ) : (
      <span className="sticker-missing">❔</span>
    );
  }

  return (
    <div
      ref={ref}
      className={`sticker ${selected ? 'selected' : ''} ${editable ? 'editable' : ''} ${lit ? 'lit' : ''}`}
      style={{
        transform: `translate3d(${st.x}px, ${st.y}px, 0) rotate(${st.rotation}deg) scale(${st.scale})`,
        zIndex: lit ? LIT_Z + st.z : st.z,
        ['--inv' as string]: 1 / st.scale,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
      data-sticker-key={st.key}
    >
      <div className="sticker-box" style={box ? { width: box.w, height: box.h } : undefined}>
        <div className={`sticker-body kind-${kind} ${fresh ? 'pop' : ''}`}>{content}</div>
        {selected && editable && <div className="sticker-handle" title="ลากเพื่อหมุน / ย่อขยาย" />}
        {selected && colorEditable && !editingText && (
          <div className="el-colors" onPointerDown={(e) => e.stopPropagation()}>
            {ELEMENT_COLORS.map((c) => (
              <button
                key={c}
                className={`el-color ${c === color ? 'on' : ''}`}
                style={{ background: c }}
                aria-label={`สี ${c}`}
                onClick={() => c !== color && api.editSticker(id, { color: c })}
              />
            ))}
            {textEditable && (
              <button className="el-edit" title="แก้ข้อความ (ดับเบิลคลิกก็ได้)" onClick={() => setUi({ editingStickerId: id })}>
                ✏️
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
