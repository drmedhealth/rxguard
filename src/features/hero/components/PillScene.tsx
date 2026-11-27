"use client";

import { type SceneSettings } from "@/lib/three/useSceneSettings";
import { Float, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useMemo, useRef } from "react";
import type { Group } from "three";

interface PillSpec {
  kind: "capsule" | "tablet";
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
  /** Index into the palette's accent pair for the coloured half. */
  tone: 0 | 1;
}

/** Deterministic pseudo-random sequence so the layout is stable across renders. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makePills(count: number): PillSpec[] {
  const rand = seeded(42);
  return Array.from({ length: count }, (_, i) => ({
    kind: i % 3 === 2 ? "tablet" : "capsule",
    // Mostly to the right of the headline so text stays readable.
    position: [0.9 + rand() * 4.8, (rand() - 0.5) * 5, (rand() - 0.5) * 4 - 1],
    rotation: [rand() * Math.PI, rand() * Math.PI, rand() * Math.PI],
    scale: 0.55 + rand() * 0.55,
    tone: i % 2 === 0 ? 0 : 1,
  }));
}

function Capsule({ color, shell, high }: { color: string; shell: string; high: boolean }) {
  const segments = high ? 32 : 14;
  const r = 0.32;
  const h = 0.9;
  const material = (c: string) =>
    high ? (
      <meshPhysicalMaterial
        color={c}
        roughness={0.18}
        clearcoat={1}
        clearcoatRoughness={0.08}
        metalness={0.05}
      />
    ) : (
      <meshStandardMaterial color={c} roughness={0.3} />
    );
  return (
    <group>
      <mesh position={[0, h / 4, 0]}>
        <cylinderGeometry args={[r, r, h / 2, segments, 1, true]} />
        {material(color)}
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <sphereGeometry args={[r, segments, segments / 2, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {material(color)}
      </mesh>
      <mesh position={[0, -h / 4, 0]}>
        <cylinderGeometry args={[r, r, h / 2, segments, 1, true]} />
        {material(shell)}
      </mesh>
      <mesh position={[0, -h / 2, 0]} rotation={[Math.PI, 0, 0]}>
        <sphereGeometry args={[r, segments, segments / 2, 0, Math.PI * 2, 0, Math.PI / 2]} />
        {material(shell)}
      </mesh>
    </group>
  );
}

function Tablet({ color, high }: { color: string; high: boolean }) {
  return (
    <mesh rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.45, 0.45, 0.18, high ? 40 : 16]} />
      {high ? (
        <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} />
      ) : (
        <meshStandardMaterial color={color} roughness={0.4} />
      )}
    </mesh>
  );
}

function Pills({ settings }: { settings: SceneSettings }) {
  const group = useRef<Group>(null);
  const high = settings.quality === "high";
  const pills = useMemo(() => makePills(high ? 14 : 8), [high]);
  const tones = [settings.palette.accent, settings.palette.accentAlt] as const;

  useFrame((state, delta) => {
    if (!group.current || settings.reducedMotion) return;
    group.current.rotation.y += delta * 0.05;
    // Gentle parallax toward the pointer.
    group.current.rotation.x += (state.pointer.y * 0.12 - group.current.rotation.x) * 0.04;
  });

  return (
    <group ref={group}>
      {pills.map((pill, i) => (
        <Float
          key={i}
          speed={settings.reducedMotion ? 0 : 1 + (i % 4) * 0.35}
          rotationIntensity={settings.reducedMotion ? 0 : 0.9}
          floatIntensity={settings.reducedMotion ? 0 : 1.1}
        >
          <group position={pill.position} rotation={pill.rotation} scale={pill.scale}>
            {pill.kind === "capsule" ? (
              <Capsule color={tones[pill.tone]} shell={settings.palette.capsuleShell} high={high} />
            ) : (
              <Tablet color={settings.palette.capsuleShell} high={high} />
            )}
          </group>
        </Float>
      ))}
    </group>
  );
}

/**
 * Hero scene: floating glossy procedural capsules and tablets, with a bloom glow
 * on high quality (the UI itself stays solid-colour; glow is a 3D-only effect).
 * `active` is false while the hero is scrolled out of view, which stops rendering.
 */
export default function PillScene({
  settings,
  active = true,
}: {
  settings: SceneSettings;
  active?: boolean;
}) {
  return (
    <Canvas
      dpr={settings.dpr}
      camera={{ position: [0, 0, 7], fov: 45 }}
      gl={{
        antialias: settings.quality === "high",
        alpha: true,
        powerPreference: "high-performance",
      }}
      frameloop={!active ? "never" : settings.reducedMotion ? "demand" : "always"}
      aria-hidden="true"
    >
      <PerformanceMonitor onDecline={settings.onDecline} />
      <ambientLight intensity={settings.palette.ambient} />
      <directionalLight position={[4, 6, 5]} intensity={settings.palette.key} />
      <pointLight
        position={[-5, -2, 3]}
        intensity={settings.isDark ? 18 : 8}
        color={settings.palette.accent}
      />
      <Pills settings={settings} />
      {settings.quality === "high" ? (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={settings.palette.bloom}
            luminanceThreshold={0.55}
            luminanceSmoothing={0.25}
            mipmapBlur
          />
        </EffectComposer>
      ) : null}
    </Canvas>
  );
}
