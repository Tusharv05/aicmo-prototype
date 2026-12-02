import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { SendGuardError } from "@/lib/workflows/guards";
import { sendApprovedMessage } from "@/lib/workflows/send";

/**
 * Direct send endpoint — enforces the hard server-side send guard.
 * Re-reads DB state and refuses any message that is not status === "approved".
 */
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: messageId } = await context.params;

  try {
    const sent = await sendApprovedMessage(messageId);
    return NextResponse.json({ message: sent });
  } catch (err) {
    if (err instanceof SendGuardError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    const message = err instanceof Error ? err.message : "Failed to send message.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
