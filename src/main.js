import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATE, StateMachine } from './state.js';
import { createSparkRenderer, createPastelAura } from './aura.js';
import { createHologramSystem } from './hologram.js';
import {
  startPlaceholderSoundscape,
  stopPlaceholderSoundscape,
  setPlaceholderMuted,
} from './audioPlaceholder.js';
import { CHAPTER_ORDER, MODULES, PROLOG, OUTRO } from './data.js';

let renderer, scene, camera;
let reticle, recordGroup, hitTestSource = null, hitTestSourceRequested = false;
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
let landingCraftReadyScale = 1;
let landingCraftDeskScale = 1;
const landingCraftReadyPos = new THREE.Vector3(-0.04, 0.22, 0);
const landingCraftBaseQuat = new THREE.Quaternion();
const craftMaterials = []; // { mesh, orig, origTransparent, origOpacity, wire, flat }
let craftWireMat = null;
const radioSignalRings = []; // { mesh, mat, phaseOffset }

let starfieldPoints = null;
let starSpeeds = null;
const pointerTarget = new THREE.Vector2(0, 0);
const pointerCurrent = new THREE.Vector2(0, 0);
const driftEuler = new THREE.Euler();
const driftQuat = new THREE.Quaternion();

let sparkRenderer;
let auraMesh;
let hologram;
const auraTargetColor = new THREE.Color(0xf6c453);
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 50);
  camera.position.set(0, 0.14, 1.55);
  camera.lookAt(0, 0.14, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  sparkRenderer = createSparkRenderer(renderer);
  scene.add(sparkRenderer);

  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(0.5, 1, 0.3);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffffff, 0.45));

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

  scene.background = new THREE.Color(0x05070f);
  starfieldPoints = createDriftingStarfield();
  scene.add(starfieldPoints);

  window.addEventListener('resize', onResize);
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  wireUI();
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
  disc.position.y = 0.08;
  group.add(disc);

  const standGeo = new THREE.CylinderGeometry(0.05, 0.07, 0.08, 32);
  const standMat = new THREE.MeshStandardMaterial({
    color: 0x333333,
    metalness: 0.3,
    roughness: 0.6,
  });
  const stand = new THREE.Mesh(standGeo, standMat);
  stand.name = 'Stand_Base';
  stand.position.y = 0.04;
  group.add(stand);

  group.userData.disc = disc;
  return group;
}

function createReticle() {
  const group = new THREE.Group();

  const discGeo = new THREE.CircleGeometry(0.14, 48).rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: 0xf6c453,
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
      color: 0xf6c453,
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

    // Compute unscaled bounds so we can derive both READY (~0.72m) and Desk (~0.38m) scales
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    landingCraftReadyScale = 0.72 / maxDim;
    landingCraftDeskScale = 0.38 / maxDim;

    // Offset slightly toward the bus/dish so the dish anchors center-left while
    // the long magnetometer boom sweeps diagonally across the upper-middle frame.
    const center = new THREE.Vector3();
    box.getCenter(center);
    model.position.set(-center.x * 0.65, -1.45, -center.z * 0.45);

    // Cinematic 3/4 poster flight basis:
    // Dish (+Y local) faces upper-left & viewer; magnetometer boom (+Z local) sweeps diagonally upper-right.
    const yDish = new THREE.Vector3(-0.42, 0.38, 0.82).normalize();
    const zHint = new THREE.Vector3(0.84, 0.45, -0.25).normalize();
    const xAxis = new THREE.Vector3().crossVectors(yDish, zHint).normalize();
    const zBoom = new THREE.Vector3().crossVectors(xAxis, yDish).normalize();
    const basisMat = new THREE.Matrix4().makeBasis(xAxis, yDish, zBoom);
    landingCraftBaseQuat.setFromRotationMatrix(basisMat);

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

function cacheCraftMaterials(root) {
  craftMaterials.length = 0;
  if (!craftWireMat) {
    craftWireMat = new THREE.MeshBasicMaterial({
      color: 0xf6c453,
      wireframe: true,
      transparent: true,
      opacity: 0.82,
    });
  }

  root.traverse((obj) => {
    if (!obj.isMesh || !obj.material) return;
    if (Array.isArray(obj.material)) return;
    const orig = obj.material;
    const flat = new THREE.MeshBasicMaterial({
      color: orig.color ? orig.color.clone() : new THREE.Color(0xd8dde6),
      map: orig.map || null,
      transparent: Boolean(orig.transparent),
      opacity: orig.opacity ?? 1,
      side: orig.side ?? THREE.FrontSide,
    });
    craftMaterials.push({
      mesh: obj,
      orig,
      origTransparent: Boolean(orig.transparent),
      origOpacity: orig.opacity ?? 1,
      wire: craftWireMat,
      flat,
    });
  });
}

function applyCraftMaterialStage(stage) {
  // stage: 1 = gold wireframe, 2 = flat unlit, 3 = full PBR
  craftMaterials.forEach((entry) => {
    if (stage === 1) entry.mesh.material = entry.wire;
    else if (stage === 2) entry.mesh.material = entry.flat;
    else entry.mesh.material = entry.orig;
  });
}

function setCraftOpacity(alpha) {
  const clamped = Math.max(0, Math.min(1, alpha));
  const fading = clamped < 0.99;
  craftMaterials.forEach((entry) => {
    const mat = entry.orig;
    const targetTransparent = fading ? true : entry.origTransparent;
    if (mat.transparent !== targetTransparent) {
      mat.transparent = targetTransparent;
      mat.needsUpdate = true;
    }
    mat.opacity = entry.origOpacity * clamped;
  });
}

function attachRadioSignalRings(craftModel) {
  radioSignalRings.length = 0;
  const ringGeo = new THREE.RingGeometry(0.92, 1.0, 48).rotateX(-Math.PI / 2);
  const colors = [0xf6c453, 0x6cd4ff, 0xf6c453];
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
    showScreen('scanning');
    sm.transition(STATE.SCANNING);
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
    hitTestSourceRequested = false;
    hitTestSource = null;
    placementGeneration++;
    if (anchoredSpace?.delete) anchoredSpace.delete();
    anchoredSpace = null;

    cancelMaterializing();
    recordGroup.visible = false;
    reticle.visible = false;
    hologram.reset();
    clearPlaybackTimers();
    stopModuleAudio();
    hideExploringUI();
    restoreCoverOverlay();

    scene.background = new THREE.Color(0x05070f);
    if (starfieldPoints) starfieldPoints.visible = true;
    camera.position.set(0, 0.14, 1.55);
    camera.lookAt(0, 0.14, 0);

    sm.transition(STATE.READY);
    showScreen('ready');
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

  scene.background = new THREE.Color(0x05070f);
  if (starfieldPoints) starfieldPoints.visible = true;
  placeRecordAt(new THREE.Vector3(0, 0, 0));
}

function onPointerMove(e) {
  if (window.innerWidth <= 0 || window.innerHeight <= 0) return;
  pointerTarget.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointerTarget.y = (e.clientY / window.innerHeight) * 2 - 1;
}

function createDriftingStarfield() {
  const count = 720;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  starSpeeds = new Float32Array(count);

  const palette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xffe8b8),
    new THREE.Color(0xbce8ff),
  ];

  for (let i = 0; i < count; i++) {
    // 3 depth layers: far, mid, near
    const layer = i % 3;
    const z = -14 + Math.random() * 15.5;
    positions[i * 3] = (Math.random() - 0.5) * 12;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 2] = z;

    starSpeeds[i] = layer === 0 ? 0.12 : layer === 1 ? 0.26 : 0.44;

    const c = palette[i % palette.length];
    const brightness = 0.45 + Math.random() * 0.55;
    colors[i * 3] = c.r * brightness;
    colors[i * 3 + 1] = c.g * brightness;
    colors[i * 3 + 2] = c.b * brightness;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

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

  const mat = new THREE.PointsMaterial({
    size: 0.048,
    map: spriteTex,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    sizeAttenuation: true,
  });

  const points = new THREE.Points(geo, mat);
  points.name = 'Drifting_Starfield';
  return points;
}

function updateStarfield(delta) {
  if (!starfieldPoints || !starSpeeds || prefersReducedMotion) return;
  const posAttr = starfieldPoints.geometry.getAttribute('position');
  const arr = posAttr.array;
  for (let i = 0; i < starSpeeds.length; i++) {
    const idx = i * 3 + 2;
    arr[idx] += starSpeeds[i] * delta;
    if (arr[idx] > 1.5) {
      arr[idx] = -14.0;
    }
  }
  posAttr.needsUpdate = true;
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

        const target = new THREE.Vector3(p.x, p.y, p.z);
        if (!reticle.visible) {
          reticle.position.copy(target);
        } else {
          reticle.position.lerp(target, 0.25);
        }
        // Geometry already bakes rotateX(-Math.PI/2); do not double-rotate.
        reticle.rotation.set(0, 0, 0);
        reticle.visible = true;
        reticle.updateMatrix();

        reticle.userData.lastHit = hit;
        if (btnPlace) btnPlace.disabled = false;
      } else {
        reticle.visible = false;
        if (btnPlace) btnPlace.disabled = true;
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

  if (starfieldPoints && starfieldPoints.visible) {
    updateStarfield(delta);
  }

  if (landingCraft && sm.is(STATE.READY)) {
    landingCraft.visible = true;
    landingCraft.scale.setScalar(landingCraftReadyScale);
    setRadioRingsVisible(true);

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

function updateMaterialization(delta) {
  const stage1Duration = prefersReducedMotion ? 0.35 : 2.2;
  const stage2Duration = prefersReducedMotion ? 0.35 : 1.6;
  const totalDuration = stage1Duration + stage2Duration;
  materializingElapsed += delta;

  if (materializingElapsed < stage1Duration) {
    // Stage 1 (0.0s - 2.2s): 3-stage materialization ON Voyager.glb above placed desk spot
    const p1 = materializingElapsed / stage1Duration;
    recordGroup.visible = false;

    if (landingCraft) {
      landingCraft.visible = true;
      setRadioRingsVisible(false);
      landingCraft.scale.setScalar(landingCraftDeskScale);
      landingCraft.position.set(
        materializingOrigin.x,
        materializingOrigin.y + 0.24 + Math.sin(p1 * Math.PI) * 0.015,
        materializingOrigin.z,
      );
      landingCraft.quaternion.copy(landingCraftBaseQuat);
      setCraftOpacity(1);

      if (p1 < 0.34) {
        if (materializingStage !== 1) {
          materializingStage = 1;
          applyCraftMaterialStage(1);
        }
      } else if (p1 < 0.68) {
        if (materializingStage !== 2) {
          materializingStage = 2;
          applyCraftMaterialStage(2);
        }
      } else {
        if (materializingStage !== 3) {
          materializingStage = 3;
          applyCraftMaterialStage(3);
        }
      }
    }
  } else {
    // Stage 2 (2.2s - 3.8s): Voyager fades & drifts away while Golden Record scales 0.25 -> 1.0
    const p2 = Math.min((materializingElapsed - stage1Duration) / stage2Duration, 1);

    if (landingCraft) {
      landingCraft.visible = p2 < 0.95;
      applyCraftMaterialStage(3);
      setCraftOpacity(1 - easeInQuad(p2));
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

function resetLandingCraft() {
  if (!landingCraft) return;
  applyCraftMaterialStage(3);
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
    vignette.classList.add('hidden');
  }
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
    setRadioRingsVisible(false);
    applyCraftMaterialStage(3);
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
  recordGroup.rotation.set(0, recordGroup.rotation.y, 0); // upright Y-axis lock
  recordGroup.visible = true;
  reticle.visible = false;

  sm.transition(STATE.MATERIALIZING);
}

/* -------------------------------- UI Wiring ------------------------------ */

function wireUI() {
  document.getElementById('btn-reset').addEventListener('click', resetPlacement);

  document.getElementById('btn-exit-ar').addEventListener('click', () => {
    const session = renderer.xr.getSession();
    if (session) session.end();
  });

  document.querySelectorAll('.btn-dot').forEach((btn) => {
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

function resetPlacement() {
  placementGeneration++;
  cancelMaterializing();
  if (anchoredSpace?.delete) anchoredSpace.delete();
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
  vignette.classList.remove('hidden');
  // Next rAF so CSS transition animates smoothly from transparent -> 0.62
  requestAnimationFrame(() => vignette.classList.add('active'));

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
  }
}

function onEnterExploring() {
  const vignette = document.getElementById('vignette');
  vignette.classList.remove('active');
  setTimeout(() => {
    if (sm.is(STATE.EXPLORING)) vignette.classList.add('hidden');
  }, prefersReducedMotion ? 50 : 1000);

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

  document.querySelectorAll('.btn-dot').forEach((b) => {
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
  document.documentElement.style.setProperty('--accent', '#F6C453');
  auraTargetColor.set('#F6C453');
  restoreCoverOverlay();

  document.getElementById('story-progress').textContent = 'PROLOG';
  document.getElementById('story-title').textContent = PROLOG.welcomeTitle;
  document.getElementById('btn-next').textContent = 'Mulai Kisah: Bab 1 →';

  document.querySelectorAll('.btn-dot').forEach((b) => {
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

  document.querySelectorAll('.btn-dot').forEach((btn) => {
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
  coverOverlayMaterials.forEach(({ mat, origEmissive, origIntensity }) => {
    if (active) {
      const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2);
      mat.emissive.setHex(0xffd97d);
      mat.emissiveIntensity = origIntensity + 1.9 * pulse;
    } else {
      mat.emissive.copy(origEmissive);
      mat.emissiveIntensity = origIntensity;
    }
  });
}

function restoreCoverOverlay() {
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
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
