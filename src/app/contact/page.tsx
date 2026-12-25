import JsonLd from "@/components/JsonLd";
import { breadcrumbLd, pageMeta } from "@/lib/seo";
import ContactPageClient from "./ContactPageClient";

export const metadata = pageMeta({
  title: "Contacter un conseiller FINAB à Montréal | Téléphone et WhatsApp",
  description:
    "Parlez à l’équipe FINAB à Montréal : +1 (263) 552-7737, WhatsApp, courriel ou formulaire en ligne. Canada, Afrique et Haïti.",
  path: "/contact",
});

export default function ContactPage() {
  return (
    <>
      <JsonLd data={breadcrumbLd("Contact", "/contact")} />
      <ContactPageClient />
    </>
  );
}
