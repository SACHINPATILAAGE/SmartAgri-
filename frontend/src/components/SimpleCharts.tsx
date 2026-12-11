"use client";

export interface LinePoint {
  label: string;
  value: number;
  secondary?: number;
}

export function SimpleLineChart({
  data,
  height = 180,
  unit = "",
}: {
  data: LinePoint[];
  height?: number;
  unit?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-36 items-center justify-center rounded-xl bg-emerald-50 text-xs text-emerald-700">
        No trend data available for this selection.
      </div>
    );
  }

  const width = 620;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const vals = data.map((d) => d.value);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = maxV - minV || 1;

  const coords = data.map((d, i) => {
    const x = padL + (data.length === 1 ? innerW / 2 : (i / (data.length - 1)) * innerW);
    const y = padT + innerH - ((d.value - minV) / span) * innerH;
    return { x, y, ...d };
  });

  const pathD = coords.map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const areaD = `${pathD} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[420px]">
        <defs>
          <linearGradient id="agriGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#16a34a" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#16a34a" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <line x1={padL} y1={padT} x2={padL} y2={padT + innerH} stroke="#bbf7d0" />
        <line x1={padL} y1={padT + innerH} x2={width - padR} y2={padT + innerH} stroke="#bbf7d0" />

        <text x={4} y={padT + 10} fontSize="10" fill="#166534">
          {Math.round(maxV)} {unit}
        </text>
        <text x={4} y={padT + innerH} fontSize="10" fill="#166534">
          {Math.round(minV)} {unit}
        </text>

        <path d={areaD} fill="url(#agriGrad)" />
        <path d={pathD} fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" />

        {coords.map((p, idx) => (
          <g key={p.label + idx}>
            <circle cx={p.x} cy={p.y} r="3.2" fill="#15803d">
              <title>{`${p.label}: ${p.value} ${unit}`}</title>
            </circle>
            {(idx === 0 || idx === coords.length - 1 || idx === Math.floor(coords.length / 2)) && (
              <text x={p.x} y={height - 8} textAnchor="middle" fontSize="10" fill="#166534">
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function SimpleBarList({
  items,
  unit = "",
}: {
  items: { label: string; value: number; subtitle?: string }[];
  unit?: string;
}) {
  if (!items || items.length === 0) return null;
  const maxVal = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-950">
              <span className="truncate pr-2">
                {item.label}
                {item.subtitle ? (
                  <span className="ml-1.5 font-normal text-emerald-700">({item.subtitle})</span>
                ) : null}
              </span>
              <span className="shrink-0 font-bold text-emerald-800">
                {item.value.toLocaleString("en-IN")} {unit}
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
              <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

