"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquarePlus,
  Send,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  LeadStagePill,
  MessageStatusPill,
} from "@/components/ui/status-pill";
import { cn, countWords, formatRelativeTime } from "@/lib/utils";
import type { ProductDetailData } from "./overview-tab";

export function ConversationTab({
  data,
  onUpdated,
}: {
  data: ProductDetailData;
  onUpdated: () => Promise<void>;
}) {
  const leadsWithMessages = data.leads.filter((l) =>
    data.messages.some((m) => m.leadId === l.id)
  );

  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(
    leadsWithMessages[0]?.id ?? data.leads[0]?.id ?? null
  );
  const [busyMsgId, setBusyMsgId] = useState<string | null>(null);
  const [simulatingReply, setSimulatingReply] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeLead =
    data.leads.find((l) => l.id === selectedLeadId) ??
    leadsWithMessages[0] ??
    data.leads[0] ??
    null;

  const threadMessages = activeLead
    ? data.messages.filter((m) => m.leadId === activeLead.id)
    : [];

  async function handleApproveAndSend(messageId: string) {
    setBusyMsgId(messageId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/messages/${messageId}/approve-send`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to send message.");
      } else {
        setFeedback("Approved and sent via connected inbox.");
        await onUpdated();
      }
    } finally {
      setBusyMsgId(null);
    }
  }

  async function handleReject(messageId: string) {
    setBusyMsgId(messageId);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/messages/${messageId}/reject`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to reject draft.");
      } else {
        setFeedback("Draft rejected. Rejected drafts are never sent.");
        await onUpdated();
      }
    } finally {
      setBusyMsgId(null);
    }
  }

  async function handleQuickSimulateReply(leadId: string) {
    setSimulatingReply(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch("/api/inbox/simulate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to simulate reply.");
      } else {
        setFeedback(
          "Simulated inbound reply ingested: stored reply_summary knowledge, moved lead to Replied, and created a pending follow-up draft."
        );
        await onUpdated();
      }
    } finally {
      setSimulatingReply(false);
    }
  }

  if (data.leads.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-xs text-muted-foreground">
          No conversations yet. Import leads and draft emails first.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      {feedback && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {feedback}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left thread list */}
        <Card className="lg:col-span-4 overflow-hidden">
          <div className="border-b border-border bg-secondary/40 px-4 py-2.5 text-xs font-medium text-muted-foreground">
            Lead threads ({data.leads.length})
          </div>
          <div className="divide-y divide-border max-h-[600px] overflow-y-auto">
            {data.leads.map((lead) => {
              const msgs = data.messages.filter((m) => m.leadId === lead.id);
              const pendingCount = msgs.filter(
                (m) => m.direction === "outbound" && m.status === "pending"
              ).length;
              const isSelected = activeLead?.id === lead.id;

              return (
                <button
                  key={lead.id}
                  type="button"
                  onClick={() => setSelectedLeadId(lead.id)}
                  className={cn(
                    "w-full px-4 py-3 text-left transition-colors hover:bg-secondary/40",
                    isSelected && "bg-secondary/70"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-foreground">
                      {lead.name || lead.email}
                    </span>
                    <LeadStagePill stage={lead.stage} />
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {lead.company || lead.email}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">
                      {msgs.length} message{msgs.length === 1 ? "" : "s"}
                    </span>
                    {pendingCount > 0 && (
                      <span className="font-medium text-amber-800">
                        {pendingCount} pending approval
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right thread detail */}
        <Card className="lg:col-span-8">
          {activeLead ? (
            <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold">
                      {activeLead.name || activeLead.email}
                    </h3>
                    <LeadStagePill stage={activeLead.stage} />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {activeLead.title ? `${activeLead.title} at ` : ""}
                    {activeLead.company} · {activeLead.email}
                  </p>
                </div>

                {(activeLead.stage === "sent" || activeLead.stage === "replied") && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={simulatingReply}
                    onClick={() => handleQuickSimulateReply(activeLead.id)}
                  >
                    {simulatingReply ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                    )}
                    Simulate reply
                  </Button>
                )}
              </div>

              <div className="space-y-4 p-5">
                {threadMessages.length === 0 ? (
                  <div className="py-10 text-center text-xs text-muted-foreground">
                    No messages drafted for this lead yet. Go to the Leads tab and click &ldquo;Draft emails&rdquo;.
                  </div>
                ) : (
                  threadMessages.map((msg) => {
                    const isInbound = msg.direction === "inbound";
                    const words = countWords(msg.body);
                    const subjectChars = msg.subject.length;

                    return (
                      <div
                        key={msg.id}
                        className={cn(
                          "rounded-lg border p-4 space-y-3",
                          isInbound
                            ? "border-emerald-200 bg-emerald-50/40"
                            : msg.status === "pending"
                              ? "border-amber-200 bg-amber-50/30"
                              : msg.status === "rejected"
                                ? "border-rose-200 bg-rose-50/30 opacity-75"
                                : "border-border bg-card"
                        )}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs">
                            <Mail className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="font-semibold">
                              {isInbound
                                ? `${activeLead.name || activeLead.email} (Inbound reply)`
                                : "Outbound draft / email"}
                            </span>
                            {!isInbound && (
                              <MessageStatusPill status={msg.status} />
                            )}
                          </div>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTime(msg.sentAt ?? msg.createdAt)}
                          </span>
                        </div>

                        <div className="border-b border-border/70 pb-2 text-xs">
                          <span className="text-muted-foreground">Subject: </span>
                          <span className="font-medium text-foreground">
                            {msg.subject}
                          </span>
                          {!isInbound && (
                            <span className="ml-2 text-[11px] text-muted-foreground">
                              ({subjectChars} chars · {words} words)
                            </span>
                          )}
                        </div>

                        <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-zinc-800">
                          {msg.body}
                        </pre>

                        {!isInbound && msg.status === "pending" && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/80 pt-3">
                            <span className="text-[11px] text-amber-900">
                              Human approval required before sending.
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={busyMsgId === msg.id}
                                onClick={() => handleReject(msg.id)}
                              >
                                <XCircle className="h-3.5 w-3.5 text-rose-600" />
                                Reject
                              </Button>
                              <Button
                                variant="success"
                                size="sm"
                                disabled={busyMsgId === msg.id}
                                onClick={() => handleApproveAndSend(msg.id)}
                              >
                                {busyMsgId === msg.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Send className="h-3.5 w-3.5" />
                                )}
                                Approve &amp; send
                              </Button>
                            </div>
                          </div>
                        )}

                        {!isInbound && msg.status === "sent" && (
                          <div className="flex items-center gap-1.5 text-[11px] text-emerald-800">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approved and sent{" "}
                            {msg.gmailThreadId ? `(thread ${msg.gmailThreadId})` : ""}
                          </div>
                        )}

                        {!isInbound && msg.status === "rejected" && (
                          <div className="flex items-center gap-1.5 text-[11px] text-rose-800">
                            <XCircle className="h-3.5 w-3.5" />
                            Rejected — will never be sent. Add context in the Brief tab if positioning needs adjustment.
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
