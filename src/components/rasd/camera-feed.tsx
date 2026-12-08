import { useEffect, useRef, useState } from "react";
import { ArrowUpLeft, Camera, ScanLine, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cameras, cameraDensity, incidentLabel, severityLabels, verificationLabels, verificationOf, type RasdState } from "@/lib/rasd-state";
import stadium from "@/assets/rasd-stadium.asset.json";
interface Props {
  state: RasdState;
  cameraId?: string;
  simulation?: boolean;
  onOpen?: () => void;
}
export function CameraFeed({ state, cameraId = "CAM 01", simulation = true, onOpen }: Props) {
  const camera = cameras.find((c) => c.id === cameraId) ?? cameras[0];
  const density = cameraDensity(state, camera.id);
  const detection = state.reports.find((r) => r.source === "ai" && !r.queued && r.status !== "closed" && (r.cameraId ?? "CAM 01") === camera.id);
  const video = useRef<HTMLVideoElement>(null);
  const [cameraError, setCameraError] = useState("");
  const [clock, setClock] = useState("");
  useEffect(() => {
    const update = () =>
      setClock(new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Riyadh" }));
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (simulation) {
      setCameraError("");
      return;
    }
    let active = true;
    let stream: MediaStream | null = null;
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error();
        const result = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (!active) {
          result.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = result;
        if (video.current) {
          video.current.srcObject = result;
          await video.current.play();
        }
        setCameraError("");
      } catch {
        if (active) setCameraError("تعذر فتح الكاميرا. اسمح بالوصول إليها أو فعّل وضع المحاكاة.");
      }
    };
    void start();
    return () => {
      active = false;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [simulation]);
  return (
    <section className="panel">
      <div className="panel-heading">
        <h3>
          <Camera />
          رصد الكاميرا
        </h3>
        <span className="badge badge-safe">
          <span className="status-dot" />
          {simulation ? "DEMO / SIMULATION" : "كاميرا · الرصد محاكاة"}
        </span>
      </div>
      <div className={`camera-viewport ${simulation ? "simulated-feed" : ""}`}>
        {simulation ? (
         <img
  src={stadium.url.startsWith("/") ? `${import.meta.env.BASE_URL}${stadium.url.slice(1)}` : stadium.url}
  alt="مدرجات ملعب كرة القدم في حائل — مشهد محاكاة الكاميرا"
/>
        ) : (
          <video ref={video} autoPlay playsInline muted />
        )}
        <div className="camera-tint" />
        {cameraError ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-topbar-foreground text-xs">
            <VideoOff className="size-8" />
            {cameraError}
          </div>
        ) : (
          <>
            <div className="detect-box" />
            <div className="detect-box box-two" />
            <div className="detect-box box-three" />
            {detection && (
              <div className="detect-box alert-box">
                <span className="detect-label">
                  {incidentLabel(detection)} · {detection.confidence}% · DEMO
                </span>
              </div>
            )}
          </>
        )}
        <div className="camera-tag">
          <span className="status-dot" />
          {camera.id} <span className="opacity-60">|</span> {simulation ? "SIMULATION" : "LIVE / AI DEMO"}
        </div>
        <span className="camera-area">{camera.zone}</span>
        <span className="camera-time" dir="ltr">
          {clock || "--:--:--"} · 1080p
        </span>
      </div>
      <div className="camera-info">
        <div className="density-label">
          <span>
            كثافة الحشود <span className="text-muted-foreground">(محاكاة)</span>
          </span>
          <strong className={density >= 80 ? "text-destructive" : "text-safe"}>
            {density}% — {density >= 80 ? "مرتفعة" : "طبيعية"}
          </strong>
        </div>
        <div className="density-track">
          <div className={`density-fill ${density >= 80 ? "dense" : ""}`} style={{ width: `${density}%` }} />
        </div>
        {detection && <div className="camera-alert-summary"><span className={`badge ${detection.severity === "critical" ? "badge-danger" : "badge-warning"}`}>خطر {severityLabels[detection.severity ?? "high"]}</span><span className="badge badge-info">{verificationLabels[verificationOf(detection)]}</span><span>ثقة {detection.confidence}% · محاكاة</span></div>}
        <div className="camera-bottom">
          <span className="flex items-center gap-1">
            <ScanLine className="size-3 text-safe" />{" "}
            {detection ? "تم رصد حالة تستدعي الانتباه" : "لا توجد حالات جديدة في المحاكاة"}
          </span>
          {onOpen && (
            <Button variant="link" onClick={onOpen}>
              فتح المراقبة
              <ArrowUpLeft />
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
