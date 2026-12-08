import * as THREE from 'three';
import { PICK_ANIM_MS, PICK_ANNOUNCE_MS } from '@retro/shared';
import { disposeScene } from './common.ts';
import { createGiftScene } from './gift.ts';
import { createOrbScene } from './orb.ts';
import { createRubikScene } from './rubik.ts';
import type { Scene3D, StageOpts } from './types.ts';

/**
 * Canvas เต็มจอ 1 อัน, DPR ≤ 1.75, ไม่มี shadow map
 * render เฉพาะช่วงแอนิเมชัน แล้วหยุด (เฟรมสุดท้ายค้างไว้เป็นพื้นหลังของผลลัพธ์)
 */
export type Style3D = 'orb' | 'gift' | 'rubik';

export function createStage(style: Style3D, canvas: HTMLCanvasElement, opts: StageOpts): { dispose(): void } {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(Math.max(1, window.devicePixelRatio || 1), 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.8);
  sun.position.set(4, 8, 6);
  scene.add(sun);

  const inner: Scene3D =
    style === 'rubik' ? createRubikScene(scene, camera, opts) : style === 'gift' ? createGiftScene(scene, camera, opts) : createOrbScene(scene, camera, opts);

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  resize();

  let raf = 0;
  let stopped = false;
  const frame = () => {
    const t = opts.getT();
    inner.update(Math.max(0, t));
    renderer.render(scene, camera);
    if (t < PICK_ANIM_MS + PICK_ANNOUNCE_MS + 800) raf = requestAnimationFrame(frame);
    else stopped = true;
  };
  raf = requestAnimationFrame(frame);
  const onResize = () => {
    resize();
    if (stopped) {
      inner.update(PICK_ANIM_MS + PICK_ANNOUNCE_MS + 800);
      renderer.render(scene, camera);
    }
  };
  window.addEventListener('resize', onResize);

  return {
    dispose() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      inner.dispose();
      disposeScene(scene);
      renderer.dispose();
    },
  };
}
