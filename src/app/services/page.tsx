import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import ServicesPageClient from "./ServicesPageClient";

export const metadata = pageMeta({
  title: "Demander un accompagnement financier | FINAB la solution",
  description:
    "Demandez un service FINAB en ligne : éducation financière, déclaration d’impôts, assurance, formation ou recrutement. Suivez votre demande et échangez avec l’équipe.",
  path: "/services",
  image: "/images/finab/service-client-finab.jpg",
});

export default function ServicesPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Services", "/services")} />
      <ServicesPageClient />
    </>
  );
}
