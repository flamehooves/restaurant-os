"use client";

// Device models for the landing page: phone, landscape tablet, TV, laptop, plus
// the milk bottle and storage jars. Bodies are physically based meshes; each
// screen is the real (miniature) Restos UI rendered as DOM and mapped onto the
// glass with drei <Html transform>, so it stays crisp and fully animated.

import { forwardRef, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, RoundedBox } from "@react-three/drei";
import type { MotionValue } from "motion/react";
import { MAT, grainTexture, labelTexture, panelGeometry, slabGeometry } from "./geometry";

type P = MotionValue<number>;
type Vis = (v: number) => boolean;


/**
 * A device screen: the DOM UI at its design pixel size, scaled so that `px[0]`
 * CSS pixels span `w` world units (drei maps 1 px to distanceFactor / 400 units).
 */
export function Screen({ p, w, px, radius, z, show, dark, children }: {
  p: P; w: number; px: [number, number]; radius: number; z: number; show: Vis; dark?: boolean; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // Hide the DOM screen when its device is out of the shot (no React re-render)
  useEffect(() => {
    const apply = (v: number) => {
      const el = ref.current;
      if (el) el.style.visibility = show(v) ? "visible" : "hidden";
    };
    apply(p.get());
    return p.on("change", apply);
  }, [p, show]);
  return (
    <Html ref={ref} transform distanceFactor={(400 * w) / px[0]} position={[0, 0, z]} zIndexRange={[20, 0]} pointerEvents="none">
      <div
        className={`landing relative overflow-hidden select-none ${dark ? "bg-black" : "bg-background"} text-foreground`}
        style={{ width: px[0], height: px[1], borderRadius: radius }}
      >
        {children}
        {/* Glass: a faint sheen across the panel */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(118deg,rgb(255_255_255/0.16)_0%,rgb(255_255_255/0)_38%)]" style={{ borderRadius: radius }} />
      </div>
    </Html>
  );
}

// ─── Phone ───────────────────────────────────────────────────────────────────
// Screen 0.66 × 1.435 units = 230 × 500 px

export const PHONE = { w: 0.74, h: 1.515, d: 0.082 };

export const PhoneModel = forwardRef<THREE.Group, { p: P; show: Vis; children: React.ReactNode } & React.ComponentProps<"group">>(
  function PhoneModel({ p, show, children, ...props }, ref) {
    const { body, glass, frame, front } = useMemo(() => ({
      body: slabGeometry(PHONE.w, PHONE.h, PHONE.d, 0.12, 0.016),
      glass: panelGeometry(0.704, 1.48, 0.105),
      frame: MAT.titanium(),
      front: MAT.glass(),
    }), []);
    const zFront = PHONE.d / 2;
    return (
      <group ref={ref} {...props}>
        <mesh geometry={body} material={frame} />
        <mesh geometry={glass} material={front} position={[0, 0, zFront + 0.0006]} />
        {/* Side buttons: action + volume on the left, power on the right */}
        <RoundedBox args={[0.014, 0.06, 0.028]} radius={0.006} position={[-PHONE.w / 2 - 0.003, 0.42, 0]} material={frame} />
        <RoundedBox args={[0.014, 0.11, 0.028]} radius={0.006} position={[-PHONE.w / 2 - 0.003, 0.29, 0]} material={frame} />
        <RoundedBox args={[0.014, 0.11, 0.028]} radius={0.006} position={[-PHONE.w / 2 - 0.003, 0.15, 0]} material={frame} />
        <RoundedBox args={[0.014, 0.17, 0.028]} radius={0.006} position={[PHONE.w / 2 + 0.003, 0.27, 0]} material={frame} />
        {/* Camera plateau on the back */}
        <RoundedBox args={[0.3, 0.3, 0.02]} radius={0.008} position={[-0.17, 0.53, -zFront - 0.006]} material={front} />
        <Screen p={p} w={0.66} px={[230, 500]} radius={34} z={zFront + 0.002} show={show}>
          <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-[74px] h-[21px] rounded-full bg-black z-10" />
          {children}
        </Screen>
      </group>
    );
  },
);

// ─── Tablet (landscape) ──────────────────────────────────────────────────────
// Screen 2.3 × 1.541 units = 576 × 386 px

export const TabletModel = forwardRef<THREE.Group, { p: P; show: Vis; children: React.ReactNode } & React.ComponentProps<"group">>(
  function TabletModel({ p, show, children, ...props }, ref) {
    const W = 2.46, H = 1.7, D = 0.06;
    const { body, glass, metal, front } = useMemo(() => ({
      body: slabGeometry(W, H, D, 0.15, 0.014),
      glass: panelGeometry(W - 0.03, H - 0.03, 0.135),
      metal: MAT.aluminium(),
      front: MAT.glass(),
    }), []);
    return (
      <group ref={ref} {...props}>
        <mesh geometry={body} material={metal} />
        <mesh geometry={glass} material={front} position={[0, 0, D / 2 + 0.0006]} />
        <RoundedBox args={[0.2, 0.014, 0.024]} radius={0.006} position={[-0.95, H / 2 + 0.003, 0]} material={metal} />
        <RoundedBox args={[0.016, 0.16, 0.024]} radius={0.006} position={[W / 2 + 0.003, 0.55, 0]} material={metal} />
        <RoundedBox args={[0.016, 0.16, 0.024]} radius={0.006} position={[W / 2 + 0.003, 0.35, 0]} material={metal} />
        <mesh position={[-W / 2 + 0.05, 0, D / 2 + 0.002]}>
          <circleGeometry args={[0.012, 16]} />
          <meshStandardMaterial color="#1b2a30" roughness={0.2} metalness={0.4} />
        </mesh>
        <Screen p={p} w={2.3} px={[576, 386]} radius={22} z={D / 2 + 0.002} show={show}>{children}</Screen>
      </group>
    );
  },
);

// ─── TV on a pedestal ────────────────────────────────────────────────────────
// Screen 3.4 × 1.922 units = 644 × 364 px

export const TvModel = forwardRef<THREE.Group, { p: P; show: Vis; children: React.ReactNode } & React.ComponentProps<"group">>(
  function TvModel({ p, show, children, ...props }, ref) {
    const W = 3.47, H = 1.99, D = 0.045;
    const { panel, glass, base, plastic, front, metal } = useMemo(() => ({
      panel: slabGeometry(W, H, D, 0.035, 0.01),
      glass: panelGeometry(W - 0.012, H - 0.012, 0.03),
      base: slabGeometry(1.2, 0.5, 0.035, 0.08, 0.012),
      plastic: MAT.plastic(),
      front: MAT.glass(),
      metal: MAT.aluminium(),
    }), []);
    return (
      <group ref={ref} {...props}>
        <mesh geometry={panel} material={plastic} />
        <mesh geometry={glass} material={front} position={[0, 0, D / 2 + 0.0006]} />
        {/* Electronics housing behind the panel */}
        <RoundedBox args={[2.4, 1.2, 0.1]} radius={0.04} position={[0, -0.12, -D / 2 - 0.05]} material={plastic} />
        {/* Pedestal: neck and foot */}
        <RoundedBox args={[0.16, 0.5, 0.06]} radius={0.02} position={[0, -H / 2 - 0.2, -0.08]} material={metal} />
        <mesh geometry={base} material={metal} rotation-x={-Math.PI / 2} position={[0, -H / 2 - 0.45, -0.05]} />
        <Screen p={p} w={3.4} px={[644, 364]} radius={4} z={D / 2 + 0.002} show={show} dark>{children}</Screen>
      </group>
    );
  },
);

// ─── Laptop ──────────────────────────────────────────────────────────────────
// Screen 2.4 × 1.459 units = 546 × 332 px. Origin at the centre of the base.

export function LaptopModel({ p, show, lid, children, ...props }: { p: P; show: Vis; lid: (v: number) => number; children: React.ReactNode } & React.ComponentProps<"group">) {
  const W = 2.54, DEPTH = 1.76, T = 0.055, LH = 1.62, LD = 0.026;
  const lidRef = useRef<THREE.Group>(null);
  const { base, lidBody, glass, pad, metal, front, keys, keyGeo } = useMemo(() => ({
    base: slabGeometry(W, DEPTH, T, 0.1, 0.012),
    lidBody: slabGeometry(W, LH, LD, 0.07, 0.008),
    glass: panelGeometry(W - 0.02, LH - 0.02, 0.06),
    pad: panelGeometry(1.0, 0.6, 0.05),
    metal: MAT.aluminium(),
    front: MAT.glass(),
    keys: MAT.keys(),
    keyGeo: new THREE.BoxGeometry(0.128, 0.012, 0.122),
  }), []);

  // 13 × 5 key grid as one instanced mesh, spacebar separate
  const keyMesh = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = keyMesh.current; if (!m) return;
    const o = new THREE.Object3D(); let i = 0;
    for (let r = 0; r < 5; r++) for (let c = 0; c < 13; c++) {
      o.position.set((c - 6) * 0.152, 0, (r - 2.5) * 0.146);
      o.updateMatrix(); m.setMatrixAt(i++, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(() => {
    if (lidRef.current) lidRef.current.rotation.x = lid(p.get());
  }, -1);

  return (
    <group {...props}>
      <mesh geometry={base} material={metal} rotation-x={-Math.PI / 2} />
      {/* Keyboard well, keys and trackpad */}
      <mesh rotation-x={-Math.PI / 2} position={[0, T / 2 + 0.001, -0.22]}>
        <planeGeometry args={[2.1, 0.86]} />
        <meshStandardMaterial color="#2b2d2e" roughness={0.7} metalness={0.3} />
      </mesh>
      <instancedMesh ref={keyMesh} args={[keyGeo, keys, 65]} position={[0, T / 2 + 0.006, -0.28]} />
      <mesh geometry={keyGeo} material={keys} position={[0, T / 2 + 0.006, 0.17]} scale={[5.6, 1, 1]} />
      <mesh geometry={pad} rotation-x={-Math.PI / 2} position={[0, T / 2 + 0.0012, 0.55]}>
        <meshPhysicalMaterial color="#5e6163" metalness={0.9} roughness={0.25} clearcoat={0.6} />
      </mesh>
      {/* Lid hinges at the back edge */}
      <group ref={lidRef} position={[0, T / 2, -DEPTH / 2 + 0.03]}>
        <group position={[0, LH / 2, 0]}>
          <mesh geometry={lidBody} material={metal} position={[0, 0, -LD / 2]} />
          <mesh geometry={glass} material={front} position={[0, 0, 0.0008]} />
          <Screen p={p} w={2.4} px={[546, 332]} radius={6} z={0.002} show={show}>
            <div className="h-full pt-1">{children}</div>
          </Screen>
        </group>
      </group>
    </group>
  );
}

// ─── Stock: milk bottle and storage jars ─────────────────────────────────────

/** Milk bottle. `level(v)` is 0..1 of the body. Bottom of the bottle at y = 0. */
export function MilkBottle({ p, level, ...props }: { p: P; level: (v: number) => number } & React.ComponentProps<"group">) {
  const milk = useRef<THREE.Mesh>(null);
  const BODY = 0.74;
  const { bottle, glass, milkMat, label } = useMemo(() => {
    const pts = [
      [0, 0], [0.24, 0], [0.27, 0.015], [0.28, 0.05], [0.28, 0.78], [0.265, 0.86], [0.21, 0.96],
      [0.14, 1.04], [0.118, 1.1], [0.118, 1.2], [0.13, 1.21], [0.13, 1.24],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    return {
      bottle: new THREE.LatheGeometry(pts, 64),
      glass: MAT.clearGlass(),
      milkMat: new THREE.MeshPhysicalMaterial({ color: "#fbfaf4", roughness: 0.38, sheen: 0.6, sheenColor: new THREE.Color("#ffffff") }),
      label: labelTexture("Milk", "FRESH · 1 L"),
    };
  }, []);
  useFrame(() => {
    const l = Math.max(0.02, level(p.get()));
    if (milk.current) { milk.current.scale.y = l; milk.current.position.y = 0.02 + (BODY * l) / 2; }
  }, -1);
  return (
    <group {...props}>
      <mesh ref={milk} material={milkMat}>
        <cylinderGeometry args={[0.264, 0.264, BODY, 48]} />
      </mesh>
      <mesh geometry={bottle} material={glass} renderOrder={2} />
      <mesh position={[0, 0.42, 0]} renderOrder={3}>
        <cylinderGeometry args={[0.283, 0.283, 0.26, 64, 1, true, -0.85, 1.7]} />
        <meshStandardMaterial map={label} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.27, 0]}>
        <cylinderGeometry args={[0.138, 0.138, 0.08, 40]} />
        <meshStandardMaterial color="#1f4a36" roughness={0.45} metalness={0.1} />
      </mesh>
    </group>
  );
}

/** Straight glass storage jar with a lid. Bottom at y = 0. */
export function Jar({ p, level, radius, height, fill, grain, lid, title, sub, ...props }: {
  p: P; level: (v: number) => number; radius: number; height: number; fill: string; grain: number; lid: "steel" | "cork"; title: string; sub: string;
} & React.ComponentProps<"group">) {
  const content = useRef<THREE.Mesh>(null);
  const inner = height - 0.05;
  const { glass, fillMat, label, lidMat } = useMemo(() => {
    const bump = grainTexture();
    return {
      glass: MAT.clearGlass(),
      fillMat: new THREE.MeshStandardMaterial({ color: fill, roughness: 0.95, bumpMap: bump, bumpScale: grain }),
      label: labelTexture(title, sub),
      lidMat: lid === "steel" ? MAT.steel() : new THREE.MeshStandardMaterial({ color: "#b48d62", roughness: 0.92 }),
    };
  }, [fill, grain, lid, title, sub]);
  useFrame(() => {
    const l = Math.max(0.02, level(p.get()));
    if (content.current) { content.current.scale.y = l; content.current.position.y = 0.025 + (inner * l) / 2; }
  }, -1);
  return (
    <group {...props}>
      <mesh ref={content} material={fillMat}>
        <cylinderGeometry args={[radius - 0.016, radius - 0.016, inner, 48]} />
      </mesh>
      <mesh material={glass} position={[0, height / 2, 0]} renderOrder={2}>
        <cylinderGeometry args={[radius, radius, height, 64]} />
      </mesh>
      <mesh position={[0, height * 0.42, 0]} renderOrder={3}>
        <cylinderGeometry args={[radius + 0.003, radius + 0.003, Math.min(0.24, height * 0.38), 64, 1, true, -0.8, 1.6]} />
        <meshStandardMaterial map={label} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      <mesh material={lidMat} position={[0, height + 0.05, 0]}>
        <cylinderGeometry args={[radius + 0.012, radius + 0.012, 0.1, 64]} />
      </mesh>
    </group>
  );
}

/** Paper order ticket that flies from the counter phone to the tea master */
export function Ticket({ p, from, to, range, ticket, ...props }: {
  p: P; from: THREE.Vector3; to: THREE.Vector3; range: [number, number]; ticket: { label: string; number: string; lines: string[] };
} & React.ComponentProps<"group">) {
  const g = useRef<THREE.Group>(null);
  const el = useRef<HTMLDivElement>(null);
  const ctrl = useMemo(() => from.clone().lerp(to, 0.5).add(new THREE.Vector3(0, 1.3, 1.4)), [from, to]);
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(from, ctrl, to), [from, ctrl, to]);
  useFrame(() => {
    const v = p.get();
    const t = THREE.MathUtils.clamp((v - range[0]) / (range[1] - range[0]), 0, 1);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    if (g.current) {
      curve.getPoint(e, g.current.position);
      g.current.rotation.set(0.25 * Math.sin(Math.PI * e), -0.35 + 0.1 * e, 0.12 * Math.sin(Math.PI * e));
      g.current.scale.setScalar(0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, e * 1.15)));
    }
    if (el.current) {
      const on = v > range[0] && v < range[1] + 0.01;
      el.current.style.visibility = on ? "visible" : "hidden";
      el.current.style.opacity = String(Math.min(1, t * 8, (1 - t) * 6 + 0.15));
    }
  }, -1);
  return (
    <group ref={g} {...props}>
      <Html ref={el} transform distanceFactor={(400 * 0.82) / 220} zIndexRange={[20, 0]} pointerEvents="none">
        <div className="landing w-[220px] bg-[#fffdf7] text-charcoal px-4 py-3.5 shadow-[0_18px_40px_-18px_rgb(28_30_27/0.5)] font-mono">
          <div className="flex items-baseline justify-between border-b border-dashed border-charcoal/25 pb-1.5">
            <span className="text-[10px] uppercase tracking-[0.18em] text-charcoal/60">{ticket.label}</span>
            <span className="text-2xl font-semibold tabular-nums">{ticket.number}</span>
          </div>
          <div className="mt-2 space-y-0.5">{ticket.lines.map(l => <p key={l} className="text-[13px]">{l}</p>)}</div>
        </div>
      </Html>
    </group>
  );
}
