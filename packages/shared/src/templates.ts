import type { TemplateId } from './types.ts';

export interface TemplateColumn {
  title: string;
  emoji: string;
  /** สีพื้นหลังโซนแบบจางๆ */
  tint: string;
}
export interface Template {
  id: TemplateId;
  name: string;
  columns: TemplateColumn[];
}

export const TEMPLATES: Template[] = [
  {
    id: 'year-end',
    name: 'ส่งท้ายปี',
    columns: [
      { title: 'ภูมิใจที่สุดปีนี้', emoji: '🏆', tint: '#FFE8A3' },
      { title: 'บทเรียน', emoji: '📚', tint: '#CDEBFF' },
      { title: 'อยากขอบคุณใคร', emoji: '🙏', tint: '#FFD6E0' },
      { title: 'ปีหน้าอยากให้…', emoji: '🎯', tint: '#D7F9D0' },
    ],
  },
  {
    id: 'went-well',
    name: 'Went well / To improve / Action items',
    columns: [
      { title: 'Went well', emoji: '😊', tint: '#D7F9D0' },
      { title: 'To improve', emoji: '🔧', tint: '#FFE2C2' },
      { title: 'Action items', emoji: '✅', tint: '#CDEBFF' },
    ],
  },
  {
    id: 'start-stop-continue',
    name: 'Start / Stop / Continue',
    columns: [
      { title: 'Start', emoji: '🚀', tint: '#D7F9D0' },
      { title: 'Stop', emoji: '🛑', tint: '#FFD6E0' },
      { title: 'Continue', emoji: '🔁', tint: '#CDEBFF' },
    ],
  },
  {
    id: 'mad-sad-glad',
    name: 'Mad / Sad / Glad',
    columns: [
      { title: 'Mad', emoji: '😠', tint: '#FFD6D6' },
      { title: 'Sad', emoji: '😢', tint: '#CDEBFF' },
      { title: 'Glad', emoji: '😄', tint: '#FFF3B0' },
    ],
  },
  {
    id: '4ls',
    name: '4Ls',
    columns: [
      { title: 'Liked', emoji: '❤️', tint: '#FFD6E0' },
      { title: 'Learned', emoji: '💡', tint: '#FFF3B0' },
      { title: 'Lacked', emoji: '🕳️', tint: '#E5D9FF' },
      { title: 'Longed for', emoji: '🌠', tint: '#CDEBFF' },
    ],
  },
  { id: 'blank', name: 'บอร์ดเปล่า', columns: [] },
];

export const TEMPLATE_IDS = TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
export const getTemplate = (id: TemplateId): Template => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[TEMPLATES.length - 1]!;
