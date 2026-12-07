import { describe, it, expect } from "vitest";
import {
  initialState,
  reducer,
  makeReport,
  categories,
  nearestOpenExit,
  summary,
} from "./rasd-state";
describe("Rasd safety rules", () => {
  it("preloads the Hail school match with 250 attendees", () => {
    const s = initialState();
    expect(s.event.name).toBe("بطولة مدارس حائل لكرة القدم");
    expect(s.event.venue).toBe("ملعب الحي الرياضي");
    expect(s.event.attendance).toBe(250);
  });
  it("queues offline reports and syncs them on reconnection", () => {
    let s = reducer(initialState(), { type: "connection", online: false });
    s = reducer(s, { type: "report", report: makeReport("injury", "مخرج B", "", "manual") });
    expect(s.reports[0]?.queued).toBe(true);
    expect(summary(s).total).toBe(4);
    s = reducer(s, { type: "connection", online: true });
    expect(s.reports[0]?.queued).toBe(false);
    expect(summary(s).total).toBe(5);
  });
  it("uses requested AI simulation confidence values", () => {
    expect(categories.crowd.confidence).toBe(92);
    expect(categories.injury.confidence).toBe(88);
    expect(categories.exit.confidence).toBe(95);
  });
  it("never recommends a closed or crowded exit", () => {
    expect(nearestOpenExit({ A: "closed", B: "crowded", C: "open" })).toBe("C");
    expect(nearestOpenExit({ A: "closed", B: "crowded", C: "closed" })).toBeNull();
  });
  it("shares evacuation state and allows ending it", () => {
    let s = reducer(initialState(), { type: "evacuation", active: true });
    expect(s.evacuation).toBe(true);
    s = reducer(s, { type: "evacuation", active: false });
    expect(s.evacuation).toBe(false);
  });
  it("records volunteer response and closure with notes", () => {
    let s = initialState();
    s = reducer(s, {
      type: "status",
      id: "R-1004",
      status: "progress",
      assigned: "محمد",
      now: 10000,
    });
    expect(s.reports[0]?.assigned).toBe("محمد");
    s = reducer(s, {
      type: "status",
      id: "R-1004",
      status: "closed",
      note: "تم تأمين المنطقة",
      now: 20000,
    });
    expect(s.reports[0]?.status).toBe("closed");
    expect(s.reports[0]?.note).toBe("تم تأمين المنطقة");
    expect(s.reports[0]?.resolvedAt).toBe(20000);
  });
});

import { makeDetection, detectionEvents, nearestVolunteer, verificationOf, cameraDensity, filterIncidents } from "./rasd-state";
import type { DetectionEvent } from "./rasd-state";

describe("Proactive monitoring demo rules", () => {
  for (const event of ["fighting", "pushing", "overcrowding", "movement"] as DetectionEvent[]) {
    it(`creates a pending ${event} alert with camera, location, timestamp, confidence and risk`, () => {
      const report = makeDetection(event, "CAM 02");
      expect(report.source).toBe("ai");
      expect(report.cameraId).toBe("CAM 02");
      expect(report.zone).toBe("المدرج الغربي");
      expect(report.detectionEvent).toBe(event);
      expect(report.confidence).toBe(detectionEvents[event].confidence);
      expect(report.severity).toBe(detectionEvents[event].severity);
      expect(report.createdAt).toBeGreaterThan(0);
      expect(report.verification).toBe("pending");
    });
  }
  it("never activates evacuation for an unverified simulated prediction", () => {
    const s = reducer(initialState(), { type: "report", report: makeDetection("fighting", "CAM 01") });
    expect(s.evacuation).toBe(false);
    expect(s.reports[0]?.verification).toBe("pending");
  });
  it("assigns the nearest available volunteer and skips busy volunteers", () => {
    const s = initialState();
    expect(nearestVolunteer(s, "المدرج الشرقي")).toBe("خالد");
    const next = reducer(s, { type: "report", report: makeDetection("fighting", "CAM 02") });
    expect(next.reports[0]?.assigned).toBe("سارة");
    expect(nearestVolunteer(next, "المدرج الغربي")).toBe("خالد");
  });
  it("keeps offline AI alerts undelivered and unassigned until sync", () => {
    let s = reducer(initialState(), { type: "connection", online: false });
    s = reducer(s, { type: "report", report: makeDetection("pushing", "CAM 01") });
    expect(s.reports[0]?.queued).toBe(true);
    expect(s.reports[0]?.assigned).toBe("");
    expect(summary(s).total).toBe(4);
    s = reducer(s, { type: "connection", online: true });
    expect(s.reports[0]?.queued).toBe(false);
    expect(s.reports[0]?.assigned).toBe("خالد");
    expect(summary(s).total).toBe(5);
  });
  it("does not double-assign a volunteer when multiple offline alerts sync", () => {
    let s = reducer(initialState(), { type: "connection", online: false });
    for (let i = 0; i < 3; i++) s = reducer(s, { type: "report", report: makeDetection("movement", "CAM 01") });
    s = reducer(s, { type: "connection", online: true });
    expect(s.reports.slice(0, 3).map((r) => r.assigned)).toEqual(["خالد", "سارة", ""]);
  });
  it("tracks verification, response and resolution in shared statistics", () => {
    const report = makeDetection("pushing", "CAM 02");
    let s = reducer(initialState(), { type: "report", report });
    expect(summary(s).verifiedAI).toBe(0);
    s = reducer(s, { type: "verify", id: report.id, verification: "verified", now: report.createdAt });
    expect(summary(s).verifiedAI).toBe(1);
    s = reducer(s, { type: "status", id: report.id, status: "progress", now: report.createdAt + 5000 });
    expect(s.reports[0]?.respondedAt).toBe(report.createdAt + 5000);
    s = reducer(s, { type: "status", id: report.id, status: "closed", now: report.createdAt + 9000 });
    expect(s.reports[0]?.verification).toBe("resolved");
    expect(s.reports[0]?.resolvedAt).toBe(report.createdAt + 9000);
    expect(summary(s).resolved).toBe(2);
    expect(summary(s).verifiedAI).toBe(0);
  });
  it("excludes false alarms from resolved incident counts and restores density", () => {
    const report = makeDetection("overcrowding", "CAM 02");
    let s = reducer(initialState(), { type: "report", report });
    expect(cameraDensity(s, "CAM 02")).toBe(94);
    s = reducer(s, { type: "verify", id: report.id, verification: "false_alarm", now: 1234 });
    expect(s.reports[0]?.status).toBe("closed");
    expect(summary(s).resolved).toBe(1);
    expect(summary(s).rate).toBe(20);
    expect(cameraDensity(s, "CAM 02")).toBe(29);
  });
  it("separates volunteer reports from spectator reports", () => {
    const report = makeReport("injury", "مخرج B", "", "volunteer");
    const s = reducer(initialState(), { type: "report", report });
    expect(summary(s).manual).toBe(2);
    expect(summary(s).volunteer).toBe(1);
    expect(filterIncidents(s.reports, { source: "volunteer", severity: "all", status: "all", zone: "all" }).map((r) => r.id)).toEqual([report.id]);
  });
  it("filters by severity", () => {
    const reports = [makeDetection("movement", "CAM 01"), makeDetection("fighting", "CAM 02")];
    expect(filterIncidents(reports, { source: "all", severity: "critical", status: "all", zone: "all" }).map((r) => r.detectionEvent)).toEqual(["fighting"]);
  });
  it("filters AI verification separately from locally queued delivery", () => {
    const report = makeDetection("fighting", "CAM 02");
    const reports = [report, { ...makeDetection("movement", "CAM 01"), queued: true }];
    expect(filterIncidents(reports, { source: "all", severity: "all", status: "pending", zone: "all" }).map((r) => r.id)).toEqual([report.id]);
    expect(filterIncidents(reports, { source: "all", severity: "all", status: "queued", zone: "all" })).toHaveLength(1);
  });
  it("filters by stadium section", () => {
    const report = makeDetection("pushing", "CAM 02");
    expect(filterIncidents([report, makeDetection("movement", "CAM 03")], { source: "all", severity: "all", status: "all", zone: "المدرج الغربي" }).map((r) => r.id)).toEqual([report.id]);
  });
  it("counts only connected demo cameras", () => {
    expect(summary(initialState()).connectedCameras).toBe(3);
    expect(summary(reducer(initialState(), { type: "connection", online: false })).connectedCameras).toBe(0);
  });
  it("reads legacy local AI reports as pending verification", () => {
    const report = makeReport("crowd", "المدرج الشرقي", "", "ai");
    delete report.verification;
    expect(verificationOf(report)).toBe("pending");
  });
});
