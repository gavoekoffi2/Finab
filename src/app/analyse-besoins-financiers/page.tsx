import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, faqLd, pageMeta, serviceLd } from "@/lib/seo";
import AnalysePageClient from "./AnalysePageClient";
import { analyseFaq } from "./faq";

export const metadata = pageMeta({
  title: "Analyse des besoins financiers (ABF) à Montréal | FINAB",
  description:
    "Revenus, dettes, protection de la famille, projets : préparez votre analyse des besoins financiers avec Fina, l’assistante vocale de FINAB, puis un conseiller.",
  path: "/analyse-besoins-financiers",
  image: "/images/finab/accompagnement-financier-jeune-famille.jpg",
});

export default function AnalysePage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Analyse des besoins financiers", "/analyse-besoins-financiers")} />
      <JsonLd
        data={serviceLd({
          name: "Analyse des besoins financiers (ABF)",
          description: "Portrait de la situation, des protections et des objectifs d'une personne, préparé en ligne puis revu avec un conseiller.",
          path: "/analyse-besoins-financiers",
          area: ["Canada"],
        })}
      />
      <JsonLd data={faqLd(analyseFaq)} />
      <AnalysePageClient />
    </>
  );
}
