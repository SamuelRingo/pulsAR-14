import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

/* -------------------------------------------------------------------------
 * Pastel Brush-Stroke Aura — built with Spark.js procedural splats.
 *
 * This REPLACES the original plan's "Blender Geometry Nodes -> .glb
 * InstancedMesh" approach for the aura specifically (chosen 1 Dec 2026,
 * user wanted the Spark.js look). Everything here is generated directly in
 * code — no external .ply/.glb asset to source, go missing, or exceed the
 * mobile file-size budget. The spiral/ring scatter pattern and splat count
 * (~1500) follow the original spec's numbers (1,200-2,000 points along a
 * gentle spiral/ring above the disc).
 *
 * Known tradeoff (flagged per the plan doc's own language: "more tech risk
 * but flashier"): Spark.js needs WebGL2 (~98%+ device coverage per their
 * docs) and a SparkRenderer added to the scene — untested so far on a real
 * phone GPU. Test early on Android Chrome once this lands.
 * ---------------------------------------------------------------------- */

// Spark 2.x requires an explicit SparkRenderer added to the scene, or NO
// SplatMesh will render at all (earlier Spark 0.1 auto-injected one — this
// project uses 2.x, so this step is mandatory).
export function createSparkRenderer(renderer) {
  return new SparkRenderer({ renderer });
}

const NUM_AURA_SPLATS = 1500;
const AURA_RADIUS = 0.17;     // slightly wider than the 0.14 disc radius
const AURA_BASE_HEIGHT = 0.05; // relative to the aura mesh's own origin
const AURA_RISE = 0.06;        // how much the spiral climbs over its length
const AURA_TURNS = 2.5;        // number of spiral revolutions

export function createPastelAura() {
  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const color = new THREE.Color();

  const mesh = new SplatMesh({
    constructSplats: (splats) => {
      for (let i = 0; i < NUM_AURA_SPLATS; i++) {
        const t = i / NUM_AURA_SPLATS;
        const angle = t * Math.PI * 2 * AURA_TURNS;
        // Gentle radius breathing along the spiral so it doesn't look like a
        // perfectly uniform ring — closer to a "swirling" brush-stroke band.
        const radius = AURA_RADIUS * (0.6 + 0.4 * Math.sin(t * Math.PI * 3));
        const jitterR = (Math.random() - 0.5) * 0.02;
        const jitterY = (Math.random() - 0.5) * 0.015;

        center.set(
          Math.cos(angle) * (radius + jitterR),
          AURA_BASE_HEIGHT + t * AURA_RISE + jitterY,
          Math.sin(angle) * (radius + jitterR),
        );

        const s = 0.006 + Math.random() * 0.006;
        scales.set(s, s, s * 0.4); // flattened — reads as a soft brush dab, not a sphere

        quaternion.setFromEuler(new THREE.Euler(
          Math.random() * Math.PI,
          angle,
          Math.random() * Math.PI,
        ));

        // Near-white base color: the per-module tint is applied via
        // mesh.recolor (set in main.js), which multiplies into this value.
        // Keeping the base pale lets the SAME splats shift from gold to
        // rose to cyan across modules without regenerating anything.
        const shade = 0.85 + Math.random() * 0.15;
        color.setRGB(shade, shade, shade);

        const opacity = 0.35 + Math.random() * 0.4;

        splats.pushSplat(center, scales, quaternion, opacity, color);
      }
    },
  });

  mesh.recolor.set(0xf6c453); // default: gold, matches Module 1's tint
  return mesh;
}
