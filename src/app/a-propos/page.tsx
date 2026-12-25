import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import AProposPageClient from "./AProposPageClient";

export const metadata = pageMeta({
  title: "À propos de FINAB la solution | Notre mission et notre fondateur",
  description:
    "Découvrez l’histoire, la mission et les valeurs de FINAB la solution, fondée par Abraham Koffi AKPOBI au service des familles du Canada, d’Afrique et d’Haïti.",
  path: "/a-propos",
  image: "/images/finab/strategie-equipe-finab.jpg",
});

export default function AProposPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("À propos", "/a-propos")} />
      <AProposPageClient />
    </>
  );
}
