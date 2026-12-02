import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  briefs,
  knowledgeItems,
  products,
  questions,
  usageEvents,
} from "@/db/schema";
import { getAIProvider } from "@/lib/ai";
import { generateId } from "@/lib/utils";
import { BriefGuardError, canFinishBrief, getOpenBlockingQuestions } from "./guards";

export async function generateProductBrief(productId: string) {
  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  const product = productRows[0];
  if (!product) {
    throw new BriefGuardError("Product not found.");
  }

  const allQuestions = await db
    .select()
    .from(questions)
    .where(eq(questions.productId, productId));

  if (!canFinishBrief(allQuestions)) {
    const openBlocking = getOpenBlockingQuestions(allQuestions);
    throw new BriefGuardError(
      `Cannot generate brief: ${openBlocking.length} blocking question(s) still unresolved.`
    );
  }

  const allKnowledge = await db
    .select()
    .from(knowledgeItems)
    .where(eq(knowledgeItems.productId, productId));

  const ai = getAIProvider();
  const generated = await ai.generateBrief({
    productName: product.name,
    productUrl: product.url,
    founderNotes: product.notes,
    knowledge: allKnowledge.map((k) => ({
      type: k.type,
      title: k.title,
      text: k.text,
    })),
    resolvedQuestions: allQuestions.map((q) => ({
      text: q.text,
      category: q.category,
      status: q.status,
      answer: q.answer,
      suggestedAssumption: q.suggestedAssumption,
      assumptionAccepted: q.assumptionAccepted,
    })),
  });

  const existingBriefs = await db
    .select()
    .from(briefs)
    .where(eq(briefs.productId, productId))
    .orderBy(desc(briefs.version));

  const nextVersion = (existingBriefs[0]?.version ?? 0) + 1;

  // Mark any existing draft briefs as superseded so there's a clean version history
  for (const existing of existingBriefs) {
    if (existing.status === "draft") {
      await db
        .update(briefs)
        .set({ status: "superseded" })
        .where(eq(briefs.id, existing.id));
    }
  }

  const newBrief = {
    id: generateId("brief"),
    productId,
    version: nextVersion,
    status: "draft" as const,
    icp: generated.icp,
    pains: generated.pains,
    offer: generated.offer,
    proof: generated.proof,
    tone: generated.tone,
    cta: generated.cta,
    channels: JSON.stringify(generated.channels),
    assumptions: JSON.stringify(generated.assumptions),
    createdAt: new Date(),
  };

  await db.insert(briefs).values(newBrief);

  await db.insert(usageEvents).values({
    id: generateId("ue"),
    productId,
    tokens: generated.tokens,
    kind: "brief_generate",
    createdAt: new Date(),
  });

  if (product.status !== "active") {
    await db
      .update(products)
      .set({ status: "brief_ready", updatedAt: new Date() })
      .where(eq(products.id, productId));
  }

  return newBrief;
}

export async function regenerateProductBrief(productId: string) {
  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  const product = productRows[0];
  if (!product) {
    throw new BriefGuardError("Product not found.");
  }
  if (product.status !== "brief_ready") {
    throw new BriefGuardError(
      `Regenerate is only available while product status is "brief_ready" (current status: "${product.status}").`
    );
  }
  return generateProductBrief(productId);
}

export async function approveProductBrief(productId: string, briefId: string) {
  const targetRows = await db
    .select()
    .from(briefs)
    .where(and(eq(briefs.id, briefId), eq(briefs.productId, productId)));
  const target = targetRows[0];
  if (!target) {
    throw new BriefGuardError("Brief not found for this product.");
  }

  // Supersede any previously approved versions (never edit in place)
  await db
    .update(briefs)
    .set({ status: "superseded" })
    .where(and(eq(briefs.productId, productId), eq(briefs.status, "approved")));

  await db
    .update(briefs)
    .set({ status: "approved" })
    .where(eq(briefs.id, briefId));

  await db
    .update(products)
    .set({ status: "active", updatedAt: new Date() })
    .where(eq(products.id, productId));

  return { ...target, status: "approved" as const };
}
