import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, shuffled } from '@retro/shared';
import { blobShadow, easeInOut, easeOutBack, easeOutCubic, emojiTexture, seg, tagTexture } from './common.ts';
import type { Scene3D, StageOpts } from './types.ts';

/**
 * 🎁 กล่องของขวัญ (BRIEF §7.4)
 * 0–600 intro · 600–3600 ไฟส่องไล่ทีละกล่อง ช้าลงเรื่อยๆ · 3600–4500 สั่น 3 จังหวะ
 * 4500–5100 ริบบิ้นคลาย ฝาเด้ง · 5100–6000 avatar ลอยออก + ประกายดาว + กล้องซูม
 */
const BOX_COLORS = [0xe63946, 0x2a9d8f, 0xf4a261, 0x457b9d, 0x8e44ad, 0xe9c46a, 0x2f9e44, 0xd6336c, 0x1c7ed6];
const RIBBON_COLORS = [0xffd166, 0xffffff, 0xffe8a3, 0xffc8dd];
const ROULETTE_START = 600;
const ROULETTE_END = 3600;
const SHAKE_END = 4500;
const OPEN_END = 5100;

interface Box {
  group: THREE.Group;
  body: THREE.Mesh;
  lid: THREE.Group;
  ribbons: THREE.Mesh[];
  mat: THREE.MeshStandardMaterial;
  baseColor: THREE.Color;
  size: number;
}

export function createGiftScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: StageOpts): Scene3D {
  const rand = mulberry32(opts.seed);
  const people = shuffled(opts.people, rand);
  const n = people.length;
  const winnerIdx = Math.max(0, people.findIndex((p) => p.id === opts.winnerId));
  const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.7)));
  const rows = Math.ceil(n / cols);
  const spacing = 1.45;

  // พื้นหิมะ
  const floor = new THREE.Mesh(new THREE.CircleGeometry(Math.max(8, cols * 1.4), 48), new THREE.MeshStandardMaterial({ color: 0xf3f7ff, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const boxes: Box[] = people.map((p, i) => {
    const size = 0.8 + rand() * 0.25;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rowCount = row === rows - 1 ? n - row * cols : cols;
    const group = new THREE.Group();
    group.position.set((col - (rowCount - 1) / 2) * spacing + (rand() - 0.5) * 0.2, 0, -row * spacing * 1.05 + (rows - 1) * spacing * 0.5);
    group.rotation.y = (rand() - 0.5) * 0.5;

    const baseColor = new THREE.Color(BOX_COLORS[Math.floor(rand() * BOX_COLORS.length)]!);
    const mat = new THREE.MeshStandardMaterial({ color: baseColor.clone(), roughness: 0.55 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: RIBBON_COLORS[Math.floor(rand() * RIBBON_COLORS.length)]!, roughness: 0.35 });

    const body = new THREE.Mesh(new RoundedBoxGeometry(size, size * 0.8, size, 3, 0.06), mat);
    body.position.y = size * 0.4;
    const lid = new THREE.Group();
    const lidMesh = new THREE.Mesh(new RoundedBoxGeometry(size * 1.08, size * 0.2, size * 1.08, 3, 0.05), mat);
    lid.add(lidMesh);
    lid.position.y = size * 0.9;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size * 0.82, size * 1.02), ribbonMat);
    r1.position.y = size * 0.4;
    const r2 = r1.clone();
    r2.rotation.y = Math.PI / 2;
    const bow = new THREE.Mesh(new THREE.TorusKnotGeometry(size * 0.1, size * 0.035, 48, 6, 2, 3), ribbonMat);
    bow.position.y = size * 0.16;
    lid.add(bow);
    const lr1 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size * 0.22, size * 1.1), ribbonMat);
    const lr2 = lr1.clone();
    lr2.rotation.y = Math.PI / 2;
    lid.add(lr1, lr2);

    // ป้ายชื่อห้อยด้านหน้า (sprite หันหากล้องเสมอ)
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTexture(p.avatar, p.name, p.color), depthWrite: false }));
    tag.scale.set(1.15, 0.32, 1);
    tag.position.set(0, size * 0.25, size * 0.62);

    const shadow = blobShadow(size * 1.9);
    shadow.position.y = 0.01;
    group.add(shadow, body, r1, r2, lid, tag);
    scene.add(group);
    return { group, body, lid, ribbons: [r1, r2, lr1, lr2], mat, baseColor, size };
  });

  // ลำแสง spotlight
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.9, 6, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = 3;
  scene.add(beam);

  // avatar ที่ลอยออกจากกล่อง
  const avatar = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(people[winnerIdx]!.avatar), transparent: true }));
  avatar.visible = false;
  scene.add(avatar);

  // ประกายดาว
  const SPARKS = 260;
  const sparkVel = new Float32Array(SPARKS * 3);
  for (let i = 0; i < SPARKS; i++) {
    const a = rand() * Math.PI * 2;
    const up = 0.4 + rand() * 0.9;
    const sp = 1 + rand() * 2.2;
    sparkVel.set([Math.cos(a) * sp, up * 3, Math.sin(a) * sp], i * 3);
  }
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
  const sparkMat = new THREE.PointsMaterial({ color: 0xffe066, size: 0.09, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.visible = false;
  scene.add(sparks);

  // ลำดับไฟวิ่ง: ช่วงห่างขยายขึ้นเรื่อยๆ และจบที่ผู้ชนะเสมอ
  const steps = Math.max(14, Math.min(30, n * 2)) + Math.floor(rand() * 5);
  const weights = Array.from({ length: steps }, (_, k) => Math.pow(1.13, k));
  const total = weights.reduce((a, b) => a + b, 0);
  const stepTimes: number[] = [];
  let acc = 0;
  for (const w of weights) {
    stepTimes.push(ROULETTE_START + (acc / total) * (ROULETTE_END - ROULETTE_START));
    acc += w;
  }
  const startIdx = (((winnerIdx - (steps - 1)) % n) + n) % n;
  const highlightAt = (t: number) => {
    let k = -1;
    for (let i = 0; i < steps; i++) if (t >= stepTimes[i]!) k = i;
    return k < 0 ? -1 : (startIdx + k) % n;
  };

  const extent = Math.max(cols, rows) * spacing;
  const camFrom = new THREE.Vector3(0, 3 + extent * 0.55, 5 + extent * 1.05);
  const target = new THREE.Vector3(0, 0.4, 0);
  const win = boxes[winnerIdx]!;
  const winPos = win.group.position;

  let lastStep = -1;
  let shakeBeat = -1;
  let opened = false;
  const tmp = new THREE.Vector3();
  const dim = new THREE.Color(0x6b6f80);

  return {
    update(t) {
      // ---- events (เสียง) ----
      const k = stepTimes.filter((s) => t >= s).length - 1;
      if (k !== lastStep && k >= 0 && t < ROULETTE_END + 50) opts.onEvent('tick');
      lastStep = k;
      const beat = t >= ROULETTE_END && t < SHAKE_END ? Math.floor((t - ROULETTE_END) / 300) : -1;
      if (beat !== shakeBeat && beat >= 0) opts.onEvent('drum');
      shakeBeat = beat;
      if (t >= SHAKE_END && !opened) {
        opened = true;
        opts.onEvent('pop');
      }
      if (t < SHAKE_END) opened = false;

      // ---- ไฟส่อง ----
      const hi = t >= ROULETTE_END ? winnerIdx : highlightAt(t);
      boxes.forEach((b, i) => {
        const on = i === hi;
        const fadeOthers = seg(t, SHAKE_END, OPEN_END);
        b.mat.color.copy(b.baseColor);
        if (i !== winnerIdx) b.mat.color.lerp(dim, fadeOthers * 0.75);
        b.mat.emissive.setHex(on ? 0x553300 : 0x000000);
        b.group.position.y = on && t < ROULETTE_END ? 0.08 : 0;
      });
      beam.visible = hi >= 0 && t < OPEN_END + 400;
      if (hi >= 0) {
        const p = boxes[hi]!.group.position;
        beam.position.set(p.x, 3, p.z);
      }

      // ---- สั่น 3 จังหวะ ----
      const sh = seg(t, ROULETTE_END, SHAKE_END);
      const beatPhase = ((t - ROULETTE_END) % 300) / 300;
      const amp = sh > 0 && sh < 1 && beatPhase < 0.6 ? Math.sin(beatPhase * Math.PI * 6) * 0.12 * (1 + Math.floor(sh * 3) * 0.4) : 0;
      win.group.rotation.z = amp;

      // ---- ริบบิ้นคลาย ฝาเด้ง ----
      const op = easeOutBack(seg(t, SHAKE_END, OPEN_END));
      win.lid.position.y = win.size * 0.9 + op * 1.1;
      win.lid.rotation.x = -op * 0.7;
      win.lid.rotation.z = op * 0.3;
      for (const r of win.ribbons.slice(0, 2)) r.scale.y = 1 - seg(t, SHAKE_END, SHAKE_END + 250);

      // ---- avatar ลอยออก + ประกาย ----
      const rise = seg(t, SHAKE_END + 200, OPEN_END + 500);
      avatar.visible = rise > 0;
      const s = easeOutBack(rise) * 1.6;
      avatar.scale.set(s, s, 1);
      avatar.position.set(winPos.x, win.size * 0.7 + easeOutCubic(rise) * 1.5, winPos.z);
      const sp = seg(t, SHAKE_END + 150, SHAKE_END + 1600);
      sparks.visible = sp > 0 && sp < 1;
      if (sparks.visible) {
        const pos = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
        const tt = sp * 1.4;
        for (let i = 0; i < SPARKS; i++) {
          pos.setXYZ(i, winPos.x + sparkVel[i * 3]! * tt, win.size + sparkVel[i * 3 + 1]! * tt - 2.2 * tt * tt, winPos.z + sparkVel[i * 3 + 2]! * tt);
        }
        pos.needsUpdate = true;
        sparkMat.opacity = 1 - sp;
      }

      // ---- กล้อง ----
      const intro = easeOutCubic(seg(t, 0, ROULETTE_START + 400));
      const orbit = Math.sin(t / 2600) * 0.6 * (1 - seg(t, ROULETTE_END, SHAKE_END));
      tmp.copy(camFrom).multiplyScalar(1.25 - 0.25 * intro);
      tmp.x += orbit;
      const zoom = easeInOut(seg(t, ROULETTE_END, OPEN_END + 700));
      const close = new THREE.Vector3(winPos.x, 3.4, winPos.z + 6.4);
      camera.position.copy(tmp).lerp(close, zoom);
      const look = target.clone().lerp(new THREE.Vector3(winPos.x, 1.4, winPos.z), zoom);
      camera.lookAt(look);
    },
    dispose() {},
  };
}
