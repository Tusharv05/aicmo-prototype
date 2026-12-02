import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { leads, messages, products } from "@/db/schema";
import { getInboxProvider } from "@/lib/inbox";

export async function GET() {
  await ensureDbReady();
  const inbox = getInboxProvider();
  const status = await inbox.getStatus();

  const allLeads = await db.select().from(leads).orderBy(desc(leads.updatedAt));
  const allProducts = await db.select().from(products);
  const allMessages = await db
    .select()
    .from(messages)
    .orderBy(desc(messages.createdAt));

  const productMap = new Map(allProducts.map((p) => [p.id, p]));

  const sentOrRepliedLeads = allLeads
    .filter((l) => l.stage === "sent" || l.stage === "replied")
    .map((l) => ({
      ...l,
      productName: productMap.get(l.productId)?.name ?? "Unknown product",
    }));

  const recentInbound = allMessages
    .filter((m) => m.direction === "inbound")
    .slice(0, 15)
    .map((m) => {
      const lead = allLeads.find((l) => l.id === m.leadId);
      const product = lead ? productMap.get(lead.productId) : undefined;
      return {
        ...m,
        leadName: lead?.name || lead?.email || "Unknown",
        leadEmail: lead?.email || "",
        leadCompany: lead?.company || "",
        productId: lead?.productId || "",
        productName: product?.name || "",
      };
    });

  return NextResponse.json({
    status,
    sentOrRepliedLeads,
    recentInbound,
  });
}
