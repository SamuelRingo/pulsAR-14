```markdown
# Golden Record Voyager One: Surat Harapan untuk Samudera Semesta — WebXR (TIM pulsAR-14)

> **UAS Project — Rekayasa Sistem Multimedia (Kelompok 10 / TIM pulsAR-14)**
> Interactive WebXR (`immersive-ar`) & Desktop 3D (`OrbitControls`) educational showcase bringing NASA’s 1977 Voyager Golden Record onto a physical desk surface with Blender `.glb` assets, 3D hologram transcripts & image galleries, curated NASA audio, and literary Indonesian (*sastra*) storytelling.

---

## Handoff Summary (Current Status — 4 Dec 2026)

* **Phase 1 (Core WebXR & Bug Fixes): DONE** — All 7 initial bugs in `src/main.js` (reticle double-rotation, `BASE_URL` paths, `#vignette`, timer cleanup/`ontimeupdate`, `XRAnchor` pose + cleanup, `OrbitControls.update()`, single `sessionstart`/`sessionend` registration) are fixed and verified.
* **Phase 2 (Blender Hero Model): RE-EXPORTED & FINAL** — `public/models/voyager_golden_record.glb` has been rebuilt in Blender 3.6.23:
  * `Stand_Base` **removed** (disc hovers cleanly above its `Plane` shadow).
  * **Front (`Gold_Diagram`):** Baked brushed scratches + Pulsar Map (`Base_Color.png` + `Baked_Normal.png`).
  * **Back (`Gold_Back_Grooves`):** Concentric vinyl/LP grooves (*"THE SOUNDS OF EARTH"*) so users can spin the disc and inspect the backside.
  * **Lighting:** Includes exported Blender **`Punctual Lights`** (two side lights).
* **Phase 3 (MVP Built — Needs Final Polish Pass):**
  * Existing architecture works end-to-end (`STATE.READY` → `SCANNING` → `MATERIALIZING` → `EXPLORING` Bab 1–4 → `OUTRO`).
  * **Immediate Next Task for New LLM:** Apply the **Final Polish Pass** below (lighting balance for `.glb` Punctual Lights, manual rotate buttons/drag, smoother AR hit-test grace period, auto-face user, gradual ~5s materialization, 1970s NASA retro-futuristic UI + poster start screen, and media check).
* **Phase 4 (QA & UAS Deliverables): Pending** — Live Android Chrome AR test on `https://samuelringo.github.io/pulsAR-14/`, human QA table, 1–2 min demo video, slides & Excel sheet.

---

## Codebase Map

* `index.html` — `#overlay` (`dom-overlay` root), `#screen-ready`, `#screen-scanning`, `#vignette`, `#screen-exploring`, `#btn-reset`.
* `vite.config.js` — `base: '/pulsAR-14/'` for production builds, `@vitejs/plugin-basic-ssl` for HTTPS LAN dev.
* `src/main.js` — Three.js scene, WebXR `hit-test`/`anchors`/`dom-overlay`, `OrbitControls` fallback, `runStartupLoader` (`compileAsync`), `Voyager.glb` landing & materialization handoff, `STATE.OUTRO` reverse materialization.
* `src/state.js` — `STATE` enum (`READY`, `SCANNING`, `MATERIALIZING`, `EXPLORING`, `OUTRO`) + `StateMachine`.
* `src/data.js` — `PROLOG`, `OUTRO`, and `MODULES[1..4]` (aura colors, transcripts, images, audio paths & placeholder flags).
* `src/hologram.js` — Two 2-triangle `CanvasTexture` 3D hologram planes (upward-scrolling Indonesian transcript with `destination-in` top fade + CRT portrait/image gallery frame) with damped yaw-only billboarding.
* `src/aura.js` — `@sparkjsdev/spark` (`SparkRenderer` / `SplatMesh`) cosmic brush-mote aura (~150 subtle particles, `depthWrite: false`).
* `src/audioPlaceholder.js` — Web Audio API per-chapter synth soundscape fallback while `.mp3` placeholders are still active.
* `src/style.css` — Responsive HUD (`.story-dock`), loader, vignette, and mobile layout (`375×812` verified).

---

## Immediate Next Tasks (Final Polish Pass)

**IMPORTANT SCOPE CONSTRAINT:** Keep **HTML `dom-overlay` buttons** as the interaction UI—do **NOT** add 3D hotspot meshes or 3D tap raycasting on the disc.

1. **Updated `voyager_golden_record.glb` Support & Lighting Balance (`src/main.js`):**
   * Remove any leftover code/assumptions expecting `Stand_Base`.
   * Preserve the `.glb`’s exported Blender **`Punctual Lights`** (`Light` / `Point`) so the dramatic two-side lighting look is kept.
   * Tone down Three.js global lighting so it stops washing out Blender contrast: set `scene.environmentIntensity = 0.25` (or `envMapIntensity = 0.25` on record materials), lower `AmbientLight` to `0.08–0.10`, remove/dim the bright `1.2` `DirectionalLight`, and keep any camera-attached fill light very faint (`intensity <= 0.12`).
   * Add manual Y-rotation controls (`[ ⟲ ]` / `[ ⟳ ]` HUD buttons, plus horizontal pointer-drag on `#overlay` ignoring buttons) so users can rotate `recordGroup` to inspect the grooved CD backside.
2. **AR Hit-Test Stability, Auto-Face & Room Darkening (`src/main.js`, `src/style.css`):**
   * Add a `~600ms` hit-test grace period (`lastHitTimestamp`) before hiding the reticle and disabling `Tempatkan di Sini` so 1-frame surface flickers don't break placement. Add a short hint in `#screen-scanning` to scan slowly over a textured desk surface.
   * In `placeRecordAt()`, rotate `recordGroup.rotation.y` toward `camera.position` (`Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z)`) so the disc always spawns facing the user.
   * Strengthen `#vignette` room darkening (`radial-gradient` darkening edges to `~0.72` opacity during `MATERIALIZING`, settling to `~0.42` during `EXPLORING`).
3. **Poster Opening Screen & 1970s NASA Retro-Futuristic UI (`index.html`, `src/style.css`, `src/hologram.js`):**
   * Restyle `#screen-ready` after the black-and-white *Voyager 1* poster: clean retro header at top (`HUMANITY'S FARTHEST SPACECRAFT` / `VOYAGER 1` / `1977 — INTERSTELLAR`), `Voyager.glb` unobstructed in the upper-middle starfield, subtle Pulsar circle motif + Indonesian hook below, and start buttons cleanly at the bottom.
   * Restyle HUD & 3D hologram frames to **1970s NASA Mission Control / Cassette Futurism** (`#0B0E14` deep charcoal, `#F2B84B` phosphor amber, `#E6DEC8` cream, hairline `1px` borders, `┌ ┐ └ ┘` ticks, monospace telemetry tags—NO flashy cyberpunk neon).
4. **Gradual Materialization & Subtle Aura (`src/main.js`, `src/aura.js`):**
   * Slow and smooth `STATE.MATERIALIZING` to `~5.0s` using `smoothstep` easing and smooth opacity crossfading (wireframe overlay → flat unlit → full PBR metallic) instead of abrupt snaps, plus a compact `Lewati Intro` button.
   * Keep `src/aura.js` ultra-subtle (`opacity <= 0.16`, slow drift, zero distracting bright blobs behind the disc).
5. **Check & Wire Real Media (`public/audio/`, `public/images/`, `src/data.js`):**
   * Inspect `public/audio/` and `public/images/`. If real `.mp3` or `.jpg`/`.png` files are already present, wire them into `src/data.js` (`assetUrl` / `BASE_URL`) and flip placeholder flags (`audioPlaceholder`, `placeholder`) to `false`; otherwise preserve graceful fallback behavior.
6. **Verify:** Run `npm run build` and headless Chromium smoke test (`375×812` + desktop, checking `READY → MATERIALIZING → EXPLORING (Bab 1–4) → OUTRO → Restart`, rotate controls, and zero console errors). *(Keep or gitignore `smoke.mjs` cleanly.)*

---

## Blender Hero Asset Spec (Already Built & Exported)

* **File:** `public/models/voyager_golden_record.glb` (Blender 3.6.23, Metric `1.0`, `0.14m` radius / `0.28m` diameter, `+Y Up`)
* **Hierarchy:**
  * `Empty` (`Location: 0, 0, 0.12m`, `Rotation X: 35°`)
    * `Golden_Record_Disc` (`Location: 0, 0, 0`, `Rotation: 0, 0, 0` via `Relations → Parent`, `Auto Smooth 30°`, `Shade Smooth`)
      * `Cover_Engraving_Overlay` (`Location: 0, 0, 0.0004m`, `Overlay_Glow` material)
  * `Plane` (grounding shadow at `Z = 0.001m`, `Specular = 0.0`, `Alpha Blend`)
  * Two Blender `Punctual Lights` (`Light` / `Point` side lighting)
* **Materials on `Golden_Record_Disc`:**
  * `Gold_Diagram`: `Base_Color.png` (`sRGB`) + `Baked_Normal.png` (`Non-Color`, Strength `1.0` — combines NASA diagram + baked 45° brushed scratches).
  * `Gold_Back_Grooves`: `NormalMap(1).png` (`Non-Color`, concentric LP grooves + *"THE SOUNDS OF EARTH"*).
  * `ring`: Plain gold rim (`Metallic: 0.95`, `Roughness: 0.18`).
* **Bonus Establishing Shot:** `public/models/Voyager.glb` (~17m NASA spacecraft, auto-scaled in `loadLandingCraft()` for `STATE.READY` and `MATERIALIZING` / `OUTRO`).

---

## Narrative Design: Linear 4-Chapter Story Arc

* **Prolog:** `Voyager.glb` materializes (wireframe → flat → PBR) above the desk, then fades as `voyager_golden_record.glb` zooms into place + 3D hologram welcome.
* **Bab 1 — *Kenapa Kita Mengirim Ini?* (Pidato Perdamaian)** *(Approved Scope Exception: ~75–80s)*
  * Kurt Waldheim 1977 UN speech + Jimmy Carter written message; portrait hologram + upward-scrolling Indonesian transcript; Warm Gold (`#F6C453`).
* **Bab 2 — *Potret Kehidupan, Sains & Cinta***
  * Ann Druyan's 1977 EEG brainwaves & EKG heartbeat + curated images from the 116-image archive (Carl Sagan & Ann Druyan, Earth, Solar/Math diagram, Taj Mahal/UN); Soft Rose (`#E88D9D`).
* **Bab 3 — *Salam dari Penjuru Bumi* (55 Languages & Children)**
  * Curated sequence: Akkadian → Arabic → Amoy → **Indonesian (Ilyas Harun)** → **English (6-year-old Nick Sagan)**; Coral-Gold (`#FF9F68`).
* **Bab 4 — *Jalan Pulang Menuju Bintang* (Epilog)**
  * Glows `Cover_Engraving_Overlay` (`Emission`); 14-Pulsar Map, U-238 4.5-billion-year clock, Morse *"Per aspera ad astra"*; Cyan/Indigo (`#6CD4FF`).
* **Outro (`STATE.OUTRO`):** Reverse materialization (`PBR → flat → wireframe → dissolve`) as `Voyager.glb` silhouettes into the stars + Indonesian *"Terima Kasih"* closing hologram + `Mulai Ulang Kisah ⟲`.

---

## Scope & Anti-Creep Guardrails

* **In-Scope:** Desktop 3D fallback (`OrbitControls`) + Android WebXR `immersive-ar` (`hit-test`, `anchors`, `dom-overlay`), HTML `dom-overlay` controls + manual Y-rotation, `CanvasTexture` 3D hologram planes, 150-mote Spark aura, 4-chapter linear story + `OUTRO`.
* **Out-of-Scope:** No backend/database/login, no 3D hotspot meshes/tap raycasting on the disc, no `THREE.TextGeometry` for subtitles, no heavy photogrammetry splats, no iOS native WebXR workaround, no `OneEuroFilter` on anchored WebXR objects.

---

## `[USER INPUT NEEDED]` — Media Replacement Guide (`src/data.js`)

Drop trimmed `.mp3` and `.jpg`/`.png` files under `public/` and update `src/data.js` (always routing through `assetUrl()` / `${import.meta.env.BASE_URL}`):

| Chapter | Target Path (`public/...`) | `src/data.js` Fields | Notes |
| :--- | :--- | :--- | :--- |
| **Bab 1** | `public/audio/bab1_pidato_perdamaian.mp3`<br>`public/images/bab1_portrait.jpg` | `MODULES[1].audioSrc`, `audioPlaceholder: false`, `images` (`placeholder: false`) | ~75–80s (Waldheim + Carter); sync timestamps via `audioEl.ontimeupdate`. |
| **Bab 2** | `public/audio/bab2_gelombang_cinta.mp3`<br>`public/images/bab2_*.jpg\|png` | `MODULES[2].audioSrc`, `audioPlaceholder: false`, `images` (`placeholder: false`) | ~25–35s Ann Druyan EEG + Sagan/Druyan & NASA archive images. |
| **Bab 3** | `public/audio/bab3_salam_bahasa.mp3`<br>`public/images/bab3_greetings.jpg` | `MODULES[3].audioSrc`, `audioPlaceholder: false`, `images` (`placeholder: false`) | ~30–40s stitched greetings (Akkadian → Arabic → Amoy → Indonesian → Nick Sagan). |
| **Bab 4** | `public/audio/bab4_peta_pulsar.mp3`<br>`public/images/bab4_pulsar_diagram.png` | `MODULES[4].audioSrc`, `audioPlaceholder: false`, `images` (`placeholder: false`) | ~20–30s Morse code (*Per aspera ad astra*) / Pulsar ticks + diagram. |

---

## Run Locally & Deploy (GitHub Pages)

* **Live URL:** `https://samuelringo.github.io/pulsAR-14/` (`base: '/pulsAR-14/'` in `vite.config.js`).

```bash
npm install
npm run dev       # HTTPS LAN dev server via @vitejs/plugin-basic-ssl
```

```bash
npm run build     # Outputs bundled dist/
npm run deploy    # Pushes dist/ to gh-pages branch
```
```

---

*"Read `README.md` completely, inspect the workspace, and implement the **Immediate Next Tasks (Final Polish Pass)** while strictly respecting the scope constraints."*
