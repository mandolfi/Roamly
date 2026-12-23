import type { NextConfig } from "next";

// Old Italian paths keep working: bookmarks, shared invites and printed links.
const OLD_PATHS: Array<[string, string]> = [["anno", "year"], ["viaggi", "trips"], ["prezzi", "pricing"], ["famiglia", "family"], ["invito", "invite"], ["cerca", "search"]];

const nextConfig: NextConfig = {
  // Confirmations are uploaded as PDF, at most 4 MB (Vercel caps the request at 4.5 MB).
  experimental: { serverActions: { bodySizeLimit: "4400kb" } },
  async redirects() {
    return [
      { source: "/trips/:id/missione", destination: "/trips/:id/mission", permanent: true },
      { source: "/trips/:id/stampa", destination: "/trips/:id/print", permanent: true },
      { source: "/viaggi/:id/missione", destination: "/trips/:id/mission", permanent: true },
      { source: "/viaggi/:id/stampa", destination: "/trips/:id/print", permanent: true },
      ...OLD_PATHS.flatMap(([from, to]) => [
        { source: `/${from}`, destination: `/${to}`, permanent: true },
        { source: `/${from}/:path*`, destination: `/${to}/:path*`, permanent: true },
      ]),
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "images.pexels.com" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
    ],
  },
};

export default nextConfig;
