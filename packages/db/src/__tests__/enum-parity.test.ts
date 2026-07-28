import { describe, expect, it } from "vitest";
import {
  AlertSeverity,
  AlertType,
  DoseStatus,
  Lang,
  MoodTag,
  Risk,
  SourceChannel,
} from "@prisma/client";
import {
  ALERT_SEVERITIES,
  ALERT_TYPES,
  DOSE_STATUSES,
  LANGS,
  MOOD_TAGS,
  RISKS,
  SOURCE_CHANNELS,
} from "@kakicare/shared";

// Prisma enums and shared TS unions must never drift (they meet in every
// ScamCheck/Alert write). Purely type-level checks can't catch a migration
// applied without updating shared — this runtime parity test can.
describe("Prisma enum ↔ shared union parity", () => {
  it("Lang", () => {
    expect(Object.values(Lang).sort()).toEqual([...LANGS].sort());
  });
  it("Risk", () => {
    expect(Object.values(Risk).sort()).toEqual([...RISKS].sort());
  });
  it("SourceChannel", () => {
    expect(Object.values(SourceChannel).sort()).toEqual([...SOURCE_CHANNELS].sort());
  });
  it("AlertType", () => {
    expect(Object.values(AlertType).sort()).toEqual([...ALERT_TYPES].sort());
  });
  it("AlertSeverity", () => {
    expect(Object.values(AlertSeverity).sort()).toEqual([...ALERT_SEVERITIES].sort());
  });
  it("DoseStatus", () => {
    expect(Object.values(DoseStatus).sort()).toEqual([...DOSE_STATUSES].sort());
  });
  it("MoodTag", () => {
    expect(Object.values(MoodTag).sort()).toEqual([...MOOD_TAGS].sort());
  });
});
