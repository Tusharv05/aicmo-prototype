import { NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import {
  briefs,
  knowledgeItems,
  leads,
  messages,
  products,
  questions,
} from "@/db/schema";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id } = await context.params;

  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, id));
  const product = productRows[0];

  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const [productKnowledge, productQuestions, productBriefs, productLeads] =
    await Promise.all([
      db
        .select()
        .from(knowledgeItems)
        .where(eq(knowledgeItems.productId, id))
        .orderBy(desc(knowledgeItems.createdAt)),
      db
        .select()
        .from(questions)
        .where(eq(questions.productId, id))
        .orderBy(desc(questions.blocking), asc(questions.createdAt)),
      db
        .select()
        .from(briefs)
        .where(eq(briefs.productId, id))
        .orderBy(desc(briefs.version)),
      db
        .select()
        .from(leads)
        .where(eq(leads.productId, id))
        .orderBy(desc(leads.updatedAt)),
    ]);

  const leadIds = new Set(productLeads.map((l) => l.id));
  const allMessages =
    leadIds.size > 0
      ? (
          await db.select().from(messages).orderBy(asc(messages.createdAt))
        ).filter((m) => leadIds.has(m.leadId))
      : [];

  const parsedBriefs = productBriefs.map((b) => ({
    ...b,
    channels: JSON.parse(b.channels) as string[],
    assumptions: JSON.parse(b.assumptions) as string[],
  }));

  return NextResponse.json({
    product,
    knowledge: productKnowledge,
    questions: productQuestions,
    briefs: parsedBriefs,
    leads: productLeads,
    messages: allMessages,
  });
}
