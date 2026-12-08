import { useMemo, useState } from 'react';
import { recentStickers, stickerUrl, useStickerPacks, type StickerDef } from '../lib/stickers.ts';
import { selectIsHost, selectPhase, useRoomStore } from '../room/store.ts';
import { setUi, useUi } from '../room/ui.ts';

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
  const blocked = !writing ? '🔒 บอร์ดล็อกอยู่ — แปะสติ๊กเกอร์ไม่ได้' : !enabled && !isHost ? 'host ปิดการแปะสติ๊กเกอร์ไว้' : null;

  return (
    <div className="tray" onPointerDown={(e) => e.stopPropagation()}>
      <div className="tray-head">
        <div className="tray-tabs">
          <button className={`tray-tab ${tab === 'recent' && !q ? 'on' : ''}`} onClick={() => (setTab('recent'), setQ(''))}>
            🕘 ล่าสุด
          </button>
          {ordered.map((p) => (
            <button key={p.id} className={`tray-tab ${tab === p.id && !q ? 'on' : ''}`} onClick={() => (setTab(p.id), setQ(''))}>
              {p.name}
            </button>
          ))}
        </div>
        <input className="tray-search" placeholder="🔍 ค้นหา" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="icon-btn" onClick={() => setUi({ trayOpen: false, stampKey: null })} aria-label="ปิด">
          ✕
        </button>
      </div>
      {blocked ? (
        <div className="tray-blocked">{blocked}</div>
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
                onClick={() => setUi({ stampKey: stampKey === s.key ? null : s.key, selected: null })}
              >
                {url ? <img src={url} alt={s.tags[0]} loading="lazy" width={44} height={44} /> : <span className="label-sticker small" style={{ background: s.color }}>{s.label}</span>}
              </button>
            );
          })}
        </div>
      )}
      <div className="tray-foot muted small">
        {stampKey ? 'โหมดแปะ: คลิกบนบอร์ดได้เรื่อยๆ · Esc เพื่อเลิก' : 'เลือกสติ๊กเกอร์ แล้วคลิกบนบอร์ดเพื่อแปะ'} · Stickers: Microsoft Fluent Emoji (MIT)
      </div>
    </div>
  );
}
