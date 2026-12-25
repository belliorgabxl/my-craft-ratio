import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AD, hideAd, isAdHidden, type Ad } from './ad.ts';

/** เว้นจังหวะให้เห็นบอร์ดก่อน แล้วค่อยเด้ง */
const OPEN_DELAY_MS = 800;

/**
 * โฆษณาหลังเข้าห้อง: เด้งครั้งเดียวต่อการเข้าห้องหนึ่งครั้ง
 * ready = ห้องโหลดเสร็จและไม่มีอะไรเต็มจออยู่ (เกม / สุ่มคนพูด)
 */
export function AdPopup({ ready }: { ready: boolean }) {
  const [phase, setPhase] = useState<'waiting' | 'open' | 'done'>(() => (AD && !isAdHidden(AD.id) ? 'waiting' : 'done'));

  useEffect(() => {
    if (!AD || !ready || phase !== 'waiting') return;
    let cancelled = false;
    // รอรูปโหลดเสร็จก่อนเปิด  รูปเสียก็ไม่ต้องเด้งกรอบเปล่า
    const img = new Image();
    img.src = AD.image;
    const timer = setTimeout(() => {
      img.decode().then(
        () => !cancelled && setPhase('open'),
        () => !cancelled && setPhase('done'),
      );
    }, OPEN_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ready, phase]);

  if (!AD || phase !== 'open') return null;
  return <AdDialog ad={AD} onClose={() => setPhase('done')} />;
}

function AdDialog({ ad, onClose }: { ad: Ad; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [dontShow, setDontShow] = useState(false);

  // <dialog> ของเบราว์เซอร์จัดการ focus trap, Esc และชั้นบนสุดให้
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    el.focus();
  }, []);

  const close = () => ref.current?.close();
  const image = <img src={ad.image} alt={ad.alt} />;

  return (
    <dialog
      ref={ref}
      className="ad"
      tabIndex={-1}
      aria-labelledby="ad-title"
      data-testid="ad-popup"
      onClose={() => {
        if (dontShow) hideAd(ad.id);
        onClose();
      }}
      // เนื้อหาคลุมเต็มกรอบ  คลิกที่ตัว dialog เองจึงแปลว่าคลิกฉากหลัง
      onClick={(e) => e.target === e.currentTarget && close()}
      // ไม่ให้ปุ่มลัดของบอร์ด (N, S, /, Space, Delete) ทำงานอยู่ข้างหลัง
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
    >
      <div className="ad-body">
        <div className="ad-media">
          {ad.link ? (
            <a href={ad.link.url} target="_blank" rel="noopener noreferrer sponsored" tabIndex={-1}>
              {image}
            </a>
          ) : (
            image
          )}
          <button className="ad-close" onClick={close} aria-label="ปิดโฆษณา" data-testid="ad-close">
            <X size={20} />
          </button>
        </div>
        <div className="ad-info">
          <div className="ad-copy">
            <span className="ad-tag">โฆษณา</span>
            <h2 id="ad-title">{ad.title}</h2>
            {ad.text && <p>{ad.text}</p>}
          </div>
          {ad.link && (
            <a className="btn primary ad-cta" href={ad.link.url} target="_blank" rel="noopener noreferrer sponsored">
              {ad.link.label}
            </a>
          )}
        </div>
        <div className="ad-foot">
          <label>
            <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} data-testid="ad-dont-show" />
            ไม่ต้องแสดงโฆษณานี้อีก
          </label>
          <button className="btn small" onClick={close}>
            ปิด
          </button>
        </div>
      </div>
    </dialog>
  );
}
