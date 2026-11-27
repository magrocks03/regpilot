# RegPilot: AI Regulatory Change & Compliance Copilot

> From circular to compliance in minutes. The AI drafts, a human decides, and every step is traceable.

RegPilot is an agentic AI system for regulated companies in India. It reads new circulars and regulations (RBI, SEBI, IRDAI, CERT-In and the DPDP Act, 2023), extracts the obligations in each one, maps them to the organisation's internal policies and controls, finds the gaps, drafts policy updates and owner actions, and routes every interpretation to a compliance officer for sign-off, with a full audit trail.

Built for the **Hexaware Mavericks Gen AI Designathon**.

---

## Table of contents

1. [The problem](#the-problem)
2. [What RegPilot does](#what-regpilot-does)
3. [Features](#features)
4. [How it works](#how-it-works)
5. [Tech stack](#tech-stack)
6. [Project structure](#project-structure)
7. [Getting started](#getting-started)
8. [Demo walkthrough](#demo-walkthrough)
9. [Roles and permissions](#roles-and-permissions)
10. [API reference](#api-reference)
11. [Data model](#data-model)
12. [Trust and safety design](#trust-and-safety-design)
13. [Mock data](#mock-data)
14. [Limitations and roadmap](#limitations-and-roadmap)

---

## The problem

Compliance teams receive a steady stream of circulars, master directions and data-protection rules. Today they:

- read each update by hand
- work out which policies, processes and systems are affected
- chase owners over email

Missed or late changes lead to penalties, audit findings and reputational damage.

## What RegPilot does

| Step | What happens |
|---|---|
| **Ingest** | A compliance officer uploads a circular PDF |
| **Extract** | An AI agent pulls out each obligation: what must be done, by whom, by when, with the exact clause |
| **Verify citation** | Python checks that every quoted clause really appears, word for word, in the PDF |
| **Map and find gaps** | An AI agent compares each obligation with the policy handbook and control register, scores the gap, and drafts a policy redline and an owner action |
| **Verify finding** | A second, independent AI agent reviews every finding and agrees, partly agrees or disagrees |
| **Track deadlines** | A deadline engine turns timelines into due dates |
| **Route for sign-off** | Every finding goes to a compliance officer, who approves, edits or rejects it |
| **Act** | Control owners see their approved tasks; employees ask policy questions; auditors read the trail |

---

## Features

### Core (minimum scope)
- **Ingest circulars** from PDF and extract obligations, each with its **source clause cited**
- **Map obligations** to a mock policy handbook and control register, with **gaps flagged by severity** (High, Medium, Low, None)
- **Draft action items and policy updates** for the responsible owners
- **Compliance officer review screen** to approve, edit or reject each finding, with an **audit trail**

### Beyond the minimum
- **Verifier agent:** an independent second review of every finding
- **Combined confidence score** from extraction, mapping and verification
- **Citation check:** quotes not found in the source PDF have their confidence halved
- **Agent trace:** an 8-step explanation of how each finding was produced, with timings
- **Policy redline:** current wording next to proposed wording
- **Deadline engine:** due dates, days left, overdue flags
- **"Flagged by agents"** marker when the verifier disagrees or confidence is low
- **Employee Q&A assistant ("Ask Policy")** that answers only from approved policies, with citations; approved policy updates take priority over the old handbook
- **Role-based access** for 4 roles, enforced by the API, with denied attempts logged
- **My Tasks** page where control owners track their approved actions

---

## How it works

```
                        ┌───────────────────────────────┐
  Circular PDF  ──────► │  pdfplumber: text, page by page │
                        └───────────────┬───────────────┘
                                        ▼
                        ┌───────────────────────────────┐
                        │  Extraction Agent (Gemini)    │  obligations, who, deadline,
                        └───────────────┬───────────────┘  clause ref, verbatim quote
                                        ▼
                        ┌───────────────────────────────┐
                        │  Citation Checker (Python)    │  quote must exist in the PDF
                        └───────────────┬───────────────┘
                                        ▼
  policy_handbook.md ─► ┌───────────────────────────────┐
  control_register.csv► │  Mapping Agent (Gemini)       │  policy, control, gap, severity,
                        └───────────────┬───────────────┘  redline, owner action
                                        ▼
                        ┌───────────────────────────────┐
                        │  Verifier Agent (Gemini)      │  Agree / Partially / Disagree
                        └───────────────┬───────────────┘
                                        ▼
                        ┌───────────────────────────────┐
                        │  Deadline Engine + Router     │  due date, flag, route to officer
                        └───────────────┬───────────────┘
                                        ▼
                        ┌───────────────────────────────┐
                        │  SQLite: findings + audit log │
                        └───────────────┬───────────────┘
                                        ▼
         Next.js UI: Dashboard · Review · My Tasks · Ask Policy · Audit Trail
```

Each circular uses **3 LLM calls** (extract, map, verify), however many obligations it contains.

### Confidence score

```
final = average(extraction, mapping, verifier)
        x 0.6   if the verifier disagrees
        x 0.85  if the verifier partially agrees
        x 0.9   if the quoted policy text is not found in the handbook
(extraction confidence is halved first if the clause quote is not found in the PDF)
```

A finding is **flagged for careful review** if the verifier did not fully agree, the citation was not verified, or the final confidence is below 60%.

### Deadlines

- If the circular states (or lets the AI calculate) an exact date, that date is used.
- Otherwise an internal remediation SLA applies: **High 30 days, Medium 60, Low 90, None 180**.

---

## Tech stack

| Layer | Technology |
|---|---|
| AI / LLM | Google Gemini (`gemini-3.5-flash`) via the `google-genai` SDK, JSON-mode output, temperature 0.1 |
| Backend | Python 3.12, FastAPI, Uvicorn, Pydantic |
| Documents | pdfplumber |
| Database | SQLite |
| Frontend | Next.js 16 (App Router, Turbopack), React, TypeScript, Tailwind CSS v4, lucide-react |

---

## Project structure

```
compliance-copilot/
├── backend/
│   ├── main.py            # FastAPI app and all endpoints
│   ├── agents.py          # Extraction, Mapping, Verifier and Q&A agents + orchestrator
│   ├── llm.py             # Gemini client, JSON mode, retry on rate limits
│   ├── pdf_utils.py       # PDF text extraction
│   ├── db.py              # SQLite schema, migrations, audit logging
│   ├── auth.py            # Users, roles and permission checks
│   ├── list_models.py     # Helper: list Gemini models available to your key
│   └── .env               # API key (not committed)
├── frontend/
│   ├── app/
│   │   ├── page.tsx                 # Dashboard
│   │   ├── upload/page.tsx          # Ingest circular
│   │   ├── obligations/[id]/page.tsx# Finding review
│   │   ├── tasks/page.tsx           # Control owner tasks
│   │   ├── ask/page.tsx             # Employee policy Q&A
│   │   ├── audit/page.tsx           # Audit trail
│   │   ├── layout.tsx
│   │   └── globals.css
│   ├── components/
│   │   ├── Sidebar.tsx    # Navigation + role switcher
│   │   ├── RoleGate.tsx   # Page-level access control
│   │   └── ui.tsx         # Cards, badges, confidence bars
│   └── lib/
│       ├── api.ts         # API URL, types, apiFetch (adds X-User-Id)
│       └── auth.ts        # Current user, roles, page permissions
└── data/
    ├── policy_handbook.md   # Mock internal policies (8)
    ├── control_register.csv # Mock control register (14 controls)
    └── circulars/           # Uploaded regulator PDFs
```

---

## Getting started

### Prerequisites
- Python 3.10+
- Node.js 18+
- A Google Gemini API key (free tier works): create one at [Google AI Studio](https://aistudio.google.com)

### 1. Clone

```bash
git clone https://github.com/magrocks03/regpilot.git
cd regpilot
```

### 2. Backend

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

```powershell
# Windows PowerShell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\venv\Scripts\Activate.ps1
```

```bash
# macOS / Linux
source venv/bin/activate
```

Install packages:

```bash
pip install fastapi "uvicorn[standard]" pdfplumber python-dotenv google-genai python-multipart
```

Create `backend/.env`:

```
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-3.5-flash
```

> Model names change over time. Run `python list_models.py` to see the models your key can use, and pick a "flash" model.

Start the API:

```bash
uvicorn main:app --reload --port 8000
```

- API: http://localhost:8000
- Interactive docs: http://localhost:8000/docs

### 3. Frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** (use `localhost`, not `127.0.0.1`, because CORS is restricted to it).

### 4. Load sample circulars

Go to **Ingest Circular** and upload these, one at a time (each takes about 1–2 minutes):

| Circular | Gap it reveals in the mock handbook |
|---|---|
| [CERT-In Directions, 28 April 2022](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf) | 6-hour incident reporting vs 7 days in POL-02 |
| [DPDP Act, 2023](https://www.trai.gov.in/sites/default/files/2024-09/DPDT_11082024.pdf) | Consent withdrawal, breach notice, retention (POL-03, POL-04) |
| [RBI: Storage of Payment System Data, 2018](https://rbi.org.in/Scripts/NotificationUser.aspx?Id=11244) | Payment data only in India (POL-08) |
| [RBI Master Direction: Outsourcing of IT Services, 2023](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12486) | Vendor reviews and audit rights (POL-06) |

---

## Demo walkthrough

1. **As Rahul Verma (Compliance Officer):** upload the CERT-In directions and watch the agent steps.
2. Open the **6-hour incident reporting** finding: verified citation, High-severity gap (7 days vs 6 hours), policy redline, verifier verdict, agent trace.
3. Click **Approve**.
4. **Switch to Anita Desai (Control Owner):** the task appears under **My Tasks**; mark it **In progress**.
5. **Switch to Neha Gupta (Employee):** in **Ask Policy**, ask *"How quickly must we report a cyber incident?"* The answer is now **6 hours**, citing the newly approved update.
6. **Switch to Sanjay Menon (Auditor):** open the **Audit Trail** and see every AI step and human decision with name and role. The review screen is read-only.

---

## Roles and permissions

Use the **Switch user (demo)** dropdown at the bottom of the sidebar. Every request sends an `X-User-Id` header, and the **backend enforces** the permissions.

| Role | Users | Can do |
|---|---|---|
| Compliance Officer | Rahul Verma | Upload circulars, view everything, approve / edit / reject findings |
| Control Owner | 8 owners from the control register (for example Anita Desai, Ravi Kumar) | See and update **only their own** approved tasks; Ask Policy |
| Employee | Neha Gupta | Ask Policy only |
| Auditor | Sanjay Menon | Read-only: dashboard, findings, audit trail |

- AI agents can never approve anything.
- Unauthorised review or task updates return **403** and are logged as `ACCESS_DENIED`.
- The audit log takes the identity from the signed-in user, never from a typed name.

> This demo uses a role switcher instead of real login. In production it would be replaced by SSO (for example Azure AD / OIDC).

---

## API reference

| Method | Endpoint | Roles | Description |
|---|---|---|---|
| GET | `/health` | public | Health check |
| GET | `/users` | public | Demo users for the role switcher |
| GET | `/me` | any | Current user |
| POST | `/circulars/upload` | officer | Upload a PDF and run the agent pipeline |
| GET | `/circulars` | officer, auditor | List ingested circulars |
| GET | `/obligations` | officer, auditor | List findings (optional `?status=`) |
| GET | `/obligations/{id}` | officer, auditor | One finding with its audit history |
| POST | `/obligations/{id}/review` | officer | `approve`, `edit` or `reject` |
| GET | `/tasks/mine` | owner | Approved tasks assigned to me |
| POST | `/tasks/{id}/status` | owner (own tasks) | `Not started`, `In progress`, `Done` |
| GET | `/audit` | officer, auditor | Full audit log |
| GET | `/dashboard` | officer, auditor | Counts by status and severity |
| POST | `/ask` | everyone | Policy Q&A grounded in approved policies |

All endpoints except the public ones need the header `X-User-Id` (for example `u-officer`).

Example upload response:

```json
{
  "circular_id": 1,
  "title": "CERT-In Directions 2022",
  "obligations_found": 7,
  "needs_attention": 2
}
```

---

## Data model

**circulars**: `id, title, regulator, filename, issue_date, summary, uploaded_at`

**obligations** (one row per finding):
- Obligation: `obligation, who, deadline, deadline_type, due_date, deadline_basis`
- Citation: `clause_ref, clause_text, citation_verified, extract_confidence`
- Mapping: `policy_ref, control_id, gap, severity, map_confidence, action_item, owner, owner_email`
- Redline: `policy_current_text, policy_proposed_text`
- Verification: `verifier_verdict, verifier_notes, verifier_confidence, final_confidence, needs_attention`
- Explainability: `trace` (JSON list of agent steps)
- Workflow: `status, reviewer_comment, task_status`

**audit_log**: `id, obligation_id, action, actor, details, timestamp`

Audit actions: `AI_EXTRACTED`, `AI_VERIFIED`, `APPROVE`, `EDIT`, `REJECT`, `TASK_UPDATE`, `ACCESS_DENIED`.

---

## Trust and safety design

- **Human in the loop:** nothing is final until a compliance officer signs off.
- **Grounding:** every finding quotes its source clause, and Python verifies the quote exists in the PDF.
- **Second opinion:** an independent verifier agent reviews every finding.
- **Transparency:** confidence scores and the full agent trace are shown to the reviewer.
- **Q&A grounding:** the employee assistant answers only from the handbook and approved updates, and says "Not covered" otherwise.
- **Secrets:** the API key stays in `backend/.env`; the LLM is called only from the backend.
- **Least privilege:** 4 roles, enforced by the API, with denied attempts logged.

---

## Mock data

- `data/policy_handbook.md`: 8 policies for a fictional bank (Acme Bank Ltd) with **deliberate gaps** for the demo (for example 7-day incident reporting, indefinite data retention, cloud region chosen by IT).
- `data/control_register.csv`: 14 controls with owners, emails, systems and test status.

The "Notes for demo" section at the end of the handbook is hidden from the AI, so it finds the gaps on its own.

---

## Limitations and roadmap

**Current limitations**
- Only the first ~60,000 characters of a PDF are read; very long documents need chunking.
- Scanned (image-only) PDFs are not supported (no OCR yet).
- Demo role switcher instead of real authentication.
- SQLite is single-node.

**Roadmap**
- Chunked processing for long regulations
- Automatic monitoring of regulator websites for new circulars
- Personal-data discovery agent that scans databases for DPDP-sensitive fields
- SSO login and PostgreSQL
- Email or Teams notifications to control owners
- India-region cloud deployment for data localisation

---

## Team

| Name | EMP ID |
|---|---|
| Mageshkannan U | 2000171738 |
| Swathi V | 2000171741 |
| Monika A | 2000171743 |

Built for the Hexaware Mavericks Gen AI Designathon.
