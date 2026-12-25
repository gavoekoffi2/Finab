"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  attribute float aSeed;
  varying float vHeight;
  varying float vFade;
  varying float vSeed;
  void main() {
    vec3 p = position;
    float t = uTime * 0.55;
    float h = sin(p.x * 0.55 + t) * 0.42
            + sin(p.z * 0.85 - t * 1.25 + p.x * 0.22) * 0.34
            + sin((p.x + p.z) * 1.35 + t * 1.7) * 0.13;
    float d = distance(p.xz, uPointer);
    h += exp(-d * d * 0.22) * 0.95 * sin(d * 2.6 - uTime * 3.0);
    p.y += h;
    vHeight = h;
    vSeed = aSeed;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vFade = smoothstep(19.0, 5.0, -mv.z) * smoothstep(0.6, 3.2, -mv.z);
    gl_PointSize = (2.6 + vHeight * 2.2 + step(0.975, aSeed) * 2.6) * uPixelRatio * (7.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform vec3 uLow;
  uniform vec3 uHigh;
  uniform vec3 uRed;
  uniform vec3 uBlue;
  uniform float uOpacity;
  varying float vHeight;
  varying float vFade;
  varying float vSeed;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    vec3 color = mix(uLow, uHigh, smoothstep(-0.7, 0.9, vHeight));
    // Quelques étincelles rouges et bleues : les couleurs du logo
    if (vSeed > 0.985) color = uRed;
    else if (vSeed > 0.975) color = uBlue;
    float a = smoothstep(0.5, 0.05, d) * vFade * (0.5 + smoothstep(-0.5, 0.8, vHeight) * 0.7);
    gl_FragColor = vec4(color, a * uOpacity);
  }
`;

function Sea({ opacity, blue }: { opacity: number; blue: boolean }) {
  const { gl, size } = useThree();
  const target = useRef(new THREE.Vector2(0, -40));
  const dense = size.width > 900;

  const geometry = useMemo(() => {
    const cols = dense ? 190 : 100;
    const rows = dense ? 84 : 56;
    const positions = new Float32Array(cols * rows * 3);
    const seeds = new Float32Array(cols * rows);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        positions.set([(c / (cols - 1) - 0.5) * 26, 0, -(r / (rows - 1)) * 16 + 4], i * 3);
        // Pseudo-aléatoire stable : même rendu à chaque visite
        seeds[i] = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        if (seeds[i] < 0) seeds[i] += 1;
        i++;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    return g;
  }, [dense]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
          uPointer: { value: new THREE.Vector2(0, -40) },
          uLow: { value: new THREE.Color(blue ? "#2563eb" : "#16a34a") },
          uHigh: { value: new THREE.Color(blue ? "#93c5fd" : "#bbf7d0") },
          uRed: { value: new THREE.Color("#ef4444") },
          uBlue: { value: new THREE.Color("#60a5fa") },
          uOpacity: { value: opacity },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [gl, opacity, blue]
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  // Le pointeur soulève la mer de points (même quand le contenu est par-dessus)
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = gl.domElement.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height;
      target.current.set(nx * 15, ny < -0.2 || ny > 1.2 ? -40 : (ny - 0.45) * 8);
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [gl]);

  const points = useRef<THREE.Points>(null);
  useFrame((_, delta) => {
    const m = points.current?.material as THREE.ShaderMaterial | undefined;
    if (!m) return;
    m.uniforms.uTime.value += Math.min(delta, 0.05);
    (m.uniforms.uPointer.value as THREE.Vector2).lerp(target.current, 1 - Math.pow(0.02, delta));
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

// « La mer des possibles » : une étendue de lumière en 3D qui ondule et réagit au pointeur.
export default function WaveField({ active = true, opacity = 0.9, blue = false }: { active?: boolean; opacity?: number; blue?: boolean }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={{ position: [0, 2.3, 6.4], fov: 50 }}
      gl={{ antialias: false, alpha: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "never"}
      onCreated={({ camera }) => camera.lookAt(0, 0.3, -3)}
      style={{ width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <Sea opacity={opacity} blue={blue} />
    </Canvas>
  );
}
