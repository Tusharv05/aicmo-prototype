"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Inbox as InboxIcon,
  Loader2,
  Mail,
  MessageSquarePlus,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { formatRelativeTime } from "@/lib/utils";

interface InboxData {
  status: {
    provider: "mock" | "gmail";
    connected: boolean;
    email: string;
    lastPolledAt: string | null;
  };
  sentOrRepliedLeads: Array<{
    id: string;
    productId: string;
    productName: string;
    email: string;
    name: string;
    company: string;
    stage: string;
  }>;
  recentInbound: Array<{
    id: string;
    subject: string;
    body: string;
    createdAt: string;
    leadName: string;
    leadEmail: string;
    leadCompany: string;
    productId: string;
    productName: string;
  }>;
}

const DEFAULT_SIM_TEXT =
  "Thanks for reaching out—we are reviewing this exact workflow next week. Can we test it in a read-only sandbox before connecting our production account?";

export default function InboxPage() {
  const [data, setData] = useState<InboxData | null>(null);
  const [loading, setLoading] = useState(true);
  const [emailInput, setEmailInput] = useState("founder@pulseledger.io");
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [replyBody, setReplyBody] = useState(DEFAULT_SIM_TEXT);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadInbox = useCallback(async () => {
    try {
      const res = await fetch("/api/inbox", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as InboxData;
      setData(json);
      if (json.status.email) setEmailInput(json.status.email);
      if (!selectedLeadId && json.sentOrRepliedLeads[0]) {
        setSelectedLeadId(json.sentOrRepliedLeads[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedLeadId]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  async function handleToggleConnection(action: "connect" | "disconnect") {
    setBusy("connect");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/inbox/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email: emailInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Could not update inbox connection.");
      } else {
        setNotice(
          action === "connect"
            ? `Connected ${json.status.email} (${json.status.provider}).`
            : "Disconnected sending inbox."
        );
        await loadInbox();
      }
    } finally {
      setBusy(null);
    }
  }

  async function handlePoll() {
    setBusy("poll");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/inbox/poll", { method: "POST" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to check for replies.");
      } else {
        setNotice(
          `Checked inbox (${json.newReplies} new external ${
            json.newReplies === 1 ? "reply" : "replies"
          }). In mock mode, use "Simulate reply" below to inject an inbound reply.`
        );
        await loadInbox();
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleSimulateReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedLeadId) {
      setError("Send at least one approved email to a lead first so you can simulate their reply.");
      return;
    }
    setBusy("simulate");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/inbox/simulate-reply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leadId: selectedLeadId,
          replyBody,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to simulate reply.");
      } else {
        setNotice(
          "Simulated reply ingested! Stored reply_summary in product knowledge, moved lead to Replied, and generated a pending follow-up draft."
        );
        await loadInbox();
      }
    } finally {
      setBusy(null);
    }
  }

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading inbox...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Inbox</h1>
          <p className="text-sm text-muted-foreground">
            One workspace sending identity. Approved emails send from here; inbound replies feed product knowledge and generate pending drafts.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={busy !== null}
          onClick={handlePoll}
        >
          {busy === "poll" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          Check for replies
        </Button>
      </div>

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          {notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Connect Gmail Card */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-4 w-4" />
                Gmail connection ({data.status.provider})
              </CardTitle>
              <span
                className={
                  data.status.connected
                    ? "inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800"
                    : "inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600"
                }
              >
                {data.status.connected ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </>
                ) : (
                  "Disconnected"
                )}
              </span>
            </div>
            <CardDescription>
              MockInbox is active by default so the full flow works with zero OAuth keys. Real Gmail OAuth is stubbed behind the same InboxProvider interface.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium" htmlFor="inbox-email">
                Workspace sending address
              </label>
              <Input
                id="inbox-email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>
                Last checked: {formatRelativeTime(data.status.lastPolledAt)}
              </span>
              {data.status.connected ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => handleToggleConnection("disconnect")}
                >
                  Disconnect
                </Button>
              ) : (
                <Button
                  size="sm"
                  disabled={busy !== null}
                  onClick={() => handleToggleConnection("connect")}
                >
                  Connect Gmail (mock)
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Simulate Reply Dev Card */}
        <Card className="border-amber-200/80 bg-amber-50/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-amber-700" />
              Simulate reply (Dev / Mock)
            </CardTitle>
            <CardDescription>
              Inject an inbound reply from any sent lead. AICMO will store a <code>reply_summary</code> knowledge item, mark the lead <strong>replied</strong>, and create a <strong>pending</strong> proposed reply draft.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.sentOrRepliedLeads.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No sent emails yet. Approve and send a draft on a product first, then simulate their reply here.
              </p>
            ) : (
              <form onSubmit={handleSimulateReply} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium" htmlFor="sim-lead">
                    Lead who replied
                  </label>
                  <select
                    id="sim-lead"
                    value={selectedLeadId}
                    onChange={(e) => setSelectedLeadId(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    {data.sentOrRepliedLeads.map((lead) => (
                      <option key={lead.id} value={lead.id}>
                        {lead.name || lead.email} ({lead.company || lead.productName}) — {lead.stage}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium" htmlFor="sim-body">
                    Simulated inbound message
                  </label>
                  <Textarea
                    id="sim-body"
                    rows={3}
                    value={replyBody}
                    onChange={(e) => setReplyBody(e.target.value)}
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="sm" disabled={busy !== null}>
                    {busy === "simulate" ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Ingesting reply...
                      </>
                    ) : (
                      "Simulate reply"
                    )}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Inbound Replies */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <InboxIcon className="h-4 w-4" />
            Captured inbound replies ({data.recentInbound.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {data.recentInbound.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No inbound replies captured yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {data.recentInbound.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {item.leadName}
                      </span>
                      <span className="text-muted-foreground">
                        {item.leadCompany ? `(${item.leadCompany})` : item.leadEmail}
                      </span>
                      <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium">
                        {item.productName}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-zinc-800">
                      {item.subject}
                    </p>
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {item.body}
                    </p>
                  </div>

                  {item.productId && (
                    <Link
                      href={`/app/products/${item.productId}?tab=conversation`}
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-foreground hover:underline"
                    >
                      Review proposed draft
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
