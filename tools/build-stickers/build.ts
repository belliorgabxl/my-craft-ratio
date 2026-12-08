/**
 * ดาวน์โหลดสติ๊กเกอร์จาก Microsoft Fluent Emoji (MIT) แล้วสร้าง manifest.json
 *   node tools/build-stickers/build.ts
 */
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PACKS } from './packs.ts';

const OUT = join(import.meta.dirname, '../../apps/web/public/stickers');
const RAW = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets';

/** ชื่อไฟล์ใน repo ไม่สม่ำเสมอ — ลองหลายแบบ */
const fileSlugs = (name: string) => {
  const lower = name.toLowerCase();
  return [
    ...new Set([
      lower.replace(/’/g, '').replace(/[^a-z0-9]+/g, '_'),
      lower.replace(/’/g, '').replace(/[^a-z0-9-]+/g, '_'),
      lower.replace(/’/g, '_').replace(/[^a-z0-9-]+/g, '_'),
    ]),
  ].map((x) => x.replace(/^_|_$/g, ''));
};

async function fetchSvg(name: string): Promise<string | null> {
  const dir = encodeURIComponent(name);
  const paths = fileSlugs(name).flatMap((b) => [`${dir}/Flat/${b}_flat.svg`, `${dir}/Default/Flat/${b}_flat_default.svg`]);
  for (const path of paths) {
    const res = await fetch(`${RAW}/${path}`);
    if (res.ok) {
      const text = await res.text();
      if (text.trimStart().startsWith('<svg')) return text;
    }
  }
  return null;
}

const exists = (p: string) => stat(p).then(() => true, () => false);

const manifest = { credit: 'Microsoft Fluent Emoji (MIT) — https://github.com/microsoft/fluentui-emoji', packs: [] as unknown[] };
const missing: string[] = [];

for (const pack of PACKS) {
  await mkdir(join(OUT, pack.id), { recursive: true });
  const stickers: unknown[] = [];
  await Promise.all(
    pack.fluent.map(async ([slug, name, tags], i) => {
      const file = `${pack.id}/${slug}.svg`;
      const path = join(OUT, file);
      if (!(await exists(path))) {
        const svg = await fetchSvg(name);
        if (!svg) return missing.push(`${pack.id}/${slug} (${name})`);
        await writeFile(path, svg.replace(/>\s+</g, '><'));
      }
      stickers[i] = { key: `${pack.id}/${slug}`, file, tags: tags.split(' ') };
    }),
  );
  for (const [slug, text, color] of pack.labels ?? []) stickers.push({ key: `label/${slug}`, label: text, color, tags: [text] });
  manifest.packs.push({
    id: pack.id,
    name: pack.name,
    icon: pack.icon.includes('/') ? pack.icon : `${pack.id}/${pack.icon}.svg`,
    credit: pack.fluent.length ? 'Microsoft Fluent Emoji (MIT)' : 'Retro Room',
    stickers: stickers.filter(Boolean),
  });
}

await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`manifest: ${manifest.packs.length} แพ็ก`);
if (missing.length) console.log('ไม่พบ:', missing.join(', '));
