import { and, asc, eq } from "drizzle-orm";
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

export interface IngestReplyInput {
  leadId: string;
  subject?: string;
  body: string;
  gmailMessageId?: string;
}

export async function ingestInboundReply(input: IngestReplyInput) {
  const leadRows = await db
    .select()
    .from(leads)
    .where(eq(leads.id, input.leadId));
  const lead = leadRows[0];
  if (!lead) {
    throw new Error("Lead not found.");
  }

  const productRows = await db
    .select()
    .from(products)
    .where(eq(products.id, lead.productId));
  const product = productRows[0];
  if (!product) {
    throw new Error("Product not found.");
  }

  // Dedupe by gmailMessageId if provided
  if (input.gmailMessageId) {
    const dup = await db
      .select()
      .from(messages)
      .where(eq(messages.gmailMessageId, input.gmailMessageId));
    if (dup.length > 0) {
      return { deduplicated: true, inbound: dup[0], proposedDraft: null };
    }
  }

  const threadMessages = await db
    .select()
    .from(messages)
    .where(eq(messages.leadId, lead.id))
    .orderBy(asc(messages.createdAt));

  const lastMessage = threadMessages[threadMessages.length - 1];
  const threadId = lastMessage?.gmailThreadId || generateId("mock_thread");
  const subject =
    input.subject?.trim() ||
    (lastMessage?.subject
      ? lastMessage.subject.startsWith("Re:")
        ? lastMessage.subject
        : `Re: ${lastMessage.subject}`
      : `Re: ${product.name}`);

  const now = new Date();
  const inboundRecord = {
    id: generateId("msg"),
    leadId: lead.id,
    direction: "inbound" as const,
    subject,
    body: input.body.trim(),
    status: "sent" as const,
    gmailThreadId: threadId,
    gmailMessageId: input.gmailMessageId || generateId("mock_in_msg"),
    createdAt: now,
    sentAt: now,
  };

  await db.insert(messages).values(inboundRecord);

  // Move lead to replied
  await db
    .update(leads)
    .set({ stage: "replied", updatedAt: now })
    .where(eq(leads.id, lead.id));

  // Get approved brief & knowledge for grounded reply draft
  const approvedBriefRows = await db
    .select()
    .from(briefs)
    .where(and(eq(briefs.productId, product.id), eq(briefs.status, "approved")));
  const brief = approvedBriefRows[0];

  const allKnowledge = await db
    .select()
    .from(knowledgeItems)
    .where(eq(knowledgeItems.productId, product.id));

  const retrieved = retrieveRelevantKnowledge(
    allKnowledge,
    `${input.body} ${lead.company} ${lead.notes}`,
    4
  );

  const ai = getAIProvider();
  const replyPlan = await ai.draftReplyEmail({
    productName: product.name,
    brief: {
      offer: brief?.offer ?? product.notes,
      proof: brief?.proof ?? "Thin proof—do not invent metrics.",
      tone: brief?.tone ?? "Calm, plain-text operator tone.",
      cta: brief?.cta ?? "Offer a 15-minute walkthrough.",
    },
    lead: {
      name: lead.name,
      company: lead.company,
      title: lead.title,
      notes: lead.notes,
    },
    thread: threadMessages.map((m) => ({
      direction: m.direction,
      subject: m.subject,
      body: m.body,
    })),
    inboundMessage: { subject, body: input.body.trim() },
    retrievedKnowledge: retrieved.map((k) => ({
      type: k.type,
      title: k.title,
      text: k.text,
    })),
  });

  // Store reply_summary knowledge item
  const knowledgeRecord = {
    id: generateId("ki"),
    productId: product.id,
    type: "reply_summary" as const,
    title: `Reply from ${lead.name || lead.email}${lead.company ? ` (${lead.company})` : ""}`,
    text: replyPlan.replySummary,
    sourceUrl: null,
    createdAt: new Date(),
  };
  await db.insert(knowledgeItems).values(knowledgeRecord);

  // Create proposed reply draft strictly in pending status (behind human approval gate)
  const proposedDraft = {
    id: generateId("msg"),
    leadId: lead.id,
    direction: "outbound" as const,
    subject: replyPlan.subject,
    body: replyPlan.body,
    status: "pending" as const,
    gmailThreadId: threadId,
    gmailMessageId: null,
    createdAt: new Date(),
    sentAt: null,
  };
  await db.insert(messages).values(proposedDraft);

  await db.insert(usageEvents).values({
    id: generateId("ue"),
    productId: product.id,
    tokens: replyPlan.tokens,
    kind: "reply_draft",
    createdAt: new Date(),
  });

  return {
    deduplicated: false,
    inbound: inboundRecord,
    knowledgeItem: knowledgeRecord,
    proposedDraft,
  };
}
