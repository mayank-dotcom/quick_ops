import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ops Queue · QuickOps",
  description: "Operational request triage and deterministic queue assignment",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light">
      <body className="min-h-screen bg-canvas text-ink">{children}</body>
    </html>
  );
}
