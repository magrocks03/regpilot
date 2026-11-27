"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUser, allowed, HOME } from "@/lib/auth";

export default function RoleGate({ children }: { children: React.ReactNode }) {
  const user = useUser();
  const path = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (user && !allowed(path, user.role)) router.replace(HOME[user.role]);
  }, [user, path, router]);

  if (!user) return <div className="text-slate-500">Loading… (is the backend running?)</div>;
  if (!allowed(path, user.role)) return <div className="text-slate-500">Redirecting…</div>;
  return <>{children}</>;
}