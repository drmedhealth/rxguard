"use client";

import type { Severity } from "@/domain/schemas";
import { type SceneSettings } from "@/lib/three/useSceneSettings";
import { Html, OrbitControls, PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { type RefObject, useMemo, useState } from "react";
import { Quaternion, Vector3 } from "three";
import type { GraphEdge, GraphNode } from "../lib/graphLayout";
import { SEVERITY_LABEL } from "../lib/severity";

interface SceneProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  settings: SceneSettings;
  /** DOM overlay that owns the HTML labels, so they unmount cleanly with the canvas. */
  portal: RefObject<HTMLElement>;
}

const UP = new Vector3(0, 1, 0);
/** Above this many medications, labels appear only on hover or selection. */
export const CROWDED_NODES = 8;

function Edge({
  edge,
  active,
  dimmed,
  color,
  high,
  onHover,
  onSelect,
}: {
  edge: GraphEdge;
  active: boolean;
  dimmed: boolean;
  color: string;
  high: boolean;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}) {
  const { midpoint, length, quaternion } = useMemo(() => {
    const from = new Vector3(...edge.from);
    const to = new Vector3(...edge.to);
    const dir = to.clone().sub(from);
    return {
      midpoint: from.clone().add(to).multiplyScalar(0.5),
      length: dir.length(),
      quaternion: new Quaternion().setFromUnitVectors(UP, dir.normalize()),
    };
  }, [edge.from, edge.to]);
  const radius =
    (edge.severity === "major" ? 0.06 : edge.severity === "moderate" ? 0.045 : 0.03) *
    (active ? 1.8 : 1);

  return (
    <group position={midpoint} quaternion={quaternion}>
      <mesh>
        <cylinderGeometry args={[radius, radius, length, high ? 12 : 6]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={active ? 2.2 : 1.1}
          transparent
          opacity={dimmed ? 0.18 : 1}
          toneMapped={false}
        />
      </mesh>
      {/* Wider invisible hit area makes thin edges easy to hover and click. */}
      <mesh
        visible={false}
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(edge.key);
        }}
        onPointerOut={() => onHover(null)}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(edge.key);
        }}
      >
        <cylinderGeometry args={[0.22, 0.22, length, 6]} />
      </mesh>
    </group>
  );
}

function Node({
  node,
  color,
  labelColor,
  active,
  showLabel,
  high,
  onHover,
  portal,
}: {
  node: GraphNode;
  color: string;
  labelColor: string;
  active: boolean;
  /** Crowded graphs show labels only for the hovered or selected nodes. */
  showLabel: boolean;
  high: boolean;
  onHover: (id: string | null) => void;
  portal: RefObject<HTMLElement>;
}) {
  return (
    <group position={node.position}>
      <mesh
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(node.id);
        }}
        onPointerOut={() => onHover(null)}
        scale={active ? 1.18 : 1}
      >
        <sphereGeometry args={[0.34, high ? 32 : 14, high ? 32 : 14]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={active ? 1.4 : 0.55}
          roughness={0.25}
          toneMapped={false}
        />
      </mesh>
      {showLabel ? (
        <Html
          portal={portal}
          center
          // Labels sit above nodes in the upper half and below in the lower half, so
          // neighbouring labels on the ring do not overlap.
          position={[0, node.position[1] >= 0 ? 0.62 : -0.62, 0]}
          zIndexRange={active ? [20, 11] : [10, 0]}
          style={{ pointerEvents: "none" }}
        >
          <span
            style={{ color: labelColor }}
            title={node.label}
            className="bg-surface-solid/90 border-line block max-w-[9rem] truncate rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap shadow-sm"
          >
            {node.label}
          </span>
        </Html>
      ) : null}
    </group>
  );
}

/** Interactive 3D network: medications are nodes, interactions are severity-coloured edges. */
export default function InteractionGraphScene({
  portal,
  nodes,
  edges,
  selected,
  onSelect,
  settings,
}: SceneProps) {
  const [hoverEdge, setHoverEdge] = useState<string | null>(null);
  const [hoverNode, setHoverNode] = useState<string | null>(null);
  const high = settings.quality === "high";
  const { palette } = settings;
  const focusKey = hoverEdge ?? selected;
  const focusEdge = edges.find((e) => e.key === focusKey) ?? null;
  const touching = (edge: GraphEdge, nodeId: string) => edge.key.split("::").includes(nodeId);
  const severityColor = (s: Severity) => palette.severity[s];
  const crowded = nodes.length > CROWDED_NODES;

  return (
    <Canvas
      dpr={settings.dpr}
      camera={{ position: [0, 0, 8.4], fov: 45 }}
      gl={{ antialias: high, alpha: true }}
      frameloop={settings.reducedMotion ? "demand" : "always"}
      onPointerMissed={() => onSelect(null)}
    >
      <PerformanceMonitor onDecline={settings.onDecline} />
      <ambientLight intensity={settings.palette.ambient + 0.2} />
      <directionalLight position={[3, 5, 6]} intensity={settings.palette.key} />
      <group>
        {edges.map((edge) => {
          const active = edge.key === focusKey || (hoverNode !== null && touching(edge, hoverNode));
          const dimmed = (focusKey !== null || hoverNode !== null) && !active;
          return (
            <Edge
              key={edge.key}
              edge={edge}
              active={active}
              dimmed={dimmed}
              color={severityColor(edge.severity)}
              high={high}
              onHover={setHoverEdge}
              onSelect={onSelect}
            />
          );
        })}
        {nodes.map((node) => {
          const active =
            hoverNode === node.id || (focusEdge !== null && touching(focusEdge, node.id));
          return (
            <Node
              key={node.id}
              node={node}
              color={node.worst ? severityColor(node.worst) : palette.node}
              labelColor={palette.label}
              active={active}
              showLabel={!crowded || active}
              high={high}
              onHover={setHoverNode}
              portal={portal}
            />
          );
        })}
        {focusEdge ? (
          <Html
            portal={portal}
            center
            position={[
              (focusEdge.from[0] + focusEdge.to[0]) / 2,
              (focusEdge.from[1] + focusEdge.to[1]) / 2 + 0.45,
              (focusEdge.from[2] + focusEdge.to[2]) / 2,
            ]}
            style={{ pointerEvents: "none" }}
          >
            <div className="bg-surface-solid border-line text-fg w-56 rounded-xl border p-3 text-xs shadow-lg">
              <p className="font-semibold" style={{ color: severityColor(focusEdge.severity) }}>
                {SEVERITY_LABEL[focusEdge.severity]} interaction
              </p>
              <p className="mt-1">{focusEdge.title}</p>
              <p className="text-muted mt-1">Click the edge to open details.</p>
            </div>
          </Html>
        ) : null}
      </group>
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate={!settings.reducedMotion && focusKey === null && hoverNode === null}
        autoRotateSpeed={0.6}
        minPolarAngle={Math.PI / 3}
        maxPolarAngle={(Math.PI * 2) / 3}
      />
      {high ? (
        <EffectComposer multisampling={0}>
          <Bloom
            intensity={palette.bloom}
            luminanceThreshold={0.4}
            luminanceSmoothing={0.3}
            mipmapBlur
          />
        </EffectComposer>
      ) : null}
    </Canvas>
  );
}
