import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Pages publiques à proposer aux moteurs. Changer `UPDATED` seulement quand le contenu change vraiment.
const UPDATED = "2026-12-25";
const PATHS = [
  "",
  "/produits",
  "/services",
  "/analyse-besoins-financiers",
  "/coordination-medicale",
  "/programme-futurs-conseillers",
  "/opportunite-assurance",
  "/afrique/recrutement",
  "/a-propos",
  "/actualites",
  "/contact",
  "/reclamations",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({ url: `${SITE_URL}${path}`, lastModified: UPDATED }));
}
