import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { regenerateProductBrief } from "@/lib/workflows/brief";
import { BriefGuardError } from "@/lib/workflows/guards";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  try {
    const brief = await regenerateProductBrief(productId);
    return NextResponse.json({ brief });
  } catch (err) {
    if (err instanceof BriefGuardError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message =
      err instanceof Error ? err.message : "Failed to regenerate brief.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
