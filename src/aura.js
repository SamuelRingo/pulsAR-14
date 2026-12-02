import * as THREE from 'three';
import { SparkRenderer, SplatMesh } from '@sparkjsdev/spark';

/* -------------------------------------------------------------------------
 * Minimal Cosmic Brush-Mote Aura — built with Spark.js procedural splats.
 * Whisper-quiet atmospheric motes widely scattered (0.28m–0.52m) around
 * and behind the Golden Record so the metallic engraving and 3D holograms
 * remain 100% the visual focus.
 * ---------------------------------------------------------------------- */

export function createSparkRenderer(renderer) {
  const spark = new SparkRenderer({ renderer, depthWrite: false });
  if (spark.material) {
    spark.material.depthWrite = false;
  }
  return spark;
}

const NUM_AURA_MOTES = 150;
const MOTE_MIN_RADIUS = 0.28; // clears the 0.14m disc face completely
const MOTE_MAX_RADIUS = 0.52;

export function createPastelAura() {
  const center = new THREE.Vector3();
  const scales = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const color = new THREE.Color();

  const mesh = new SplatMesh({
    constructSplats: (splats) => {
      for (let i = 0; i < NUM_AURA_MOTES; i++) {
        // Golden-angle scatter for airy, non-donut atmospheric distribution
        const t = i / NUM_AURA_MOTES;
        const angle = i * 2.3999632 + (Math.random() - 0.5) * 0.35;
        const radius = MOTE_MIN_RADIUS + (MOTE_MAX_RADIUS - MOTE_MIN_RADIUS) * Math.sqrt(Math.random());
        const heightOffset = (Math.random() - 0.5) * 0.24;

        center.set(
          Math.cos(angle) * radius,
          heightOffset,
          Math.sin(angle) * radius,
        );

        // Very slender, delicate elongated cosmic brush-mote strokes
        const length = 0.012 + Math.random() * 0.016;
        const thickness = 0.0016 + Math.random() * 0.0014;
        scales.set(length, thickness, thickness * 0.6);

        quaternion.setFromEuler(new THREE.Euler(
          (Math.random() - 0.5) * 0.8,
          angle + Math.PI * 0.5 + (Math.random() - 0.5) * 0.5,
          (Math.random() - 0.5) * 0.6,
        ));

        // Subtle warm/pastel variation multiplied by mesh.recolor per chapter
        const shade = 0.86 + Math.random() * 0.14;
        color.setRGB(shade, shade, shade);

        // Whisper-quiet opacity (0.14 - 0.24)
        const opacity = 0.14 + Math.random() * 0.10;

        splats.pushSplat(center, scales, quaternion, opacity, color);
      }
    },
  });

  // Slightly behind the tilted disc plane so nothing overlaps the gold face
  mesh.position.set(0, -0.05, -0.02);
  mesh.userData.basePos = mesh.position.clone();
  mesh.recolor.set(0xf6c453);
  mesh.opacity = 1;
  return mesh;
}
