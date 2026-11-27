import type { Metadata } from "next";
import "./globals.css";
import Sidebar from "@/components/Sidebar";
import RoleGate from "@/components/RoleGate";

export const metadata: Metadata = {
  title: "RegPilot · Compliance Copilot",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <div className="flex min-h-screen">
          <Sidebar />
          <main className="flex-1 min-w-0 px-10 py-8">
            <div className="max-w-[1320px] mx-auto"><RoleGate>{children}</RoleGate></div>
          </main>
        </div>
      </body>
    </html>
  );
}