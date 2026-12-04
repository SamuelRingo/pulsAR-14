import * as THREE from 'three';

/* -------------------------------------------------------------------------
 * Lightweight Cosmic Brush-Mote Aura — pure Three.js InstancedMesh
 * Replaces SparkRenderer (Gaussian splat sorting) with 1 single draw call
 * (~300 triangles total) while keeping the exact same recolor/opacity API.
 * ---------------------------------------------------------------------- */

// Temporary no-op stub so main.js keeps working cleanly until Step 4 cleanup
export function createSparkRenderer() {
  const stub = new THREE.Group();
  stub.name = 'AuraStub';
  stub.visible = false;
  return stub;
}

const NUM_AURA_MOTES = 150;
const MOTE_MIN_RADIUS = 0.28; // clears the 0.14m disc face completely
const MOTE_MAX_RADIUS = 0.52;

function createBrushStrokeTexture() {
  const w = 64;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Soft pastel brush stroke elongated horizontally, feathered to 0 at edges
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 0.48);
  const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 0.48);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.20)');
  grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.12)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPastelAura() {
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = new THREE.MeshBasicMaterial({
    map: createBrushStrokeTexture(),
    color: 0xf2b84b, // phosphor amber default — matches --gold in style.css
    transparent: true,
    opacity: 1,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, NUM_AURA_MOTES);
  mesh.frustumCulled = false;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < NUM_AURA_MOTES; i++) {
    const angle = i * 2.3999632 + (Math.random() - 0.5) * 0.35;
    const radius = MOTE_MIN_RADIUS + (MOTE_MAX_RADIUS - MOTE_MIN_RADIUS) * Math.sqrt(Math.random());
    const heightOffset = (Math.random() - 0.5) * 0.24;

    dummy.position.set(
      Math.cos(angle) * radius,
      heightOffset,
      Math.sin(angle) * radius,
    );

    dummy.rotation.set(
      (Math.random() - 0.5) * 0.8,
      angle + Math.PI * 0.5 + (Math.random() - 0.5) * 0.5,
      (Math.random() - 0.5) * 0.6,
    );

    // Slightly wider scale to account for the feathered soft texture edges
    const length = 0.018 + Math.random() * 0.022;
    const thickness = 0.005 + Math.random() * 0.004;
    dummy.scale.set(length, thickness, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    // Subtle per-mote brightness variation (0.65 - 1.0)
    const shade = 0.65 + Math.random() * 0.35;
    color.setRGB(shade, shade, shade);
    mesh.setColorAt(i, color);
  }

  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  // Match the exact position & API main.js expects from Spark SplatMesh
  mesh.position.set(0, -0.05, -0.02);
  mesh.userData.basePos = mesh.position.clone();
  mesh.recolor = mat.color;
  Object.defineProperty(mesh, 'opacity', {
    get: () => mat.opacity,
    set: (v) => { mat.opacity = v; },
  });

  return mesh;
}