# DRIFT: The Melting Iceberg Outpost (《DRIFT：融冰方舟》v2.0)

**G12 Multivariable Calculus Final Project — Real-Time 3D Polar Physics, Navigation & Optimization Lab**

🌐 **Live Playable Website (GitHub Pages):** https://jerryfoothill.github.io/drift-iceberg-outpost/

## How to Launch Locally (100% Static & Offline-Ready)

### Option 1: Double-Click Launcher (macOS)
Double-click `start_drift.command` in Finder (or run `./start_drift.command`).

### Option 2: Terminal One-Liner (Chrome & Safari Compatible)
```bash
cd "/Users/lesliexu/Library/Mobile Documents/com~apple~CloudDocs/Chat GPT/2026-12-12/new-chat/drift-iceberg-outpost"
python3 -m http.server 8420
```
Then open:
- **Main Game:** `http://localhost:8420`
- **In-Browser Numerical Verification Suite:** `http://localhost:8420/tests/math_tests.html`

### Option 3: CLI Numerical Verification (macOS Built-in JavaScriptCore, Zero External Dependencies)
```bash
/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc -m tests/mathTests.mjs
```

## Key v2.0 Upgrades
- **36 Verified Multivariable Calculus Applications** (`js/mathEngine.js` & `js/ledger32.js`), each carrying all 11 documentation fields (concept, chapter, location, formula, variables/units, live inputs, calculation steps, live output, gameplay impact, source function, and modeling assumptions) with pipe-safe Markdown & JSON export.
- **Refactored Core Gameplay Loop (Zero-Cycle Instant-Win Fixed):** Multi-cycle drilling at Hessian critical sites (CORE-α Max, CORE-β Min, CORE-γ Saddle) with terrain slope/2nd-order Taylor costs, real MWh energy economy, counterweight G–B balancing, and mandatory full-path-validated 3D drone airlift delivery before cores count toward victory.
- **Unified Geometry & Real Integrated Melting:** Exact closed-form clipped boundary `effectiveBoundaryRadius(θ, state)` shared identically by the 3D mesh and integrators, true non-overlapping clipped Cryo-Shield union area `R ∩ (⋃ D_i)`, 3D curved surface area integral `S_deck`, true submerged buoyancy centroid `B` (removed unphysical artificial shift), 3D Moments of Inertia `I_x, I_y, I_z`, and real physical flight time `τ ∈ [0, T]` (`m/s`, `m/s²`).
- **12 Independent Toggleable Math Layers & 3 Modes:** `Tutorial Mode`, `Mission Mode`, and 6 reproducible `Demonstration Mode` classroom scenarios, plus comprehensive `Mission Report` export.
- **Recoverable Original Backup:** Full original codebase preserved untouched in `backup_original/`.
