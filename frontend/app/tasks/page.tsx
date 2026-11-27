"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Sparkles, Loader2, Link2 } from "lucide-react";
import { API, apiFetch, Obligation } from "@/lib/api";
import { useUser } from "@/lib/auth";
import { Card, PageHeader, SeverityBadge, DueBadge } from "@/components/ui";

const STATES = ["Not started", "In progress", "Done"];

const ACTIVE: Record<string, string> = {
  "Not started": "bg-slate-900 text-white",
  "In progress": "bg-amber-500 text-white",
  "Done": "bg-emerald-600 text-white",
};

export default function TasksPage() {
  const user = useUser();
  const [tasks, setTasks] = useState<Obligation[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<number | null>(null);
  const [error, setError] = useState("");

  function load() {
    setLoading(true);
    apiFetch(`${API}/tasks/mine`)
      .then((r) => r.json())
      .then((d) => {
        setTasks(Array.isArray(d) ? d : []);
        setLoading(false);
      });
  }

  useEffect(() => {
    if (user) load();
  }, [user?.id]);

  async function setStatus(id: number, task_status: string) {
    setSaving(id);
    setError("");
    const res = await apiFetch(`${API}/tasks/${id}/status`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task_status }),
    });
    if (!res.ok) {
      const d = await res.json();
      setError(d.detail || "Update failed");
    }
    setSaving(null);
    load();
  }

  const count = (s: string) => tasks.filter((t) => (t.task_status || "Not started") === s).length;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="My tasks"
        subtitle={user ? `Approved compliance actions assigned to ${user.name}` : ""}
      />

      <div className="grid grid-cols-3 gap-4 mb-6">
        {STATES.map((s) => (
          <Card key={s} className="p-5">
            <div className="text-sm text-slate-500">{s}</div>
            <div className="text-3xl font-semibold tabular-nums mt-1">{count(s)}</div>
          </Card>
        ))}
      </div>

      {error && <p className="mb-4 text-sm text-rose-600">{error}</p>}

      {loading && <p className="text-slate-500">Loading tasks…</p>}

      {!loading && tasks.length === 0 && (
        <Card className="p-10 text-center text-slate-500">
          <ClipboardList className="w-8 h-8 mx-auto mb-3 text-slate-300" />
          No approved tasks assigned to you yet.
        </Card>
      )}

      <div className="space-y-4">
        {tasks.map((t) => {
          const current = t.task_status || "Not started";
          return (
            <Card key={t.id} className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="font-mono text-xs text-slate-400">F-{String(t.id).padStart(3, "0")}</span>
                    <SeverityBadge value={t.severity} />
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                      <Link2 className="w-3 h-3" /> {t.regulator} · {t.clause_ref}
                    </span>
                  </div>
                  <h3 className="font-semibold text-slate-900 leading-snug">{t.obligation}</h3>
                </div>
                <DueBadge due={t.due_date} severity={t.severity} />
              </div>

              <div className="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 to-white p-4">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-indigo-600 mb-1">
                  <Sparkles className="w-3.5 h-3.5" /> Your action
                </div>
                <p className="text-sm text-slate-800 leading-relaxed">{t.action_item}</p>
              </div>

              {t.policy_proposed_text && (
                <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-widest text-emerald-700 mb-1">
                    Approved policy wording ({t.policy_ref})
                  </div>
                  <p className="font-serif text-sm text-emerald-950 leading-relaxed">{t.policy_proposed_text}</p>
                </div>
              )}

              <div className="mt-4 flex items-center gap-3">
                <span className="text-xs text-slate-500">Progress</span>
                <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-slate-50">
                  {STATES.map((s) => (
                    <button
                      key={s}
                      disabled={saving === t.id}
                      onClick={() => s !== current && setStatus(t.id, s)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        s === current ? ACTIVE[s] : "text-slate-600 hover:bg-white"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                {saving === t.id && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}