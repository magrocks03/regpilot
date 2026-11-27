import os
import csv
import re
import json
import time
from datetime import date, datetime, timedelta
from llm import call_llm_json

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")

# Internal remediation SLA when the regulation gives no exact date
SLA_DAYS = {"High": 30, "Medium": 60, "Low": 90, "None": 180}


# ---------------- helpers ----------------
def load_handbook():
    with open(os.path.join(DATA_DIR, "policy_handbook.md"), encoding="utf-8") as f:
        text = f.read()
    return text.split("Notes for demo")[0]


def load_controls():
    with open(os.path.join(DATA_DIR, "control_register.csv"), encoding="utf-8") as f:
        return list(csv.DictReader(f))


def controls_as_text():
    return "\n".join(
        f"{c['control_id']} | {c['control_name']} | {c['policy_ref']} | {c['owner']} | "
        f"{c['owner_email']} | {c['system']} | {c['status']}"
        for c in load_controls()
    )


def normalize(s):
    return re.sub(r"\s+", " ", str(s or "")).strip().lower()


def text_found(quote, source):
    """True if the quoted text really exists in the source document."""
    q = normalize(quote)[:120]
    return len(q) > 15 and q in normalize(source)


def to_float(x, default=0.5):
    try:
        return max(0.0, min(1.0, float(x)))
    except (TypeError, ValueError):
        return default

def as_list(result, key):
    """Gemini sometimes returns a list instead of {key: [...]} - handle both."""
    if isinstance(result, list):
        return result
    if isinstance(result, dict):
        return result.get(key, []) or []
    return []

def parse_date(s):
    if not s:
        return None
    try:
        return datetime.strptime(str(s)[:10], "%Y-%m-%d").date()
    except ValueError:
        return None


def compute_due(finding, today):
    d = parse_date(finding.get("due_date"))
    if d:
        return d.isoformat(), "Regulatory deadline stated in the circular"
    sev = finding.get("severity") or "None"
    days = SLA_DAYS.get(sev, 90)
    return (
        (today + timedelta(days=days)).isoformat(),
        f"No fixed date in circular - internal SLA for {sev} severity ({days} days)",
    )


# ---------------- Agent 1: Extraction ----------------
def extract_obligations(text, filename):
    prompt = f"""You are a regulatory compliance analyst for an Indian bank.
Read the regulatory document below and extract the concrete obligations it places on a regulated entity (bank).

Return JSON in exactly this format:
{{
  "title": "short title of the circular",
  "regulator": "RBI | SEBI | IRDAI | MeitY | CERT-In | Other",
  "issue_date": "YYYY-MM-DD or null",
  "summary": "3-4 sentence plain-language summary of what changed and who is affected",
  "obligations": [
    {{
      "obligation": "what must be done, in plain language",
      "who": "responsible function or role",
      "deadline": "timeline exactly as stated, e.g. 'within 6 hours of noticing the incident'",
      "deadline_type": "One-time | Recurring | Event-driven | Ongoing",
      "due_date": "YYYY-MM-DD only if an exact compliance date is stated or can be calculated from the issue date, else null",
      "clause_ref": "clause/section/para number and page, e.g. 'Para 4.2, Page 3'",
      "clause_text": "exact sentence copied word-for-word from the document",
      "confidence": 0.0
    }}
  ]
}}

Rules:
- Extract at most 8 of the most important obligations.
- clause_text MUST be copied verbatim from the document. Never invent text.
- confidence is between 0 and 1. Lower it if you are unsure.

Document file: {filename}
Document text:
{text}
"""
    return call_llm_json(prompt)


# ---------------- Agent 2: Mapping + Gap + Drafting ----------------
def map_obligations(obligations):
    obligations_text = "\n".join(
        f"{i}. {o.get('obligation')} | Deadline: {o.get('deadline')} | "
        f"Clause: {o.get('clause_ref')} | Text: {o.get('clause_text')}"
        for i, o in enumerate(obligations)
    )

    prompt = f"""You are a compliance gap analyst for Acme Bank.
For each regulatory obligation, find the most relevant internal policy clause and control,
decide whether it fully meets the obligation, and draft the fix.

INTERNAL POLICY HANDBOOK:
{load_handbook()}

CONTROL REGISTER (control_id | name | policy_ref | owner | email | system | status):
{controls_as_text()}

OBLIGATIONS:
{obligations_text}

Return JSON in exactly this format:
{{
  "mappings": [
    {{
      "index": 0,
      "policy_ref": "e.g. POL-02 2.3, or 'None'",
      "control_id": "e.g. CTL-005, or 'None'",
      "policy_current_text": "the exact current policy sentence copied word-for-word from the handbook, or empty string if no policy covers it",
      "gap": "what is missing or conflicting, or 'No gap - fully covered'",
      "severity": "High | Medium | Low | None",
      "confidence": 0.0,
      "reasoning": "1-2 sentences explaining why this policy/control was chosen and why this severity",
      "policy_proposed_text": "the full rewritten policy clause that would close the gap (or a new clause if none exists). Empty if no gap.",
      "action_item": "specific action for the owner (process/system/control change)",
      "owner": "owner name from the control register",
      "owner_email": "owner email from the control register"
    }}
  ]
}}

Severity guide:
- High: policy conflicts with the regulation, or a mandatory requirement is missing (penalty risk)
- Medium: partially covered, or the control is weak / not tested
- Low: minor wording or documentation update
- None: fully covered
Return one mapping per obligation, using the same index.
"""
    return as_list(call_llm_json(prompt), "mappings")


# ---------------- Agent 3: Independent Verifier ----------------
def verify_findings(findings, handbook):
    findings_text = "\n\n".join(
        f"[{i}]\nObligation: {f.get('obligation')}\n"
        f"Regulatory clause ({f.get('clause_ref')}): {f.get('clause_text')}\n"
        f"Mapped policy: {f.get('policy_ref')} - current text: {f.get('policy_current_text')}\n"
        f"Mapped control: {f.get('control_id')}\n"
        f"Gap: {f.get('gap')}\nSeverity: {f.get('severity')}\n"
        f"Proposed policy text: {f.get('policy_proposed_text')}"
        for i, f in enumerate(findings)
    )

    prompt = f"""You are an independent senior compliance reviewer double-checking another analyst's work.
Be strict. For each finding, check:
1. Does the regulatory clause actually create the stated obligation?
2. Is the mapped policy/control the right one?
3. Is the gap real and is the severity appropriate?
4. Would the proposed policy text actually close the gap?

INTERNAL POLICY HANDBOOK:
{handbook}

FINDINGS:
{findings_text}

Return JSON in exactly this format:
{{
  "verdicts": [
    {{
      "index": 0,
      "verdict": "Agree | Partially agree | Disagree",
      "notes": "1-2 sentences: what is right or wrong with the finding",
      "confidence": 0.0
    }}
  ]
}}
Return one verdict per finding, using the same index.
"""
    return as_list(call_llm_json(prompt), "verdicts")


# ---------------- Orchestrator ----------------
def run_pipeline(text, filename):
    today = date.today()
    handbook = load_handbook()

    t = time.time()
    extracted = extract_obligations(text, filename)
    ms_extract = int((time.time() - t) * 1000)
    if isinstance(extracted, list):
        extracted = {"obligations": extracted}
    obligations = extracted.get("obligations", []) or []

    t = time.time()
    mappings = {m.get("index"): m for m in map_obligations(obligations)} if obligations else {}
    ms_map = int((time.time() - t) * 1000)

    findings = []
    for i, ob in enumerate(obligations):
        m = mappings.get(i, {})
        findings.append({
            "obligation": ob.get("obligation"),
            "who": ob.get("who"),
            "deadline": ob.get("deadline"),
            "deadline_type": ob.get("deadline_type"),
            "due_date": ob.get("due_date"),
            "clause_ref": ob.get("clause_ref"),
            "clause_text": ob.get("clause_text"),
            "extract_confidence": to_float(ob.get("confidence")),
            "policy_ref": m.get("policy_ref"),
            "control_id": m.get("control_id"),
            "gap": m.get("gap"),
            "severity": m.get("severity") or "None",
            "map_confidence": to_float(m.get("confidence")),
            "action_item": m.get("action_item"),
            "owner": m.get("owner"),
            "owner_email": m.get("owner_email"),
            "policy_current_text": m.get("policy_current_text"),
            "policy_proposed_text": m.get("policy_proposed_text"),
            "reasoning": m.get("reasoning", ""),
        })

    t = time.time()
    verdicts = {v.get("index"): v for v in verify_findings(findings, handbook)} if findings else {}
    ms_verify = int((time.time() - t) * 1000)

    for i, f in enumerate(findings):
        v = verdicts.get(i, {})

        # 1. citation check against the PDF text
        cited = text_found(f["clause_text"], text)
        if not cited:
            f["extract_confidence"] = round(f["extract_confidence"] * 0.5, 2)

        # 2. policy quote check against the handbook
        policy_ok = text_found(f["policy_current_text"], handbook) if f.get("policy_current_text") else None

        # 3. combined confidence
        verdict = v.get("verdict", "Not checked")
        ver_conf = to_float(v.get("confidence"))
        final = (f["extract_confidence"] + f["map_confidence"] + ver_conf) / 3
        if verdict == "Disagree":
            final *= 0.6
        elif str(verdict).startswith("Partially"):
            final *= 0.85
        if policy_ok is False:
            final *= 0.9
        final = round(final, 2)

        needs_attention = verdict != "Agree" or not cited or final < 0.6

        # 4. deadline engine
        due, basis = compute_due(f, today)

        # 5. agent trace
        trace = [
            {"agent": "Ingestion", "action": f"Parsed {filename}",
             "detail": f"{len(text):,} characters of text extracted", "ms": 0},
            {"agent": "Extraction Agent", "action": f"Extracted obligation from {f['clause_ref']}",
             "detail": f"Self-reported confidence {round(to_float(obligations[i].get('confidence')) * 100)}%", "ms": ms_extract},
            {"agent": "Citation Checker",
             "action": "Quote found verbatim in source PDF" if cited else "Quote NOT found in source - confidence halved",
             "detail": (f["clause_text"] or "")[:140], "ms": 0},
            {"agent": "Mapping Agent", "action": f"Mapped to {f['policy_ref']} / {f['control_id']} - {f['severity']} severity",
             "detail": f.get("reasoning", ""), "ms": ms_map},
        ]
        if policy_ok is not None:
            trace.append({"agent": "Policy Checker",
                          "action": "Current policy text matches handbook" if policy_ok else "Policy quote not found in handbook",
                          "detail": f.get("policy_current_text", "")[:140], "ms": 0})
        trace += [
            {"agent": "Verifier Agent", "action": f"Verdict: {verdict}",
             "detail": v.get("notes", ""), "ms": ms_verify},
            {"agent": "Deadline Engine", "action": f"Due {due}", "detail": basis, "ms": 0},
            {"agent": "Router", "action": "Routed to Compliance Officer for sign-off",
             "detail": "Flagged for careful review" if needs_attention else "Standard review", "ms": 0},
        ]

        f.update({
            "citation_verified": cited,
            "verifier_verdict": verdict,
            "verifier_notes": v.get("notes", ""),
            "verifier_confidence": ver_conf,
            "final_confidence": final,
            "needs_attention": needs_attention,
            "due_date": due,
            "deadline_basis": basis,
            "trace": json.dumps(trace),
        })
        f.pop("reasoning", None)

    return {
        "title": extracted.get("title", filename),
        "regulator": extracted.get("regulator", "Other"),
        "issue_date": extracted.get("issue_date"),
        "summary": extracted.get("summary", ""),
        "findings": findings,
    }
# ---------------- Employee Q&A (grounded in approved policies) ----------------
def approved_updates():
    from db import get_conn
    conn = get_conn()
    rows = conn.execute(
        """SELECT id, policy_ref, policy_proposed_text FROM obligations
           WHERE status IN ('Approved', 'Approved (Edited)')
           AND policy_proposed_text IS NOT NULL AND policy_proposed_text != ''"""
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def answer_question(question):
    handbook = load_handbook()
    updates = approved_updates()
    updates_text = "\n".join(
        f"[UPDATE-{u['id']}] Amends {u['policy_ref']}: {u['policy_proposed_text']}" for u in updates
    ) or "None"

    prompt = f"""You are Acme Bank's internal policy assistant for employees.
Answer the employee's question using ONLY the approved sources below.
Do NOT use outside knowledge, even if you know the law.
APPROVED POLICY UPDATES take priority over the original handbook where they conflict.
If the sources do not answer the question, say so and tell the employee to contact the Compliance team.

ORIGINAL POLICY HANDBOOK:
{handbook}

APPROVED POLICY UPDATES (signed off by the Compliance Officer):
{updates_text}

EMPLOYEE QUESTION: {question}

Return JSON in exactly this format:
{{
  "verdict": "Allowed | Not allowed | Allowed with conditions | Not covered",
  "answer": "2-4 sentence plain-language answer",
  "conditions": ["condition the employee must follow"],
  "citations": [{{"source": "e.g. POL-08 8.1 or UPDATE-12", "quote": "exact text copied word-for-word from the source"}}],
  "confidence": 0.0
}}
"""
    r = call_llm_json(prompt)
    if isinstance(r, list):
        r = r[0] if r else {}

    all_sources = handbook + "\n" + updates_text
    citations = r.get("citations", []) or []
    for c in citations:
        c["verified"] = text_found(c.get("quote"), all_sources)

    r["citations"] = citations
    r["grounded"] = any(c["verified"] for c in citations)
    r["updates_used"] = len(updates)
    r["confidence"] = to_float(r.get("confidence"))
    if not r["grounded"] and r.get("verdict") != "Not covered":
        r["confidence"] = round(r["confidence"] * 0.5, 2)
    return r