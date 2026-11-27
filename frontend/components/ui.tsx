import { ReactNode } from "react";
import { daysUntil } from "@/lib/api";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
      <div>
        <h1 className="text-[28px] font-semibold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-sm font-semibold text-slate-900">{children}</h3>
      {right}
    </div>
  );
}

const SEV: Record<string, string> = {
  High: "bg-rose-50 text-rose-700 ring-rose-200",
  Medium: "bg-amber-50 text-amber-700 ring-amber-200",
  Low: "bg-sky-50 text-sky-700 ring-sky-200",
  None: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

const SEV_DOT: Record<string, string> = {
  High: "bg-rose-500",
  Medium: "bg-amber-500",
  Low: "bg-sky-500",
  None: "bg-emerald-500",
};

export function SeverityBadge({ value }: { value?: string }) {
  const v = value && SEV[value] ? value : "None";
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${SEV[v]}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${SEV_DOT[v]}`} />
      {v === "None" ? "No gap" : v}
    </span>
  );
}

const STATUS: Record<string, string> = {
  "Pending Review": "bg-amber-50 text-amber-800 ring-amber-200",
  Approved: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Approved (Edited)": "bg-indigo-50 text-indigo-700 ring-indigo-200",
  Rejected: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function StatusBadge({ value }: { value?: string }) {
  const v = value || "Pending Review";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${STATUS[v] || STATUS["Pending Review"]}`}>
      {v}
    </span>
  );
}

export function ConfidenceBar({ value }: { value?: number }) {
  const p = Math.round((Number(value) || 0) * 100);
  const color = p >= 80 ? "bg-emerald-500" : p >= 60 ? "bg-amber-500" : "bg-rose-500";
  return (
    <div className="flex items-center gap-2 min-w-[96px]">
      <div className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${p}%` }} />
      </div>
      <span className="text-xs tabular-nums text-slate-600 w-9 text-right">{p}%</span>
    </div>
  );
}
export function DueBadge({ due, severity }: { due?: string | null; severity?: string }) {
  if (severity === "None") return <span className="text-xs font-medium text-emerald-700">Compliant</span>;
  const n = daysUntil(due);
  if (n === null) return <span className="text-xs text-slate-400">—</span>;
  const cls =
    n < 0
      ? "bg-rose-600 text-white"
      : n <= 14
      ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
      : n <= 45
      ? "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200"
      : "bg-slate-100 text-slate-600";
  const label = n < 0 ? `Overdue ${-n}d` : n === 0 ? "Due today" : `${n}d left`;
  return (
    <div>
      <div className="text-xs text-slate-500 tabular-nums">{due}</div>
      <span className={`inline-flex mt-1 px-2 py-0.5 rounded-full text-[11px] font-medium ${cls}`}>{label}</span>
    </div>
  );
}

export function VerdictBadge({ value }: { value?: string }) {
  const v = value || "Not checked";
  const cls =
    v === "Agree"
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : v.startsWith("Partially")
      ? "bg-amber-50 text-amber-700 ring-amber-200"
      : v === "Disagree"
      ? "bg-rose-50 text-rose-700 ring-rose-200"
      : "bg-slate-100 text-slate-600 ring-slate-200";
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${cls}`}>
      Verifier: {v}
    </span>
  );
}