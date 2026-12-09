"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Building2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Handshake,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import { signOut } from "@/lib/auth-client";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "PARTNERSHIP" | "OPERATIONS";
  department: string;
  verticalSlug: string;
}

const ROLE_STYLES: Record<string, string> = {
  ADMIN: "bg-purple-100 text-purple-800 border-purple-200",
  PARTNERSHIP: "bg-blue-100 text-blue-800 border-blue-200",
  OPERATIONS: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export function AppShell({
  children,
  onUserLoaded,
}: {
  children: React.ReactNode;
  onUserLoaded?: (u: CurrentUser) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then(async (res) => {
        if (!res.ok) {
          router.replace("/login");
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data?.user) {
          setUser(data.user);
          onUserLoaded?.(data.user);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    await signOut();
    router.replace("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500 font-medium">Loading Nirmaan CSR Hub...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { href: "/", label: "Master & Rural Dashboard", icon: LayoutDashboard },
    { href: "/projects", label: "Verticals & Projects", icon: FolderKanban },
    { href: "/collaboration", label: "Partnership ↔ Ops Hub", icon: Handshake },
    { href: "/donors", label: "Donors (1:Many)", icon: Building2 },
    { href: "/import", label: "Excel Upload & Sync", icon: FileSpreadsheet },
    { href: "/reports", label: "Donor-Ready Reports", icon: FileText },
  ];

  if (user.role === "ADMIN") {
    navItems.push({ href: "/admin", label: "Admin Console", icon: ShieldCheck });
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="px-5 py-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-500 text-white font-bold flex items-center justify-center text-sm">
                N
              </div>
              <div>
                <p className="font-bold text-white leading-tight">Nirmaan CSR Hub</p>
              </div>
            </div>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden text-slate-400 hover:text-white"
            aria-label="Close navigation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/50">
          <div className="mb-3">
            <span
              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded border ${
                ROLE_STYLES[user.role] || ROLE_STYLES.PARTNERSHIP
              }`}
            >
              {user.role} ROLE
            </span>
            <p className="text-sm font-semibold text-white mt-1 truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate">{user.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch Role / Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-30 bg-white border-b border-slate-200 px-4 lg:px-8 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 text-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs text-slate-500 hidden sm:block">
              <span className="font-semibold text-slate-700">Nirmaan Organization</span> · Digitizing CSR Project Activity & Progress Tracking
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${
                ROLE_STYLES[user.role]
              }`}
            >
              {user.role === "ADMIN"
                ? "Admin (Privileged)"
                : user.role === "PARTNERSHIP"
                ? "Partnership Team"
                : "Operations Team"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
