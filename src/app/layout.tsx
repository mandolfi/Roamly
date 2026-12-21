import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Roamly — l'anno di vacanze della tua famiglia",
  description: "Pianifica ferie, ponti e viaggi di famiglia senza perdere giorni di scuola.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
