import { NextResponse } from "next/server";
import { ensureDbReady } from "@/db";
import { SsrfError } from "@/lib/ssrf";
import { runProductResearch } from "@/lib/workflows/research";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id } = await context.params;

  try {
    const result = await runProductResearch(id);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof SsrfError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Research failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
