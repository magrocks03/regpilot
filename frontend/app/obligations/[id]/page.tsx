"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Quote, Sparkles, FileText, Check, X, Pencil, User, CalendarClock, Loader2,
  Link2, ShieldCheck, ShieldAlert, Flag, Bot, Repeat,
} from "lucide-react";
import { API, apiFetch, Obligation, AuditEntry, parseTrace } from "@/lib/api";
import {
  Card, SectionTitle, SeverityBadge, StatusBadge, ConfidenceBar, DueBadge, VerdictBadge,
} from "@/components/ui";
import { useUser, ROLE_LABEL } from "@/lib/auth";

const DOT: Record<string, string> = {
  AI_EXTRACTED: "bg-indigo-500",
  AI_VERIFIED: "bg-violet-500",
  APPROVE: "bg-emerald-500",
  EDIT: "bg-blue-500",
  REJECT: "bg-rose-500",
  ACCESS_DENIED: "bg-orange-500",
  TASK_UPDATE: "bg-teal-500",
};

const AGENT_COLOR: Record<string, string> = {
  "Ingestion": "bg-slate-100 text-slate-700",
  "Extraction Agent": "bg-indigo-50 text-indigo-700",
  "Citation Checker": "bg-cyan-50 text-cyan-700",
  "Mapping Agent": "bg-blue-50 text-blue-700",
  "Policy Checker": "bg-teal-50 text-teal-700",
  "Verifier Agent": "bg-violet-50 text-violet-700",
  "Deadline Engine": "bg-amber-50 text-amber-700",
  "Router": "bg-emerald-50 text-emerald-700",
};

function Meta({ icon: Icon, label, value }: { icon: any; label: string; value?: string }) {
  return (
    <div>
      <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
        <Icon className="w-3.5 h-3.5" />
        {label}
      </div>
      <div className="text-sm font-medium text-slate-900">{value || "—"}</div>
    </div>
  );
}

export default function ReviewPage() {
  const { id } = useParams<{ id: string }>();
  const [ob, setOb] = useState<Obligation | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [form, setForm] = useState({
    gap: "", severity: "", action_item: "", owner: "", deadline: "", due_date: "", policy_proposed_text: "",
  });
  const [comment, setComment] = useState("");
  const [reviewer, setReviewer] = useState("Compliance Officer");
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState("");
  const user = useUser();
  const canDecide = user?.role === "officer";

  function load() {
    apiFetch(`${API}/obligations/${id}`)
      .then((r) => r.json())
      .then((d) => {
        const o = d.obligation;
        setOb(o);
        setAudit(d.audit);
        setForm({
          gap: o.gap || "",
          severity: o.severity || "None",
          action_item: o.action_item || "",
          owner: o.owner || "",
          deadline: o.deadline || "",
          due_date: o.due_date || "",
          policy_proposed_text: o.policy_proposed_text || "",
        });
      });
  }

  useEffect(load, [id]);

  async function review(action: "approve" | "reject" | "edit") {
    setSaving(action);
    const body: any = { action, reviewer, comment };
    if (action === "edit") Object.assign(body, form);
    const res = await apiFetch(`${API}/obligations/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    setMsg(`Decision recorded: ${data.status}`);
    setComment("");
    setSaving(null);
    load();
  }

  if (!ob) return <div className="text-slate-500">Loading finding…</div>;

  const trace = parseTrace(ob.trace);

  const gapTone =
    ob.severity === "High"
      ? "bg-rose-50 border-rose-200 text-rose-900"
      : ob.severity === "Medium"
      ? "bg-amber-50 border-amber-200 text-amber-900"
      : ob.severity === "Low"
      ? "bg-sky-50 border-sky-200 text-sky-900"
      : "bg-emerald-50 border-emerald-200 text-emerald-900";

  const inputCls =
    "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400";
  const labelCls = "block text-xs font-medium text-slate-600 mb-1.5";

  const flagReasons: string[] = [];
  if (ob.verifier_verdict && ob.verifier_verdict !== "Agree") flagReasons.push(`verifier said "${ob.verifier_verdict}"`);
  if (!ob.citation_verified) flagReasons.push("citation not found verbatim in source");
  if ((ob.final_confidence || 0) < 0.6) flagReasons.push("overall confidence below 60%");

  return (
    <div>
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 mb-5">
        <ArrowLeft className="w-4 h-4" />
        All findings
      </Link>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="font-mono text-xs text-slate-400 mr-1">F-{String(ob.id).padStart(3, "0")}</span>
        <StatusBadge value={ob.status} />
        <SeverityBadge value={ob.severity} />
        <VerdictBadge value={ob.verifier_verdict} />
      </div>
      <h1 className="text-2xl font-semibold tracking-tight max-w-4xl leading-snug">{ob.obligation}</h1>
      <div className="flex items-center gap-3 mt-3 mb-6">
        <span className="text-xs text-slate-500">Overall confidence</span>
        <div className="w-48"><ConfidenceBar value={ob.final_confidence} /></div>
      </div>

      {!!ob.needs_attention && ob.status === "Pending Review" && (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-900">
          <Flag className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <b>Flagged for careful review.</b> Reason: {flagReasons.join("; ") || "agent uncertainty"}.
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6 items-start">
        {/* LEFT */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-6">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-widest text-slate-500 mb-3">
              <FileText className="w-3.5 h-3.5" />
              Source · {ob.regulator}
              {ob.circular_issue_date && <span className="normal-case tracking-normal font-normal">· issued {ob.circular_issue_date}</span>}
            </div>
            <div className="font-medium text-slate-900">{ob.circular_title}</div>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">{ob.circular_summary}</p>
          </Card>

          <Card className="p-6">
            <SectionTitle
              right={
                ob.citation_verified ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="w-3.5 h-3.5" /> Citation verified in source
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                    <ShieldAlert className="w-3.5 h-3.5" /> Citation not verified
                  </span>
                )
              }
            >
              Regulatory clause
            </SectionTitle>
            <div className="relative rounded-xl bg-slate-50 border border-slate-200 p-5 pl-12">
              <Quote className="absolute left-4 top-5 w-5 h-5 text-indigo-400" />
              <p className="font-serif text-[15px] leading-relaxed text-slate-800">{ob.clause_text}</p>
              <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-1 rounded-md">
                <Link2 className="w-3 h-3" />
                {ob.clause_ref}
              </div>
            </div>
            <div className="grid sm:grid-cols-4 gap-5 mt-6">
              <Meta icon={User} label="Responsible" value={ob.who} />
              <Meta icon={Repeat} label="Type" value={ob.deadline_type} />
              <Meta icon={CalendarClock} label="Timeline (as stated)" value={ob.deadline} />
              <div>
                <div className="text-xs text-slate-500 mb-1">Due date</div>
                <DueBadge due={ob.due_date} severity={ob.severity} />
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3">{ob.deadline_basis}</p>
          </Card>

          <Card className="p-6">
            <SectionTitle
              right={
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  Mapping confidence
                  <div className="w-32"><ConfidenceBar value={ob.map_confidence} /></div>
                </div>
              }
            >
              Mapping & gap analysis
            </SectionTitle>

            <div className="flex flex-wrap gap-2 mb-4">
              <span className="text-xs rounded-md bg-slate-100 text-slate-700 px-2.5 py-1">
                Policy · <b>{ob.policy_ref || "None"}</b>
              </span>
              <span className="text-xs rounded-md bg-slate-100 text-slate-700 px-2.5 py-1">
                Control · <b>{ob.control_id || "None"}</b>
              </span>
            </div>

            <div className={`rounded-xl border p-4 text-sm leading-relaxed ${gapTone}`}>
              <div className="text-[11px] font-semibold uppercase tracking-widest opacity-70 mb-1">Identified gap</div>
              {ob.gap}
            </div>

            <div className="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-4">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-indigo-600 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                AI-drafted action · requires sign-off
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{ob.action_item}</p>
              <div className="text-xs text-slate-500 mt-3">
                Assigned to <b className="text-slate-700">{ob.owner || "—"}</b>
                {ob.owner_email ? ` · ${ob.owner_email}` : ""}
              </div>
            </div>
          </Card>

          {(ob.policy_current_text || ob.policy_proposed_text) && (
            <Card className="p-6">
              <SectionTitle right={<span className="text-xs text-slate-500">{ob.policy_ref}</span>}>
                Proposed policy update
              </SectionTitle>
              <div className="space-y-3">
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-rose-600 mb-1">Current wording</div>
                  <p className="font-serif text-[15px] leading-relaxed text-rose-900 line-through decoration-rose-400/70">
                    {ob.policy_current_text || "No existing clause"}
                  </p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-emerald-700 mb-1">Proposed wording</div>
                  <p className="font-serif text-[15px] leading-relaxed text-emerald-950">
                    {ob.policy_proposed_text || "No change required"}
                  </p>
                </div>
              </div>
            </Card>
          )}

          <Card className="p-6">
            <SectionTitle right={<VerdictBadge value={ob.verifier_verdict} />}>Independent verification</SectionTitle>
            <p className="text-sm text-slate-700 leading-relaxed">{ob.verifier_notes || "No notes."}</p>
            <div className="grid sm:grid-cols-3 gap-5 mt-5">
              <div>
                <div className="text-xs text-slate-500 mb-1.5">Extraction</div>
                <ConfidenceBar value={ob.extract_confidence} />
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1.5">Mapping</div>
                <ConfidenceBar value={ob.map_confidence} />
              </div>
              <div>
                <div className="text-xs text-slate-500 mb-1.5">Verifier</div>
                <ConfidenceBar value={ob.verifier_confidence} />
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <SectionTitle right={<span className="text-xs text-slate-500">{trace.length} steps</span>}>
              <span className="inline-flex items-center gap-2"><Bot className="w-4 h-4" /> Agent trace</span>
            </SectionTitle>
            <ol className="space-y-3">
              {trace.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] grid place-items-center font-medium">
                      {i + 1}
                    </span>
                    {i < trace.length - 1 && <span className="w-px flex-1 bg-slate-200 mt-1" />}
                  </div>
                  <div className="pb-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md ${AGENT_COLOR[s.agent] || "bg-slate-100 text-slate-700"}`}>
                        {s.agent}
                      </span>
                      <span className="text-sm font-medium text-slate-900">{s.action}</span>
                      {s.ms > 0 && <span className="text-[11px] text-slate-400 tabular-nums">{(s.ms / 1000).toFixed(1)}s</span>}
                    </div>
                    {s.detail && <p className="text-xs text-slate-600 mt-1 leading-relaxed break-words">{s.detail}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        {/* RIGHT */}
        <div className="space-y-6 lg:sticky lg:top-8">
                    {canDecide ? (
          <Card className="p-6">
            <SectionTitle>Officer decision</SectionTitle>
            <div className="space-y-4">
              <div>
                <label className={labelCls}>Gap</label>
                <textarea className={inputCls} rows={3} value={form.gap}
                  onChange={(e) => setForm({ ...form, gap: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Severity</label>
                  <select className={inputCls} value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value })}>
                    <option>High</option>
                    <option>Medium</option>
                    <option>Low</option>
                    <option>None</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Due date</label>
                  <input type="date" className={inputCls} value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className={labelCls}>Owner</label>
                <input className={inputCls} value={form.owner}
                  onChange={(e) => setForm({ ...form, owner: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Action item</label>
                <textarea className={inputCls} rows={3} value={form.action_item}
                  onChange={(e) => setForm({ ...form, action_item: e.target.value })} />
              </div>
              <div>
                <label className={labelCls}>Proposed policy wording</label>
                <textarea className={inputCls} rows={4} value={form.policy_proposed_text}
                  onChange={(e) => setForm({ ...form, policy_proposed_text: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Reviewer</label>
                  <input className={inputCls} value={reviewer} onChange={(e) => setReviewer(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Comment</label>
                  <input className={inputCls} value={comment} placeholder="Reason"
                    onChange={(e) => setComment(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <button onClick={() => review("approve")} disabled={!!saving}
                  className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-2.5 rounded-xl transition-colors disabled:opacity-60">
                  {saving === "approve" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                  Approve as drafted
                </button>
                <button onClick={() => review("edit")} disabled={!!saving}
                  className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium py-2.5 rounded-xl transition-colors disabled:opacity-60">
                  {saving === "edit" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Pencil className="w-4 h-4" />}
                  Save edits & approve
                </button>
                <button onClick={() => review("reject")} disabled={!!saving}
                  className="w-full inline-flex items-center justify-center gap-2 bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 text-sm font-medium py-2.5 rounded-xl transition-colors disabled:opacity-60">
                  {saving === "reject" ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                  Reject finding
                </button>
              </div>
              {msg && <p className="text-sm text-emerald-700 text-center">{msg}</p>}
            </div>
          </Card>
          ) : (
          <Card className="p-6">
            <SectionTitle>Officer decision</SectionTitle>
            <p className="text-sm text-slate-600">
              You are signed in as <b>{user ? ROLE_LABEL[user.role] : "…"}</b>. Only a Compliance Officer can
              approve, edit or reject findings. This view is read-only.
            </p>
            {ob.reviewer_comment && (
              <p className="text-xs text-slate-500 mt-3">Last comment: {ob.reviewer_comment}</p>
            )}
          </Card>
          )}

          <Card className="p-6">
            <SectionTitle>Audit trail</SectionTitle>
            <ol className="relative border-l border-slate-200 ml-1.5 space-y-5">
              {audit.map((a) => (
                <li key={a.id} className="pl-5 relative">
                  <span className={`absolute -left-[5px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-white ${DOT[a.action] || "bg-slate-400"}`} />
                  <div className="text-sm">
                    <b className="text-slate-900">{a.action.replace("_", " ")}</b>
                    <span className="text-slate-500"> · {a.actor}</span>
                  </div>
                  <div className="text-xs text-slate-400">{a.timestamp.replace("T", " ")}</div>
                  {a.details && <div className="text-xs text-slate-600 mt-1 break-words">{a.details}</div>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}