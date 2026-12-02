import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AICMO — Internal Marketing Desk",
  description:
    "Careful AI marketing copilot for one team. Research, clarify, brief, import leads, draft, approve, send, and handle replies.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}
