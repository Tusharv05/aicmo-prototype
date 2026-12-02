import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, ensureDbReady } from "@/db";
import { briefs, knowledgeItems, questions } from "@/db/schema";
import { generateId } from "@/lib/utils";
import { canFinishBrief } from "@/lib/workflows/guards";
import { generateProductBrief } from "@/lib/workflows/brief";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureDbReady();
  const { id: productId } = await context.params;

  try {
    const body = (await request.json()) as {
      answers: Array<{
        questionId: string;
        answer?: string;
        acceptAssumption?: boolean;
      }>;
    };

    if (!Array.isArray(body.answers) || body.answers.length === 0) {
      return NextResponse.json(
        { error: "Provide at least one answer or accepted assumption." },
        { status: 400 }
      );
    }

    for (const item of body.answers) {
      const rows = await db
        .select()
        .from(questions)
        .where(
          and(
            eq(questions.id, item.questionId),
            eq(questions.productId, productId)
          )
        );
      const q = rows[0];
      if (!q) continue;

      const trimmedAnswer = item.answer?.trim() ?? "";

      if (trimmedAnswer) {
        await db
          .update(questions)
          .set({
            status: "answered",
            answer: trimmedAnswer,
            assumptionAccepted: false,
          })
          .where(eq(questions.id, q.id));

        await db.insert(knowledgeItems).values({
          id: generateId("ki"),
          productId,
          type: "founder_answer",
          title: `Founder answer (${q.category.toUpperCase()}): ${q.text.slice(0, 60)}`,
          text: trimmedAnswer,
          sourceUrl: null,
          createdAt: new Date(),
        });
      } else if (item.acceptAssumption && q.suggestedAssumption) {
        await db
          .update(questions)
          .set({
            status: "assumed",
            answer: null,
            assumptionAccepted: true,
          })
          .where(eq(questions.id, q.id));

        await db.insert(knowledgeItems).values({
          id: generateId("ki"),
          productId,
          type: "founder_answer",
          title: `Accepted assumption (${q.category.toUpperCase()})`,
          text: q.suggestedAssumption,
          sourceUrl: null,
          createdAt: new Date(),
        });
      }
    }

    const updatedQuestions = await db
      .select()
      .from(questions)
      .where(eq(questions.productId, productId));

    const existingBriefs = await db
      .select()
      .from(briefs)
      .where(eq(briefs.productId, productId));

    let generatedBrief = null;
    if (canFinishBrief(updatedQuestions) && existingBriefs.length === 0) {
      generatedBrief = await generateProductBrief(productId);
    }

    return NextResponse.json({
      questions: updatedQuestions,
      allBlockingResolved: canFinishBrief(updatedQuestions),
      briefGenerated: Boolean(generatedBrief),
      brief: generatedBrief,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save answers.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
