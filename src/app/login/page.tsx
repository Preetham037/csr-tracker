"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, Users, Wrench } from "lucide-react";
import { signIn } from "@/lib/auth-client";

const DEMO_ACCOUNTS = [
  {
    role: "ADMIN",
    title: "Admin (Privileged Access)",
    email: "admin@nirmaan.org",
    desc: "Full access: manage users & roles, delete/reassign donors, import workbooks, audit logs.",
    badge: "bg-purple-100 text-purple-800 border-purple-200",
    icon: ShieldCheck,
  },
  {
    role: "PARTNERSHIP",
    title: "Partnership Team",
    email: "partnership@nirmaan.org",
    desc: "Log donor email/phone requirements, review Operations quotations, pitch available projects, generate donor reports.",
    badge: "bg-blue-100 text-blue-800 border-blue-200",
    icon: Users,
  },
  {
    role: "OPERATIONS",
    title: "Operations Team (Rural Devt)",
    email: "operations@nirmaan.org",
    desc: "Manage available & ongoing projects, submit ground quotations, update MoU line items, monthly Gantt & RAG alerts.",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-200",
    icon: Wrench,
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("partnership@nirmaan.org");
  const [password, setPassword] = useState("Nirmaan@2026");
  const [error, setError] = useState<string | null>(null);
  const [busyEmail, setBusyEmail] = useState<string | null>(null);

  async function doLogin(targetEmail: string, targetPassword: string) {
    setError(null);
    setBusyEmail(targetEmail);
    try {
      const res = await signIn.email({
        email: targetEmail,
        password: targetPassword,
      });
      if (res.error) {
        setError(res.error.message || "Invalid credentials");
        setBusyEmail(null);
        return;
      }
      router.push("/");
      router.refresh();
    } catch (e) {
      setError((e as Error).message || "Sign-in failed");
      setBusyEmail(null);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950 flex items-center justify-center p-4">
      <div className="max-w-5xl w-full grid lg:grid-cols-5 gap-6 items-stretch">
        {/* Left: Role-Based Quick Demo Access */}
        <div className="lg:col-span-3 bg-white/95 backdrop-blur rounded-2xl p-6 lg:p-8 shadow-2xl border border-slate-200">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-bold flex items-center justify-center text-lg">
              N
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Nirmaan CSR Hub
              </h1>
              <p className="text-xs text-slate-500">
                Hackathon Challenge 1 · Digitizing CSR Project Activity & Progress Tracking
              </p>
            </div>
          </div>

          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
            One-Click Role Demo Sign-In
          </h2>

          <div className="space-y-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              const isBusy = busyEmail === acc.email;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={!!busyEmail}
                  onClick={() => doLogin(acc.email, "Nirmaan@2026")}
                  className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition-all flex items-start justify-between gap-4 group cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-lg bg-slate-100 group-hover:bg-teal-100 text-slate-700 group-hover:text-teal-700">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900 text-sm">
                          {acc.title}
                        </span>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${acc.badge}`}>
                          {acc.role}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{acc.desc}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-1">{acc.email}</p>
                    </div>
                  </div>
                  <div className="shrink-0 self-center text-teal-600 font-semibold text-xs flex items-center gap-1">
                    {isBusy ? "Signing in..." : "Enter"}
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Standard Email/Password Login */}
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-700/80 rounded-2xl p-6 lg:p-8 text-white flex flex-col justify-center shadow-2xl">
          <div>
            <h2 className="text-lg font-bold mb-6">Sign in with Credentials</h2>

            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 text-xs">
                {error}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                doLogin(email, password);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <button
                type="submit"
                disabled={!!busyEmail}
                className="w-full py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {busyEmail ? "Signing in..." : "Sign In"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
