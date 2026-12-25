"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import Image from "next/image";
import { motion, AnimatePresence, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import dynamic from "next/dynamic";
import SectionHeading from "@/components/ui/SectionHeading";
import SplitText from "@/components/immersive/SplitText";
import Stage, { hasWebGL } from "@/components/three/Stage";
import { getLenis } from "@/components/immersive/SmoothScroll";
import { useMediaQuery } from "@/lib/useMediaQuery";

const loadHelix = () => import("@/components/three/Helix");
const Helix = dynamic(loadHelix, { ssr: false });

const EASE = [0.16, 1, 0.3, 1] as const;
const DURATION = 4500;

const parcoursImages = [
  {
    src: "/images/finab/soutien-aux-enfants-afrique.jpg", alt: "Enfants africains qui courent joyeusement sous les palmiers",
    title: "Soutien aux enfants",
    description: "Notre engagement pour l'avenir des enfants africains et haïtiens",
  },
  {
    src: "/images/finab/retrouvailles-famille-espoir.jpg", alt: "Grand-mère enlacée par toute sa famille",
    title: "Espoir et résilience",
    description: "Accompagner les communautés vers un avenir meilleur",
  },
  {
    src: "/images/finab/education-pour-tous-afrique.jpg", alt: "Écoliers africains qui lèvent la main en classe",
    title: "Éducation pour tous",
    description: "L'éducation financière comme clé du développement",
  },
  {
    src: "/images/finab/solidarite-communautaire-village.jpg", alt: "Habitants d'un village réunis en cercle sous un grand arbre",
    title: "Solidarité communautaire",
    description: "Ensemble, nous construisons des ponts entre les continents",
  },
  {
    src: "/images/finab/conference-finab-afrique-canada.jpg", alt: "Panel de conférenciers africains et canadiens sur scène",
    title: "Leadership africain",
    description: "Des leaders engagés pour le changement",
  },
  {
    src: "/images/finab/formation-professionnelle-adultes.jpg", alt: "Formatrice africaine qui anime un groupe d'adultes",
    title: "Formation professionnelle",
    description: "Développer les compétences pour l'autonomie financière",
  },
  {
    src: "/images/finab/excellence-professionnelle-africaine.jpg", alt: "Professionnels africains en tenue de travail",
    title: "Excellence professionnelle",
    description: "FINAB au service de votre réussite",
  },
  {
    src: "/images/finab/conseil-financier-personnalise.jpg", alt: "Conseillère souriante avec un client aîné",
    title: "Accompagnement personnalisé",
    description: "Un suivi sur mesure pour chaque client",
  },
  {
    src: "/images/finab/sourire-et-confiance-couple.jpg", alt: "Couple d'aînés africains souriants",
    title: "Sourire et confiance",
    description: "La satisfaction de nos clients, notre plus grande fierté",
  },
  {
    src: "/images/finab/cooperative-villageoise-epargne.jpg", alt: "Femmes d'une coopérative d'épargne villageoise autour d'une table",
    title: "Villages et communautés",
    description: "Renforcer les communautés locales à travers la finance",
  },
  {
    src: "/images/finab/education-des-jeunes-africains.jpg", alt: "Jeunes Africains qui étudient ensemble avec leurs ordinateurs",
    title: "Éducation des jeunes",
    description: "Investir dans la jeunesse pour un avenir durable",
  },
  {
    src: "/images/finab/familles-haitiennes-unies.jpg", alt: "Famille haïtienne de trois générations devant une maison colorée",
    title: "Familles unies",
    description: "Protéger les familles avec des solutions adaptées",
  },
  {
    src: "/images/finab/premiere-maison-famille.jpg", alt: "Jeunes parents avec leur bébé devant leur maison",
    title: "Protection familiale",
    description: "L'assurance au service de la tranquillité d'esprit",
  },
  {
    src: "/images/finab/reunion-communautaire.jpg", alt: "Réunion communautaire dans une grande salle",
    title: "Réunions communautaires",
    description: "Partager les connaissances et les ressources",
  },
  {
    src: "/images/finab/sante-pour-tous-communaute.jpg", alt: "Soignantes africaines qui prennent la tension d'un aîné",
    title: "Santé pour tous",
    description: "Des solutions de santé accessibles à chacun",
  },
  {
    src: "/images/finab/croissance-entrepreneurs-africains.jpg", alt: "Deux entrepreneurs agricoles africains dans leur serre",
    title: "Croissance financière",
    description: "Épargner et investir pour un avenir solide",
  },
];

// Version sans 3D : diaporama (appareils sans WebGL ou animations réduites)
function ParcoursSlider() {
  const [current, setCurrent] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [inView, setInView] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const touchStartX = useRef(0);

  const next = useCallback(() => setCurrent((p) => (p + 1) % parcoursImages.length), []);
  const prev = useCallback(() => setCurrent((p) => (p - 1 + parcoursImages.length) % parcoursImages.length), []);

  // Lecture automatique seulement quand la section est visible (pause au survol)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (isHovered || !inView) return;
    const id = setInterval(next, DURATION);
    return () => clearInterval(id);
  }, [next, isHovered, inView, current]);

  // Garde la vignette active centrée dans la pellicule (sans faire défiler la page)
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[current] as HTMLElement | undefined;
    if (!strip || !thumb) return;
    strip.scrollTo({ left: thumb.offsetLeft - strip.clientWidth / 2 + thumb.clientWidth / 2, behavior: "smooth" });
  }, [current]);

  const item = parcoursImages[current];

  return (
    <section ref={sectionRef} className="relative overflow-hidden bg-ink py-28 text-white md:py-36">
      <div className="film-grain" />
      <div className="breathe absolute left-1/4 top-0 h-96 w-96 rounded-full bg-primary/15 blur-[140px]" />

      <div className="relative mx-auto max-w-7xl px-6">
        <SectionHeading
          badge="Notre Parcours"
          title="Le chemin de la réussite"
          subtitle="Revivez les moments forts de FINAB la solution à travers notre parcours en images"
          light
          highlight={["réussite"]}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.92, y: 60 }}
          whileInView={{ opacity: 1, scale: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 1.3, ease: EASE }}
          className="relative"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onTouchStart={(e) => {
            touchStartX.current = e.targetTouches[0].clientX;
          }}
          onTouchEnd={(e) => {
            const diff = touchStartX.current - e.changedTouches[0].clientX;
            if (Math.abs(diff) > 40) {
              if (diff > 0) next();
              else prev();
            }
          }}
        >
          <div className="relative aspect-[4/5] overflow-hidden rounded-[2rem] bg-ink-3 sm:aspect-[16/10] md:aspect-[21/9]">
            <AnimatePresence initial={false}>
              <motion.div
                key={current}
                className="absolute inset-0"
                initial={{ clipPath: "inset(0 0 0 100%)" }}
                animate={{ clipPath: "inset(0 0 0 0%)" }}
                exit={{ opacity: 0.6 }}
                transition={{ duration: 1.1, ease: [0.76, 0, 0.24, 1] }}
              >
                <Image
                  src={item.src}
                  alt={item.alt}
                  fill
                  sizes="(max-width: 1280px) 100vw, 1280px"
                  quality={85}
                  className={`kenburns kenburns-${(current % 4) + 1} object-cover`}
                  style={{ ["--kb-duration" as string]: "7s" }}
                />
              </motion.div>
            </AnimatePresence>

            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
            <div className="vignette" />

            {/* Légende */}
            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-6 p-6 md:p-12">
              <AnimatePresence mode="wait">
                <motion.div
                  key={current}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -15 }}
                  transition={{ duration: 0.7, ease: EASE }}
                >
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-primary-light">
                    {String(current + 1).padStart(2, "0")} / {String(parcoursImages.length).padStart(2, "0")}
                  </span>
                  <h3 className="mt-3 text-3xl font-bold tracking-[-0.03em] md:text-5xl">{item.title}</h3>
                  <p className="mt-2 max-w-lg text-sm text-white/70 md:text-lg">{item.description}</p>
                </motion.div>
              </AnimatePresence>

              <div className="hidden gap-3 md:flex">
                <button
                  onClick={prev}
                  className="glass flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-2xl transition-all hover:bg-white hover:text-ink"
                  aria-label="Précédent"
                >
                  ‹
                </button>
                <button
                  onClick={next}
                  className="glass flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-2xl transition-all hover:bg-white hover:text-ink"
                  aria-label="Suivant"
                >
                  ›
                </button>
              </div>
            </div>

            {/* Barre de progression */}
            <div className="absolute inset-x-0 top-0 h-1 bg-white/10">
              {inView && (
                <motion.div
                  key={`${current}-${isHovered}`}
                  initial={{ width: "0%" }}
                  animate={{ width: isHovered ? "0%" : "100%" }}
                  transition={{ duration: isHovered ? 0.2 : DURATION / 1000, ease: "linear" }}
                  className="h-full bg-gradient-to-r from-primary-light to-accent"
                />
              )}
            </div>
          </div>
        </motion.div>

        {/* Pellicule */}
        <div
          ref={stripRef}
          className="no-scrollbar mt-6 flex gap-3 overflow-x-auto py-3"
          style={{ maskImage: "linear-gradient(90deg, transparent, black 8%, black 92%, transparent)" }}
        >
          {parcoursImages.map((slide, i) => (
            <button
              key={slide.src}
              onClick={() => setCurrent(i)}
              className={`relative h-20 w-32 flex-shrink-0 cursor-pointer overflow-hidden rounded-xl transition-all duration-500 md:h-24 md:w-40 ${
                i === current ? "scale-105 ring-2 ring-primary-light ring-offset-2 ring-offset-ink" : "opacity-40 hover:opacity-80"
              }`}
              aria-label={`Image ${i + 1} : ${slide.title}`}
              aria-current={i === current}
            >
              <Image src={slide.src} alt="" fill sizes="160px" quality={50} className="object-cover" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

const images = parcoursImages.map((item) => item.src);

// Affiché à la place de la scène 3D quand elle échoue : on passe au diaporama
function Failed({ onFail }: { onFail: () => void }) {
  useEffect(onFail, [onFail]);
  return null;
}

// Version 3D : le visiteur descend une spirale de photos en défilant.
function ParcoursHelix({ onFail }: { onFail: () => void }) {
  const ref = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState(0);
  const lite = useMediaQuery("(max-width: 1023px)");
  const calm = useMediaQuery("(prefers-reduced-motion: reduce)");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);
  const sources = useMemo(() => images.map((src) => `/images/parcours/${src.split("/").pop()!.replace(/\.\w+$/, "")}-${lite ? 750 : 1200}.webp`), [lite]);

  // Photos et scène 3D sont prêtes bien avant l'arrivée sur la section
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        loadHelix().catch(() => {});
        for (const src of sources) {
          const photo = new window.Image();
          photo.crossOrigin = "anonymous";
          photo.src = src;
        }
      },
      { rootMargin: "400% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [sources]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setCurrent(Math.min(parcoursImages.length - 1, Math.max(0, Math.round(p * (parcoursImages.length - 1)))));
  });

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el) return;
    const index = Math.min(parcoursImages.length - 1, Math.max(0, i));
    const start = el.getBoundingClientRect().top + window.scrollY;
    const target = start + ((el.offsetHeight - window.innerHeight) * index) / (parcoursImages.length - 1);
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(target, { duration: 1.2 });
    else window.scrollTo({ top: target, behavior: "smooth" });
  };

  const item = parcoursImages[current];

  return (
    <section ref={ref} className="relative bg-ink text-white" style={{ height: `${parcoursImages.length * 42 + 100}vh` }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_65%_50%,rgba(22,163,74,0.2),transparent_60%)]" />
        <Stage className="absolute inset-0" fallback={<Failed onFail={onFail} />}>{(visible) => <Helix images={sources} progress={scrollYProgress} active={visible} lite={lite} calm={calm} onLost={onFail} />}</Stage>
        <div className="film-grain" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink via-transparent to-ink lg:bg-gradient-to-r lg:from-ink lg:via-ink/25 lg:to-transparent" />

        <div className="pointer-events-none relative mx-auto flex h-full max-w-7xl flex-col justify-between px-6 pb-44 pt-24 md:pb-28 lg:pb-28 lg:pt-32">
          <div className="max-w-md">
            <span className="eyebrow mb-4 text-primary-light">Notre Parcours</span>
            <SplitText
              text="Le chemin de la réussite"
              highlight={["réussite"]}
              className="text-3xl font-bold leading-[1.02] tracking-[-0.035em] sm:text-4xl lg:text-6xl"
            />
            <p className="mt-4 hidden text-lg text-white/60 lg:block">
              Revivez les moments forts de FINAB la solution à travers notre parcours en images
            </p>
          </div>

          <div className="flex items-end justify-between gap-6">
            <AnimatePresence mode="wait">
              <motion.div
                key={current}
                initial={{ opacity: 0, y: 30, filter: "blur(10px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -18, filter: "blur(10px)" }}
                transition={{ duration: 0.4, ease: EASE }}
                className="max-w-lg"
              >
                <span className="text-xs font-semibold uppercase tracking-[0.3em] text-primary-light">
                  {String(current + 1).padStart(2, "0")} / {String(parcoursImages.length).padStart(2, "0")}
                </span>
                <h3 className="mt-3 text-3xl font-bold tracking-[-0.03em] md:text-5xl">{item.title}</h3>
                <p className="mt-2 max-w-sm text-sm text-white/70 md:text-lg">{item.description}</p>
              </motion.div>
            </AnimatePresence>
            <div className="pointer-events-auto hidden gap-3 md:flex">
              <button
                onClick={() => goTo(current - 1)}
                className="glass flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-2xl transition-all hover:bg-white hover:text-ink"
                aria-label="Précédent"
              >
                ‹
              </button>
              <button
                onClick={() => goTo(current + 1)}
                className="glass flex h-14 w-14 cursor-pointer items-center justify-center rounded-full text-2xl transition-all hover:bg-white hover:text-ink"
                aria-label="Suivant"
              >
                ›
              </button>
            </div>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10">
          <motion.div className="h-full bg-gradient-to-r from-primary-light via-primary to-accent" style={{ width: bar }} />
        </div>
      </div>
    </section>
  );
}

let webgl: boolean | null = null;

export default function ParcoursSection() {
  const [supported, setSupported] = useState(true);
  useEffect(() => {
    webgl ??= hasWebGL();
    setSupported(webgl);
  }, []);
  const fail = useCallback(() => setSupported(false), []);
  return !supported ? <ParcoursSlider /> : <ParcoursHelix onFail={fail} />;
}
