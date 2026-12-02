"use client";

import { useState } from "react";
import { FileSpreadsheet, Loader2, Sparkles, Upload } from "lucide-react";
import { SAMPLE_LEADS_CSV } from "@/lib/sample-leads";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { LeadStagePill } from "@/components/ui/status-pill";
import type { ProductDetailData } from "./overview-tab";

export function LeadsTab({
  data,
  onUpdated,
  onNavigateConversation,
}: {
  data: ProductDetailData;
  onUpdated: () => Promise<void>;
  onNavigateConversation: () => void;
}) {
  const [csvText, setCsvText] = useState("");
  const [importing, setImporting] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [importSummary, setImportSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasApprovedBrief =
    data.product.status === "active" &&
    data.briefs.some((b) => b.status === "approved");

  const newLeadsCount = data.leads.filter((l) => l.stage === "new").length;

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    setError(null);
    setImportSummary(null);

    try {
      const res = await fetch(
        `/api/products/${data.product.id}/leads/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ csv: csvText }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to import leads.");
        return;
      }

      setImportSummary(
        `Imported ${json.imported} lead${json.imported === 1 ? "" : "s"} · Skipped ${json.skippedDuplicates} duplicate${json.skippedDuplicates === 1 ? "" : "s"}${
          json.invalidRows > 0 ? ` · ${json.invalidRows} invalid row(s)` : ""
        }.`
      );
      setCsvText("");
      await onUpdated();
    } catch {
      setError("Network error while importing leads.");
    } finally {
      setImporting(false);
    }
  }

  async function handleDraftEmails() {
    setDrafting(true);
    setError(null);
    setImportSummary(null);
    try {
      const res = await fetch(`/api/products/${data.product.id}/leads/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to draft emails.");
        return;
      }
      setImportSummary(
        `Created ${json.draftedCount} pending plain-text email draft${
          json.draftedCount === 1 ? "" : "s"
        }. Review and approve each one in Conversation.`
      );
      await onUpdated();
      if (json.draftedCount > 0) {
        onNavigateConversation();
      }
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* CSV Paste Box */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-1.5">
                <Upload className="h-4 w-4" />
                Import leads (CSV or pasted lines)
              </CardTitle>
              <CardDescription>
                Columns: <code>email, name, company, title, notes</code>. Up to 50 contacts per import. Duplicates for this product are skipped.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCsvText(SAMPLE_LEADS_CSV)}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Load 8 sample leads
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleImport} className="space-y-3">
            {error && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}
            {importSummary && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                {importSummary}
              </div>
            )}

            <Textarea
              rows={5}
              placeholder={"email,name,company,title,notes\nalex@acme.io,Alex Rivera,Acme Corp,VP Finance,Uses Stripe + NetSuite"}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="font-mono text-xs"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-muted-foreground">
                We never scrape LinkedIn or Reddit. Only contacts you import appear here.
              </span>
              <Button type="submit" size="sm" disabled={importing || !csvText.trim()}>
                {importing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Importing...
                  </>
                ) : (
                  "Import leads"
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Leads Table + Draft Trigger */}
      <Card>
        <CardHeader className="border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Imported leads ({data.leads.length})</CardTitle>
              <CardDescription>
                {hasApprovedBrief
                  ? `${newLeadsCount} new lead${newLeadsCount === 1 ? "" : "s"} ready for plain-text drafting.`
                  : "Approve a campaign brief first to enable email drafting."}
              </CardDescription>
            </div>

            <Button
              size="sm"
              disabled={!hasApprovedBrief || newLeadsCount === 0 || drafting}
              title={
                !hasApprovedBrief
                  ? "Approve the campaign brief first"
                  : newLeadsCount === 0
                    ? "Import new leads to draft emails"
                    : "Draft grounded plain-text emails for all new leads"
              }
              onClick={handleDraftEmails}
            >
              {drafting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Drafting emails...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Draft emails ({newLeadsCount})
                </>
              )}
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {data.leads.length === 0 ? (
            <div className="py-10 text-center text-xs text-muted-foreground">
              No leads imported yet. Click &ldquo;Load 8 sample leads&rdquo; above to try the full loop immediately.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/40 text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Contact</th>
                    <th className="px-4 py-2.5 font-medium">Company & title</th>
                    <th className="px-4 py-2.5 font-medium">Notes</th>
                    <th className="px-4 py-2.5 font-medium text-right">Stage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.leads.map((lead) => (
                    <tr key={lead.id} className="hover:bg-secondary/20">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">
                          {lead.name || "—"}
                        </div>
                        <div className="text-muted-foreground">{lead.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-foreground">{lead.company || "—"}</div>
                        <div className="text-muted-foreground">{lead.title || ""}</div>
                      </td>
                      <td className="px-4 py-3 max-w-xs text-muted-foreground">
                        {lead.notes || "—"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <LeadStagePill stage={lead.stage} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
