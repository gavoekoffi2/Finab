import { pageMeta } from "@/lib/seo";
import HeroSection from "@/components/home/HeroSection";
import WelcomeSection from "@/components/home/WelcomeSection";
import ProductsPreview from "@/components/home/ProductsPreview";
import ParcoursSection from "@/components/home/ParcoursSection";
import GallerySection from "@/components/home/GallerySection";
import StatsSection from "@/components/home/StatsSection";
import TestimonialsSection from "@/components/home/TestimonialsSection";
import NewsSection from "@/components/home/NewsSection";
import QuizSection from "@/components/home/QuizSection";
import WhyUsSection from "@/components/home/WhyUsSection";
import ClientReviewsSection from "@/components/home/ClientReviewsSection";

export const metadata = pageMeta({
  title: "FINAB la solution | Éducation financière, impôts et assurances",
  description:
    "Éducation financière, déclarations d’impôts, assurances et recrutement pour les familles du Canada, d’Afrique et d’Haïti. Un accompagnement humain depuis Montréal.",
  path: "/",
});

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <WelcomeSection />
      <StatsSection />
      <ProductsPreview />
      <ParcoursSection />
      <QuizSection />
      <TestimonialsSection />
      <GallerySection />
      <NewsSection />
      <WhyUsSection />
      <ClientReviewsSection />
    </>
  );
}
