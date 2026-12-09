"use client";

import React, { useEffect, useState } from "react";
import { Activity, ShieldCheck, UserPlus } from "lucide-react";
import { AppShell, type CurrentUser } from "@/components/AppShell";

interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "PARTNERSHIP" | "OPERATIONS";
  department: string;
  vertical_slug: string;
  created_at: string;
}

interface AuditLog {
  id: number;
  entity_type: string;
  actor_name: string;
  actor_role: string;
  action: string;
  message: string;
  created_at: string;
}

export default function AdminPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [health, setHealth] = useState<{ database?: string; blobStorage?: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "Nirmaan@2026",
    role: "OPERATIONS",
    department: "Rural Development Ops",
  });

  async function loadAdminData() {
    const [uRes, hRes] = await Promise.all([
      fetch("/api/admin/users"),
      fetch("/api/health"),
    ]);
    if (uRes.status === 403) {
      setErr("Admin privileged access required.");
      return;
    }
    if (uRes.ok) {
      const data = await uRes.json();
      setUsers(data.users || []);
      setLogs(data.auditLogs || []);
    }
    if (hRes.ok) setHealth(await hRes.json());
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  async function handleRoleChange(userId: string, role: string) {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, role }),
    });
    if (res.ok) loadAdminData();
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      const d = await res.json();
      setErr(d.error || "Could not create user.");
      return;
    }
    setForm({
      name: "",
      email: "",
      password: "Nirmaan@2026",
      role: "OPERATIONS",
      department: "Rural Development Ops",
    });
    loadAdminData();
  }

  return (
    <AppShell onUserLoaded={setUser}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-purple-600" />
              Admin Privileged Console
            </h1>
            <p className="text-sm text-slate-600">
              Manage Partnership, Operations & Admin accounts, RBAC permissions, infrastructure health, and full audit logs.
            </p>
          </div>
          {health && (
            <div className="flex gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                DB: {health.database}
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-semibold">
                Blob: {health.blobStorage}
              </span>
            </div>
          )}
        </div>

        {err && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {err} {user && `(Current role: ${user.role})`}
          </div>
        )}

        {!err && (
          <>
            {/* Provision New User */}
            <form
              onSubmit={handleCreateUser}
              className="bg-white rounded-xl border border-slate-200 p-5 space-y-3"
            >
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-teal-600" />
                Provision Team Account (Better Auth)
              </h2>
              <div className="grid sm:grid-cols-5 gap-3 text-xs items-end">
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Full Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Role</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
                  >
                    <option value="PARTNERSHIP">PARTNERSHIP</option>
                    <option value="OPERATIONS">OPERATIONS</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 mb-1">Department</label>
                  <input
                    value={form.department}
                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200"
                  />
                </div>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
                >
                  Create Login
                </button>
              </div>
            </form>

            {/* User Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
                Registered Team Logins ({users.length})
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Role (Editable)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                      <td className="px-4 py-3 font-mono text-slate-600">{u.email}</td>
                      <td className="px-4 py-3 text-slate-600">{u.department}</td>
                      <td className="px-4 py-3">
                        <select
                          value={u.role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className="px-2.5 py-1 rounded border border-slate-200 bg-white font-semibold"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="PARTNERSHIP">PARTNERSHIP</option>
                          <option value="OPERATIONS">OPERATIONS</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Immutable Audit Log */}
            <div className="bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="font-bold text-slate-900 text-sm flex items-center gap-2 mb-3">
                <Activity className="w-4 h-4 text-teal-600" />
                System-Wide Audit Log (Latest 50 Events)
              </h2>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"
                  >
                    <div>
                      <span className="font-bold text-slate-800">{l.actor_name}</span>{" "}
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                        {l.actor_role}
                      </span>{" "}
                      <span className="text-slate-600 ml-1">{l.message}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {new Date(l.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
