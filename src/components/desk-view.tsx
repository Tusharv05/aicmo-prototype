"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import type { ProductStatus } from "@/db/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { ProductStatusPill } from "@/components/ui/status-pill";
import { formatRelativeTime } from "@/lib/utils";

interface ProductSummary {
  id: string;
  name: string;
  url: string;
  notes: string;
  status: ProductStatus;
  researchSummary: string | null;
  updatedAt: string;
  counts: {
    openBlockingQuestions: number;
    leads: number;
    pendingDrafts: number;
    sentEmails: number;
    replies: number;
  };
}

export function DeskView() {
  const [products, setProducts] = useState<ProductSummary[]>([]);
  const [aiProvider, setAiProvider] = useState("mock");
  const [inboxProvider, setInboxProvider] = useState("mock");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await fetch("/api/products", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setProducts(data.products ?? []);
      setAiProvider(data.aiProvider ?? "mock");
      setInboxProvider(data.inboxProvider ?? "mock");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Auto-refresh while any product is in researching state
  const hasResearching = products.some((p) => p.status === "researching");
  useEffect(() => {
    if (!hasResearching) return;
    const interval = setInterval(fetchProducts, 2000);
    return () => clearInterval(interval);
  }, [hasResearching, fetchProducts]);

  async function handleAddProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, name, notes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Could not add product.");
        setSubmitting(false);
        return;
      }

      const createdId = data.product.id as string;
      setUrl("");
      setName("");
      setNotes("");
      setModalOpen(false);
      await fetchProducts();

      // Trigger research workflow in the background (awaited request on server, non-blocking in UI)
      fetch(`/api/products/${createdId}/research`, { method: "POST" })
        .then(() => fetchProducts())
        .catch(() => fetchProducts());
    } catch {
      setFormError("Network error while adding product.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Products</h1>
          <p className="text-sm text-muted-foreground">
            One desk for our team. Research → clarify → brief → import leads → draft → approve → send → replies.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center rounded-md border border-border bg-card px-2.5 py-1 text-xs text-muted-foreground">
            AI: <strong className="ml-1 text-foreground">{aiProvider}</strong> · Inbox:{" "}
            <strong className="ml-1 text-foreground">{inboxProvider}</strong>
          </span>
          <Button variant="outline" size="sm" onClick={fetchProducts}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Button onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            Add product
          </Button>
        </div>
      </div>

      {hasResearching && (
        <div className="flex items-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Research is running in the background. This page refreshes automatically.
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-14 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Loading desk...
            </div>
          ) : products.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <p className="text-sm font-medium">No products on the desk yet</p>
              <p className="mt-1 max-w-md text-xs text-muted-foreground">
                Add a live product URL and any notes you already trust. AICMO will read the site, ask blocking questions if anything important is missing, and draft a brief for your review.
              </p>
              <Button className="mt-4" onClick={() => setModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add your first product
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-secondary/40 text-xs font-medium text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Blocking Qs</th>
                    <th className="px-4 py-3 text-right">Leads</th>
                    <th className="px-4 py-3 text-right">Pending drafts</th>
                    <th className="px-4 py-3 text-right">Sent</th>
                    <th className="px-4 py-3 text-right">Updated</th>
                    <th className="px-5 py-3 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {products.map((product) => (
                    <tr
                      key={product.id}
                      className="transition-colors hover:bg-secondary/30"
                    >
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/app/products/${product.id}`}
                          className="font-medium text-foreground hover:underline"
                        >
                          {product.name}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                          <span className="truncate max-w-[260px]">{product.url}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <ProductStatusPill status={product.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {product.counts.openBlockingQuestions > 0 ? (
                          <span className="font-medium text-amber-800">
                            {product.counts.openBlockingQuestions} open
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {product.counts.leads}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {product.counts.pendingDrafts > 0 ? (
                          <span className="font-medium text-amber-800">
                            {product.counts.pendingDrafts}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">0</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        {product.counts.sentEmails}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-muted-foreground">
                        {formatRelativeTime(product.updatedAt)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/app/products/${product.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-foreground hover:underline"
                        >
                          Open
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-border bg-card shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="text-base font-semibold">Add product</h2>
                <p className="text-xs text-muted-foreground">
                  AICMO will fetch up to 5 public pages on this site (SSRF-guarded) and ask clarifying questions before writing a brief.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="space-y-4 p-5">
              {formError && (
                <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-medium" htmlFor="product-url">
                  Public product URL <span className="text-rose-600">*</span>
                </label>
                <Input
                  id="product-url"
                  type="url"
                  required
                  placeholder="https://example.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <p className="text-[11px] text-muted-foreground">
                  Private IPs and localhost URLs are blocked by SSRF protection.
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium" htmlFor="product-name">
                  Product name (optional)
                </label>
                <Input
                  id="product-name"
                  placeholder="Derived from domain if left blank"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium" htmlFor="product-notes">
                  Founder notes (optional)
                </label>
                <Textarea
                  id="product-notes"
                  rows={4}
                  placeholder="Positioning, ICP hints, real proof, or things not on the public site..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Starting research...
                    </>
                  ) : (
                    "Add & start research"
                  )}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
