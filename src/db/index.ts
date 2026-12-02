import { createClient, type Client } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  // On Vercel serverless, the project root is read-only; /tmp is writable for zero-config demo mode.
  if (process.env.VERCEL) {
    return "file:/tmp/aicmo.db";
  }
  return "file:./aicmo.db";
}

const globalForDb = globalThis as unknown as {
  libsqlClient?: Client;
  dbInitialized?: Promise<void>;
};

export const client =
  globalForDb.libsqlClient ??
  createClient({
    url: getDatabaseUrl(),
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.libsqlClient = client;
}

export const db = drizzle(client, { schema });

const INIT_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'researching',
    research_summary TEXT,
    research_error TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS knowledge_items (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    text TEXT NOT NULL,
    source_url TEXT,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'general',
    blocking INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    answer TEXT,
    suggested_assumption TEXT,
    assumption_accepted INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS briefs (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    version INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    icp TEXT NOT NULL,
    pains TEXT NOT NULL,
    offer TEXT NOT NULL,
    proof TEXT NOT NULL,
    tone TEXT NOT NULL,
    cta TEXT NOT NULL,
    channels TEXT NOT NULL DEFAULT '["email"]',
    assumptions TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    stage TEXT NOT NULL DEFAULT 'new',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS leads_product_email_unique ON leads(product_id, email)`,
  `CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    lead_id TEXT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    direction TEXT NOT NULL,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    gmail_thread_id TEXT,
    gmail_message_id TEXT,
    created_at INTEGER NOT NULL,
    sent_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS usage_events (
    id TEXT PRIMARY KEY,
    product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
    tokens INTEGER NOT NULL DEFAULT 0,
    kind TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS agent_settings (
    id TEXT PRIMARY KEY,
    autonomy TEXT NOT NULL DEFAULT 'draft',
    monthly_token_budget INTEGER NOT NULL DEFAULT 150000,
    channels TEXT NOT NULL DEFAULT '["email"]',
    inbox_connected INTEGER NOT NULL DEFAULT 1,
    inbox_email TEXT NOT NULL DEFAULT 'founder@pulseledger.io',
    inbox_provider TEXT NOT NULL DEFAULT 'mock',
    last_polled_at INTEGER
  )`,
];

export async function ensureDbReady(): Promise<void> {
  if (!globalForDb.dbInitialized) {
    globalForDb.dbInitialized = (async () => {
      for (const sql of INIT_STATEMENTS) {
        await client.execute(sql);
      }
      const { seedIfEmpty } = await import("./seed");
      await seedIfEmpty();
    })();
  }
  return globalForDb.dbInitialized;
}
