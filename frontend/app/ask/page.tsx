"use client";

import { useState } from "react";
import { MessageSquare, Send, Loader2, ShieldCheck, ShieldAlert, BookOpen } from "lucide-react";
import { API, apiFetch } from "@/lib/api";
import { Card, PageHeader, ConfidenceBar } from "@/components/ui";

type Citation = { source: string; quote: string; verified: boolean };
type Answer = {
  verdict: string;
  answer: string;
  conditions?: string[];
  citations: Citation[];
  confidence: number;
  grounded: boolean;
  updates_used: number;
};
type Turn = { q: string; a?: Answer; error?: string };

const SUGGESTIONS = [
  "Can we store customer payment data on a cloud server in Singapore?",
  "How quickly must we report a cyber incident to regulators?",
  "Can we keep customer data forever for analytics?",
  "Can I share customer data with a new vendor before the NDA is signed?",
  "How does a customer withdraw consent?",
];

const VERDICT: Record<string, string> = {
  "Allowed": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "Not allowed": "bg-rose-50 text-rose-700 ring-rose-200",
  "Allowed with conditions": "bg-amber-50 text-amber-700 ring-amber-200",
  "Not covered": "bg-slate-100 text-slate-600 ring-slate-200",
};

export default function AskPage() {
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [loading, setLoading] = useState(false);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    setQ("");
    setLoading(true);
    setTurns((t) => [...t, { q: question }]);
    try {
      const res = await apiFetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed");
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, a: data } : x)));
    } catch (e: any) {
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, error: e.message } : x)));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Ask Policy"
        subtitle="Employee assistant grounded only in Acme Bank's approved policies — every answer is cited."
      />

      {turns.length === 0 && (
        <Card className="p-6 mb-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 mb-4">
            <BookOpen className="w-4 h-4" /> Try asking
          </div>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                onClick={() => ask(s)}
                className="text-left text-sm rounded-xl border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 px-3 py-2 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </Card>
      )}

      <div className="space-y-6 mb-28">
        {turns.map((t, i) => (
          <div key={i} className="space-y-3">
            <div className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl rounded-br-md bg-slate-900 text-white px-4 py-3 text-sm">
                {t.q}
              </div>
            </div>

            {!t.a && !t.error && (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" /> Checking approved policies…
              </div>
            )}

            {t.error && <div className="text-sm text-rose-600">Error: {t.error}</div>}

            {t.a && (
              <Card className="p-5">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ring-1 ring-inset ${VERDICT[t.a.verdict] || VERDICT["Not covered"]}`}>
                    {t.a.verdict}
                  </span>
                  {t.a.grounded ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <ShieldCheck className="w-3.5 h-3.5" /> Grounded in policy
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                      <ShieldAlert className="w-3.5 h-3.5" /> Not fully grounded — confirm with Compliance
                    </span>
                  )}
                  <div className="ml-auto w-36"><ConfidenceBar value={t.a.confidence} /></div>
                </div>

                <p className="text-[15px] text-slate-800 leading-relaxed">{t.a.answer}</p>

                {t.a.conditions && t.a.conditions.length > 0 && (
                  <ul className="mt-3 space-y-1">
                    {t.a.conditions.map((c, j) => (
                      <li key={j} className="text-sm text-slate-700 flex gap-2">
                        <span className="text-amber-500">•</span>{c}
                      </li>
                    ))}
                  </ul>
                )}

                {t.a.citations.length > 0 && (
                  <div className="mt-4 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-widest text-slate-500">Sources</div>
                    {t.a.citations.map((c, j) => (
                      <div key={j} className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                        <div className="flex items-center gap-2 text-xs font-medium">
                          <span className={c.source?.startsWith("UPDATE") ? "text-emerald-700" : "text-indigo-700"}>
                            {c.source}
                          </span>
                          {c.source?.startsWith("UPDATE") && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">Newly approved</span>
                          )}
                          {c.verified ? (
                            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                          )}
                        </div>
                        <p className="font-serif text-sm text-slate-700 mt-1">“{c.quote}”</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-[11px] text-slate-400 mt-3">
                  Based on the policy handbook + {t.a.updates_used} approved policy update(s)
                </div>
              </Card>
            )}
          </div>
        ))}
      </div>

      <div className="fixed bottom-6 left-64 right-0 px-10">
        <div className="max-w-4xl">
          <form
            onSubmit={(e) => { e.preventDefault(); ask(q); }}
            className="flex items-center gap-2 bg-white rounded-2xl border border-slate-200 shadow-lg p-2"
          >
            <MessageSquare className="w-5 h-5 text-slate-400 ml-2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ask about any policy… e.g. Can we use WhatsApp to share customer documents?"
              className="flex-1 px-2 py-2 text-sm focus:outline-none"
            />
            <button
              disabled={loading || !q.trim()}
              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-sm font-medium px-4 py-2 rounded-xl"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Ask
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}