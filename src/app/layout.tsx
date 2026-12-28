import type { Metadata, Viewport } from "next";
import { getLocale, getT } from "@/i18n";
import { I18nProvider } from "@/i18n/client";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t("Roamly — your family's year of holidays"),
    description: t("Plan leave, long weekends and family trips without missing school days."),
    appleWebApp: { title: "Roamly" },
  };
}

export const viewport: Viewport = { themeColor: "#0b4f6c" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body className="min-h-screen antialiased">
        <I18nProvider locale={locale}>{children}</I18nProvider>
      </body>
    </html>
  );
}
