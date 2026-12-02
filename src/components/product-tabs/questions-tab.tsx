"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, HelpCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import type { ProductDetailData } from "./overview-tab";

export function QuestionsTab({
  data,
  onUpdated,
  onNavigateBrief,
}: {
  data: ProductDetailData;
  onUpdated: () => Promise<void>;
  onNavigateBrief: () => void;
}) {
  const [draftAnswers, setDraftAnswers] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const q of data.questions) {
      if (q.answer) initial[q.id] = q.answer;
    }
    return initial;
  });

  const [acceptedAssumptions, setAcceptedAssumptions] = useState<
    Record<string, boolean>
  >(() => {
    const initial: Record<string, boolean> = {};
    for (const q of data.questions) {
      initial[q.id] = q.assumptionAccepted;
    }
    return initial;
  });

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const blockingQuestions = data.questions.filter((q) => q.blocking);
  const optionalQuestions = data.questions.filter((q) => !q.blocking);
  const openBlockingCount = blockingQuestions.filter(
    (q) => q.status === "open"
  ).length;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);

    try {
      const payload = data.questions
        .map((q) => ({
          questionId: q.id,
          answer: draftAnswers[q.id]?.trim() ?? "",
          acceptAssumption: Boolean(acceptedAssumptions[q.id]),
        }))
        .filter((item) => item.answer.length > 0 || item.acceptAssumption);

      if (payload.length === 0) {
        setError("Enter at least one answer or accept an offered assumption.");
        setSaving(false);
        return;
      }

      const res = await fetch(`/api/products/${data.product.id}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to save answers.");
        setSaving(false);
        return;
      }

      await onUpdated();
      if (json.briefGenerated) {
        setFeedback("All blocking questions resolved — campaign brief v1 generated!");
        onNavigateBrief();
      } else if (json.allBlockingResolved) {
        setFeedback("Answers saved and added to product knowledge.");
      } else {
        setFeedback("Saved. Resolve the remaining blocking questions to finish the brief.");
      }
    } catch {
      setError("Network error while saving answers.");
    } finally {
      setSaving(false);
    }
  }

  if (data.questions.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          {data.product.status === "researching"
            ? "Research is still running. Clarifying questions will appear here shortly."
            : "No clarifying questions were needed for this product."}
        </CardContent>
      </Card>
    );
  }

  function renderQuestionCard(q: ProductDetailData["questions"][number]) {
    const isResolved = q.status === "answered" || q.status === "assumed";
    const accepted = Boolean(acceptedAssumptions[q.id]);

    return (
      <div
        key={q.id}
        className="rounded-lg border border-border bg-card p-4 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                {q.category}
              </span>
              {q.blocking ? (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                  Blocking
                </span>
              ) : (
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                  Optional
                </span>
              )}
            </div>
            <p className="text-sm font-medium text-foreground">{q.text}</p>
          </div>

          {isResolved && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 border border-emerald-200">
              <CheckCircle2 className="h-3 w-3" />
              {q.status === "assumed" ? "Assumption accepted" : "Answered"}
            </span>
          )}
        </div>

        <Textarea
          rows={2}
          placeholder="Write your grounded answer..."
          value={draftAnswers[q.id] ?? ""}
          disabled={accepted}
          onChange={(e) => {
            setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
            if (e.target.value.trim()) {
              setAcceptedAssumptions((prev) => ({ ...prev, [q.id]: false }));
            }
          }}
        />

        {q.suggestedAssumption && (
          <label className="flex items-start gap-2.5 rounded-md border border-dashed border-amber-300 bg-amber-50/50 p-3 text-xs cursor-pointer">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-zinc-300"
              checked={accepted}
              onChange={(e) => {
                const checked = e.target.checked;
                setAcceptedAssumptions((prev) => ({ ...prev, [q.id]: checked }));
                if (checked) {
                  setDraftAnswers((prev) => ({ ...prev, [q.id]: "" }));
                }
              }}
            />
            <div className="space-y-0.5">
              <span className="font-medium text-amber-950">
                Accept this assumption instead
              </span>
              <p className="text-amber-900/90 leading-relaxed">
                {q.suggestedAssumption}
              </p>
              <p className="text-[11px] text-amber-800/80">
                Accepted assumptions are visibly labeled in the campaign brief.
              </p>
            </div>
          </label>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {openBlockingCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>
              {openBlockingCount} blocking question{openBlockingCount === 1 ? "" : "s"} must be resolved
            </strong>{" "}
            before AICMO can finish the campaign brief. Blocking questions never ship with a silent default—either type an answer or explicitly check &ldquo;Accept this assumption&rdquo;.
          </div>
        </div>
      )}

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

      {blockingQuestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <HelpCircle className="h-4 w-4 text-amber-600" />
              Blocking questions ({blockingQuestions.length})
            </CardTitle>
            <CardDescription>
              Missing ICP, offer, proof, or CTA details that stop brief generation until resolved.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {blockingQuestions.map(renderQuestionCard)}
          </CardContent>
        </Card>
      )}

      {optionalQuestions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Optional questions ({optionalQuestions.length})</CardTitle>
            <CardDescription>
              Helpful nuance for tone and positioning; these do not block the brief.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {optionalQuestions.map(renderQuestionCard)}
          </CardContent>
        </Card>
      )}

      <div className="flex items-center justify-end gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving & updating brief...
            </>
          ) : openBlockingCount > 0 ? (
            "Save answers & generate brief"
          ) : (
            "Update answers"
          )}
        </Button>
      </div>
    </form>
  );
}
