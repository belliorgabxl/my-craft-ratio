import { useEffect, useMemo, useRef, useState } from 'react';
import { ELEMENT_COLORS, ELEMENT_TEXT_MAX, SHAPES, TEXT_KEY, cleanElementText, elementInk, shapeHasText } from '@retro/shared';
import { placeImages, viewCenterPoint } from '../board/placeImages.ts';
import { shapeDataUrl } from '../lib/shapes.ts';
import { recentStickers, stickerUrl, useStickerPacks, type StickerDef } from '../lib/stickers.ts';
import { useRoom } from '../room/RoomProvider.tsx';
import { selectIsHost, selectPhase, useRoomStore } from '../room/store.ts';
import { setUi, toast, useUi } from '../room/ui.ts';

const CREATE_TAB = 'create';

export function StickerTray() {
  const open = useUi((s) => s.trayOpen);
  const stampKey = useUi((s) => s.stampKey);
  const packs = useStickerPacks();
  const [tab, setTab] = useState<string>('recent');
  const [q, setQ] = useState('');
  const isHost = useRoomStore(selectIsHost);
  const writing = useRoomStore((s) => selectPhase(s) === 'writing');
  const enabled = useRoomStore((s) => s.room?.settings.stickersEnabled ?? true);
  const themePacks = useRoomStore((s) => s.room?.theme);

  const ordered = useMemo(() => {
    if (!packs) return [];
    // ธีมส่งท้ายปี/คริสต์มาส: แพ็กส่งท้ายปีขึ้นก่อน
    const first = themePacks === 'year-end' || themePacks === 'christmas' ? 'yearend' : themePacks === 'songkran' ? 'thai' : 'retro';
    return [...packs].sort((a, b) => (a.id === first ? -1 : b.id === first ? 1 : 0));
  }, [packs, themePacks]);

  const all = useMemo(() => new Map(ordered.flatMap((p) => p.stickers.map((s) => [s.key, s] as const))), [ordered]);

  const list: StickerDef[] = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle) return [...all.values()].filter((s) => s.key.includes(needle) || s.tags.some((t) => t.toLowerCase().includes(needle)));
    if (tab === 'recent') {
      const recent = recentStickers().map((k) => all.get(k)).filter((s): s is StickerDef => !!s);
      return recent.length ? recent : (ordered[0]?.stickers ?? []);
    }
    return ordered.find((p) => p.id === tab)?.stickers ?? [];
  }, [q, tab, all, ordered]);

  if (!open) return null;
  const blocked = !writing ? '🔒 บอร์ดล็อกอยู่  แปะสติ๊กเกอร์ไม่ได้' : !enabled && !isHost ? 'host ปิดการแปะสติ๊กเกอร์ไว้' : null;
  const creating = tab === CREATE_TAB && !q;

  return (
    <div className="tray" onPointerDown={(e) => e.stopPropagation()}>
      <div className="tray-head">
        <strong className="tray-title">😀 สติ๊กเกอร์</strong>
        <input className="tray-search" placeholder="🔍 ค้นหา เช่น แมว, fire, ขอบคุณ" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="icon-btn" onClick={() => setUi({ trayOpen: false, stampKey: null, stampExtra: null })} aria-label="ปิด" title="ปิด (Esc)">
          ✕
        </button>
      </div>
      <TabStrip active={q ? '' : tab}>
        <button className={`tray-tab ${tab === 'recent' && !q ? 'on' : ''}`} data-tab="recent" onClick={() => (setTab('recent'), setQ(''))}>
          🕘 ล่าสุด
        </button>
        <button className={`tray-tab create ${creating ? 'on' : ''}`} data-tab={CREATE_TAB} onClick={() => (setTab(CREATE_TAB), setQ(''))} data-testid="tray-create">
          ✏️ สร้างเอง
        </button>
        {ordered.map((p) => (
          <button key={p.id} className={`tray-tab ${tab === p.id && !q ? 'on' : ''}`} data-tab={p.id} onClick={() => (setTab(p.id), setQ(''))}>
            {p.icon.endsWith('.svg') && <img src={`/stickers/${p.icon}`} alt="" width={16} height={16} />}
            {p.name}
          </button>
        ))}
      </TabStrip>
      {blocked ? (
        <div className="tray-blocked">{blocked}</div>
      ) : creating ? (
        <Composer />
      ) : (
        <div className="tray-grid">
          {!packs && <span className="muted">กำลังโหลด…</span>}
          {list.map((s) => {
            const url = stickerUrl(s);
            return (
              <button
                key={s.key}
                className={`tray-item ${stampKey === s.key ? 'on' : ''}`}
                title={s.tags.join(', ')}
                onClick={() => setUi({ stampKey: stampKey === s.key ? null : s.key, stampExtra: null, selected: null })}
              >
                {url ? <img src={url} alt={s.tags[0]} loading="lazy" width={44} height={44} /> : <span className="label-sticker small" style={{ background: s.color }}>{s.label}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="tray-foot muted small">
        {stampKey ? 'โหมดแปะ: คลิกบนบอร์ดได้เรื่อยๆ  Esc เพื่อเลิก' : creating ? 'ลากไฟล์รูปมาวางบนบอร์ด หรือกด Ctrl+V เพื่อวางรูปได้เลย' : 'เลือกสติ๊กเกอร์ แล้วคลิกบนบอร์ดเพื่อแปะ'}  Stickers: Microsoft Fluent Emoji (MIT)
      </div>
    </div>
  );
}

/** แถบแท็บเลื่อนซ้าย-ขวาได้ (ปุ่ม ‹ ›, ล้อเมาส์, ลากบนทัชแพด)  ไม่ล้นออกนอกถาด */
function TabStrip({ active, children }: { active: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = () => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 2, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 });
  };

  useEffect(() => {
    const el = ref.current!;
    measure();
    // ล้อเมาส์แนวตั้ง  เลื่อนแท็บแนวนอน
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
    };
  }, []);

  // แท็บที่เลือกอยู่ต้องเห็นเสมอ
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-tab="${active}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [active]);

  const page = (dir: number) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: 'smooth' });

  return (
    <div className="tray-tabs-wrap">
      <button className="tray-arrow" onClick={() => page(-1)} disabled={!edges.left} aria-label="แท็บก่อนหน้า">
        ‹
      </button>
      <div ref={ref} className={`tray-tabs ${edges.left ? 'fade-l' : ''} ${edges.right ? 'fade-r' : ''}`} onScroll={measure}>
        {children}
      </div>
      <button className="tray-arrow" onClick={() => page(1)} disabled={!edges.right} aria-label="แท็บถัดไป">
        ›
      </button>
    </div>
  );
}

/** สร้างป้ายข้อความ / รูปทรง / อัปโหลดรูป */
function Composer() {
  const api = useRoom();
  const stampKey = useUi((s) => s.stampKey);
  const stampExtra = useUi((s) => s.stampExtra);
  const [text, setText] = useState(() => localStorage.getItem('retro:elementText') ?? '');
  const [color, setColor] = useState<string>(() => localStorage.getItem('retro:elementColor') ?? ELEMENT_COLORS[0]);
  const fileRef = useRef<HTMLInputElement>(null);
  const clean = cleanElementText(text);

  /** เลือกชิ้นงานเข้าโหมดแปะ (หรือกดซ้ำเพื่อเลิก) */
  const pick = (key: string) => {
    if (key === TEXT_KEY && !clean) return toast('พิมพ์ข้อความของป้ายก่อนนะ');
    const same = stampKey === key && stampExtra?.color === color && (stampExtra?.text ?? '') === (key === TEXT_KEY || shapeHasText(key) ? clean : '');
    setUi(same ? { stampKey: null, stampExtra: null } : { stampKey: key, stampExtra: { color, ...(clean ? { text: clean } : {}) }, selected: null });
  };

  const update = (nextText: string, nextColor: string) => {
    setText(nextText);
    setColor(nextColor);
    localStorage.setItem('retro:elementText', nextText);
    localStorage.setItem('retro:elementColor', nextColor);
    // อยู่ในโหมดแปะชิ้นงานที่สร้างเองอยู่  อัปเดตตามทันที
    const k = stampKey;
    if (k && (k === TEXT_KEY || k.startsWith('shape/'))) {
      const t = cleanElementText(nextText);
      if (k === TEXT_KEY && !t) setUi({ stampKey: null, stampExtra: null });
      else setUi({ stampExtra: { color: nextColor, ...(t ? { text: t } : {}) } });
    }
  };

  return (
    <div className="composer">
      <div className="composer-row">
        <input
          className="composer-text"
          placeholder="พิมพ์ข้อความ… (ใช้กับป้ายและบับเบิล)"
          value={text}
          maxLength={ELEMENT_TEXT_MAX}
          onChange={(e) => update(e.target.value, color)}
          onKeyDown={(e) => e.key === 'Enter' && pick(TEXT_KEY)}
          data-testid="composer-text"
        />
        <div className="composer-colors">
          {ELEMENT_COLORS.map((c) => (
            <button key={c} className={`el-color ${c === color ? 'on' : ''}`} style={{ background: c }} aria-label={`สี ${c}`} onClick={() => update(text, c)} />
          ))}
        </div>
      </div>
      <div className="composer-grid">
        <button
          className={`tray-item wide ${stampKey === TEXT_KEY ? 'on' : ''}`}
          title="ป้ายข้อความ"
          onClick={() => pick(TEXT_KEY)}
          data-testid="composer-label"
        >
          <span className={`label-sticker small custom${elementInk(color) === '#FFFFFF' ? ' ink-light' : ''}`} style={{ background: color, color: elementInk(color) }}>
            {clean || 'ป้ายข้อความ'}
          </span>
        </button>
        {SHAPES.map((s) => (
          <button key={s.key} className={`tray-item ${stampKey === s.key ? 'on' : ''}`} title={s.name} onClick={() => pick(s.key)}>
            <img src={shapeDataUrl(s.key, color)!} alt={s.name} width={44} height={44} style={{ objectFit: 'contain' }} />
          </button>
        ))}
        <button className="tray-item wide upload" title="อัปโหลดรูปจากเครื่อง" onClick={() => fileRef.current?.click()} data-testid="composer-upload">
          🖼️ อัปโหลดรูป
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          multiple
          hidden
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) void placeImages(api, files, viewCenterPoint());
          }}
          data-testid="image-input"
        />
      </div>
    </div>
  );
}
