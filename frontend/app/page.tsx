"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ListChecks, Clock, AlertTriangle, CalendarClock, Flag, Search, UploadCloud, ChevronRight,
} from "lucide-react";
import { API, apiFetch, Obligation, daysUntil } from "@/lib/api";
import {
  Card, PageHeader, SectionTitle, SeverityBadge, StatusBadge, ConfidenceBar, DueBadge,
} from "@/components/ui";

function Kpi({ label, value, icon: Icon, tone, hint }: { label: string; value: number; icon: any; tone: string; hint?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-500">{label}</span>
        <span className={`w-9 h-9 rounded-xl grid place-items-center ${tone}`}>
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <div className="mt-3 text-3xl font-semibold tabular-nums tracking-tight">{value}</div>
      {hint && <div className="text-xs text-slate-400 mt-1">{hint}</div>}
    </Card>
  );
}

const SEVS: [string, string, string][] = [
  ["High", "bg-rose-500", "High"],
  ["Medium", "bg-amber-500", "Medium"],
  ["Low", "bg-sky-500", "Low"],
  ["None", "bg-emerald-500", "No gap"],
];

export default function Dashboard() {
  const router = useRouter();
  const [items, setItems] = useState<Obligation[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("All");
  const [sev, setSev] = useState("All");
  const [onlyFlagged, setOnlyFlagged] = useState(false);

  useEffect(() => {
    apiFetch(`${API}/obligations`).then((r) => r.json()).then(setItems);
  }, []);

  const open = items.filter((o) => o.status !== "Rejected" && o.severity !== "None");

  const metrics = useMemo(() => {
    const due30 = open.filter((o) => {
      const n = daysUntil(o.due_date);
      return n !== null && n >= 0 && n <= 30;
    }).length;
    const overdue = open.filter((o) => {
      const n = daysUntil(o.due_date);
      return n !== null && n < 0;
    }).length;
    return {
      pending: items.filter((o) => o.status === "Pending Review").length,
      flagged: items.filter((o) => o.needs_attention && o.status === "Pending Review").length,
      high: items.filter((o) => o.severity === "High").length,
      due30,
      overdue,
    };
  }, [items]);

  const sevCount = useMemo(() => {
    const m: Record<string, number> = { High: 0, Medium: 0, Low: 0, None: 0 };
    items.forEach((o) => {
      const k = m[o.severity] !== undefined ? o.severity : "None";
      m[k] += 1;
    });
    return m;
  }, [items]);

  const byReg = useMemo(() => {
    const m: Record<string, number> = {};
    items.forEach((o) => (m[o.regulator || "Other"] = (m[o.regulator || "Other"] || 0) + 1));
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const total = items.length || 1;
  const maxReg = byReg.length ? byReg[0][1] : 1;

  const shown = items.filter(
    (o) =>
      (status === "All" || o.status === status) &&
      (sev === "All" || o.severity === sev) &&
      (!onlyFlagged || o.needs_attention) &&
      (q === "" ||
        `${o.obligation} ${o.regulator} ${o.owner} ${o.clause_ref} ${o.circular_title}`
          .toLowerCase()
          .includes(q.toLowerCase()))
  );

  const selectCls =
    "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30";

  return (
    <div>
      <PageHeader
        title="Compliance overview"
        subtitle="Regulatory obligations, gaps, deadlines and sign-off status across all ingested circulars."
        action={
          <Link
            href="/upload"
            className="inline-flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            <UploadCloud className="w-4 h-4" />
            Ingest circular
          </Link>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        <Kpi label="Obligations" value={items.length} icon={ListChecks} tone="bg-indigo-50 text-indigo-600" />
        <Kpi label="Pending review" value={metrics.pending} icon={Clock} tone="bg-amber-50 text-amber-600" />
        <Kpi label="Flagged by agents" value={metrics.flagged} icon={Flag} tone="bg-orange-50 text-orange-600" hint="Verifier disagreed or low confidence" />
        <Kpi label="High-severity gaps" value={metrics.high} icon={AlertTriangle} tone="bg-rose-50 text-rose-600" />
        <Kpi label="Due in 30 days" value={metrics.due30} icon={CalendarClock} tone="bg-sky-50 text-sky-600" hint={`${metrics.overdue} overdue`} />
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <Card className="p-6 lg:col-span-2">
          <SectionTitle right={<span className="text-xs text-slate-500">{items.length} findings</span>}>
            Gap severity distribution
          </SectionTitle>
          <div className="flex h-3 rounded-full overflow-hidden bg-slate-100">
            {SEVS.map(([k, c]) => (
              <div key={k} className={c} style={{ width: `${(sevCount[k] / total) * 100}%` }} />
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            {SEVS.map(([k, c, label]) => (
              <button
                key={k}
                onClick={() => setSev(sev === k ? "All" : k)}
                className={`text-left rounded-xl p-3 border transition-colors ${
                  sev === k ? "border-slate-900" : "border-slate-100 hover:border-slate-200"
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className={`w-2 h-2 rounded-full ${c}`} />
                  {label}
                </div>
                <div className="text-2xl font-semibold tabular-nums mt-1">{sevCount[k]}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <SectionTitle>Obligations by regulator</SectionTitle>
          <div className="space-y-3">
            {byReg.length === 0 && <p className="text-sm text-slate-500">No data yet.</p>}
            {byReg.map(([r, n]) => (
              <div key={r}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="font-medium text-slate-700">{r}</span>
                  <span className="tabular-nums text-slate-500">{n}</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-indigo-500" style={{ width: `${(n / maxReg) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 p-4 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search obligations, owners, clauses…"
              className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>
          <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>All</option>
            <option>Pending Review</option>
            <option>Approved</option>
            <option>Approved (Edited)</option>
            <option>Rejected</option>
          </select>
          <select className={selectCls} value={sev} onChange={(e) => setSev(e.target.value)}>
            <option>All</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
            <option>None</option>
          </select>
          <button
            onClick={() => setOnlyFlagged(!onlyFlagged)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm transition-colors ${
              onlyFlagged ? "border-orange-300 bg-orange-50 text-orange-700" : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            Flagged only
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-4 py-3 font-medium">ID</th>
                <th className="px-4 py-3 font-medium">Obligation</th>
                <th className="px-4 py-3 font-medium">Source</th>
                <th className="px-4 py-3 font-medium">Due</th>
                <th className="px-4 py-3 font-medium">Severity</th>
                <th className="px-4 py-3 font-medium">Owner</th>
                <th className="px-4 py-3 font-medium">Confidence</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => (
                <tr
                  key={o.id}
                  onClick={() => router.push(`/obligations/${o.id}`)}
                  className="border-t border-slate-100 hover:bg-slate-50/80 cursor-pointer group align-top"
                >
                  <td className="px-4 py-4 font-mono text-xs text-slate-400">F-{String(o.id).padStart(3, "0")}</td>
                  <td className="px-4 py-4 max-w-md">
                    <div className="font-medium text-slate-900 line-clamp-2">{o.obligation}</div>
                    {!!o.needs_attention && o.status === "Pending Review" && (
                      <span className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-medium text-orange-700">
                        <Flag className="w-3 h-3" /> Flagged by agents
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-4">
                    <div className="font-medium text-slate-700">{o.regulator}</div>
                    <div className="text-xs text-slate-500">{o.clause_ref}</div>
                  </td>
                  <td className="px-4 py-4"><DueBadge due={o.due_date} severity={o.severity} /></td>
                  <td className="px-4 py-4"><SeverityBadge value={o.severity} /></td>
                  <td className="px-4 py-4 text-slate-700">{o.owner || "—"}</td>
                  <td className="px-4 py-4"><ConfidenceBar value={o.final_confidence} /></td>
                  <td className="px-4 py-4"><StatusBadge value={o.status} /></td>
                  <td className="px-4 py-4">
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600" />
                  </td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-16 text-center text-slate-500">
                    No findings match. Ingest a circular to get started.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}