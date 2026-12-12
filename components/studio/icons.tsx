import type { ReactNode } from "react";

// Small line drawings, so an option can be recognised before it is read.
const post = "M24 30V11M20 11h8v-3h-8z";
const bars = (xs: number[], from = 4, to = 28) => xs.map((x) => `M${x} ${from}V${to}`).join("");
const dots = (filled: boolean[]) =>
  filled.map((on, i) => <circle key={i} cx={12 + i * 12} cy={16} r={4.5} fill={on ? "currentColor" : "none"} />);

const drawings = {
  drive: <path d="M4 6v22M44 6v22M7 14c5-5.5 10-8 16.5-8M24.5 6C31 6 36 8.500 41 14M7 14v12h16.5V6M24.5 6v20H41V14M12.500 26V9.200M18 26V6.700M30 26V6.700M35.500 26V9.200" />,
  walk: <path d="M14 4v25M34 4v25M17 12c3.500-5 10.500-5 14 0v15H17zM21.650 27V8.600M26.350 27V8.600M28.500 19h1" />,
  fence: <path d="M3 8v20M17 8v20M31 8v20M45 8v20M3 12h42M3 24h42M7.670 12v12M12.330 12v12M21.670 12v12M26.330 12v12M35.670 12v12M40.330 12v12" />,
  set: <path d="M2 11v17M11 8v20M22 8v20M46 8v20M2 15h9M2 24h9M6.500 15v9M13.500 14h6v12h-6zM25 13c5-6 13-6 18 0v13H25zM34 8.500V26M29.500 26V9.450M38.500 26V9.450" />,
  swing: <path d="M5 6v22M43 6v22M5 9l13 5v14L5 24M43 9l-13 5v14l13-4M11.500 11.500V26M36.500 11.500V26" />,
  slide: <path d="M6 11h24v15H6zM12 11v15M18 11v15M24 11v15M3 29h42M25 5h17M37 1.500 42.500 5 37 8.500" />,
  slideLeft: <path d="M18 11h24v15H18zM24 11v15M30 11v15M36 11v15M3 29h42M6 5h17M11 1.500 5.500 5 11 8.500" />,
  left: <path d="M10 3v27M13 7h22v20H13zM7 11h9M7 23h9M30.500 17h2M20.330 7v20M27.670 7v20" />,
  right: <path d="M38 3v27M13 7h22v20H13zM32 11h9M32 23h9M15.500 17h2M20.330 7v20M27.670 7v20" />,
  ground: <path d={`M3 28h42M8 9v19M40 9v19M8 12h32M8 24h32${bars([16, 24, 32], 12, 24)}`} />,
  wall: <path d={`M3 29h42M6 29v-9h36v9M9 6v14M39 6v14M9 9h30M9 17h30${bars([16.5, 24, 31.5], 9, 17)}M18 20v4.500M30 20v4.500M6 24.500h36`} />,
  arch: <path d={`M8 28V14C14 5 34 5 40 14v14zM16 28V8.450M24 28V7.250M32 28V8.450`} />,
  flat: <path d={`M8 28V8h32v20z${bars([16, 24, 32], 8, 28)}`} />,
  dip: <path d="M8 28V7c6 10 26 10 32 0v21zM16 28V13.200M24 28V14.500M32 28V13.200" />,
  spear: <path d="M24 30V13M24 2.500l-4.500 7 4.500 4 4.500-4zM19 17h10" />,
  ball: <><circle cx="24" cy="8" r="5.500" /><path d="M24 30V13.500M19 17h10" /></>,
  plain: <path d="M24 30V8M20 8h8" />,
  scroll: <path d="M24 2v28M21.500 14.500h5v3h-5zM24 16c0-12-13-15-13-6 0 6 8 6 8 1 0-3-4-3-4 0M24 16c0-12 13-15 13-6 0 6-8 6-8 1 0-3 4-3 4 0M24 16c0 12-13 15-13 6 0-6 8-6 8-1 0 3-4 3-4 0M24 16c0 12 13 15 13 6 0-6-8-6-8-1 0 3 4 3 4 0" />,
  ring: <><circle cx="24" cy="16" r="12" /><circle cx="24" cy="16" r="5.500" /></>,
  diamond: <path d="M24 2.500 34.500 16 24 29.500 13.500 16z" />,
  empty: <path d={bars([13, 20, 28, 35], 5, 27)} />,
  all: <>{dots([true, true, true])}</>,
  middle: <>{dots([false, true, false])}</>,
  alternate: <>{dots([true, false, true])}</>,
  standard: <path d="M19 5h10v22H19z" fill="currentColor" />,
  square: <path d="M16 8h16v16H16z" fill="currentColor" />,
  round: <circle cx="24" cy="16" r="9" fill="currentColor" />,
  hex: <path d="M18.500 6.500h11L35 16l-5.500 9.500h-11L13 16z" fill="currentColor" />,
  band: <path d="M12 13h24v6H12z" fill="currentColor" />,
  slim: <path d={bars([14, 24, 34])} strokeWidth="1.500" />,
  medium: <path d={bars([14, 24, 34])} strokeWidth="3.500" />,
  heavy: <path d={bars([14, 24, 34])} strokeWidth="6.500" />,
  open: <path d={bars([12, 24, 36])} />,
  regular: <path d={bars([10, 17, 24, 31, 38])} />,
  dense: <path d={bars([9, 14, 19, 24, 29, 34, 39])} />,
  vertical: <path d={`M8 4h32v24H8z${bars([16, 24, 32])}`} />,
  horizontal: <path d="M8 4h32v24H8zM8 10h32M8 16h32M8 22h32" />,
  closed: <path d="M9 4h30v5.750H9zM9 10.250h30v5.750H9zM9 16.500h30v5.750H9zM9 22.750h30v5.750H9z" />,
  narrow: <path d="M9 4h30v4.250H9zM9 10.750h30v4.250H9zM9 17.500h30v4.250H9zM9 24.250h30v4.250H9z" />,
  wide: <path d="M9 4h30v4H9zM9 14h30v4H9zM9 24h30v4H9z" />,
  see: <path d={`M8 5h32v22H8z${bars([16, 24, 32], 5, 27)}`} />,
  solid: <><path d="M8 18h32v9H8z" fill="currentColor" /><path d={`M8 5h32v22H8z${bars([16, 24, 32], 5, 18)}`} /></>,
  capFlat: <path d={`${post}M17 8V4.500h14V8z`} />,
  capPoint: <path d={`${post}M18 8l6-5.500 6 5.500z`} />,
  capBall: <><path d={post} /><circle cx="24" cy="4.500" r="3.500" /></>,
} satisfies Record<string, ReactNode>;

export type Drawing = keyof typeof drawings;

export function Icon({ name }: { name: Drawing }) {
  return (
    <svg className="icon" viewBox="0 0 48 32" aria-hidden="true">
      {drawings[name]}
    </svg>
  );
}

const tools = {
  undo: "M9 6 4 11l5 5M4 11h10.500a5.500 5.500 0 0 1 0 11H11",
  redo: "m15 6 5 5-5 5M20 11H9.500a5.500 5.500 0 0 0 0 11H13",
  ruler: "M3 8h18v8H3zM7 8v3.500M11 8v5M15 8v3.500M19 8v5",
  moon: "M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  close: "M6 6l12 12M18 6 6 18",
  previous: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  save: "M12 3v12M7 10l5 5 5-5M4 21h16",
  link: "m9.500 14.500 5-5M8 11l-2.500 2.500a3.540 3.540 0 0 0 5 5L13 16M16 13l2.500-2.500a3.540 3.540 0 0 0-5-5L11 8",
  dice: "M4 4h16v16H4zM8.500 8.500h.010M15.500 8.500h.010M12 12h.010M8.500 15.500h.010M15.500 15.500h.010",
};

export function Tool({ name }: { name: keyof typeof tools }) {
  return (
    <svg className="tool-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={tools[name]} />
    </svg>
  );
}
