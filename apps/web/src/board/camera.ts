/**
 * กล้องของบอร์ด — mutable object (ไม่ผ่าน React) เพราะเปลี่ยนทุกเฟรมตอน pan/zoom
 * (x, y) = board coordinate ที่มุมซ้ายบนของจอ
 */
export const camera = { x: -120, y: -140, zoom: 1 };

export const ZOOM_MIN = 0.2;
export const ZOOM_MAX = 2.5;

type Listener = () => void;
const listeners = new Set<Listener>();
let anim = 0;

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

export function panBy(dxScreen: number, dyScreen: number): void {
  cancelAnimationFrame(anim);
  setCamera({ x: camera.x - dxScreen / camera.zoom, y: camera.y - dyScreen / camera.zoom });
}

/** zoom โดยให้จุด (sx, sy) บนจออยู่ที่เดิม */
export function zoomAt(sx: number, sy: number, factor: number): void {
  cancelAnimationFrame(anim);
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * factor));
  const p = screenToBoard(sx, sy);
  setCamera({ zoom, x: p.x - sx / zoom, y: p.y - sy / zoom });
}

/** จุดกึ่งกลางจอ (board coords) */
export function viewCenter(): { x: number; y: number; zoom: number } {
  const c = screenToBoard(window.innerWidth / 2, window.innerHeight / 2);
  return { x: Math.round(c.x), y: Math.round(c.y), zoom: Math.round(camera.zoom * 100) / 100 };
}

/** เลื่อนกล้องให้จุด (cx, cy) อยู่กลางจอ แบบนุ่มนวล */
export function animateTo(cx: number, cy: number, zoom = camera.zoom, ms = 650): void {
  cancelAnimationFrame(anim);
  const from = { ...camera };
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  const to = { zoom: z, x: cx - window.innerWidth / 2 / z, y: cy - window.innerHeight / 2 / z };
  const start = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    setCamera({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, zoom: from.zoom + (to.zoom - from.zoom) * e });
    if (t < 1) anim = requestAnimationFrame(step);
  };
  anim = requestAnimationFrame(step);
}

/** ให้ทั้งกรอบ (board coords) พอดีจอ */
export function fitRect(x: number, y: number, w: number, h: number, animate = false): void {
  const pad = 80;
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.min((window.innerWidth - pad * 2) / w, (window.innerHeight - pad * 2 - 60) / h)));
  if (animate) animateTo(x + w / 2, y + h / 2, zoom);
  else setCamera({ zoom, x: x + w / 2 - window.innerWidth / 2 / zoom, y: y + h / 2 - window.innerHeight / 2 / zoom + 30 / zoom });
}
