# Golden Record Voyager One: Surat Harapan untuk Samudera Semesta — WebXR (TIM pulsAR-14)

> **UAS Project — Rekayasa Sistem Multimedia (Kelompok 10 / TIM pulsAR-14)**
> Interactive WebXR & Desktop 3D educational experience bringing NASA’s 1977 Voyager Golden Record onto a physical desk surface with Blender `.glb` assets, 3D hologram transcripts & image galleries, curated NASA audio, and literary Indonesian (*sastra*) storytelling.

---

## Handoff Summary (Current Status — 2 Dec 2026)

* **Phase 1 (Core WebXR Skeleton): ~90% Complete** — `index.html`, `vite.config.js`, `src/main.js`, `src/state.js`, `src/data.js`, `src/style.css` exist. **7 open bugs in `src/main.js` (listed below) must be patched first.**
* **Phase 2 (Blender Hero Model): LOCKED AS-IS** — `public/models/voyager_golden_record.glb` is exported and accepted as final for now (do **not** spend time re-baking procedural scratches). Swap it in for `createPlaceholderRecord()` now, and wire placeholder audio/image hooks so the user can drop real media files in later.
* **Phase 3 (Linear Story + 3D Holograms + Major UI Rework): Next Major Build** — Poster landing UI, startup loader, Voyager-to-Record intro zoom, 3-stage materialization, Pastel Brush-Stroke Aura, **3D hologram transcript & picture planes in 3D space**, and **major `dom-overlay` UI overhaul**.
* **Phase 4 (QA & UAS Deliverables): Final** — Functional QA checklist, 1–2 min demo video, presentation slides.

---

## Narrative Design: Linear Story Pacing (User-Controlled)

Even though the user controls pacing (clicking `[ Lanjut → ]` or jumping between chapters `1–4` freely), **structure and frame the 4 modules as one continuous 4-Chapter Story Arc**:

### **Prolog (Intro Sequence on Desk Placement)**
1. **Poster Establishing Shot -> Transition:** Miniature `Voyager.glb` floats above the desk alongside the small Golden Record (mirroring the *Voyager 1* poster), then drifts/fades away as the Golden Record scales/zooms smoothly onto the stand (`0.35 → 1.0`).
2. **3-Stage Materialization:** Room vignette dims → gold `wireframe` outline → flat unlit colors → full metallic PBR + `RoomEnvironment` reflections, as the **Pastel Brush-Stroke Aura** swirls into place.
3. **3D Hologram Welcome:** Brief floating hologram greeting invites the user into **Bab 1**.

### **Bab 1 — *Kenapa Kita Mengirim Ini?* (Pidato Perdamaian)** *(Approved Scope Exception: ~75–80s)*
* **Story Beat:** Sets the emotional premise—why humanity stepped beyond the solar system in 1977 seeking peace and humility.
* **Audio:** UN Secretary-General Kurt Waldheim’s 1977 spoken speech + Jimmy Carter’s written letter (*"We are attempting to survive our time so we may live into yours"*).
* **3D Hologram Visuals:** Retro CRT-styled portrait hologram (Kurt Waldheim / Jimmy Carter) + 3D upward-scrolling baseline Indonesian transcript floating beside the record.
* **Aura Palette:** Warm Gold / Amber (`#F6C453`).

### **Bab 2 — *Potret Kehidupan, Sains & Cinta* (Citra Bumi & Gelombang Pikiran)**
* **Story Beat:** *"Who are we as humans?"* Explores both the **116 encoded pictures** inside the disc and the most personal recording on board—**Ann Druyan’s 1-hour EEG brainwaves & EKG heartbeat** recorded 2 days after getting engaged to Carl Sagan while meditating on Earth’s history and falling in love.
* **Audio:** Ann Druyan brainwave pulse audio clip + gentle ambient chime/narration (`[USER INPUT PLACEHOLDER]`).
* **3D Hologram Visuals:** Floating 3D hologram picture frame cycling through **notable figures** (Carl Sagan & Ann Druyan) and **curated real images from the 116-image archive** (e.g., *Solar System / Mathematical Definitions*, *DNA / Human Silhouette*, *Earth*, *Taj Mahal*, *UN Building*) + 3D scrolling Indonesian caption/story.
* **Aura Palette:** Soft Rose / Violet (`#E88D9D`).

### **Bab 3 — *Salam dari Penjuru Bumi* (Bahasa Lintas Peradaban & Anak Bumi)**
* **Story Beat:** Humanity speaking in **55 ancient and modern languages** (covering >65% of Earth’s population) plus a snippet of world music/Earth sounds—ending with a child’s hopeful voice.
* **Curated Languages to Feature (with Indonesian Subtitles in 3D Hologram):**
  1. **Sumerian / Akkadian** (~6,000 years old): *"Semoga semuanya baik-baik saja."* ("May all be very well.")
  2. **Arabic**: *"Salam untuk sahabat-sahabat kami di bintang-bintang. Semoga waktu mempertemukan kita."*
  3. **Amoy (Min Chinese dialect)**: *"Sahabat angkasa, apa kabar kalian semua? Sudahkah kalian makan? Datanglah berkunjung jika ada waktu."*
  4. **Indonesian (Ilyas Harun)**: *"Selamat malam, hadirin sekalian. Selamat berpisah dan sampai bertemu lagi di lain waktu."*
  5. **English — Nick Sagan (aged 6, closing line)**: *"Halo dari anak-anak planet Bumi!"* ("Hello from the children of planet Earth!")
  *(Optional background / sub-highlight: Javanese Gamelan "Puspawarna" or whale song / human laughter.)*
* **3D Hologram Visuals:** Floating language badge + speaker/culture card + 3D upward-scrolling translated greetings.
* **Aura Palette:** Warm Sunrise / Coral-Gold (`#FF9F68`).

### **Bab 4 (Epilog) — *Jalan Pulang Menuju Bintang* (Peta Pulsar & Sandi Morse)**
* **Story Beat:** Explains how whoever finds the record in a billion years can decode it and find Earth—closing on an uplifting, hopeful reflection.
* **3D Action:** `Cover_Engraving_Overlay` on the Golden Record glows/pulses gold (`Emission` highlight) to call out the **14-Pulsar Map**, the **Uranium-238 4.5-billion-year radioactive clock**, and the hidden Morse code ***"Per aspera ad astra"*** (*Melalui kesulitan menuju bintang-bintang*).
* **Audio:** Subtle cosmic hum / hopeful closing chime (`[USER INPUT PLACEHOLDER]`).
* **3D Hologram Visuals:** Diagram callouts + closing reflective Indonesian lines.
* **Aura Palette:** Deep Cyan / Indigo (`#6CD4FF`).

---

## 3D Hologram Subtitles & Image Frames (Technical Spec)

**IMPORTANT:** The transcript and notable photos must live **inside 3D space as floating holograms** next to/above the Golden Record—NOT just a flat bottom HTML box!
* **Do NOT use `THREE.TextGeometry`** for multi-line subtitles (creates 30k–80k triangles and freezes phones on line updates).
* **Use `THREE.CanvasTexture` on a 2-triangle `PlaneGeometry`** (or `troika-three-text` + `CanvasTexture` for images):
  * Draw the retro-futuristic baseline upward-scrolling Indonesian transcript onto an offscreen `<canvas>` (`1024×512`) with CRT glow + top-edge alpha fade (`destination-in` gradient), redrawing **only when a new subtitle line triggers** (60 FPS!).
  * Render a second small 3D hologram plane (`PlaneGeometry` + thin glowing wireframe border + subtle CSS/canvas scanline look) for **notable figure portraits & Golden Record pictures** (Bab 1–3).
  * Billboard both hologram planes gently toward `camera.position` (yaw-only or soft damped `lookAt`) positioned slightly behind/beside the spinning Golden Record so they never clip into the disc.

---

## Major UI Rework Spec (`dom-overlay` & Landing Screen)

The current Phase 1 UI (plain `.hook-card` box and bulky stacked module buttons) needs a complete visual overhaul in Phase 3:
1. **Startup Telemetry Loader (Late Phase 1 / Early Phase 2):**
   * Full-screen dark boot screen visible immediately (`Memuat aset 3D (XX%)...` → `Mengompilasi shader...` → fade out).
   * Uses `THREE.LoadingManager`, yields two `requestAnimationFrame` ticks before calling `await renderer.compileAsync(scene, camera)` (with `recordGroup` temporarily visible during compile) so mobile users never mistake shader compilation for a freeze.
2. **Poster-Inspired Landing Screen (`STATE.READY`):**
   * Inspired by the black-and-white *Voyager 1: 40 Years in Space* poster:
     * **Top:** Clean retro-space typography (`HUMANITY'S FARTHEST SPACECRAFT` / `VOYAGER 1` / `1977 — INTERSTELLAR`).
     * **Upper-Middle (Unobstructed):** Rotating `Voyager.glb` clearly visible in the starfield (no heavy dark card covering it!).
     * **Lower Area:** Subtle glowing circular Pulsar emblem behind the poetic Indonesian hook + clean pill buttons (`Mulai Pengalaman AR` / `Mode 3D Desktop`).
3. **Minimal Exploration HUD (`STATE.EXPLORING`):**
   * Keep the middle 75% of the screen completely open for the desk record + **3D hologram planes**.
   * Dock a slim, frosted-glass **bottom story bar** containing:
     * Progress indicator (`Bab 1 / 4`) + compact clickable chapter dots/pills (`1 · 2 · 3 · 4`)
     * Primary linear CTA button: **`Lanjut: Bab Berikutnya →`** (changes to **`Mulai Ulang Kisah ⟲`** on Bab 4)
     * Compact icon buttons in top corners: **`[ 🔊 / 🔇 ]`** (mute/replay) and **`[ ⟲ Reset Posisi ]`** (`#btn-reset`).

---

## `[USER INPUT NEEDED]` — Audio & Image Replacement Guide

Until the user supplies real media files, **wire everything cleanly to `src/data.js` with working placeholders** (Web Audio synth tones/beeps for missing `.mp3`s; clean procedurally generated `<canvas>` placeholder cards for missing `.jpg/.png`s) so every state and hologram still runs end-to-end.

**When replacing placeholders later, drop files here and update `src/data.js`:**

| Chapter | Asset Type | Target File Path (`public/...`) | `src/data.js` Property to Update | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Hero 3D** | `.glb` model | `public/models/voyager_golden_record.glb` | Loaded in `src/main.js` (`loadHeroRecord()`) | **Already exported!** Prefix path with `${import.meta.env.BASE_URL}` |
| **Bab 1** | Audio (`.mp3`) | `public/audio/bab1_pidato_perdamaian.mp3` | `MODULES[1].audioSrc` | ~75–80s (Waldheim UN speech + Carter quote). Remove placeholder flag/fallback. |
| **Bab 1** | Portrait(s) | `public/images/bab1_portrait.jpg` | `MODULES[1].images` | Notable figure portrait (Kurt Waldheim / Jimmy Carter) shown in 3D CRT hologram frame. |
| **Bab 2** | Audio (`.mp3`) | `public/audio/bab2_gelombang_cinta.mp3` | `MODULES[2].audioSrc` | ~25–45s (Ann Druyan EEG brainwaves clip / optional narration). |
| **Bab 2** | Pictures (`.jpg`/`.png`) | `public/images/bab2_sagan_druyan.jpg`, `bab2_earth.jpg`, `bab2_dna.png`, `bab2_tajmahal.jpg` | `MODULES[2].images` | Array of 3–4 images (notable figures + decoded NASA Golden Record images) that cycle on the 3D hologram plane synced to timestamps. |
| **Bab 3** | Audio (`.mp3`) | `public/audio/bab3_salam_bahasa.mp3` | `MODULES[3].audioSrc` | ~30–45s curated edit: Akkadian → Arabic → Amoy → **Indonesian** → Nick Sagan (English). |
| **Bab 3** | Picture(s) | `public/images/bab3_greetings.jpg` | `MODULES[3].images` | Optional visual (e.g., Earth / children / soundwave graphic) in 3D hologram frame. |
| **Bab 4** | Audio (`.mp3`) | `public/audio/bab4_peta_pulsar.mp3` | `MODULES[4].audioSrc` | ~20–35s (cosmic hum / Morse code *"Per aspera ad astra"* + closing chime). |
| **Bab 4** | Picture(s) | `public/images/bab4_pulsar_diagram.png` | `MODULES[4].images` | Optional close-up diagram callout alongside glowing `Cover_Engraving_Overlay`. |

*(Reminder: Always build paths using `` `${import.meta.env.BASE_URL}audio/...` `` and `` `${import.meta.env.BASE_URL}images/...` `` so they work on GitHub Pages `/pulsAR-14/`!)*

---

## Known Bugs in `src/main.js` (Fix First!)

1. **Double-rotated Reticle (stands vertical & border ring disappears):** `createReticle()` already calls `.rotateX(-Math.PI / 2)` on the geometries, and `animate()` calls `reticle.rotation.set(-Math.PI / 2, 0, 0)` again. **Fix:** `reticle.rotation.set(0, 0, 0);` (and `side: THREE.DoubleSide` on `ringMat`).
2. **Absolute `/models/...` Paths 404 on GitHub Pages:** `loadLandingCraft()` uses `'/models/Voyager.glb'`, ignoring `base: '/pulsAR-14/'`. **Fix:** Prefix all `public/` paths with `${import.meta.env.BASE_URL}`.
3. **`#vignette` Never Appears:** `index.html` starts `#vignette` with `.hidden`, and `onEnterMaterializing()` adds `.active` without removing `.hidden`.
4. **`runTranscript()` Leaks `setTimeout` Timers & Reset Doesn't Stop Audio:** Clear all active timers on module switch/reset, pause & reset `#module-audio` on Reset/`sessionend`, and sync real `.mp3` transcripts via `audioEl.ontimeupdate`.
5. **`anchoredSpace` Stored Never Read & Never Deleted:** Read `frame.getPose(anchoredSpace.anchorSpace, referenceSpace)` in `animate()` to update `recordGroup.position` (keeping upright Y-lock), and call `anchoredSpace?.delete?.()` before nulling on Reset.
6. **Desktop `OrbitControls` Missing `controls.update()`:** Call `if (controls && controls.enabled && !isARMode) controls.update();` in `animate()`, and disable `controls` when entering AR.
7. **`startAR()` Duplicates Hidden `ARButton` & Event Listeners on Re-Entry:** Register `sessionstart` / `sessionend` once, or call `navigator.xr.requestSession('immersive-ar', ...)` + `renderer.xr.setSession(session)` directly.

---

## Scope & Anti-Creep Guardrails

* **In-Scope:** Desktop 3D fallback (`OrbitControls`) + Android WebXR `immersive-ar` (`hit-test`, `anchors`, `dom-overlay`), 1 hero `.glb` + `Voyager.glb` intro, Pastel Brush-Stroke Aura (`<3,000` Geometry Nodes instanced brush quads in `.glb` or `<20k`-point `@sparkjsdev/spark` `.ply`), 4-chapter linear story + 3D hologram planes.
* **Out-of-Scope:** No backend/database/login, no `THREE.TextGeometry` for subtitles, no heavy photogrammetry splats, no iOS native WebXR workaround, no `OneEuroFilter` on anchored WebXR objects (keep `reticle.position.lerp(target, 0.25)` + `createAnchor()`).

---

## Run Locally & Deploy (GitHub Pages)

* **Repo:** `pulsAR-14` → deploys to **`https://samuelringo.github.io/pulsAR-14/`** (`base: '/pulsAR-14/'` in `vite.config.js`).

```bash
npm install
npm run dev       # Starts HTTPS LAN server via @vitejs/plugin-basic-ssl
```

1. Open `https://<your-LAN-ip>:5173` on Android Chrome and accept the self-signed cert warning.
2. **Deploy only `dist/` to GitHub Pages (never push raw `src/`):**
   ```bash
   npm run build
   npm run deploy
   ```
   Set GitHub **Settings → Pages** source to the **`gh-pages`** branch.