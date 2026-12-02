import type { AutonomyMode, MessageDirection, MessageStatus, QuestionStatus } from "@/db/schema";

export interface QuestionLike {
  id: string;
  blocking: boolean;
  status: QuestionStatus;
  answer: string | null;
  assumptionAccepted: boolean;
}

export interface MessageLike {
  id: string;
  direction: MessageDirection;
  status: MessageStatus;
}

export class SendGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SendGuardError";
  }
}

export class BriefGuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BriefGuardError";
  }
}

/**
 * A blocking question is resolved ONLY when the user has explicitly provided a non-empty answer
 * OR explicitly accepted the offered assumption. Silent defaults are never allowed.
 */
export function isQuestionResolved(q: QuestionLike): boolean {
  if (q.status === "answered" && Boolean(q.answer?.trim())) {
    return true;
  }
  if (q.status === "assumed" && q.assumptionAccepted) {
    return true;
  }
  return false;
}

export function getOpenBlockingQuestions<T extends QuestionLike>(
  allQuestions: T[]
): T[] {
  return allQuestions.filter((q) => q.blocking && !isQuestionResolved(q));
}

export function canFinishBrief(allQuestions: QuestionLike[]): boolean {
  return getOpenBlockingQuestions(allQuestions).length === 0;
}

/**
 * Version 1 hard rule: ONLY outbound messages with status === "approved" can send.
 * Even if AgentSettings.autonomy is "send", human approval is strictly required.
 */
export function assertMessageCanSend(
  message: MessageLike | null | undefined,
  _autonomy?: AutonomyMode
): void {
  if (!message) {
    throw new SendGuardError("Message not found.");
  }
  if (message.direction !== "outbound") {
    throw new SendGuardError("Cannot send an inbound message.");
  }
  if (message.status === "rejected") {
    throw new SendGuardError(
      "Message was rejected and cannot be sent."
    );
  }
  if (message.status === "sent") {
    throw new SendGuardError("Message has already been sent.");
  }
  if (message.status !== "approved") {
    throw new SendGuardError(
      `Message status is "${message.status}". Only explicitly approved messages can be sent (v1 always requires human approval, regardless of autonomy setting).`
    );
  }
}
