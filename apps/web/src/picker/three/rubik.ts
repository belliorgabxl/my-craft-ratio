import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32 } from '@retro/shared';
import { easeInOut, easeOutCubic, emojiTexture, seg } from './common.ts';
import type { Scene3D, StageOpts } from './types.ts';

/**
 * 🧊 รูบิก (BRIEF §7.4) — ไม่ใช้ solver จริง:
 * เริ่มจากสภาพ "แก้แล้ว" + ลำดับสลับ A (ซ่อน) → เล่นสลับ B รัวๆ → เล่น inverse(A+B) = "แก้"
 * หน้า F ของสภาพแก้แล้วเป็นสีผู้ถูกเลือก + avatar ตรงกลาง
 */
type Axis = 'x' | 'y' | 'z';
interface Move {
  axis: Axis;
  layer: -1 | 0 | 1;
  dir: 1 | -1;
}

const SCRAMBLE_END = 2000;
const SOLVE_END = 4600;
const ANIM_END = 6000;
const PRE = 5;
const FAST = 8;
const AXES: Record<Axis, THREE.Vector3> = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

const STANDARD = ['#ffffff', '#ffd43b', '#ff922b', '#e03131', '#1c7ed6', '#2f9e44'];

function colorDist(a: string, b: string): number {
  const ca = new THREE.Color(a);
  const cb = new THREE.Color(b);
  return Math.hypot(ca.r - cb.r, ca.g - cb.g, ca.b - cb.b);
}

function randomMoves(rand: () => number, count: number): Move[] {
  const out: Move[] = [];
  const axes: Axis[] = ['x', 'y', 'z'];
  while (out.length < count) {
    const m: Move = { axis: axes[Math.floor(rand() * 3)]!, layer: ([-1, 0, 1] as const)[Math.floor(rand() * 3)]!, dir: rand() < 0.5 ? 1 : -1 };
    const prev = out[out.length - 1];
    if (prev && prev.axis === m.axis && prev.layer === m.layer) continue; // กันหมุนกลับไปมา
    out.push(m);
  }
  return out;
}

interface Cubie {
  mesh: THREE.Group;
  home: THREE.Vector3;
}

export function createRubikScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: StageOpts): Scene3D {
  const rand = mulberry32(opts.seed);
  const winner = opts.people.find((p) => p.id === opts.winnerId) ?? opts.people[0]!;
  // สีหน้าอื่น: เลือก 5 สีมาตรฐานที่ต่างจากสีผู้ชนะที่สุด
  const others = [...STANDARD].sort((a, b) => colorDist(b, winner.color) - colorDist(a, winner.color)).slice(0, 5);
  const faceColor: Record<string, string> = { F: winner.color, B: others[0]!, U: others[1]!, D: others[2]!, L: others[3]!, R: others[4]! };

  const cube = new THREE.Group();
  scene.add(cube);
  const bodyGeo = new RoundedBoxGeometry(0.96, 0.96, 0.96, 3, 0.1);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1b1b22, roughness: 0.5 });
  const stickerGeo = new RoundedBoxGeometry(0.8, 0.8, 0.04, 2, 0.08);
  const mats = new Map<string, THREE.MeshStandardMaterial>();
  const matFor = (c: string) => {
    let m = mats.get(c);
    if (!m) mats.set(c, (m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.35 })));
    return m;
  };

  const cubies: Cubie[] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const g = new THREE.Group();
        g.add(new THREE.Mesh(bodyGeo, bodyMat));
        const faces: Array<[boolean, string, THREE.Vector3, THREE.Euler]> = [
          [z === 1, 'F', new THREE.Vector3(0, 0, 0.49), new THREE.Euler(0, 0, 0)],
          [z === -1, 'B', new THREE.Vector3(0, 0, -0.49), new THREE.Euler(0, Math.PI, 0)],
          [y === 1, 'U', new THREE.Vector3(0, 0.49, 0), new THREE.Euler(-Math.PI / 2, 0, 0)],
          [y === -1, 'D', new THREE.Vector3(0, -0.49, 0), new THREE.Euler(Math.PI / 2, 0, 0)],
          [x === 1, 'R', new THREE.Vector3(0.49, 0, 0), new THREE.Euler(0, Math.PI / 2, 0)],
          [x === -1, 'L', new THREE.Vector3(-0.49, 0, 0), new THREE.Euler(0, -Math.PI / 2, 0)],
        ];
        for (const [on, f, p, r] of faces) {
          if (!on) continue;
          const s = new THREE.Mesh(stickerGeo, matFor(faceColor[f]!));
          s.position.copy(p);
          s.rotation.copy(r);
          g.add(s);
          if (f === 'F' && x === 0 && y === 0) {
            const av = new THREE.Mesh(
              new THREE.PlaneGeometry(0.74, 0.74),
              new THREE.MeshBasicMaterial({ map: emojiTexture(winner.avatar), transparent: true }),
            );
            av.position.set(0, 0, 0.515);
            g.add(av);
          }
        }
        cube.add(g);
        cubies.push({ mesh: g, home: new THREE.Vector3(x, y, z) });
      }

  const pre = randomMoves(rand, PRE);
  const fast = randomMoves(rand, FAST);
  const solve = [...pre, ...fast].reverse().map((m) => ({ ...m, dir: -m.dir as 1 | -1 }));
  // ตารางเวลา: fast เล่นใน 300–2000, solve เล่นใน 2000–4600
  const timeline: Array<{ m: Move; a: number; b: number }> = [];
  fast.forEach((m, i) => {
    const d = (SCRAMBLE_END - 300) / FAST;
    timeline.push({ m, a: 300 + i * d, b: 300 + (i + 0.85) * d });
  });
  solve.forEach((m, i) => {
    const d = (SOLVE_END - SCRAMBLE_END) / solve.length;
    timeline.push({ m, a: SCRAMBLE_END + i * d, b: SCRAMBLE_END + (i + 0.9) * d });
  });

  const pos = cubies.map(() => new THREE.Vector3());
  const quat = cubies.map(() => new THREE.Quaternion());
  const q = new THREE.Quaternion();

  const applyFull = (m: Move) => {
    q.setFromAxisAngle(AXES[m.axis], (m.dir * Math.PI) / 2);
    cubies.forEach((_, i) => {
      if (Math.round(pos[i]![m.axis]) !== m.layer) return;
      pos[i]!.applyQuaternion(q).round();
      quat[i]!.premultiply(q);
    });
  };

  let lastMove = -1;
  return {
    update(t) {
      // คำนวณ state จากศูนย์ทุกเฟรม (27 ชิ้น × ~20 ท่า = ถูกมาก) → late joiner กระโดดไปเวลาไหนก็ได้
      cubies.forEach((c, i) => {
        pos[i]!.copy(c.home);
        quat[i]!.identity();
      });
      for (const m of pre) applyFull(m);
      let partial: { m: Move; p: number } | null = null;
      let idx = -1;
      for (let i = 0; i < timeline.length; i++) {
        const s = timeline[i]!;
        if (t >= s.b) {
          applyFull(s.m);
          idx = i;
        } else {
          if (t > s.a) partial = { m: s.m, p: easeInOut((t - s.a) / (s.b - s.a)) };
          break;
        }
      }
      if (idx !== lastMove && idx >= 0 && t < SOLVE_END + 50) opts.onEvent('tick');
      lastMove = idx;

      cubies.forEach((c, i) => {
        c.mesh.position.copy(pos[i]!);
        c.mesh.quaternion.copy(quat[i]!);
        if (partial && Math.round(pos[i]![partial.m.axis]) === partial.m.layer) {
          q.setFromAxisAngle(AXES[partial.m.axis], (partial.m.dir * Math.PI * partial.p) / 2);
          c.mesh.position.applyQuaternion(q);
          c.mesh.quaternion.premultiply(q);
        }
      });

      // หมุนทั้งลูก: เร็วตอนแรก แล้วค่อยๆ หยุดให้หน้า F หันหากล้อง (มุมรวม = 5 รอบพอดี)
      const spin = easeOutCubic(seg(t, 0, SOLVE_END));
      cube.rotation.y = spin * Math.PI * 10;
      cube.rotation.x = 0.55 * (1 - spin) + 0.3 + Math.sin(t / 500) * 0.15 * (1 - spin);
      cube.position.y = Math.sin(t / 700) * 0.08;

      // กล้องโคจรแล้วซูมเข้า
      const z = easeInOut(seg(t, SOLVE_END, ANIM_END));
      const orbit = Math.sin(seg(t, SOLVE_END, ANIM_END) * Math.PI) * 0.9;
      camera.position.set(orbit, 1.6 - z * 0.6, 9 - z * 2.3);
      camera.lookAt(0, 0, 0);
    },
    dispose() {
      bodyGeo.dispose();
      stickerGeo.dispose();
    },
  };
}
