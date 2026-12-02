import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { knowledgeItems, products } from "@/db/schema";
import { generateId } from "@/lib/utils";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  const existing = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  if (!existing[0]) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }

  const body = (await request.json()) as { title?: string; text?: string };
  const title = body.title?.trim() ?? "";
  const text = body.text?.trim() ?? "";

  if (!title || !text) {
    return NextResponse.json(
      { error: "Both title and context text are required." },
      { status: 400 }
    );
  }

  const item = {
    id: generateId("ki"),
    productId,
    type: "manual_context" as const,
    title,
    text,
    sourceUrl: null,
    createdAt: new Date(),
  };

  await db.insert(knowledgeItems).values(item);
  return NextResponse.json({ item }, { status: 201 });
}
