"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, UploadCloud, History, ShieldCheck, MessageSquare, ClipboardList,
} from "lucide-react";
import { useUser, loadUsers, setUserId, allowed, HOME, ROLE_LABEL, User, Role } from "@/lib/auth";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tasks", label: "My Tasks", icon: ClipboardList },
  { href: "/upload", label: "Ingest Circular", icon: UploadCloud },
  { href: "/ask", label: "Ask Policy", icon: MessageSquare },
  { href: "/audit", label: "Audit Trail", icon: History },
];

const ROLE_ORDER: Role[] = ["officer", "owner", "employee", "auditor"];

export default function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const user = useUser();
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    loadUsers().then(setUsers).catch(() => {});
  }, []);

  function switchUser(id: string) {
    const u = users.find((x) => x.id === id);
    if (!u) return;
    setUserId(id);
    router.push(HOME[u.role]);
  }

  const visible = user ? links.filter((l) => allowed(l.href, user.role)) : [];
  const initials = user ? user.name.split(" ").map((p) => p[0]).join("").slice(0, 2) : "··";

  return (
    <aside className="w-64 shrink-0 bg-[#0B1220] text-slate-400 flex flex-col h-screen sticky top-0">
      <div className="px-6 py-6 flex items-center gap-3 border-b border-white/5">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-400 grid place-items-center">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <div className="text-white font-semibold leading-tight">RegPilot</div>
          <div className="text-[11px] text-slate-500">Compliance Copilot</div>
        </div>
      </div>

      <nav className="p-3 space-y-1 flex-1">
        <div className="px-3 pt-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-600">
          Workspace
        </div>
        {visible.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/" ? path === "/" || path.startsWith("/obligations") : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                active ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="m-3 p-4 rounded-xl bg-white/5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-indigo-500/20 text-indigo-300 grid place-items-center text-xs font-semibold">
            {initials}
          </div>
          <div className="text-xs min-w-0">
            <div className="text-slate-200 font-medium truncate">{user?.name || "Loading…"}</div>
            <div className="text-slate-500 truncate">{user ? ROLE_LABEL[user.role] : ""}</div>
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-widest text-slate-600 mb-1">
            Switch user (demo)
          </label>
          <select
            value={user?.id || ""}
            onChange={(e) => switchUser(e.target.value)}
            className="w-full rounded-lg bg-[#0B1220] border border-white/10 text-slate-200 text-xs px-2 py-2 focus:outline-none"
          >
            {ROLE_ORDER.map((r) => (
              <optgroup key={r} label={ROLE_LABEL[r]}>
                {users.filter((u) => u.role === r).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>
    </aside>
  );
}