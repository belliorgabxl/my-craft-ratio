import * as THREE from 'three';
import { mulberry32, type ThemeId } from '@retro/shared';
import { easeInOut, easeOutBack, easeOutCubic, seg } from './common.ts';
import type { PickPerson, Scene3D, StageOpts } from './types.ts';

/**
 * 🔮 ลูกบอล 3D — ป้ายชื่อทุกคนติดรอบลูกบอล หมุนควงสองแกนเร็วจัดแล้วค่อยๆ ช้าลง
 * จนป้ายของผู้ถูกเลือกหยุดตรงเป้าหน้ากล้อง → ป้ายเด้งออก + คลื่นแสง + ประกายระเบิด
 *
 * ทุกอย่างคำนวณจาก t อย่างเดียว (deterministic): orientation(t) = spin(t) · qFinal
 * โดย spin(t) → identity ตอนจบ และ qFinal หมุนป้ายผู้ชนะมาหน้ากล้องพอดี
 */
const INTRO_END = 900;
const SPIN_END = 4700;
const POP_AT = 5050;
const ANIM_END = 6000;
const R = 2.4;
const MIN_SLOTS = 14;

const PALETTE: Record<ThemeId, [number, number]> = {
  'year-end': [0xffd166, 0x9b7bff],
  christmas: [0xff5a5a, 0x3ddc84],
  songkran: [0x4dd0ff, 0x00e5c0],
  everyday: [0x8ab4ff, 0xff8ad8],
};

const easeOutQuart = (x: number) => 1 - Math.pow(1 - x, 4);

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** เหรียญป้ายชื่อ: วงกลม ขอบสีประจำตัว avatar ใหญ่ ชื่อด้านล่าง */
function badgeTexture(p: PickPerson): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.beginPath();
  ctx.arc(128, 128, 118, 0, Math.PI * 2);
  ctx.fillStyle = '#fffaf0';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = p.color;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '104px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  ctx.fillText(p.avatar, 128, 104);
  ctx.fillStyle = '#3b3226';
  ctx.font = '600 34px "IBM Plex Sans Thai", sans-serif';
  let text = p.name;
  while (ctx.measureText(text).width > 190 && text.length > 2) text = text.slice(0, -1);
  if (text !== p.name) text += '…';
  ctx.fillText(text, 128, 186);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** กระจายจุดบนผิวทรงกลมให้ห่างเท่าๆ กัน */
function fibonacciSphere(n: number): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2;
    const r = Math.sqrt(1 - y * y);
    const a = i * golden;
    out.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  return out;
}

const FRESNEL_VERT = /* glsl */ `
  varying vec3 vN; varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const FRESNEL_FRAG = /* glsl */ `
  uniform vec3 uColor; uniform float uPower; uniform float uOpacity;
  varying vec3 vN; varying vec3 vV;
  void main() {
    float f = pow(1.0 - abs(dot(vN, vV)), uPower);
    gl_FragColor = vec4(uColor * (0.2 + 1.8 * f), (0.04 + f) * uOpacity);
  }`;

interface Slot {
  person: PickPerson;
  dir: THREE.Vector3;
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

export function createOrbScene(scene: THREE.Scene, camera: THREE.PerspectiveCamera, opts: StageOpts): Scene3D {
  const rand = mulberry32(opts.seed ^ 0x5f3759df);
  const [c1, c2] = PALETTE[opts.theme] ?? PALETTE.everyday;
  const col1 = new THREE.Color(c1);
  const col2 = new THREE.Color(c2);
  const glow = glowTexture();
  const root = new THREE.Group();
  scene.add(root);

  // ---------- ลูกบอล ----------
  const ball = new THREE.Group();
  root.add(ball);
  ball.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(R * 0.985, 64, 48),
      new THREE.MeshStandardMaterial({ color: 0x151a3c, roughness: 0.28, metalness: 0.45, emissive: col2, emissiveIntensity: 0.12 }),
    ),
  );
  const grid = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(R * 1.005, 3)),
    new THREE.LineBasicMaterial({ color: col1, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  ball.add(grid);

  // ---------- ป้ายชื่อ ----------
  const people = opts.people.length ? opts.people : [{ id: opts.winnerId, name: '?', avatar: '🙂', color: '#888' }];
  const slotCount = Math.max(MIN_SLOTS, people.length);
  // คนน้อย → วนซ้ำให้ลูกบอลดูเต็ม (เรียงสลับด้วย seed)
  const order: PickPerson[] = [];
  for (let i = 0; i < slotCount; i++) order.push(people[i % people.length]!);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const size = Math.min(1.25, (2.3 * R) / Math.sqrt(slotCount));
  const texCache = new Map<string, THREE.CanvasTexture>();
  const tagGeo = new THREE.PlaneGeometry(size, size);
  const slots: Slot[] = fibonacciSphere(slotCount).map((dir, i) => {
    const person = order[i]!;
    let map = texCache.get(person.id);
    if (!map) texCache.set(person.id, (map = badgeTexture(person)));
    const mat = new THREE.MeshBasicMaterial({ map, transparent: true, color: 0xc8c8d0 });
    const mesh = new THREE.Mesh(tagGeo, mat);
    mesh.position.copy(dir).multiplyScalar(R * 1.02);
    mesh.lookAt(dir.clone().multiplyScalar(R * 3));
    ball.add(mesh);
    return { person, dir, mesh, mat };
  });
  const winnerSlots = slots.filter((s) => s.person.id === opts.winnerId);
  const win = winnerSlots[Math.floor(rand() * winnerSlots.length)] ?? slots[0]!;

  // orientation สุดท้าย: ป้ายผู้ชนะหันหน้ากล้อง (+z) และตั้งตรง
  const qFinal = new THREE.Quaternion().setFromUnitVectors(win.dir, new THREE.Vector3(0, 0, 1));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(win.mesh.quaternion).applyQuaternion(qFinal);
  qFinal.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(up.x, up.y)));

  const axisA = new THREE.Vector3(0.25 + rand() * 0.3, 1, (rand() - 0.5) * 0.4).normalize();
  const axisB = new THREE.Vector3(1, (rand() - 0.5) * 0.3, 0.35).normalize();
  const TURNS_A = Math.PI * 2 * (6 + Math.floor(rand() * 2)) + rand() * Math.PI;
  const TURNS_B = Math.PI * 2 * 1.5 + rand() * Math.PI;
  /** มุมที่เหลือ (ลดลงจนเป็น 0 ตอน SPIN_END) */
  const spinLeft = (t: number) => {
    const p = seg(t, 0, SPIN_END);
    return { a: TURNS_A * (1 - easeOutQuart(p)), b: TURNS_B * Math.pow(1 - p, 3) };
  };

  // ---------- ออร่า + เปลือกเรืองแสง ----------
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: col1, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(R * 5);
  halo.position.z = -0.5;
  root.add(halo);
  const shellMat = new THREE.ShaderMaterial({
    vertexShader: FRESNEL_VERT,
    fragmentShader: FRESNEL_FRAG,
    uniforms: { uColor: { value: col1.clone() }, uPower: { value: 2.6 }, uOpacity: { value: 0.9 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(R * 1.09, 64, 48), shellMat);
  root.add(shell);

  // ---------- วงแหวนโคจร ----------
  const rings = [0, 1, 2].map((i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set((rand() - 0.5) * 1.6, rand() * Math.PI, (rand() - 0.5) * 1.2);
    const spinner = new THREE.Group();
    pivot.add(spinner);
    const radius = R * (1.32 + i * 0.13);
    const color = i % 2 ? col2 : col1;
    spinner.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(radius, 0.014, 8, 180),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      ),
    );
    const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    moon.scale.setScalar(0.55);
    moon.position.x = radius;
    spinner.add(moon);
    root.add(pivot);
    return { pivot, spinner, speed: (1.2 + rand() * 0.8) * (i % 2 ? -1 : 1) };
  });

  // ---------- ฝุ่นดาวหมุนรอบ ----------
  const DUST = 700;
  const dustBase = new Float32Array(DUST * 3); // [radius, angle, height]
  const dustPos = new Float32Array(DUST * 3);
  const dustCol = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustBase[i * 3] = R * (1.35 + rand() * 1.5);
    dustBase[i * 3 + 1] = rand() * Math.PI * 2;
    dustBase[i * 3 + 2] = (rand() - 0.5) * R * 1.4;
    const c = col1.clone().lerp(col2, rand()).lerp(new THREE.Color(0xffffff), rand() * 0.5);
    dustCol.set([c.r, c.g, c.b], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
  const dustMat = new THREE.PointsMaterial({ size: 0.07, map: glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.rotation.x = 0.35;
  root.add(dust);

  // ---------- ดาวพื้นหลัง ----------
  const STARS = 500;
  const starPos = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize().multiplyScalar(30 + rand() * 30);
    starPos.set([v.x, v.y, v.z - 15], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ size: 0.25, map: glow, color: 0xdde4ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(stars);

  // ---------- เป้าเล็งหน้ากล้อง (อยู่นิ่ง ป้ายวิ่งผ่าน) ----------
  const reticle = new THREE.Group();
  const reticleMat = new THREE.MeshBasicMaterial({ color: col1, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  reticle.add(new THREE.Mesh(new THREE.RingGeometry(size * 0.6, size * 0.66, 64), reticleMat));
  for (let k = 0; k < 4; k++) {
    const tri = new THREE.Mesh(new THREE.CircleGeometry(size * 0.09, 3), reticleMat);
    const a = (k * Math.PI) / 2;
    tri.position.set(Math.cos(a) * size * 0.78, Math.sin(a) * size * 0.78, 0);
    tri.rotation.z = a + Math.PI; // ชี้เข้าหาศูนย์กลาง
    reticle.add(tri);
  }
  reticle.position.z = R * 1.12;
  root.add(reticle);

  // ---------- ผู้ชนะ: แสงหลังป้าย + คลื่น + ประกาย ----------
  const winGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(win.person.color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(winGlow);
  const waveMat = new THREE.MeshBasicMaterial({ color: col1, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 96), waveMat);
  root.add(wave);
  const BURST = 320;
  const burstVel = new Float32Array(BURST * 3);
  for (let i = 0; i < BURST; i++) {
    const v = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() * 0.6).normalize().multiplyScalar(2 + rand() * 5);
    burstVel.set([v.x, v.y, v.z], i * 3);
  }
  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURST * 3), 3));
  const burstCol = new Float32Array(BURST * 3);
  for (let i = 0; i < BURST; i++) {
    const c = [col1, col2, new THREE.Color(win.person.color), new THREE.Color(0xffffff)][i % 4]!;
    burstCol.set([c.r, c.g, c.b], i * 3);
  }
  burstGeo.setAttribute('color', new THREE.BufferAttribute(burstCol, 3));
  const burstMat = new THREE.PointsMaterial({ size: 0.14, map: glow, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const burst = new THREE.Points(burstGeo, burstMat);
  root.add(burst);

  // ---------- กล้อง ----------
  const camStart = new THREE.Vector3(0, 1.2, 17);
  const camMid = new THREE.Vector3(0, 0.5, 11.5);
  const camEnd = new THREE.Vector3(0, 0.12, R + 0.6 + size * 4.4);
  const lookMid = new THREE.Vector3(0, 0, 0);
  const lookEnd = new THREE.Vector3(0, -0.02, R);
  const tmpQ = new THREE.Quaternion();
  const qa = new THREE.Quaternion();
  const qb = new THREE.Quaternion();
  const world = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  let front: Slot | null = null;
  let lastTick = -1e9;
  let lastBeat = -1;
  let popped = false;
  let whooshed = false;

  return {
    update(t) {
      const intro = easeOutBack(seg(t, 0, INTRO_END));
      const { a, b } = spinLeft(t);
      // ความเร็วปัจจุบัน (ใช้กับของที่หมุนตาม): ประมาณจากมุมที่เหลือ
      const speed = 1 - easeOutCubic(seg(t, 0, SPIN_END));

      // ---- ลูกบอลหมุน ----
      qa.setFromAxisAngle(axisA, a);
      qb.setFromAxisAngle(axisB, b);
      ball.quaternion.copy(qa).multiply(qb).multiply(qFinal);
      const s = Math.max(0.001, intro);
      ball.scale.setScalar(s);
      shell.scale.setScalar(s);
      ball.position.y = Math.sin(t / 700) * 0.06 * (1 - seg(t, SPIN_END - 600, SPIN_END));

      // ---- ป้ายที่อยู่หน้าสุด = ไฮไลต์ + เสียงติ๊ก ----
      let best: Slot | null = null;
      let bestZ = -Infinity;
      tmpQ.copy(ball.quaternion);
      for (const sl of slots) {
        world.copy(sl.dir).applyQuaternion(tmpQ);
        if (world.z > bestZ) {
          bestZ = world.z;
          best = sl;
        }
      }
      if (best !== front) {
        if (t < SPIN_END && t > 200 && t - lastTick > 55) {
          opts.onEvent('tick');
          lastTick = t;
        }
        front = best;
      }
      const settle = seg(t, SPIN_END - 300, POP_AT);
      const popP = seg(t, POP_AT - 150, POP_AT + 650);
      for (const sl of slots) {
        const isWin = sl === win;
        const isFront = sl === front;
        sl.mat.color.setScalar(isFront ? 1 : 0.78);
        sl.mat.opacity = isWin ? 1 : 1 - 0.65 * settle;
        const pop = isWin ? easeOutBack(popP) : 0;
        sl.mesh.scale.setScalar((isFront && t < SPIN_END ? 1.12 : 1) * (1 + pop * 0.55));
        sl.mesh.position.copy(sl.dir).multiplyScalar(R * 1.02 + pop * 0.55);
      }

      // ---- เปลือก / ออร่า ----
      shellMat.uniforms.uOpacity!.value = 0.75 + 0.35 * speed + 0.4 * Math.max(0, 1 - Math.abs(t - POP_AT) / 500);
      halo.material.opacity = (0.35 + 0.35 * speed) * Math.min(1, s);
      grid.material.opacity = 0.1 + 0.18 * speed;

      // ---- วงแหวน: หมุนตามมุมสะสม + เหลือหมุนช้าๆ หลังจบ ----
      const spinAcc = TURNS_A - a; // สะสมจาก 0 → TURNS_A
      for (const r of rings) {
        r.spinner.rotation.z = (spinAcc * 0.9 + t * 0.0006) * r.speed;
        r.pivot.scale.setScalar(Math.max(0.001, easeOutCubic(seg(t, 150, INTRO_END + 300))));
      }

      // ---- ฝุ่นดาว: วิ่งเข้าหาลูกบอลตอนเปิด แล้วหมุนรอบ ----
      const gather = easeOutCubic(seg(t, 0, INTRO_END + 400));
      for (let i = 0; i < DUST; i++) {
        const rad = dustBase[i * 3]! * (1 + 2.5 * (1 - gather));
        const ang = dustBase[i * 3 + 1]! + (spinAcc * 0.55 + t * 0.0004) * (R * 1.6) / dustBase[i * 3]!;
        dustPos[i * 3] = Math.cos(ang) * rad;
        dustPos[i * 3 + 1] = dustBase[i * 3 + 2]! * (1 + (1 - gather));
        dustPos[i * 3 + 2] = Math.sin(ang) * rad;
      }
      dustGeo.getAttribute('position').needsUpdate = true;
      dustMat.opacity = 0.9 * gather;
      stars.rotation.y = t * 0.00002 + spinAcc * 0.002;

      // ---- เป้าเล็ง ----
      reticle.scale.setScalar(Math.max(0.001, easeOutBack(seg(t, 500, 1100))) * (1 + 0.04 * Math.sin(t / 90) * speed));
      reticleMat.opacity = 0.85 * (1 - seg(t, SPIN_END, POP_AT));

      // ---- ผู้ชนะ ----
      win.mesh.getWorldPosition(tmp);
      winGlow.position.copy(tmp).setZ(tmp.z - 0.05);
      winGlow.scale.setScalar(size * (2.2 + 1.2 * easeOutBack(popP)));
      winGlow.material.opacity = 0.9 * settle;
      const w = seg(t, POP_AT, POP_AT + 900);
      wave.visible = w > 0 && w < 1;
      wave.position.copy(tmp).setZ(tmp.z + 0.02);
      wave.scale.setScalar(size * (0.7 + easeOutCubic(w) * 4.5));
      waveMat.opacity = 0.9 * (1 - w);
      const bp = seg(t, POP_AT, POP_AT + 1500);
      burst.visible = bp > 0 && bp < 1;
      if (burst.visible) {
        const pos = burstGeo.getAttribute('position') as THREE.BufferAttribute;
        const tt = bp * 1.5;
        const drag = 1 - Math.exp(-tt * 2.2);
        for (let i = 0; i < BURST; i++) {
          pos.setXYZ(i, tmp.x + (burstVel[i * 3]! * drag) / 2.2, tmp.y + (burstVel[i * 3 + 1]! * drag) / 2.2 - 0.9 * tt * tt, tmp.z + (burstVel[i * 3 + 2]! * drag) / 2.2);
        }
        pos.needsUpdate = true;
        burstMat.opacity = 1 - bp * bp;
      }

      // ---- เสียง ----
      if (t >= 60 && !whooshed) {
        whooshed = true;
        opts.onEvent('flip');
      }
      const beat = t >= SPIN_END - 1400 && t < SPIN_END ? Math.floor((t - (SPIN_END - 1400)) / 350) : -1;
      if (beat !== lastBeat && beat >= 0) opts.onEvent('drum');
      lastBeat = beat;
      if (t >= POP_AT && !popped) {
        popped = true;
        if (t < ANIM_END) opts.onEvent('pop');
      }

      // ---- กล้อง ----
      const dolly = easeOutCubic(seg(t, 0, INTRO_END + 500));
      camera.position.copy(camStart).lerp(camMid, dolly);
      const orbit = Math.sin(t / 1500) * 1.2 * (1 - seg(t, SPIN_END - 900, SPIN_END));
      camera.position.x += orbit;
      camera.position.y += Math.cos(t / 1900) * 0.4 * (1 - seg(t, SPIN_END - 900, SPIN_END));
      // สั่นกล้องนิดๆ ตอนหมุนเร็ว
      const shake = 0.05 * speed * speed;
      camera.position.x += Math.sin(t * 0.09) * shake;
      camera.position.y += Math.cos(t * 0.13) * shake;
      const push = easeInOut(seg(t, SPIN_END - 500, POP_AT + 500));
      camera.position.lerp(camEnd, push);
      camera.lookAt(tmp.copy(lookMid).lerp(lookEnd, push));
      camera.fov = 40 + 8 * speed * (1 - push);
      camera.updateProjectionMatrix();
    },
    dispose() {
      glow.dispose();
      for (const tex of texCache.values()) tex.dispose();
    },
  };
}
