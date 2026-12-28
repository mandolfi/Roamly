import type { MetadataRoute } from "next";
import { getT } from "@/i18n";

/** What lets a phone install Roamly: name, icons and a window without the browser bars. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { t } = await getT();
  return {
    name: "Roamly",
    short_name: "Roamly",
    description: t("Plan leave, long weekends and family trips without missing school days."),
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0b4f6c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
