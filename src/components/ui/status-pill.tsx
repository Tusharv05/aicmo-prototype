import { cn } from "@/lib/utils";
import type { BriefStatus, LeadStage, MessageStatus, ProductStatus } from "@/db/schema";

const PRODUCT_STATUS_STYLES: Record<
  ProductStatus,
  { label: string; className: string; dot: string }
> = {
  researching: {
    label: "Researching",
    className: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-500 animate-pulse",
  },
  needs_answers: {
    label: "Questions for you",
    className: "bg-amber-50 text-amber-900 border-amber-200",
    dot: "bg-amber-500",
  },
  brief_ready: {
    label: "Brief ready",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200",
    dot: "bg-indigo-500",
  },
  active: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
};

export function ProductStatusPill({
  status,
  className,
}: {
  status: ProductStatus;
  className?: string;
}) {
  const cfg = PRODUCT_STATUS_STYLES[status] ?? PRODUCT_STATUS_STYLES.researching;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        cfg.className,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

const LEAD_STAGE_STYLES: Record<LeadStage, { label: string; className: string }> = {
  new: { label: "New", className: "bg-zinc-100 text-zinc-700 border-zinc-200" },
  drafted: { label: "Drafted", className: "bg-amber-50 text-amber-800 border-amber-200" },
  sent: { label: "Sent", className: "bg-sky-50 text-sky-800 border-sky-200" },
  replied: { label: "Replied", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  closed: { label: "Closed", className: "bg-zinc-100 text-zinc-500 border-zinc-200" },
};

export function LeadStagePill({ stage }: { stage: LeadStage }) {
  const cfg = LEAD_STAGE_STYLES[stage] ?? LEAD_STAGE_STYLES.new;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        cfg.className
      )}
    >
      {cfg.label}
    </span>
  );
}

const MESSAGE_STATUS_STYLES: Record<MessageStatus, { label: string; className: string }> = {
  pending: { label: "Pending approval", className: "bg-amber-50 text-amber-900 border-amber-200" },
  approved: { label: "Approved", className: "bg-sky-50 text-sky-800 border-sky-200" },
  sent: { label: "Sent", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  rejected: { label: "Rejected", className: "bg-rose-50 text-rose-800 border-rose-200" },
};

export function MessageStatusPill({ status }: { status: MessageStatus }) {
  const cfg = MESSAGE_STATUS_STYLES[status] ?? MESSAGE_STATUS_STYLES.pending;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        cfg.className
      )}
    >
      {cfg.label}
    </span>
  );
}

const BRIEF_STATUS_STYLES: Record<BriefStatus, { label: string; className: string }> = {
  draft: { label: "Draft", className: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  approved: { label: "Approved", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  superseded: { label: "Superseded", className: "bg-zinc-100 text-zinc-600 border-zinc-200" },
};

export function BriefStatusPill({ status }: { status: BriefStatus }) {
  const cfg = BRIEF_STATUS_STYLES[status] ?? BRIEF_STATUS_STYLES.draft;
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        cfg.className
      )}
    >
      {cfg.label}
    </span>
  );
}
