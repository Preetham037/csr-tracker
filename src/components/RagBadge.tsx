"use client";

export function RagBadge({ status }: { status: string | null | undefined }) {
  const s = (status || "Green").toLowerCase();
  if (s === "red") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800 border border-red-200">
        <span className="w-2 h-2 rounded-full bg-red-600" />
        Red
      </span>
    );
  }
  if (s === "amber") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 border border-amber-200">
        <span className="w-2 h-2 rounded-full bg-amber-500" />
        Amber
      </span>
    );
  }
  if (s === "completed") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-100 text-sky-800 border border-sky-200">
        <span className="w-2 h-2 rounded-full bg-sky-600" />
        Completed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200">
      <span className="w-2 h-2 rounded-full bg-emerald-600" />
      Green
    </span>
  );
}

export function AlertBadge({ alertText }: { alertText: string | null | undefined }) {
  const text = alertText || "Line Item on Track";
  const lower = text.toLowerCase();
  let cls = "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (lower.startsWith("red")) {
    cls = "bg-red-50 text-red-700 border-red-200 font-semibold";
  } else if (lower.startsWith("amber")) {
    cls = "bg-amber-50 text-amber-800 border-amber-200 font-semibold";
  } else if (lower.includes("about to")) {
    cls = "bg-indigo-50 text-indigo-700 border-indigo-200";
  } else if (lower.includes("completed")) {
    cls = "bg-sky-50 text-sky-700 border-sky-200";
  }
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-xs border ${cls}`}>
      {text}
    </span>
  );
}

export function formatInr(amount: number | string | null | undefined): string {
  const n = Number(amount || 0);
  if (n >= 10_000_000) return `₹${(n / 10_000_000).toFixed(2)} Cr`;
  if (n >= 100_000) return `₹${(n / 100_000).toFixed(2)} L`;
  return `₹${n.toLocaleString("en-IN")}`;
}
