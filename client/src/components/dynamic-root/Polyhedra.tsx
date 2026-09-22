import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";

export type LatticeVertex = [number, number, number];

export function buildLatticePreviewVertices(weaveSequence: number[], gridWidth = 10, depthScale = 2.5): LatticeVertex[] {
  return weaveSequence.map((value, index) => [index % gridWidth, Math.floor(index / gridWidth), -(value * depthScale)]);
}

function InvertedPyramidLattice({ weaveSequence, gridWidth = 10, depthScale = 2.5 }: { weaveSequence: number[]; gridWidth?: number; depthScale?: number }) {
  const vertices = useMemo(() => buildLatticePreviewVertices(weaveSequence, gridWidth, depthScale), [weaveSequence, gridWidth, depthScale]);
  return <group>{vertices.map((vertex, index) => <mesh key={index} position={vertex}><octahedronGeometry args={[0.5, 0]} /><meshStandardMaterial color={vertex[2] < -10 ? "red" : "cyan"} wireframe /></mesh>)}</group>;
}

export function PolyhedraEngine({ sequence }: { sequence: number[] }) {
  return <div style={{ height: "100vh", width: "100vw", backgroundColor: "#0a0a0a" }}><Canvas camera={{ position: [5, 5, 15], fov: 60 }}><ambientLight intensity={0.5} /><directionalLight position={[10, 10, 5]} intensity={1} /><InvertedPyramidLattice weaveSequence={sequence} /></Canvas></div>;
}
