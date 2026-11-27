from typing import Optional
from fastapi import Header, HTTPException, Depends
from agents import load_controls

ROLE_LABEL = {
    "officer": "Compliance Officer",
    "owner": "Control Owner",
    "employee": "Employee",
    "auditor": "Auditor",
}


def build_users():
    users = [
        {"id": "u-officer", "name": "Rahul Verma", "role": "officer",
         "title": "Chief Compliance Officer", "email": "rahul.verma@acmebank.in"},
        {"id": "u-auditor", "name": "Sanjay Menon", "role": "auditor",
         "title": "Internal Auditor", "email": "sanjay.menon@acmebank.in"},
        {"id": "u-employee", "name": "Neha Gupta", "role": "employee",
         "title": "Relationship Manager", "email": "neha.gupta@acmebank.in"},
    ]
    seen = set()
    for c in load_controls():
        email = c["owner_email"].strip().lower()
        if email in seen:
            continue
        seen.add(email)
        users.append({
            "id": "u-owner-" + email.split("@")[0],
            "name": c["owner"],
            "role": "owner",
            "title": "Control Owner",
            "email": email,
        })
    return users


USERS = build_users()
USER_BY_ID = {u["id"]: u for u in USERS}


def current_user(x_user_id: Optional[str] = Header(default=None)):
    user = USER_BY_ID.get(x_user_id or "")
    if not user:
        raise HTTPException(401, "Unknown user - pick a role in the sidebar")
    return user


def require(*roles):
    def checker(user=Depends(current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, f"{ROLE_LABEL[user['role']]} is not allowed to do this")
        return user
    return checker


def actor(user):
    return f"{user['name']} ({ROLE_LABEL[user['role']]})"