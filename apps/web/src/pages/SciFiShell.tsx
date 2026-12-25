import { useRef, type ReactNode } from 'react';

/** โน๊ตที่ลอยหมุนเป็นวงแหวน 3D ในหน้าแรก / หน้าเข้าห้อง (ตกแต่งล้วน) */
const RING_NOTES = [
  { text: 'อยากได้ PM ว้อย', color: '#A6BFF7' },
  { text: 'ขับเคลื่อนด้วยเงิน', color: '#FFB0CB' },
  { text: 'ประชุมน้อยๆ', color: '#C9EE7C' },
  { text: 'เดี๋ยวพี่ assign card ให้', color: '#FFD43B' },
  { text: 'Motor is coming.', color: '#C7B2F7' },
  { text: 'บูดเลยครับ', color: '#FF9F7A' },
];

/**
 * โครงหน้าแบบไซไฟ: พื้นหลังอวกาศ + พื้นตาราง 3D + ชื่อแอป + วงแหวนโน๊ต 3D ทางซ้าย
 * children = แผงทางขวา (ฟอร์ม)
 */
export function SciFiShell({ children, hero }: { children: ReactNode; hero?: ReactNode }) {
  const sceneRef = useRef<HTMLDivElement>(null);

  // เอียงฉาก 3D ตามตำแหน่งเมาส์ (parallax) — ตั้งเป็น CSS variable ไม่ผ่าน React
  const onPointerMove = (e: React.PointerEvent) => {
    const el = sceneRef.current;
    if (!el || e.pointerType !== 'mouse') return;
    const x = e.clientX / window.innerWidth - 0.5;
    const y = e.clientY / window.innerHeight - 0.5;
    el.style.setProperty('--tilt-x', `${(-y * 10).toFixed(2)}deg`);
    el.style.setProperty('--tilt-y', `${(x * 14).toFixed(2)}deg`);
  };

  return (
    <div className="hx" onPointerMove={onPointerMove}>
      <div className="hx-bg" aria-hidden>
        <div className="hx-stars" />
        <div className="hx-stars far" />
        <div className="hx-horizon" />
        <div className="hx-floor">
          <div className="hx-grid" />
        </div>
      </div>

      <main className="hx-wrap">
        <section className="hx-hero">
          <p className="hx-welcome">
            Welcom to <span>Gabel</span>
          </p>

          <h1 className="hx-title">
            Retro <span>Room</span>
          </h1>

          <div className="hx-scene" ref={sceneRef}>
            <div className="hx-tilt">
              <div className="hx-core" />
              <div className="hx-ring">
                {RING_NOTES.map((n, i) => (
                  <div key={i} className="hx-note" style={{ background: n.color, ['--i' as string]: i }}>
                    <span>{n.text}</span>
                    <i />
                  </div>
                ))}
              </div>
              <div className="hx-orbit" />
            </div>
          </div>

          {hero}
        </section>

        {children}
      </main>
    </div>
  );
}
