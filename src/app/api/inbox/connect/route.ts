import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { getInboxProvider } from "@/lib/inbox";

export async function POST(request: Request) {
  await ensureDbReady();
  const inbox = getInboxProvider();

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: "connect" | "disconnect";
      email?: string;
    };

    const status =
      body.action === "disconnect"
        ? await inbox.disconnect()
        : await inbox.connect(body.email?.trim() || "founder@pulseledger.io");

    return NextResponse.json({ status });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update inbox connection.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
