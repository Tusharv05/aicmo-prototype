# AICMO — Internal Marketing Copilot (Prototype)

An internal AI marketing copilot for **one team** (single workspace—no multi-tenancy, billing, signup, or invites). It behaves like a careful CMO rather than an autopilot:

> **Research → Clarify → Brief → Import leads → Draft → Approve → Send → Handle replies**

Every irreversible step—approving positioning and sending any email—requires explicit human sign-off.

---

## Quick Start (Zero API Keys)

```bash
npm install
npm run dev
```

Open [http://localhost:3000/app](http://localhost:3000/app).

On first boot, the app automatically initializes the SQLite database (`./aicmo.db`) and seeds:
- One demo product (**PulseLedger**) with an approved brief, knowledge items, and 3 leads in `drafted`, `sent`, and `replied` stages.
- A one-click **Load 8 sample leads** CSV button on the Leads tab.
- One-click **Simulate reply** buttons on the Inbox page and Conversation threads.

---

## Environment Variables (Mock vs. Live)

Copy `.env.example` to `.env.local` if you want to customize providers:

| Variable | Default | Description |
| --- | --- | --- |
| `AI_PROVIDER` | `mock` | `mock` (deterministic, zero keys), `live`, `openai`, or `anthropic` |
| `OPENAI_API_KEY` | *(unset)* | Required when using OpenAI in live mode |
| `OPENAI_MODEL` | `gpt-4o-mini` | Optional OpenAI model override |
| `ANTHROPIC_API_KEY` | *(unset)* | Required when using Anthropic in live mode |
| `ANTHROPIC_MODEL` | `claude-3-5-sonnet-latest` | Optional Anthropic model override |
| `INBOX_PROVIDER` | `mock` | `mock` (`MockInboxProvider` with Simulate reply) or `gmail` (OAuth stub) |
| `DATABASE_URL` | `file:./aicmo.db` (or `file:/tmp/aicmo.db` on Vercel) | Local SQLite file or remote Turso `libsql://...` URL |
| `DATABASE_AUTH_TOKEN` | *(unset)* | Required when using a remote Turso database |

---

## Deploying to Vercel

This repo contains both the Next.js frontend and API route backend, ready for one-click Vercel deployment:

1. Push this repo to GitHub/GitLab/Bitbucket and import it in [Vercel](https://vercel.com/new).
2. **Zero-config demo deploy:** Deploy as-is! On Vercel, the app automatically uses `file:/tmp/aicmo.db` in `mock` mode with preloaded seed data (note: `/tmp` resets across cold starts).
3. **Persistent Vercel deploy (recommended for team use):**
   - Create a free [Turso](https://turso.tech) libSQL database.
   - Add `DATABASE_URL` (`libsql://...`) and `DATABASE_AUTH_TOKEN` in Vercel Project Settings → Environment Variables.
   - Optionally set `AI_PROVIDER=live` plus `OPENAI_API_KEY` or `ANTHROPIC_API_KEY`.

---

## Running Tests & Production Build

```bash
npm test       # Runs Vitest unit tests (SSRF, CSV parsing, blocking questions, send guard)
npm run build  # Verifies TypeScript types and Next.js production bundle
```

---

## What Is Real vs. Mocked

| Capability | Status | Details |
| --- | --- | --- |
| **Database & Schema** | **Real** | Drizzle ORM + `@libsql/client` storing Products, KnowledgeItems, Questions, Briefs (versioned), Leads (unique per product), Messages, UsageEvents, and AgentSettings. |
| **SSRF Protection** | **Real** | Blocks `localhost`, `.local`, `.internal`, RFC1918 private IPs (`10/8`, `172.16/12`, `192.168/16`), loopback, link-local/cloud metadata (`169.254/16`), IPv6 private ranges, and non-HTTP(S) protocols—enforced in both mock and live modes. |
| **Blocking Question Gate** | **Real** | Server-side guard prevents brief generation until all blocking questions are answered or have an explicitly checked assumption. |
| **Brief Versioning** | **Real** | Approving a brief activates the product and marks older approved versions `superseded` (never edits in place). Regenerate is restricted to `brief_ready`. |
| **CSV Import & Dedupe** | **Real** | Flexible header parsing, 50-lead cap per import, duplicate skipping per product, imported vs. skipped counts. |
| **Human Approval Send Guard** | **Real** | Send handler re-reads DB state and refuses any message whose status is not `approved` (even via direct `POST /api/messages/:id/send` or when `autonomy="send"`). |
| **Keyword Retrieval** | **Real** | Keyword-overlap retrieval over product knowledge items (no vector DB in v1). |
| **AI Generation** | **Mocked by default** (`Live` supported) | `MockAIProvider` is deterministic with zero API keys; `LiveAIProvider` calls OpenAI or Anthropic when configured via env vars. |
| **Site Fetching** | **Mocked in `mock` mode** (`Live` supported) | Uses bundled sample pages in `mock` mode (still running SSRF checks); fetches up to 5 same-site HTML pages with byte/timeout limits in `live` mode. |
| **Gmail OAuth & Sending** | **Mocked** | `MockInboxProvider` simulates connection, sending (thread IDs), polling, and a **Simulate reply** dev trigger. `GmailInboxStub` defines the swap point for real OAuth. |
| **Background Workflows** | **In-process** | Runs inside Next.js API routes with DB status polling—no external queue required. |
