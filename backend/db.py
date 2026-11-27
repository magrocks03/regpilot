import sqlite3
from datetime import datetime

DB_PATH = "compliance.db"


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_conn()
    c = conn.cursor()

    c.execute("""
    CREATE TABLE IF NOT EXISTS circulars (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT,
        regulator TEXT,
        filename TEXT,
        issue_date TEXT,
        summary TEXT,
        uploaded_at TEXT
    )""")

    c.execute("""
    CREATE TABLE IF NOT EXISTS obligations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        circular_id INTEGER,
        obligation TEXT,
        who TEXT,
        deadline TEXT,
        deadline_type TEXT,
        due_date TEXT,
        deadline_basis TEXT,
        clause_ref TEXT,
        clause_text TEXT,
        citation_verified INTEGER,
        extract_confidence REAL,
        policy_ref TEXT,
        control_id TEXT,
        gap TEXT,
        severity TEXT,
        map_confidence REAL,
        action_item TEXT,
        owner TEXT,
        owner_email TEXT,
        policy_current_text TEXT,
        policy_proposed_text TEXT,
        verifier_verdict TEXT,
        verifier_notes TEXT,
        verifier_confidence REAL,
        final_confidence REAL,
        needs_attention INTEGER,
        trace TEXT,
        status TEXT DEFAULT 'Pending Review',
        reviewer_comment TEXT,
        FOREIGN KEY (circular_id) REFERENCES circulars(id)
    )""")

    c.execute("""
    CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        obligation_id INTEGER,
        action TEXT,
        actor TEXT,
        details TEXT,
        timestamp TEXT
    )""") 
    # migration: task progress for control owners
    cols = [r[1] for r in c.execute("PRAGMA table_info(obligations)").fetchall()]
    if "task_status" not in cols:
        c.execute("ALTER TABLE obligations ADD COLUMN task_status TEXT DEFAULT 'Not started'")


    conn.commit()
    conn.close()


def log_audit(obligation_id, action, actor, details=""):
    conn = get_conn()
    conn.execute(
        "INSERT INTO audit_log (obligation_id, action, actor, details, timestamp) VALUES (?, ?, ?, ?, ?)",
        (obligation_id, action, actor, details, datetime.now().isoformat(timespec="seconds")),
    )
    conn.commit()
    conn.close()