import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mulberry32, shuffled } from '@retro/shared';
import { blobShadow, easeInOut, easeOutBack, easeOutCubic, emojiTexture, seg, tagTexture } from './common.ts';
import type { Scene3D, StageOpts } from './types.ts';

/**
 * 🎁 กล่องของขวัญใต้ต้นคริสต์มาส (BRIEF §7.4)
 * 0–600 intro (กล้องโฉบลงจากยอดต้นไม้)  600–3600 ไฟส่องไล่ทีละกล่อง ช้าลงเรื่อยๆ  3600–4500 สั่น 3 จังหวะ
 * 4500–5100 ริบบิ้นคลาย ฝาพุ่ง + พลุกระดาษสี  5100–6000 avatar ลอยออก + ดาวบนยอดต้นไม้สว่างวาบ + กล้องซูม
 * ทุกอย่างคำนวณจาก t อย่างเดียว (ทุกเครื่องเห็นเหมือนกัน)
 */
const ROULETTE_START = 600;
const ROULETTE_END = 3600;
const SHAKE_END = 4500;
const OPEN_END = 5100;

/** สีกล่องสดๆ สลับกันไปตามลำดับ (ไม่สุ่ม  กล่องติดกันจะไม่ซ้ำสี) */
const BOX_COLORS = ['#e03131', '#2b9a4a', '#f2b705', '#1c7ed6', '#e64980', '#7950f2', '#12b886', '#fd7e14'];
type Pattern = 'candy' | 'dots' | 'snow' | 'stars' | 'plaid';
const PATTERNS: Pattern[] = ['candy', 'dots', 'snow', 'stars', 'plaid'];

interface Box {
  group: THREE.Group;
  lid: THREE.Group;
  ribbons: THREE.Mesh[];
  mats: THREE.MeshStandardMaterial[];
  size: number;
}

// ---------- ลายกระดาษห่อของขวัญ (วาดลง canvas) ----------
function wrapTexture(base: string, pattern: Pattern): THREE.CanvasTexture {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  g.fillStyle = base;
  g.fillRect(0, 0, S, S);
  const ink = base === '#f2b705' || base === '#fd7e14' ? '#ffffff' : 'rgba(255,255,255,0.92)';
  g.fillStyle = ink;
  g.strokeStyle = ink;
  g.lineCap = 'round';
  if (pattern === 'candy') {
    // ทางเฉียงแบบลูกกวาด
    g.save();
    g.translate(S / 2, S / 2);
    g.rotate(-Math.PI / 4);
    for (let x = -S; x < S; x += 52) g.fillRect(x, -S, 22, S * 2);
    g.restore();
  } else if (pattern === 'dots') {
    for (let y = 0; y <= S; y += 64)
      for (let x = 0; x <= S; x += 64) {
        g.beginPath();
        g.arc(x + ((y / 64) % 2) * 32, y, 11, 0, Math.PI * 2);
        g.fill();
      }
  } else if (pattern === 'snow') {
    g.lineWidth = 4;
    const flake = (cx: number, cy: number, r: number) => {
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const ex = cx + Math.cos(a) * r;
        const ey = cy + Math.sin(a) * r;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(ex, ey);
        g.moveTo(cx + Math.cos(a) * r * 0.6 + Math.cos(a + 0.8) * r * 0.25, cy + Math.sin(a) * r * 0.6 + Math.sin(a + 0.8) * r * 0.25);
        g.lineTo(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6);
        g.lineTo(cx + Math.cos(a) * r * 0.6 + Math.cos(a - 0.8) * r * 0.25, cy + Math.sin(a) * r * 0.6 + Math.sin(a - 0.8) * r * 0.25);
        g.stroke();
      }
    };
    flake(64, 64, 30);
    flake(192, 192, 30);
    flake(192, 64, 18);
    flake(64, 192, 18);
  } else if (pattern === 'stars') {
    g.fillStyle = base === '#f2b705' ? '#c92a2a' : '#ffd43b';
    const star = (cx: number, cy: number, r: number) => {
      g.beginPath();
      for (let k = 0; k < 10; k++) {
        const rr = k % 2 ? r * 0.45 : r;
        const a = (k * Math.PI) / 5 - Math.PI / 2;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    star(64, 64, 28);
    star(192, 192, 28);
    star(192, 64, 16);
    star(64, 192, 16);
  } else {
    // ลายสก๊อต
    g.globalAlpha = 0.28;
    g.fillStyle = '#000000';
    for (let k = 0; k < S; k += 64) {
      g.fillRect(k + 20, 0, 24, S);
      g.fillRect(0, k + 20, S, 24);
    }
    g.globalAlpha = 0.8;
    g.fillStyle = '#ffffff';
    for (let k = 0; k < S; k += 64) {
      g.fillRect(k + 30, 0, 4, S);
      g.fillRect(0, k + 30, S, 4);
    }
    g.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** จุดแสงกลมฟุ้ง (ใช้กับดาวบนยอดต้นไม้ / ไฟประดับ) */
function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,240,190,0.7)');
  grd.addColorStop(1, 'rgba(255,220,120,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ---------- ต้นคริสต์มาส ----------
function buildTree(rand: () => number) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 }));
  trunk.position.y = 0.25;
  tree.add(trunk);

  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1e7a3c, roughness: 0.75, flatShading: true });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const tiers = [
    { r: 1.35, h: 1.25, y: 0.45 },
    { r: 1.08, h: 1.1, y: 1.1 },
    { r: 0.8, h: 0.95, y: 1.7 },
    { r: 0.52, h: 0.8, y: 2.25 },
  ];
  for (const [i, t] of tiers.entries()) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.r, t.h, 9, 1), leafMat);
    cone.position.y = t.y + t.h / 2;
    cone.rotation.y = i * 0.6;
    tree.add(cone);
    // หิมะเกาะขอบชั้น
    const rim = new THREE.Mesh(new THREE.TorusGeometry(t.r * 0.86, 0.05, 6, 24), snowMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = t.y + 0.08;
    tree.add(rim);
  }
  const top = 3.05;

  // ลูกบอลประดับ
  const ornamentColors = [0xe03131, 0xf2b705, 0x1c7ed6, 0xe64980, 0xdee2e6];
  const ornamentMats = ornamentColors.map((c) => new THREE.MeshStandardMaterial({ color: c, metalness: 0.55, roughness: 0.22 }));
  const ballGeo = new THREE.SphereGeometry(0.085, 14, 10);
  for (let i = 0; i < 22; i++) {
    const tier = tiers[i % tiers.length]!;
    const along = 0.15 + rand() * 0.55; // จากล่างขึ้นบนของชั้น
    const r = tier.r * (1 - along) * 0.95 + 0.04;
    const a = rand() * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, ornamentMats[i % ornamentMats.length]!);
    ball.position.set(Math.cos(a) * r, tier.y + tier.h * along, Math.sin(a) * r);
    tree.add(ball);
  }

  // ไฟประดับพันเป็นเกลียว  5 สี  แต่ละสีกะพริบคนละจังหวะ
  const lightColors = [0xfff3bf, 0xff6b6b, 0x69db7c, 0x74c0fc, 0xffd43b];
  const lightMats = lightColors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const LIGHTS = 54;
  for (let i = 0; i < LIGHTS; i++) {
    const f = i / LIGHTS;
    const y = 0.55 + f * (top - 0.75);
    // รัศมีของต้นไม้ที่ความสูง y (ประมาณจากกรวยรวม)
    const r = Math.max(0.12, 1.3 * (1 - (y - 0.45) / (top - 0.3))) + 0.03;
    const a = f * Math.PI * 2 * 4.2;
    const bulb = new THREE.Mesh(bulbGeo, lightMats[i % lightMats.length]!);
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(bulb);
  }

  // ดาวบนยอด + แสงฟุ้ง
  const shape = new THREE.Shape();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 ? 0.13 : 0.3;
    const a = (k * Math.PI) / 5 + Math.PI / 2;
    if (k === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  shape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 2 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffd43b, emissive: 0xffb700, emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3 });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.y = top + 0.2;
  tree.add(star);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffe08a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.copy(star.position);
  halo.scale.set(1.4, 1.4, 1);
  tree.add(halo);

  return { tree, star, starMat, halo, lightMats, lightColors: lightColors.map((c) => new THREE.Color(c)) };
}

export function createGiftScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: StageOpts): Scene3D {
  const rand = mulberry32(opts.seed);
  const people = shuffled(opts.people, rand);
  const n = people.length;
  const winnerIdx = Math.max(0, people.findIndex((p) => p.id === opts.winnerId));
  const cols = Math.max(1, Math.ceil(Math.sqrt(n * 1.7)));
  const rows = Math.ceil(n / cols);
  const spacing = 1.45;
  const extent = Math.max(cols, rows) * spacing;

  // พื้นหิมะ + เนินหิมะรอบๆ
  const floorR = Math.max(9, cols * 1.6);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(floorR, 64), new THREE.MeshStandardMaterial({ color: 0xe9f0fb, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const moundMat = new THREE.MeshStandardMaterial({ color: 0xf8fbff, roughness: 1 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.4;
    const d = extent * 0.9 + 2.2 + rand() * 1.5;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.6 + rand() * 0.7, 16, 10), moundMat);
    m.scale.y = 0.35;
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d - 1);
    scene.add(m);
  }

  // ต้นคริสต์มาสหลังกองของขวัญ
  const backZ = -(rows - 1) * spacing * 0.55;
  const tree = buildTree(rand);
  const treeScale = 1 + Math.max(0, extent - 3) * 0.14;
  tree.tree.scale.setScalar(treeScale);
  tree.tree.position.set(0, 0, backZ - 1.6 * treeScale);
  scene.add(tree.tree);
  // ไฟอุ่นๆ จากต้นไม้
  const treeGlow = new THREE.PointLight(0xffc870, 6, 7 * treeScale, 1.6);
  treeGlow.position.set(0, 1.6 * treeScale, tree.tree.position.z + 1.2);
  scene.add(treeGlow);

  // ---------- กล่อง ----------
  const texCache = new Map<string, THREE.CanvasTexture>();
  const wrap = (color: string, pattern: Pattern) => {
    const key = `${color}/${pattern}`;
    let t = texCache.get(key);
    if (!t) texCache.set(key, (t = wrapTexture(color, pattern)));
    return t;
  };

  const boxes: Box[] = people.map((p, i) => {
    const size = 0.82 + rand() * 0.22;
    const col = i % cols;
    const row = Math.floor(i / cols);
    const rowCount = row === rows - 1 ? n - row * cols : cols;
    const group = new THREE.Group();
    group.position.set((col - (rowCount - 1) / 2) * spacing + (rand() - 0.5) * 0.2, 0, -row * spacing * 1.05 + (rows - 1) * spacing * 0.5);
    group.rotation.y = (rand() - 0.5) * 0.5;

    const color = BOX_COLORS[i % BOX_COLORS.length]!;
    const pattern = PATTERNS[(i + Math.floor(i / BOX_COLORS.length)) % PATTERNS.length]!;
    const bodyMat = new THREE.MeshStandardMaterial({ map: wrap(color, pattern), roughness: 0.5 });
    const lidMat = bodyMat.clone();
    const ribbonHex = color === '#f2b705' || color === '#fd7e14' ? 0xc92a2a : i % 2 ? 0xffd43b : 0xffffff;
    const ribbonMat = new THREE.MeshStandardMaterial({ color: ribbonHex, roughness: 0.3, metalness: 0.25 });

    const body = new THREE.Mesh(new RoundedBoxGeometry(size, size * 0.8, size, 3, 0.06), bodyMat);
    body.position.y = size * 0.4;
    const lid = new THREE.Group();
    lid.add(new THREE.Mesh(new RoundedBoxGeometry(size * 1.08, size * 0.2, size * 1.08, 3, 0.05), lidMat));
    lid.position.y = size * 0.9;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size * 0.82, size * 1.02), ribbonMat);
    r1.position.y = size * 0.4;
    const r2 = r1.clone();
    r2.rotation.y = Math.PI / 2;
    const lr1 = new THREE.Mesh(new THREE.BoxGeometry(size * 0.16, size * 0.22, size * 1.1), ribbonMat);
    const lr2 = lr1.clone();
    lr2.rotation.y = Math.PI / 2;
    // โบว์: ห่วง 2 ข้าง + ปม
    const loopGeo = new THREE.TorusGeometry(size * 0.14, size * 0.045, 8, 20);
    const loopL = new THREE.Mesh(loopGeo, ribbonMat);
    loopL.scale.set(1, 0.7, 0.6);
    loopL.position.set(-size * 0.13, size * 0.2, 0);
    loopL.rotation.z = 0.5;
    const loopR = loopL.clone();
    loopR.position.x = size * 0.13;
    loopR.rotation.z = -0.5;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(size * 0.07, 10, 8), ribbonMat);
    knot.position.y = size * 0.15;
    lid.add(lr1, lr2, loopL, loopR, knot);

    // ป้ายชื่อห้อยด้านหน้า (sprite หันหากล้องเสมอ)
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tagTexture(p.avatar, p.name, p.color), depthWrite: false }));
    tag.scale.set(1.15, 0.32, 1);
    tag.position.set(0, size * 0.25, size * 0.62);

    const shadow = blobShadow(size * 1.9);
    shadow.position.y = 0.01;
    group.add(shadow, body, r1, r2, lid, tag);
    scene.add(group);
    return { group, lid, ribbons: [r1, r2, lr1, lr2], mats: [bodyMat, lidMat], size };
  });

  // ลำแสง spotlight
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.95, 6, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  beam.position.y = 3;
  scene.add(beam);

  // avatar ที่ลอยออกจากกล่อง
  const avatar = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTexture(people[winnerIdx]!.avatar), transparent: true }));
  avatar.visible = false;
  scene.add(avatar);

  // ---------- หิมะตก (ตำแหน่งจาก t ล้วน) ----------
  const FLAKES = 700;
  const snowH = 9;
  const snowR = extent + 6;
  const flakeBase = new Float32Array(FLAKES * 4); // x, y0, z, speed
  for (let i = 0; i < FLAKES; i++) flakeBase.set([(rand() - 0.5) * snowR * 2, rand() * snowH, (rand() - 0.6) * snowR * 1.6, 0.35 + rand() * 0.5], i * 4);
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLAKES * 3), 3));
  const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.9, depthWrite: false }));
  scene.add(snow);

  // ---------- พลุกระดาษสี + ประกายทอง ตอนเปิดกล่อง ----------
  const BURST = 420;
  const burstVel = new Float32Array(BURST * 3);
  const burstCol = new Float32Array(BURST * 3);
  const confettiColors = [0xe03131, 0x2b9a4a, 0xffd43b, 0xffffff, 0x1c7ed6, 0xe64980].map((c) => new THREE.Color(c));
  for (let i = 0; i < BURST; i++) {
    const a = rand() * Math.PI * 2;
    const sp = 0.8 + rand() * 2.6;
    burstVel.set([Math.cos(a) * sp, 2.2 + rand() * 3.2, Math.sin(a) * sp], i * 3);
    const c = i % 3 === 0 ? new THREE.Color(0xffe066) : confettiColors[i % confettiColors.length]!;
    burstCol.set([c.r, c.g, c.b], i * 3);
  }
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST * 3), 3));
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({ size: 0.11, vertexColors: true, transparent: true, depthWrite: false });
  const burst = new THREE.Points(burstGeo, burstMat);
  burst.visible = false;
  scene.add(burst);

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

  // กล้อง: เริ่มสูงที่ยอดต้นไม้ แล้วโฉบลงมาหากองของขวัญ
  const camFrom = new THREE.Vector3(0, 3 + extent * 0.55, 5 + extent * 1.05);
  const target = new THREE.Vector3(0, 1.0, backZ * 0.4);
  const introFrom = new THREE.Vector3(2.5, 3.2 * treeScale + 2.5, tree.tree.position.z + 6);
  const introLook = new THREE.Vector3(0, 2.6 * treeScale, tree.tree.position.z);
  const win = boxes[winnerIdx]!;
  const winPos = win.group.position;

  let lastStep = -1;
  let shakeBeat = -1;
  let opened = false;
  const tmp = new THREE.Vector3();
  const look = new THREE.Vector3();
  const white = new THREE.Color(0xffffff);
  const dim = new THREE.Color(0x7a7f92);
  const lightTmp = new THREE.Color();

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

      // ---- หิมะ ----
      const sp3 = snowGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < FLAKES; i++) {
        const o = i * 4;
        const y = (((flakeBase[o + 1]! - (t / 1000) * flakeBase[o + 3]!) % snowH) + snowH) % snowH;
        sp3.setXYZ(i, flakeBase[o]! + Math.sin(t / 900 + i) * 0.15, y, flakeBase[o + 2]!);
      }
      sp3.needsUpdate = true;

      // ---- ต้นไม้: ไฟกะพริบ (เร็วขึ้นตอนลุ้น) + ดาววาบตอนเปิดกล่อง ----
      const excite = seg(t, ROULETTE_END, SHAKE_END);
      const flash = t >= SHAKE_END ? 1 - seg(t, SHAKE_END, SHAKE_END + 900) : 0;
      tree.lightMats.forEach((m, i) => {
        const on = 0.55 + 0.45 * Math.sin(t / (420 - excite * 260) + i * 1.3);
        lightTmp.copy(tree.lightColors[i]!).multiplyScalar(Math.min(1.6, on + flash));
        m.color.copy(lightTmp);
      });
      tree.star.rotation.y = t / 900;
      tree.starMat.emissiveIntensity = 0.6 + flash * 2.5 + Math.sin(t / 300) * 0.1;
      const hs = 1.4 + flash * 2.2 + Math.sin(t / 400) * 0.08;
      tree.halo.scale.set(hs, hs, 1);
      treeGlow.intensity = 6 + flash * 10;

      // ---- ไฟส่อง ----
      const hi = t >= ROULETTE_END ? winnerIdx : highlightAt(t);
      const fadeOthers = seg(t, SHAKE_END, OPEN_END);
      boxes.forEach((b, i) => {
        const on = i === hi;
        for (const m of b.mats) {
          m.color.copy(white);
          if (i !== winnerIdx) m.color.lerp(dim, fadeOthers * 0.7);
          m.emissive.setHex(on ? 0x553300 : 0x000000);
        }
        b.group.position.y = on && t < ROULETTE_END ? 0.1 : 0;
      });
      beam.visible = hi >= 0 && t < OPEN_END + 400;
      if (hi >= 0) {
        const p = boxes[hi]!.group.position;
        beam.position.set(p.x, 3, p.z);
      }

      // ---- สั่น 3 จังหวะ (แรงขึ้นทุกจังหวะ) ----
      const sh = seg(t, ROULETTE_END, SHAKE_END);
      const beatPhase = ((t - ROULETTE_END) % 300) / 300;
      const amp = sh > 0 && sh < 1 && beatPhase < 0.6 ? Math.sin(beatPhase * Math.PI * 6) * 0.12 * (1 + Math.floor(sh * 3) * 0.5) : 0;
      win.group.rotation.z = amp;
      win.group.position.y = sh > 0 && sh < 1 && beatPhase < 0.35 ? Math.sin(beatPhase * Math.PI / 0.35) * 0.12 * (1 + Math.floor(sh * 3)) : win.group.position.y;

      // ---- ริบบิ้นคลาย ฝาพุ่งหมุนขึ้นฟ้า ----
      const op = seg(t, SHAKE_END, OPEN_END + 300);
      win.lid.position.y = win.size * 0.9 + easeOutCubic(op) * 2.6;
      win.lid.position.x = op * 0.9;
      win.lid.rotation.x = -op * 2.2;
      win.lid.rotation.z = op * 1.4;
      for (const r of win.ribbons.slice(0, 2)) r.scale.y = 1 - seg(t, SHAKE_END, SHAKE_END + 250);

      // ---- avatar ลอยออก ----
      const rise = seg(t, SHAKE_END + 200, OPEN_END + 500);
      avatar.visible = rise > 0;
      const s = easeOutBack(rise) * 1.7;
      avatar.scale.set(s, s, 1);
      avatar.position.set(winPos.x, win.size * 0.7 + easeOutCubic(rise) * 1.5 + Math.sin(t / 380) * 0.05 * rise, winPos.z);

      // ---- พลุกระดาษสี ----
      const bp = seg(t, SHAKE_END + 80, SHAKE_END + 2200);
      burst.visible = bp > 0 && bp < 1;
      if (burst.visible) {
        const pos = burstGeo.getAttribute('position') as THREE.BufferAttribute;
        const tt = bp * 2.1;
        const drag = 1 - Math.exp(-tt * 1.4);
        for (let i = 0; i < BURST; i++) {
          const vx = burstVel[i * 3]!;
          const vy = burstVel[i * 3 + 1]!;
          const vz = burstVel[i * 3 + 2]!;
          const flutter = Math.sin(tt * 9 + i) * 0.06 * tt;
          pos.setXYZ(i, winPos.x + (vx * drag) / 1.4 + flutter, Math.max(0.03, win.size + (vy * drag) / 1.4 - 0.9 * tt * tt), winPos.z + (vz * drag) / 1.4);
        }
        pos.needsUpdate = true;
        burstMat.opacity = 1 - seg(bp, 0.65, 1);
      }

      // ---- กล้อง ----
      const intro = easeInOut(seg(t, 0, ROULETTE_START + 900));
      const orbit = Math.sin(t / 2600) * 0.6 * (1 - seg(t, ROULETTE_END, SHAKE_END));
      tmp.copy(introFrom).lerp(camFrom, intro);
      tmp.x += orbit * intro;
      look.copy(introLook).lerp(target, intro);
      const zoom = easeInOut(seg(t, ROULETTE_END, OPEN_END + 700));
      tmp.lerp(new THREE.Vector3(winPos.x, 3.2, winPos.z + 6.2), zoom);
      look.lerp(new THREE.Vector3(winPos.x, 1.5, winPos.z), zoom);
      // สั่นกล้องนิดๆ ตอนฝาระเบิด
      const kick = t >= SHAKE_END ? (1 - seg(t, SHAKE_END, SHAKE_END + 350)) * 0.08 : 0;
      tmp.x += Math.sin(t / 18) * kick;
      tmp.y += Math.cos(t / 23) * kick;
      camera.position.copy(tmp);
      camera.lookAt(look);
    },
    dispose() {},
  };
}
