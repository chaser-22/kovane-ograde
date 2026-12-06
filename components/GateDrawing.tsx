import { useId } from "react";
import { describeGate, finishes, type GateDesign, type GateStyle } from "../lib/catalog";

function GateLeaf({ style, metal }: { style: GateStyle; metal: string }) {
  const classical = style === "classic";
  const privacy = style === "privacy";
  const top = classical ? "M5 41 Q51 38 101 10" : "M5 24 H101";

  return <>
    {privacy ? Array.from({ length: 10 }, (_, row) => (
      <rect key={row} x="6" y={25 + row * 6.7} width="94" height="6.15" fill={metal} stroke="#171916" strokeWidth=".35" />
    )) : Array.from({ length: classical ? 11 : 13 }, (_, index) => {
      const x = 9 + index * (classical ? 8.6 : 7.1);
      const y = classical ? 39 - .0031 * x * x : 24;
      return <g key={index}>
        <path d={`M${x} ${y} V94`} stroke={metal} strokeWidth={classical ? 1.65 : 3.25} />
        {classical && <path d={`M${x} ${y - 4} l2 4 -2 2 -2 -2Z`} fill={metal} />}
      </g>;
    })}
    {classical && <g fill="none" stroke={metal} strokeWidth="1.55">
      {[15, 44, 73].map((x) => <g key={x} transform={`translate(${x} 60)`}>
        <path d="M0 13C12 13 14 2 7 0C0-2-2 7 4 7C7 7 8 4 6 3M0 13C12 13 14 24 7 26C0 28-2 19 4 19C7 19 8 22 6 23" />
        <path d="M27 13C15 13 13 2 20 0C27-2 29 7 23 7C20 7 19 4 21 3M27 13C15 13 13 24 20 26C27 28 29 19 23 19C20 19 19 22 21 23" />
      </g>)}
      <path d="M5 57 H101 M5 88 H101" />
    </g>}
    <path d={`${top} V95 H5 Z`} fill="none" stroke={metal} strokeWidth="3.8" />
    <path d="M96 60v8" stroke="#a8865c" strokeWidth="1.6" />
    <path d="M1 43h4m-4 36h4" stroke={metal} strokeWidth="3" />
  </>;
}

export function GateDrawing({ design, dimensions = false, opening = false }: {
  design: GateDesign; dimensions?: boolean; opening?: boolean;
}) {
  const id = useId();
  const finish = finishes.find((item) => item.id === design.finish) ?? finishes[0];
  const ratio = design.width / design.height;
  const span = Math.min(544, 248 * ratio);
  const height = span / ratio;
  const x = (640 - span) / 2;
  const y = 266 - height;
  const top = design.style === "classic" ? 8 : 22;
  const verticalScale = height / (97 - top);
  const metal = `url(#${id})`;

  return <svg className="gate-drawing" viewBox="0 0 640 325" role="img" aria-label={describeGate(design)}>
    <defs>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="106" y2="18">
        <stop stopColor={finish.shine} />
        <stop offset=".36" stopColor={finish.color} />
        <stop offset=".78" stopColor={finish.color} />
        <stop offset="1" stopColor={finish.shine} />
      </linearGradient>
    </defs>
    {dimensions && <g className="dimension-lines" fill="none" stroke="#766452" strokeWidth=".8">
      <path d={`M${x} 271v26m${span} -26v26M${x} 290h${span}M${x - 14} ${y}h9m-9 ${height}h9m-5 0v-${height}`} />
      <text x="320" y="310" textAnchor="middle">{design.width} cm</text>
      <text transform={`translate(${x - 20} ${y + height / 2}) rotate(-90)`} textAnchor="middle">{design.height} cm</text>
    </g>}
    <g className={opening ? "leaf leaf-left" : undefined}>
      <g transform={`translate(${x} ${y - top * verticalScale}) scale(${span / 206} ${verticalScale})`}>
        <GateLeaf style={design.style} metal={metal} />
      </g>
    </g>
    <g className={opening ? "leaf leaf-right" : undefined}>
      <g transform={`translate(${640 - x} ${y - top * verticalScale}) scale(${-span / 206} ${verticalScale})`}>
        <GateLeaf style={design.style} metal={metal} />
      </g>
    </g>
  </svg>;
}
