"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API, apiFetch, AuditEntry } from "@/lib/api";
import { Card, PageHeader } from "@/components/ui";

const BADGE: Record<string, string> = {
  AI_EXTRACTED: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  AI_VERIFIED: "bg-violet-50 text-violet-700 ring-violet-200",
  APPROVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  EDIT: "bg-blue-50 text-blue-700 ring-blue-200",
  REJECT: "bg-rose-50 text-rose-700 ring-rose-200",
  ACCESS_DENIED: "bg-orange-50 text-orange-700 ring-orange-200",
  TASK_UPDATE: "bg-teal-50 text-teal-700 ring-teal-200",
};

export default function AuditPage() {
  const [rows, setRows] = useState<AuditEntry[]>([]);

  useEffect(() => {
    apiFetch(`${API}/audit`).then((r) => r.json()).then(setRows);
  }, []);

  return (
    <div>
      <PageHeader
        title="Audit trail"
        subtitle="Immutable log of every AI interpretation and every compliance officer decision."
      />
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3 font-medium">Timestamp</th>
                <th className="px-5 py-3 font-medium">Finding</th>
                <th className="px-5 py-3 font-medium">Event</th>
                <th className="px-5 py-3 font-medium">Actor</th>
                <th className="px-5 py-3 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id} className="border-t border-slate-100">
                  <td className="px-5 py-4 whitespace-nowrap font-mono text-xs text-slate-500">
                    {a.timestamp.replace("T", " ")}
                  </td>
                  <td className="px-5 py-4">
                    <Link href={`/obligations/${a.obligation_id}`} className="font-mono text-xs text-indigo-600 hover:underline">
                      F-{String(a.obligation_id).padStart(3, "0")}
                    </Link>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ring-1 ring-inset ${BADGE[a.action] || "bg-slate-100 text-slate-600 ring-slate-200"}`}>
                      {a.action.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-slate-700">{a.actor}</td>
                  <td className="px-5 py-4 text-slate-600 max-w-xl">{a.details}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center text-slate-500">No events yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}