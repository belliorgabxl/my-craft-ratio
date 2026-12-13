import type { ReactNode } from 'react';
import type { PuzzleId } from '@retro/shared';

/** ไอคอนเส้นของหน้าเกม (stroke = currentColor) — ไม่พึ่งไลบรารี */
type P = { size?: number; className?: string };

const svg = (size: number, className: string | undefined, children: ReactNode) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden
  >
    {children}
  </svg>
);

export const IconSafe = ({ size = 24, className }: P) =>
  svg(
    size,
    className,
    <>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 8.5v1.2M12 14.3v1.2M8.5 12h1.2M14.3 12h1.2M6 20v1.5M18 20v1.5" />
    </>,
  );

export const IconLights = ({ size = 24, className }: P) =>
  svg(
    size,
    className,
    <>
      {[5, 12, 19].map((x) => [5, 12, 19].map((y) => <circle key={`${x}${y}`} cx={x} cy={y} r={x === 12 || y === 12 ? 2.4 : 1.6} />))}
    </>,
  );

export const IconPipes = ({ size = 24, className }: P) =>
  svg(
    size,
    className,
    <>
      <path d="M2 7h7a3 3 0 0 1 3 3v4a3 3 0 0 0 3 3h7" />
      <path d="M2 4v6M22 14v6" />
    </>,
  );

export const PUZZLE_ICON: Record<PuzzleId, (p: P) => ReactNode> = { safe: IconSafe, lights: IconLights, pipes: IconPipes };

export const IconRoom = ({ size = 24, className }: P) =>
  svg(
    size,
    className,
    <>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <path d="M17 13.5v7M13.5 17h7" />
    </>,
  );

export const IconHint = ({ size = 16, className }: P) =>
  svg(
    size,
    className,
    <>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.6 10.8c.4.3.6.8.6 1.2v.5h6V15c0-.4.2-.9.6-1.2A6 6 0 0 0 12 3Z" />
    </>,
  );

export const IconReset = ({ size = 16, className }: P) =>
  svg(
    size,
    className,
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </>,
  );

export const IconSwap = ({ size = 16, className }: P) =>
  svg(
    size,
    className,
    <>
      <path d="M4 8h14l-3-3M20 16H6l3 3" />
    </>,
  );

export const IconClose = ({ size = 16, className }: P) => svg(size, className, <path d="M6 6l12 12M18 6 6 18" />);

export const IconMinus = ({ size = 16, className }: P) => svg(size, className, <path d="M5 12h14" />);

export const IconUp = ({ size = 16, className }: P) => svg(size, className, <path d="m6 15 6-6 6 6" />);

export const IconDown = ({ size = 16, className }: P) => svg(size, className, <path d="m6 9 6 6 6-6" />);

export const IconArrow = ({ size = 16, className }: P) => svg(size, className, <path d="M5 12h14M13 6l6 6-6 6" />);

export const IconCheck = ({ size = 16, className }: P) => svg(size, className, <path d="m5 12.5 4.5 4.5L19 7.5" />);
