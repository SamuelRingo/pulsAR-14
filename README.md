# Piringan Emas Voyager — WebXR (Kelompok 10)

## NASA Voyager 1 asset (bonus establishing shot)

`public/models/Voyager.glb` is NASA's full-spacecraft model (boom arms, antenna
dish, body — not an isolated Golden Record). It is **not** the AR hero object —
that stays a dedicated Blender Golden Record + stand asset (Phase 2). Instead it
appears small and slowly rotating behind the landing-screen hook text as a
"the record was once part of this" establishing shot (`loadLandingCraft()` in
`src/main.js`), auto-scaled to fit regardless of its real-world (~17m) scale.
One of its baked texture atlases contains a usable (if low-res, ~230×230px)
crop of the actual engraved Golden Record cover diagram — saved as a Blender
texturing reference at `reference/golden_record_cover_from_nasa_atlas.png`.

Phase 1 skeleton: Vite + Three.js, WebXR `immersive-ar` (hit-test + anchors + dom-overlay)
with an OrbitControls desktop/iOS fallback. A placeholder gold cylinder stands in for the
real Voyager Golden Record model until Phase 2 assets are ready.

## Run locally

```bash
npm install
npm run dev
```

This starts an HTTPS dev server (self-signed cert via `@vitejs/plugin-basic-ssl`) on your
LAN. On first visit your browser will warn about the self-signed cert — accept it (click
through "Advanced -> Proceed") on both your laptop and your phone.

1. Find your laptop's LAN IP (e.g. `192.168.1.23`).
2. On your Android phone (Chrome), visit `https://192.168.1.23:5173`.
3. Accept the certificate warning.
4. Tap **Mulai Pengalaman AR** — Chrome will ask for camera permission.

> WebXR AR requires a physically real HTTPS context — `http://` will not work, and
> `localhost` only works on the same machine, not your phone. That's why the SSL plugin
> and `--host` flag are already wired into `npm run dev`.

## Swapping in your NASA Voyager 1 model (Phase 2)

Current placeholder lives in `src/main.js` → `createPlaceholderRecord()`.

1. Put your `.glb` under `public/models/voyager_golden_record.glb`.
2. In `src/main.js`, replace the placeholder function with a `GLTFLoader` call, e.g.:
   ```js
   import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
   const loader = new GLTFLoader();
   const gltf = await loader.loadAsync('/models/voyager_golden_record.glb');
   const group = gltf.scene;
   group.userData.disc = group.getObjectByName('Golden_Record_Disc');
   ```
3. **Important if you're starting from NASA's full spacecraft model**: it likely contains
   the whole probe (antenna dish, booms, RTGs), not just the record. You'll want to either
   trim it down in Blender to isolate the record + a simple stand, or keep it as a
   different full-craft visual and model the tabletop record separately (per the original
   architecture doc's Blender checklist: 0.28–0.30m scale, origin at bottom center, named
   child meshes `Stand_Base` / `Golden_Record_Disc` / `Cover_Engraving_Overlay`).
4. Re-check metallic look against `RoomEnvironment` — already wired into `src/main.js`
   so `metalness: 1.0` gold won't render black.

## Adding real audio clips (Phase 2)

Drop trimmed 20–45s `.mp3` files under `public/audio/`, then update `src/data.js`
`MODULES[n].audioSrc` to point at them (remove "placeholder" from the filename so
`activateModule()` in `main.js` stops using the Web Audio beep stand-in).

## Deploying to GitHub Pages (Phase 4)

1. In `vite.config.js`, set `base: '/<your-repo-name>/'`.
2. `npm run build` → outputs to `dist/`.
3. `npm run deploy` (uses `gh-pages` package, already in devDependencies) — or push `dist/`
   to a `gh-pages` branch manually.
4. GitHub repo settings → Pages → serve from the `gh-pages` branch.

## What's implemented so far (Phase 1)

- [x] Vite + Three.js project, HTTPS dev server
- [x] `ARButton` session with `hit-test` + `anchors` + `dom-overlay`
- [x] Desktop/iOS `OrbitControls` fallback with starry backdrop
- [x] Reticle with `lerp()` smoothing + forced-flat rotation
- [x] Tap-to-place placeholder record with `createAnchor()` + upright Y-lock
- [x] `[ Reset Posisi ]` button
- [x] 4-state machine (`READY → SCANNING → MATERIALIZING → EXPLORING`)
- [x] 4 module buttons wired to placeholder audio (Web Audio beep) + scrolling transcript stub
- [ ] Real Blender/NASA model (Phase 2)
- [ ] Real audio clips (Phase 2)
- [ ] 3-stage wireframe → flat → PBR materialization crossfade (Phase 3)
- [ ] Pastel Brush-Stroke Aura (Phase 3)
