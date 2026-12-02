export interface InboxConnectionStatus {
  provider: "mock" | "gmail";
  connected: boolean;
  email: string;
  lastPolledAt: Date | null;
}

export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
  threadId?: string | null;
}

export interface SendEmailResult {
  gmailThreadId: string;
  gmailMessageId: string;
}

export interface InboundReplyEvent {
  fromEmail: string;
  subject: string;
  body: string;
  gmailThreadId: string;
  gmailMessageId: string;
}

export interface InboxProvider {
  readonly providerName: "mock" | "gmail";
  getStatus(): Promise<InboxConnectionStatus>;
  connect(email?: string): Promise<InboxConnectionStatus>;
  disconnect(): Promise<InboxConnectionStatus>;
  sendEmail(input: SendEmailInput): Promise<SendEmailResult>;
  pollReplies(): Promise<InboundReplyEvent[]>;
}
