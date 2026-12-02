import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { draftEmailsForProduct } from "@/lib/workflows/outreach";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  try {
    let leadIds: string[] | undefined;
    try {
      const body = (await request.json()) as { leadIds?: string[] };
      leadIds = body.leadIds;
    } catch {
      // empty body is valid (drafts for all "new" leads)
    }

    const result = await draftEmailsForProduct(productId, leadIds);
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to draft emails.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
