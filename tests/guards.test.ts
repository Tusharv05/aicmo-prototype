import { describe, expect, it } from "vitest";
import {
  assertMessageCanSend,
  canFinishBrief,
  getOpenBlockingQuestions,
  isQuestionResolved,
  SendGuardError,
} from "@/lib/workflows/guards";

describe("Question resolution and brief blocking gate", () => {
  it("blocks brief generation while any blocking question is open", () => {
    const qs = [
      {
        id: "q1",
        blocking: true,
        status: "open" as const,
        answer: null,
        assumptionAccepted: false,
      },
      {
        id: "q2",
        blocking: false,
        status: "open" as const,
        answer: null,
        assumptionAccepted: false,
      },
    ];

    expect(canFinishBrief(qs)).toBe(false);
    expect(getOpenBlockingQuestions(qs)).toHaveLength(1);
  });

  it("does not allow silent defaults for assumed questions unless assumptionAccepted is true", () => {
    expect(
      isQuestionResolved({
        id: "q1",
        blocking: true,
        status: "assumed",
        answer: null,
        assumptionAccepted: false,
      })
    ).toBe(false);

    expect(
      isQuestionResolved({
        id: "q1",
        blocking: true,
        status: "assumed",
        answer: null,
        assumptionAccepted: true,
      })
    ).toBe(true);
  });

  it("allows brief generation once all blocking questions are answered or explicitly assumed (even if optional ones remain open)", () => {
    const qs = [
      {
        id: "q1",
        blocking: true,
        status: "answered" as const,
        answer: "Series A SaaS controllers",
        assumptionAccepted: false,
      },
      {
        id: "q2",
        blocking: true,
        status: "assumed" as const,
        answer: null,
        assumptionAccepted: true,
      },
      {
        id: "q3",
        blocking: false,
        status: "open" as const,
        answer: null,
        assumptionAccepted: false,
      },
    ];

    expect(canFinishBrief(qs)).toBe(true);
  });
});

describe("Human approval send guard", () => {
  it("refuses to send pending or rejected messages even when autonomy is set to send", () => {
    expect(() =>
      assertMessageCanSend(
        { id: "m1", direction: "outbound", status: "pending" },
        "send"
      )
    ).toThrow(SendGuardError);

    expect(() =>
      assertMessageCanSend(
        { id: "m2", direction: "outbound", status: "rejected" },
        "send"
      )
    ).toThrow(SendGuardError);
  });

  it("refuses to send inbound or already-sent messages", () => {
    expect(() =>
      assertMessageCanSend({ id: "m3", direction: "inbound", status: "approved" })
    ).toThrow(SendGuardError);

    expect(() =>
      assertMessageCanSend({ id: "m4", direction: "outbound", status: "sent" })
    ).toThrow(SendGuardError);
  });

  it("allows sending only when outbound message status is approved", () => {
    expect(() =>
      assertMessageCanSend(
        { id: "m5", direction: "outbound", status: "approved" },
        "draft"
      )
    ).not.toThrow();
  });
});
