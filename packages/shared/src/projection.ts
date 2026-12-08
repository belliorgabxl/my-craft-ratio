import type { Note, NoteView, Phase, Progress, Sticker, StickerView } from './types.ts';

export interface Viewer {
  userId: string;
  phase: Phase;
  anonymous: boolean;
}

/**
 * ตัวกรองโน๊ตต่อคน — ทางเดียวที่โน๊ตออกจาก server (BRIEF §4.5)
 * โน๊ต private ของคนอื่น → ไม่มี text, ไม่มีความยาว, ไม่มี votes
 */
export function projectNote(n: Note, v: Viewer): NoteView {
  const mine = n.authorId === v.userId;
  const base = {
    id: n.id,
    x: n.x,
    y: n.y,
    z: n.z,
    color: n.color,
    mine,
    ...(v.anonymous ? {} : { authorId: n.authorId }),
  };
  if (n.visibility === 'private' && !mine && v.phase === 'writing') return { ...base, hidden: true };
  let votes = 0;
  for (const k in n.votes) votes += n.votes[k]!;
  return { ...base, hidden: false, text: n.text, visibility: n.visibility, votes, myVotes: n.votes[v.userId] ?? 0 };
}

export function projectSticker(s: Sticker, v: Viewer): StickerView {
  const { ownerId, ...rest } = s;
  return { ...rest, mine: ownerId === v.userId, ...(v.anonymous ? {} : { ownerId }) };
}

export function computeProgress(notes: Iterable<Note>): Progress {
  let count = 0;
  const writers = new Set<string>();
  for (const n of notes) {
    count++;
    writers.add(n.authorId);
  }
  return { notes: count, writers: [...writers] };
}
