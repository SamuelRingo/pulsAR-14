# Golden Record Voyager One: Surat Harapan untuk Samudera Semesta — WebXR (pulsAR-14)

## Placement UX — preview then confirm (updated 1 Dec 2026)

Placement no longer happens on a screen tap. During `STATE.SCANNING`, a flat
semi-transparent disc (sized to the record's actual 0.14m-radius footprint)
plus a bright ring border continuously track the detected surface via
`hit-test` + `lerp()` smoothing — a true "preview" of where and how large the
record will appear. A dedicated **"Tempatkan di Sini"** button in the
dom-overlay is disabled until a surface is detected, then enables; pressing
it confirms placement (`attemptPlacement()` in `src/main.js`), same anchor
logic as before. This avoids accidental placement from a stray tap.

## Approved scope exception — Module 1 audio length

The original scope caps every module's audio highlight at 20-45s. **Module 1
(Pidato Perdamaian) is an approved exception**, running ~75-80s, because it
carries two distinct historical messages back to back: Kurt Waldheim's 1977
UN spoken speech, followed by Jimmy Carter's written message (added 1 Dec
2026). Call this out explicitly in the UAS report / QA checklist as a
deliberate, documented deviation — not scope creep.

## Deploying to GitHub Pages — IMPORTANT, read before pushing

This repo is named **pulsAR-14** and deploys as a GitHub *project* page at
`https://samuelringo.github.io/pulsAR-14/` (not the user root page). That means:

1. **Never push raw source (this folder as-is) to the branch GitHub Pages serves.**
   `index.html` references `/src/main.js`, which only resolves while Vite's dev
   server is running. Pushed as-is, GitHub Pages has no literal file at that path
   and returns its 404 HTML page — causing a
   `"disallowed MIME type: text/html"` / `NS_ERROR_CORRUPTED_CONTENT` error in the
   browser console.
2. Always run `npm run build` first — it bundles everything into `dist/` with
   correct hashed asset paths (already configured with `base: '/pulsAR-14/'`
   in `vite.config.js` for production builds).
3. Deploy only `dist/`: `npm run deploy` (uses the `gh-pages` package already in
   `devDependencies`) pushes `dist/`'s contents to a `gh-pages` branch.
4. In the GitHub repo → **Settings → Pages**, set the source to the `gh-pages`
   branch (not `main`) — otherwise it keeps serving the old/raw files.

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
4. Tap **Mulai Pengalaman AR** — Chrome will ask for camera permission, then point at a surface until the gold footprint preview appears and tap **Tempatkan di Sini** to confirm.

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
- [x] Flat-plane footprint preview (disc + ring) with `lerp()` smoothing + forced-flat rotation
- [x] "Tempatkan di Sini" button-confirmed placement with `createAnchor()` + upright Y-lock
- [x] `[ Reset Posisi ]` button
- [x] 4-state machine (`READY → SCANNING → MATERIALIZING → EXPLORING`)
- [x] 4 module buttons wired to placeholder audio (Web Audio beep) + scrolling transcript stub
- [ ] Real Blender/NASA model (Phase 2)
- [ ] Real audio clips (Phase 2)
- [ ] 3-stage wireframe → flat → PBR materialization crossfade (Phase 3)
- [ ] Pastel Brush-Stroke Aura (Phase 3)
