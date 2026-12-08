/**
 * กล้องของบอร์ด — mutable object (ไม่ผ่าน React) เพราะเปลี่ยนทุกเฟรมตอน pan/zoom
 * (x, y) = board coordinate ที่มุมซ้ายบนของจอ
 */
export const camera = { x: -120, y: -140, zoom: 1 };

type Listener = () => void;
const listeners = new Set<Listener>();

export function onCameraChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setCamera(next: Partial<typeof camera>): void {
  Object.assign(camera, next);
  for (const fn of listeners) fn();
}

export const screenToBoard = (sx: number, sy: number) => ({ x: sx / camera.zoom + camera.x, y: sy / camera.zoom + camera.y });
export const boardToScreen = (bx: number, by: number) => ({ x: (bx - camera.x) * camera.zoom, y: (by - camera.y) * camera.zoom });
