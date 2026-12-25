// Procedural geometry and materials for the landing-page devices.
// Everything is built in code (no model files to download), so the 3D chunk is
// small and needs no network beyond the JavaScript itself.

import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Rounded rectangle centred on the origin */
export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/**
 * A device body: rounded rectangle in plan, `d` thick, with a soft rounded edge
 * (bevel `b`). Outer size is exactly w × h × d. Normals are smoothed so the edges
 * catch light like machined metal instead of showing facets.
 */
export function slabGeometry(w: number, h: number, d: number, r: number, b: number) {
  const shape = roundedRect(w - 2 * b, h - 2 * b, Math.max(r - b, 0.002));
  let g: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(d - 2 * b, 0.0005),
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 6,
    curveSegments: 18,
  });
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  g.center();
  return g;
}

/** Flat rounded panel (screens, glass, trackpad) */
export function panelGeometry(w: number, h: number, r: number) {
  return new THREE.ShapeGeometry(roundedRect(w, h, r), 18);
}

// ─── Materials ───────────────────────────────────────────────────────────────

export const MAT = {
  /** Graphite titanium phone frame */
  titanium: () => new THREE.MeshPhysicalMaterial({ color: "#3a3c39", metalness: 1, roughness: 0.32, clearcoat: 0.25, clearcoatRoughness: 0.3 }),
  /** Anodised space-grey aluminium (tablet, laptop) */
  aluminium: () => new THREE.MeshPhysicalMaterial({ color: "#6b6e70", metalness: 1, roughness: 0.42 }),
  /** Front glass: black, glossy */
  glass: () => new THREE.MeshPhysicalMaterial({ color: "#070807", metalness: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, reflectivity: 0.6 }),
  /** Matte TV plastic */
  plastic: () => new THREE.MeshStandardMaterial({ color: "#1a1b1a", metalness: 0.25, roughness: 0.55 }),
  /** Keyboard keys */
  keys: () => new THREE.MeshStandardMaterial({ color: "#1d1e1d", metalness: 0.1, roughness: 0.62 }),
  /** Clear glass for jars and the milk bottle (cheap: no transmission pass) */
  clearGlass: () => new THREE.MeshPhysicalMaterial({
    color: "#ffffff", metalness: 0, roughness: 0.03, transparent: true, opacity: 0.2,
    clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide,
  }),
  /** Brushed steel lid */
  steel: () => new THREE.MeshStandardMaterial({ color: "#a9aca9", metalness: 1, roughness: 0.28 }),
};

/** Tiny random bump texture: makes tea powder and sugar read as granules */
export function grainTexture(size = 64) {
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = 110 + Math.floor(Math.random() * 145);
    data.set([v, v, v, 255], i * 4);
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 4);
  t.needsUpdate = true;
  return t;
}

/** Printed paper label for jars and the bottle */
export function labelTexture(title: string, sub: string) {
  const c = document.createElement("canvas");
  c.width = 1024; c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f6f2e8";
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1f4a36";
  g.fillRect(0, 0, c.width, 18);
  g.fillRect(0, c.height - 18, c.width, 18);
  g.textAlign = "center";
  g.font = "600 112px Geist, ui-sans-serif, system-ui, sans-serif";
  g.fillText(title, c.width / 2, 178);
  g.fillStyle = "#4b5249";
  g.font = "500 46px 'Geist Mono', ui-monospace, monospace";
  g.fillText(sub, c.width / 2, 252);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
