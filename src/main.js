import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATE, StateMachine } from './state.js';
import { createPastelAura } from './aura.js';
import { createHologramSystem } from './hologram.js';
import {
  startPlaceholderSoundscape,
  stopPlaceholderSoundscape,
  setPlaceholderMuted,
} from './audioPlaceholder.js';
import { CHAPTER_ORDER, MODULES, PROLOG, OUTRO } from './data.js';

let renderer, scene, camera;
let reticle, recordGroup, hitTestSource = null, hitTestSourceRequested = false;
let lastHitTimestamp = 0;
const HIT_TEST_GRACE_MS = 600; // tolerate 1-frame hit-test flicker before hiding the reticle
let anchoredSpace = null;
let placementGeneration = 0;
let controls = null;
let isARMode = false;
let isStartingAR = false;
let currentModule = null;
let isMuted = false;

let playbackInterval = null;
let audioFallbackActive = false;
let lastLineIdx = -1;
let lastImageIdx = -1;

let btnPlace;
let landingCraft = null; // craftPivot Group wrapping Voyager.glb + radio rings
let landingCraftModel = null;
let landingCraftBaseScale = 1;   // 0.72m on the longest axis; frameLandingCraft() multiplies this per screen
let landingCraftReadyScale = 1;
let landingCraftDeskScale = 1;
const landingCraftReadyPos = new THREE.Vector3(0, 0, 0); // craft is centred on its pivot; the camera frames it
const landingCraftBaseQuat = new THREE.Quaternion();
let craftFitPoints = null; // Float32Array of posed, pivot-centred vertices (xyz) used to fit the camera

// Poster pose. Measured from Voyager.glb: the dish opens along local +Y and the long
// magnetometer boom rises diagonally along local (0, 0.62, 0.78). In view space we want the dish
// at upper-left opening right/toward the viewer and the boom sweeping to the lower-right,
// like the "Voyager 1: 40 Years in Space" poster.
const CRAFT_DISH_LOCAL = new THREE.Vector3(0, 1, 0);
const CRAFT_BOOM_LOCAL = new THREE.Vector3(0, 8.5, 10.7).normalize();
const CRAFT_DISH_VIEW = new THREE.Vector3(0.82, 0.24, 0.53).normalize();
const CRAFT_BOOM_VIEW = new THREE.Vector3(0.955, -0.195, -0.228).normalize();

// READY camera: telephoto (narrow FOV, far back) so a big craft keeps a flat, poster-like look.
const READY_FOV = 30;
const READY_DISTANCE = 3.0;
const READY_FIT_MARGIN = 0.94; // craft fills at most 94% of the open stage
// In-plane view roll candidates (radians of object tilt). Tall phone stages pick a steeper diagonal.
const READY_ROLL_CANDIDATES = [0, -6, -12, -18, -24, -30, -36].map((d) => THREE.MathUtils.degToRad(d));
let landingFrameRaf = 0;
const craftMaterials = []; // { mesh, orig, origTransparent, origOpacity, wire, flat }
let craftWireMat = null;
const radioSignalRings = []; // { mesh, mat, phaseOffset }

// Starfield constants live up here (before init() runs) so they are never read in the TDZ.
const STAR_COUNT = 900;
const STAR_Z_MIN = -14.0;
const STAR_DEPTH = 15.5; // stars live in z ∈ [-14, 1.5] and wrap around on the GPU

const STAR_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  uniform float uScale;
  uniform float uZMin;
  uniform float uDepth;
  attribute float aSpeed;
  attribute vec3 aColor;
  varying vec3 vColor;

  void main() {
    vColor = aColor;
    // Drift toward the camera and wrap inside [uZMin, uZMin + uDepth) entirely on the GPU.
    float z = mod(position.z - uZMin + uTime * aSpeed, uDepth) + uZMin;
    vec4 mvPosition = modelViewMatrix * vec4(position.xy, z, 1.0);
    gl_PointSize = uSize * uScale / -mvPosition.z; // same size attenuation as PointsMaterial
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  varying vec3 vColor;

  void main() {
    vec4 tex = texture2D(uMap, gl_PointCoord);
    gl_FragColor = vec4(vColor * tex.rgb, tex.a * uOpacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const _drawSize = new THREE.Vector2();

let starfieldPoints = null;
let starMat = null; // starfield ShaderMaterial: only uniforms.uTime changes per frame
const pointerTarget = new THREE.Vector2(0, 0);
const pointerCurrent = new THREE.Vector2(0, 0);
const driftEuler = new THREE.Euler();
const driftQuat = new THREE.Quaternion();
const _hitTarget = new THREE.Vector3(); // reused every frame for AR hit-test smoothing (no per-frame alloc)

// Manual Y-rotation (HUD [⟲]/[⟳] buttons + horizontal drag on #overlay) so visitors can turn
// the Golden Record to inspect its grooved backside. Pure dom-overlay interaction — no 3D
// hotspot meshes or tap raycasting on the disc, per scope.
const RECORD_ROTATE_STEP = Math.PI / 6; // 30° per button tap
const RECORD_DRAG_SENSITIVITY = 0.01;
const RECORD_TAP_ROTATE_STEP = Math.PI / 4; // 45° on a quick tap
const RECORD_TAP_ROTATE_DURATION = 0.35; // seconds, eased
const RECORD_TAP_MAX_DRAG_PX = 6; // below this movement, pointerup counts as a "tap"
let recordDragActive = false;
let recordDragLastX = 0;
let recordDragDistance = 0;
let tapRotateActive = false;
let tapRotateElapsed = 0;
let tapRotateStartY = 0;
let tapRotateTargetY = 0;

let auraMesh;
let hologram;
let cameraFillLight;
const auraTargetColor = new THREE.Color(0xf2b84b); // phosphor amber — matches --gold in style.css
const clock = new THREE.Clock();

// Materialization & Outro state & cached material variants
let materializingActive = false;
let materializingElapsed = 0;
let materializingStage = 0;
let materializingOrigin = new THREE.Vector3();
let outroActive = false;
let outroElapsed = 0;
let outroStage = 0;
let skipPrologOnExplore = false;
let recordWireMat = null;
const recordMaterials = []; // { mesh, orig, wire, flat }
const coverOverlayMaterials = []; // { mat, origEmissive, origIntensity }
let coverOverlayPulseActive = false; // true only while the Bab 4 emissive pulse is mutating materials

const prefersReducedMotion =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const sm = new StateMachine({
  [STATE.READY]: onEnterReady,
  [STATE.SCANNING]: onEnterScanning,
  [STATE.MATERIALIZING]: onEnterMaterializing,
  [STATE.EXPLORING]: onEnterExploring,
  [STATE.OUTRO]: onEnterOutro,
});

// Resolve /public/-rooted paths against Vite's base (fixes GitHub Pages 404s).
function assetUrl(path) {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

init();

async function init() {
  const canvas = document.getElementById('scene');

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Fix overexposed / pure-white disc: filmic tone mapping rolls off hot highlights
  // instead of clipping the brushed-gold metal to flat white at close AR range.
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.75;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(READY_FOV, window.innerWidth / window.innerHeight, 0.01, 50);
  camera.position.set(0, 0, READY_DISTANCE); // refined by frameLandingCraft() once the poster layout exists

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  // Tone down global IBL further so it doesn't wash out the glb's own Punctual Lights
  // contrast — the disc's two side lights should control contrast cleanly on their own.
  scene.environmentIntensity = 0.16;

  // Final Polish Pass: voyager_golden_record.glb now carries its own exported Blender
  // Punctual Lights (Light / Point) for the dramatic two-side lighting — GLTFLoader imports
  // KHR_lights_punctual automatically, so we only need a faint global fill from here on.
  // Design Reference pass: Blender's two side lights now control contrast nearly on their
  // own. The extra DirectionalLight is removed entirely; AmbientLight drops to 0.06; the
  // camera-following fill is reduced to a bare minimum (<= 0.04) just so AR placements in a
  // pitch-dark room never go fully black.
  scene.add(new THREE.AmbientLight(0xffffff, 0.06));

  cameraFillLight = new THREE.PointLight(0xffffff, 0.04, 5, 2);
  scene.add(cameraFillLight);

  recordGroup = createPlaceholderRecord();
  recordGroup.visible = false;
  scene.add(recordGroup);
  cacheRecordMaterials(recordGroup);

  auraMesh = createPastelAura();
  recordGroup.userData.disc.add(auraMesh);

  hologram = createHologramSystem({ assetUrl, prefersReducedMotion });
  scene.add(hologram.group);

  reticle = createReticle();
  scene.add(reticle);

  scene.background = new THREE.Color(0x0b0e14);
  starfieldPoints = createDriftingStarfield();
  scene.add(starfieldPoints);

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  wireUI();
  const posterStage = document.getElementById('poster-stage');
  if (posterStage && 'ResizeObserver' in window) {
    new ResizeObserver(scheduleLandingFrame).observe(posterStage);
  }
  const arSupportPromise = setupARSupport();

  // Startup telemetry loader: tracks asset loading + 2-rAF shader precompile
  await runStartupLoader(arSupportPromise);

  renderer.setAnimationLoop(animate);
}

/* --------------------- Startup Telemetry Loader -------------------------- */

async function runStartupLoader(arSupportPromise) {
  const loaderScreen = document.getElementById('screen-loader');
  const statusEl = document.getElementById('loader-status');
  const barEl = document.getElementById('loader-bar');

  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    const pct = total > 0 ? Math.min(100, Math.round((loaded / total) * 100)) : 50;
    if (statusEl) statusEl.textContent = `Memuat aset 3D (${pct}%)...`;
    if (barEl) barEl.style.inlineSize = `${Math.max(8, pct)}%`;
  };

  await Promise.allSettled([
    loadLandingCraft(manager),
    loadRealRecordModel(manager),
    arSupportPromise,
  ]);

  if (statusEl) statusEl.textContent = 'Mengompilasi shader...';
  if (barEl) barEl.style.inlineSize = '100%';

  // Temporarily expose hero objects for pre-compilation, yield 2 rAF ticks so
  // the browser paints the loader update before compileAsync blocks the GPU.
  const prevRecordVis = recordGroup.visible;
  const prevHoloVis = hologram.group.visible;
  const prevCraftVis = landingCraft ? landingCraft.visible : false;

  recordGroup.visible = true;
  hologram.group.visible = true;
  if (landingCraft) {
    landingCraft.visible = true;
    setRadioRingsVisible(true);
  }

  await nextAnimationFrame();
  await nextAnimationFrame();

  try {
    if (typeof renderer.compileAsync === 'function') {
      await renderer.compileAsync(scene, camera);
    } else {
      renderer.compile(scene, camera);
    }
  } catch (err) {
    console.warn('Shader pre-compilation skipped:', err);
  }

  recordGroup.visible = prevRecordVis;
  hologram.group.visible = prevHoloVis;
  if (landingCraft) landingCraft.visible = prevCraftVis;

  // Reveal poster landing screen behind the fading loader
  showScreen('ready');
  frameLandingCraft();
  if (landingCraft) {
    landingCraft.visible = true;
    setRadioRingsVisible(true);
  }

  if (loaderScreen) {
    loaderScreen.classList.add('fade-out');
    setTimeout(() => loaderScreen.classList.add('hidden'), prefersReducedMotion ? 50 : 600);
  }
}

function nextAnimationFrame() {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

/* --------------------- Models & Placeholder Geometry --------------------- */

function createPlaceholderRecord() {
  const group = new THREE.Group();

  const discGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.01, 64);
  const discMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    metalness: 0.95,
    roughness: 0.25,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.name = 'Golden_Record_Disc';
  disc.position.y = 0.08; // hovers above its shadow Plane — no physical stand
  group.add(disc);

  // Shadow catcher only — matches voyager_golden_record.glb, which dropped the old
  // "Stand_Base" pedestal in Blender in favour of the disc hovering above this "Plane".
  const shadowGeo = new THREE.CircleGeometry(0.19, 48).rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.name = 'Plane';
  group.add(shadow);

  group.userData.disc = disc;
  return group;
}

function createReticle() {
  const group = new THREE.Group();

  const discGeo = new THREE.CircleGeometry(0.14, 48).rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0xf2b84b, // phosphor amber reticle — matches --gold in style.css
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);

  const ringGeo = new THREE.RingGeometry(0.135, 0.148, 48).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);

  group.add(disc, ring);
  group.matrixAutoUpdate = false;
  group.visible = false;
  return group;
}

function cacheRecordMaterials(root) {
  recordMaterials.length = 0;
  coverOverlayMaterials.length = 0;

  if (!recordWireMat) {
    recordWireMat = new THREE.MeshBasicMaterial({
      color: 0xf2b84b, // phosphor amber wireframe — matches --gold in style.css
      wireframe: true,
      transparent: true,
      opacity: 0.85,
    });
  }
  const wireMat = recordWireMat;

  const overlayNode = root.getObjectByName('Cover_Engraving_Overlay');

  root.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj === auraMesh) return;
    if (hologram && isDescendant(obj, hologram.group)) return;
    // Skip transparent ground shadow plane from wireframe/flat swap
    if (obj.name === 'Plane') return;

    const orig = obj.material;
    const flat = new THREE.MeshBasicMaterial({
      color: orig?.color ? orig.color.clone() : new THREE.Color(0xd4af37),
      map: orig?.map || null,
      transparent: Boolean(orig?.transparent),
      opacity: orig?.opacity ?? 1,
      side: orig?.side ?? THREE.FrontSide,
    });
    recordMaterials.push({ mesh: obj, orig, wire: wireMat, flat });

    if (overlayNode && (obj === overlayNode || isDescendant(obj, overlayNode)) && orig) {
      coverOverlayMaterials.push({
        mat: orig,
        origEmissive: orig.emissive ? orig.emissive.clone() : new THREE.Color(0xffffff),
        origIntensity: orig.emissiveIntensity ?? 1.5,
      });
    }
  });
}

function applyMaterialStage(stage) {
  // stage: 1 = gold wireframe, 2 = flat unlit, 3 = full PBR
  recordMaterials.forEach((entry) => {
    if (stage === 1) entry.mesh.material = entry.wire;
    else if (stage === 2) entry.mesh.material = entry.flat;
    else entry.mesh.material = entry.orig;
  });
}

function isDescendant(node, ancestor) {
  let curr = node.parent;
  while (curr) {
    if (curr === ancestor) return true;
    curr = curr.parent;
  }
  return false;
}

async function loadRealRecordModel(manager) {
  const loader = new GLTFLoader(manager);
  try {
    const gltf = await loader.loadAsync(assetUrl('/models/voyager_golden_record.glb'));
    const newGroup = gltf.scene;

    const disc = newGroup.getObjectByName('Golden_Record_Disc');
    if (!disc) {
      console.warn('voyager_golden_record.glb loaded without "Golden_Record_Disc" node.');
    }
    newGroup.userData.disc = disc;

    // Tame the imported Blender Punctual Lights so they don't blow out the 0.28m metallic
    // disc to pure white at close AR range — keep their two-side contrast, just much dimmer.
    newGroup.traverse((obj) => {
      if (obj.isLight) {
        obj.intensity = Math.min(obj.intensity * 0.04, 1.2);
        if ('decay' in obj) obj.decay = 2;
      }
    });

    // Gold_Diagram (baked brushed scratches + engraved lines) should read cleanly at the
    // new exposure without clipping to white — nudge its own material intensity down a touch
    // if it carries emissive/env map intensity controls.
    const goldDiagram = newGroup.getObjectByName('Gold_Diagram');
    if (goldDiagram) {
      goldDiagram.traverse((obj) => {
        if (obj.isMesh && obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((mat) => {
            if ('envMapIntensity' in mat) mat.envMapIntensity = Math.min(mat.envMapIntensity ?? 1, 1);
            if (mat.emissiveIntensity != null) mat.emissiveIntensity = Math.min(mat.emissiveIntensity, 1.2);
          });
        }
      });
    }

    newGroup.position.copy(recordGroup.position);
    newGroup.rotation.copy(recordGroup.rotation);
    newGroup.scale.copy(recordGroup.scale);
    newGroup.visible = recordGroup.visible;

    if (auraMesh) {
      auraMesh.removeFromParent();
      (disc?.parent || disc || newGroup).add(auraMesh);
    }
    if (hologram && hologram.group.parent !== scene) {
      hologram.group.removeFromParent();
      scene.add(hologram.group);
    }

    scene.remove(recordGroup);
    recordGroup = newGroup;
    scene.add(recordGroup);
    cacheRecordMaterials(recordGroup);
  } catch (e) {
    console.warn('Real Golden Record model failed to load — staying on placeholder:', e);
  }
}

async function loadLandingCraft(manager) {
  const loader = new GLTFLoader(manager);
  try {
    const gltf = await loader.loadAsync(assetUrl('/models/Voyager.glb'));
    const model = gltf.scene;

    // Size basis: READY (~0.72m on the longest axis) and Desk (~0.38m) scales.
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    landingCraftBaseScale = 0.72 / maxDim;
    landingCraftReadyScale = landingCraftBaseScale; // frameLandingCraft() refines this per screen
    landingCraftDeskScale = 0.38 / maxDim;

    // Poster pose (dish upper-left, boom to lower-right), then centre the *posed* craft on the
    // pivot so drift/sway rotates it about its visual centre instead of an arbitrary offset.
    landingCraftBaseQuat.setFromRotationMatrix(buildPosterRotation());
    craftFitPoints = centerCraftOnPivot(model, landingCraftBaseQuat);

    const pivot = new THREE.Group();
    pivot.name = 'Voyager_Poster_Pivot';
    pivot.add(model);
    pivot.scale.setScalar(landingCraftReadyScale);
    pivot.position.copy(landingCraftReadyPos);
    pivot.quaternion.copy(landingCraftBaseQuat);
    pivot.visible = false;

    landingCraftModel = model;
    landingCraft = pivot;
    cacheCraftMaterials(model);
    attachRadioSignalRings(model);

    scene.add(pivot);
  } catch (e) {
    console.warn('Landing establishing-shot model failed to load (optional):', e);
  }
}

function craftBasis(axisA, axisB) {
  // Orthonormal basis whose first axis is A and whose second axis lies in the A-B plane.
  const e1 = axisA.clone().normalize();
  const e2 = axisB.clone().addScaledVector(e1, -axisB.dot(e1)).normalize();
  const e3 = new THREE.Vector3().crossVectors(e1, e2);
  return new THREE.Matrix4().makeBasis(e1, e2, e3);
}

function buildPosterRotation() {
  // Rotation taking (local dish axis, local boom) onto (view dish axis, view boom).
  const local = craftBasis(CRAFT_DISH_LOCAL, CRAFT_BOOM_LOCAL);
  const view = craftBasis(CRAFT_DISH_VIEW, CRAFT_BOOM_VIEW);
  return new THREE.Matrix4().multiplyMatrices(view, local.clone().transpose());
}

// Centres the posed bounding box on the pivot (by offsetting the model) and returns a decimated
// copy of the posed, centred vertices for camera fitting.
function centerCraftOnPivot(model, quat) {
  model.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  const posed = [];
  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);

  model.traverse((obj) => {
    if (!obj.isMesh || obj.material?.name === 'clear') return; // 'clear' is an invisible helper cube
    const attr = obj.geometry.getAttribute('position');
    for (let i = 0; i < attr.count; i++) {
      v.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld).applyQuaternion(quat);
      min.min(v);
      max.max(v);
      posed.push(v.x, v.y, v.z);
    }
  });

  const center = min.clone().add(max).multiplyScalar(0.5);
  model.position.copy(center).negate().applyQuaternion(quat.clone().invert());

  const total = posed.length / 3;
  const stride = Math.max(1, Math.ceil(total / 6000));
  const out = new Float32Array(Math.ceil(total / stride) * 3);
  let n = 0;
  for (let i = 0; i < total; i += stride) {
    out[n++] = posed[i * 3] - center.x;
    out[n++] = posed[i * 3 + 1] - center.y;
    out[n++] = posed[i * 3 + 2] - center.z;
  }
  return out.subarray(0, n);
}

// Screen-space extents (CSS px, relative to the view centre, y up) of the craft at multiplier k.
function measureCraftExtents(k, roll, tanHalf, aspect, W, H) {
  const pts = craftFitPoints;
  const s = landingCraftBaseScale * k;
  const cos = Math.cos(roll);
  const sin = Math.sin(roll);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 3) {
    const px = pts[i] * s;
    const py = pts[i + 1] * s;
    const depth = READY_DISTANCE - pts[i + 2] * s;
    if (depth < 0.3) return null; // would poke through the camera
    const x = ((px * cos - py * sin) / depth / (tanHalf * aspect)) * (W / 2);
    const y = ((px * sin + py * cos) / depth / tanHalf) * (H / 2);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY };
}

function scheduleLandingFrame() {
  cancelAnimationFrame(landingFrameRaf);
  landingFrameRaf = requestAnimationFrame(frameLandingCraft);
}

// Fits Voyager inside the open #poster-stage (the gap between the poster header and footer):
// picks the view roll that lets the craft grow largest, then scales it to fill the stage and
// shifts the projection so it is centred there. Runs on load, resize and stage size changes.
function frameLandingCraft() {
  if (!landingCraft || !craftFitPoints || isARMode || !sm.is(STATE.READY)) return;

  const W = window.innerWidth;
  const H = window.innerHeight;
  if (W <= 0 || H <= 0) return;

  const stage = document.getElementById('poster-stage');
  let rect = stage ? stage.getBoundingClientRect() : null;
  if (!rect || rect.width < 40 || rect.height < 40) {
    rect = { left: 0, top: H * 0.2, width: W, height: H * 0.45 }; // screen hidden: sane fallback
  }

  const aspect = W / H;
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(READY_FOV / 2));
  const maxW = rect.width * READY_FIT_MARGIN;
  const maxH = rect.height * READY_FIT_MARGIN;
  const fits = (e) => e && e.maxX - e.minX <= maxW && e.maxY - e.minY <= maxH;

  let best = null;
  for (const roll of READY_ROLL_CANDIDATES) {
    let lo = 0.2;
    let hi = 8;
    for (let i = 0; i < 26; i++) {
      const mid = (lo + hi) / 2;
      if (fits(measureCraftExtents(mid, roll, tanHalf, aspect, W, H))) lo = mid;
      else hi = mid;
    }
    if (!best || lo > best.k * 1.02) best = { k: lo, roll }; // prefer the flatter pose unless clearly bigger
  }

  const e = measureCraftExtents(best.k, best.roll, tanHalf, aspect, W, H);
  if (!e) return;
  const shiftX = rect.left + rect.width / 2 - (W / 2 + (e.minX + e.maxX) / 2);
  const shiftY = rect.top + rect.height / 2 - (H / 2 - (e.minY + e.maxY) / 2);

  landingCraftReadyScale = landingCraftBaseScale * best.k;
  landingCraft.scale.setScalar(landingCraftReadyScale);

  camera.fov = READY_FOV;
  camera.aspect = aspect;
  camera.position.set(0, 0, READY_DISTANCE);
  camera.rotation.set(0, 0, -best.roll); // tilting the view by -roll tilts the craft by +roll
  camera.setViewOffset(W, H, -shiftX, -shiftY, W, H);
  camera.updateProjectionMatrix();
}

function cacheCraftMaterials(root) {
  craftMaterials.length = 0;
  if (!craftWireMat) {
    craftWireMat = new THREE.MeshBasicMaterial({
      color: 0xf2b84b, // phosphor amber wireframe — matches --gold in style.css
      wireframe: true,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
  }

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (obj.userData.isCraftOverlay) return; // never re-process an overlay mesh as a source mesh
    if (Array.isArray(obj.material)) return;
    const orig = obj.material;
    const flat = new THREE.MeshBasicMaterial({
      color: orig.color ? orig.color.clone() : new THREE.Color(0xd8dde6),
      map: orig.map || null,
      transparent: true, // permanent: only its opacity is animated, so it never needs a program rebuild
      opacity: orig.opacity ?? 1,
      side: orig.side ?? THREE.FrontSide,
      depthWrite: false,
    });

    // Overlay mesh (same geometry, child of obj so it inherits its transform) used only
    // during a stage crossfade so two materials can be visible — and blended — at once.
    const overlay = new THREE.Mesh(obj.geometry, flat);
    overlay.renderOrder = (obj.renderOrder || 0) + 1;
    overlay.visible = false;
    overlay.userData.isCraftOverlay = true;
    overlay.matrixAutoUpdate = false; // identity local transform; never needs recomputing
    obj.add(overlay);

    craftMaterials.push({
      mesh: obj,
      orig,
      origTransparent: Boolean(orig.transparent),
      origOpacity: orig.opacity ?? 1,
      wireBaseOpacity: 0.82,
      flatBaseOpacity: orig.opacity ?? 1,
      origBaseOpacity: orig.opacity ?? 1,
      wire: craftWireMat,
      flat,
      overlay,
    });
  });
}

function applyCraftMaterialStage(stage) {
  // stage: 1 = gold wireframe, 2 = flat unlit, 3 = full PBR
  // One-shot helper (state transitions only). It never touches `transparent`;
  // see setCraftFadeEnabled() for that.
  craftMaterials.forEach((entry) => {
    entry.overlay.visible = false;
    if (stage === 1) {
      entry.wire.opacity = entry.wireBaseOpacity;
      entry.mesh.material = entry.wire;
    } else if (stage === 2) {
      entry.flat.opacity = entry.flatBaseOpacity;
      entry.mesh.material = entry.flat;
    } else {
      entry.orig.opacity = entry.origBaseOpacity;
      entry.mesh.material = entry.orig;
    }
  });
}

// Flips the PBR materials' `transparent` flag. Changing it alters the shader program
// (the OPAQUE define), so it needs `needsUpdate = true` and must NEVER run per frame.
// Call with `true` once when a fade begins and with `false` once when it ends; both calls
// are idempotent and only rebuild materials whose flag actually changes.
function setCraftFadeEnabled(on) {
  craftMaterials.forEach((entry) => {
    const target = on ? true : entry.origTransparent;
    if (entry.orig.transparent !== target) {
      entry.orig.transparent = target;
      entry.orig.needsUpdate = true;
    }
  });
}

// Smooth opacity crossfade across the 3 stages (wireframe -> flat unlit -> full PBR) instead
// of an instant material swap. `progress` is the eased 0..1 position within stage 1.
// Per-frame safe: only assigns opacities, materials and overlay visibility. Requires
// setCraftFadeEnabled(true) to have been called at the start of the sequence.
function applyCraftMaterialBlend(progress) {
  let phase = 'wire';
  let mix = 0;
  if (progress <= 0.26) {
    phase = 'wire';
  } else if (progress < 0.42) {
    phase = 'wire-to-flat';
    mix = smoothstep(0.26, 0.42, progress);
  } else if (progress <= 0.62) {
    phase = 'flat';
  } else if (progress < 0.80) {
    phase = 'flat-to-full';
    mix = smoothstep(0.62, 0.80, progress);
  } else {
    phase = 'full';
  }

  craftMaterials.forEach((entry) => {
    if (phase === 'wire') {
      entry.wire.opacity = entry.wireBaseOpacity;
      entry.mesh.material = entry.wire;
      entry.overlay.visible = false;
    } else if (phase === 'wire-to-flat') {
      const overlayOpacity = (1 - mix) * entry.wireBaseOpacity;
      entry.flat.opacity = mix * entry.flatBaseOpacity;
      entry.wire.opacity = overlayOpacity;
      entry.mesh.material = entry.flat;
      entry.overlay.material = entry.wire;
      entry.overlay.visible = overlayOpacity > 0;
    } else if (phase === 'flat') {
      entry.flat.opacity = entry.flatBaseOpacity;
      entry.mesh.material = entry.flat;
      entry.overlay.visible = false;
    } else if (phase === 'flat-to-full') {
      const overlayOpacity = (1 - mix) * entry.flatBaseOpacity;
      entry.orig.opacity = mix * entry.origBaseOpacity;
      entry.flat.opacity = overlayOpacity;
      entry.mesh.material = entry.orig;
      entry.overlay.material = entry.flat;
      entry.overlay.visible = overlayOpacity > 0;
    } else {
      entry.orig.opacity = entry.origBaseOpacity;
      entry.mesh.material = entry.orig;
      entry.overlay.visible = false;
    }
  });
}

// Per-frame safe: only animates `opacity`. The caller must have enabled
// setCraftFadeEnabled(true) beforehand for alpha < 1 to actually blend.
function setCraftOpacity(alpha) {
  const clamped = Math.max(0, Math.min(1, alpha));
  craftMaterials.forEach((entry) => {
    entry.orig.opacity = entry.origOpacity * clamped;
  });
}

function attachRadioSignalRings(craftModel) {
  radioSignalRings.length = 0;
  const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48).rotateX(-Math.PI / 2);
  const colors = [0xf2b84b, 0x6cd4ff, 0xf2b84b]; // phosphor amber + cyan, matches --gold/--cyan
  for (let i = 0; i < 3; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: colors[i],
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, mat);
    // Dish aperture sits around (0, 2.25, 0) in Voyager.glb _root space facing +Y
    ring.position.set(0, 2.3, 0);
    craftModel.add(ring);
    radioSignalRings.push({ mesh: ring, mat, phaseOffset: i / 3 });
  }
}

function setRadioRingsVisible(visible) {
  radioSignalRings.forEach(({ mesh, mat }) => {
    mesh.visible = visible;
    if (!visible) mat.opacity = 0;
  });
}

/* -------------------------------- AR Setup ------------------------------- */

async function setupARSupport() {
  const startARBtn = document.getElementById('btn-start-ar');
  const startNote = document.getElementById('ar-unsupported-note');

  const supported =
    navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false));

  if (!supported) {
    startARBtn.classList.add('hidden');
    startNote.classList.remove('hidden');
  }

  startARBtn.addEventListener('click', () => startAR());
  document.getElementById('btn-start-3d').addEventListener('click', () => startDesktopFallback());

  renderer.xr.addEventListener('sessionstart', () => {
    isStartingAR = false;
    camera.clearViewOffset();
    showScreen('scanning');
    sm.transition(STATE.SCANNING);
    document.getElementById('btn-exit-ar-hud')?.classList.remove('hidden'); // AR-only control
    if (landingCraft) {
      landingCraft.visible = false;
      setRadioRingsVisible(false);
    }
    if (starfieldPoints) starfieldPoints.visible = false;
    scene.background = null;
  });

  renderer.xr.addEventListener('sessionend', () => {
    isARMode = false;
    isStartingAR = false;
    // The XR session has already ended, so its native handles are dead: only drop the JS
    // references. Never call hitTestSource.cancel() / anchoredSpace.delete() here.
    hitTestSourceRequested = false;
    hitTestSource = null;
    placementGeneration++;
    anchoredSpace = null;
    document.getElementById('btn-exit-ar-hud')?.classList.add('hidden');

    recordDragActive = false;
    tapRotateActive = false;

    cancelMaterializing();
    recordGroup.visible = false;
    reticle.visible = false;
    hologram.reset();
    clearPlaybackTimers();
    stopModuleAudio();
    hideExploringUI();
    restoreCoverOverlay();

    scene.background = new THREE.Color(0x0b0e14);
    if (starfieldPoints) starfieldPoints.visible = true;
    sm.transition(STATE.READY);
    showScreen('ready');
    frameLandingCraft(); // restores the READY camera (fov, roll, view offset) after AR/desktop use

    // XR is no longer presenting, so one deferred resize is safe; this re-syncs the canvas
    // to the final (bars-restored) viewport without touching it mid-exit.
    requestAnimationFrame(() => onResize());
  });
}

async function startAR() {
  if (!navigator.xr || isStartingAR || isARMode) return;
  isStartingAR = true;
  isARMode = true;
  if (controls) controls.enabled = false;

  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'],
      optionalFeatures: ['anchors', 'dom-overlay'],
      domOverlay: { root: document.getElementById('overlay') },
    });
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
  } catch (err) {
    isARMode = false;
    isStartingAR = false;
    console.error('Failed to start AR session:', err);
    alert('Tidak dapat memulai sesi AR. Pastikan perangkat & browser mendukung WebXR AR, dan coba lagi.');
  }
}

function startDesktopFallback() {
  isARMode = false;
  showScreen(null);

  // Leave the READY poster camera (telephoto, rolled, view-offset) for the normal desk camera.
  camera.clearViewOffset();
  camera.fov = 60;
  camera.rotation.set(0, 0, 0);
  camera.updateProjectionMatrix();

  if (!controls) {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 0.35;
    controls.maxDistance = 1.9;
    controls.maxPolarAngle = Math.PI * 0.56;
  }
  controls.enabled = true;
  camera.position.set(0, 0.28, 0.86);
  controls.target.set(0, 0.22, 0);
  controls.update();

  scene.background = new THREE.Color(0x0b0e14);
  if (starfieldPoints) starfieldPoints.visible = true;
  placeRecordAt(new THREE.Vector3(0, 0, 0));
}

function onPointerMove(e) {
  if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
  pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
}

// PointsMaterial's size attenuation uses (drawing-buffer height / 2); keep that in sync on resize.
function updateStarfieldScale() {
  if (!starMat || !renderer) return;
  renderer.getDrawingBufferSize(_drawSize);
  starMat.uniforms.uScale.value = _drawSize.y * 0.5;
}

function createDriftingStarfield() {
  const count = STAR_COUNT;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const speeds = new Float32Array(count);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xffe8b8),
    new THREE.Color(0xbce8ff),
  ];

  for (let i = 0; i < count; i++) {
    // 3 depth layers: far, mid, near
    const layer = i % 3;
    const z = STAR_Z_MIN + Math.random() * STAR_DEPTH;
    positions[i * 3] = (Math.random() - 0.5) * 16;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 2] = z;

    speeds[i] = layer === 0 ? 0.12 : layer === 1 ? 0.26 : 0.44;

    const c = palette[i % palette.length];
    const brightness = 0.45 + Math.random() * 0.55;
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = spriteCanvas.height = 32;
  const ctx = spriteCanvas.getContext('2d');
  const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 32);

  const spriteTex = new THREE.CanvasTexture(spriteCanvas);
  spriteTex.colorSpace = THREE.SRGBColorSpace;

  starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSize: { value: 0.048 },
      uScale: { value: 1 },
      uZMin: { value: STAR_Z_MIN },
      uDepth: { value: STAR_DEPTH },
      uMap: { value: spriteTex },
      uOpacity: { value: 0.9 },
    },
    vertexShader: STAR_VERT,
    fragmentShader: STAR_FRAG,
    transparent: true,
    depthWrite: false,
  });
  updateStarfieldScale();

  const points = new THREE.Points(geo, starMat);
  points.name = 'Drifting_Starfield';
  return points;
}

// Stars drift entirely in the vertex shader; the CPU only publishes the clock.
function updateStarfield(elapsed) {
  if (!starMat || prefersReducedMotion) return;
  starMat.uniforms.uTime.value = elapsed;
}

/* ------------------------------ Main Loop -------------------------------- */

function animate(_, frame) {
  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  if (isARMode && frame) {
    const session = renderer.xr.getSession();
    const referenceSpace = renderer.xr.getReferenceSpace();

    if (!hitTestSourceRequested) {
      session.requestReferenceSpace('viewer').then((viewerSpace) => {
        session.requestHitTestSource({ space: viewerSpace }).then((source) => {
          // Session may have ended while this was pending: never keep a dead source around.
          if (!isARMode || renderer.xr.getSession() !== session) return;
          hitTestSource = source;
        });
      });
      session.addEventListener('end', () => {
        hitTestSourceRequested = false;
        hitTestSource = null;
      });
      hitTestSourceRequested = true;
    }

    if (hitTestSource && sm.is(STATE.SCANNING)) {
      const results = frame.getHitTestResults(hitTestSource);
      if (results.length > 0) {
        const hit = results[0];
        const pose = hit.getPose(referenceSpace);
        const p = pose.transform.position;

        _hitTarget.set(p.x, p.y, p.z);
        if (!reticle.visible) {
          reticle.position.copy(_hitTarget);
        } else {
          reticle.position.lerp(_hitTarget, 0.25);
        }
        // Geometry already bakes rotateX(-Math.PI/2); do not double-rotate.
        reticle.rotation.set(0, 0, 0);
        reticle.visible = true;
        reticle.updateMatrix();

        reticle.userData.lastHit = hit;
        lastHitTimestamp = performance.now();
        if (btnPlace) btnPlace.disabled = false;
      } else {
        // ~600ms grace period: ignore a 1-frame tracking flicker instead of immediately
        // hiding the reticle / disabling placement.
        if (performance.now() - lastHitTimestamp > HIT_TEST_GRACE_MS) {
          reticle.visible = false;
          if (btnPlace) btnPlace.disabled = true;
        }
      }
    } else if (btnPlace && sm.is(STATE.SCANNING)) {
      btnPlace.disabled = true;
    }

    if (anchoredSpace && !sm.is(STATE.SCANNING)) {
      const anchorPose = frame.getPose(anchoredSpace.anchorSpace, referenceSpace);
      if (anchorPose) {
        recordGroup.position.copy(anchorPose.transform.position);
      }
    }
  }

  if (controls && controls.enabled && !isARMode) {
    controls.update();
  }

  if (cameraFillLight) {
    cameraFillLight.position.copy(camera.position);
  }

  if (starfieldPoints && starfieldPoints.visible) {
    updateStarfield(elapsed);
  }

  if (landingCraft && sm.is(STATE.READY)) {
    landingCraft.visible = true;
    landingCraft.scale.setScalar(landingCraftReadyScale);

    // Smooth pointer parallax + slow weightless interstellar drift (no turntable spin)
    pointerCurrent.lerp(pointerTarget, Math.min(delta * 3.0, 1));
    if (!prefersReducedMotion) {
      landingCraft.position.set(
        landingCraftReadyPos.x + Math.cos(elapsed * 0.42) * 0.009 + pointerCurrent.x * 0.015,
        landingCraftReadyPos.y + Math.sin(elapsed * 0.65) * 0.014 - pointerCurrent.y * 0.012,
        landingCraftReadyPos.z,
      );
      driftEuler.set(
        Math.sin(elapsed * 0.45) * 0.022 + pointerCurrent.y * 0.045,
        Math.cos(elapsed * 0.35) * 0.02 + pointerCurrent.x * 0.055,
        Math.sin(elapsed * 0.3) * 0.018,
      );
      driftQuat.setFromEuler(driftEuler);
      landingCraft.quaternion.copy(landingCraftBaseQuat).multiply(driftQuat);

      // Subtle expanding radio-signal rings from the high-gain dish
      radioSignalRings.forEach(({ mesh, mat, phaseOffset }) => {
        const p = (elapsed * 0.26 + phaseOffset) % 1;
        const scale = 0.72 + p * 2.45;
        mesh.scale.setScalar(scale);
        mesh.position.y = 2.3 + p * 5.8;
        mat.opacity = Math.sin(p * Math.PI) * 0.24;
      });
    }
  }

  if (materializingActive && sm.is(STATE.MATERIALIZING)) {
    updateMaterialization(delta);
  }

  if (outroActive && sm.is(STATE.OUTRO)) {
    updateOutro(delta);
  }

  if ((sm.is(STATE.EXPLORING) || sm.is(STATE.OUTRO)) && recordGroup.userData.disc && !prefersReducedMotion) {
    recordGroup.userData.disc.rotation.y += delta * 0.06;
  }

  if (tapRotateActive) {
    tapRotateElapsed += delta;
    const t = Math.min(tapRotateElapsed / RECORD_TAP_ROTATE_DURATION, 1);
    recordGroup.rotation.y = tapRotateStartY + (tapRotateTargetY - tapRotateStartY) * easeOutCubic(t);
    if (t >= 1) tapRotateActive = false;
  }

  if (auraMesh) {
    auraMesh.recolor.lerp(auraTargetColor, Math.min(delta * 2.5, 1));
    if (!prefersReducedMotion) {
      auraMesh.rotation.y += delta * 0.03;
    }
  }

  // Bab 4: pulse Cover_Engraving_Overlay gold emission to highlight Pulsar Map & U-238
  updateCoverOverlayPulse(elapsed);

  if (hologram) {
    hologram.group.position.copy(recordGroup.position);
    hologram.group.rotation.y = recordGroup.rotation.y;
    hologram.update(camera, delta, elapsed);
  }

  renderer.render(scene, camera);
}

/* ------------------------- 3-Stage Materialization ----------------------- */

// Final Polish Pass: ~5.0s total (was 3.8s) so the wireframe → flat → full crossfade reads
// clearly instead of snapping between stages.
const MATERIALIZE_STAGE1_DURATION = 3.0; // craft wire -> flat -> full crossfade
const MATERIALIZE_STAGE2_DURATION = 2.0; // craft fades out while the record scales in

function updateMaterialization(delta) {
  const stage1Duration = prefersReducedMotion ? 0.35 : MATERIALIZE_STAGE1_DURATION;
  const stage2Duration = prefersReducedMotion ? 0.35 : MATERIALIZE_STAGE2_DURATION;
  const totalDuration = stage1Duration + stage2Duration;
  materializingElapsed += delta;

  if (materializingElapsed < stage1Duration) {
    // Stage 1 (0.0s - 2.2s): 3-stage materialization ON Voyager.glb above placed desk spot
    const p1 = materializingElapsed / stage1Duration;
    recordGroup.visible = false;

    if (landingCraft) {
      landingCraft.visible = true;
      landingCraft.scale.setScalar(landingCraftDeskScale);
      landingCraft.position.set(
        materializingOrigin.x,
        materializingOrigin.y + 0.24 + Math.sin(p1 * Math.PI) * 0.015,
        materializingOrigin.z,
      );
      landingCraft.quaternion.copy(landingCraftBaseQuat);

      // Smooth opacity crossfade (wireframe overlay -> flat unlit -> full PBR metallic)
      // instead of an instant material swap at fixed thresholds.
      applyCraftMaterialBlend(smoothstep(0, 1, p1));
      materializingStage = p1 < 0.42 ? 1 : p1 < 0.80 ? 2 : 3;
    }
  } else {
    // Stage 2: Voyager fades & drifts away while Golden Record scales 0.25 -> 1.0
    const p2 = Math.min((materializingElapsed - stage1Duration) / stage2Duration, 1);

    if (landingCraft) {
      landingCraft.visible = p2 < 0.95;
      if (materializingStage !== 4) {
        // One-shot Stage 2 setup (also covers "Lewati Intro" jumping straight here):
        // enable transparency once, swap to the PBR material, hide any crossfade overlay.
        materializingStage = 4;
        setCraftFadeEnabled(true);
        applyCraftMaterialStage(3);
      }
      setCraftOpacity(1 - easeInQuad(p2)); // only mat.opacity changes per frame
      landingCraft.position.set(
        materializingOrigin.x + 0.04 * p2,
        materializingOrigin.y + 0.24 + 0.16 * p2,
        materializingOrigin.z - 0.14 * p2,
      );
    }

    recordGroup.visible = true;
    applyMaterialStage(3);
    recordGroup.scale.setScalar(0.25 + 0.75 * easeOutCubic(p2));

    if (auraMesh) {
      auraMesh.scale.setScalar(0.4 + 0.6 * easeOutCubic(p2));
      auraMesh.opacity = easeOutCubic(p2);
    }
  }

  if (materializingElapsed >= totalDuration) {
    materializingActive = false;
    recordGroup.visible = true;
    recordGroup.scale.setScalar(1);
    applyMaterialStage(3);
    if (auraMesh) {
      auraMesh.scale.setScalar(1);
      auraMesh.opacity = 1;
    }
    resetLandingCraft();
    if (landingCraft) landingCraft.visible = false;
    sm.transition(STATE.EXPLORING);
  }
}

// Compact "Lewati Intro" HUD button: jumps straight to the end of the ~5s materialization
// animation instead of waiting it out.
function skipMaterializationIntro() {
  if (!materializingActive) return;
  const stage1Duration = prefersReducedMotion ? 0.35 : MATERIALIZE_STAGE1_DURATION;
  const stage2Duration = prefersReducedMotion ? 0.35 : MATERIALIZE_STAGE2_DURATION;
  materializingElapsed = stage1Duration + stage2Duration;
  updateMaterialization(0);
}

function resetLandingCraft() {
  if (!landingCraft) return;
  applyCraftMaterialStage(3);
  setCraftFadeEnabled(false); // restore entry.origTransparent once (no-op if already restored)
  setCraftOpacity(1);
  landingCraft.scale.setScalar(landingCraftReadyScale);
  landingCraft.position.copy(landingCraftReadyPos);
  landingCraft.quaternion.copy(landingCraftBaseQuat);
  setRadioRingsVisible(sm.is(STATE.READY));
}

function cancelMaterializing() {
  materializingActive = false;
  materializingElapsed = 0;
  materializingStage = 0;
  outroActive = false;
  outroElapsed = 0;
  outroStage = 0;
  if (recordWireMat) recordWireMat.opacity = 0.85;
  recordGroup.scale.setScalar(1);
  if (auraMesh) {
    auraMesh.scale.setScalar(1);
    auraMesh.opacity = 1;
    if (auraMesh.userData.basePos) {
      auraMesh.position.copy(auraMesh.userData.basePos);
    }
  }
  applyMaterialStage(3);

  const vignette = document.getElementById('vignette');
  if (vignette) {
    vignette.classList.remove('active');
    vignette.classList.remove('settled');
    vignette.classList.add('hidden');
  }
  document.getElementById('btn-skip-intro')?.classList.add('hidden');
  resetLandingCraft();
  if (landingCraft) {
    landingCraft.visible = sm.is(STATE.READY);
  }
}

function updateOutro(delta) {
  const totalDuration = prefersReducedMotion ? 0.6 : 3.0;
  outroElapsed += delta;
  const progress = Math.min(outroElapsed / totalDuration, 1);

  // Reverse 3-Stage Materialization: Full PBR -> Flat Unlit -> Gold Wireframe -> Fade Out
  if (progress < 0.32) {
    if (outroStage !== 1) {
      outroStage = 1;
      applyMaterialStage(2);
    }
  } else if (progress < 0.68) {
    if (outroStage !== 2) {
      outroStage = 2;
      applyMaterialStage(1);
      if (recordWireMat) recordWireMat.opacity = 0.85;
    }
    const scaleT = (progress - 0.32) / 0.36;
    recordGroup.scale.setScalar(1 - 0.35 * easeInQuad(scaleT));
  } else {
    if (outroStage !== 3) {
      outroStage = 3;
      applyMaterialStage(1);
    }
    const fadeT = (progress - 0.68) / 0.32;
    if (recordWireMat) {
      recordWireMat.opacity = Math.max(0, 0.85 * (1 - fadeT));
    }
    recordGroup.scale.setScalar(0.65 - 0.4 * easeInQuad(fadeT));
  }

  // Aura drifts upward & dissolves gently as the record departs
  if (auraMesh) {
    const basePos = auraMesh.userData.basePos;
    if (basePos) {
      auraMesh.position.set(basePos.x, basePos.y + 0.1 * progress, basePos.z - 0.04 * progress);
    }
    auraMesh.opacity = Math.max(0, 1 - progress);
    auraMesh.scale.setScalar(1 + 0.25 * progress);
  }

  // Brief Voyager.glb silhouette gliding away into the stars alongside the "Terima Kasih" hologram
  if (landingCraft) {
    landingCraft.visible = progress < 0.98;
    landingCraft.scale.setScalar(landingCraftDeskScale * 0.72);
    landingCraft.quaternion.copy(landingCraftBaseQuat);
    landingCraft.position.set(
      recordGroup.position.x - 0.04 + 0.14 * progress,
      recordGroup.position.y + 0.18 + 0.24 * progress,
      recordGroup.position.z - 0.14 - 0.32 * progress,
    );
    setCraftOpacity(Math.sin(progress * Math.PI) * 0.55);
  }

  if (progress >= 1) {
    outroActive = false;
    recordGroup.visible = false;
    resetLandingCraft();
    if (landingCraft) landingCraft.visible = false;
  }
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuad(t) {
  return t * t;
}

function smoothstep(edge0, edge1, x) {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/* --------------------------- Placement / Confirm ------------------------- */

function attemptPlacement() {
  if (!sm.is(STATE.SCANNING) || !reticle.visible) return;

  const hit = reticle.userData.lastHit;
  const gen = ++placementGeneration;
  const placementPos = reticle.position.clone();

  if (hit && hit.createAnchor) {
    hit
      .createAnchor()
      .then((anchor) => {
        if (gen !== placementGeneration || !sm.is(STATE.SCANNING)) {
          anchor?.delete?.();
          return;
        }
        anchoredSpace = anchor;
        placeRecordAt(placementPos);
      })
      .catch(() => {
        if (gen !== placementGeneration || !sm.is(STATE.SCANNING)) return;
        placeRecordAt(placementPos);
      });
  } else {
    placeRecordAt(placementPos);
  }
}

function placeRecordAt(position) {
  recordGroup.position.copy(position);
  // Auto-face the user at spawn: yaw the disc toward the camera instead of keeping
  // whatever rotation it last had.
  const facingYaw = Math.atan2(camera.position.x - position.x, camera.position.z - position.z);
  recordGroup.rotation.set(0, facingYaw, 0); // upright Y-axis lock
  recordGroup.visible = true;
  reticle.visible = false;

  sm.transition(STATE.MATERIALIZING);
}

/* -------------------------------- UI Wiring ------------------------------ */

function wireUI() {
  document.getElementById('btn-reset').addEventListener('click', resetPlacement);

  document.getElementById('btn-exit-ar').addEventListener('click', exitAR);
  document.getElementById('btn-exit-ar-hud').addEventListener('click', exitAR);

  document.querySelectorAll('.btn-module').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetMod = Number(btn.dataset.module);
      if (sm.is(STATE.OUTRO)) {
        restartFromOutro(targetMod);
      } else {
        activateModule(targetMod);
      }
    });
  });

  document.getElementById('btn-next').addEventListener('click', () => {
    if (sm.is(STATE.OUTRO)) {
      restartFromOutro(CHAPTER_ORDER[0]);
    } else if (currentModule === null) {
      activateModule(CHAPTER_ORDER[0]);
    } else if (currentModule < CHAPTER_ORDER[CHAPTER_ORDER.length - 1]) {
      activateModule(currentModule + 1);
    } else {
      sm.transition(STATE.OUTRO);
    }
  });

  document.getElementById('btn-mute').addEventListener('click', toggleMute);
  document.getElementById('btn-replay').addEventListener('click', () => {
    if (sm.is(STATE.OUTRO)) {
      onEnterOutro();
    } else if (currentModule === null) {
      hologram.showWelcome(PROLOG);
    } else {
      activateModule(currentModule);
    }
  });

  btnPlace = document.getElementById('btn-place');
  btnPlace.addEventListener('click', attemptPlacement);

  wireRecordRotationControls();
  document.getElementById('btn-skip-intro').addEventListener('click', skipMaterializationIntro);
}

function rotateRecordBy(delta) {
  if (!recordGroup) return;
  tapRotateActive = false; // a manual nudge (button or drag) cancels any in-flight tap ease
  recordGroup.rotation.y += delta;
}

function wireRecordRotationControls() {
  const btnLeft = document.getElementById('btn-rotate-left');
  const btnRight = document.getElementById('btn-rotate-right');
  if (btnLeft) btnLeft.addEventListener('click', () => rotateRecordBy(-RECORD_ROTATE_STEP));
  if (btnRight) btnRight.addEventListener('click', () => rotateRecordBy(RECORD_ROTATE_STEP));

  // Touch-to-rotate anywhere on the empty AR camera screen: a horizontal drag spins the
  // disc, and a quick tap (< 6px of movement) nudges it by 45°. Listens on `window` rather
  // than `#overlay` so it works over the live camera feed, but is gated to
  // `isARMode && (EXPLORING || OUTRO)` so Desktop OrbitControls stays completely unaffected.
  const canDragInAR = () => isARMode && (sm.is(STATE.EXPLORING) || sm.is(STATE.OUTRO));
  const isHudTarget = (target) => Boolean(target?.closest?.('button, .story-dock, .hud-top-left'));

  window.addEventListener('pointerdown', (e) => {
    if (!canDragInAR()) return;
    if (isHudTarget(e.target)) return;
    recordDragActive = true;
    recordDragLastX = e.clientX;
    recordDragDistance = 0;
    tapRotateActive = false; // a fresh touch cancels any in-flight tap-rotate ease
  }, { passive: true });

  window.addEventListener('pointermove', (e) => {
    if (!recordDragActive) return;
    if (!canDragInAR()) { recordDragActive = false; return; }
    const dx = e.clientX - recordDragLastX;
    recordDragLastX = e.clientX;
    recordDragDistance += Math.abs(dx);
    rotateRecordBy(dx * RECORD_DRAG_SENSITIVITY);
  }, { passive: true });

  window.addEventListener('pointerup', (e) => {
    if (!recordDragActive) return;
    recordDragActive = false;
    if (!canDragInAR() || isHudTarget(e.target)) return;
    if (recordDragDistance < RECORD_TAP_MAX_DRAG_PX) {
      startTapRotate(RECORD_TAP_ROTATE_STEP);
    }
  }, { passive: true });

  ['pointercancel', 'pointerleave'].forEach((evt) => {
    window.addEventListener(evt, () => {
      recordDragActive = false;
    }, { passive: true });
  });
}

function startTapRotate(delta) {
  tapRotateActive = true;
  tapRotateElapsed = 0;
  tapRotateStartY = recordGroup.rotation.y;
  tapRotateTargetY = recordGroup.rotation.y + delta;
}

function toggleMute() {
  isMuted = !isMuted;
  const audioEl = document.getElementById('module-audio');
  audioEl.muted = isMuted;
  setPlaceholderMuted(isMuted);

  const btn = document.getElementById('btn-mute');
  const icon = document.getElementById('mute-icon');
  if (btn) {
    btn.setAttribute('aria-pressed', String(isMuted));
    btn.setAttribute('aria-label', isMuted ? 'Aktifkan suara' : 'Bisukan audio');
  }
  if (icon) {
    icon.textContent = isMuted ? '🔇' : '🔊';
  }
}

let isExitingAR = false;

// Clean user-initiated exit (HUD "KELUAR AR" buttons) so nobody has to rely on Android's Back gesture.
async function exitAR() {
  if (isExitingAR) return;
  const session = renderer.xr.getSession();
  if (!session) return;
  isExitingAR = true;
  const exitBtns = document.querySelectorAll('#btn-exit-ar, #btn-exit-ar-hud');
  exitBtns.forEach((b) => { b.disabled = true; });
  try {
    placementGeneration++; // invalidate any in-flight createAnchor() promise
    clearPlaybackTimers();
    stopModuleAudio();
    try { anchoredSpace?.delete?.(); } catch {} // session still active: safe to release
    anchoredSpace = null;
    await renderer.xr.getSession()?.end(); // sessionend handler does the rest of the cleanup
  } catch (err) {
    console.warn('Gagal menutup sesi AR:', err); // e.g. already ended natively
  } finally {
    isExitingAR = false;
    exitBtns.forEach((b) => { b.disabled = false; });
  }
}

function resetPlacement() {
  placementGeneration++;
  cancelMaterializing();
  try { anchoredSpace?.delete?.(); } catch {} // session is still active here, so this is safe
  anchoredSpace = null;

  clearPlaybackTimers();
  stopModuleAudio();
  restoreCoverOverlay();
  currentModule = null;

  if (isARMode) {
    recordGroup.visible = false;
    hologram.reset();
    hideExploringUI();
    sm.transition(STATE.SCANNING);
    showScreen('scanning');
  } else {
    // Desktop fallback: reset story back to Prolog Welcome & recenter camera
    if (controls) {
      camera.position.set(0, 0.28, 0.86);
      controls.target.set(0, 0.22, 0);
      controls.update();
    }
    recordGroup.visible = true;
    skipPrologOnExplore = false;
    if (sm.is(STATE.OUTRO)) {
      sm.transition(STATE.EXPLORING);
    } else {
      showPrologWelcome();
    }
  }
}

function showScreen(name) {
  ['ready', 'scanning', 'exploring'].forEach((s) => {
    document.getElementById(`screen-${s}`).classList.toggle('hidden', s !== name);
  });
}

/* ------------------------------ State Handlers --------------------------- */

function onEnterReady() {
  resetLandingCraft();
  if (landingCraft) {
    landingCraft.visible = true;
    setRadioRingsVisible(true);
  }
}

function onEnterScanning() {
  document.getElementById('btn-reset').classList.add('hidden');
  lastHitTimestamp = 0; // fresh scan session: no stale grace period carried over
  if (landingCraft) {
    landingCraft.visible = false;
    setRadioRingsVisible(false);
  }
  if (btnPlace) btnPlace.disabled = true;
  showScreen('scanning');
}

function onEnterMaterializing() {
  showScreen(null);
  hologram.reset();

  const vignette = document.getElementById('vignette');
  vignette.classList.remove('hidden', 'settled');
  // Next rAF so CSS transition animates smoothly from transparent -> ~0.72 at the edges
  requestAnimationFrame(() => vignette.classList.add('active'));

  if (!prefersReducedMotion) {
    document.getElementById('btn-skip-intro')?.classList.remove('hidden');
  }

  outroActive = false;
  if (recordWireMat) recordWireMat.opacity = 0.85;
  if (auraMesh) {
    auraMesh.opacity = 0;
    auraMesh.scale.setScalar(0.4);
    if (auraMesh.userData.basePos) {
      auraMesh.position.copy(auraMesh.userData.basePos);
    }
  }

  materializingOrigin.copy(recordGroup.position);
  materializingElapsed = 0;
  materializingStage = 0;
  materializingActive = true;

  // Stage 1 begins with Voyager.glb materializing above the placed spot;
  // recordGroup reveals & zooms in during Stage 2.
  recordGroup.visible = false;
  recordGroup.scale.setScalar(0.25);
  applyMaterialStage(3);

  if (landingCraft) {
    landingCraft.visible = true;
    setRadioRingsVisible(false);
    landingCraft.scale.setScalar(landingCraftDeskScale);
    landingCraft.position.set(
      materializingOrigin.x,
      materializingOrigin.y + 0.24,
      materializingOrigin.z,
    );
    landingCraft.quaternion.copy(landingCraftBaseQuat);
    setCraftOpacity(1);
    applyCraftMaterialStage(1);
    setCraftFadeEnabled(true); // once: stage 1 blend + stage 2 fade only animate opacity
  }
}

function onEnterExploring() {
  const vignette = document.getElementById('vignette');
  vignette.classList.remove('active');
  // Settle to the steady, lighter room-darkening level for the rest of the exploring state
  // (kept, not hidden, so gold & holograms keep popping against a real AR room).
  vignette.classList.remove('hidden');
  vignette.classList.add('settled');
  document.getElementById('btn-skip-intro')?.classList.add('hidden');

  if (landingCraft) setRadioRingsVisible(false);
  showScreen('exploring');
  document.getElementById('btn-reset').classList.remove('hidden');
  if (skipPrologOnExplore) {
    skipPrologOnExplore = false;
    return;
  }
  showPrologWelcome();
}

function onEnterOutro() {
  clearPlaybackTimers();
  stopModuleAudio();
  restoreCoverOverlay();
  currentModule = null;

  document.documentElement.style.setProperty('--accent', OUTRO.auraColor);
  auraTargetColor.set(OUTRO.auraColor);

  document.getElementById('story-progress').textContent = 'EPILOG';
  document.getElementById('story-title').textContent = OUTRO.title;
  document.getElementById('btn-next').textContent = 'Mulai Ulang Kisah ⟲';

  document.querySelectorAll('.btn-module').forEach((b) => {
    b.classList.remove('active');
    b.removeAttribute('aria-current');
  });

  hologram.showOutro(OUTRO);
  announceSR(OUTRO.lines.join(' '));

  // Reverse materialization sequence on the record & aura
  recordGroup.visible = true;
  recordGroup.scale.setScalar(1);
  applyMaterialStage(3);
  if (recordWireMat) recordWireMat.opacity = 0.85;
  if (auraMesh) {
    auraMesh.opacity = 1;
    auraMesh.scale.setScalar(1);
    if (auraMesh.userData.basePos) {
      auraMesh.position.copy(auraMesh.userData.basePos);
    }
  }
  outroElapsed = 0;
  outroStage = 0;
  outroActive = true;

  // One-shot Voyager silhouette setup: no per-frame material or ring-visibility work.
  if (landingCraft) {
    setRadioRingsVisible(false);
    setCraftFadeEnabled(true);
    applyCraftMaterialStage(3);
  }
}

function restartFromOutro(moduleId) {
  outroActive = false;
  outroElapsed = 0;
  outroStage = 0;
  if (recordWireMat) recordWireMat.opacity = 0.85;
  recordGroup.visible = true;
  recordGroup.scale.setScalar(1);
  applyMaterialStage(3);
  resetLandingCraft();
  if (landingCraft) landingCraft.visible = false;
  if (auraMesh) {
    auraMesh.opacity = 1;
    auraMesh.scale.setScalar(1);
    if (auraMesh.userData.basePos) {
      auraMesh.position.copy(auraMesh.userData.basePos);
    }
  }
  skipPrologOnExplore = true;
  sm.transition(STATE.EXPLORING);
  activateModule(moduleId);
}

function hideExploringUI() {
  document.getElementById('screen-exploring').classList.add('hidden');
  document.getElementById('btn-reset').classList.add('hidden');
}

function showPrologWelcome() {
  currentModule = null;
  document.documentElement.style.setProperty('--accent', '#F2B84B');
  auraTargetColor.set('#F2B84B');
  restoreCoverOverlay();

  document.getElementById('story-progress').textContent = 'PROLOG';
  document.getElementById('story-title').textContent = PROLOG.welcomeTitle;
  document.getElementById('btn-next').textContent = 'Mulai Kisah: Bab 1 →';

  document.querySelectorAll('.btn-module').forEach((b) => {
    b.classList.remove('active');
    b.removeAttribute('aria-current');
  });

  hologram.showWelcome(PROLOG);
  announceSR('Piringan Emas Voyager telah hadir. Tekan Mulai Kisah Bab 1 untuk mendengarkan.');
}

/* -------------------------------- Chapters ------------------------------- */

function activateModule(id) {
  const mod = MODULES[id];
  if (!mod) return;
  currentModule = id;

  document.documentElement.style.setProperty('--accent', mod.auraColor);
  auraTargetColor.set(mod.auraColor);
  hologram.setAccentColor(mod.auraColor);
  hologram.setVisible(true);

  if (!mod.highlightEngraving) {
    restoreCoverOverlay();
  }

  // Update bottom story dock
  document.getElementById('story-progress').textContent = mod.chapterLabel;
  document.getElementById('story-title').textContent = `${mod.chapterHook} — ${mod.title}`;
  document.getElementById('btn-next').textContent =
    id < CHAPTER_ORDER[CHAPTER_ORDER.length - 1]
      ? 'Lanjut: Bab Berikutnya →'
      : 'Akhiri Perjalanan →';

  document.querySelectorAll('.btn-module').forEach((btn) => {
    const active = Number(btn.dataset.module) === id;
    btn.classList.toggle('active', active);
    if (active) btn.setAttribute('aria-current', 'step');
    else btn.removeAttribute('aria-current');
  });

  // Stop any prior playback & timers before starting new chapter
  clearPlaybackTimers();
  stopModuleAudio();
  lastLineIdx = -1;
  lastImageIdx = -1;

  // Render initial state immediately at t=0
  syncMediaAtTime(mod, 0);

  const audioEl = document.getElementById('module-audio');
  audioEl.muted = isMuted;

  if (mod.audioPlaceholder) {
    startPlaceholderPlayback(mod);
  } else {
    audioFallbackActive = false;
    audioEl.src = assetUrl(mod.audioSrc);
    audioEl.ontimeupdate = () => {
      if (currentModule === id && !audioFallbackActive) {
        syncMediaAtTime(mod, audioEl.currentTime);
      }
    };
    audioEl.onerror = () => {
      if (currentModule === id && !audioFallbackActive) {
        console.warn(`Missing or failed audio (${mod.audioSrc}), falling back to placeholder synth.`);
        audioFallbackActive = true;
        startPlaceholderPlayback(mod);
      }
    };
    audioEl.play().catch((err) => {
      console.warn('Audio play blocked until user gesture:', err);
    });
  }
}

function startPlaceholderPlayback(mod) {
  startPlaceholderSoundscape(mod.id);
  const startTimeMs = performance.now();
  playbackInterval = setInterval(() => {
    if (currentModule !== mod.id) return;
    const elapsedSec = (performance.now() - startTimeMs) / 1000;
    syncMediaAtTime(mod, elapsedSec);
    if (elapsedSec > (mod.durationHint || 45) + 4) {
      clearPlaybackTimers();
    }
  }, 150);
}

function syncMediaAtTime(mod, elapsedSec) {
  // 1. Transcript sync
  const lines = mod.transcript || [];
  let lineIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time <= elapsedSec) lineIdx = i;
    else break;
  }
  if (lineIdx < 0 && lines.length > 0) lineIdx = 0;

  if (lineIdx !== lastLineIdx && lineIdx >= 0) {
    lastLineIdx = lineIdx;
    const visibleLines = lines.slice(0, lineIdx + 1).map((l) => l.text);

    // Latest speaker tag up to lineIdx
    let speakerBadge = mod.title.toUpperCase();
    for (let i = lineIdx; i >= 0; i--) {
      if (lines[i].speaker) {
        speakerBadge = lines[i].speaker;
        break;
      }
    }

    hologram.redrawTranscript({
      header: `${mod.chapterLabel.toUpperCase()} · ${mod.chapterHook.toUpperCase()}`,
      badge: speakerBadge,
      lines: visibleLines,
      highlightLast: true,
    });
    announceSR(lines[lineIdx].text);
  }

  // 2. Hologram image/portrait card sync
  const images = mod.images || [];
  let imgIdx = -1;
  for (let i = 0; i < images.length; i++) {
    if (images[i].time <= elapsedSec) imgIdx = i;
    else break;
  }
  if (imgIdx < 0 && images.length > 0) imgIdx = 0;

  if (imgIdx !== lastImageIdx && imgIdx >= 0) {
    lastImageIdx = imgIdx;
    hologram.setImageCard(images[imgIdx]);
  }
}

function updateCoverOverlayPulse(elapsed) {
  if (coverOverlayMaterials.length === 0) return;
  const active = sm.is(STATE.EXPLORING) && currentModule === 4;
  if (!active) {
    // Reset emissive state once when leaving Bab 4, then do nothing in READY / SCANNING / Bab 1-3.
    if (coverOverlayPulseActive) restoreCoverOverlay();
    return;
  }
  coverOverlayPulseActive = true;
  const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
  coverOverlayMaterials.forEach(({ mat, origIntensity }) => {
    mat.emissive.setHex(0xffd97d);
    mat.emissiveIntensity = origIntensity + 1.9 * pulse;
  });
}

function restoreCoverOverlay() {
  coverOverlayPulseActive = false;
  coverOverlayMaterials.forEach(({ mat, origEmissive, origIntensity }) => {
    mat.emissive.copy(origEmissive);
    mat.emissiveIntensity = origIntensity;
  });
}

function clearPlaybackTimers() {
  if (playbackInterval) {
    clearInterval(playbackInterval);
    playbackInterval = null;
  }
}

function stopModuleAudio() {
  stopPlaceholderSoundscape();
  const audioEl = document.getElementById('module-audio');
  if (audioEl) {
    audioEl.ontimeupdate = null;
    audioEl.onerror = null;
    audioEl.onended = null;
    audioEl.pause();
    audioEl.currentTime = 0;
  }
}

function announceSR(text) {
  const el = document.getElementById('sr-announcer');
  if (el) el.textContent = text;
}

/* --------------------------------- Resize -------------------------------- */

function onResize() {
  // Android Chrome fires resize while the system bars animate during AR exit; calling
  // renderer.setSize() then can crash the tab ("Aw, Snap!"). XR owns the drawing buffer
  // while presenting, so just skip. sessionend schedules one safe resize afterwards.
  if (renderer?.xr?.isPresenting) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateStarfieldScale();
  if (sm.is(STATE.READY) && !isARMode) scheduleLandingFrame();
}