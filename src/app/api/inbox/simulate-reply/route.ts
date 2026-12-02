import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { ingestInboundReply } from "@/lib/workflows/replies";

const DEFAULT_SIMULATED_REPLY = `Hi there,

Thanks for reaching out—this actually landed right as we are wrapping up month-end close. Could you share how onboarding works and whether we can test it with read-only access first?

Best,`;

export async function POST(request: Request) {
  await ensureDbReady();

  try {
    const body = (await request.json()) as {
      leadId?: string;
      replyBody?: string;
      subject?: string;
    };

    if (!body.leadId) {
      return NextResponse.json(
        { error: "Select a lead to simulate a reply from." },
        { status: 400 }
      );
    }

    const result = await ingestInboundReply({
      leadId: body.leadId,
      subject: body.subject,
      body: body.replyBody?.trim() || DEFAULT_SIMULATED_REPLY,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to simulate reply.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
