import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import ReclamationsPageClient from "./ReclamationsPageClient";

export const metadata = pageMeta({
  title: "Faire une réclamation | FINAB la solution",
  description:
    "Soumettez une réclamation à FINAB la solution. Notre équipe s’engage à traiter votre demande sous 48 h.",
  path: "/reclamations",
});

export default function ReclamationsPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Réclamations", "/reclamations")} />
      <ReclamationsPageClient />
    </>
  );
}
