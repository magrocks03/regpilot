"use client";

import { useEffect, useState } from "react";
import { API } from "./api";

export type Role = "officer" | "owner" | "employee" | "auditor";
export type User = { id: string; name: string; role: Role; title: string; email: string };

export const ROLE_LABEL: Record<Role, string> = {
  officer: "Compliance Officer",
  owner: "Control Owner",
  employee: "Employee",
  auditor: "Auditor",
};

export const HOME: Record<Role, string> = {
  officer: "/",
  auditor: "/",
  owner: "/tasks",
  employee: "/ask",
};

const KEY = "regpilot_user";

export function getUserId() {
  try {
    return localStorage.getItem(KEY) || "u-officer";
  } catch {
    return "u-officer";
  }
}

export function setUserId(id: string) {
  try {
    localStorage.setItem(KEY, id);
  } catch {}
  window.dispatchEvent(new Event("regpilot-user"));
}

let cache: User[] | null = null;

export async function loadUsers(): Promise<User[]> {
  if (cache) return cache;
  const r = await fetch(`${API}/users`);
  cache = await r.json();
  return cache!;
}

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => {
    let alive = true;
    const update = () =>
      loadUsers()
        .then((us) => {
          if (alive) setUser(us.find((u) => u.id === getUserId()) || us[0]);
        })
        .catch(() => {});
    update();
    window.addEventListener("regpilot-user", update);
    return () => {
      alive = false;
      window.removeEventListener("regpilot-user", update);
    };
  }, []);
  return user;
}

const ACCESS: [string, Role[]][] = [
  ["/upload", ["officer"]],
  ["/obligations", ["officer", "auditor"]],
  ["/audit", ["officer", "auditor"]],
  ["/ask", ["officer", "owner", "employee", "auditor"]],
  ["/tasks", ["owner"]],
  ["/", ["officer", "auditor"]],
];

export function allowed(path: string, role: Role) {
  const rule = ACCESS.find(([p]) => (p === "/" ? path === "/" : path.startsWith(p)));
  return rule ? rule[1].includes(role) : true;
}