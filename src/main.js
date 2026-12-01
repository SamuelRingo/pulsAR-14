import * as THREE from 'three';
import { ARButton } from 'three/examples/jsm/webxr/ARButton.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATE, StateMachine } from './state.js';
import { MODULES } from './data.js';

/* -------------------------------------------------------------------------
 * PHASE 1 SKELETON
 * Placeholder gold cylinder stands in for the Voyager Golden Record .glb.
 * Swap `createPlaceholderRecord()` for a GLTFLoader call once the model
 * (NASA Voyager 1 asset, trimmed to just the record, or your own Blender
 * export) is ready — see TODO markers below.
 * ---------------------------------------------------------------------- */

let renderer, scene, camera;
let reticle, recordGroup, hitTestSource = null, hitTestSourceRequested = false;
let anchoredSpace = null; // XRAnchor-derived space once placed
let controls; // OrbitControls for desktop/iOS fallback
let isARMode = false;
let currentModule = null;

let btnPlace; // explicit "Tempatkan di Sini" button — confirms placement instead of a screen tap
let landingCraft = null; // optional bonus: full NASA Voyager 1 spacecraft, landing-screen establishing shot only
const clock = new THREE.Clock();

const sm = new StateMachine({
  [STATE.SCANNING]: onEnterScanning,
  [STATE.MATERIALIZING]: onEnterMaterializing,
  [STATE.EXPLORING]: onEnterExploring,
});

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

  // Default framing so the READY-screen establishing shot is visible before
  // AR session start / before OrbitControls takes over for the 3D fallback.
  camera.position.set(0, 0.1, 1.6);
  camera.lookAt(0, 0.05, 0);

  // CRITICAL (per architecture doc): metalness:1.0 renders pitch black
  // without an environment map. RoomEnvironment via PMREMGenerator fixes it.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const light = new THREE.DirectionalLight(0xffffff, 1.2);
  light.position.set(0.5, 1, 0.3);
  scene.add(light);
  scene.add(new THREE.AmbientLight(0xffffff, 0.4));

  recordGroup = createPlaceholderRecord();
  recordGroup.visible = false;
  scene.add(recordGroup);

  reticle = createReticle();
  scene.add(reticle);

  // Subtle starfield behind the landing screen too (not just the desktop fallback).
  // Swapped out for the camera passthrough automatically when an AR session starts.
  scene.background = makeStarfieldTexture();

  window.addEventListener('resize', onResize);

  wireUI();
  loadLandingCraft();
  await setupARSupport();

  renderer.setAnimationLoop(animate);
}

/* ---------------- Placeholder geometry (swap for GLTFLoader later) ------ */

function createPlaceholderRecord() {
  const group = new THREE.Group();

  // TODO (Phase 2): replace with GLTFLoader('/models/voyager_golden_record.glb')
  // Expect child meshes named Stand_Base / Golden_Record_Disc / Cover_Engraving_Overlay.
  // Keep the disc mesh reference so we can spin ONLY it in STATE.EXPLORING.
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
  const standMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.3, roughness: 0.6 });
  const stand = new THREE.Mesh(standGeo, standMat);
  stand.name = 'Stand_Base';
  stand.position.y = 0.04;
  group.add(stand);

  group.userData.disc = disc;
  return group;
}

// Flat-plane footprint preview: a semi-transparent disc sized to match the
// record's actual footprint (0.14 radius, same as createPlaceholderRecord's
// disc), plus a brighter ring border for visibility. This previews exactly
// where AND how large the record will appear, continuously tracking the
// detected surface. Placement itself is now confirmed via the dedicated
// "Tempatkan di Sini" button (see attemptPlacement()), not a screen tap.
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
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 });
  const ring = new THREE.Mesh(ringGeo, ringMat);

  group.add(disc, ring);
  group.matrixAutoUpdate = false;
  group.visible = false;
  return group;
}

/* ---------- Optional bonus: full NASA Voyager 1 craft, landing screen only -------
 * This is the full spacecraft model (boom arms, antenna dish, body) — NOT the
 * isolated Golden Record. It's shown small and slowly rotating behind the
 * landing-screen hook text purely as an establishing shot ("the record was once
 * part of this"). It is NEVER used as the AR-placed hero object — that stays the
 * dedicated Blender Golden-Record + stand asset (see createPlaceholderRecord()).
 * Fails silently if the file is missing so Phase 1 still runs without it.
 */
async function loadLandingCraft() {
  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync('/models/Voyager.glb');
    const craft = gltf.scene;

    // Normalize scale: the asset is real-world spacecraft scale (~17m with booms).
    // Fit it into a small, fixed on-screen size regardless of native scale.
    const box = new THREE.Box3().setFromObject(craft);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const targetSize = 0.9;
    const scale = targetSize / maxDim;
    craft.scale.setScalar(scale);

    const center = new THREE.Vector3();
    box.getCenter(center);
    craft.position.sub(center.multiplyScalar(scale));
    craft.position.y += 0.1;

    landingCraft = craft;
    landingCraft.visible = sm.is(STATE.READY);
    scene.add(landingCraft);
  } catch (e) {
    console.warn('Landing establishing-shot model failed to load (optional, non-blocking):', e);
  }
}

/* -------------------------------- AR setup ------------------------------- */

async function setupARSupport() {
  const startARBtn = document.getElementById('btn-start-ar');
  const startNote = document.getElementById('ar-unsupported-note');

  const supported = navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar').catch(() => false));

  if (!supported) {
    startARBtn.classList.add('hidden');
    startNote.classList.remove('hidden');
  }

  startARBtn.addEventListener('click', () => startAR());
  document.getElementById('btn-start-3d').addEventListener('click', () => startDesktopFallback());
}

function startAR() {
  isARMode = true;

  const overlayRoot = document.getElementById('overlay');
  const arButton = ARButton.createButton(renderer, {
    requiredFeatures: ['hit-test'],
    optionalFeatures: ['anchors', 'dom-overlay'],
    domOverlay: { root: overlayRoot },
  });

  // We don't show three.js's default button UI — trigger the session directly.
  arButton.style.display = 'none';
  document.body.appendChild(arButton);
  arButton.click();

  renderer.xr.addEventListener('sessionstart', () => {
    showScreen('scanning');
    sm.transition(STATE.SCANNING);
    if (landingCraft) landingCraft.visible = false;
    scene.background = null; // let camera passthrough show through during AR
  });

  renderer.xr.addEventListener('sessionend', () => {
    isARMode = false;
    hitTestSourceRequested = false;
    hitTestSource = null;
    anchoredSpace = null;
    recordGroup.visible = false;
    reticle.visible = false;
    scene.background = makeStarfieldTexture();
    sm.transition(STATE.READY);
    showScreen('ready');
  });
}

function startDesktopFallback() {
  isARMode = false;
  showScreen(null); // hide landing, go straight to exploring-style view

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  camera.position.set(0, 0.3, 0.6);
  controls.target.set(0, 0.08, 0);
  controls.update();

  // Dark starry backdrop
  scene.background = makeStarfieldTexture();
  if (landingCraft) landingCraft.visible = false;

  recordGroup.visible = true;
  placeModuleButtons();
  sm.transition(STATE.EXPLORING);
}

function makeStarfieldTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 1.2;
    ctx.globalAlpha = 0.4 + Math.random() * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------ Hit-test loop ---------------------------- */

function animate(_, frame) {
  const delta = clock.getDelta();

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

        // Anti-jitter: lerp reticle toward the new hit position instead of snapping.
        const target = new THREE.Vector3(p.x, p.y, p.z);
        if (!reticle.visible) {
          reticle.position.copy(target);
        } else {
          reticle.position.lerp(target, 0.25);
        }
        // Force reticle flat, ignoring any tilt from the detected surface normal.
        reticle.rotation.set(-Math.PI / 2, 0, 0);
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
  }

  if (landingCraft && sm.is(STATE.READY)) {
    landingCraft.visible = true;
    landingCraft.rotation.y += delta * 0.15;
    landingCraft.rotation.x = Math.sin(clock.elapsedTime * 0.3) * 0.08;
  }

  if (sm.is(STATE.EXPLORING) && recordGroup.userData.disc) {
    recordGroup.userData.disc.rotation.y += delta * 0.25;
  }

  renderer.render(scene, camera);
}

/* --------------------------- Placement / confirm -------------------------- */

// Triggered by the "Tempatkan di Sini" button — NOT by a screen tap. The
// footprint preview (reticle) must already be tracking a detected surface.
function attemptPlacement() {
  if (!sm.is(STATE.SCANNING) || !reticle.visible) return;

  const hit = reticle.userData.lastHit;

  // Prefer a persistent anchor so the record stays locked if tracking drifts.
  if (hit && hit.createAnchor) {
    hit.createAnchor().then((anchor) => {
      anchoredSpace = anchor;
      placeRecordAt(reticle.position);
    }).catch(() => {
      // Fallback: anchors optional feature not granted — just place at the hit point.
      placeRecordAt(reticle.position);
    });
  } else {
    placeRecordAt(reticle.position);
  }
}

function placeRecordAt(position) {
  recordGroup.position.copy(position);
  recordGroup.rotation.set(0, recordGroup.rotation.y, 0); // upright Y-axis lock
  recordGroup.visible = true;
  reticle.visible = false;

  sm.transition(STATE.MATERIALIZING);
}

/* -------------------------------- UI wiring ------------------------------- */

function wireUI() {
  document.getElementById('btn-reset').addEventListener('click', resetPlacement);

  document.querySelectorAll('.btn-module').forEach((btn) => {
    btn.addEventListener('click', () => activateModule(Number(btn.dataset.module)));
  });

  btnPlace = document.getElementById('btn-place');
  btnPlace.addEventListener('click', attemptPlacement);
}

function resetPlacement() {
  recordGroup.visible = false;
  anchoredSpace = null;
  document.getElementById('btn-reset').classList.add('hidden');
  document.getElementById('vignette').classList.remove('active');
  hideExploringUI();

  if (isARMode) {
    sm.transition(STATE.SCANNING);
    showScreen('scanning');
  } else {
    // Desktop fallback: just show it again immediately, no AR re-scan needed.
    recordGroup.visible = true;
    sm.transition(STATE.EXPLORING);
  }
}

function showScreen(name) {
  ['ready', 'scanning'].forEach((s) => {
    document.getElementById(`screen-${s}`).classList.toggle('hidden', s !== name);
  });
}

/* ------------------------------ State handlers ---------------------------- */

function onEnterScanning() {
  document.getElementById('btn-reset').classList.add('hidden');
  if (landingCraft) landingCraft.visible = false;
  if (btnPlace) btnPlace.disabled = true;
}

function onEnterMaterializing() {
  showScreen(null);
  const vignette = document.getElementById('vignette');
  vignette.classList.add('active');

  // Phase 1 skeleton: instant materialization. Phase 3 replaces this timeout
  // with the real 3-stage wireframe -> flat -> PBR crossfade (see architecture doc 3.A).
  setTimeout(() => {
    sm.transition(STATE.EXPLORING);
  }, 800);
}

function onEnterExploring() {
  document.getElementById('btn-reset').classList.remove('hidden');
  placeModuleButtons();

  const greeting = document.getElementById('greeting-text');
  greeting.classList.remove('hidden');
  requestAnimationFrame(() => greeting.classList.add('show'));
  setTimeout(() => greeting.classList.remove('show'), 4000);
}

function placeModuleButtons() {
  document.getElementById('screen-exploring').classList.remove('hidden');
}

function hideExploringUI() {
  document.getElementById('screen-exploring').classList.add('hidden');
  document.getElementById('transcript-box').classList.add('hidden');
  document.getElementById('portrait-frame').classList.add('hidden');
}

/* -------------------------------- Modules --------------------------------- */

function activateModule(id) {
  const mod = MODULES[id];
  if (!mod) return;
  currentModule = id;

  document.querySelectorAll('.btn-module').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.module) === id);
  });

  document.getElementById('portrait-frame').classList.toggle('hidden', !mod.showPortrait);

  const audioEl = document.getElementById('module-audio');
  audioEl.pause();
  audioEl.currentTime = 0;

  // TODO (Phase 2): once real clips exist under /public/audio/, this just works.
  // Until then, play a short Web Audio beep so the "buttons trigger audio" milestone
  // is still testable end-to-end on a real phone.
  if (mod.audioSrc && mod.audioSrc.includes('placeholder')) {
    playPlaceholderBeep();
  } else {
    audioEl.src = mod.audioSrc;
    audioEl.play().catch((e) => console.warn('Audio play blocked until user gesture:', e));
  }

  runTranscript(mod.transcript, audioEl);

  // TODO (Phase 3): tween the pastel aura material color to mod.auraColor here.
}

function runTranscript(lines, audioEl) {
  const box = document.getElementById('transcript-box');
  box.classList.remove('hidden');
  box.innerHTML = '';

  lines.forEach((line, i) => {
    setTimeout(() => {
      const div = document.createElement('div');
      div.className = 'transcript-line';
      div.textContent = line.text;
      box.appendChild(div);
      while (box.children.length > 5) box.removeChild(box.firstChild);
    }, line.time * 1000);
  });
}

let placeholderAudioCtx = null;
function playPlaceholderBeep() {
  placeholderAudioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  const ctx = placeholderAudioCtx;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 440;
  osc.connect(gain);
  gain.connect(ctx.destination);
  gain.gain.setValueAtTime(0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
  osc.start();
  osc.stop(ctx.currentTime + 0.4);
}

/* --------------------------------- Resize ---------------------------------- */

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
