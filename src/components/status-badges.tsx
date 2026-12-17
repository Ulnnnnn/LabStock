import { cn } from "@/lib/utils";
import { LOAN_STATUS_LABEL, type Condition, type LoanStatus, type StockStatus } from "@/lib/labstock";

type Tone = "success" | "warning" | "info" | "danger" | "neutral";

const TONES: Record<Tone, string> = {
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
  danger: "bg-danger-soft text-danger",
  neutral: "bg-neutral-soft text-neutral",
};

const DOTS: Record<Tone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  info: "bg-info",
  danger: "bg-danger",
  neutral: "bg-neutral",
};

export function Pill({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
        TONES[tone],
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", DOTS[tone])} aria-hidden />
      {children}
    </span>
  );
}

const STOCK_TONE: Record<StockStatus, Tone> = {
  Tersedia: "success",
  "Stok Terbatas": "warning",
  Habis: "danger",
};

export function StockBadge({ status }: { status: StockStatus }) {
  return <Pill tone={STOCK_TONE[status]}>{status}</Pill>;
}

const LOAN_TONE: Record<LoanStatus, Tone> = {
  pending: "warning",
  approved: "success",
  returned: "neutral",
  rejected: "danger",
};

export function LoanBadge({ status }: { status: LoanStatus }) {
  return <Pill tone={LOAN_TONE[status]}>{LOAN_STATUS_LABEL[status]}</Pill>;
}

const CONDITION_TONE: Record<Condition, Tone> = {
  Baik: "success",
  "Perlu Perawatan": "warning",
  "Rusak Ringan": "danger",
};

export function ConditionBadge({ condition }: { condition: Condition }) {
  return <Pill tone={CONDITION_TONE[condition]}>{condition}</Pill>;
}
