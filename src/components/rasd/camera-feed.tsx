import { useEffect, useRef, useState } from "react";
import { ArrowUpLeft, Camera, ScanLine, VideoOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { categories, type Category } from "@/lib/rasd-state";
import stadium from "@/assets/rasd-stadium.asset.json";
interface Props {
  detection: Category | null;
  simulation?: boolean;
  onOpen?: () => void;
}
export function CameraFeed({ detection, simulation = true, onOpen }: Props) {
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
          {simulation ? "محاكاة مباشرة" : "كاميرا مباشرة"}
        </span>
      </div>
      <div className="camera-viewport">
        {simulation ? (
          <img src={stadium.url} alt="مدرجات ملعب كرة القدم في حائل — مشهد محاكاة الكاميرا" />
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
                  {categories[detection].label} · {categories[detection].confidence}%
                </span>
              </div>
            )}
          </>
        )}
        <div className="camera-tag">
          <span className="status-dot" />
          CAM 01 <span className="opacity-60">|</span> {simulation ? "SIMULATION" : "LIVE"}
        </div>
        <span className="camera-area">المدرج الشرقي</span>
        <span className="camera-time" dir="ltr">
          {clock || "--:--:--"} · 1080p
        </span>
      </div>
      <div className="camera-info">
        <div className="density-label">
          <span>
            كثافة الحشود <span className="text-muted-foreground">(محاكاة)</span>
          </span>
          <strong className={detection === "crowd" ? "text-destructive" : "text-safe"}>
            {detection === "crowd" ? "86% — مرتفعة" : "38% — طبيعية"}
          </strong>
        </div>
        <div className="density-track">
          <div className={`density-fill ${detection === "crowd" ? "dense" : ""}`} />
        </div>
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
