import type {
  InboundReplyEvent,
  InboxConnectionStatus,
  InboxProvider,
  SendEmailInput,
  SendEmailResult,
} from "./types";

/**
 * Stub for real Gmail OAuth integration.
 * Replace with googleapis OAuth2 + encrypted token storage when deploying with live Gmail.
 */
export class GmailInboxStub implements InboxProvider {
  readonly providerName = "gmail" as const;

  async getStatus(): Promise<InboxConnectionStatus> {
    const configured = Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    );
    return {
      provider: "gmail",
      connected: false,
      email: configured ? "OAuth ready (not connected)" : "Gmail OAuth not configured",
      lastPolledAt: null,
    };
  }

  async connect(): Promise<InboxConnectionStatus> {
    throw new Error(
      "Gmail OAuth is a stub in this prototype. Set INBOX_PROVIDER=mock (default) to use MockInbox."
    );
  }

  async disconnect(): Promise<InboxConnectionStatus> {
    return this.getStatus();
  }

  async sendEmail(_input: SendEmailInput): Promise<SendEmailResult> {
    throw new Error(
      "Gmail OAuth send is not configured in this prototype. Use INBOX_PROVIDER=mock."
    );
  }

  async pollReplies(): Promise<InboundReplyEvent[]> {
    return [];
  }
}
