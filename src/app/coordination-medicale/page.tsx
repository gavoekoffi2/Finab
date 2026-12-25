import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta, serviceLd } from "@/lib/seo";
import CoordinationMedicaleClient from "./CoordinationMedicaleClient";

export const metadata = pageMeta({
  title: "Se faire soigner au Canada depuis l’Afrique | FINAB",
  description:
    "Patients d’Afrique centrale et de l’Ouest : dossier médical, orientation vers des spécialistes au Canada, logistique, assurance et suivi après traitement avec FINAB.",
  path: "/coordination-medicale",
});

export default function CoordinationMedicalePage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Coordination médicale internationale", "/coordination-medicale")} />
      <JsonLd
        data={serviceLd({
          name: "Coordination médicale internationale",
          description: "Accès aux soins spécialisés au Canada pour les patients d'Afrique centrale et de l'Ouest.",
          path: "/coordination-medicale",
          area: ["Afrique centrale", "Afrique de l'Ouest", "Canada"],
        })}
      />
      <CoordinationMedicaleClient />
    </>
  );
}
