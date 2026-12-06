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
