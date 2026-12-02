import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentSettings, leads, messages } from "@/db/schema";
import { getInboxProvider } from "@/lib/inbox";
import { assertMessageCanSend, SendGuardError } from "./guards";

/**
 * Re-reads message state directly from the database and enforces that ONLY
 * status === "approved" outbound messages can be sent, regardless of autonomy setting.
 */
export async function sendApprovedMessage(messageId: string) {
  const settingsRows = await db
    .select()
    .from(agentSettings)
    .where(eq(agentSettings.id, "default"));
  const autonomy = settingsRows[0]?.autonomy ?? "draft";

  // Always re-read fresh DB state
  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.id, messageId));
  const message = msgRows[0];

  assertMessageCanSend(message, autonomy);

  const leadRows = await db
    .select()
    .from(leads)
    .where(eq(leads.id, message.leadId));
  const lead = leadRows[0];
  if (!lead) {
    throw new SendGuardError("Associated lead not found.");
  }

  const inbox = getInboxProvider();
  const sendResult = await inbox.sendEmail({
    to: lead.email,
    subject: message.subject,
    body: message.body,
    threadId: message.gmailThreadId,
  });

  const sentAt = new Date();
  await db
    .update(messages)
    .set({
      status: "sent",
      gmailThreadId: sendResult.gmailThreadId,
      gmailMessageId: sendResult.gmailMessageId,
      sentAt,
    })
    .where(eq(messages.id, messageId));

  if (lead.stage === "new" || lead.stage === "drafted") {
    await db
      .update(leads)
      .set({ stage: "sent", updatedAt: sentAt })
      .where(eq(leads.id, lead.id));
  }

  return {
    ...message,
    status: "sent" as const,
    gmailThreadId: sendResult.gmailThreadId,
    gmailMessageId: sendResult.gmailMessageId,
    sentAt,
  };
}

/**
 * Explicit human "Approve & send" action:
 * 1. Verifies message is pending (not rejected or already sent)
 * 2. Transitions status to "approved"
 * 3. Calls sendApprovedMessage which re-reads DB state and sends.
 */
export async function approveAndSendMessage(messageId: string) {
  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.id, messageId));
  const message = msgRows[0];

  if (!message) {
    throw new SendGuardError("Message not found.");
  }
  if (message.direction !== "outbound") {
    throw new SendGuardError("Cannot approve an inbound message.");
  }
  if (message.status === "rejected") {
    throw new SendGuardError("Rejected messages cannot be approved or sent.");
  }
  if (message.status === "sent") {
    throw new SendGuardError("Message has already been sent.");
  }

  await db
    .update(messages)
    .set({ status: "approved" })
    .where(eq(messages.id, messageId));

  return sendApprovedMessage(messageId);
}

export async function rejectMessage(messageId: string) {
  const msgRows = await db
    .select()
    .from(messages)
    .where(eq(messages.id, messageId));
  const message = msgRows[0];

  if (!message) {
    throw new SendGuardError("Message not found.");
  }
  if (message.status === "sent") {
    throw new SendGuardError("Cannot reject a message that was already sent.");
  }

  await db
    .update(messages)
    .set({ status: "rejected" })
    .where(eq(messages.id, messageId));

  return { ...message, status: "rejected" as const };
}
