export type Role = "organizer" | "spectator" | "volunteer" | "camera";
export type Category = "crowd" | "injury" | "hazard" | "exit";
export type ReportStatus = "open" | "progress" | "closed";
export type ExitStatus = "open" | "crowded" | "closed";
export type ExitId = "A" | "B" | "C";
export interface MatchEvent {
  name: string;
  date: string;
  venue: string;
  attendance: number;
}
export interface Incident {
  id: string;
  category: Category;
  zone: string;
  note: string;
  source: "manual" | "ai";
  status: ReportStatus;
  queued: boolean;
  createdAt: number;
  assigned: string;
  respondedAt: number | null;
  resolvedAt: number | null;
  confidence: number | null;
}
export interface RasdState {
  event: MatchEvent;
  reports: Incident[];
  exits: Record<ExitId, ExitStatus>;
  online: boolean;
  broadcast: string;
  evacuation: boolean;
  guideViews: number;
  dark: boolean;
  lastDetection: Category | null;
}
export const categories: Record<
  Category,
  { label: string; short: string; confidence: number; zone: string }
> = {
  crowd: { label: "زحام شديد", short: "تكدس وزحام", confidence: 92, zone: "المدرج الشرقي" },
  injury: {
    label: "إصابة / إسعاف",
    short: "إصابة أحد المتفرجين",
    confidence: 88,
    zone: "المدرج الغربي",
  },
  hazard: { label: "خطر / حريق", short: "خطر / حريق", confidence: 90, zone: "المدرج الشرقي" },
  exit: { label: "انسداد مخرج", short: "انسداد مخرج طوارئ", confidence: 95, zone: "مخرج A" },
};
export function initialState(): RasdState {
  const now = Date.now();
  const row = (
    id: string,
    category: Category,
    minutes: number,
    source: "manual" | "ai",
    status: ReportStatus,
    zone: string,
    assigned = "",
  ): Incident => ({
    id,
    category,
    zone,
    note: "",
    source,
    status,
    queued: false,
    createdAt: now - minutes * 60000,
    assigned,
    respondedAt: status === "open" ? null : now - minutes * 60000 + 8000,
    resolvedAt: status === "closed" ? now - minutes * 60000 + 55000 : null,
    confidence: source === "ai" ? categories[category].confidence : null,
  });
  return {
    event: {
      name: "بطولة مدارس حائل لكرة القدم",
      venue: "ملعب الحي الرياضي",
      date: "2026-12-06",
      attendance: 250,
    },
    reports: [
      row("R-1004", "crowd", 2, "ai", "open", "المدرج الشرقي"),
      row("R-1003", "injury", 5, "manual", "progress", "مخرج B", "محمد"),
      row("R-1002", "exit", 8, "ai", "open", "مخرج A"),
      row("R-1001", "crowd", 12, "manual", "closed", "المدرج الغربي", "محمد"),
    ],
    exits: { A: "crowded", B: "open", C: "open" },
    online: true,
    broadcast: "",
    evacuation: false,
    guideViews: 0,
    dark: false,
    lastDetection: null,
  };
}
export type Action =
  | { type: "report"; report: Incident }
  | { type: "connection"; online: boolean }
  | { type: "exit"; id: ExitId; status: ExitStatus }
  | { type: "broadcast"; message: string }
  | { type: "evacuation"; active: boolean }
  | { type: "event"; event: MatchEvent }
  | {
      type: "status";
      id: string;
      status: ReportStatus;
      now: number;
      note?: string;
      assigned?: string;
    }
  | { type: "guide" }
  | { type: "theme" }
  | { type: "restore"; state: RasdState };
export function reducer(state: RasdState, action: Action): RasdState {
  switch (action.type) {
    case "restore":
      return action.state;
    case "report":
      return {
        ...state,
        reports: [{ ...action.report, queued: !state.online }, ...state.reports],
        lastDetection: action.report.source === "ai" ? action.report.category : state.lastDetection,
      };
    case "connection":
      return {
        ...state,
        online: action.online,
        reports: action.online
          ? state.reports.map((r) => ({ ...r, queued: false }))
          : state.reports,
      };
    case "exit":
      return { ...state, exits: { ...state.exits, [action.id]: action.status } };
    case "broadcast":
      return { ...state, broadcast: action.message };
    case "evacuation":
      return { ...state, evacuation: action.active };
    case "event":
      return {
        ...state,
        event: action.event,
        reports: [],
        broadcast: "",
        evacuation: false,
        lastDetection: null,
        guideViews: 0,
        exits: { A: "open", B: "open", C: "open" },
      };
    case "status":
      return {
        ...state,
        reports: state.reports.map((r) =>
          r.id !== action.id
            ? r
            : {
                ...r,
                status: action.status,
                assigned: action.assigned ?? r.assigned,
                note: action.note ?? r.note,
                respondedAt:
                  action.status === "open" ? r.respondedAt : (r.respondedAt ?? action.now),
                resolvedAt: action.status === "closed" ? action.now : null,
              },
        ),
      };
    case "guide":
      return { ...state, guideViews: state.guideViews + 1 };
    case "theme":
      return { ...state, dark: !state.dark };
  }
}
export function makeReport(
  category: Category,
  zone: string,
  note: string,
  source: "manual" | "ai",
): Incident {
  return {
    id: crypto.randomUUID(),
    category,
    zone,
    note,
    source,
    status: "open",
    queued: false,
    createdAt: Date.now(),
    assigned: "",
    respondedAt: null,
    resolvedAt: null,
    confidence: source === "ai" ? categories[category].confidence : null,
  };
}
export function summary(state: RasdState) {
  const reports = state.reports.filter((r) => !r.queued);
  const responded = reports.filter((r) => r.respondedAt !== null);
  return {
    total: reports.length,
    manual: reports.filter((r) => r.source === "manual").length,
    ai: reports.filter((r) => r.source === "ai").length,
    open: reports.filter((r) => r.status !== "closed").length,
    resolved: reports.filter((r) => r.status === "closed").length,
    rate: reports.length
      ? Math.round((reports.filter((r) => r.status === "closed").length / reports.length) * 100)
      : 0,
    response: responded.length
      ? Math.round(
          responded.reduce((n, r) => n + ((r.respondedAt ?? r.createdAt) - r.createdAt), 0) /
            responded.length /
            1000,
        )
      : 0,
    guideRate: Math.min(
      100,
      Math.round((state.guideViews / Math.max(1, state.event.attendance)) * 100),
    ),
  };
}
export function nearestOpenExit(exits: Record<ExitId, ExitStatus>): ExitId | null {
  return (["B", "C", "A"] as const).find((id) => exits[id] === "open") ?? null;
}
export function validStoredState(value: unknown): value is RasdState {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<RasdState>;
  return (
    typeof s.event?.name === "string" &&
    typeof s.event.attendance === "number" &&
    typeof s.event.venue === "string" &&
    typeof s.event.date === "string" &&
    Array.isArray(s.reports) &&
    s.reports.every(
      (r) =>
        r &&
        typeof r.id === "string" &&
        r.category in categories &&
        ["open", "progress", "closed"].includes(r.status) &&
        typeof r.createdAt === "number",
    ) &&
    Boolean(
      s.exits &&
      ["A", "B", "C"].every((id) =>
        ["open", "crowded", "closed"].includes(s.exits?.[id as ExitId] ?? ""),
      ),
    ) &&
    typeof s.online === "boolean" &&
    typeof s.evacuation === "boolean" &&
    typeof s.broadcast === "string" &&
    typeof s.dark === "boolean" &&
    typeof s.guideViews === "number"
  );
}
