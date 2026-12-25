"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";

export function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

class Boundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

interface StageProps {
  /** Reçoit `active` : faux dès que la scène sort de l'écran (rendu mis en pause). */
  children: (active: boolean) => ReactNode;
  fallback?: ReactNode;
  className?: string;
  /** Distance à partir de laquelle la scène est préparée, avant d'être visible. */
  margin?: string;
}

// Scène 3D économe : créée à l'approche de l'écran, en pause hors champ, remplacée par une image fixe sans WebGL.
export default function Stage({ children, fallback = null, className = "", margin = "60% 0px" }: StageProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prepare = new IntersectionObserver(
      ([entry]) => {
        setNear(entry.isIntersecting);
        if (entry.isIntersecting) setSupported((s) => s ?? hasWebGL());
      },
      { rootMargin: margin }
    );
    const show = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    prepare.observe(el);
    show.observe(el);
    return () => {
      prepare.disconnect();
      show.disconnect();
    };
  }, [margin]);

  return (
    <div ref={ref} className={className} aria-hidden="true">
      {supported === false ? fallback : near && supported ? <Boundary fallback={fallback}>{children(visible)}</Boundary> : null}
    </div>
  );
}
