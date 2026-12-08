import {
  CHAT_LIFE_MS,
  CURSOR_CULL_THRESHOLD,
  CURSOR_HIDE_MS,
  CURSOR_LABEL_FADE_MS,
  CURSOR_SMOOTHING_MS,
  type UserView,
} from '@retro/shared';
import { camera } from '../board/camera.ts';

interface RemoteCursor {
  el: HTMLDivElement;
  arrow: SVGPathElement;
  label: HTMLDivElement;
  /** ตำแหน่งที่วาดอยู่ (board) */
  x: number;
  y: number;
  /** เป้าหมายล่าสุดจาก server (board) */
  tx: number;
  ty: number;
  lastMove: number;
  mode: 'active' | 'idle' | 'hidden';
  /** ค่าที่เขียนลง DOM ล่าสุด — ไม่เขียนซ้ำถ้าไม่เปลี่ยน */
  drawnX: number;
  drawnY: number;
  culled: boolean;
  profileKey: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * วาด cursor ของคนอื่นแบบ imperative: อัปเดต transform ผ่าน DOM ตรงๆ ใน rAF
 * ไม่ทำให้ React re-render (BRIEF §6.1)
 */
export class CursorRenderer {
  private cursors = new Map<number, RemoteCursor>();
  private raf = 0;
  private lastFrame = 0;

  constructor(
    private root: HTMLElement,
    private selfN: () => number | undefined,
    private userByN: (n: number) => UserView | undefined,
  ) {
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const c of this.cursors.values()) c.el.remove();
    this.cursors.clear();
  }

  /** batch จาก server: [n, x, y, n, x, y, …] */
  ingest(d: number[]): void {
    const self = this.selfN();
    const now = performance.now();
    for (let i = 0; i + 2 < d.length; i += 3) {
      const n = d[i]!;
      if (n === self) continue;
      let c = this.cursors.get(n);
      if (!c) {
        const created = this.create(n, d[i + 1]!, d[i + 2]!);
        if (!created) continue;
        c = created;
      }
      if (c.mode === 'hidden') {
        // โผล่กลับมา: วาร์ปไปจุดใหม่ ไม่ไถลข้ามจอ
        c.x = d[i + 1]!;
        c.y = d[i + 2]!;
      }
      c.tx = d[i + 1]!;
      c.ty = d[i + 2]!;
      c.lastMove = now;
    }
  }

  /** cursor chat: ข้อความลอยข้าง cursor ของคนนั้น หายเองใน CHAT_LIFE_MS */
  showChat(n: number, text: string): void {
    const c = this.cursors.get(n);
    if (!c) return;
    c.el.querySelector('.cursor-chat')?.remove();
    const bubble = document.createElement('div');
    bubble.className = 'cursor-chat';
    bubble.textContent = text;
    bubble.style.background = c.label.style.background;
    c.el.appendChild(bubble);
    c.lastMove = performance.now();
    setTimeout(() => bubble.remove(), CHAT_LIFE_MS);
  }

  removeUser(userId: string): void {
    for (const [n, c] of this.cursors) {
      if (this.userByN(n)?.id === userId) {
        c.el.remove();
        this.cursors.delete(n);
      }
    }
  }

  /** เรียกเมื่อรายชื่อผู้ใช้เปลี่ยน (ชื่อ/สี/avatar) */
  syncProfiles(): void {
    for (const [n, c] of this.cursors) {
      const u = this.userByN(n);
      if (u) this.applyProfile(c, u);
    }
  }

  private create(n: number, x: number, y: number): RemoteCursor | null {
    const u = this.userByN(n);
    if (!u) return null;
    const el = document.createElement('div');
    el.className = 'cursor';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '24');
    svg.setAttribute('viewBox', '0 0 22 24');
    const arrow = document.createElementNS(SVG_NS, 'path');
    arrow.setAttribute('d', 'M2 2 L2 19 L7 14.5 L10.5 22 L13.5 20.6 L10 13.2 L17 13 Z');
    arrow.setAttribute('stroke', 'white');
    arrow.setAttribute('stroke-width', '1.6');
    arrow.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(arrow);
    const label = document.createElement('div');
    label.className = 'cursor-label';
    el.append(svg, label);
    this.root.appendChild(el);
    const c: RemoteCursor = {
      el, arrow, label, x, y, tx: x, ty: y, lastMove: performance.now(),
      mode: 'active', drawnX: NaN, drawnY: NaN, culled: false, profileKey: '',
    };
    this.applyProfile(c, u);
    this.cursors.set(n, c);
    return c;
  }

  private applyProfile(c: RemoteCursor, u: UserView): void {
    const key = `${u.name}|${u.color}|${u.avatar}`;
    if (key === c.profileKey) return;
    c.profileKey = key;
    c.arrow.setAttribute('fill', u.color);
    c.label.style.background = u.color;
    c.label.textContent = `${u.avatar} ${u.name}`; // textContent เสมอ — ไม่ใช้ innerHTML
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.lastFrame ? Math.min(now - this.lastFrame, 100) : 16;
    this.lastFrame = now;
    // exponential smoothing ที่ไม่ขึ้นกับ frame rate
    const k = 1 - Math.exp(-dt / CURSOR_SMOOTHING_MS);
    const cull = this.cursors.size > CURSOR_CULL_THRESHOLD;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    for (const c of this.cursors.values()) {
      const age = now - c.lastMove;
      const mode = age > CURSOR_HIDE_MS ? 'hidden' : age > CURSOR_LABEL_FADE_MS ? 'idle' : 'active';
      if (mode !== c.mode) {
        c.mode = mode;
        c.el.dataset.mode = mode;
      }
      if (mode === 'hidden') continue;

      const dx = c.tx - c.x;
      const dy = c.ty - c.y;
      if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) {
        c.x = c.tx;
        c.y = c.ty;
      } else {
        c.x += dx * k;
        c.y += dy * k;
      }

      const sx = (c.x - camera.x) * camera.zoom;
      const sy = (c.y - camera.y) * camera.zoom;
      const culled = cull && (sx < -40 || sy < -40 || sx > vw + 40 || sy > vh + 40);
      if (culled !== c.culled) {
        c.culled = culled;
        c.el.style.display = culled ? 'none' : '';
      }
      if (culled) continue;

      const rx = Math.round(sx * 10) / 10;
      const ry = Math.round(sy * 10) / 10;
      if (rx !== c.drawnX || ry !== c.drawnY) {
        c.drawnX = rx;
        c.drawnY = ry;
        c.el.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      }
    }
  };
}
