import type { InboxProvider } from "./types";
import { MockInboxProvider } from "./mock";
import { GmailInboxStub } from "./gmail-stub";

export * from "./types";

export function getInboxProvider(): InboxProvider {
  const mode = (process.env.INBOX_PROVIDER ?? "mock").toLowerCase();
  if (mode === "gmail") {
    return new GmailInboxStub();
  }
  return new MockInboxProvider();
}
