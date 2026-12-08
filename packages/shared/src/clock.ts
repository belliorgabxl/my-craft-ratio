export interface ClockSample {
  /** เวลาเครื่อง client ตอนส่ง ping */
  t0: number;
  /** เวลาเครื่อง client ตอนได้ pong */
  t1: number;
  serverNow: number;
}

/** offset = serverNow - (t0 + rtt/2) โดยเลือก sample ที่ RTT ต่ำสุด (BRIEF §7.4) */
export function computeClockOffset(samples: readonly ClockSample[]): { offset: number; rtt: number } {
  let best: ClockSample | undefined;
  for (const s of samples) if (!best || s.t1 - s.t0 < best.t1 - best.t0) best = s;
  if (!best) return { offset: 0, rtt: 0 };
  const rtt = best.t1 - best.t0;
  return { offset: best.serverNow - (best.t0 + rtt / 2), rtt };
}
