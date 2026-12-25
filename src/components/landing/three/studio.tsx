"use client";

// The 3D studio behind the scroll story. Lazy-loaded (see story.tsx) only on
// desktops that can afford it. Devices stand along one virtual counter; scroll
// trucks the camera from the billing phone to the tea master tablet, the token
// TV, the stock shelf and the owner's laptop. The cursor adds a slight
// perspective shift. Rendering is on demand: a frame is drawn only when the
// scroll value or the cursor changes.

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Html, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { motion, useTransform, type MotionValue } from "motion/react";
import { at } from "../timeline";
import { QRCodeSVG } from "qrcode.react";
import { SCREENS } from "../device-screens";
import { TICKET, type Edition } from "../story-content";
import { Jar, LaptopModel, MilkBottle, PhoneModel, TabletModel, Ticket, TvModel } from "./models";

type P = MotionValue<number>;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// Where each device stands, and where the camera looks from (relative to it)
const SPOT = {
  phone: V(0, 0, 0),
  tablet: V(5.6, 0.1, -0.6),
  tv: V(12.4, 0.45, -1.6),
  stock: V(19.6, -0.3, 0),
  laptop: V(27, -0.55, 0),
};
const SHOTS: { look: THREE.Vector3; dist: number; lift: number; yaw: number }[] = [
  { look: SPOT.phone, dist: 5.6, lift: 0.55, yaw: 0.16 },                     // hero
  { look: SPOT.phone, dist: 4.7, lift: 0.2, yaw: 0.05 },                     // counter
  { look: SPOT.tablet, dist: 7.4, lift: 0.6, yaw: 0.08 },                     // tea master
  { look: SPOT.tv.clone().add(V(0, -0.2, 0)), dist: 9.6, lift: 0.5, yaw: 0.07 }, // TV
  { look: SPOT.stock.clone().add(V(0.6, 0.15, 0)), dist: 7.6, lift: 1.0, yaw: 0.06 }, // stock
  { look: SPOT.laptop.clone().add(V(0, 0.55, 0)), dist: 7.8, lift: 1.5, yaw: 0.1 }, // laptop
];

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Which two shots we are between, and how far (0..1, eased) */
function shotAt(v: number) {
  for (let s = 1; s < SHOTS.length; s++) {
    const a = at(s, -0.2), b = at(s, 0.12);
    if (v < a) return { from: s - 1, to: s - 1, t: 0 };
    if (v <= b) return { from: s - 1, to: s, t: ease((v - a) / (b - a)) };
  }
  return { from: SHOTS.length - 1, to: SHOTS.length - 1, t: 0 };
}

function Rig({ p }: { p: P }) {
  const { camera, invalidate } = useThree();
  const pointer = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const tmp = useMemo(() => ({ look: V(0, 0, 0), pos: V(0, 0, 0), right: V(0, 0, 0) }), []);

  useEffect(() => {
    const unsub = p.on("change", () => invalidate());
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { unsub(); window.removeEventListener("pointermove", onMove); };
  }, [p, invalidate]);

  useFrame((_, dt) => {
    const v = p.get();
    const { from, to, t } = shotAt(v);
    const A = SHOTS[from], B = SHOTS[to];
    const k = (a: number, b: number) => a + (b - a) * t;
    tmp.look.lerpVectors(A.look, B.look, t);
    // Pull back a little mid-move so both devices share the frame
    const arc = Math.sin(Math.PI * t);
    const dist = k(A.dist, B.dist) + arc * 1.4;
    const yaw = k(A.yaw, B.yaw);
    const lift = k(A.lift, B.lift) + arc * 0.35;

    // Cursor: damped, a few degrees at most
    const ptr = pointer.current;
    const damp = 1 - Math.exp(-dt * 4);
    ptr.sx += (ptr.x - ptr.sx) * damp;
    ptr.sy += (ptr.y - ptr.sy) * damp;

    const cam = camera as THREE.PerspectiveCamera;
    const ang = yaw + ptr.sx * 0.045;
    tmp.pos.set(
      tmp.look.x + Math.sin(ang) * dist,
      tmp.look.y + lift - ptr.sy * 0.12,
      tmp.look.z + Math.cos(ang) * dist,
    );
    cam.position.copy(tmp.pos);
    // Aim left of the subject so it sits in the right part of the frame (the copy is on the left)
    const halfW = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist * cam.aspect;
    tmp.right.set(Math.cos(ang), 0, -Math.sin(ang)).multiplyScalar(-halfW * 0.36);
    cam.lookAt(tmp.look.x + tmp.right.x, tmp.look.y, tmp.look.z + tmp.right.z);

    if (Math.abs(ptr.x - ptr.sx) > 0.002 || Math.abs(ptr.y - ptr.sy) > 0.002) invalidate();
  }, -1);
  return null;
}

function Studio() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 6, 5]} intensity={1.3} color="#fff7ea" />
      <directionalLight position={[-6, 2, -3]} intensity={0.35} color="#e6efe9" />
      <Environment resolution={256} frames={1} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={3} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[14, 3, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[-6, 1.5, 2]} rotation-y={Math.PI / 2} scale={[4, 6, 1]} />
        <Lightformer form="rect" intensity={1.1} position={[6, 1.5, 2]} rotation-y={-Math.PI / 2} scale={[4, 6, 1]} />
        <Lightformer form="rect" intensity={0.7} color="#f3ede0" position={[0, 0.5, 8]} scale={[14, 5, 1]} />
        <Lightformer form="ring" intensity={0.8} position={[2, 3, -6]} scale={3} />
      </Environment>
    </>
  );
}

/** Floating readout above a jar or bottle */
function Readout({ p, position, label, value, warn }: {
  p: P; position: [number, number, number]; label: string; value: MotionValue<string>; warn?: MotionValue<number>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const apply = (v: number) => { if (ref.current) ref.current.style.visibility = v > at(4, -0.15) && v < at(5, 0.1) ? "visible" : "hidden"; };
    apply(p.get());
    return p.on("change", apply);
  }, [p]);
  return (
    <Html ref={ref} position={position} center zIndexRange={[20, 0]} pointerEvents="none">
      <div className="landing whitespace-nowrap text-center font-mono">
        <p className="text-[10px] uppercase tracking-[0.18em] text-charcoal/55">{label}</p>
        <motion.p className="text-[15px] font-semibold tabular-nums text-charcoal">{value}</motion.p>
        {warn && <motion.p style={{ opacity: warn }} className="text-[10px] uppercase tracking-[0.14em] text-red-800">Reorder</motion.p>}
      </div>
    </Html>
  );
}

function StockShelf({ p }: { p: P }) {
  // Same numbers as the stock screen: 13 chai sold across the scene
  const cups = useTransform(p, [at(4, 0.08), at(4, 0.8)], [0, 13]);
  const milk = useTransform(cups, c => 4.2 - Math.round(c) * 0.12);
  const milkText = useTransform(milk, l => `${l.toFixed(2)} L`);
  const low = useTransform<number, number>(milk, l => (l < 3 ? 1 : 0));
  const teaText = useTransform(cups, c => `${(0.82 - Math.round(c) * 0.004).toFixed(2)} kg`);
  const sugarText = useTransform(cups, c => `${(2.1 - Math.round(c) * 0.008).toFixed(2)} kg`);
  const n = (v: number) => Math.round(THREE.MathUtils.clamp((v - at(4, 0.08)) / (at(4, 0.8) - at(4, 0.08)), 0, 1) * 13);
  const base = -0.75;
  return (
    <group position={SPOT.stock}>
      <MilkBottle p={p} level={v => (4.2 - n(v) * 0.12) / 5} position={[0.15, base, 0.25]} />
      <Jar p={p} level={v => (0.82 - n(v) * 0.004) / 0.95} radius={0.27} height={0.66} fill="#4a2e1c" grain={0.03}
        lid="steel" title="Tea powder" sub="ASSAM CTC · 1 KG" position={[0.95, base, 0.35]} />
      <Jar p={p} level={v => (2.1 - n(v) * 0.008) / 2.6} radius={0.33} height={0.52} fill="#f4f1ea" grain={0.02}
        lid="cork" title="Sugar" sub="2.5 KG" position={[1.8, base, 0.15]} />
      <Readout p={p} position={[0.15, base + 1.62, 0.25]} label="Milk" value={milkText} warn={low} />
      <Readout p={p} position={[0.95, base + 1.02, 0.35]} label="Tea powder" value={teaText} />
      <Readout p={p} position={[1.8, base + 0.88, 0.15]} label="Sugar" value={sugarText} />
      <ContactShadows position={[0.9, base + 0.001, 0.25]} scale={[4.2, 2]} resolution={512} blur={2.2} opacity={0.45} far={1.5} color="#2a2b22" frames={1} />
    </group>
  );
}

/** Restaurant: the printed bill with a review QR, lying on the table beside the guest's phone */
function BillSlip({ p }: { p: P }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const apply = (v: number) => { if (ref.current) ref.current.style.visibility = v > at(4, -0.3) && v < at(5, 0.16) ? "visible" : "hidden"; };
    apply(p.get());
    return p.on("change", apply);
  }, [p]);
  const base = -0.75;
  return (
    <group position={SPOT.stock}>
      <group position={[0.95, base + 0.006, 0.35]} rotation={[-Math.PI / 2, 0, 0.18]}>
        <mesh position={[0, 0, -0.004]}>
          <boxGeometry args={[0.92, 1.5, 0.006]} />
          <meshStandardMaterial color="#fffdf7" roughness={0.9} />
        </mesh>
        <Html ref={ref} transform distanceFactor={(400 * 0.88) / 220} position={[0, 0, 0.001]} zIndexRange={[20, 0]} pointerEvents="none">
          <div className="landing w-[220px] h-[372px] bg-[#fffdf7] text-charcoal px-4 py-4 font-mono flex flex-col">
            <p className="text-center text-[12px] font-semibold tracking-[0.14em] uppercase">Spice Route</p>
            <p className="text-center text-[9.5px] text-charcoal/60">Anna Nagar, Chennai</p>
            <div className="mt-3 border-t border-dashed border-charcoal/30 pt-2 space-y-1 text-[10.5px]">
              {[["Paneer Tikka", "280"], ["Butter Naan × 3", "150"], ["Dal Makhani", "240"], ["GST 5%", "34"]].map(([n, v]) => (
                <div key={n} className="flex justify-between"><span>{n}</span><span>{v}</span></div>
              ))}
            </div>
            <div className="mt-2 border-t border-dashed border-charcoal/30 pt-2 flex justify-between text-[12px] font-semibold"><span>Total</span><span>₹704</span></div>
            <div className="mt-auto flex flex-col items-center gap-1.5">
              <QRCodeSVG value="https://restaurant-os-eosin-seven.vercel.app" size={92} fgColor="#1c1e1b" bgColor="#fffdf7" />
              <p className="text-[9.5px] text-charcoal/60 text-center">Scan to rate your meal</p>
            </div>
          </div>
        </Html>
      </group>
      <ContactShadows position={[0.9, base + 0.001, 0.3]} scale={[3, 2.4]} resolution={256} blur={2} opacity={0.3} far={0.6} color="#2a2b22" frames={1} />
    </group>
  );
}

function Scene({ p, edition }: { p: P; edition: Edition }) {
  const Sc = SCREENS[edition];
  const hero = useRef<THREE.Group>(null);
  useFrame(() => {
    // Hero: the counter phone settles from a lazy angle to a three-quarter view
    const t = ease(THREE.MathUtils.clamp(p.get() / at(0, 0.9), 0, 1));
    if (hero.current) {
      hero.current.rotation.set(0.1 - 0.08 * t, -0.62 + 0.3 * t, -0.04 + 0.04 * t);
    }
  }, -1);

  const ticketFrom = useMemo(() => SPOT.phone.clone().add(V(0, -0.1, 0.12)), []);
  const ticketTo = useMemo(() => SPOT.tablet.clone().add(V(-0.45, 0.25, 0.12)), []);

  return (
    <>
      {/* Counter phone */}
      <group position={SPOT.phone}>
        <PhoneModel ref={hero} p={p} show={v => v < at(2, 0.16)}><Sc.phone p={p} /></PhoneModel>
        <ContactShadows position={[0, -1.05, 0]} scale={2.4} resolution={256} blur={2.6} opacity={0.38} far={1.2} color="#2a2b22" />
      </group>

      <Ticket p={p} from={ticketFrom} to={ticketTo} range={[at(2, -0.2), at(2, 0.18)]} ticket={TICKET[edition]} />

      {/* Tea master tablet, landscape on a slight lean */}
      <group position={SPOT.tablet}>
        <TabletModel p={p} show={v => v > at(2, -0.3) && v < at(3, 0.16)} rotation={[-0.06, -0.34, 0]}>
          <Sc.tablet p={p} />
        </TabletModel>
        <ContactShadows position={[0, -1.1, 0]} scale={[3.6, 1.6]} resolution={256} blur={2.6} opacity={0.32} far={1.4} color="#2a2b22" frames={1} />
      </group>

      {/* Token TV */}
      <group position={SPOT.tv}>
        <TvModel p={p} show={v => v > at(3, -0.3) && v < at(4, 0.16)} rotation={[0, -0.3, 0]}>
          <Sc.tv p={p} />
        </TvModel>
        <ContactShadows position={[0, -1.465, 0]} scale={[4.2, 1.8]} resolution={256} blur={2} opacity={0.4} far={1} color="#2a2b22" frames={1} />
      </group>

      {/* Stock: phone with the stock screen beside the milk and jars */}
      <group position={SPOT.stock.clone().add(V(-0.8, 0.15, -0.35))}>
        <PhoneModel p={p} show={v => v > at(4, -0.3) && v < at(5, 0.16)} rotation={[0.04, 0.28, 0]}><Sc.phone2 p={p} /></PhoneModel>
      </group>
      {edition === "tea_shop" ? <StockShelf p={p} /> : <BillSlip p={p} />}

      {/* Owner's laptop */}
      <LaptopModel p={p} show={v => v > at(5, -0.3)} position={SPOT.laptop} rotation={[0, -0.42, 0]}
        lid={v => 0.55 - 0.8 * ease(THREE.MathUtils.clamp((v - at(5, -0.2)) / (at(5, 0.1) - at(5, -0.2)), 0, 1))}>
        <Sc.laptop p={p} />
      </LaptopModel>
      <ContactShadows position={[SPOT.laptop.x, SPOT.laptop.y - 0.03, SPOT.laptop.z]} scale={[4, 3]} resolution={256} blur={2.2} opacity={0.4} far={1.2} color="#2a2b22" frames={1} />
    </>
  );
}

export default function StudioCanvas({ p, edition, onReady }: { p: P; edition: Edition; onReady?: () => void }) {
  const [dpr, setDpr] = useState(1.75);
  return (
    <Canvas
      className="!absolute inset-0 isolate"
      frameloop="demand"
      dpr={dpr}
      camera={{ fov: 26, near: 0.1, far: 80, position: [0.8, 0.6, 5] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        onReady?.();
      }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(1.75)} />
      <Studio />
      <Rig p={p} />
      <Scene p={p} edition={edition} />
    </Canvas>
  );
}
