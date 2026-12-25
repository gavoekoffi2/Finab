import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import ActualitesPageClient from "./ActualitesPageClient";

export const metadata = pageMeta({
  title: "Actualités : finances, impôts et nouveaux arrivants au Canada | FINAB",
  description:
    "Éducation financière, impôts des nouveaux arrivants au Canada, recrutement international et développement en Afrique : les actualités de FINAB la solution.",
  path: "/actualites",
  image: "/images/finab/nouvel-arrivant-montreal.jpg",
});

export default function ActualitesPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Actualités", "/actualites")} />
      <ActualitesPageClient />
    </>
  );
}
