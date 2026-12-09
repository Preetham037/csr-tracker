import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nirmaan CSR Hub — Project Activity & Progress Tracking",
  description:
    "Unified Partnership, Operations & Admin platform for CSR project tracking, quotations, MoU line items, and donor-ready reporting.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="antialiased min-h-screen bg-slate-50 text-slate-900"
      >
        {children}
      </body>
    </html>
  );
}
