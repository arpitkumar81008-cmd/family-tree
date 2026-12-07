# Changelog (`changes.md`)

All notable UI, UX, and feature updates to **VanshVriksha** (`family-tree`).

---

## 2026-12-07 (Round 2) — Editorial Pastel Atmosphere, Single-Row Tree Console, Floating Mobile Dock & Sliding Gliders

- **Camera Permission Policy & System Camera Fallback (`firebase.json`, `Sheet.jsx`, `en.js`, `hi.js`):** Updated `Permissions-Policy` to `camera=(self), microphone=(), geolocation=()` and added `media-src 'self' blob:` to CSP so Chrome prompts for camera permission instead of silently rejecting `getUserMedia`; added `OverconstrainedError`/`NotFoundError` constraint fallback, explicit `video.play()`, block-aligned status feedback, and a 1-tap `Open System Camera` fallback button when camera permission is denied.
- **Home Cleanup & Editorial Pastel Mesh (`LandingPage.jsx`, `HeirloomBackdrop.jsx`, `tokens.css`, `backdrop.css`, `landing.css`):** Removed Unified Search from the Home hero (keeping search exclusively on the Tree workspace), upgraded Light & Dark themes to a serene editorial pastel mesh backdrop (`--bg-mesh` + 4 GPU-composited pastel radial aura glows: warm, rose, sage, lavender), and gave landing cards translucent pastel-friendly glass surfaces.
- **Floating Mobile Dock & Sliding Segmented Gliders (`MobileBottomNav.jsx`, `Navbar.jsx`, `CreateTreeModal.jsx`, `UnifiedSearch.jsx`, `components.css`, `landing.css`, `tree.css`):** Transformed `.mobile-bottom-nav` into a centered floating Apple Liquid Glass pill dock (`z-index: 95`) with a sliding `.mobile-nav-glider`; added sliding active pill gliders to `.nav-view-switcher`, `UnifiedSearch` tabs, and `CreateTreeModal` Visibility (`Private | Public`) and Directory tabs.
- **Single-Row Tree Console, Icon-Only YouTube Fullscreen & Centered Main Branch (`Canvas.jsx`, `Toolbar.jsx`, `App.jsx`, `Navbar.jsx`, `Icons.jsx`, `tree.css`):** Removed the duplicate `#nav-btn-share` from `Navbar`; embedded `<Toolbar inline={true} />` inside `.canvas-topbar` between `Family Branches` and an icon-only YouTube-style 4-corner fullscreen toggle (`IconYoutubeFullscreen` / `IconYoutubeFullscreenExit`); dynamically tightened collapsed-subtree canvas bounds and updated `fitView()` / tree-switch centering so the Main Family Branch centers cleanly in `.treewrap`.
- **Contextual `?` Hover Comment-Bubble Tooltips (`HelpTooltip.jsx`, `LandingPage.jsx`, `Canvas.jsx`, `Toolbar.jsx`, `UnifiedSearch.jsx`, `SettingsPopover.jsx`, `CreateTreeModal.jsx`, `en.js`, `hi.js`):** Added reusable bilingual `?` hover/focus/click comment-bubble tooltips across Home, Tree controls, Unified Search, Edit menu, Settings, and Manage Trees with 100% EN/HI key parity.

---

## 2026-12-07 — Comprehensive 21-Point UI/UX Polish, Unified Search, Narrated Video & Spotlight Tour

### 1. Floating Scroll-Reactive Apple Dock & Fixed Center Switcher (`Navbar.jsx`, `landing.css`, `tokens.css`)
- Upgraded `.site-nav` to a centered floating Apple Liquid Glass pill dock (`3-column CSS Grid: minmax(0, 1fr) auto minmax(0, 1fr)`) so `Home | Demo Tree` stays geometrically locked at the exact horizontal center (`0px` shift) across view switches.
- Added scroll-reactive `.is-scrolled` compact elevation state and Apple concentric radii (`--radius-pill: 980px`, `--radius-md: 14px`, `--radius-lg: 20px`, `--radius-xl: 24px`).
- Strictly removed Demo Tree tabs/badges whenever the user has their own private tree (`hasPrivateTree`).
- Right-aligned `.site-footer` cleanly across viewports.

### 2. Unified Search & Consolidated Toolbar (`UnifiedSearch.jsx`, `Toolbar.jsx`, `SettingsPopover.jsx`, `components.css`, `Icons.jsx`)
- Added `<UnifiedSearch />` in both the Home Hero (`variant="home"`) and Tree Toolbar (`variant="toolbar"`), unifying **Find Person (+ Relations From perspective chip)** and **Find Relation (40+ Indian kinship solver + Highlight Path on Tree)** in one Apple-glass popover.
- Consolidated `+ Add Member`, `Undo`, `Redo`, `Export PNG`, and `Print / PDF` into a single **Edit** dropdown menu (`#toolbar-edit-btn`), kept a single `Milestones` button, and added CSS container queries so toolbar pills collapse gracefully to `44×44px` icon buttons without text collision.
- Audited `SettingsPopover.jsx` to hold only app preferences with zero duplicated toolbar/edit actions.

### 3. Home Page Declutter, Redesigned Artwork & Narrated Scroll-Play Walkthrough (`LandingPage.jsx`, `public/images/*`, `public/media/*`)
- Removed `.hero-lede`, `.features-tabs-box`, and walkthrough video eyebrow/subtitle/chips.
- Replaced the hero SVG specimen with archival illustration `public/images/hero-lineage-showcase.png` and refreshed Feature Card #1 with `public/images/features/feat-lineage.jpg` matching the current orthogonal portrait-card layout.
- Generated Indian-English neural narration (`en-IN-NeerjaNeural`) muxed into `vanshvriksha-tutorial-narrated.mp4` (H.264/AAC) and `.webm` (VP9/Opus), wired with `IntersectionObserver` (`threshold: 0.55`) scroll-play/pause and a 1-tap unmute overlay pill.

### 4. Translucent Tree Canvas Backdrop, Single Fullscreen Control & Streamlined Manage Trees (`App.jsx`, `CanvasDock.jsx`, `CreateTreeModal.jsx`, `backdrop.css`, `tree.css`)
- Boosted `.heirloom-backdrop` warm botanical/orbital visibility and made `.treewrap` softly translucent (`--treewrap-bg` + `blur(8px)`) so the animated backdrop shines through `?view=tree`.
- Removed the redundant bottom `<Tabs />` (`How are we related? | Birthdays | Backup`) from the tree workspace and removed the duplicate `Full screen` button from `CanvasDock.jsx`.
- Redesigned `CreateTreeModal.jsx` with a collapsible **Family Trees Directory** (`Your Families` vs `Public Family Trees`), hover/focus comment-bubble tooltips on Join by Code & Start a New Tree, full-width proportionate `Start tree` button, a single collapsible **Import / Export Backup** dropdown (Download JSON, Copy JSON, Import JSON), and strict hiding of *Reset public demo tree* for signed-in / private-tree users.

### 5. Interactive Spotlight Coach-Mark Tutorial & 100% Bilingual Parity (`SpotlightTutorial.jsx`, `spotlight.css`, `HelpModal.jsx`, `en.js`, `hi.js`)
- Added `<SpotlightTutorial />` with a Welcome prompt (`Start Tour` / `Skip Tutorial`) triggered when creating a tree and replayable from `HelpModal` or `SettingsPopover`, featuring a 5-step illuminated spotlight cutout across `[data-tour-target="search" | "edit" | "milestones" | "share" | "trees"]`.
- Added all new English & Devanagari Hindi i18n keys with 100% key parity verified by automated tests.

---

## 2026-12-06 — Editorial Heirloom Redesign, Animated Backdrop & Google One Tap Fix

### 1. Google One Tap White Border Fix (`src/styles/tokens.css`, `src/services/googleOneTap.js`)
- Explicitly declared `color-scheme: light` on `:root` and `:root[data-theme="light"]`, matching `color-scheme: dark` on `:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark)`.
- Added cross-origin iframe isolation rules for `#credential_picker_container`, `#credential_picker_iframe`, and `iframe[src*="accounts.google.com"]` (`background: transparent !important`, `border: 0 !important`, `box-shadow: none !important`, `color-scheme: light !important`) to eliminate the Chromium/Brave dark-mode opaque white border around Google's light-rendered GIS card.
- Added `enforceOneTapTransparency()` and a reentrancy-safe `MutationObserver` in [src/services/googleOneTap.js](src/services/googleOneTap.js) (cleaned up in `cancelGoogleOneTap()`) to assert transparent background and `color-scheme: light` immediately when GIS injects or updates the One Tap DOM, plus pointer-events isolation and leftover `#credential_picker_container` cleanup when One Tap is not displayed, skipped, or dismissed so top-right navbar controls are never occluded.
- Refined dark-mode `--glass-thick` opacity (`0.97`) in [src/styles/tokens.css](src/styles/tokens.css) so `.settings-popover` remains crisp and legible over high-contrast hero content.

### 2. Subtle Organic Animated Heirloom Backdrop (`src/components/HeirloomBackdrop.jsx`, `src/styles/backdrop.css`, `src/main.jsx`, `src/App.jsx`)
- Added a fixed, GPU-composited (`transform`/`opacity` only, `contain: strict`, `z-index: -1`) archival backdrop across the website with slow-drifting warm champagne-gold & muted garnet ambient light fields, static fine paper/linen `feTurbulence` grain, and a subtle drifting concentric lineage hairline motif.
- Tuned separately for Light (warm heirloom ivory `#f8f5ef`) and Dark (deep espresso obsidian `#110f0e`) modes without interfering with `.treewrap`'s opaque surface and fixed Tree of Life watermark (`--tree-watermark-url`).
- Honors `@media (prefers-reduced-motion: reduce)` and `:root[data-motion="reduce"]` by freezing animations, and hides decorative backdrop layers under `:root[data-contrast="high"]`.

### 3. Editorial Typography, Warm Heirloom Palette & Split-Hero (`index.html`, `src/styles/tokens.css`, `src/components/LandingPage.jsx`, `src/styles/landing.css`)
- **Typography & Palette:** Updated `--display` to `Fraunces` + `Tiro Devanagari Hindi` + `Georgia, serif` at refined weights (`500`–`550` instead of heavy `700`), paired with `Familjen Grotesk` + `Hind`, and warm archival ivory/espresso surface & garnet-crimson `--accent` / `--accent-fill` tokens (ensuring WCAG 2.1 AA contrast for white text on solid crimson controls in dark mode, removing hardcoded `#e12b4a` neon overrides).
- **Balanced Split-Hero:** Replaced the single-column empty-right-void hero with a 2-column desktop split-hero (`1.12fr / 0.88fr`, collapsing cleanly on mobile and `[data-viewport="mobile"]`) featuring an editorial hairline `.eyebrow` on the left and a calm, tactile **Archival Lineage Specimen Card** (3-generation SVG/HTML diagram for the Verma Family Chronicle) on the right.

### 4. Architectural Buttons, Gallery Video Frame, Clean Feature Art & Calm Navbar (`src/components/Navbar.jsx`, `src/components/LandingPage.jsx`, `src/styles/components.css`, `src/styles/landing.css`)
- **Architectural Button System:** Replaced pill-shaped (`9999px`) buttons, tabs, and badges with tailored `8px`/`10px` (`--radius-xs` / `--radius-sm`) architectural corners, crisp `1px` borders, and neutral archival elevation (removing colored neon glow shadows).
- **Navbar Declutter & CTA Deduplication:** Updated `#nav-btn-create-private` to render the concise `Create Tree` / `वृक्ष बनाएँ` label with quiet secondary hairline styling (eliminating duplicate `"Build your own tree"` competition above the fold) and styled `.nav-github-link` as an understated `16px` borderless icon while preserving every required test selector and collapsible-scroll contract.
- **Gallery Video Frame & Unobstructed Artwork:** Removed macOS traffic-light dots (`.demo-video-chrome`) from `#product-demo-video` in favor of a matte gallery frame and middot-separated highlights, and removed `01`–`04` / category pill overlays stamped over botanical feature illustrations (`.fac-media`), moving the editorial kicker cleanly into `.fac-body`.

### 5. Bilingual Parity (`src/i18n/en.js`, `src/i18n/hi.js`)
- Added matching English and authentic Devanagari Hindi keys for the hero archival lineage specimen card (`heroSpecimenTitle`, `heroSpecimenArchive`, `heroSpecimenGen1A`–`Gen3B`, `heroSpecimenCaption`), preserving 100% dictionary key parity.

---

## 2026-12-06 — UI/UX Pro Max Overhaul, Fixed Tree Watermark & Embedded Walkthrough

### 1. Zoom- & Pan-Invariant Tree of Life Canvas Watermark
- Added crisp vector Tree of Life watermark SVGs ([public/images/tree-watermark-light.svg](public/images/tree-watermark-light.svg) and [public/images/tree-watermark-dark.svg](public/images/tree-watermark-dark.svg)) matching the brand logo.
- Wired theme-aware `--tree-watermark-url` tokens in [src/styles/tokens.css](src/styles/tokens.css) (Light, Dark, and System Dark modes) and applied them to `.treewrap` in [src/styles/tree.css](src/styles/tree.css) with `background-attachment: scroll` so the watermark stays centered and unaffected by zooming or panning.

### 2. Shared Monochrome Vector SVG Icon System
- Created [src/components/Icons.jsx](src/components/Icons.jsx) with consistent `1.8px`-stroke monochrome SVG icons (`IconSettings`, `IconMoreVertical`, `IconLaptop`, `IconSmartphone`, `IconFullscreen`, `IconClose`, `IconUndo`, `IconRedo`, `IconReset`, `IconSparkle`, `IconStar`, `IconRelation`, `IconCalendar`, `IconPlay`).
- Replaced raw emojis (`💻`, `📱`) and inconsistent Unicode glyphs (`⚙`, `⋮`, `⛶`, `✕`, `✦`, `★`, `↶`, `↷`, `⟲`) across `SettingsPopover.jsx`, `Navbar.jsx`, `MobileBottomNav.jsx`, `CanvasDock.jsx`, `Canvas.jsx`, `Toolbar.jsx`, and `OnboardingToast.jsx`.

### 3. Landing Page Upgrade (`Product Demo + Features` Pattern) & Embedded Tutorial Video
- Streamlined the Hero CTA hierarchy in [src/components/LandingPage.jsx](src/components/LandingPage.jsx) to two primary buttons (`Explore Demo Tree →` and `Build your own tree`) plus a clean inline action row (`Join with Code` and `Watch 60s walkthrough`).
- Embedded the new-user walkthrough video ([public/media/vanshvriksha-tutorial.webm](public/media/vanshvriksha-tutorial.webm) + poster [public/media/vanshvriksha-tutorial-poster.png](public/media/vanshvriksha-tutorial-poster.png)) directly beneath the Hero inside a Liquid Glass browser frame with native controls, no autoplay (WCAG & `prefers-reduced-motion` compliant), and bilingual chapter highlight pills.
- Styled the new hero inline links and demo video showcase in [src/styles/landing.css](src/styles/landing.css).

### 4. Navigation, Feature Discoverability & Onboarding Polish
- **Non-blocking First Visit ([src/App.jsx](src/App.jsx)):** Scoped the auto-opening Welcome Sign-In modal strictly to private invite links / pending access codes so first-time visitors land directly on the clean Hero & Demo walkthrough.
- **Toolbar De-duplication & Feature Promotion ([src/components/Toolbar.jsx](src/components/Toolbar.jsx), [src/App.jsx](src/App.jsx)):** Removed the duplicate `Share & Code` button from the Toolbar (kept in the Navbar) and promoted **Find Relation** (Indian Kinship Solver) and **Milestones** (Birthdays & Anniversaries) directly into the primary Toolbar row with vector icons.
- **Uncluttered Onboarding Toast ([src/components/OnboardingToast.jsx](src/components/OnboardingToast.jsx), [src/styles/landing.css](src/styles/landing.css)):** Scoped Quick Tips to the interactive Tree view (not the Landing Page) and centered `.onboard-toast` at the bottom so it no longer overlaps the `Family Branches` sidebar.
- **Add Member Form Feedback ([src/components/AddModal.jsx](src/components/AddModal.jsx)):** Added live bilingual helper feedback beneath the Hindi name input when Devanagari auto-transliteration populates it.

### 5. Non-Blocking Google One Tap Sign-In (GIS / FedCM)
- Added [src/services/googleOneTap.js](src/services/googleOneTap.js) to lazily load Google Identity Services (`https://accounts.google.com/gsi/client`) for signed-out guests with FedCM support and session-level dismissal persistence.
- Added `GOOGLE_ONE_TAP_CLIENT_ID` and `signInWithGoogleIdToken()` in [src/services/firebase.js](src/services/firebase.js) to exchange Google One Tap ID tokens directly with Firebase Auth (`GoogleAuthProvider.credential` + `signInWithCredential`).
- Wired `promptGoogleOneTap` / `cancelGoogleOneTap` in [src/App.jsx](src/App.jsx) so visitors get a 1-tap bottom-sheet sign-in on mobile and floating card on desktop without blocking the Landing Page.
- Documented `VITE_GOOGLE_CLIENT_ID` in [.env.example](.env.example).

### 6. Media & Reference Tooling
- Saved the reusable Playwright tutorial recording script at [tutorial-video/record-tutorial.mjs](tutorial-video/record-tutorial.mjs) for re-recording after future UI updates.
