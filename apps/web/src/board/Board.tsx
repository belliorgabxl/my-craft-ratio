import { useEffect, useRef } from 'react';
import { CursorLayer } from '../cursors/CursorLayer.tsx';
import { useRoom } from '../room/RoomProvider.tsx';
import { camera, onCameraChange, screenToBoard } from './camera.ts';

/**
 * พื้นที่บอร์ด (M1: ยังไม่มี pan/zoom/โน๊ต — มาใน M2)
 * cursor ส่งเป็น board coordinates เสมอ
 */
export function Board() {
  const { moveCursor } = useRoom();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const applyGrid = () => {
      const size = 24 * camera.zoom;
      el.style.backgroundSize = `${size}px ${size}px`;
      el.style.backgroundPosition = `${-camera.x * camera.zoom}px ${-camera.y * camera.zoom}px`;
    };
    applyGrid();
    return onCameraChange(applyGrid);
  }, []);

  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return;
    const p = screenToBoard(e.clientX, e.clientY);
    moveCursor(p.x, p.y);
  };

  return (
    <div ref={ref} className="board" onPointerMove={onPointerMove}>
      <div className="board-hint">
        <div className="board-hint-emoji">🖱️</div>
        <div>ขยับเมาส์ดูได้เลย — เพื่อนในห้องจะเห็น cursor ของคุณ</div>
        <div className="muted">(โน๊ต / pan / zoom มาใน Milestone 2)</div>
      </div>
      <CursorLayer />
    </div>
  );
}
