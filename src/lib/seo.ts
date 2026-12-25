import type { Metadata } from "next";
import { siteConfig, productsCanada, productsAfrica } from "@/data/content";

export const SITE_URL = "https://finablasolution.cloud";
const ORG_ID = `${SITE_URL}/#organisation`;

type JsonLd = Record<string, unknown>;

/** Titre, description, adresse officielle et aperçu de partage d'une page. */
export function pageMeta({
  title,
  description,
  path,
  image = "/og-image.jpg",
}: {
  title: string;
  description: string;
  path: string;
  image?: string;
}): Metadata {
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      locale: "fr_CA",
      siteName: siteConfig.name,
      url: path,
      title,
      description,
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

/** Carte d'identité de FINAB pour Google et les moteurs de réponse. Uniquement des faits affichés sur le site. */
export const organizationLd: JsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "FinancialService",
      "@id": ORG_ID,
      name: siteConfig.name,
      alternateName: "FINAB",
      url: SITE_URL,
      logo: `${SITE_URL}/images/logo.png`,
      image: `${SITE_URL}/og-image.jpg`,
      description: siteConfig.description,
      slogan: siteConfig.tagline,
      telephone: siteConfig.phone,
      email: siteConfig.email,
      address: { "@type": "PostalAddress", addressLocality: "Montréal", addressRegion: "QC", addressCountry: "CA" },
      areaServed: [
        { "@type": "Country", name: "Canada" },
        { "@type": "Place", name: "Afrique" },
        { "@type": "Country", name: "Haïti" },
      ],
      founder: { "@type": "Person", name: siteConfig.ceo },
      knowsLanguage: "fr",
      sameAs: Object.values(siteConfig.social),
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Produits et services FINAB",
        itemListElement: [...productsCanada, ...productsAfrica].map((p) => ({
          "@type": "Offer",
          itemOffered: { "@type": "Service", name: p.title, url: `${SITE_URL}/produits#${p.id}` },
        })),
      },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#site`,
      url: SITE_URL,
      name: siteConfig.name,
      inLanguage: "fr-CA",
      publisher: { "@id": ORG_ID },
    },
  ],
};

export function breadcrumbLd(name: string, path: string): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Accueil", item: SITE_URL },
      { "@type": "ListItem", position: 2, name, item: `${SITE_URL}${path}` },
    ],
  };
}

interface ServiceInfo {
  name: string;
  description: string;
  path: string;
  area: string[];
}

function service({ name, description, path, area }: ServiceInfo): JsonLd {
  return {
    "@type": "Service",
    name,
    description,
    url: `${SITE_URL}${path}`,
    areaServed: area,
    provider: { "@id": ORG_ID },
  };
}

export const serviceLd = (info: ServiceInfo): JsonLd => ({ "@context": "https://schema.org", ...service(info) });

export const productsLd: JsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    ...productsCanada.map((p) => service({ name: p.title, description: p.description, path: `/produits#${p.id}`, area: ["Canada"] })),
    ...productsAfrica.map((p) => service({ name: p.title, description: p.description, path: `/produits#${p.id}`, area: ["Afrique", "Haïti"] })),
  ],
};

export function faqLd(items: { question: string; answer: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}
