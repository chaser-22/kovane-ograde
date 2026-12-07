export const instagram = "https://www.instagram.com/kovaneogrademne/";

export const sections = [
  ["radovi", "Radovi"],
  ["izrada", "Izrada"],
  ["studio", "Studio"],
  ["kontakt", "Kontakt"],
] as const;

export function Mark({ size = 38 }: { size?: number }) {
  return (
    <svg viewBox="0 0 42 39" width={size} height={size * 0.93} aria-hidden="true" fill="none" stroke="currentColor">
      <path d="M2 36V14L21 3l19 11v22H2Zm19 0V3M8 36V19l7-4v21m19 0V19l-7-4v21" />
    </svg>
  );
}

export function Brand() {
  return (
    <a className="brand" href="#vrh">
      <Mark />
      <span>
        Kovane Ograde<small>Crna Gora</small>
      </span>
    </a>
  );
}

export function Arrow() {
  return <span aria-hidden="true" className="arrow" />;
}
