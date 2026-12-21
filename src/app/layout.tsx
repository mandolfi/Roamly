import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";

export const metadata: Metadata = {
  title: "Roamly — Plan smarter. Travel happier.",
  description:
    "AI-powered annual vacation planner for families: leave, school holidays, public holidays, budget and preferences in one coherent plan.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#06324f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        {/* Destination photos are served by Unsplash (see src/lib/images.ts). */}
        <link rel="preconnect" href="https://images.unsplash.com" />
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
