"use client";

import PageHero from "@/components/immersive/PageHero";
import ParallaxImage from "@/components/immersive/ParallaxImage";
import Reveal from "@/components/immersive/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import Button from "@/components/ui/Button";
import Tilt from "@/components/ui/Tilt";
import { OPEN_EVENT } from "@/components/assistant/VoiceAssistant";
import { analyseFaq } from "./faq";

const openFina = () => window.dispatchEvent(new Event(OPEN_EVENT));

const steps = [
  { title: "Vous et votre famille", text: "Votre situation familiale, vos enfants à charge et votre parcours au Canada." },
  { title: "Emploi et revenus", text: "Votre profession et ce que vous gagnez, par année, par mois ou à l'heure." },
  { title: "Budget et dettes", text: "Ce que vous possédez, ce que vous devez, ce que vous dépensez et mettez de côté." },
  { title: "Protections actuelles", text: "Les assurances que vous avez déjà, ou ce qui vous a retenu jusqu'ici." },
  { title: "Vos objectifs", text: "Protéger vos proches, acheter une maison, préparer la retraite ou les études des enfants." },
  { title: "Votre rencontre", text: "Vos disponibilités et le mode qui vous convient : téléphone, visioconférence, bureau ou domicile." },
];

export default function AnalysePageClient() {
  return (
    <>
      <PageHero
        eyebrow="Consultation ABF"
        title="Votre analyse des besoins financiers"
        highlight={["besoins", "financiers"]}
        subtitle="Avant de choisir une protection ou un placement, on regarde votre vie réelle. Fina, notre assistante vocale, prépare votre dossier avec vous. Un conseiller FINAB prend la suite."
        image="/images/finab/accompagnement-financier-jeune-famille.jpg"
        imageAlt="Jeune famille africaine qui discute de ses finances avec un conseiller"
      >
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={openFina}>Commencer avec Fina</Button>
          <Button size="lg" href="/contact" variant="outline" className="border-white/40! text-white!">Parler à un conseiller</Button>
        </div>
      </PageHero>

      <section className="bg-cream py-28 md:py-36">
        <div className="mx-auto max-w-7xl px-6">
          <SectionHeading
            badge="Le déroulé"
            title="Six sujets, une conversation"
            subtitle="Vous répondez de vive voix ou par écrit. Vous pouvez passer une question ou vous arrêter à tout moment."
            highlight={["conversation"]}
          />
          <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {steps.map((step, i) => (
              <Reveal key={step.title} as="li" delay={(i % 3) * 0.1}>
                <Tilt className="h-full rounded-[2rem] border border-ink/8 bg-white p-8 shadow-[0_30px_70px_-45px_rgba(5,13,9,0.5)]">
                  <span className="font-display text-6xl font-light text-primary/30">{i + 1}</span>
                  <h3 className="mt-4 text-2xl font-bold tracking-[-0.02em] text-ink">{step.title}</h3>
                  <p className="mt-3 leading-relaxed text-muted">{step.text}</p>
                </Tilt>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="relative overflow-hidden bg-ink py-28 text-white md:py-36">
        <div className="film-grain" />
        <div className="breathe absolute -left-40 top-10 h-[30rem] w-[30rem] rounded-full bg-primary/15 blur-[140px]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-6 md:grid-cols-2 md:gap-20">
          <ParallaxImage
            src="/images/finab/ecoute-clients-finab.jpg"
            alt="Conseillère à l'écoute d'un client"
            className="aspect-[4/5] rounded-[2rem]"
          />
          <Reveal>
            <h2 className="text-4xl font-bold leading-[1.05] tracking-[-0.035em] md:text-5xl">Vous gardez la main du début à la fin</h2>
            <p className="mt-6 text-lg leading-relaxed text-white/70">
              À la fin de la conversation, votre récapitulatif s&apos;affiche. Vous le relisez, vous corrigez, et vous décidez de l&apos;envoyer ou non.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-white/70">
              Au Québec, une analyse de vos besoins doit précéder la vente d&apos;une assurance de personnes. C&apos;est ce qui permet au conseiller de vous proposer une solution qui vous convient, et de vous expliquer pourquoi.
            </p>
            <div className="mt-10"><Button size="lg" onClick={openFina}>Préparer mon analyse</Button></div>
          </Reveal>
        </div>
      </section>

      <section className="bg-cream py-28 md:py-36">
        <div className="mx-auto max-w-4xl px-6">
          <SectionHeading badge="Vos questions" title="Avant de commencer" highlight={["commencer"]} />
          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {analyseFaq.map(({ question, answer }) => (
              <details key={question} className="group py-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg font-semibold text-ink md:text-xl">
                  {question}
                  <span aria-hidden="true" className="text-2xl font-light text-primary transition-transform duration-500 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-4 max-w-3xl leading-relaxed text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
