import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SmartCRM by Tagveda — Never Lose a Lead Again",
  description:
    "Multi-tenant AI-assisted CRM for Real Estate Agencies by Tagveda.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background font-sans text-foreground">
        {children}
      </body>
    </html>
  );
}
