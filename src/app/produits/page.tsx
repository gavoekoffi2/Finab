import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta, productsLd } from "@/lib/seo";
import ProduitsPageClient from "./ProduitsPageClient";

export const metadata = pageMeta({
  title: "Impôts, assurance vie, épargne et micro-assurance | FINAB",
  description:
    "Au Canada : éducation financière, déclarations d’impôts, formation et recrutement. En Afrique et en Haïti : assurance vie, santé, voyage, micro-assurance et épargne.",
  path: "/produits",
  image: "/images/finab/croissance-entrepreneurs-africains.jpg",
});

export default function ProduitsPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Nos Produits", "/produits")} />
      <JsonLd data={productsLd} />
      <ProduitsPageClient />
    </>
  );
}
