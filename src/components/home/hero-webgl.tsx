"use client";

import { Float, RoundedBox } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { useRef, useState, type ReactNode } from "react";
import { MathUtils, type Group, type Mesh } from "three";

interface HeroWebGLProps {
  /** Pause rendering when the hero is offscreen or the tab is hidden. */
  active?: boolean;
  /** Reduce geometry, pixel ratio and motion on small screens. */
  lowPower?: boolean;
  onReady?: () => void;
  onFail?: () => void;
}

/* Shared materials are declared once per scene so objects reuse them. */
const MATERIALS = {
  emerald: { color: "#055ed7", roughness: 0.34, metalness: 0.12 },
  emeraldLight: { color: "#288cff", roughness: 0.4, metalness: 0.08 },
  emeraldDeep: { color: "#0751bf", roughness: 0.55, metalness: 0.08 },
  gold: { color: "#58acff", roughness: 0.24, metalness: 0.68 },
  goldSoft: { color: "#b9dcff", roughness: 0.32, metalness: 0.45 },
  mint: { color: "#dbeafe", roughness: 0.62, metalness: 0.04 },
  cream: { color: "#ffffff", roughness: 0.52, metalness: 0.04 },
  clay: { color: "#358dff", roughness: 0.5, metalness: 0.05 },
  lime: { color: "#8ddfff", roughness: 0.45, metalness: 0.1 },
} as const;

function Rig({ children, lowPower }: { children: ReactNode; lowPower: boolean }) {
  const group = useRef<Group>(null);

  useFrame((state, delta) => {
    const { camera } = state;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const px = lowPower ? 0 : state.pointer.x;
    const py = lowPower ? 0 : state.pointer.y;

    if (group.current) {
      group.current.rotation.y = MathUtils.damp(
        group.current.rotation.y,
        Math.sin(t * 0.22) * 0.1 + px * 0.28,
        2.2,
        dt,
      );
      group.current.rotation.x = MathUtils.damp(
        group.current.rotation.x,
        -0.03 + py * 0.12,
        2,
        dt,
      );
    }

    camera.position.x = MathUtils.damp(camera.position.x, px * 0.34, 2, dt);
    camera.position.y = MathUtils.damp(camera.position.y, 0.35 + py * 0.18, 2, dt);
    camera.lookAt(0, -0.05, 0);
  });

  return <group ref={group}>{children}</group>;
}

function ProductBox({
  position,
  rotation = [0, 0, 0],
  scale = 1,
  body = MATERIALS.cream,
  ribbon = MATERIALS.gold,
  lowPower,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  body?: { readonly color: string; readonly roughness: number; readonly metalness: number };
  ribbon?: { readonly color: string; readonly roughness: number; readonly metalness: number };
  lowPower: boolean;
}) {
  const group = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    if (!group.current) return;
    const target = scale * (hovered ? 1.09 : 1);
    const next = MathUtils.damp(group.current.scale.x, target, 6, Math.min(delta, 0.05));
    group.current.scale.setScalar(next);
  });

  return (
    <group
      ref={group}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <RoundedBox args={[0.78, 0.78, 0.78]} radius={0.06} smoothness={lowPower ? 2 : 3}>
        <meshStandardMaterial {...body} />
      </RoundedBox>
      {/* Ribbon strips */}
      <mesh position={[0, 0, 0.395]}>
        <boxGeometry args={[0.14, 0.79, 0.012]} />
        <meshStandardMaterial {...ribbon} />
      </mesh>
      <mesh position={[0, 0.395, 0]}>
        <boxGeometry args={[0.14, 0.012, 0.79]} />
        <meshStandardMaterial {...ribbon} />
      </mesh>
      <mesh position={[0.2, 0.53, 0]} rotation={[0, 0, 0.35]}>
        <boxGeometry args={[0.1, 0.26, 0.5]} />
        <meshStandardMaterial {...ribbon} />
      </mesh>
    </group>
  );
}

function ShoppingBag({ lowPower }: { lowPower: boolean }) {
  const segments = lowPower ? 22 : 44;
  const group = useRef<Group>(null);
  const [hovered, setHovered] = useState(false);

  useFrame((_, delta) => {
    if (!group.current) return;
    const target = hovered ? 1.045 : 1;
    const next = MathUtils.damp(group.current.scale.x, target, 5, Math.min(delta, 0.05));
    group.current.scale.setScalar(next);
  });

  return (
    <group
      ref={group}
      position={[0, -0.12, 0]}
      rotation={[0, -0.24, 0]}
      onPointerOver={(event) => {
        event.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <RoundedBox args={[1.52, 1.5, 0.92]} radius={0.14} smoothness={lowPower ? 2 : 4}>
        <meshStandardMaterial {...MATERIALS.emerald} />
      </RoundedBox>
      {/* Front panel */}
      <RoundedBox args={[1.16, 0.88, 0.06]} radius={0.06} smoothness={2} position={[0, -0.16, 0.47]}>
        <meshStandardMaterial {...MATERIALS.emeraldLight} />
      </RoundedBox>
      {/* Four raised strokes form the Weitrade mark on the bag. */}
      {[-0.33, -0.11, 0.11, 0.33].map((x, index) => (
        <RoundedBox key={x} args={[0.085, 0.49, 0.055]} radius={0.025}
          smoothness={2} position={[x, -0.16, 0.52]}
          rotation={[0, 0, index % 2 ? -0.51 : 0.51]}>
          <meshStandardMaterial {...MATERIALS.cream} />
        </RoundedBox>
      ))}
      {/* Gold handles */}
      <mesh position={[0, 0.76, 0.22]}>
        <torusGeometry args={[0.4, 0.052, lowPower ? 8 : 14, segments, Math.PI]} />
        <meshStandardMaterial {...MATERIALS.gold} />
      </mesh>
      <mesh position={[0, 0.76, -0.22]}>
        <torusGeometry args={[0.4, 0.052, lowPower ? 8 : 14, segments, Math.PI]} />
        <meshStandardMaterial {...MATERIALS.gold} />
      </mesh>
      {/* Wrapped product peeking out of the bag */}
      <RoundedBox args={[0.62, 0.28, 0.5]} radius={0.06} smoothness={2} position={[-0.16, 0.86, 0.05]} rotation={[0, 0.2, 0.1]}>
        <meshStandardMaterial {...MATERIALS.cream} />
      </RoundedBox>
    </group>
  );
}

function GoldCoin({ lowPower, position }: { lowPower: boolean; position: [number, number, number] }) {
  const mesh = useRef<Mesh>(null);
  useFrame((state, delta) => {
    if (!mesh.current) return;
    mesh.current.rotation.z = MathUtils.damp(
      mesh.current.rotation.z,
      state.clock.elapsedTime * 0.35,
      2,
      Math.min(delta, 0.05),
    );
  });

  return (
    <Float speed={1.1} rotationIntensity={0.25} floatIntensity={0.5}>
      <group position={position} rotation={[Math.PI / 2, 0, 0]}>
        <mesh ref={mesh}>
          <cylinderGeometry args={[0.32, 0.32, 0.09, lowPower ? 24 : 44]} />
          <meshStandardMaterial {...MATERIALS.gold} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.24, 0.024, 8, lowPower ? 20 : 36]} />
          <meshStandardMaterial {...MATERIALS.goldSoft} />
        </mesh>
      </group>
    </Float>
  );
}

function Scene({ lowPower }: { lowPower: boolean }) {
  const ringSegments = lowPower ? 24 : 48;

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 4]} intensity={1.7} color="#ffffff" />
      <directionalLight position={[-5, 2, -2]} intensity={0.8} color="#a1d8ff" />
      <directionalLight position={[0, -3, 3]} intensity={0.35} color="#58acff" />

      <Rig lowPower={lowPower}>
        {/* Display plinth */}
        <mesh position={[0, -1.28, 0]} rotation={[0, 0, 0]}>
          <cylinderGeometry args={[1.85, 1.96, 0.2, ringSegments]} />
          <meshStandardMaterial {...MATERIALS.emeraldDeep} />
        </mesh>
        <mesh position={[0, -1.15, 0]}>
          <cylinderGeometry args={[1.62, 1.7, 0.09, ringSegments]} />
          <meshStandardMaterial {...MATERIALS.mint} />
        </mesh>
        <mesh position={[0, -1.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[1.25, 0.02, 6, ringSegments]} />
          <meshStandardMaterial {...MATERIALS.gold} />
        </mesh>

        <Float speed={0.9} rotationIntensity={0.12} floatIntensity={0.35}>
          <ShoppingBag lowPower={lowPower} />
        </Float>

        <Float speed={1.2} rotationIntensity={0.3} floatIntensity={0.7}>
          <ProductBox
            position={[-1.58, 0.78, -0.35]}
            rotation={[0.12, 0.35, -0.1]}
            scale={0.82}
            lowPower={lowPower}
          />
        </Float>

        <Float speed={1.05} rotationIntensity={0.28} floatIntensity={0.65}>
          <ProductBox
            position={[1.62, -0.46, 0.2]}
            rotation={[-0.06, -0.4, 0.12]}
            scale={0.7}
            body={MATERIALS.clay}
            ribbon={MATERIALS.cream}
            lowPower={lowPower}
          />
        </Float>

        <GoldCoin lowPower={lowPower} position={[1.42, 0.98, 0.12]} />

        {!lowPower ? (
          <>
            <Float speed={1.5} floatIntensity={0.8} rotationIntensity={0.4}>
              <mesh position={[-1.05, -0.62, 0.55]}>
                <sphereGeometry args={[0.15, 24, 24]} />
                <meshStandardMaterial {...MATERIALS.lime} />
              </mesh>
            </Float>
            <Float speed={1.3} floatIntensity={0.7} rotationIntensity={0.5}>
              <mesh position={[-1.78, 1.62, -0.2]} rotation={[0.8, 0.4, 0.2]}>
                <torusGeometry args={[0.2, 0.045, 10, 32]} />
                <meshStandardMaterial {...MATERIALS.goldSoft} />
              </mesh>
            </Float>
          </>
        ) : null}
      </Rig>
    </>
  );
}

/**
 * Premium interactive WebGL hero scene. Procedural geometry only (shopping bag,
 * wrapped packages, gold coin and display plinth) with pointer parallax and
 * hover response. Loaded lazily; rendering pauses when inactive.
 */
export function HeroWebGL({ active = true, lowPower = false, onReady, onFail }: HeroWebGLProps) {
  return (
    <div className="absolute inset-0 [&_canvas]:block [&_canvas]:h-full [&_canvas]:w-full">
      <Canvas
        camera={{ position: [0, 0.35, 5.3], fov: 44 }}
        dpr={lowPower ? [1, 1.25] : [1, 1.6]}
        frameloop={active ? "always" : "never"}
        gl={{
          alpha: true,
          antialias: !lowPower,
          powerPreference: lowPower ? "low-power" : "high-performance",
        }}
        onCreated={({ gl }) => {
          const canvas = gl.domElement;
          canvas.addEventListener(
            "webglcontextlost",
            (event) => {
              event.preventDefault();
              onFail?.();
            },
            false,
          );
          onReady?.();
        }}
      >
        <Scene lowPower={lowPower} />
      </Canvas>
    </div>
  );
}
