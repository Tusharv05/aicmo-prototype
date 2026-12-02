"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { ProductStatusPill } from "@/components/ui/status-pill";
import { cn } from "@/lib/utils";
import { OverviewTab, type ProductDetailData } from "./product-tabs/overview-tab";
import { QuestionsTab } from "./product-tabs/questions-tab";
import { BriefTab } from "./product-tabs/brief-tab";
import { LeadsTab } from "./product-tabs/leads-tab";
import { ConversationTab } from "./product-tabs/conversation-tab";

type TabKey = "overview" | "questions" | "brief" | "leads" | "conversation";

export function ProductWorkspace({ productId }: { productId: string }) {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as TabKey | null) ?? "overview";

  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);
  const [data, setData] = useState<ProductDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const loadProduct = useCallback(async () => {
    try {
      const res = await fetch(`/api/products/${productId}`, {
        cache: "no-store",
      });
      if (res.status === 404) {
        setNotFound(true);
        return;
      }
      if (!res.ok) return;
      const json = (await res.json()) as ProductDetailData;
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  // Auto-poll while researching
  const isResearching = data?.product.status === "researching";
  useEffect(() => {
    if (!isResearching) return;
    const interval = setInterval(loadProduct, 2000);
    return () => clearInterval(interval);
  }, [isResearching, loadProduct]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-muted-foreground">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading product workspace...
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm font-medium">Product not found</p>
        <Link
          href="/app"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products desk
        </Link>
      </div>
    );
  }

  const openBlockingCount = data.questions.filter(
    (q) => q.blocking && q.status === "open"
  ).length;
  const pendingDraftsCount = data.messages.filter(
    (m) => m.direction === "outbound" && m.status === "pending"
  ).length;

  const tabs: Array<{ key: TabKey; label: string; badge?: number; warn?: boolean }> = [
    { key: "overview", label: "Overview" },
    {
      key: "questions",
      label: "Questions",
      badge: openBlockingCount > 0 ? openBlockingCount : undefined,
      warn: openBlockingCount > 0,
    },
    {
      key: "brief",
      label: "Brief",
      badge: data.briefs.length > 0 ? data.briefs.length : undefined,
    },
    {
      key: "leads",
      label: "Leads",
      badge: data.leads.length > 0 ? data.leads.length : undefined,
    },
    {
      key: "conversation",
      label: "Conversation",
      badge: pendingDraftsCount > 0 ? pendingDraftsCount : undefined,
      warn: pendingDraftsCount > 0,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="space-y-3">
        <Link
          href="/app"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Products
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold tracking-tight">
                {data.product.name}
              </h1>
              <ProductStatusPill status={data.product.status} />
            </div>
            <a
              href={data.product.url}
              target="_blank"
              rel="noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              {data.product.url}
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </div>

      {/* Tab Bar */}
      <div className="border-b border-border">
        <nav className="-mb-px flex gap-1 overflow-x-auto">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "border-primary text-foreground"
                    : "border-transparent text-muted-foreground hover:border-zinc-300 hover:text-foreground"
                )}
              >
                {tab.label}
                {tab.badge !== undefined && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none",
                      tab.warn
                        ? "bg-amber-100 text-amber-900"
                        : "bg-secondary text-muted-foreground"
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Tab Content */}
      {activeTab === "overview" && (
        <OverviewTab data={data} onNavigateTab={setActiveTab} />
      )}
      {activeTab === "questions" && (
        <QuestionsTab
          data={data}
          onUpdated={loadProduct}
          onNavigateBrief={() => setActiveTab("brief")}
        />
      )}
      {activeTab === "brief" && (
        <BriefTab
          data={data}
          onUpdated={loadProduct}
          onNavigateQuestions={() => setActiveTab("questions")}
          onNavigateLeads={() => setActiveTab("leads")}
        />
      )}
      {activeTab === "leads" && (
        <LeadsTab
          data={data}
          onUpdated={loadProduct}
          onNavigateConversation={() => setActiveTab("conversation")}
        />
      )}
      {activeTab === "conversation" && (
        <ConversationTab data={data} onUpdated={loadProduct} />
      )}
    </div>
  );
}
