import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import {
  agentSettings,
  leads,
  messages,
  products,
  usageEvents,
  type AutonomyMode,
} from "@/db/schema";

export async function GET() {
  await ensureDbReady();

  const [allProducts, allUsage, allLeads, allMessages, settingsRows] =
    await Promise.all([
      db.select().from(products),
      db.select().from(usageEvents),
      db.select().from(leads),
      db.select().from(messages),
      db.select().from(agentSettings).where(eq(agentSettings.id, "default")),
    ]);

  const settings = settingsRows[0] ?? {
    id: "default",
    autonomy: "draft" as AutonomyMode,
    monthlyTokenBudget: 150000,
    channels: '["email"]',
    inboxConnected: true,
    inboxEmail: "founder@pulseledger.io",
    inboxProvider: "mock",
    lastPolledAt: null,
  };

  const perProduct = allProducts.map((product) => {
    const pUsage = allUsage.filter((u) => u.productId === product.id);
    const tokens = pUsage.reduce((sum, u) => sum + u.tokens, 0);
    const pLeadIds = new Set(
      allLeads.filter((l) => l.productId === product.id).map((l) => l.id)
    );
    const pMessages = allMessages.filter((m) => pLeadIds.has(m.leadId));
    const sends = pMessages.filter(
      (m) => m.direction === "outbound" && m.status === "sent"
    ).length;
    const pendingDrafts = pMessages.filter(
      (m) => m.direction === "outbound" && m.status === "pending"
    ).length;
    const rejectedDrafts = pMessages.filter(
      (m) => m.direction === "outbound" && m.status === "rejected"
    ).length;

    return {
      productId: product.id,
      productName: product.name,
      status: product.status,
      tokens,
      sends,
      pendingDrafts,
      rejectedDrafts,
    };
  });

  const totalTokens = allUsage.reduce((sum, u) => sum + u.tokens, 0);
  const totalSends = perProduct.reduce((sum, p) => sum + p.sends, 0);
  const budgetWarning = totalTokens >= settings.monthlyTokenBudget;

  return NextResponse.json({
    totalTokens,
    totalSends,
    budgetWarning,
    settings: {
      autonomy: settings.autonomy,
      monthlyTokenBudget: settings.monthlyTokenBudget,
      channels: JSON.parse(settings.channels) as string[],
    },
    perProduct,
  });
}

export async function PATCH(request: Request) {
  await ensureDbReady();

  try {
    const body = (await request.json()) as {
      monthlyTokenBudget?: number;
      autonomy?: AutonomyMode;
    };

    const updates: Partial<{
      monthlyTokenBudget: number;
      autonomy: AutonomyMode;
    }> = {};

    if (
      typeof body.monthlyTokenBudget === "number" &&
      Number.isFinite(body.monthlyTokenBudget) &&
      body.monthlyTokenBudget >= 1000
    ) {
      updates.monthlyTokenBudget = Math.floor(body.monthlyTokenBudget);
    }

    if (
      body.autonomy &&
      ["ask", "draft", "send"].includes(body.autonomy)
    ) {
      updates.autonomy = body.autonomy;
    }

    if (Object.keys(updates).length > 0) {
      await db
        .update(agentSettings)
        .set(updates)
        .where(eq(agentSettings.id, "default"));
    }

    const updated = await db
      .select()
      .from(agentSettings)
      .where(eq(agentSettings.id, "default"));

    return NextResponse.json({
      settings: {
        autonomy: updated[0]?.autonomy ?? "draft",
        monthlyTokenBudget: updated[0]?.monthlyTokenBudget ?? 150000,
        channels: JSON.parse(updated[0]?.channels ?? '["email"]') as string[],
      },
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update settings.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
