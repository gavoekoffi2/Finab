"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, MeshReflectorMaterial, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { MotionValue } from "framer-motion";

/* Le logo FINAB en 3D : trois barres de croissance puis la flèche rouge, une par chiffre clé. */

const bars = [
  { x: -1.35, h: 1.35 },
  { x: -0.1, h: 2.1 },
  { x: 1.15, h: 2.95 },
];

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Points de vue : un par chiffre, puis la vue d'ensemble
const shots = [
  { p: 0, pos: [-3.9, 0.7, 3.5], look: [-1.2, 0.75, 0] },
  { p: 0.24, pos: [-1.6, 2.7, 4.2], look: [-0.1, 1.05, 0] },
  { p: 0.48, pos: [3.6, 1.3, 4.1], look: [0.9, 1.5, 0] },
  { p: 0.74, pos: [3.1, 3.7, 5.4], look: [0.6, 1.75, 0] },
  { p: 1, pos: [0.15, 1.9, 8.4], look: [0.15, 1.42, 0] },
].map((s) => ({ p: s.p, pos: new THREE.Vector3(...(s.pos as [number, number, number])), look: new THREE.Vector3(...(s.look as [number, number, number])) }));

function CameraRig({ progress }: { progress: MotionValue<number> }) {
  const look = useRef(shots[0].look.clone());
  const pos = useRef(new THREE.Vector3());
  const aim = useRef(new THREE.Vector3());
  useFrame(({ camera, pointer, size, clock }, delta) => {
    const p = progress.get();
    let i = 0;
    while (i < shots.length - 2 && p > shots[i + 1].p) i++;
    const f = smooth(shots[i].p, shots[i + 1].p, p);
    pos.current.lerpVectors(shots[i].pos, shots[i + 1].pos, f);
    aim.current.lerpVectors(shots[i].look, shots[i + 1].look, f);
    const portrait = size.width < size.height * 0.9;
    // En portrait, on recule pour garder la sculpture entière
    if (portrait) pos.current.sub(aim.current).multiplyScalar(1.45 + p * 0.5).add(aim.current);
    pos.current.x += pointer.x * 0.35 + Math.sin(clock.elapsedTime * 0.25) * 0.12;
    pos.current.y += pointer.y * 0.18;
    const k = 1 - Math.pow(0.004, delta);
    camera.position.lerp(pos.current, k);
    look.current.lerp(aim.current, k);
    camera.lookAt(look.current);
    // Décale la sculpture à droite du texte sur grand écran, vers le haut sur mobile
    const cam = camera as THREE.PerspectiveCamera;
    if (portrait) cam.setViewOffset(size.width, size.height, 0, size.height * 0.16, size.width, size.height);
    else cam.setViewOffset(size.width, size.height, -size.width * 0.17, 0, size.width, size.height);
  });
  return null;
}

function Bar({ x, h, index, progress }: { x: number; h: number; index: number; progress: MotionValue<number> }) {
  const group = useRef<THREE.Group>(null);
  const light = useRef<THREE.MeshPhysicalMaterial>(null);
  useFrame(({ clock }) => {
    const p = progress.get();
    const start = index * 0.24 - 0.12;
    const grow = Math.max(0.04, smooth(start, start + 0.17, p));
    if (group.current) group.current.scale.y = grow;
    const focus = Math.max(0, 1 - Math.abs(p - index * 0.24) * 6);
    if (light.current) light.current.emissiveIntensity = 0.3 + focus * 0.45 + Math.sin(clock.elapsedTime * 1.6 + index) * 0.03;
  });
  return (
    <group ref={group} position={[x, 0, 0]}>
      <RoundedBox args={[0.92, h, 0.92]} radius={0.09} smoothness={5} position={[0, h / 2, 0]}>
        <meshPhysicalMaterial
          ref={light}
          color="#0a6b31"
          emissive="#0a7a37"
          emissiveIntensity={0.2}
          metalness={0.78}
          roughness={0.2}
          clearcoat={1}
          clearcoatRoughness={0.04}
          iridescence={0.35}
          envMapIntensity={1.9}
        />
      </RoundedBox>
    </group>
  );
}

const arrowLine: [number, number][] = [
  [-2.75, 0.35],
  [-1.3, 1.42],
  [-0.25, 0.78],
  [2.15, 3.18],
];

function buildArrow() {
  const w = 0.17;
  const pts = arrowLine.map(([x, y]) => new THREE.Vector2(x, y));
  const left: THREE.Vector2[] = [];
  const right: THREE.Vector2[] = [];
  pts.forEach((p, i) => {
    const before = i > 0 ? p.clone().sub(pts[i - 1]).normalize() : null;
    const after = i < pts.length - 1 ? pts[i + 1].clone().sub(p).normalize() : null;
    const dir = before && after ? before.clone().add(after).normalize() : (before ?? after)!;
    const normal = new THREE.Vector2(-dir.y, dir.x);
    const ref = after ?? before!;
    const miter = w / Math.max(0.35, normal.dot(new THREE.Vector2(-ref.y, ref.x)));
    left.push(p.clone().addScaledVector(normal, miter));
    right.push(p.clone().addScaledVector(normal, -miter));
  });
  // Pointe
  const end = pts[pts.length - 1];
  const dir = end.clone().sub(pts[pts.length - 2]).normalize();
  const n = new THREE.Vector2(-dir.y, dir.x);
  const head = [end.clone().addScaledVector(n, 0.46), end.clone().addScaledVector(dir, 0.82), end.clone().addScaledVector(n, -0.46)];
  const shape = new THREE.Shape([...left, ...head, ...right.reverse()]);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5 });
  geometry.translate(0, 0, 0.62);
  return geometry;
}

function Arrow({ progress }: { progress: MotionValue<number> }) {
  const geometry = useMemo(() => buildArrow(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(-1, 0, 0), -3), []);
  const planes = useRef([plane]);
  const spark = useRef<THREE.Group>(null);
  useEffect(() => () => geometry.dispose(), [geometry]);

  useFrame(({ clock }) => {
    const reveal = smooth(0.58, 0.8, progress.get());
    const x = -3 + reveal * 6.3;
    planes.current[0].constant = x;
    if (spark.current) {
      let i = 0;
      while (i < arrowLine.length - 2 && x > arrowLine[i + 1][0]) i++;
      const [ax, ay] = arrowLine[i];
      const [bx, by] = arrowLine[i + 1];
      spark.current.position.set(x, ay + ((x - ax) / (bx - ax)) * (by - ay), 0.75);
      spark.current.visible = reveal > 0.02 && reveal < 0.985;
      spark.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 30) * 0.15);
    }
  });

  return (
    <>
      <mesh geometry={geometry}>
        <meshPhysicalMaterial
          color="#dc2626"
          emissive="#991b1b"
          emissiveIntensity={0.35}
          metalness={0.6}
          roughness={0.2}
          clearcoat={1}
          envMapIntensity={1.8}
          clippingPlanes={[plane]}
          side={THREE.DoubleSide}
        />
      </mesh>
      <group ref={spark} visible={false}>
        <mesh>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#fff1f1" toneMapped={false} />
        </mesh>
        <pointLight color="#ff5a5a" intensity={9} distance={4} />
      </group>
    </>
  );
}

const dustVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float life = fract(aSeed + uTime * (0.03 + aSeed * 0.05));
    p.y = life * 5.5;
    p.x += sin(uTime * 0.4 + aSeed * 40.0) * 0.25;
    vAlpha = sin(life * 3.14159);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (1.5 + aSeed * 3.5) * uPixelRatio * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const dustFragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(0.53, 0.94, 0.67, smoothstep(0.5, 0.0, d) * vAlpha * 0.75);
  }
`;

function Dust({ count }: { count: number }) {
  const { gl } = useThree();
  const ref = useRef<THREE.Points>(null);
  const geometry = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = (n: number) => {
        const v = Math.sin((i + 1) * n) * 43758.5453;
        return v - Math.floor(v);
      };
      pos.set([(r(12.98) - 0.5) * 13, 0, (r(78.23) - 0.5) * 9 - 0.5], i * 3);
      seeds[i] = r(37.71);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    return g;
  }, [count]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) } }), [gl]);
  useFrame((_, delta) => {
    const m = ref.current?.material as THREE.ShaderMaterial | undefined;
    if (m) m.uniforms.uTime.value += Math.min(delta, 0.05);
  });
  return (
    <points ref={ref} geometry={geometry} frustumCulled={false}>
      <shaderMaterial uniforms={uniforms} vertexShader={dustVertex} fragmentShader={dustFragment} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function Floor({ reflective }: { reflective: boolean }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]}>
      <circleGeometry args={[14, 64]} />
      {reflective ? (
        <MeshReflectorMaterial
          resolution={512}
          mirror={0.55}
          mixBlur={6}
          mixStrength={14}
          blur={[260, 80]}
          depthScale={1}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.3}
          roughness={0.85}
          metalness={0.55}
          color="#07150d"
        />
      ) : (
        <meshStandardMaterial color="#07150d" roughness={0.5} metalness={0.6} />
      )}
    </mesh>
  );
}

export default function Monument({ progress, active, lite }: { progress: MotionValue<number>; active: boolean; lite: boolean }) {
  return (
    <Canvas
      dpr={[1, lite ? 1.5 : 1.75]}
      camera={{ position: [-3.9, 0.7, 3.5], fov: 38 }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      frameloop={active ? "always" : "never"}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
      }}
    >
      <color attach="background" args={["#050d09"]} />
      <fog attach="fog" args={["#050d09", 8, 17]} />
      <ambientLight intensity={0.35} />
      <spotLight position={[5, 8, 5]} angle={0.4} penumbra={1} intensity={90} color="#eafff1" />
      <pointLight position={[-5, 3, -3]} intensity={45} color="#22c55e" />
      <pointLight position={[6, 3, -6]} intensity={14} color="#3b82f6" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={3.5} position={[0, 5, 4]} scale={[8, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={2.2} position={[-6, 2, 1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color="#86efac" />
        {[-3, -1, 1, 3].map((x) => (
          <Lightformer key={x} form="rect" intensity={4} position={[x, 3, 7]} scale={[0.25, 6, 1]} color="#ffffff" />
        ))}
        <Lightformer form="ring" intensity={3} position={[2, 6, -4]} scale={3} color="#dcfce7" />
        <Lightformer form="rect" intensity={1.8} position={[6, 2, 0]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#bfdbfe" />
      </Environment>
      {bars.map((bar, i) => (
        <Bar key={bar.x} {...bar} index={i} progress={progress} />
      ))}
      <Arrow progress={progress} />
      {/* Socle lumineux */}
      {[3.15, 3.3, 4.6].map((r, i) => (
        <mesh key={r} position={[-0.1, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[r, r + (i === 0 ? 0.035 : 0.012), 128]} />
          <meshBasicMaterial color={i === 1 ? "#ef4444" : "#4ade80"} transparent opacity={i === 0 ? 0.75 : 0.35} toneMapped={false} />
        </mesh>
      ))}
      <Dust count={lite ? 120 : 320} />
      <Floor reflective={!lite} />
      <CameraRig progress={progress} />
    </Canvas>
  );
}
