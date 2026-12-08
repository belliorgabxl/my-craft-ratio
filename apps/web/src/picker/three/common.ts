import * as THREE from 'three';

const emojiCache = new Map<string, THREE.CanvasTexture>();

/** วาด emoji ลง canvas แล้วทำเป็น texture (cache ไว้) */
export function emojiTexture(emoji: string, size = 256): THREE.CanvasTexture {
  const key = `${emoji}@${size}`;
  const hit = emojiCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${size * 0.78}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
  ctx.fillText(emoji, size / 2, size / 2 + size * 0.05);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  emojiCache.set(key, tex);
  return tex;
}

/** ป้ายชื่อห้อยกล่อง */
export function tagTexture(avatar: string, name: string, color: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 88;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.roundRect(4, 4, 312, 80, 22);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = color;
  ctx.stroke();
  ctx.fillStyle = '#3b3226';
  ctx.font = '600 38px "IBM Plex Sans Thai", sans-serif';
  ctx.textBaseline = 'middle';
  const label = `${avatar} ${name}`;
  let text = label;
  while (ctx.measureText(text).width > 290 && text.length > 3) text = text.slice(0, -2);
  if (text !== label) text += '…';
  ctx.textAlign = 'center';
  ctx.fillText(text, 160, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** เงาวงรีจางๆ ใต้วัตถุ (แทน shadow map) */
let shadowTex: THREE.CanvasTexture | null = null;
export function blobShadow(size: number): THREE.Mesh {
  if (!shadowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.45)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    shadowTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const easeOutBack = (x: number) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);

/** ปล่อย GPU resource ทั้งฉาก */
export function disposeScene(root: THREE.Object3D): void {
  const cached = new Set<THREE.Texture>(emojiCache.values());
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    m.geometry?.dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture && !cached.has(v)) v.dispose();
      mat.dispose();
    }
  });
}
