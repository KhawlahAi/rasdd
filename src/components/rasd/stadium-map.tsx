import { cameras, volunteers, cameraDensity, zonePosition, incidentLabel, type Incident, type RasdState, type ExitId, type ExitStatus } from "@/lib/rasd-state";
interface Props {
  state: RasdState;
  onExit?: (id: ExitId) => void;
  simplified?: boolean;
  selectedIncident?: string | null;
  onIncident?: (incident: Incident) => void;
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
export function StadiumMap({ state, onExit, simplified = false, selectedIncident, onIncident }: Props) {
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
        {!simplified && cameras.map((camera) => {
          const density = cameraDensity(state, camera.id);
          return <g key={camera.id} className="map-camera"><title>{camera.id} · {camera.zone} · كثافة محاكاة {density}%</title>
            <ellipse cx={camera.x} cy={camera.y} rx={camera.id === "CAM 03" ? 110 : 32} ry={camera.id === "CAM 03" ? 28 : 66} fill={density >= 80 ? "var(--destructive)" : "var(--info)"} fillOpacity=".18" stroke="var(--info)" strokeDasharray="3 3" />
            <rect x={camera.x - 23} y={camera.y - 8} width="46" height="16" rx="3" fill="var(--card)" stroke="var(--info)" />
            <text x={camera.x} y={camera.y + 3} textAnchor="middle" className="camera-map-label">{camera.id}</text>
            <text x={camera.x} y={camera.y + 27} textAnchor="middle" className="density-map-label">{density}%</text>
          </g>;
        })}
        {!simplified && volunteers.map((v) => <g key={v.name} transform={`translate(${v.x + 28} ${v.y + 18})`}><title>المتطوع {v.name} · {state.reports.some((r) => !r.queued && r.status !== "closed" && r.assigned === v.name) ? "مشغول" : "متاح"}</title><circle r="9" fill="var(--info)" stroke="var(--card)" strokeWidth="2" /><text y="3" textAnchor="middle" className="volunteer-map-label">{v.name.slice(0, 1)}</text><text y="21" textAnchor="middle" className="camera-map-label">{v.name}</text></g>)}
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
            .filter((r, i) => i < 5 || r.id === selectedIncident)
            .map((r, i) => {
              const point = zonePosition(r.zone);
              const x = point.x + (i % 3 - 1) * 12;
              const y = point.y + 38 + Math.floor(i / 3) * 15;
              return (
                <g key={r.id} role={onIncident ? "button" : undefined} tabIndex={onIncident ? 0 : undefined} aria-label={`موقع ${incidentLabel(r)} · ${r.zone}`} className="map-incident" onClick={() => onIncident?.(r)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onIncident?.(r); } }}>
                  <title>{incidentLabel(r)} · {r.zone}</title>
                  {r.id === selectedIncident && <circle cx={x} cy={y} r="20" fill="none" stroke="var(--info)" strokeWidth="3" />}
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
      <span><i className="legend-dot bg-danger-soft" />كثافة مرتفعة · محاكاة</span>
      <span>
        <i className="legend-dot bg-destructive" />
        بلاغ نشط
      </span>
      <span>
        <i className="legend-dot bg-info" />
        كاميرا / تغطية / متطوع
      </span>
    </div>
  );
}
