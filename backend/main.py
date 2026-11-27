import os
import shutil
from typing import Optional
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from datetime import datetime

from db import init_db, get_conn, log_audit
from pdf_utils import extract_pdf_text
from agents import run_pipeline, answer_question
from auth import USERS, current_user, require, actor

app = FastAPI(title="Compliance Copilot")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()

UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "data", "circulars")
os.makedirs(UPLOAD_DIR, exist_ok=True)

READERS = ("officer", "auditor")
EVERYONE = ("officer", "owner", "employee", "auditor")

OB_COLUMNS = [
    "obligation", "who", "deadline", "deadline_type", "due_date", "deadline_basis",
    "clause_ref", "clause_text", "citation_verified", "extract_confidence",
    "policy_ref", "control_id", "gap", "severity", "map_confidence",
    "action_item", "owner", "owner_email", "policy_current_text", "policy_proposed_text",
    "verifier_verdict", "verifier_notes", "verifier_confidence", "final_confidence",
    "needs_attention", "trace",
]


@app.get("/health")
def health():
    return {"status": "ok"}


# ---------- Users (public: powers the role switcher) ----------
@app.get("/users")
def list_users():
    return USERS


@app.get("/me")
def me(user=Depends(current_user)):
    return user


# ---------- Upload + run the agent pipeline (officer only) ----------
@app.post("/circulars/upload")
def upload_circular(file: UploadFile = File(...), user=Depends(require("officer"))):
    path = os.path.join(UPLOAD_DIR, file.filename)
    with open(path, "wb") as f:
        shutil.copyfileobj(file.file, f)

    text = extract_pdf_text(path)
    if len(text.strip()) < 200:
        raise HTTPException(400, "Could not read text from PDF (maybe scanned image).")

    result = run_pipeline(text, file.filename)

    conn = get_conn()
    cur = conn.cursor()
    cur.execute(
        "INSERT INTO circulars (title, regulator, filename, issue_date, summary, uploaded_at) VALUES (?, ?, ?, ?, ?, ?)",
        (
            result["title"], result["regulator"], file.filename, result["issue_date"],
            result["summary"], datetime.now().isoformat(timespec="seconds"),
        ),
    )
    circular_id = cur.lastrowid

    placeholders = ", ".join(["?"] * (len(OB_COLUMNS) + 1))
    sql = f"INSERT INTO obligations (circular_id, {', '.join(OB_COLUMNS)}) VALUES ({placeholders})"

    saved = []
    for f in result["findings"]:
        cur.execute(sql, [circular_id] + [f.get(c) for c in OB_COLUMNS])
        saved.append((cur.lastrowid, f))
    conn.commit()
    conn.close()

    for oid, f in saved:
        log_audit(oid, "AI_EXTRACTED", "Extraction Agent",
                  f"From {file.filename} (uploaded by {actor(user)}), {f.get('clause_ref')}. "
                  f"Citation verified: {bool(f.get('citation_verified'))}")
        log_audit(oid, "AI_VERIFIED", "Verifier Agent",
                  f"{f.get('verifier_verdict')}: {f.get('verifier_notes')}")

    return {
        "circular_id": circular_id,
        "title": result["title"],
        "obligations_found": len(result["findings"]),
        "needs_attention": sum(1 for _, f in saved if f.get("needs_attention")),
    }


# ---------- Read endpoints (officer + auditor) ----------
@app.get("/circulars")
def list_circulars(user=Depends(require(*READERS))):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM circulars ORDER BY id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/obligations")
def list_obligations(status: Optional[str] = None, user=Depends(require(*READERS))):
    conn = get_conn()
    sql = """SELECT o.*, c.title AS circular_title, c.regulator
             FROM obligations o JOIN circulars c ON o.circular_id = c.id"""
    params = []
    if status:
        sql += " WHERE o.status = ?"
        params.append(status)
    sql += " ORDER BY o.id DESC"
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/obligations/{oid}")
def get_obligation(oid: int, user=Depends(require(*READERS))):
    conn = get_conn()
    row = conn.execute(
        """SELECT o.*, c.title AS circular_title, c.regulator, c.summary AS circular_summary,
                  c.issue_date AS circular_issue_date
           FROM obligations o JOIN circulars c ON o.circular_id = c.id WHERE o.id = ?""",
        (oid,),
    ).fetchone()
    audit = conn.execute(
        "SELECT * FROM audit_log WHERE obligation_id = ? ORDER BY id", (oid,)
    ).fetchall()
    conn.close()
    if not row:
        raise HTTPException(404, "Not found")
    return {"obligation": dict(row), "audit": [dict(a) for a in audit]}


# ---------- Compliance officer review (officer only, denials logged) ----------
class ReviewRequest(BaseModel):
    action: str  # approve | reject | edit
    reviewer: str = ""  # ignored - identity comes from the logged-in user
    comment: str = ""
    gap: Optional[str] = None
    severity: Optional[str] = None
    action_item: Optional[str] = None
    owner: Optional[str] = None
    deadline: Optional[str] = None
    due_date: Optional[str] = None
    policy_proposed_text: Optional[str] = None


EDITABLE = ["gap", "severity", "action_item", "owner", "deadline", "due_date", "policy_proposed_text"]


@app.post("/obligations/{oid}/review")
def review_obligation(oid: int, req: ReviewRequest, user=Depends(current_user)):
    if user["role"] != "officer":
        log_audit(oid, "ACCESS_DENIED", actor(user),
                  f"Tried to {req.action} - only a Compliance Officer can sign off")
        raise HTTPException(403, "Only a Compliance Officer can approve, edit or reject findings")

    status_map = {"approve": "Approved", "reject": "Rejected", "edit": "Approved (Edited)"}
    if req.action not in status_map:
        raise HTTPException(400, "action must be approve, reject or edit")

    conn = get_conn()
    old = conn.execute("SELECT * FROM obligations WHERE id = ?", (oid,)).fetchone()
    if not old:
        conn.close()
        raise HTTPException(404, "Not found")

    changes = []
    if req.action == "edit":
        for field in EDITABLE:
            new_val = getattr(req, field)
            if new_val is not None and new_val != old[field]:
                conn.execute(f"UPDATE obligations SET {field} = ? WHERE id = ?", (new_val, oid))
                changes.append(f"{field}: '{str(old[field])[:60]}' -> '{str(new_val)[:60]}'")

    conn.execute(
        "UPDATE obligations SET status = ?, reviewer_comment = ? WHERE id = ?",
        (status_map[req.action], req.comment, oid),
    )
    conn.commit()
    conn.close()

    details = req.comment
    if changes:
        details += " | Changes: " + "; ".join(changes)
    log_audit(oid, req.action.upper(), actor(user), details)
    return {"id": oid, "status": status_map[req.action]}


# ---------- Control owner tasks ----------
TASK_STATES = ["Not started", "In progress", "Done"]


@app.get("/tasks/mine")
def my_tasks(user=Depends(require("owner"))):
    conn = get_conn()
    rows = conn.execute(
        """SELECT o.*, c.title AS circular_title, c.regulator
           FROM obligations o JOIN circulars c ON o.circular_id = c.id
           WHERE o.status IN ('Approved', 'Approved (Edited)')
             AND lower(o.owner_email) = lower(?)
           ORDER BY o.due_date""",
        (user["email"],),
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


class TaskUpdate(BaseModel):
    task_status: str


@app.post("/tasks/{oid}/status")
def update_task(oid: int, req: TaskUpdate, user=Depends(require("owner"))):
    if req.task_status not in TASK_STATES:
        raise HTTPException(400, f"task_status must be one of {TASK_STATES}")

    conn = get_conn()
    row = conn.execute(
        "SELECT owner_email, status, task_status FROM obligations WHERE id = ?", (oid,)
    ).fetchone()
    if not row:
        conn.close()
        raise HTTPException(404, "Not found")
    if (row["owner_email"] or "").lower() != user["email"].lower():
        conn.close()
        log_audit(oid, "ACCESS_DENIED", actor(user), "Tried to update a task owned by someone else")
        raise HTTPException(403, "You can only update your own tasks")
    if row["status"] not in ("Approved", "Approved (Edited)"):
        conn.close()
        raise HTTPException(400, "Task is not approved yet")

    old = row["task_status"] or "Not started"
    conn.execute("UPDATE obligations SET task_status = ? WHERE id = ?", (req.task_status, oid))
    conn.commit()
    conn.close()
    log_audit(oid, "TASK_UPDATE", actor(user), f"{old} -> {req.task_status}")
    return {"id": oid, "task_status": req.task_status}


# ---------- Audit + dashboard (officer + auditor) ----------
@app.get("/audit")
def audit_log(user=Depends(require(*READERS))):
    conn = get_conn()
    rows = conn.execute("SELECT * FROM audit_log ORDER BY id DESC").fetchall()
    conn.close()
    return [dict(r) for r in rows]


@app.get("/dashboard")
def dashboard(user=Depends(require(*READERS))):
    conn = get_conn()
    total = conn.execute("SELECT COUNT(*) FROM obligations").fetchone()[0]
    by_status = conn.execute("SELECT status, COUNT(*) AS n FROM obligations GROUP BY status").fetchall()
    by_severity = conn.execute("SELECT severity, COUNT(*) AS n FROM obligations GROUP BY severity").fetchall()
    circulars = conn.execute("SELECT COUNT(*) FROM circulars").fetchone()[0]
    conn.close()
    return {
        "total_obligations": total,
        "total_circulars": circulars,
        "by_status": {r["status"]: r["n"] for r in by_status},
        "by_severity": {r["severity"]: r["n"] for r in by_severity},
    }


# ---------- Employee Q&A (everyone) ----------
class AskRequest(BaseModel):
    question: str


@app.post("/ask")
def ask(req: AskRequest, user=Depends(require(*EVERYONE))):
    if not req.question.strip():
        raise HTTPException(400, "Question is empty")
    return answer_question(req.question)