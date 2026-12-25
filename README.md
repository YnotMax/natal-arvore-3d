<div align="center">

# 3D ASCII Christmas Tree: Interactive WebGL Particle Experience

**A full-screen interactive 3D ASCII & particle Christmas tree built with Three.js, React 19, TypeScript, and custom GLSL shaders: morph between Rainbow and Classic themes, scatter into a cosmic starfield, switch 6 festive 3D motifs (Fairy, Santa, Reindeer, Sleigh, Bell, Snowflake), launch interactive fireworks, trace cursor comets, enjoy Jingle Bells audio, and export clean PNGs.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-ascii--christmas--tree--3d.vercel.app-0F766E?style=for-the-badge&logo=vercel&logoColor=white)](https://ascii-christmas-tree-3d.vercel.app/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-viochris%2Fascii--christmas--tree--3d-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/viochris/ascii-christmas-tree-3d)
[![React](https://img.shields.io/badge/React%2019-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript%205.8-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Vite](https://img.shields.io/badge/Vite%206-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![GLSL Shaders](https://img.shields.io/badge/GLSL-Custom%20GPU%20Shaders-7C3AED?style=for-the-badge)](https://www.khronos.org/opengl/wiki/Core_Language_(GLSL))
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](./LICENSE)
[![XERJ Corpus Hub contributor](https://hub.xerj.org/contributors/viochris/badge.svg)](https://hub.xerj.org/contributors/viochris)

<br />

<img src="img/demo-showcase.gif" alt="Interactive 3D ASCII Christmas Tree live demo: Rainbow + Fairy, Classic + Santa, Fireworks, and Scatter/Assemble" width="860" />

<sub>Interactive demo: Rainbow + Fairy spiral trace, Classic + waving ASCII Santa, sky fireworks, and Scatter / Assemble cosmic explosion.</sub>

<br />

**[Live Demo](https://ascii-christmas-tree-3d.vercel.app/)** · **[Overview](#overview)** · **[Features](#features)** · **[Audio & Autoplay Behavior](#audio-system-and-browser-autoplay-behavior)** · **[WhatsApp & Social Preview](#social-sharing-and-open-graph-preview)** · **[Screenshots](#screenshots)** · **[How It Works](#how-it-works)** · **[Getting Started](#getting-started)** · **[Troubleshooting](#troubleshooting)**

</div>

---

## Important Notes

* **WebGL hardware acceleration.** The scene relies on custom GLSL shaders, a `HalfFloatType` render target, and `UnrealBloomPass`. Browsers or headless environments with WebGL disabled will fall back to an error boundary message instead of crashing silently.
* **Browser sound autoplay rules.** Modern browsers (Chrome, Edge, Safari, Android, iOS, and in-app browsers such as WhatsApp) block unmuted audio on fresh page loads until the visitor performs a user gesture. See [Audio System and Browser Autoplay Behavior](#audio-system-and-browser-autoplay-behavior) for full details on how the app handles immediate playback, muted pre-buffering, and the 5-second self-dismissing prompt.
* **Local customization storage.** Edited top greetings are saved purely in your browser's `localStorage` (`ascii-tree-greeting-v1`). No server, database, telemetry, or analytics are used.

---

## Table of Contents

1. [Overview](#overview)
2. [Visual Concept and Design Goals](#visual-concept-and-design-goals)
3. [Features](#features)
4. [Audio System and Browser Autoplay Behavior](#audio-system-and-browser-autoplay-behavior)
5. [Social Sharing and Open Graph Preview](#social-sharing-and-open-graph-preview)
6. [Screenshots](#screenshots)
7. [How It Works](#how-it-works)
8. [Controls and Shortcuts](#controls-and-shortcuts)
9. [Tech Stack](#tech-stack)
10. [Project Structure](#project-structure)
11. [Getting Started](#getting-started)
12. [Configuration and Scripts](#configuration-and-scripts)
13. [Production Build and Deployment](#production-build-and-deployment)
14. [Design Challenges and Solutions](#design-challenges-and-solutions)
15. [Known Limitations](#known-limitations)
16. [Roadmap](#roadmap)
17. [Troubleshooting](#troubleshooting)
18. [Contributing](#contributing)
19. [License](#license)

---

## Overview

**3D ASCII Christmas Tree** is an interactive client-side 3D WebGL experience built with **React 19**, **TypeScript**, and **Three.js**. Every pine needle, ornament, gift box, star, snowflake, meteor, firework spark, cursor trail glyph, and 3D character silhouette is rendered as crisp, luminous ASCII typography (`%`, `X`, `#`, `*`, `o`, `.`, `0`, `+`, `@`, `^`, `=`, `:`, `~`, `x`, `&`, `$`) sampled from a single shared mipmapped `CanvasTexture` atlas and animated directly on the GPU, accompanied by looping *Jingle Bells* background music.

At a glance:

| Aspect | Details |
|---|---|
| **Type** | Interactive full-screen 3D WebGL web application (`100vw × 100dvh`) |
| **Live URL** | [ascii-christmas-tree-3d.vercel.app](https://ascii-christmas-tree-3d.vercel.app/) |
| **Core Features** | 3D ASCII Christmas tree, Rainbow↔Classic theme morph, Scatter/Assemble explosion, 6 festive 3D ASCII motifs, aurora & meteors, interactive fireworks, cursor comet trail, clean PNG export, Hide UI mode (`5s` countdown), Jingle Bells audio, Open Graph share banner |
| **Rendering** | Custom GLSL shaders + `EffectComposer` (`HalfFloatType` render target + `UnrealBloomPass` + `OutputPass`) + `ACESFilmicToneMapping` |
| **Languages** | TypeScript + GLSL |
| **Data storage** | Client-only (`localStorage` key `ascii-tree-greeting-v1` stores the customized top greeting) |
| **Target FPS** | Smooth 60 fps across desktop, laptop, tablet, and mobile with adaptive particle budgets and pixel-ratio capping |
| **Status** | Version 1.1.0 |

The engineering decisions behind bloom balance, glyph orientation, camera-facing interior motifs, GPU ring buffers, browser autoplay policies, WhatsApp link previews, and responsive framing are documented in [Design Challenges and Solutions](#design-challenges-and-solutions).

---

## Visual Concept and Design Goals

Standard particle demos often devolve into blurry circular blobs as soon as additive glow is added. This project was built around keeping every individual ASCII glyph sharp, balanced in brightness, and genuinely usable across desktop monitors, laptops, tablets, and mobile phones.

| Goal | How 3D ASCII Christmas Tree achieves it |
|---|---|
| **Crisp, upright ASCII typography** | A shared `1024×1024` `4×4` `CanvasTexture` atlas (`flipY = false`, `SRGBColorSpace`, inset cell UVs `0.06..0.94`) samples all 16 ASCII characters upright with zero texture bleed. |
| **Luminous glow without white blowout** | Volumetric layers (tree, gifts, interior motifs) use `NormalBlending` + crisp alpha-cutout discard while `UnrealBloomPass` (`strength: 0.42`, `radius: 0.36`, `threshold: 0.72`) blooms only bright ornaments, starlight, fireworks, and golden rings. |
| **60 fps zero-GC animation loop** | Scatter spirals, theme morphs, ring rotations, falling snow, shooting stars, fireworks, fairy wings, Santa arm waves, and cursor comet trails run in vertex shaders with pre-allocated scratch vectors and zero per-frame object allocations. |
| **Clean, distraction-free canvas** | Only a subtle editable greeting at the top and a floating frosted-glass control dock at the bottom, plus a **Hide** mode (`5s → 1s` countdown) and self-dismissing audio hint (`5s → 1s`). |
| **Multi-platform responsiveness** | Adapts particle budgets (`isMobile`), pixel ratio (`<= 1.5` mobile / `<= 2` desktop), camera distance (`computeIdealDistance`), and dock geometry (single-row desktop bar, 4×2 mobile grid, compact landscape bar). |
| **Shareable as a greeting card** | Includes full Open Graph and Twitter metadata backed by a `1200×630` JPEG banner so sharing the link on WhatsApp, Telegram, or X displays a rich widescreen preview above the URL. |

---

## Features

### 1. Dense 3D ASCII Tree, Star Topper & Base Gifts

* **10-tier sculpted evergreen canopy** (`5,200` desktop / `3,400` mobile particles) distributed with golden-angle (`GOLDEN_ANGLE`) stratification so tiers blend cleanly with zero bald patches.
* **Cylindrical ASCII trunk**, **5.5-turn spiraling garland**, and **outer branch ornaments** (`0`, `o`, `@`, `*`, `&`) with subtle per-particle shimmer.
* **Volumetric 3D 5-pointed golden star topper** crowned with radiating light rays (`*`, `+`, `X`, `%`, `.`).
* **7 structured ASCII gift boxes** resting on the floor around the trunk, complete with contrasting cross-ribbons and 3D bow loops.
* **Radial ground glow disc** and **5 concentric alternating-rotation ASCII rings** on the floor plane.

### 2. Rainbow & Classic Color Theme Morph

* **Rainbow (default):** Iridescent helical gradient spanning cyan, magenta, neon mint, violet, and solar gold, paired with rainbow floor rings and cool northern-lights aurora glow.
* **Classic Christmas:** Multi-tone emerald pine needles, crimson red and warm gold ornaments, rich brown trunk, traditional holiday gift palettes, and luminous concentric **golden ASCII floor rings**.
* Switching themes smoothly damps `uTheme` (`0 ↔ 1`) on the GPU across the tree, gifts, floor, aurora, meteors, fireworks, fairy trail, and cursor comet trail simultaneously.

### 3. Scatter & Assemble Particle Transition

* Triggers a staggered helical explosion (`uScatter: 0 ↔ 1`) where every tree needle, star particle, gift box, and active motif swirls outward into a gently drifting cosmic starfield and smoothly reassembles back into form.

### 4. Six Interactive 3D ASCII Motifs

Cycle through six distinct GPU-animated ASCII silhouettes via the **Motif** button (or `R` / `M`), plus an `Off` state (`none`):

1. **Fairy (default):** A luminous winged ASCII fairy with fluttering butterfly wings dancing up and down outside the tree along a 3D helical orbit, trailing a long sparkling pixie-dust ribbon.
2. **Reindeer:** An anatomical prancing stag silhouette with twin 3D branching antlers centered inside the tree, dynamically tracking the camera's Y-azimuth (`uYaw`) so it stays facing the viewer at a crisp 3/4 profile while the inner canopy dims behind it for high contrast.
3. **Snowflake:** A 6-fold symmetric crystalline ASCII snowflake spinning inside the tree core.
4. **Bell:** A warm pearl-gold Christmas bell with a top ribbon bow, hanging clapper, sound-chime arcs, and gentle pendulum swing.
5. **Santa:** A multi-tone ASCII Santa Claus inside the tree wearing his crimson coat with white fur trim, golden belt buckle, red-and-white hat with pom-pom, fluffy beard, gift sack, and cheerfully waving arm (`aWave`).
6. **Sleigh:** Santa's sleigh with gift sack, golden runners, stardust wake, and two tandem flying reindeer (complete with Rudolph's red nose) orbiting around the upper canopy.

### 5. Sky Atmosphere: Snow, Meteors & Northern Lights

* **Falling ASCII Snow (`Snow`):** GPU-looped snowfall (`*`, `+`, `o`, `.`) with sinusoidal horizontal sway and soft top/bottom horizon fades.
* **Shooting Stars (`Meteors`):** 7 staggered diagonal ASCII meteors (`*`, `+`, `~`, `.`) streaking across the upper night sky.
* **Sky Aurora:** Multi-harmonic northern-lights curtains high in the sky dome, adapting palette smoothly to the active theme.

### 6. Interactive Fireworks & Cursor Comet Trail

* **Click/tap anywhere in the sky** (or press **Firework** / `F`) to launch spherical ASCII firework bursts integrated with ballistic air drag and gravity inside a 6-slot GPU ring buffer.
* Orbit dragging (`> 6px` pointer travel) is filtered out so rotating the camera never triggers an accidental firework.
* **Cursor Comet Trail:** Moving the cursor across the viewport emits luminous ASCII stardust (`*`, `+`, `x`, `~`, `.`) along the pointer path inside a `96`-particle screen-space ring buffer.

### 7. Clean PNG Export, Hide UI (`5s` Countdown) & Custom Greeting

* **Save PNG (`P`):** Temporarily hides the cursor trail, renders a fresh frame synchronously, composites the top greeting onto an offscreen canvas with theme-matched glow, and downloads `ascii-christmas-tree.png` without any bottom control buttons.
* **Hide UI (`H` / `Esc`):** Smoothly collapses the bottom bar and reveals a non-blocking `"Tap anywhere to show controls"` toast with a live **`5s → 4s → 3s → 2s → 1s`** countdown before fading out so you can view the scene completely unobstructed. Tapping anywhere on screen restores the dock cleanly without launching a firework.
* **Editable Greeting:** Click **Merry Christmas** at the top to edit your custom greeting inline (persisted locally in `localStorage` under `ascii-tree-greeting-v1`).

---

## Audio System and Browser Autoplay Behavior

Background music (`song/tunetank-jingle-bells-348411.mp3`) is bundled directly into the app by Vite and managed by `src/App.tsx` with **zero extra mute/unmute button cluttering the control bar**.

### How playback initialization works

1. **Module-level `Audio` singleton (`getBackgroundAudio()`):**
   * Reuses a single persistent `HTMLAudioElement` (`loop = true`, `volume = 0.52`, `preload = 'auto'`) across component mounts.
   * This prevents React 19 `StrictMode` double-mount cleanup in development from pausing or clearing `audio.src` (`AbortError`) right as playback starts.
2. **Immediate unmuted autoplay attempt on load:**
   * On mount (and once `canplay` fires if `audio.readyState < 2` while paused), `startUnmuted(true)` sets `audio.muted = false` and calls `audio.play()`.
   * **When permitted by the browser** (for example, desktop environments or browsers where the site already has audio permission / high Media Engagement Index), music starts immediately and **no prompt is ever shown**.
3. **Graceful handling when the browser blocks unmuted autoplay (`NotAllowedError`):**
   * Modern browsers (Chrome, Edge, Safari, Android Chrome, iOS Safari, and WhatsApp's built-in browser) strictly prohibit websites from playing unmuted sound on a fresh visit before the visitor interacts with the page. Even `setTimeout` / `setInterval` callbacks cannot trigger unmuted playback without an active `navigator.userActivation` gesture.
   * When `audio.play()` is rejected with `NotAllowedError`:
     * The audio element is **silently pre-buffered muted** (`audio.muted = true; audio.play()`) so playback is warmed up with zero delay.
     * A subtle frosted-glass pill (`Tap anywhere to start music`) appears tucked safely beneath the top greeting with a **`5s → 4s → 3s → 2s → 1s`** live countdown badge.
     * **If the visitor taps, clicks, rotates the tree, or presses any key** (either during the 5-second countdown or any time afterward), capture-phase listeners (`pointerdown`, `pointerup`, `click`, `keydown`, `touchstart`, `touchend`) immediately unmute and play the song (`audio.muted = false`) and dismiss the pill.
     * **If 5 seconds pass without any interaction**, the countdown reaches `0` and the pill fades out cleanly (`opacity: 0`) so the screen stays uncluttered without forcing audio against browser rules. The silent gesture listeners remain armed in the background so any later interaction still starts the music.

```mermaid
flowchart TD
    A[Page Loads] --> B[getBackgroundAudio singleton created]
    B --> C[Call startUnmuted on mount / canplay]
    C -->|Browser permits autoplay| D[Jingle Bells plays immediately - No UI pill shown]
    C -->|Browser throws NotAllowedError| E[Pre-buffer audio muted silently]
    E --> F[Show 'Tap anywhere to start music' 5s -> 1s pill]
    F -->|User taps / clicks / drags / presses key| G[Unmute & play immediately + dismiss pill]
    F -->|5s timer reaches 0 without input| H[Pill fades out cleanly - silent listeners stay ready]
    H -->|Later interaction on tree| G
```

---

## Social Sharing and Open Graph Preview

When sharing `https://ascii-christmas-tree-3d.vercel.app/` on **WhatsApp**, **Telegram**, **Discord**, **Facebook**, or **X (Twitter)**, rich link preview cards automatically render a widescreen tree image above the title and link.

* **Preview asset (`public/og-preview.jpg`):** A `1200×630` (1.91:1 landscape) JPEG (~110 KB, optimized well under WhatsApp's 300 KB crawler limit) showcasing the Classic Christmas tree, `MERRY CHRISTMAS` banner, golden star topper, flying Santa sleigh and reindeer, presents, and concentric golden rings against a seamless starry backdrop.
* **Open Graph tags (`index.html`):** Includes `og:type`, `og:url`, `og:site_name`, `og:title`, `og:description`, `og:image`, `og:image:secure_url`, `og:image:type` (`image/jpeg`), `og:image:width` (`1200`), `og:image:height` (`630`), and `og:image:alt` using absolute HTTPS URLs (`https://ascii-christmas-tree-3d.vercel.app/og-preview.jpg`).
* **Twitter Card & Favicon:** Configured with `twitter:card="summary_large_image"` and a custom vector tree/star favicon at `public/favicon.svg`.

> **WhatsApp cache tip:** If you pasted the URL before an image update, WhatsApp caches the older link preview locally. Append a fresh query parameter such as `?v=2` when pasting to force WhatsApp to fetch the updated preview image.

---

## Screenshots

> All desktop screenshots below were captured in **Full-HD (`1920×1080`)** and live in [`img/`](./img).

### Hero View (`1920×1080`)

<img src="img/01-hero-rainbow-fairy.png" alt="Full-HD Rainbow theme with circling Fairy and pixie-dust spiral trace" width="860" />

*Default Rainbow theme in Full-HD (`1920×1080`) featuring the circling winged Fairy, golden star topper, ASCII gift boxes, and single-row glassmorphic dock.*

### Themes, Motifs, Fireworks & Mobile Dock

| Classic + Fairy & Golden Trace | Classic + Waving ASCII Santa |
|:---:|:---:|
| ![Full-HD Classic theme with circling Fairy and golden trace](img/02-classic-fairy.png) | ![Full-HD Classic theme with multi-color ASCII Santa inside tree](img/03-classic-santa.png) |
| **Classic** emerald pine, red/gold ornaments, and **Fairy** with golden spiral trace. | **Santa** inside the tree with red suit, white beard, gold buckle, gift sack & waving arm. |

| Classic + Camera-Tracking Reindeer | Orbiting Santa's Sleigh + Fireworks |
|:---:|:---:|
| ![Full-HD Classic theme with glowing white ASCII Reindeer inside tree](img/04-classic-reindeer.png) | ![Full-HD Classic theme with orbiting Sleigh and emerald/white ASCII fireworks](img/05-sleigh-fireworks.png) |
| **Reindeer** stag silhouette tracking camera azimuth inside the dimmed core + golden rings. | **Sleigh** + flying reindeer orbiting the upper tree alongside ASCII firework bursts. |

<div align="center">

<img src="img/06-mobile-layout.png" alt="Mobile Portrait 390x844 layout with symmetric 4x2 glassmorphic dock" width="320" />

*Mobile Portrait (`390×844`) responsive framing with the symmetric **4×2** touch dock.*

</div>

---

## How It Works

### System Architecture

```mermaid
flowchart LR
    subgraph UI[React 19 UI & Audio Layer]
        APP[App State, Shortcuts, 5s Countdown & Audio Singleton]
        HDR[GreetingHeader]
        PILL[Audio Unlock Pill 5s -> 1s]
        BAR[ControlBar + Hide Countdown Toast]
        APP --- HDR
        APP --- PILL
        APP --- BAR
    end

    subgraph Engine[Three.js Scene Controller]
        CTRL[TreeSceneController]
        ATLAS[Shared 1024x1024 ASCII Atlas]
        LAYERS[15 Modular Particle & Sky Layers]
        POST[EffectComposer + HalfFloatTarget + UnrealBloomPass + OutputPass]
        CTRL --> ATLAS
        CTRL --> LAYERS
        LAYERS --> POST
    end

    APP -->|SceneControlState & Imperative Handle| CTRL
```

### Frame & Interaction Flow

```mermaid
sequenceDiagram
    actor User
    participant DOM as Canvas & Controls
    participant Audio as HTMLAudioElement Singleton
    participant Ctrl as TreeSceneController
    participant GPU as GLSL Vertex/Fragment Shaders

    DOM->>Audio: Attempt immediate unmuted play()
    alt Autoplay blocked by browser
        Audio-->>DOM: Pre-buffer muted + show 5s -> 1s pill
        User->>DOM: Tap / Click / Drag / Keydown
        DOM->>Audio: Unlock & play unmuted + dismiss pill
    end
    DOM->>Ctrl: applyState() / triggerFirework() / spawn trail
    Ctrl->>Ctrl: Timer.update() + MathUtils.damp() weights
    Ctrl->>GPU: Update scalar uniforms (uTime, uScatter, uTheme, uYaw)
    GPU-->>DOM: EffectComposer renders scene + selective bloom
    User->>DOM: Click Save PNG
    DOM->>Ctrl: captureCleanPng(greeting, theme)
    Ctrl-->>User: Downloads ascii-christmas-tree.png
```

---

## Controls and Shortcuts

| Control | Action | Shortcut |
|---|---|---|
| **Scatter / Assemble** | Explode particles outward into a starfield or reassemble the tree | `Space` |
| **Theme: Rainbow / Classic** | Morph colors smoothly between Rainbow and Classic Christmas | `T` |
| **Motif** | Cycle `Fairy` → `Reindeer` → `Snowflake` → `Bell` → `Santa` → `Sleigh` → `Off` | `R` or `M` |
| **Snow** | Toggle falling ASCII snow | `S` |
| **Meteors** | Toggle 7 diagonal ASCII shooting stars | `C` |
| **Firework** (or click sky) | Launch an ASCII firework burst at cursor or sky | `F` |
| **Save PNG** (camera icon) | Download clean `.png` screenshot with top greeting | `P` |
| **Hide** (eye-off icon) | Hide controls (`5s` countdown toast; tap anywhere to restore) | `H` / `Esc` |
| **Orbit / Zoom** | Drag to rotate 360°; scroll or pinch to zoom | Mouse / Touch |
| **Greeting Title** | Click `Merry Christmas` at the top to customize text | Click / Tap |

---

## Tech Stack

| Category | Technology |
|---|---|
| **Framework** | [React 19](https://react.dev/), [TypeScript 5.8](https://www.typescriptlang.org/) |
| **3D & Post-Processing** | [Three.js](https://threejs.org/) (`WebGLRenderer`, `OrbitControls`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `THREE.Timer`) |
| **Shaders** | Custom GLSL ES 1.00 vertex & fragment shaders |
| **Audio** | Native HTML5 `HTMLAudioElement` (`tunetank-jingle-bells-348411.mp3`) with module singleton, silent pre-buffering, and capture-phase gesture unlock |
| **Social / Metadata** | Open Graph (`og:image` `1200×630` JPEG), Twitter `summary_large_image`, SVG favicon |
| **Styling** | Pure CSS with glassmorphic backdrop blur, CSS grid/flexbox, `100dvh` viewport units, and safe-area insets |
| **Build Tooling** | [Vite 6](https://vite.dev/) with manual vendor chunk splitting (`react-vendor`, `three`) |

---

## Project Structure

```text
ascii-christmas-tree-3d/
├── img/                                  # Full-HD screenshots & HD demo GIF
│   ├── 01-hero-rainbow-fairy.png
│   ├── 02-classic-fairy.png
│   ├── 03-classic-santa.png
│   ├── 04-classic-reindeer.png
│   ├── 05-sleigh-fireworks.png
│   ├── 06-mobile-layout.png
│   └── demo-showcase.gif
├── public/
│   ├── favicon.svg                       # Custom SVG star + tree tab icon
│   └── og-preview.jpg                    # 1200x630 Open Graph preview image for WhatsApp & social cards
├── song/
│   └── tunetank-jingle-bells-348411.mp3  # Bundled looping Christmas background soundtrack
├── src/
│   ├── components/
│   │   ├── ControlBar.tsx                # Floating glassmorphic bar, 4x2 mobile dock & 5s hide countdown toast
│   │   ├── ErrorBoundary.tsx             # WebGL fallback error boundary
│   │   ├── GreetingHeader.tsx            # Inline-editable top greeting title persisted in localStorage
│   │   └── SceneCanvas.tsx               # Canvas wrapper & imperative scene handle
│   ├── scene/
│   │   ├── layers/
│   │   │   ├── BellLayer.ts              # Swinging golden ASCII Christmas bell
│   │   │   ├── CursorTrailLayer.ts       # Screen-space 96-particle comet cursor trail
│   │   │   ├── FairyLayer.ts             # Winged fairy + helical pixie-dust spiral trace
│   │   │   ├── FireworksLayer.ts         # 6-slot GPU ballistic firework burst pool
│   │   │   ├── FloorLayer.ts             # Radial glow disc + 5 rotating concentric ASCII rings
│   │   │   ├── GiftsLayer.ts             # 7 structured ASCII gift boxes with ribbons & bows
│   │   │   ├── ReindeerLayer.ts          # Camera-tracking prancing stag + 3D branching antlers
│   │   │   ├── SantaLayer.ts             # Multi-color waving ASCII Santa Claus + gift sack
│   │   │   ├── SkyEffectsLayer.ts        # Northern-lights aurora + 7 diagonal shooting stars
│   │   │   ├── SleighLayer.ts            # Orbiting Santa's sleigh + 2 tandem flying reindeer
│   │   │   ├── SnowflakeLayer.ts         # Rotating 6-fold symmetric ASCII crystal snowflake
│   │   │   ├── SnowLayer.ts              # GPU-looped falling ASCII snow
│   │   │   ├── StarfieldLayer.ts         # Distant twinkling ASCII starfield backdrop
│   │   │   ├── StarTopperLayer.ts        # Volumetric 3D 5-pointed star topper + rays
│   │   │   └── TreeLayer.ts              # 10-tier golden-angle foliage, trunk, garland & ornaments
│   │   ├── AsciiAtlas.ts                 # Shared 1024x1024 4x4 CanvasTexture glyph atlas
│   │   ├── shaders.ts                    # All custom GLSL ShaderMaterials
│   │   ├── TreeSceneController.ts        # Renderer, EffectComposer, OrbitControls, input & PNG export
│   │   └── utils.ts                      # Mulberry32 PRNG, scatter helper, pointInPolygon & shared types
│   ├── App.tsx                           # State, audio singleton/autoplay/5s hint, timers & shortcuts
│   ├── index.css                         # Full-screen styles, glassmorphism, toast & responsive media queries
│   ├── main.tsx                          # React 19 entry point
│   ├── types.ts                          # ThemeMode, MotifMode, SceneControlState
│   └── vite-env.d.ts                     # Vite asset module types
├── index.html                            # HTML entry with Open Graph & Twitter Card metadata
├── package.json
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── vite.config.ts
├── .gitignore
├── LICENSE
└── README.md
```

---

## Getting Started

### Prerequisites

* [Node.js](https://nodejs.org/) **20+** (tested on Node 24)
* npm (included with Node.js)
* A WebGL-capable desktop or mobile browser

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/viochris/ascii-christmas-tree-3d.git
cd ascii-christmas-tree-3d

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open **http://localhost:5173/** in your browser.

---

## Configuration and Scripts

No API keys, backend servers, or `.env` files are required: everything builds and runs statically in the browser.

| Command | Description |
|---|---|
| `npm run dev` | Starts the Vite development server strictly on port `5173` (ignoring `song/` in the file watcher). |
| `npm run build` | Runs TypeScript project build (`tsc -b`) and bundles the client + static assets + MP3 into `dist/`. |
| `npm run preview` | Serves the production `dist/` bundle locally for verification. |
| `npm run lint` | Runs strict TypeScript type-checking (`tsc --noEmit`). |

---

## Production Build and Deployment

```bash
npm run build
```

`vite.config.ts` splits `react-vendor` (`react`, `react-dom`) and `three` into separate long-lived cacheable chunks alongside `dist/og-preview.jpg`, `dist/favicon.svg`, `dist/index.html`, and the bundled `.mp3` soundtrack. Because the application is a pure static SPA with zero server dependencies, `dist/` deploys out-of-the-box to **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages**.

* **Note on custom domains for Open Graph:** `index.html` currently points `og:url` and `og:image` to `https://ascii-christmas-tree-3d.vercel.app/`. If you deploy your own fork on another domain, update those two URLs in `index.html` to match your live domain so WhatsApp and social crawlers fetch the image from your host.

---

## Design Challenges and Solutions

| # | Challenge | Solution |
|---|---|---|
| 1 | **Additive blending blew out the tree into white glare.** Overlapping 3,000+ additive sprites saturated RGB far past `1.0`. | Switched volumetric foliage, gifts, and interior motifs to `NormalBlending` with crisp alpha discard (`0.20–0.24`), and tuned `UnrealBloomPass` (`threshold: 0.72`, `strength: 0.42`) so only ornaments, starlight, fireworks, and golden rings bloom. |
| 2 | **Upside-down ASCII glyphs in `gl_PointCoord`.** WebGL `gl_PointCoord.y` runs top-to-bottom (`0 → 1`), inverting flipped textures. | Set `texture.flipY = false` on the `1024×1024` `CanvasTexture` atlas and inset cell UVs (`0.06..0.94`) so every glyph renders upright with zero bleed. |
| 3 | **Static interior motifs looked edge-on during orbit rotation.** | Added a dynamic `uYaw` uniform driven by `atan2(camera.position.x, camera.position.z) - 0.14` so Reindeer, Snowflake, Bell, and Santa smoothly face the viewer while dimming the center tree behind them. |
| 4 | **High particle counts + 4× MSAA HalfFloat caused WebGL context loss on constrained GPUs.** | Used `samples: 0` on the `HalfFloatType` render target (atlas mipmaps + bloom already smooth glyph edges) and capped pixel ratio (`<= 1.5` mobile, `<= 2` desktop) alongside adaptive particle budgets (`5,200` desktop / `3,400` mobile). |
| 5 | **React 19 `StrictMode` aborted initial audio playback in dev mode.** Double-mount cleanup previously ran `audio.pause(); audio.src = ''` immediately after mounting. | Moved `Audio` instantiation into a module-level `getBackgroundAudio()` singleton and used clean disposal flags instead of destroying the audio element on remount. |
| 6 | **Strict browser Autoplay Policies block unmuted sound before first interaction.** | Attempt immediate `startUnmuted(true)` on mount/canplay; if rejected with `NotAllowedError`, silently pre-buffer muted and display a `5s → 1s` countdown pill (`Tap anywhere to start music`) that fades cleanly at `0` while keeping capture-phase gesture listeners (`pointerdown`, `pointerup`, `click`, `keydown`, `touchstart`, `touchend`) active to unmute on any interaction. |
| 7 | **WebGL screenshots return blank frames without `preserveDrawingBuffer`.** | `captureCleanPng()` temporarily hides the cursor trail, calls `this.composer.render()` synchronously right before `ctx.drawImage()`, composites the top greeting, and exports `ascii-christmas-tree.png`. |
| 8 | **Distinguishing orbit drags from sky firework taps or UI-restore taps.** | Pointer travel distance (`<= 6px`) separates clicks from drags; when UI is hidden, the first tap restores the dock and consumes the event without firing an unintended firework. |

---

## Known Limitations

* **WebGL required:** Devices or environments with WebGL disabled fall back to the `ErrorBoundary` alert screen.
* **Browser autoplay restriction:** On a cold visit in Chrome, Edge, Safari, Android, iOS, or WhatsApp's in-app browser, OS/browser security prevents any website from outputting unmuted audio until the first user gesture. A timer alone (`5s → 1s`) cannot bypass this rule, which is why unmuting activates automatically as soon as the user taps, clicks, drags, or presses a key.
* **IDE preview tab audio teardown:** Closing a tab while playing audio inside desktop IDE Electron shells (such as Antigravity's built-in preview window) may trigger the host shell's own Electron `WcvBrowserRegistry.isTabEffectivelyAudible` popup. This is an external host bug in the IDE wrapper and never occurs in standalone browsers (Chrome, Edge, Safari) or deployed Vercel builds.
* **Local-only greeting persistence:** Custom top greetings are stored strictly in `localStorage` on the current browser and device.

---

## Roadmap

### Completed in 1.1.0

- [x] Dense 10-tier 3D ASCII Christmas tree, golden star topper, gifts, and concentric floor rings
- [x] Rainbow ↔ Classic theme morph and helical Scatter / Assemble transition
- [x] Six interactive ASCII motifs (`Fairy` with helical trace, `Reindeer`, `Snowflake`, `Bell`, `Santa`, `Sleigh`)
- [x] Always-on looping *Jingle Bells* soundtrack with `StrictMode`-safe singleton, silent muted pre-buffer, and `5s → 1s` auto-dismissing tap-to-start hint
- [x] Sky aurora, 7 diagonal shooting stars (`Meteors`), falling `Snow`, interactive `Fireworks`, and 96-particle cursor comet trail
- [x] Clean `.png` screenshot export (`Save PNG`) and `Hide` mode with `5s → 1s` countdown & tap-anywhere restore
- [x] Open Graph `1200×630` JPEG banner (`public/og-preview.jpg`), Twitter Card metadata, and SVG favicon for WhatsApp/social sharing
- [x] Responsive desktop pill + tablet/mobile `4×2` dock + landscape compact bar + adaptive 3D camera framing

### Planned

- [ ] **Optional Welcome Card Overlay:** An opt-in holiday greeting cover mode (`Open Card`) so clicking to enter guarantees immediate unmuted audio on all mobile devices at launch.
- [ ] **Shareable URL Presets:** Encoding theme, motif, and custom greeting into query params for personalized greeting links.
- [ ] **Automated Playwright Visual Regression Tests:** Cross-checking desktop, tablet, and mobile viewports in CI.

---

## Troubleshooting

| Problem | Likely cause and fix |
|---|---|
| Music shows *"Tap anywhere to start music 5s"* on load | Your browser's Autoplay Policy blocked unmuted sound before first interaction. Tap, click, or drag the 3D tree once to unmute immediately; after 5 seconds without interaction, the hint fades away cleanly while remaining ready for any later touch. |
| Music does not play even after scrolling the mouse wheel | Browsers do not treat `wheel` scroll as a valid audio unlock activation; click, tap, drag to orbit, or press any key instead. |
| WhatsApp link preview shows no thumbnail or an old preview | Ensure the site is deployed over HTTPS with `/og-preview.jpg` reachable, wait 1–2 seconds after pasting the URL before sending, or append `?v=2` to bypass WhatsApp's URL preview cache. |
| Blank screen or *"Unable to initialize 3D WebGL Scene"* | Hardware acceleration / WebGL may be disabled or blocked after a GPU reset. Enable hardware acceleration in browser settings or reload in a fresh tab. |
| `npm run dev` says port `5173` is in use | `vite.config.ts` sets `strictPort: true` on `5173`. Stop the existing process on port `5173` before starting another instance. |
| Saved PNG resolution differs from monitor resolution | Pixel ratio is intentionally capped (`<= 2` desktop, `<= 1.5` mobile) to sustain smooth 60 fps rendering. |

---

## Contributing

Contributions are welcome.

1. Fork the repository and create a branch: `git checkout -b feature/your-feature`.
2. Make your changes, then run `npm run lint` and `npm run build`.
3. Commit with a clear message and open a pull request describing what changed and why.

Bug reports and feature suggestions are welcome at the [issue tracker](https://github.com/viochris/ascii-christmas-tree-3d/issues).

---

## License

Released under the [MIT License](./LICENSE).

---

<div align="center">

Built by [@viochris](https://github.com/viochris)

🎄 **[Live Demo](https://ascii-christmas-tree-3d.vercel.app/)** · 🐙 **[GitHub Repository](https://github.com/viochris/ascii-christmas-tree-3d)** · 🐛 **[Report an Issue](https://github.com/viochris/ascii-christmas-tree-3d/issues)**

</div>
