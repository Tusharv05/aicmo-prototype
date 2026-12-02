import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  briefs,
  knowledgeItems,
  leads,
  messages,
  products,
  usageEvents,
} from "@/db/schema";
import { getAIProvider } from "@/lib/ai";
import { retrieveRelevantKnowledge } from "@/lib/retrieval";
import { generateId } from "@/lib/utils";

export async function draftEmailsForProduct(
  productId: string,
  leadIds?: string[]
) {
  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, productId));
  const product = productRows[0];
  if (!product) {
    throw new Error("Product not found.");
  }

  const approvedBriefRows = await db
    .select()
    .from(briefs)
    .where(and(eq(briefs.productId, productId), eq(briefs.status, "approved")));
  const approvedBrief = approvedBriefRows[0];
  if (!approvedBrief || product.status !== "active") {
    throw new Error(
      "Approve a campaign brief before drafting emails for leads."
    );
  }

  const targetLeads =
    leadIds && leadIds.length > 0
      ? await db
          .select()
          .from(leads)
          .where(and(eq(leads.productId, productId), inArray(leads.id, leadIds)))
      : await db
          .select()
          .from(leads)
          .where(and(eq(leads.productId, productId), eq(leads.stage, "new")));

  if (targetLeads.length === 0) {
    return { draftedCount: 0, messages: [] };
  }

  const allKnowledge = await db
    .select()
    .from(knowledgeItems)
    .where(eq(knowledgeItems.productId, productId));

  const ai = getAIProvider();
  const createdMessages = [];
  let totalTokens = 0;

  for (const lead of targetLeads) {
    const query = `${lead.company} ${lead.title} ${lead.notes} ${approvedBrief.icp} ${approvedBrief.offer}`;
    const retrieved = retrieveRelevantKnowledge(allKnowledge, query, 4);

    const draft = await ai.draftOutboundEmail({
      productName: product.name,
      brief: {
        icp: approvedBrief.icp,
        pains: approvedBrief.pains,
        offer: approvedBrief.offer,
        proof: approvedBrief.proof,
        tone: approvedBrief.tone,
        cta: approvedBrief.cta,
      },
      lead: {
        email: lead.email,
        name: lead.name,
        company: lead.company,
        title: lead.title,
        notes: lead.notes,
      },
      retrievedKnowledge: retrieved.map((k) => ({
        type: k.type,
        title: k.title,
        text: k.text,
      })),
    });

    totalTokens += draft.tokens;

    const msgRecord = {
      id: generateId("msg"),
      leadId: lead.id,
      direction: "outbound" as const,
      subject: draft.subject,
      body: draft.body,
      status: "pending" as const,
      gmailThreadId: null,
      gmailMessageId: null,
      createdAt: new Date(),
      sentAt: null,
    };

    await db.insert(messages).values(msgRecord);
    createdMessages.push(msgRecord);

    if (lead.stage === "new") {
      await db
        .update(leads)
        .set({ stage: "drafted", updatedAt: new Date() })
        .where(eq(leads.id, lead.id));
    }
  }

  if (totalTokens > 0) {
    await db.insert(usageEvents).values({
      id: generateId("ue"),
      productId,
      tokens: totalTokens,
      kind: "draft_email",
      createdAt: new Date(),
    });
  }

  return {
    draftedCount: createdMessages.length,
    messages: createdMessages,
  };
}
