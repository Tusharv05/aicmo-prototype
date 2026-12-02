import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { leads } from "@/db/schema";
import { getInboxProvider } from "@/lib/inbox";
import { ingestInboundReply } from "@/lib/workflows/replies";

export async function POST() {
  await ensureDbReady();
  const inbox = getInboxProvider();

  try {
    const events = await inbox.pollReplies();
    let ingestedCount = 0;

    for (const evt of events) {
      const leadRows = await db
        .select()
        .from(leads)
        .where(eq(leads.email, evt.fromEmail.toLowerCase()));
      const lead = leadRows[0];
      if (!lead) continue;

      const res = await ingestInboundReply({
        leadId: lead.id,
        subject: evt.subject,
        body: evt.body,
        gmailMessageId: evt.gmailMessageId,
      });
      if (!res.deduplicated) ingestedCount++;
    }

    const status = await inbox.getStatus();
    return NextResponse.json({
      checkedAt: new Date().toISOString(),
      newReplies: ingestedCount,
      status,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to poll inbox.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
