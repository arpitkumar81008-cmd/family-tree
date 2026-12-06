# Changelog (`changes.md`)

All notable UI, UX, and feature updates to **VanshVriksha** (`family-tree`).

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
