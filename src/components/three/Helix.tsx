"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

/* Le chemin : une spirale de photos que l'on descend en défilant. */

interface Shape { radius: number; angle: number; rise: number; width: number; height: number; distance: number }
const WIDE: Shape = { radius: 3.1, angle: 1.09, rise: 1.02, width: 3.3, height: 2.06, distance: 5.9 };
// Écran vertical : spirale plus serrée, pour voir plusieurs photos à la fois
const TALL: Shape = { radius: 1.45, angle: 1.35, rise: 1.02, width: 1.9, height: 1.5, distance: 6.6 };

const vertex = /* glsl */ `
  varying vec2 vUv;
  varying float vDepth;
  void main() {
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uReady;
  uniform float uMapAspect;
  uniform float uPanelAspect;
  uniform float uFocus;
  uniform float uTime;
  varying vec2 vUv;
  varying float vDepth;
  float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    // Cadrage « cover »
    vec2 uv = vUv - 0.5;
    if (uMapAspect > uPanelAspect) uv.x *= uPanelAspect / uMapAspect;
    else uv.y *= uMapAspect / uPanelAspect;
    uv *= mix(0.84, 0.98, uFocus);
    uv += 0.5;
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;
    vec3 photo = texture2D(uMap, uv).rgb;
    float grey = dot(photo, vec3(0.3, 0.59, 0.11));
    vec3 dim = mix(vec3(grey) * vec3(0.55, 0.85, 0.66), photo, 0.6);
    vec3 color = mix(dim, photo, uFocus);
    if (!gl_FrontFacing) color *= 0.6;
    color = mix(vec3(0.04, 0.09, 0.065), color, uReady);
    color = mix(color, vec3(0.02, 0.051, 0.035), smoothstep(7.5, 19.0, vDepth));
    // Coins arrondis et liseré lumineux
    vec2 p = (vUv - 0.5) * vec2(uPanelAspect, 1.0);
    float d = box(p, vec2(uPanelAspect, 1.0) * 0.5, 0.06);
    float aa = fwidth(d);
    float alpha = 1.0 - smoothstep(-aa, aa, d);
    float edge = smoothstep(-0.012, -0.002, d) * (0.25 + uFocus * 0.75);
    color += vec3(0.29, 0.87, 0.5) * edge * (0.7 + 0.3 * sin(uTime * 1.5 + vUv.x * 6.0));
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }
`;

function panelGeometry({ radius, width, height }: Shape) {
  const g = new THREE.PlaneGeometry(width, height, 40, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / radius;
    p.setXYZ(i, Math.sin(a) * radius, p.getY(i), Math.cos(a) * radius);
  }
  g.computeVertexNormals();
  return g;
}

function updatePanel(mesh: THREE.Mesh, distance: number, time: number, delta: number) {
  const { uniforms } = mesh.material as THREE.ShaderMaterial;
  mesh.visible = distance < 5;
  uniforms.uFocus.value = Math.max(0, 1 - distance * 1.05);
  uniforms.uTime.value = time;
  if (uniforms.uMap.value && uniforms.uReady.value < 1) uniforms.uReady.value = Math.min(1, uniforms.uReady.value + delta * 2);
}

function Panel({ src, index, cursor, geometry, shape, near }: { src: string; index: number; cursor: React.RefObject<number>; geometry: THREE.BufferGeometry; shape: Shape; near: boolean }) {
  const aspect = shape.width / shape.height;
  const mesh = useRef<THREE.Mesh>(null);
  const requested = useRef(false);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: null },
          uReady: { value: 0 },
          uMapAspect: { value: 1.6 },
          uPanelAspect: { value: aspect },
          uFocus: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        side: THREE.DoubleSide,
      }),
    [aspect]
  );

  // Chaque photo n'est chargée qu'à l'approche de son étape
  useEffect(() => {
    if (!near || requested.current) return;
    requested.current = true;
    const load = (attempt: number) =>
      new THREE.TextureLoader().load(
        src,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 4;
          const image = texture.image as HTMLImageElement;
          const m = mesh.current?.material as THREE.ShaderMaterial | undefined;
          if (!m) return texture.dispose();
          m.uniforms.uMap.value = texture;
          m.uniforms.uMapAspect.value = image.width / image.height;
        },
        undefined,
        // Connexion instable : on redemande la photo au lieu de laisser un cadre vide
        () => {
          if (mesh.current && attempt < 4) setTimeout(() => load(attempt + 1), 800 * attempt);
        }
      );
    load(1);
  }, [near, src]);

  useEffect(
    () => () => {
      (material.uniforms.uMap.value as THREE.Texture | null)?.dispose();
      material.dispose();
    },
    [material]
  );

  useFrame(({ clock }, delta) => {
    if (mesh.current) updatePanel(mesh.current, Math.abs(cursor.current - index), clock.elapsedTime, delta);
  });

  return <mesh ref={mesh} geometry={geometry} material={material} rotation={[0, index * shape.angle, 0]} position={[0, -index * shape.rise, 0]} renderOrder={index} />;
}

function Spine({ count, shape }: { count: number; shape: Shape }) {
  // Fil de lumière au cœur de la spirale
  const geometry = useMemo(() => {
    const points = Array.from({ length: count * 10 + 40 }, (_, i) => {
      const t = i / 10 - 2;
      return new THREE.Vector3(Math.sin(t * shape.angle + 0.8) * 0.55, -t * shape.rise, Math.cos(t * shape.angle + 0.8) * 0.55);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), count * 24, 0.02, 6, false);
  }, [count, shape]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial color="#22c55e" toneMapped={false} transparent opacity={0.9} />
    </mesh>
  );
}

function Scene({ images, progress, calm }: { images: string[]; progress: MotionValue<number>; calm: boolean }) {
  const { size } = useThree();
  const portrait = size.width < size.height * 0.95;
  const shape = portrait ? TALL : WIDE;
  const geometry = useMemo(() => panelGeometry(shape), [shape]);
  const spiral = useRef<THREE.Group>(null);
  const tilt = useRef<THREE.Group>(null);
  const cursor = useRef(0);
  const [loadedUpTo, setLoadedUpTo] = useState(5);

  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ camera, pointer }, delta) => {
    // Chaque photo marque un court arrêt face à la caméra
    const raw = progress.get() * (images.length - 1);
    const base = Math.floor(raw);
    const f = raw - base;
    const eased = base + (f < 0.5 ? 4 * f * f * f : 1 - Math.pow(-2 * f + 2, 3) / 2);
    cursor.current += (eased - cursor.current) * (1 - Math.pow(0.002, delta));
    if (cursor.current + 4 > loadedUpTo) setLoadedUpTo(Math.ceil(cursor.current) + 6);
    if (spiral.current) {
      spiral.current.rotation.y = -cursor.current * shape.angle;
      spiral.current.position.y = cursor.current * shape.rise;
    }
    if (tilt.current && !calm) {
      const k = 1 - Math.pow(0.03, delta);
      tilt.current.rotation.y += (pointer.x * 0.14 - tilt.current.rotation.y) * k;
      tilt.current.rotation.x += (-pointer.y * 0.07 - tilt.current.rotation.x) * k;
    }
    const cam = camera as THREE.PerspectiveCamera;
    cam.position.z = shape.radius + shape.distance;
    if (portrait) cam.setViewOffset(size.width, size.height, 0, 0, size.width, size.height);
    else cam.setViewOffset(size.width, size.height, -size.width * 0.19, 0, size.width, size.height);
  });

  return (
    <group ref={tilt}>
      <group ref={spiral}>
        {images.map((src, i) => (
          <Panel key={src} src={src} index={i} cursor={cursor} geometry={geometry} shape={shape} near={i <= loadedUpTo} />
        ))}
        <Spine count={images.length} shape={shape} />
      </group>
    </group>
  );
}

// Prévient si la carte graphique abandonne la scène (mémoire insuffisante sur certains téléphones)
function LostGuard({ onLost }: { onLost: () => void }) {
  const canvas = useThree((state) => state.gl.domElement);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const lost = () => {
      timer = setTimeout(onLost, 1500);
    };
    const restored = () => clearTimeout(timer);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    return () => {
      clearTimeout(timer);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
    };
  }, [canvas, onLost]);
  return null;
}

export default function Helix({ images, progress, active, lite, calm, onLost }: { images: string[]; progress: MotionValue<number>; active: boolean; lite: boolean; /** Animations réduites : la spirale ne bouge qu'avec le défilement */ calm: boolean; onLost: () => void }) {
  return (
    <Canvas
      dpr={[1, lite ? 1.5 : 1.75]}
      camera={{ position: [0, 0, 6.4], fov: 42 }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "never"}
      flat
    >
      <LostGuard onLost={onLost} />
      <Scene images={images} progress={progress} calm={calm} />
    </Canvas>
  );
}
