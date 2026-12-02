import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { SendGuardError } from "@/lib/workflows/guards";
import { rejectMessage } from "@/lib/workflows/send";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: messageId } = await context.params;

  try {
    const rejected = await rejectMessage(messageId);
    return NextResponse.json({ message: rejected });
  } catch (err) {
    if (err instanceof SendGuardError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Failed to reject message.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
