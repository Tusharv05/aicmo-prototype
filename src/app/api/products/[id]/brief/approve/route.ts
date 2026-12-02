import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { approveProductBrief } from "@/lib/workflows/brief";
import { BriefGuardError } from "@/lib/workflows/guards";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  try {
    const body = (await request.json()) as { briefId?: string };
    if (!body.briefId) {
      return NextResponse.json(
        { error: "briefId is required." },
        { status: 400 }
      );
    }

    const approved = await approveProductBrief(productId, body.briefId);
    return NextResponse.json({ brief: approved });
  } catch (err) {
    if (err instanceof BriefGuardError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Failed to approve brief.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
