"use client";

import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Loader2,
  Sparkles,
} from "lucide-react";
import type { KnowledgeType, ProductStatus } from "@/db/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn, formatRelativeTime } from "@/lib/utils";

export interface ProductDetailData {
  product: {
    id: string;
    name: string;
    url: string;
    notes: string;
    status: ProductStatus;
    researchSummary: string | null;
    researchError: string | null;
    createdAt: string;
    updatedAt: string;
  };
  knowledge: Array<{
    id: string;
    type: KnowledgeType;
    title: string;
    text: string;
    sourceUrl: string | null;
    createdAt: string;
  }>;
  questions: Array<{
    id: string;
    text: string;
    category: string;
    blocking: boolean;
    status: "open" | "answered" | "assumed";
    answer: string | null;
    suggestedAssumption: string | null;
    assumptionAccepted: boolean;
  }>;
  briefs: Array<{
    id: string;
    version: number;
    status: "draft" | "approved" | "superseded";
    icp: string;
    pains: string;
    offer: string;
    proof: string;
    tone: string;
    cta: string;
    channels: string[];
    assumptions: string[];
    createdAt: string;
  }>;
  leads: Array<{
    id: string;
    email: string;
    name: string;
    company: string;
    title: string;
    notes: string;
    stage: "new" | "drafted" | "sent" | "replied" | "closed";
    updatedAt: string;
  }>;
  messages: Array<{
    id: string;
    leadId: string;
    direction: "outbound" | "inbound";
    subject: string;
    body: string;
    status: "pending" | "approved" | "sent" | "rejected";
    gmailThreadId: string | null;
    createdAt: string;
    sentAt: string | null;
  }>;
}

const LOOP_STEPS = [
  { key: "research", label: "Research" },
  { key: "clarify", label: "Clarify" },
  { key: "brief", label: "Brief" },
  { key: "leads", label: "Import leads" },
  { key: "draft", label: "Draft" },
  { key: "approve", label: "Approve & send" },
  { key: "replies", label: "Replies" },
] as const;

function computeActiveStepIndex(data: ProductDetailData): number {
  const { product, leads, messages } = data;
  if (product.status === "researching") return 0;
  if (product.status === "needs_answers") return 1;
  if (product.status === "brief_ready") return 2;
  if (leads.length === 0) return 3;
  const hasAnyOutbound = messages.some((m) => m.direction === "outbound");
  if (!hasAnyOutbound) return 4;
  const hasAnySent = messages.some(
    (m) => m.direction === "outbound" && m.status === "sent"
  );
  if (!hasAnySent) return 5;
  return 6;
}

const KNOWLEDGE_BADGE: Record<KnowledgeType, { label: string; className: string }> = {
  site_page: { label: "Site page", className: "bg-sky-50 text-sky-800 border-sky-200" },
  founder_answer: { label: "Founder answer", className: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  manual_context: { label: "Manual context", className: "bg-zinc-100 text-zinc-800 border-zinc-200" },
  reply_summary: { label: "Reply summary", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
};

export function OverviewTab({
  data,
  onNavigateTab,
}: {
  data: ProductDetailData;
  onNavigateTab: (tab: "overview" | "questions" | "brief" | "leads" | "conversation") => void;
}) {
  const activeStep = computeActiveStepIndex(data);
  const openBlocking = data.questions.filter(
    (q) => q.blocking && q.status === "open"
  ).length;
  const pendingDrafts = data.messages.filter(
    (m) => m.direction === "outbound" && m.status === "pending"
  ).length;

  const nextAction = (() => {
    if (data.product.status === "researching") {
      return {
        title: "Researching product site",
        description:
          "AICMO is fetching public pages and identifying missing audience, offer, proof, or CTA details.",
        buttonLabel: null,
        tab: null,
      };
    }
    if (data.product.status === "needs_answers") {
      return {
        title: `${openBlocking} blocking question${openBlocking === 1 ? "" : "s"} waiting for you`,
        description:
          "Answer each blocking question or explicitly accept an offered assumption so AICMO can write a grounded campaign brief.",
        buttonLabel: "Answer questions",
        tab: "questions" as const,
      };
    }
    if (data.product.status === "brief_ready") {
      return {
        title: "Campaign brief is ready for review",
        description:
          "Read ICP, pains, offer, proof, tone, CTA, and labeled assumptions. Approve the brief to activate lead outreach.",
        buttonLabel: "Review & approve brief",
        tab: "brief" as const,
      };
    }
    if (data.leads.length === 0) {
      return {
        title: "Brief approved — import your leads",
        description:
          "Paste up to 50 leads in CSV format (email, name, company, title, notes) to prepare grounded plain-text drafts.",
        buttonLabel: "Import leads",
        tab: "leads" as const,
      };
    }
    if (pendingDrafts > 0) {
      return {
        title: `${pendingDrafts} draft${pendingDrafts === 1 ? "" : "s"} waiting for human approval`,
        description:
          "Nothing leaves the inbox until you explicitly click Approve & send on each message.",
        buttonLabel: "Review drafts",
        tab: "conversation" as const,
      };
    }
    return {
      title: "Campaign active",
      description:
        "Import more leads, draft emails for new contacts, or check Inbox to handle replies.",
      buttonLabel: "Go to leads",
      tab: "leads" as const,
    };
  })();

  return (
    <div className="space-y-5">
      {/* Loop Stepper */}
      <Card>
        <CardHeader>
          <CardTitle>Workflow progress</CardTitle>
          <CardDescription>
            Careful CMO loop — humans stay in control at every irreversible step.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {LOOP_STEPS.map((step, idx) => {
              const isDone = idx < activeStep;
              const isCurrent = idx === activeStep;
              return (
                <li
                  key={step.key}
                  className={cn(
                    "flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium",
                    isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : isDone
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-border bg-secondary/30 text-muted-foreground"
                  )}
                >
                  {isDone ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : isCurrent && data.product.status === "researching" ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  )}
                  <span className="truncate">{step.label}</span>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {/* Next Action Callout */}
      <Card className="border-zinc-300 bg-zinc-50/70">
        <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5" />
              Next recommended step
            </div>
            <h3 className="text-sm font-semibold">{nextAction.title}</h3>
            <p className="text-xs text-muted-foreground max-w-2xl">
              {nextAction.description}
            </p>
          </div>
          {nextAction.buttonLabel && nextAction.tab && (
            <Button
              size="sm"
              onClick={() => onNavigateTab(nextAction.tab!)}
              className="shrink-0"
            >
              {nextAction.buttonLabel}
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Research Summary + Founder Notes */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Research summary</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-zinc-700">
            {data.product.researchError ? (
              <p className="text-rose-700">{data.product.researchError}</p>
            ) : data.product.researchSummary ? (
              <p>{data.product.researchSummary}</p>
            ) : (
              <p className="text-muted-foreground">
                Waiting for research to complete...
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Founder notes</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-zinc-700">
            {data.product.notes ? (
              <p className="whitespace-pre-wrap">{data.product.notes}</p>
            ) : (
              <p className="text-muted-foreground">
                No initial notes supplied. You can add context anytime from the Brief tab.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Knowledge Base */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <BookOpen className="h-4 w-4" />
                Product knowledge base ({data.knowledge.length})
              </CardTitle>
              <CardDescription>
                Every brief and email draft is strictly grounded in these stored facts.
              </CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigateTab("brief")}
            >
              Add context
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {data.knowledge.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No knowledge items stored yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {data.knowledge.map((item) => {
                const badge = KNOWLEDGE_BADGE[item.type] ?? KNOWLEDGE_BADGE.manual_context;
                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          "inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-medium",
                          badge.className
                        )}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs font-medium text-foreground">
                        {item.title}
                      </span>
                      <span className="ml-auto text-[11px] text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
