"use client";

import { useRef, useState } from "react";
import dynamic from "next/dynamic";
import { motion, useMotionValueEvent, useScroll, useTransform } from "framer-motion";
import AnimatedCounter from "@/components/ui/AnimatedCounter";
import Stage from "@/components/three/Stage";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { stats, productsCanada, productsAfrica } from "@/data/content";

const Monument = dynamic(() => import("@/components/three/Monument"), { ssr: false });

const services = [...productsCanada, ...productsAfrica].map((p) => p.title);

function MarqueeRow({ reverse = false, outline = false }: { reverse?: boolean; outline?: boolean }) {
  const items = [...services, ...services];
  return (
    <div className="flex overflow-hidden" aria-hidden="true">
      <div className={`marquee ${reverse ? "marquee-reverse" : ""}`} style={{ ["--marquee-duration" as string]: "60s" }}>
        {items.map((title, i) => (
          <span key={i} className="flex items-center whitespace-nowrap">
            <span
              className={`px-6 text-5xl font-bold tracking-[-0.04em] md:text-7xl ${
                outline ? "text-outline" : "display-italic font-normal text-white/90"
              }`}
            >
              {title}
            </span>
            <span className={`text-3xl ${i % 2 ? "text-accent-light" : "text-primary-light"}`}>✦</span>
          </span>
        ))}
      </div>
    </div>
  );
}

// Les chiffres clés : le logo FINAB se construit en 3D, une barre par chiffre, puis la flèche.
export default function StatsSection() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const lite = useMediaQuery("(max-width: 1023px)");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const bar = useTransform(scrollYProgress, [0, 1], ["0%", "100%"]);

  useMotionValueEvent(scrollYProgress, "change", (p) => {
    setActive(p > 0.92 ? stats.length : Math.min(stats.length - 1, Math.max(0, Math.round(p / 0.24))));
  });

  return (
    <section className="relative bg-ink text-white" aria-label="FINAB en chiffres">
      <div ref={ref} className={`relative ${reduced ? "" : "h-[420vh]"}`}>
        <div className={`${reduced ? "py-28" : "sticky top-0 h-[100svh]"} overflow-hidden`}>
          {!reduced && (
            <Stage
              className="absolute inset-0"
              fallback={<div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_60%,rgba(22,163,74,0.3),transparent_60%)]" />}
            >
              {(visible) => <Monument progress={scrollYProgress} active={visible} lite={lite} />}
            </Stage>
          )}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-ink to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-ink via-ink/60 to-transparent lg:hidden" />
          <div className="film-grain" />

          <div className="pointer-events-none relative mx-auto flex h-full max-w-7xl flex-col justify-end px-6 pb-48 pt-28 lg:justify-center lg:pb-0 short:pb-16 short:pt-20">
            <p className="eyebrow mb-6 text-primary-light lg:mb-10">FINAB en chiffres</p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-4 lg:block lg:max-w-xl lg:space-y-2">
              {stats.map((stat, i) => {
                const on = reduced || active === i || active === stats.length;
                return (
                  <div
                    key={stat.label}
                    className={`origin-left transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      on ? "opacity-100" : "opacity-25 lg:scale-[0.62]"
                    } ${active === stats.length ? "lg:scale-[0.8]" : ""}`}
                  >
                    <AnimatedCounter
                      value={stat.value}
                      label={stat.label}
                      valueClassName="whitespace-nowrap font-display text-5xl font-semibold leading-none tracking-tight sm:text-7xl lg:text-[7.5rem] short:text-[4.5rem]"
                      labelClassName="mt-1 text-[11px] uppercase tracking-[0.2em] text-white/70 lg:mt-2 lg:text-base lg:tracking-[0.25em]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {!reduced && (
            <div className="absolute inset-x-6 bottom-10 mx-auto h-px max-w-7xl overflow-hidden bg-white/15 max-md:bottom-44">
              <motion.div className="h-full bg-gradient-to-r from-primary-light to-accent" style={{ width: bar }} />
            </div>
          )}
        </div>
      </div>

      <div className="relative space-y-4 overflow-hidden pb-24 pt-10 md:pb-32">
        <MarqueeRow />
        <MarqueeRow reverse outline />
      </div>
    </section>
  );
}
