import {
  sqliteTable,
  text,
  integer,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export type ProductStatus =
  | "researching"
  | "needs_answers"
  | "brief_ready"
  | "active";

export type KnowledgeType =
  | "site_page"
  | "founder_answer"
  | "manual_context"
  | "reply_summary";

export type QuestionStatus = "open" | "answered" | "assumed";

export type BriefStatus = "draft" | "approved" | "superseded";

export type LeadStage = "new" | "drafted" | "sent" | "replied" | "closed";

export type MessageDirection = "outbound" | "inbound";

export type MessageStatus = "pending" | "approved" | "sent" | "rejected";

export type AutonomyMode = "ask" | "draft" | "send";

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(),
  notes: text("notes").notNull().default(""),
  status: text("status").$type<ProductStatus>().notNull().default("researching"),
  researchSummary: text("research_summary"),
  researchError: text("research_error"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const knowledgeItems = sqliteTable("knowledge_items", {
  id: text("id").primaryKey(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  type: text("type").$type<KnowledgeType>().notNull(),
  title: text("title").notNull(),
  text: text("text").notNull(),
  sourceUrl: text("source_url"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const questions = sqliteTable("questions", {
  id: text("id").primaryKey(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  category: text("category").notNull().default("general"),
  blocking: integer("blocking", { mode: "boolean" }).notNull().default(false),
  status: text("status").$type<QuestionStatus>().notNull().default("open"),
  answer: text("answer"),
  suggestedAssumption: text("suggested_assumption"),
  assumptionAccepted: integer("assumption_accepted", { mode: "boolean" })
    .notNull()
    .default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const briefs = sqliteTable("briefs", {
  id: text("id").primaryKey(),
  productId: text("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  version: integer("version").notNull(),
  status: text("status").$type<BriefStatus>().notNull().default("draft"),
  icp: text("icp").notNull(),
  pains: text("pains").notNull(),
  offer: text("offer").notNull(),
  proof: text("proof").notNull(),
  tone: text("tone").notNull(),
  cta: text("cta").notNull(),
  channels: text("channels").notNull().default('["email"]'),
  assumptions: text("assumptions").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const leads = sqliteTable(
  "leads",
  {
    id: text("id").primaryKey(),
    productId: text("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    name: text("name").notNull().default(""),
    company: text("company").notNull().default(""),
    title: text("title").notNull().default(""),
    notes: text("notes").notNull().default(""),
    stage: text("stage").$type<LeadStage>().notNull().default("new"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("leads_product_email_unique").on(table.productId, table.email),
  ]
);

export const messages = sqliteTable("messages", {
  id: text("id").primaryKey(),
  leadId: text("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  direction: text("direction").$type<MessageDirection>().notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").$type<MessageStatus>().notNull().default("pending"),
  gmailThreadId: text("gmail_thread_id"),
  gmailMessageId: text("gmail_message_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  sentAt: integer("sent_at", { mode: "timestamp_ms" }),
});

export const usageEvents = sqliteTable("usage_events", {
  id: text("id").primaryKey(),
  productId: text("product_id").references(() => products.id, {
    onDelete: "cascade",
  }),
  tokens: integer("tokens").notNull().default(0),
  kind: text("kind").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const agentSettings = sqliteTable("agent_settings", {
  id: text("id").primaryKey(),
  autonomy: text("autonomy").$type<AutonomyMode>().notNull().default("draft"),
  monthlyTokenBudget: integer("monthly_token_budget").notNull().default(150000),
  channels: text("channels").notNull().default('["email"]'),
  inboxConnected: integer("inbox_connected", { mode: "boolean" })
    .notNull()
    .default(true),
  inboxEmail: text("inbox_email").notNull().default("founder@pulseledger.io"),
  inboxProvider: text("inbox_provider").notNull().default("mock"),
  lastPolledAt: integer("last_polled_at", { mode: "timestamp_ms" }),
});
