"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3, Loader2, ShieldCheck } from "lucide-react";
import type { AutonomyMode, ProductStatus } from "@/db/schema";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProductStatusPill } from "@/components/ui/status-pill";

interface UsageData {
  totalTokens: number;
  totalSends: number;
  budgetWarning: boolean;
  settings: {
    autonomy: AutonomyMode;
    monthlyTokenBudget: number;
    channels: string[];
  };
  perProduct: Array<{
    productId: string;
    productName: string;
    status: ProductStatus;
    tokens: number;
    sends: number;
    pendingDrafts: number;
    rejectedDrafts: number;
  }>;
}

export default function UsagePage() {
  const [data, setData] = useState<UsageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [budgetInput, setBudgetInput] = useState("150000");
  const [autonomyInput, setAutonomyInput] = useState<AutonomyMode>("draft");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/usage", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as UsageData;
      setData(json);
      setBudgetInput(String(json.settings.monthlyTokenBudget));
      setAutonomyInput(json.settings.autonomy);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsage();
  }, [loadUsage]);

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/usage", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          monthlyTokenBudget: Number(budgetInput),
          autonomy: autonomyInput,
        }),
      });
      if (res.ok) {
        setNotice("Workspace settings saved.");
        await loadUsage();
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading usage...
      </div>
    );
  }

  const pct = Math.min(
    100,
    Math.round((data.totalTokens / Math.max(1, data.settings.monthlyTokenBudget)) * 100)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Usage &amp; Settings</h1>
        <p className="text-sm text-muted-foreground">
          Token usage and outbound send counts per product. Budget triggers a warning banner only (no hard stop in v1).
        </p>
      </div>

      {data.budgetWarning && (
        <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <div>
            <strong>Monthly token budget reached ({data.totalTokens.toLocaleString()} / {data.settings.monthlyTokenBudget.toLocaleString()} tokens).</strong>{" "}
            This is a soft warning only—v1 does not hard-stop model calls.
          </div>
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Total tokens used</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {data.totalTokens.toLocaleString()}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className={
                  data.budgetWarning
                    ? "h-full bg-amber-500"
                    : "h-full bg-primary"
                }
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {pct}% of {data.settings.monthlyTokenBudget.toLocaleString()} monthly budget
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Approved emails sent</CardDescription>
            <CardTitle className="text-2xl tabular-nums">
              {data.totalSends}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">
              Across {data.perProduct.length} product{data.perProduct.length === 1 ? "" : "s"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardDescription>Active channels (v1)</CardDescription>
            <CardTitle className="text-2xl capitalize">
              {data.settings.channels.join(", ")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-[11px] text-muted-foreground">
              Email-only in version one.
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Per-product breakdown */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4" />
            Breakdown by product
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-border bg-secondary/40 text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Product</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium text-right">Tokens</th>
                  <th className="px-4 py-2.5 font-medium text-right">Sent</th>
                  <th className="px-4 py-2.5 font-medium text-right">Pending</th>
                  <th className="px-5 py-2.5 font-medium text-right">Rejected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.perProduct.map((row) => (
                  <tr key={row.productId} className="hover:bg-secondary/20">
                    <td className="px-5 py-3 font-medium">
                      <Link
                        href={`/app/products/${row.productId}`}
                        className="hover:underline"
                      >
                        {row.productName}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <ProductStatusPill status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.tokens.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.sends}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {row.pendingDrafts}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums text-muted-foreground">
                      {row.rejectedDrafts}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Agent Settings (stored for later; v1 behavior fixed) */}
      <Card>
        <CardHeader>
          <CardTitle>Agent settings</CardTitle>
          <CardDescription>
            Adjust the soft monthly token budget warning. Autonomy is stored for future versions, but v1 behavior is fixed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveSettings} className="space-y-4 max-w-lg">
            {notice && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                {notice}
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-medium" htmlFor="token-budget">
                Monthly token budget (warning threshold)
              </label>
              <Input
                id="token-budget"
                type="number"
                min={1000}
                step={1000}
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium" htmlFor="autonomy-mode">
                Autonomy setting (stored only)
              </label>
              <select
                id="autonomy-mode"
                value={autonomyInput}
                onChange={(e) => setAutonomyInput(e.target.value as AutonomyMode)}
                className="flex h-9 w-full rounded-md border border-input bg-card px-3 text-sm"
              >
                <option value="ask">ask</option>
                <option value="draft">draft</option>
                <option value="send">send</option>
              </select>
              <div className="flex items-start gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  Version 1 always requires explicit human approval before any email sends, even when autonomy is set to <code>send</code>.
                </span>
              </div>
            </div>

            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Saving..." : "Save settings"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
