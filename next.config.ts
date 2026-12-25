import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // En production, les fichiers du site ont leur propre chemin, distinct de celui de l'ancien conteneur
  assetPrefix: process.env.FINAB_ASSET_PREFIX || undefined,
  async rewrites() {
    return [
      { source: "/afrique/recrutement", destination: "/finab-afrique/index.html" },
      { source: "/programme-futurs-conseillers", destination: "/programme-futurs-conseillers.html" },
    ];
  },
  async redirects() {
    return [
      // Une seule adresse officielle pour les moteurs de recherche
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.finablasolution.cloud" }],
        destination: "https://finablasolution.cloud/:path*",
        permanent: true,
      },
      { source: "/programme-futurs-conseillers.html", destination: "/programme-futurs-conseillers", permanent: true },
    ];
  },
  async headers() {
    return [
      { source: "/admin/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/images/parcours/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }] },
      ...["/afrique/recrutement", "/finab-afrique/index.html"].map((source) => ({
        source,
        headers: [{ key: "Link", value: '<https://finablasolution.cloud/afrique/recrutement>; rel="canonical"' }],
      })),
    ];
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [50, 75, 85, 90],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "finablasolution.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
    ],
  },
};

export default nextConfig;
