import type { RasdState, ExitId, ExitStatus } from "@/lib/rasd-state";
interface Props {
  state: RasdState;
  onExit?: (id: ExitId) => void;
  simplified?: boolean;
}
const exitColor: Record<ExitStatus, string> = {
  open: "var(--safe)",
  crowded: "var(--warning)",
  closed: "var(--destructive)",
};
const exitBackground: Record<ExitStatus, string> = {
  open: "var(--safe-soft)",
  crowded: "var(--warning-soft)",
  closed: "var(--danger-soft)",
};
export function StadiumMap({ state, onExit, simplified = false }: Props) {
  const exit = (id: ExitId, x: number, y: number) => {
    const status = state.exits[id];
    return (
      <g
        key={id}
        transform={`translate(${x} ${y})`}
        role={onExit ? "button" : undefined}
        tabIndex={onExit ? 0 : undefined}
        aria-label={`مخرج ${id}: ${status === "open" ? "مفتوح" : status === "crowded" ? "مزدحم" : "مغلق"}`}
        onClick={() => onExit?.(id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onExit?.(id);
          }
        }}
        className={`exit-button ${status === "crowded" ? "exit-warning" : status === "closed" ? "exit-closed" : ""}`}
      >
        <rect
          x="-38"
          y="-14"
          width="76"
          height="28"
          rx="5"
          fill={exitBackground[status]}
          stroke={exitColor[status]}
          strokeWidth=".7"
        />
        <text className="exit-text" x="0" y="4" textAnchor="middle">
          مخرج {id} ↗
        </text>
      </g>
    );
  };
  return (
    <div className="map-wrap">
      <svg
        className="stadium-svg"
        viewBox="0 0 600 310"
        role="img"
        aria-label="خريطة الملعب والمخارج ونقطة التجمع الآمنة"
      >
        <defs>
          <pattern id="map-dots" width="16" height="16" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r=".65" fill="var(--stand-line)" opacity=".35" />
          </pattern>
          <pattern id="pitch-stripes" width="60" height="130" patternUnits="userSpaceOnUse">
            <rect width="30" height="130" fill="var(--pitch-line)" opacity=".05" />
          </pattern>
        </defs>
        <rect width="600" height="310" fill="url(#map-dots)" />
        <path
          d="M147 43H447Q480 43 480 78V218Q480 244 449 244H148Q116 244 116 214V78Q116 43 147 43Z"
          fill="none"
          stroke="var(--stand-line)"
          strokeWidth="1.2"
          strokeDasharray="5 4"
        />
        <rect x="171" y="52" width="258" height="28" rx="5" fill="var(--stand)" />
        {[58, 64, 70, 76].map((y) => (
          <line
            key={y}
            x1="179"
            y1={y}
            x2="421"
            y2={y}
            stroke="var(--stand-line)"
            strokeWidth=".7"
          />
        ))}
        <text x="300" y="37" textAnchor="middle">
          المدرج الشمالي
        </text>
        <rect x="132" y="95" width="27" height="117" rx="5" fill="var(--stand)" />
        {[137, 143, 149, 155].map((x) => (
          <line
            key={x}
            x1={x}
            y1="102"
            x2={x}
            y2="205"
            stroke="var(--stand-line)"
            strokeWidth=".7"
          />
        ))}
        <text transform="translate(106 154) rotate(-90)" textAnchor="middle">
          المدرج الغربي
        </text>
        <rect x="441" y="95" width="27" height="117" rx="5" fill="var(--stand)" />
        {[446, 452, 458, 464].map((x) => (
          <line
            key={x}
            x1={x}
            y1="102"
            x2={x}
            y2="205"
            stroke="var(--stand-line)"
            strokeWidth=".7"
          />
        ))}
        <text transform="translate(495 155) rotate(90)" textAnchor="middle">
          المدرج الشرقي
        </text>
        <rect x="171" y="223" width="258" height="14" rx="4" fill="var(--stand)" />
        <line x1="178" y1="230" x2="421" y2="230" stroke="var(--stand-line)" strokeWidth=".7" />
        <rect x="172" y="90" width="256" height="123" rx="5" fill="var(--pitch)" />
        <rect x="172" y="90" width="256" height="123" rx="5" fill="url(#pitch-stripes)" />
        <g stroke="var(--pitch-line)" strokeWidth="1.2" fill="none" opacity=".8">
          <rect x="180" y="98" width="240" height="107" />
          <line x1="300" y1="98" x2="300" y2="205" />
          <circle cx="300" cy="151.5" r="22" />
          <circle cx="300" cy="151.5" r="1.7" fill="var(--pitch-line)" />
          <path d="M180 123H213V180H180M420 123H387V180H420M180 135H193V167H180M420 135H407V167H420" />
          <path d="M213 136Q229 151 213 167M387 136Q371 151 387 167" />
        </g>
        {exit("A", 480, 61)}
        {exit("B", 481, 238)}
        {exit("C", 116, 238)}
        <path
          d="M481 252V279H396M116 252V279H273"
          stroke="var(--safe)"
          strokeWidth="1.1"
          strokeDasharray="4 4"
          fill="none"
          opacity=".7"
        />
        <g transform="translate(335 279)">
          <rect
            x="-67"
            y="-13"
            width="134"
            height="26"
            rx="4"
            fill="var(--safe-soft)"
            stroke="var(--safe)"
            strokeWidth=".7"
          />
          <text x="0" y="4" textAnchor="middle" className="exit-text">
            ⊞ نقطة التجمع الآمنة
          </text>
        </g>
        {!simplified &&
          state.reports
            .filter((r) => r.status !== "closed" && !r.queued)
            .slice(0, 5)
            .map((r, i) => {
              const x = r.zone.includes("A")
                ? 471
                : r.zone.includes("B")
                  ? 458
                  : r.zone.includes("الغربي")
                    ? 148
                    : 451;
              const y = r.zone.includes("مخرج") ? (r.zone.includes("A") ? 79 : 224) : 120 + i * 16;
              return (
                <g key={r.id}>
                  <circle
                    className="live-pin"
                    cx={x}
                    cy={y}
                    r="14"
                    fill={
                      r.category === "injury" || r.category === "hazard"
                        ? "var(--destructive)"
                        : "var(--warning)"
                    }
                  />
                  <circle
                    cx={x}
                    cy={y}
                    r="7"
                    fill={
                      r.category === "injury" || r.category === "hazard"
                        ? "var(--destructive)"
                        : "var(--warning)"
                    }
                    stroke="var(--card)"
                    strokeWidth="2"
                  />
                  <text
                    x={x}
                    y={y + 3}
                    textAnchor="middle"
                    fill="var(--card)"
                    className="!fill-card !text-[9px]"
                  >
                    !
                  </text>
                </g>
              );
            })}
        <g transform="translate(555 143)">
          <path d="M0 -14V14M-5 -7L0 -14L5 -7" fill="none" stroke="var(--stand-line)" />
          <text x="0" y="-20" textAnchor="middle" className="!text-[9px]">
            شمال
          </text>
        </g>
      </svg>
    </div>
  );
}
export function MapLegend() {
  return (
    <div className="map-legend">
      <span>
        <i className="legend-dot bg-safe" />
        مخرج مفتوح
      </span>
      <span>
        <i className="legend-dot bg-warning" />
        مخرج مزدحم
      </span>
      <span>
        <i className="legend-dot bg-destructive" />
        بلاغ نشط
      </span>
      <span>
        <i className="legend-dot bg-info" />
        نقطة التجمع
      </span>
    </div>
  );
}
