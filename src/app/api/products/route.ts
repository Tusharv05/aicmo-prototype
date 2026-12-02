import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { leads, messages, products, questions } from "@/db/schema";
import { SsrfError, validatePublicUrlSyntax } from "@/lib/ssrf";
import { generateId } from "@/lib/utils";
import { getOpenBlockingQuestions } from "@/lib/workflows/guards";

export async function GET() {
  await ensureDbReady();

  const allProducts = await db
    .select()
    .from(products)
    .orderBy(desc(products.createdAt));

  const allQuestions = await db.select().from(questions);
  const allLeads = await db.select().from(leads);
  const allMessages = await db.select().from(messages);

  const enriched = allProducts.map((product) => {
    const pQuestions = allQuestions.filter((q) => q.productId === product.id);
    const pLeads = allLeads.filter((l) => l.productId === product.id);
    const leadIds = new Set(pLeads.map((l) => l.id));
    const pMessages = allMessages.filter((m) => leadIds.has(m.leadId));

    return {
      ...product,
      counts: {
        openBlockingQuestions: getOpenBlockingQuestions(pQuestions).length,
        leads: pLeads.length,
        pendingDrafts: pMessages.filter(
          (m) => m.direction === "outbound" && m.status === "pending"
        ).length,
        sentEmails: pMessages.filter(
          (m) => m.direction === "outbound" && m.status === "sent"
        ).length,
        replies: pMessages.filter((m) => m.direction === "inbound").length,
      },
    };
  });

  return NextResponse.json({
    products: enriched,
    aiProvider: process.env.AI_PROVIDER ?? "mock",
    inboxProvider: process.env.INBOX_PROVIDER ?? "mock",
  });
}

export async function POST(request: Request) {
  await ensureDbReady();

  try {
    const body = (await request.json()) as {
      name?: string;
      url?: string;
      notes?: string;
    };

    const rawUrl = body.url?.trim() ?? "";
    if (!rawUrl) {
      return NextResponse.json(
        { error: "Product URL is required." },
        { status: 400 }
      );
    }

    // Reject private/internal IPs and invalid URLs immediately
    const parsedUrl = validatePublicUrlSyntax(rawUrl);

    const derivedName =
      body.name?.trim() ||
      parsedUrl.hostname
        .replace(/^www\./, "")
        .split(".")[0]
        .replace(/[-_]/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const now = new Date();
    const record = {
      id: generateId("prod"),
      name: derivedName,
      url: parsedUrl.href,
      notes: body.notes?.trim() ?? "",
      status: "researching" as const,
      researchSummary: null,
      researchError: null,
      createdAt: now,
      updatedAt: now,
    };

    await db.insert(products).values(record);

    return NextResponse.json({ product: record }, { status: 201 });
  } catch (err) {
    if (err instanceof SsrfError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const message = err instanceof Error ? err.message : "Failed to create product.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
