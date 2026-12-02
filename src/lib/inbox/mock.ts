import { eq } from "drizzle-orm";
import { db } from "@/db";
import { agentSettings } from "@/db/schema";
import { generateId } from "@/lib/utils";
import type {
  InboundReplyEvent,
  InboxConnectionStatus,
  InboxProvider,
  SendEmailInput,
  SendEmailResult,
} from "./types";

export class MockInboxProvider implements InboxProvider {
  readonly providerName = "mock" as const;

  async getStatus(): Promise<InboxConnectionStatus> {
    const rows = await db
      .select()
      .from(agentSettings)
      .where(eq(agentSettings.id, "default"));
    const settings = rows[0];
    return {
      provider: "mock",
      connected: settings?.inboxConnected ?? true,
      email: settings?.inboxEmail ?? "founder@pulseledger.io",
      lastPolledAt: settings?.lastPolledAt ?? null,
    };
  }

  async connect(email = "founder@pulseledger.io"): Promise<InboxConnectionStatus> {
    await db
      .update(agentSettings)
      .set({
        inboxConnected: true,
        inboxEmail: email,
        inboxProvider: "mock",
      })
      .where(eq(agentSettings.id, "default"));
    return this.getStatus();
  }

  async disconnect(): Promise<InboxConnectionStatus> {
    await db
      .update(agentSettings)
      .set({ inboxConnected: false })
      .where(eq(agentSettings.id, "default"));
    return this.getStatus();
  }

  async sendEmail(input: SendEmailInput): Promise<SendEmailResult> {
    const status = await this.getStatus();
    if (!status.connected) {
      throw new Error("Inbox is not connected. Connect Gmail in the Inbox tab first.");
    }
    return {
      gmailThreadId: input.threadId || generateId("mock_thread"),
      gmailMessageId: generateId("mock_msg"),
    };
  }

  async pollReplies(): Promise<InboundReplyEvent[]> {
    await db
      .update(agentSettings)
      .set({ lastPolledAt: new Date() })
      .where(eq(agentSettings.id, "default"));
    // In mock mode, real external replies aren't fetched; use "Simulate reply" to inject one.
    return [];
  }
}
