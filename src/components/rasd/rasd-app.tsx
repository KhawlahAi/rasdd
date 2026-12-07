import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Toaster, toast } from "sonner";
import QRCode from "qrcode";
import {
  Activity,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpLeft,
  Bell,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Download,
  Eye,
  FileText,
  Flag,
  HeartPulse,
  LayoutDashboard,
  MapPin,
  Megaphone,
  MoreHorizontal,
  Moon,
  Plus,
  Printer,
  QrCode,
  Radio,
  ScanLine,
  Send,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Siren,
  Sun,
  TriangleAlert,
  Users,
  UserRound,
  Wifi,
  WifiOff,
  X,
  Camera,
  DoorOpen,
  CalendarDays,
  Settings2,
  ChartNoAxesCombined,
  Bot,
  ExternalLink,
  ClipboardCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  cameras, volunteers, detectionEvents, makeDetection, verificationOf, verificationLabels, severityLabels, incidentLabel, filterIncidents,
  type DetectionEvent, type Verification,
  categories,
  initialState,
  makeReport,
  nearestOpenExit,
  reducer,
  summary,
  validStoredState,
  type Category,
  type ExitId,
  type ExitStatus,
  type Incident,
  type Role,
  type RasdState,
} from "@/lib/rasd-state";
import { StadiumMap, MapLegend } from "./stadium-map";
import { CameraFeed } from "./camera-feed";
const roleNames: Record<Role, string> = {
  organizer: "واجهة المنظّم",
  spectator: "واجهة الجمهور",
  volunteer: "واجهة المتطوع",
  camera: "رصد الكاميرا",
};
const roleIcons = {
  organizer: LayoutDashboard,
  spectator: Users,
  volunteer: ShieldCheck,
  camera: ScanLine,
};
const categoryIcons = { crowd: Users, injury: HeartPulse, hazard: TriangleAlert, exit: DoorOpen };
const STORE = "rasd-pitch-state-v1";
function timeAgo(time: number) {
  const minutes = Math.max(0, Math.floor((Date.now() - time) / 60000));
  return minutes === 0 ? "الآن" : minutes === 1 ? "منذ دقيقة" : `منذ ${minutes} دقائق`;
}
function dateLabel(date: string) {
  return new Date(`${date}T12:00:00`).toLocaleDateString("ar-SA", {
    day: "numeric",
    month: "long",
    year: "numeric",
    calendar: "gregory",
  });
}
function Modal({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <DialogContent className="modal-content">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription className="modal-description">{description}</DialogDescription>
        {children}
      </DialogContent>
    </Dialog>
  );
}
function ReportBadge({ report }: { report: Incident }) {
  return (
    <span
      className={`badge ${report.queued ? "badge-warning" : report.status === "closed" ? "badge-safe" : report.status === "progress" ? "badge-info" : "badge-warning"}`}
    >
      {report.queued
        ? "بانتظار المزامنة"
        : report.source === "ai" ? verificationLabels[verificationOf(report)]
        : report.status === "closed"
          ? "مغلق"
          : report.status === "progress"
            ? "قيد المعالجة"
            : "مفتوح"}
    </span>
  );
}
function SourceBadge({ report }: { report: Incident }) {
  return (
    <span className="source-line">
      {report.source === "ai" ? (
        <>
          <Bot className="text-info" />
          رصد ذكاء اصطناعي · محاكاة
        </>
      ) : (
        <>
          <UserRound />
          {report.source === "volunteer" ? "بلاغ متطوع" : "بلاغ يدوي"}
        </>
      )}
    </span>
  );
}
function Stat({
  label,
  value,
  icon: Icon,
  tone,
  children,
}: {
  label: string;
  value: string | number;
  icon: typeof Users;
  tone: string;
  children: ReactNode;
}) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className={`stat-icon ${tone}`}>
          <Icon />
        </span>
      </div>
      <div className="stat-number">{value}</div>
      <div className="stat-bottom">{children}</div>
    </div>
  );
}
function alertSound() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.value = 660;
    gain.gain.value = 0.08;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
    osc.stop(ctx.currentTime + 0.25);
    osc.onended = () => {
      void ctx.close();
    };
  } catch {
    /* Audio is optional when the browser blocks playback. */
  }
}
export function RasdApp({ role }: { role: Role }) {
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState("dashboard");
  const [filter, setFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [zoneFilter, setZoneFilter] = useState("all");
  const [cameraId, setCameraId] = useState<string>("CAM 01");
  const [volunteerName, setVolunteerName] = useState("محمد");
  const [highlightedIncident, setHighlightedIncident] = useState<string | null>(null);
  const [eventModal, setEventModal] = useState(false);
  const [reportModal, setReportModal] = useState(false);
  const [emergencyModal, setEmergencyModal] = useState(false);
  const [exitModal, setExitModal] = useState<ExitId | null>(null);
  const [detail, setDetail] = useState<Incident | null>(null);
  const [qrModal, setQrModal] = useState(false);
  const [qr, setQr] = useState("");
  const [selected, setSelected] = useState<Category | null>(null);
  const [zone, setZone] = useState("المدرج الشرقي");
  const [note, setNote] = useState("");
  const [broadcastText, setBroadcastText] = useState("");
  const [simulation, setSimulation] = useState(true);
  const [autoScan, setAutoScan] = useState(false);
  const [volunteerNote, setVolunteerNote] = useState("");
  const autoIndex = useRef(0);
  const stats = summary(state);
  const queued = state.reports.filter((r) => r.queued).length;
  const activeReports = state.reports.filter((r) => !r.queued);
  const openExits = Object.values(state.exits).filter((s) => s === "open").length;
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORE);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (validStoredState(parsed)) dispatch({ type: "restore", state: parsed });
      }
    } catch {
      toast.warning("تعذر استعادة البيانات المحلية");
    }
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORE && e.newValue) {
        try {
          const s: unknown = JSON.parse(e.newValue);
          if (validStoredState(s)) dispatch({ type: "restore", state: s });
        } catch {
          /* Ignore malformed storage changes. */
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
    } catch {
      toast.error("التخزين المحلي غير متاح؛ أبقِ هذه الصفحة مفتوحة");
    }
    document.documentElement.classList.toggle("dark", state.dark);
  }, [state, ready]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", "spectator");
    void QRCode.toDataURL(url.toString(), { width: 220, margin: 2, errorCorrectionLevel: "M" })
      .then(setQr)
      .catch(() => toast.error("تعذر إنشاء رمز المشاركة"));
  }, [ready, state.event]);
  const changeRole = (next: Role) => {
    void navigate({ to: "/", search: { view: next } });
    setTab("dashboard");
  };
  const detect = (event: DetectionEvent) => {
    dispatch({
      type: "report",
      report: makeDetection(event, cameraId),
    });
    toast.warning(`DEMO · ${detectionEvents[event].label}`, {
      description: state.online ? "تنبيه للمنظّم · بانتظار التحقق الميداني والإسناد لأقرب متطوع متاح" : "حُفظ محلياً؛ لم يصل للمنظّم بعد",
    });
    alertSound();
  };
  useEffect(() => {
    if (!autoScan || role !== "camera") return;
    const interval = setInterval(() => {
      const scenarios: DetectionEvent[] = ["fighting", "pushing", "overcrowding", "movement"];
      const category = scenarios[autoIndex.current % scenarios.length];
      autoIndex.current++;
      if (category) detect(category);
    }, 15000);
    return () => clearInterval(interval);
  }, [autoScan, role, state.online, cameraId]);
  const connection = (online: boolean) => {
    dispatch({ type: "connection", online });
    if (online && queued > 0) toast.success(`تمت مزامنة ${queued} بلاغات مع لوحة المنظّم المحلية`);
    else toast(online ? "تم استعادة الاتصال" : "تم تفعيل وضع أوفلاين");
  };
  useEffect(() => {
    const offline = () => connection(false);
    const online = () => connection(true);
    if (!navigator.onLine) dispatch({ type: "connection", online: false });
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => { window.removeEventListener("offline", offline); window.removeEventListener("online", online); };
  }, [queued]);
  const openReport = () => {
    setSelected(null);
    setNote("");
    setZone(role === "volunteer" ? "مخرج B" : "المدرج الشرقي");
    setReportModal(true);
  };
  const submitReport = () => {
    if (!selected) return;
    dispatch({ type: "report", report: makeReport(selected, zone, note, role === "volunteer" ? "volunteer" : "manual") });
    setReportModal(false);
    toast.success(
      state.online
        ? "تم إرسال بلاغك بنجاح — فريق السلامة يتابع حالتك"
        : "تم حفظ البلاغ محلياً — بانتظار المزامنة",
    );
  };
  const broadcast = (message: string) => {
    if (!message.trim()) return;
    dispatch({ type: "broadcast", message: message.trim() });
    setBroadcastText("");
    toast.success("تم إرسال التنبيه للجمهور والمتطوعين");
  };
  const share = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set("view", "spectator");
    try {
      if (navigator.share)
        await navigator.share({
          title: state.event.name,
          text: "رصد آمن… لكل مباراة",
          url: url.toString(),
        });
      else {
        await navigator.clipboard.writeText(url.toString());
        toast.success("تم نسخ رابط الجمهور");
      }
    } catch {
      toast("يمكنك مشاركة رمز QR أو طباعته");
    }
  };
  const resolve = (r: Incident, status: "progress" | "closed", assigned?: string) => {
    dispatch({
      type: "status",
      id: r.id,
      status,
      now: Date.now(),
      note: volunteerNote,
      ...(assigned ? { assigned } : {}),
    });
    setDetail(null);
    setVolunteerNote("");
    toast.success(status === "closed" ? "تم إغلاق البلاغ" : "تمت المباشرة بالبلاغ");
  };
  const eventStrip = (
    <div className="event-strip">
      <span className="event-strip-icon">
        <Flag className="size-5" />
      </span>
      <div>
        <h3>{state.event.name}</h3>
        <div className="event-meta">
          <span>
            <MapPin className="size-3" />
            {state.event.venue}
          </span>
          <span>
            <CalendarDays className="size-3" />
            {dateLabel(state.event.date)}
          </span>
          <span>
            <Users className="size-3" />
            {state.event.attendance} متفرج
          </span>
        </div>
      </div>
      <div className="event-strip-end">
        <span className="event-time">المباراة جارية</span>
        <span className={`badge ${state.evacuation ? "badge-danger" : "badge-safe"}`}>
          <span className="status-dot" />
          {state.evacuation ? "إخلاء طارئ" : "حدث نشط"}
        </span>
      </div>
    </div>
  );
  const filteredReports = filterIncidents(state.reports, { source: filter, severity: severityFilter, status: statusFilter, zone: zoneFilter });
  const verify = (report: Incident, verification: Verification) => {
    dispatch({ type: "verify", id: report.id, verification, now: Date.now() });
    setDetail(null);
    toast.success(verificationLabels[verification]);
  };
  const reportList = (full = false) => (
    <section className="panel">
      <div className="panel-heading">
        <h3>
          <Radio />
          البلاغات المباشرة<span className="badge badge-neutral">{stats.total}</span>
        </h3>
        <div className="feed-filters">
          {[
            ["all", "الكل"],
            ["manual", "يدوي"],
            ["volunteer", "متطوع"],
            ["ai", "ذكاء اصطناعي"],
          ].map(([key, label]) => (
            <Button
              key={key}
              variant={filter === key ? "soft" : "ghost"}
              onClick={() => setFilter(key ?? "all")}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>
      <div className="incident-filters">
        <label>الخطورة<select aria-label="تصفية الخطورة" className="field-input" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
          <option value="all">كل المستويات</option>{Object.entries(severityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>الحالة<select aria-label="تصفية الحالة" className="field-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">كل الحالات</option><option value="queued">محفوظ محلياً</option>
          <option value="open">مفتوح (يدوي / متطوع)</option><option value="progress">قيد المعالجة</option><option value="closed">مغلق (يدوي / متطوع)</option>
          {Object.entries(verificationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <label>الموقع<select aria-label="تصفية الموقع" className="field-input" value={zoneFilter} onChange={(e) => setZoneFilter(e.target.value)}>
          <option value="all">كل المواقع</option>{[...new Set([...cameras.map((c) => c.zone), "مخرج A", "مخرج B", "مخرج C"])].map((z) => <option key={z}>{z}</option>)}
        </select></label>
      </div>
      <div className="reports-scroll">
        <table className="reports-table">
          <thead>
            <tr>
              <th>البلاغ</th>
              <th>الموقع</th>
              <th>الوقت</th>
              <th>الحالة</th>
              <th aria-label="إجراءات" />
            </tr>
          </thead>
          <tbody>
            {filteredReports
              .slice(0, full ? 100 : 4)
              .map((r) => {
                const Icon = categoryIcons[r.category];
                return (
                  <tr key={r.id}>
                    <td>
                      <div className="report-title">
                        <Icon
                          className={
                            r.category === "injury" || r.category === "hazard"
                              ? "text-destructive"
                              : "text-warning"
                          }
                        />
                        {incidentLabel(r)}
                      </div>
                      <SourceBadge report={r} />
                      <span className="incident-meta">{r.cameraId ?? (r.source === "ai" ? "CAM 01" : r.source === "volunteer" ? "ميداني" : "جمهور")} · <span className={(r.severity ?? "high") === "critical" ? "text-destructive" : "text-warning"}>{severityLabels[r.severity ?? "high"]}</span> · {r.queued ? "محفوظ محلياً — غير مُسلّم" : "وصل للوحة المحلية"}</span>
                      {r.assigned && <span className="incident-meta">مسند إلى {r.assigned}</span>}
                    </td>
                    <td className="text-muted-foreground">{r.zone}</td>
                    <td className="text-muted-foreground whitespace-nowrap">
                      {new Date(r.createdAt).toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                    </td>
                    <td>
                      <ReportBadge report={r} />
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="report-action"
                        aria-label={`إدارة بلاغ ${incidentLabel(r)}`}
                        title="إدارة البلاغ"
                        onClick={() => {
                          setDetail(r);
                          setHighlightedIncident(r.id);
                          setVolunteerNote(r.note);
                        }}
                      >
                        <MoreHorizontal />
                      </Button>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
        {filteredReports.length === 0 && <p className="empty-state">لا توجد بلاغات تطابق التصفية</p>}
      </div>
      <div className="feed-footer">
        <span className="flex items-center gap-1">
          <span className="status-dot" />
          {state.online ? "تحديث مباشر" : "غير متصل"}
          {queued > 0 && ` · ${queued} بانتظار المزامنة`}
        </span>
        <Button variant="link" onClick={() => setTab(full ? "dashboard" : "reports")}>
          {full ? "العودة للوحة المتابعة" : "عرض جميع البلاغات"}
          <ArrowLeft className="size-3" />
        </Button>
      </div>
    </section>
  );
  const highlightedReport = state.reports.find((r) => r.id === highlightedIncident);
  const mapPanel = (
    <section className="panel">
      <div className="panel-heading">
        <h3>
          <MapPin />
          خريطة الملعب المباشرة
        </h3>
        <span className="badge badge-safe">
          <span className="status-dot" />
          {openExits} مخارج مفتوحة
        </span>
      </div>
      <StadiumMap state={state} onExit={setExitModal} selectedIncident={highlightedIncident} onIncident={(r) => { setHighlightedIncident(r.id); setDetail(r); setVolunteerNote(r.note); }} />
      {highlightedReport && <div className="selected-map-incident"><MapPin className="size-4" />{incidentLabel(highlightedReport)} · {highlightedReport.zone}<Button variant="ghost" size="icon" aria-label="إلغاء تحديد الموقع" onClick={() => setHighlightedIncident(null)}><X /></Button></div>}
      <MapLegend />
    </section>
  );
  const broadcastPanel = (
    <section className="panel">
      <div className="panel-heading">
        <h3>
          <Megaphone />
          التنبيهات والطوارئ
        </h3>
        <span className="text-muted-foreground text-[9px]">للجمهور والمتطوعين</span>
      </div>
      <div className="broadcast-body">
        <label htmlFor="broadcast">إرسال تنبيه مباشر</label>
        <textarea
          id="broadcast"
          className="field-input resize-none"
          rows={2}
          placeholder="اكتب رسالة قصيرة للجمهور…"
          value={broadcastText}
          onChange={(e) => setBroadcastText(e.target.value)}
        />
        <div className="broadcast-presets">
          <Button variant="outline" onClick={() => broadcast("الرجاء استخدام المخرج B")}>
            استخدموا المخرج B
          </Button>
          <Button variant="outline" onClick={() => broadcast("تجنبوا البوابة الشمالية")}>
            تجنبوا البوابة الشمالية
          </Button>
        </div>
        <Button
          className="w-full h-9 text-[11px]"
          variant="safe"
          disabled={!broadcastText.trim()}
          onClick={() => broadcast(broadcastText)}
        >
          <Send />
          إرسال التنبيه
        </Button>
        {state.broadcast && (
          <Button
            variant="link"
            className="text-[10px] mt-2"
            onClick={() => dispatch({ type: "broadcast", message: "" })}
          >
            <X />
            إلغاء التنبيه الحالي
          </Button>
        )}
        <div className="emergency-section">
          <Button
            variant="emergency"
            className="w-full h-10 text-[11px]"
            onClick={() =>
              state.evacuation
                ? dispatch({ type: "evacuation", active: false })
                : setEmergencyModal(true)
            }
          >
            <Siren />
            {state.evacuation ? "إنهاء حالة الطوارئ" : "الطوارئ والإخلاء الفوري"}
          </Button>
          <p>تفعيل خطة الإخلاء وإشعار جميع الحاضرين</p>
        </div>
      </div>
    </section>
  );
  const statsGrid = (
    <div className="stats-grid proactive-stats">
      <Stat
        label="الحضور المتوقع"
        value={state.event.attendance}
        icon={Users}
        tone="bg-info-soft text-info"
      >
        <span className="text-safe flex items-center gap-1">
          <ArrowUpLeft className="size-3" />
          ضمن الطاقة الاستيعابية
        </span>
      </Stat>
      <Stat
        label="البلاغات النشطة"
        value={stats.open}
        icon={TriangleAlert}
        tone="bg-warning-soft text-warning"
      >
        <span className="text-warning">
          {activeReports.filter((r) => r.status === "open").length} بلاغات تحتاج المتابعة
        </span>
      </Stat>
      <Stat label="تنبيهات AI مؤكدة" value={stats.verifiedAI} icon={ShieldCheck} tone="bg-info-soft text-info">
        تحقق ميداني · محاكاة
      </Stat>
      <Stat label="الكاميرات المتصلة" value={`${stats.connectedCameras} / ${cameras.length}`} icon={Camera} tone="bg-info-soft text-info">
        {state.online ? "شبكة محاكاة متصلة" : "شبكة محاكاة غير متصلة"}
      </Stat>
      <Stat
        label="البلاغات المعالجة"
        value={stats.resolved}
        icon={ShieldCheck}
        tone="bg-safe-soft text-safe"
      >
        <span className="text-safe">
          <Check className="inline size-3" /> تمت معالجتها بنجاح
        </span>
      </Stat>
      <Stat
        label="متوسط زمن الاستجابة"
        value={`${stats.response} ثوانٍ`}
        icon={Clock}
        tone="bg-info-soft text-info"
      >
        <span className="text-safe">
          <Activity className="inline size-3" /> من البلاغات التي تمت مباشرتها
        </span>
      </Stat>
    </div>
  );
  const evacuationView = (
    <div className="emergency-screen">
      <Siren />
      <span className="font-semibold">تنبيه طارئ من إدارة المباراة</span>
      <h2>إخلاء طارئ — غادر بهدوء</h2>
      <p>
        {role === "volunteer"
          ? "وجّه الجمهور إلى المخارج المفتوحة، وساعد من يحتاج إلى المساعدة."
          : "حافظ على هدوئك واتبع تعليمات فريق السلامة."}
      </p>
      <ol className="evacuation-steps list-decimal list-inside">
        <li>
          {nearestOpenExit(state.exits)
            ? `توجه إلى مخرج ${nearestOpenExit(state.exits)} المفتوح`
            : "لا يوجد مخرج مفتوح حالياً. ابتعد عن الخطر وانتظر توجيهات فريق السلامة."}
        </li>
        <li>لا تركض، ولا تدفع الآخرين، ولا تعد لجمع الأغراض</li>
        <li>اتجه إلى نقطة التجمع الآمنة خارج الملعب</li>
        <li>ساعد الأطفال وكبار السن وذوي الإعاقة</li>
      </ol>
      <a href="tel:997" className="font-semibold underline">
        الاتصال بالإسعاف 997
      </a>
      <div className="emergency-map">
        <StadiumMap state={state} simplified />
      </div>
    </div>
  );
  return (
    <div dir="rtl">
      <Toaster dir="rtl" position="bottom-left" richColors theme={state.dark ? "dark" : "light"} />
      <div className="demo-bar">
        <div className="demo-label">
          <Radio className="size-3" />
          العرض التفاعلي<span>LIVE DEMO</span>
        </div>
        <nav className="demo-roles" aria-label="تبديل الواجهة">
          {(["organizer", "spectator", "volunteer", "camera"] as const).map((key) => {
            const Icon = roleIcons[key];
            return (
              <Button
                variant="demo"
                key={key}
                data-active={role === key}
                onClick={() => changeRole(key)}
              >
                <Icon />
                {roleNames[key]}
              </Button>
            );
          })}
        </nav>
        <div className="connection-control">
          {state.online ? (
            <Wifi className="size-3 text-safe" />
          ) : (
            <WifiOff className="size-3 text-warning" />
          )}
          <span>وضع الاتصال: {state.online ? "متصل" : "أوفلاين"}</span>
          <Switch
            checked={state.online}
            onCheckedChange={connection}
            aria-label="وضع الاتصال"
            className="scale-75"
          />
        </div>
      </div>
      {!state.online && (
        <div className="offline-banner">
          <WifiOff className="size-4" />
          وضع أوفلاين مفعل — يتم حفظ البلاغات محلياً وستتم المزامنة تلقائياً
          {queued > 0 && <span className="badge badge-warning">{queued} بانتظار المزامنة</span>}
        </div>
      )}
      <header className="top-header">
        <div className="header-context">
          <div className="brand">
            <div className="brand-mark">
              <ShieldCheck strokeWidth={1.7} />
            </div>
            <div>
              <h1>
                رصد<span className="text-safe">.</span>
              </h1>
              <p>رصد آمن… لكل مباراة</p>
            </div>
          </div>
          <div className="header-divider" />
          <div className="header-match">
            <p className="text-[11px] font-medium mb-1">منصة سلامة وإدارة الحشود</p>
            <p className="text-[9px] text-muted-foreground">{state.event.venue} · حائل</p>
          </div>
        </div>
        <div className="header-tools">
          <Button
            variant="ghost"
            size="icon"
            aria-label={state.dark ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
            title={state.dark ? "الوضع الفاتح" : "الوضع الداكن"}
            onClick={() => dispatch({ type: "theme" })}
          >
            {state.dark ? <Sun /> : <Moon />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="الإشعارات"
            title="الإشعارات"
            onClick={() => {
              changeRole("organizer");
              setTimeout(() => setTab("reports"), 0);
            }}
            className="relative"
          >
            <Bell />
            {stats.open > 0 && (
              <span className="absolute top-1 right-2 size-1.5 rounded-full bg-destructive" />
            )}
          </Button>
          <div className="header-divider" />
          <div className="user-avatar">{role === "volunteer" ? "م" : "ع"}</div>
          <div className="header-user-text">
            <p className="text-[11px] font-medium">
              {role === "volunteer" ? "محمد العلي" : "عبدالله الشمري"}
            </p>
            <p className="text-[9px] text-muted-foreground mt-1">
              {role === "volunteer" ? "متطوع السلامة" : "منظّم المباراة"}
            </p>
          </div>
          <ChevronDown className="size-3 text-muted-foreground" />
        </div>
      </header>
      {state.evacuation && (role === "spectator" || role === "volunteer") ? (
        evacuationView
      ) : role === "organizer" ? (
        <div className="app-layout">
          <aside className="sidebar">
            <div>
              <p className="sidebar-label">إدارة المباراة</p>
              <nav className="sidebar-nav" aria-label="قائمة المنظّم">
                {[
                  ["dashboard", "لوحة المتابعة", LayoutDashboard],
                  ["reports", "البلاغات المباشرة", Radio],
                  ["map", "خريطة الملعب", MapPin],
                  ["camera", "مراقبة الكاميرا", Camera],
                  ["volunteers", "فريق المتطوعين", Users],
                  ["summary", "تقرير ما بعد الحدث", ChartNoAxesCombined],
                ].map(([key, label, Icon]) => {
                  const NavIcon = Icon as typeof Users;
                  return (
                    <Button
                      key={String(key)}
                      variant={tab === key ? "soft" : "ghost"}
                      onClick={() =>
                        key === "camera" ? changeRole("camera") : setTab(String(key))
                      }
                    >
                      <NavIcon />
                      {String(label)}
                      {key === "reports" && <span className="nav-count">{stats.open}</span>}
                    </Button>
                  );
                })}
              </nav>
              <div className="sidebar-event">
                <p className="text-muted-foreground text-[10px]">الحدث الحالي</p>
                <p>{state.event.name}</p>
                <span className="badge badge-safe">
                  <span className="status-dot" />
                  مباراة جارية
                </span>
              </div>
            </div>
            <div className="qr-sidebar">
              {qr ? (
                <img src={qr} alt="رمز QR لواجهة الجمهور" />
              ) : (
                <QrCode className="mx-auto size-24 text-foreground" />
              )}
              <p>سلامة الجمهور تبدأ بمسح الرمز</p>
              <small>خريطة المخارج والبلاغات السريعة</small>
              <div className="flex gap-1 justify-center mt-3">
                <Button variant="outline" size="sm" onClick={() => setQrModal(true)}>
                  <Printer />
                  طباعة / مشاركة
                </Button>
              </div>
              <Button
                variant="link"
                className="text-[10px] mt-1"
                onClick={() => changeRole("spectator")}
              >
                معاينة واجهة الجمهور
                <ArrowUpLeft />
              </Button>
            </div>
            <div className="sidebar-footer">
              <ShieldCheck className="size-3" />
              معاً، نجعل كل مباراة أكثر أماناً
            </div>
          </aside>
          <main className="main-content">
            <div className="page-heading">
              <div>
                <h2>
                  {tab === "summary"
                    ? "تقرير ما بعد الحدث"
                    : tab === "reports"
                      ? "البلاغات المباشرة"
                      : tab === "map"
                        ? "خريطة الملعب"
                        : tab === "volunteers"
                          ? "فريق المتطوعين"
                          : "لوحة متابعة المباراة"}
                </h2>
                <p>
                  {tab === "dashboard"
                    ? "نظرة شاملة على سلامة الحشود، لحظة بلحظة."
                    : state.event.name}
                </p>
              </div>
              <div className="page-actions">
                <span className="badge badge-safe live-update">
                  <span className="status-dot" />
                  تحديث مباشر
                </span>
                <Button
                  variant="outline"
                  onClick={() => {
                    setTab("summary");
                    setTimeout(() => window.print(), 200);
                  }}
                >
                  <Download />
                  تصدير التقرير
                </Button>
                <Button variant="safe" onClick={() => setEventModal(true)}>
                  <Plus />
                  إنشاء حدث
                </Button>
              </div>
            </div>
            {eventStrip}
            {state.evacuation && (
              <div className="broadcast-banner !bg-danger-soft !text-destructive">
                <Siren />
                وضع الإخلاء الطارئ مفعل للجمهور والمتطوعين
                <Button
                  variant="emergency"
                  size="sm"
                  className="mr-auto"
                  onClick={() => dispatch({ type: "evacuation", active: false })}
                >
                  إنهاء الطوارئ
                </Button>
              </div>
            )}
            {state.broadcast && (
              <div className="broadcast-banner">
                <Megaphone />
                {state.broadcast}
              </div>
            )}
            {tab === "dashboard" ? (
              <>
                {statsGrid}
                <div className="monitor-grid">
                  {mapPanel}
                  <CameraFeed state={state} cameraId={cameraId} onOpen={() => changeRole("camera")} />
                </div>
                <div className="lower-grid">
                  {reportList()}
                  {broadcastPanel}
                </div>
              </>
            ) : tab === "reports" ? (
              <>
                {statsGrid}
                {reportList(true)}
              </>
            ) : tab === "map" ? (
              <>
                {mapPanel}
                <div className="mt-5">{broadcastPanel}</div>
              </>
            ) : tab === "summary" ? (
              <>
                <div className="stats-grid">
                  <Stat
                    label="إجمالي البلاغات"
                    value={stats.total}
                    icon={Radio}
                    tone="bg-info-soft text-info"
                  >
                    يدوي {stats.manual} · متطوع {stats.volunteer} · ذكاء اصطناعي {stats.ai}
                  </Stat>
                  <Stat
                    label="نسبة معالجة البلاغات"
                    value={`${stats.rate}%`}
                    icon={CheckCheck}
                    tone="bg-safe-soft text-safe"
                  >
                    {stats.resolved} بلاغات مغلقة
                  </Stat>
                  <Stat
                    label="متوسط زمن الاستجابة"
                    value={`${stats.response} ثوانٍ`}
                    icon={Clock}
                    tone="bg-warning-soft text-warning"
                  >
                    الزمن من الإرسال إلى المباشرة
                  </Stat>
                  <Stat
                    label="فتح دليل السلامة"
                    value={`${stats.guideRate}%`}
                    icon={Eye}
                    tone="bg-info-soft text-info"
                  >
                    {state.guideViews} مرات فتح / {state.event.attendance} متفرج
                  </Stat>
                </div>
                <div className="summary-grid">
                  <section className="summary-section">
                    <h3>مصادر البلاغات</h3>
                    <div className="summary-row"><span>بلاغات المتطوعين</span><strong>{stats.volunteer}</strong></div>
                    <div className="summary-row">
                      <span>بلاغات يدوية</span>
                      <strong>{stats.manual}</strong>
                    </div>
                    <div className="summary-row">
                      <span>رصد ذكاء اصطناعي (محاكاة)</span>
                      <strong>{stats.ai}</strong>
                    </div>
                    <div className="summary-row">
                      <span>بانتظار المزامنة</span>
                      <strong>{queued}</strong>
                    </div>
                  </section>
                  <section className="summary-section">
                    <h3>نتائج السلامة</h3>
                    <div className="summary-row">
                      <span>بلاغات مفتوحة</span>
                      <strong>{activeReports.filter((r) => r.status === "open").length}</strong>
                    </div>
                    <div className="summary-row">
                      <span>قيد المعالجة</span>
                      <strong>{activeReports.filter((r) => r.status === "progress").length}</strong>
                    </div>
                    <div className="summary-row">
                      <span>مخارج مفتوحة</span>
                      <strong>{openExits} / 3</strong>
                    </div>
                  </section>
                </div>
                <Button variant="safe" className="mt-5 print-hide" onClick={() => window.print()}>
                  <Printer />
                  تصدير التقرير (Print / PDF)
                </Button>
              </>
            ) : (
              <>
                <div className="volunteer-roster">{volunteers.map((v) => {
                  const assigned = activeReports.filter((r) => r.assigned === v.name && r.status !== "closed").length;
                  return <article className="volunteer-card" key={v.name}><h3>{v.name} · {v.zone}</h3><p>{assigned} بلاغات مسندة · {assigned ? "مشغول" : "متاح"}</p><Button variant="outline" onClick={() => { setVolunteerName(v.name); changeRole("volunteer"); }}><ShieldCheck />فتح واجهة المتطوع</Button></article>;
                })}</div>
                {reportList(true)}
              </>
            )}
            <footer className="main-footer">
              <span className="flex items-center gap-1">
                <ShieldCheck className="size-3" />
                رصد آمن… لكل مباراة
              </span>
              <span>آخر تحديث: الآن · البيانات محفوظة محلياً</span>
              <span>رصد © 2026</span>
            </footer>
          </main>
        </div>
      ) : role === "camera" ? (
        <main className="main-content">
          <div className="page-heading">
            <div>
              <h2>رصد الكاميرا بالذكاء الاصطناعي</h2>
              <p>مراقبة الملعب · الكاميرا 01 · المدرج الشرقي</p>
            </div>
            <Button variant="outline" onClick={() => changeRole("organizer")}>
              <ArrowLeft />
              لوحة المنظّم
            </Button>
          </div>
          {eventStrip}
          <div className="camera-full">
            <CameraFeed state={state} cameraId={cameraId} simulation={simulation} />
            <section className="panel camera-controls">
              <h3 className="flex items-center gap-2">
                <Settings2 className="size-4" />
                إعدادات المراقبة
              </h3>
              <div className="control-row">
                <span>وضع المحاكاة</span>
                <Switch
                  checked={simulation}
                  onCheckedChange={setSimulation}
                  aria-label="وضع المحاكاة"
                />
              </div>
              <div className="control-row">
                <span>الرصد التلقائي للمحاكاة</span>
                <Switch
                  checked={autoScan}
                  onCheckedChange={setAutoScan}
                  aria-label="الرصد التلقائي"
                />
              </div>
              <label className="field-label">الكاميرا<select className="field-input" aria-label="اختيار الكاميرا" value={cameraId} onChange={(e) => setCameraId(e.target.value)}>{cameras.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.zone}</option>)}</select></label>
              <div className="detection-buttons">
                {(Object.keys(detectionEvents) as DetectionEvent[]).map((event) => {
                  const scenario = detectionEvents[event];
                  const Icon = categoryIcons[scenario.category];
                  return <Button variant="outline" key={event} onClick={() => detect(event)}>
                    <Icon /><span>{scenario.label}<small>DEMO / SIMULATION · ثقة {scenario.confidence}% · {severityLabels[scenario.severity]}</small></span><Plus className="mr-auto" />
                  </Button>;
                })}
              </div>
              <p className="camera-disclaimer">
                الكاميرا تعرض البث الحقيقي عند السماح بالوصول. التنبيهات ونسب الثقة ومربعات الرصد في
                هذا العرض محاكاة، وليست تحليلاً آلياً للصورة.
                {autoScan && " يتم إرسال حالة محاكاة كل 15 ثانية."}
              </p>
            </section>
          </div>
          <section className="mt-6">{reportList(true)}</section>
        </main>
      ) : (
        <main className="mobile-experience">
          <div className="mobile-event">
            <span className={`badge ${state.broadcast ? "badge-warning" : "badge-safe"}`}>
              <ShieldCheck className="size-3" />
              {state.broadcast ? "تنبيه من المنظّم" : "آمن — فريق السلامة معك"}
            </span>
            <h2>{role === "volunteer" ? `المتطوع ${volunteerName}` : state.event.name}</h2>
            <p>
              {role === "volunteer"
                ? `${volunteers.find((v) => v.name === volunteerName)?.zone} · فريق السلامة الميداني`
                : `${state.event.venue} · ${dateLabel(state.event.date)}`}
            </p>
          </div>
          {state.broadcast && (
            <div className="broadcast-banner">
              <Megaphone className="shrink-0" />
              {state.broadcast}
            </div>
          )}
          {role === "spectator" ? (
            <>
              <section className="panel">
                <div className="panel-heading">
                  <h3>
                    <DoorOpen />
                    المخارج ونقطة التجمع
                  </h3>
                  <span className="badge badge-safe">
                    {nearestOpenExit(state.exits)
                      ? `مخرج ${nearestOpenExit(state.exits)} مفتوح`
                      : "انتظر توجيهات السلامة"}
                  </span>
                </div>
                <StadiumMap state={state} simplified />
                <MapLegend />
              </section>
              <details
                className="safety-rules"
                onToggle={(e) => {
                  if (e.currentTarget.open) dispatch({ type: "guide" });
                }}
              >
                <summary>
                  تعليمات السلامة <ShieldCheck className="inline size-4 text-safe mr-2" />
                </summary>
                <ul className="list-disc pr-5 mt-3">
                  <li>تعرف على المخارج المفتوحة قبل بدء المباراة.</li>
                  <li>اترك الممرات والسلالم ومخارج الطوارئ خالية.</li>
                  <li>حافظ على هدوئك واتبع توجيهات فريق السلامة.</li>
                  <li>عند الإخلاء، اتجه إلى نقطة التجمع ولا تعد إلى المدرجات.</li>
                  <li>
                    للإسعاف:{" "}
                    <a href="tel:997" className="underline text-safe">
                      997
                    </a>{" "}
                    · للدفاع المدني:{" "}
                    <a href="tel:998" className="underline text-safe">
                      998
                    </a>
                  </li>
                </ul>
              </details>
              <Button variant="safe" className="help-button" onClick={openReport}>
                <HeartPulse />
                أحتاج مساعدة / بلاغ سريع
              </Button>
              <p className="text-center text-muted-foreground text-[10px] mt-3">
                فريق السلامة جاهز لاستقبال بلاغك
              </p>
              {state.reports
                .filter((r) => r.queued)
                .map((r) => (
                  <div className="volunteer-card mt-4" key={r.id}>
                    <h3>{incidentLabel(r)}</h3>
                    <ReportBadge report={r} />
                  </div>
                ))}
            </>
          ) : (
            <>
              <label className="field-label">متطوع السلامة<select aria-label="اختيار المتطوع" className="field-input" value={volunteerName} onChange={(e) => setVolunteerName(e.target.value)}>{volunteers.map((v) => <option key={v.name}>{v.name}</option>)}</select></label>
              <h3 className="font-semibold text-base mb-4">البلاغات المسندة إليك</h3>
              {state.reports
                .filter((r) => !r.queued && r.assigned === volunteerName)
                .map((r) => {
                  const Icon = categoryIcons[r.category];
                  return (
                    <article className="volunteer-card" key={r.id}>
                      <div className="flex justify-between">
                        <span className="badge badge-neutral">{r.zone}</span>
                        <ReportBadge report={r} />
                      </div>
                      <h3 className="flex items-center gap-2">
                        <Icon className="size-4 text-warning" />
                        {incidentLabel(r)}
                      </h3>
                      <SourceBadge report={r} />
                      <p>{r.note || "يرجى التحقق من الموقع وتقديم المساعدة."}</p>
                      {r.status !== "closed" && (
                        <div className="flex gap-2">
                          {r.status === "open" && (
                            <Button variant="safe" onClick={() => resolve(r, "progress")}>
                              <Check />
                              تمت المباشرة
                            </Button>
                          )}
                          <Button
                            variant="outline"
                            onClick={() => {
                              setDetail(r);
                              setVolunteerNote("");
                            }}
                          >
                            <CheckCheck />
                            إغلاق البلاغ مع ملاحظة
                          </Button>
                        </div>
                      )}
                    </article>
                  );
                })}
              {!state.reports.some((r) => !r.queued && r.assigned === volunteerName) && (
                <p className="empty-state">لا توجد بلاغات مسندة إليك حالياً</p>
              )}
              <Button variant="safe" className="help-button" onClick={openReport}>
                <Plus />
                بلاغ ميداني سريع
              </Button>
            </>
          )}
          <footer className="mt-8 text-center text-[10px] text-muted-foreground">
            رصد آمن… لكل مباراة · رصد © 2026
          </footer>
        </main>
      )}
      <Modal
        open={eventModal}
        onClose={() => setEventModal(false)}
        title="إنشاء مباراة جديدة"
        description="أدخل تفاصيل المباراة لتجهيز مساحة متابعة جديدة."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            dispatch({
              type: "event",
              event: {
                name: String(data.get("name")),
                venue: String(data.get("venue")),
                date: String(data.get("date")),
                attendance: Number(data.get("attendance")),
              },
            });
            setEventModal(false);
            toast.success("تم إنشاء الحدث وتجهيز خريطة السلامة");
          }}
        >
          <label className="field-label">
            اسم الحدث
            <input
              className="field-input"
              name="name"
              required
              placeholder="بطولة المدارس لكرة القدم"
              maxLength={100}
            />
          </label>
          <label className="field-label">
            التاريخ
            <input
              className="field-input"
              type="date"
              name="date"
              defaultValue={state.event.date}
              required
            />
          </label>
          <label className="field-label">
            المكان
            <input
              className="field-input"
              name="venue"
              required
              placeholder="اسم الملعب"
              maxLength={100}
            />
          </label>
          <label className="field-label">
            الحضور المتوقع
            <input
              className="field-input"
              type="number"
              name="attendance"
              min="1"
              max="100000"
              defaultValue="250"
              required
            />
          </label>
          <p className="text-xs text-warning my-3">سيتم بدء حدث جديد بدون بلاغات الحدث الحالي.</p>
          <Button type="submit" variant="safe" className="w-full">
            <Plus />
            إنشاء الحدث
          </Button>
        </form>
      </Modal>
      <Modal
        open={reportModal}
        onClose={() => setReportModal(false)}
        title="كيف يمكننا مساعدتك؟"
        description="اختر نوع البلاغ وأرسله لفريق السلامة."
      >
        <div className="category-grid">
          {(Object.keys(categories) as Category[]).map((c) => {
            const Icon = categoryIcons[c];
            return (
              <Button
                key={c}
                variant={selected === c ? "soft" : "outline"}
                onClick={() => setSelected(c)}
              >
                <Icon />
                {categories[c].label}
              </Button>
            );
          })}
        </div>
        <label className="field-label">
          الموقع
          <select className="field-input" value={zone} onChange={(e) => setZone(e.target.value)}>
            {["المدرج الشرقي", "المدرج الغربي", "مخرج A", "مخرج B", "مخرج C"].map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </label>
        <label className="field-label">
          ملاحظة (اختياري)
          <input
            className="field-input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="تفاصيل مختصرة تساعد الفريق"
            maxLength={200}
          />
        </label>
        <Button variant="safe" className="w-full h-11" disabled={!selected} onClick={submitReport}>
          <Send />
          إرسال البلاغ الآن
        </Button>
      </Modal>
      <Modal
        open={emergencyModal}
        onClose={() => setEmergencyModal(false)}
        title="تأكيد الإخلاء الطارئ"
        description="سيظهر تنبيه إخلاء كامل لجميع الجمهور والمتطوعين. لا تفعّل هذا الإجراء إلا عند الحاجة."
      >
        <div className="bg-danger-soft p-4 rounded-md text-destructive text-sm flex items-center gap-3">
          <Siren />
          {nearestOpenExit(state.exits)
            ? `سيتم توجيه الحاضرين إلى مخرج ${nearestOpenExit(state.exits)} ونقطة التجمع الآمنة.`
            : "لا توجد مخارج مفتوحة؛ سيتلقى الجمهور تعليمات انتظار فريق السلامة."}
        </div>
        <div className="flex gap-3 mt-3">
          <Button
            variant="emergency"
            className="flex-1"
            onClick={() => {
              dispatch({ type: "evacuation", active: true });
              setEmergencyModal(false);
              alertSound();
              toast.error("تم تفعيل الإخلاء الطارئ");
            }}
          >
            <Siren />
            تأكيد الإخلاء الفوري
          </Button>
          <Button variant="outline" onClick={() => setEmergencyModal(false)}>
            إلغاء
          </Button>
        </div>
      </Modal>
      <Modal
        open={exitModal !== null}
        onClose={() => setExitModal(null)}
        title={`حالة مخرج ${exitModal ?? ""}`}
        description="حدد الحالة الحالية للمخرج. سيتم تحديث خريطة الجمهور فوراً."
      >
        <div className="grid gap-3">
          {(["open", "crowded", "closed"] as ExitStatus[]).map((s) => (
            <Button
              key={s}
              variant={s === "open" ? "soft" : s === "crowded" ? "warning" : "emergency"}
              onClick={() => {
                if (!exitModal) return;
                dispatch({ type: "exit", id: exitModal, status: s });
                setExitModal(null);
                toast.success("تم تحديث حالة المخرج");
              }}
            >
              {s === "open" ? <DoorOpen /> : s === "crowded" ? <Users /> : <X />}
              {s === "open" ? "مفتوح" : s === "crowded" ? "مزدحم" : "مغلق"}
              {exitModal && state.exits[exitModal] === s && <Check className="mr-auto" />}
            </Button>
          ))}
        </div>
      </Modal>
      <Modal
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={detail ? incidentLabel(detail) : "إدارة البلاغ"}
        description={
          detail
            ? `${detail.zone} · ${timeAgo(detail.createdAt)} · ${detail.source === "ai" ? "رصد ذكاء اصطناعي (محاكاة)" : detail.source === "volunteer" ? "بلاغ متطوع" : "بلاغ يدوي"}`
            : ""
        }
      >
        {detail && (
          <>
            <div className="flex gap-3">
              <ReportBadge report={detail} />
              {detail.confidence && (
                <span className="badge badge-info">ثقة {detail.confidence}%</span>
              )}
              {detail.assigned && (
                <span className="badge badge-neutral">مسند إلى {detail.assigned}</span>
              )}
            </div>
            <div className="incident-detail-meta">
              <span>المصدر: {detail.source === "ai" ? "DEMO / SIMULATION" : detail.source === "volunteer" ? "متطوع" : "يدوي"}</span>
              <span>الكاميرا: {detail.cameraId ?? "—"}</span><span>الخطورة: {severityLabels[detail.severity ?? "high"]}</span>
              <span>وقت الرصد: {new Date(detail.createdAt).toLocaleString("ar-SA")}</span>
              <span>{detail.queued ? "محفوظ محلياً — لم يتم التسليم" : "تم التسليم للوحة المحلية"}</span>
              <span>المباشرة: {detail.respondedAt ? new Date(detail.respondedAt).toLocaleTimeString("ar-SA") : "لم تتم بعد"}</span>
              <span>الإغلاق: {detail.resolvedAt ? new Date(detail.resolvedAt).toLocaleTimeString("ar-SA") : "—"}</span>
            </div>
            {detail.source === "ai" && !detail.queued && detail.status !== "closed" && <div className="verification-actions">
              <Button variant="soft" onClick={() => verify(detail, "verified")}><ShieldCheck />تأكيد بعد التحقق الميداني</Button>
              <Button variant="outline" onClick={() => verify(detail, "false_alarm")}><X />إنذار كاذب</Button>
              <p className="text-muted-foreground text-xs">تنبؤ محاكاة؛ لا يفعّل الإخلاء تلقائياً.</p>
            </div>}
            <StadiumMap state={state} selectedIncident={detail.id} />
            <label className="field-label">
              ملاحظة المتابعة
              <textarea
                className="field-input"
                rows={3}
                value={volunteerNote}
                onChange={(e) => setVolunteerNote(e.target.value)}
                maxLength={300}
              />
            </label>
            {detail.status !== "closed" && !detail.queued && (
              <div className="flex flex-wrap gap-2">
                {role !== "volunteer" && <label className="field-label">إسناد المتطوع<select aria-label="إسناد المتطوع" className="field-input" value={detail.assigned} onChange={(e) => { dispatch({ type: "assign", id: detail.id, assigned: e.target.value }); setDetail({ ...detail, assigned: e.target.value }); }}><option value="">بانتظار متطوع متاح</option>{volunteers.map((v) => <option key={v.name}>{v.name}</option>)}</select></label>}
                {detail.status === "open" && (
                  <Button variant="safe" onClick={() => resolve(detail, "progress")}>
                    <Check />
                    تمت المباشرة
                  </Button>
                )}
                <Button variant="soft" onClick={() => resolve(detail, "closed")}>
                  <CheckCheck />
                  إغلاق البلاغ
                </Button>
              </div>
            )}
            {detail.status === "closed" && (
              <p className="text-safe text-sm">{verificationOf(detail) === "false_alarm" ? "أُغلق كإنذار كاذب." : "تمت معالجة هذا البلاغ وإغلاقه."}</p>
            )}
          </>
        )}
      </Modal>
      <Modal
        open={qrModal}
        onClose={() => setQrModal(false)}
        title="رمز دخول الجمهور"
        description={`${state.event.name} — ${state.event.venue}`}
      >
        <div className="text-center qr-print">
          {qr && <img className="size-52 mx-auto" src={qr} alt="رمز QR لفتح واجهة الجمهور" />}
          <p className="text-xs text-muted-foreground my-3">رصد آمن… لكل مباراة</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button variant="safe" onClick={() => void share()}>
              <ExternalLink />
              مشاركة الرابط
            </Button>
            <Button variant="outline" onClick={() => window.print()}>
              <Printer />
              طباعة الرمز
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setQrModal(false);
                changeRole("spectator");
              }}
            >
              <Eye />
              معاينة الجمهور
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
