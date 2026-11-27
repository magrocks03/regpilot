export const API = "http://localhost:8000";

export type Obligation = {
  id: number;
  circular_id: number;
  obligation: string;
  who: string;
  deadline: string;
  deadline_type: string;
  due_date: string | null;
  deadline_basis: string;
  clause_ref: string;
  clause_text: string;
  citation_verified: number;
  extract_confidence: number;
  policy_ref: string;
  control_id: string;
  gap: string;
  severity: string;
  map_confidence: number;
  action_item: string;
  owner: string;
  owner_email: string;
  policy_current_text: string;
  policy_proposed_text: string;
  verifier_verdict: string;
  verifier_notes: string;
  verifier_confidence: number;
  final_confidence: number;
  needs_attention: number;
  trace: string;
  status: string;
  task_status?: string;
  reviewer_comment: string | null;
  circular_title: string;
  regulator: string;
  circular_summary?: string;
  circular_issue_date?: string;
};

export type AuditEntry = {
  id: number;
  obligation_id: number;
  action: string;
  actor: string;
  details: string;
  timestamp: string;
};

export type TraceStep = {
  agent: string;
  action: string;
  detail: string;
  ms: number;
};

export function daysUntil(d?: string | null) {
  if (!d) return null;
  const due = new Date(d + "T00:00:00");
  if (isNaN(due.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - now.getTime()) / 86400000);
}

export function parseTrace(t?: string): TraceStep[] {
  try {
    return JSON.parse(t || "[]");
  } catch {
    return [];
  }
}

export function apiFetch(url: string, opts: RequestInit = {}) {
  let id = "u-officer";
  try {
    id = localStorage.getItem("regpilot_user") || id;
  } catch {}
  const headers = new Headers(opts.headers || {});
  headers.set("X-User-Id", id);
  return fetch(url, { ...opts, headers });
}