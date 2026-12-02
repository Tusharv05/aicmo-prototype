import { eq } from "drizzle-orm";
import { db } from "@/db";
import {
  knowledgeItems,
  products,
  questions,
  usageEvents,
} from "@/db/schema";
import { getAIProvider } from "@/lib/ai";
import { fetchProductSite } from "@/lib/fetcher";
import { generateId } from "@/lib/utils";
import { canFinishBrief } from "./guards";
import { generateProductBrief } from "./brief";

export async function runProductResearch(productId: string) {
  const rows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  const product = rows[0];
  if (!product) {
    throw new Error("Product not found.");
  }

  await db
    .update(products)
    .set({ status: "researching", researchError: null, updatedAt: new Date() })
    .where(eq(products.id, productId));

  try {
    // 1. Fetch product site (enforces SSRF protection, page & size limits; bundled pages in mock mode)
    const pages = await fetchProductSite(product.url, product.name);

    const now = new Date();
    for (const page of pages) {
      await db.insert(knowledgeItems).values({
        id: generateId("ki"),
        productId,
        type: "site_page",
        title: page.title,
        text: page.text,
        sourceUrl: page.url,
        createdAt: now,
      });
    }

    // 2. Run interpret step
    const ai = getAIProvider();
    const interpretation = await ai.interpretResearch({
      productName: product.name,
      productUrl: product.url,
      founderNotes: product.notes,
      pages,
    });

    await db.insert(usageEvents).values({
      id: generateId("ue"),
      productId,
      tokens: interpretation.tokens,
      kind: "research_interpret",
      createdAt: new Date(),
    });

    const insertedQuestions = [];
    for (const q of interpretation.questions) {
      const record = {
        id: generateId("q"),
        productId,
        text: q.text,
        category: q.category,
        blocking: q.blocking,
        status: "open" as const,
        answer: null,
        suggestedAssumption: q.suggestedAssumption,
        assumptionAccepted: false,
        createdAt: new Date(),
      };
      await db.insert(questions).values(record);
      insertedQuestions.push(record);
    }

    await db
      .update(products)
      .set({
        researchSummary: interpretation.summary,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));

    // 3. If any blocking questions exist, pause in needs_answers; otherwise generate brief
    if (!canFinishBrief(insertedQuestions)) {
      await db
        .update(products)
        .set({ status: "needs_answers", updatedAt: new Date() })
        .where(eq(products.id, productId));
      return { status: "needs_answers" as const, questions: insertedQuestions };
    }

    const brief = await generateProductBrief(productId);
    return { status: "brief_ready" as const, brief };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Research failed";
    await db
      .update(products)
      .set({
        status: "needs_answers",
        researchError: message,
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId));
    throw err;
  }
}
