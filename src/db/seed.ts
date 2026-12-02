import { count } from "drizzle-orm";
import { db } from "./index";
import {
  agentSettings,
  briefs,
  knowledgeItems,
  leads,
  messages,
  products,
  questions,
  usageEvents,
} from "./schema";

import { SAMPLE_LEADS_CSV } from "@/lib/sample-leads";
export { SAMPLE_LEADS_CSV };

export async function seedIfEmpty(): Promise<void> {
  const existingSettings = await db.select({ value: count() }).from(agentSettings);
  if ((existingSettings[0]?.value ?? 0) === 0) {
    await db.insert(agentSettings).values({
      id: "default",
      autonomy: "draft",
      monthlyTokenBudget: 150000,
      channels: JSON.stringify(["email"]),
      inboxConnected: true,
      inboxEmail: "founder@pulseledger.io",
      inboxProvider: "mock",
      lastPolledAt: new Date(Date.now() - 1000 * 60 * 8),
    });
  }

  const existingProducts = await db.select({ value: count() }).from(products);
  if ((existingProducts[0]?.value ?? 0) > 0) {
    return;
  }

  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 1000 * 60 * 60);
  const twoHoursAgo = new Date(now.getTime() - 1000 * 60 * 120);
  const productId = "prod_demo_pulseledger";

  await db.insert(products).values({
    id: productId,
    name: "PulseLedger",
    url: "https://pulseledger.io",
    notes:
      "Built for Series A–B finance teams stuck reconciling Stripe, bank feeds, and NetSuite in spreadsheets. We do a 15-minute live walkthrough using their anonymized sample export.",
    status: "active",
    researchSummary:
      "PulseLedger automates monthly revenue and payout reconciliation between Stripe, bank statements, and NetSuite for lean SaaS finance teams.",
    createdAt: twoHoursAgo,
    updatedAt: oneHourAgo,
  });

  await db.insert(knowledgeItems).values([
    {
      id: "ki_demo_home",
      productId,
      type: "site_page",
      title: "Homepage — PulseLedger",
      sourceUrl: "https://pulseledger.io",
      text: "PulseLedger connects Stripe, Mercury/SVB bank feeds, and NetSuite to reconcile every payout line-item automatically. Built for SaaS controllers and finance leads who want a 2-day close without brittle CSV macros.",
      createdAt: twoHoursAgo,
    },
    {
      id: "ki_demo_pricing",
      productId,
      type: "site_page",
      title: "Pricing — PulseLedger",
      sourceUrl: "https://pulseledger.io/pricing",
      text: "Starter plan at $490/mo for up to 10,000 monthly transactions. Growth plan at $1,200/mo with multi-entity support and NetSuite sync. 14-day pilot available with read-only keys.",
      createdAt: twoHoursAgo,
    },
    {
      id: "ki_demo_features",
      productId,
      type: "site_page",
      title: "Features — Audit Trail & Close",
      sourceUrl: "https://pulseledger.io/features",
      text: "Automatic fee splitting, dispute tracking, deferred revenue schedules, and exportable audit logs with transaction-level lineage.",
      createdAt: twoHoursAgo,
    },
    {
      id: "ki_demo_founder",
      productId,
      type: "founder_answer",
      title: "Founder answer: Proof & customer evidence",
      text: "We currently have 4 design partners in B2B SaaS (20–80 employees) who cut monthly Stripe reconciliation from ~2 days to under 2 hours. No named public logos yet—do not invent brand names.",
      createdAt: oneHourAgo,
    },
    {
      id: "ki_demo_reply",
      productId,
      type: "reply_summary",
      title: "Reply from Maya Chen (Northstar Ops)",
      text: "Maya confirmed their team spends 1.5 days reconciling Stripe payouts each month and asked if PulseLedger supports read-only sandbox testing before touching NetSuite.",
      createdAt: new Date(now.getTime() - 1000 * 60 * 25),
    },
  ]);

  await db.insert(questions).values([
    {
      id: "q_demo_1",
      productId,
      category: "icp",
      text: "Who is the primary buyer and company size for outbound?",
      blocking: true,
      status: "answered",
      answer: "Controllers, Finance Leads, and VPs of Finance at Series A–B B2B SaaS companies (20–120 employees) using Stripe.",
      suggestedAssumption: "Finance leaders at 20–100 person SaaS companies using Stripe.",
      assumptionAccepted: false,
      createdAt: twoHoursAgo,
    },
    {
      id: "q_demo_2",
      productId,
      category: "proof",
      text: "What concrete proof or customer results can we cite without overclaiming?",
      blocking: true,
      status: "answered",
      answer: "4 B2B SaaS design partners reduced monthly Stripe reconciliation from ~2 days to under 2 hours. Keep logos unnamed.",
      suggestedAssumption: "Early-stage product with thin public proof; lean on a hands-on pilot instead of logos.",
      assumptionAccepted: false,
      createdAt: twoHoursAgo,
    },
    {
      id: "q_demo_3",
      productId,
      category: "cta",
      text: "What is the exact call to action for first-touch emails?",
      blocking: true,
      status: "assumed",
      answer: null,
      suggestedAssumption: "Offer a 15-minute walkthrough using an anonymized sample export, no sales deck.",
      assumptionAccepted: true,
      createdAt: twoHoursAgo,
    },
    {
      id: "q_demo_4",
      productId,
      category: "tone",
      text: "Any phrases or positioning angles we should explicitly avoid?",
      blocking: false,
      status: "answered",
      answer: "Avoid 'AI-powered magic' hype. Sound like a pragmatic finance operator.",
      suggestedAssumption: "Direct, calm, operator-to-operator tone.",
      assumptionAccepted: false,
      createdAt: twoHoursAgo,
    },
  ]);

  await db.insert(briefs).values({
    id: "brief_demo_v1",
    productId,
    version: 1,
    status: "approved",
    icp: "Controllers, Finance Leads, and VPs of Finance at Series A–B B2B SaaS teams (20–120 employees) reconciling Stripe payouts and bank feeds into NetSuite.",
    pains: "Month-end close drags on because Stripe fee splits, disputes, and bank payouts have to be reconciled manually in brittle spreadsheets.",
    offer: "PulseLedger connects Stripe, bank feeds, and NetSuite to automate line-item payout reconciliation with transaction-level audit logs. Starter from $490/mo with a 14-day read-only pilot.",
    proof: "Thin public proof (no named logos yet): 4 B2B SaaS design partners cut monthly Stripe reconciliation from ~2 days to under 2 hours.",
    tone: "Calm, concrete, operator-to-operator. Plain text, zero hype, no exaggerated claims.",
    cta: "Ask if they are open to a 15-minute walkthrough using an anonymized sample export.",
    channels: JSON.stringify(["email"]),
    assumptions: JSON.stringify([
      "CTA accepted as assumption: Offer a 15-minute walkthrough using an anonymized sample export, no sales deck.",
    ]),
    createdAt: oneHourAgo,
  });

  // Seed 3 demo leads in different stages so the Conversation & Inbox views are immediately alive
  const lead1Id = "lead_demo_maya";
  const lead2Id = "lead_demo_david";
  const lead3Id = "lead_demo_elena";

  await db.insert(leads).values([
    {
      id: lead1Id,
      productId,
      email: "maya.chen@northstarops.io",
      name: "Maya Chen",
      company: "Northstar Ops",
      title: "VP of Finance",
      notes: "Mentioned manual month-end reconciliation on Q3 ops call",
      stage: "replied",
      createdAt: oneHourAgo,
      updatedAt: new Date(now.getTime() - 1000 * 60 * 25),
    },
    {
      id: lead2Id,
      productId,
      email: "david.okafor@harborfreighttech.com",
      name: "David Okafor",
      company: "HarborFreight Tech",
      title: "Controller",
      notes: "Switching from spreadsheets to automated close",
      stage: "sent",
      createdAt: oneHourAgo,
      updatedAt: new Date(now.getTime() - 1000 * 60 * 40),
    },
    {
      id: lead3Id,
      productId,
      email: "elena.rostova@kestrelbio.com",
      name: "Elena Rostova",
      company: "Kestrel Bio",
      title: "Head of Finance",
      notes: "Series A team with 45 employees and multi-entity billing",
      stage: "drafted",
      createdAt: oneHourAgo,
      updatedAt: new Date(now.getTime() - 1000 * 60 * 15),
    },
  ]);

  await db.insert(messages).values([
    {
      id: "msg_demo_maya_1",
      leadId: lead1Id,
      direction: "outbound",
      subject: "Stripe to NetSuite close at Northstar Ops",
      body: `Hi Maya,\n\nI noticed from our notes that manual month-end reconciliation came up on your Q3 ops call. For lean B2B SaaS finance teams, matching Stripe payouts, fee splits, and bank feeds into NetSuite usually burns a couple of days in spreadsheets.\n\nWe built PulseLedger to reconcile every payout line-item automatically with an exportable audit trail. Four B2B SaaS design partners are using it now and cut monthly Stripe reconciliation from roughly two days to under two hours. We also offer a 14-day pilot using read-only keys.\n\nWould you be open to a 15-minute walkthrough using an anonymized sample export?\n\nBest,\nPulseLedger Team`,
      status: "sent",
      gmailThreadId: "thread_demo_maya",
      gmailMessageId: "gmail_demo_maya_1",
      createdAt: new Date(now.getTime() - 1000 * 60 * 50),
      sentAt: new Date(now.getTime() - 1000 * 60 * 45),
    },
    {
      id: "msg_demo_maya_2",
      leadId: lead1Id,
      direction: "inbound",
      subject: "Re: Stripe to NetSuite close at Northstar Ops",
      body: `Hi there,\n\nTimely note—we still spend about 1.5 days every close matching Stripe payouts and disputes. Before we connect anything to NetSuite, can we test PulseLedger in read-only mode with a sample export first?\n\nThanks,\nMaya`,
      status: "sent",
      gmailThreadId: "thread_demo_maya",
      gmailMessageId: "gmail_demo_maya_2",
      createdAt: new Date(now.getTime() - 1000 * 60 * 25),
      sentAt: new Date(now.getTime() - 1000 * 60 * 25),
    },
    {
      id: "msg_demo_maya_3",
      leadId: lead1Id,
      direction: "outbound",
      subject: "Re: Stripe to NetSuite close at Northstar Ops",
      body: `Hi Maya,\n\nYes—our 14-day pilot is built specifically for read-only testing before you ever write a journal entry into NetSuite. You can start either with an anonymized CSV export or read-only Stripe and bank keys, and inspect every reconciled payout line-item and audit log first.\n\nHappy to walk through a 15-minute sample run with you this week so you can see how fee splits and disputes map out. Does Thursday morning or Friday afternoon work better?\n\nBest,\nPulseLedger Team`,
      status: "pending",
      gmailThreadId: "thread_demo_maya",
      gmailMessageId: null,
      createdAt: new Date(now.getTime() - 1000 * 60 * 24),
      sentAt: null,
    },
    {
      id: "msg_demo_david_1",
      leadId: lead2Id,
      direction: "outbound",
      subject: "Automating Stripe close at HarborFreight Tech",
      body: `Hi David,\n\nSince you are moving away from spreadsheets toward an automated close, I wanted to share PulseLedger. We connect Stripe, bank feeds, and NetSuite to reconcile payout line-items, fees, and disputes automatically with full audit lineage.\n\nFour B2B SaaS design partners are using PulseLedger to bring monthly Stripe reconciliation down from about two days to under two hours, starting with a 14-day read-only pilot (plans start at $490/mo).\n\nWould you be open to a 15-minute walkthrough using an anonymized sample export?\n\nBest,\nPulseLedger Team`,
      status: "sent",
      gmailThreadId: "thread_demo_david",
      gmailMessageId: "gmail_demo_david_1",
      createdAt: new Date(now.getTime() - 1000 * 60 * 42),
      sentAt: new Date(now.getTime() - 1000 * 60 * 40),
    },
    {
      id: "msg_demo_elena_1",
      leadId: lead3Id,
      direction: "outbound",
      subject: "Multi-entity Stripe reconciliation for Kestrel Bio",
      body: `Hi Elena,\n\nRunning multi-entity billing for a 45-person Series A team usually makes month-end Stripe and bank reconciliation painful in spreadsheets. PulseLedger connects Stripe, bank feeds, and NetSuite to reconcile every payout line-item automatically with transaction-level audit logs.\n\nOur Growth plan supports multi-entity NetSuite sync, and four B2B SaaS design partners have cut monthly Stripe reconciliation from roughly two days to under two hours. We start with a 14-day read-only pilot.\n\nOpen to a 15-minute walkthrough using an anonymized sample export?\n\nBest,\nPulseLedger Team`,
      status: "pending",
      gmailThreadId: null,
      gmailMessageId: null,
      createdAt: new Date(now.getTime() - 1000 * 60 * 15),
      sentAt: null,
    },
  ]);

  await db.insert(usageEvents).values([
    {
      id: "ue_demo_1",
      productId,
      tokens: 4200,
      kind: "research_interpret",
      createdAt: twoHoursAgo,
    },
    {
      id: "ue_demo_2",
      productId,
      tokens: 2800,
      kind: "brief_generate",
      createdAt: oneHourAgo,
    },
    {
      id: "ue_demo_3",
      productId,
      tokens: 1950,
      kind: "draft_email",
      createdAt: new Date(now.getTime() - 1000 * 60 * 45),
    },
    {
      id: "ue_demo_4",
      productId,
      tokens: 850,
      kind: "reply_draft",
      createdAt: new Date(now.getTime() - 1000 * 60 * 24),
    },
  ]);
}
