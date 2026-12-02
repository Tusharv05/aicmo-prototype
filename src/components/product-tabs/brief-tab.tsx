"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Plus,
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
import { BriefStatusPill } from "@/components/ui/status-pill";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ProductDetailData } from "./overview-tab";

export function BriefTab({
  data,
  onUpdated,
  onNavigateQuestions,
  onNavigateLeads,
}: {
  data: ProductDetailData;
  onUpdated: () => Promise<void>;
  onNavigateQuestions: () => void;
  onNavigateLeads: () => void;
}) {
  const [selectedBriefId, setSelectedBriefId] = useState<string | null>(
    data.briefs[0]?.id ?? null
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showContextForm, setShowContextForm] = useState(false);
  const [ctxTitle, setCtxTitle] = useState("");
  const [ctxText, setCtxText] = useState("");

  const activeBrief =
    data.briefs.find((b) => b.id === selectedBriefId) ?? data.briefs[0] ?? null;

  const canRegenerate = data.product.status === "brief_ready";

  async function handleApprove(briefId: string) {
    setBusyAction("approve");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/products/${data.product.id}/brief/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ briefId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to approve brief.");
      } else {
        setNotice("Brief approved. Product is now Active and ready for lead imports and drafting.");
        await onUpdated();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRegenerate() {
    setBusyAction("regenerate");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(
        `/api/products/${data.product.id}/brief/regenerate`,
        { method: "POST" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to regenerate brief.");
      } else {
        setSelectedBriefId(json.brief?.id ?? null);
        setNotice(`Generated brief v${json.brief?.version} from latest knowledge.`);
        await onUpdated();
      }
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAddContext(e: React.FormEvent) {
    e.preventDefault();
    setBusyAction("context");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/products/${data.product.id}/context`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: ctxTitle, text: ctxText }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to add context.");
      } else {
        setCtxTitle("");
        setCtxText("");
        setShowContextForm(false);
        setNotice(
          "Context added to product knowledge. Future drafts (and regenerated briefs) will use it."
        );
        await onUpdated();
      }
    } finally {
      setBusyAction(null);
    }
  }

  if (!activeBrief) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 px-6 text-center">
          <p className="text-sm font-medium">No campaign brief yet</p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            {data.product.status === "needs_answers"
              ? "Resolve the blocking questions first. AICMO will not invent missing audience, offer, proof, or CTA details."
              : "Research is still running. Your draft brief will appear once research and blocking questions finish."}
          </p>
          {data.product.status === "needs_answers" && (
            <Button className="mt-4" size="sm" onClick={onNavigateQuestions}>
              Go to blocking questions
            </Button>
          )}
        </CardContent>
      </Card>
    );
  }

  const isThinProof = activeBrief.proof.toLowerCase().includes("thin");

  return (
    <div className="space-y-5">
      {/* Top toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {data.briefs.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setSelectedBriefId(b.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
                b.id === activeBrief.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary"
              )}
            >
              v{b.version}
              <span className="opacity-75">({b.status})</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowContextForm((v) => !v)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add context
          </Button>

          <Button
            variant="outline"
            size="sm"
            disabled={!canRegenerate || busyAction !== null}
            title={
              canRegenerate
                ? "Regenerate a new draft version using latest knowledge"
                : "Regenerate is only available while status is Brief ready (not after Active)"
            }
            onClick={handleRegenerate}
          >
            {busyAction === "regenerate" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Regenerate
          </Button>

          {activeBrief.status !== "approved" && (
            <Button
              variant="success"
              size="sm"
              disabled={busyAction !== null}
              onClick={() => handleApprove(activeBrief.id)}
            >
              {busyAction === "approve" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5" />
              )}
              Approve brief v{activeBrief.version}
            </Button>
          )}

          {activeBrief.status === "approved" && (
            <Button size="sm" onClick={onNavigateLeads}>
              Import & draft leads
            </Button>
          )}
        </div>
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

      {/* Add context form */}
      {showContextForm && (
        <Card className="border-zinc-300">
          <CardHeader>
            <CardTitle>Add manual context</CardTitle>
            <CardDescription>
              Store positioning notes, objections, or real customer proof not on the public site.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddContext} className="space-y-3">
              <Input
                required
                placeholder="Title (e.g. Q4 pricing nuance or Security FAQ)"
                value={ctxTitle}
                onChange={(e) => setCtxTitle(e.target.value)}
              />
              <Textarea
                required
                rows={3}
                placeholder="Paste verified facts or context for future drafts..."
                value={ctxText}
                onChange={(e) => setCtxText(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowContextForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busyAction === "context"}>
                  Save context
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Labeled Assumptions */}
      {activeBrief.assumptions.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Labeled assumptions ({activeBrief.assumptions.length})
          </div>
          <ul className="list-disc pl-5 space-y-1 text-xs text-amber-900">
            {activeBrief.assumptions.map((a, idx) => (
              <li key={idx}>{a}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Brief Fields */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">
                Campaign brief v{activeBrief.version}
              </CardTitle>
              <CardDescription>
                Created {formatRelativeTime(activeBrief.createdAt)} · Channels:{" "}
                {activeBrief.channels.join(", ")} (email-only in v1)
              </CardDescription>
            </div>
            <BriefStatusPill status={activeBrief.status} />
          </div>
        </CardHeader>

        <CardContent className="grid gap-5 pt-5 md:grid-cols-2">
          <div className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              ICP (Target audience)
            </h4>
            <p className="text-sm leading-relaxed">{activeBrief.icp}</p>
          </div>

          <div className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pains
            </h4>
            <p className="text-sm leading-relaxed">{activeBrief.pains}</p>
          </div>

          <div className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Offer
            </h4>
            <p className="text-sm leading-relaxed">{activeBrief.offer}</p>
          </div>

          <div className="space-y-1">
            <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Proof
              {isThinProof && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold normal-case text-amber-900">
                  Thin proof visible
                </span>
              )}
            </h4>
            <p
              className={cn(
                "text-sm leading-relaxed",
                isThinProof && "rounded-md border border-amber-200 bg-amber-50/50 p-2.5 text-amber-950"
              )}
            >
              {activeBrief.proof}
            </p>
          </div>

          <div className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tone
            </h4>
            <p className="text-sm leading-relaxed">{activeBrief.tone}</p>
          </div>

          <div className="space-y-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Call to action (CTA)
            </h4>
            <p className="text-sm leading-relaxed">{activeBrief.cta}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
