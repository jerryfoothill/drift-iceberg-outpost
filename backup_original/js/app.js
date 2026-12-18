/**
 * DRIFT: The Melting Iceberg Outpost — Main Cockpit Controller
 * Connects the 32-Point Multivariable Calculus Engine, Three.js 3D Polar World,
 * 2D Thermal & Lagrange Canvases, Procedural Audio, and Bilingual UI.
 */

import {
  CRITICAL_OFFSET_M,
  evaluateThermalNavigation,
  rawDeckHeight,
  deckDerivatives,
  tangentPlaneApprox,
  locateIceCoreExtrema,
  isInsideIcebergDomain,
  computeIcebergIntegralsAndBalance,
  solveLagrangeOptimization,
  computeDroneMission
} from './mathEngine.js';
import { OceanThermalCanvas, LagrangeTangencyCanvas } from './thermalMap2d.js';
import { PolarScene3D } from './scene3d.js';
import { PolarAudioEngine } from './audioEngine.js';
import { I18N } from './i18n.js';
import { buildLive32Applications, exportApplicationsMarkdown } from './ledger32.js';

const MODULE_SPECS = {
  drill: { type: 'drill', massKt: 18.5 },
  ballast: { type: 'ballast', massKt: 16.0 },
  cryo: { type: 'cryo', massKt: 5.2 },
  helipad: { type: 'helipad', massKt: 3.8 }
};

class DriftOutpostApp {
  constructor() {
    this.lang = 'en';
    this.mathXray = false;
    this.autoDrift = false;
    this.selectedTool = 'drill';
    this.nextModId = 2;

    this.audio = new PolarAudioEngine();

    this._initDialogFallbacks();
    this._initRangeSliders();
    this._resetGameState();

    // Initialize 3D Scene & 2D Canvases
    this.scene3d = new PolarScene3D(document.getElementById('three-container'), {
      getMeltScale: () => this.state.meltScale,
      onHoverSurface: (x, y) => this._handleSurfaceHover(x, y),
      onClickSurface: (x, y) => this._handleSurfaceClick(x, y),
      onClickModule: (modId) => this._handleModuleClick(modId)
    });

    this.thermalCanvas = new OceanThermalCanvas(document.getElementById('thermal-canvas'), (newRad) => {
      const deg = Math.round((newRad * 180) / Math.PI);
      this.state.headingDeg = deg;
      this._setSliderValue('slider-heading', deg);
      this._recomputeAll(false);
    });

    this.lagrangeCanvas = new LagrangeTangencyCanvas(document.getElementById('lagrange-canvas'));

    this._bindUIEvents();
    this._applyLanguage();
    this.scene3d.setSubsurfaceXray(0.4);
    this._recomputeAll(true);

    // Show Mission Briefing on first load
    const briefDialog = document.getElementById('briefing-dialog');
    if (briefDialog && typeof briefDialog.showModal === 'function') {
      briefDialog.showModal();
    }

    // Start 60fps animation & simulation loop
    this.lastFrameTime = performance.now();
    this.autoDriftAccumulator = 0;
    this._loop();
  }

  _resetGameState() {
    this.state = {
      cycle: 1,
      worldX: 8.0,
      worldY: 10.0,
      driftTrail: [{ x: 8.0, y: 10.0 }],
      headingDeg: -135,
      meltScale: 1.0,
      asymX: 0.25,
      asymY: 0.18,
      calvingFractures: [],
      cryoPowerX: 52,
      droneApex: 18,
      droneWindComp: 0.7,
      stormActive: false,
      gameOver: false,
      emergencyTimer: null, // 10s rebalance grace timer when |G_xy - B_xy| >= 5.4m or on calving
      stabilityHistory: [],
      lagrangeHistory: []
    };

    this.extractedCores = new Set();
    // Start with a base Drone Helipad near the center so 3D drone trajectory r(t) works immediately
    this.placedModules = [{ id: 1, type: 'helipad', x: 1.5, y: -1.5, massKt: 3.8 }];
    this.hoverProbe = tangentPlaneApprox(0, 0, 1.0, 1.0, 1.0);
    this.lockableCoreSite = null;
  }

  /**
   * Safari / cross-browser light-dismiss fallback for <dialog closedby="any">
   * per Modern Web Guidance
   */
  _initDialogFallbacks() {
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = dialog.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dialog.addEventListener('pointerdown', (e) => {
          pressedOutside = isOutside(e);
        });
        dialog.addEventListener('pointerup', (e) => {
          if (pressedOutside && isOutside(e)) dialog.close();
        });
      }
    }
  }

  /**
   * Sync CSS custom properties (--attr-min, --attr-max, --control-value) for styled native range sliders
   */
  _initRangeSliders() {
    for (const slider of document.querySelectorAll('input[type="range"]')) {
      this._syncSingleSlider(slider);
      slider.addEventListener('input', () => this._syncSingleSlider(slider));
    }
  }

  _syncSingleSlider(slider) {
    slider.style.setProperty('--attr-min', slider.min || 0);
    slider.style.setProperty('--attr-max', slider.max || 100);
    slider.style.setProperty('--control-value', slider.value);
  }

  _setSliderValue(id, val) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = String(val);
    this._syncSingleSlider(el);
  }

  /**
   * Master Calculus Evaluation Pipeline
   */
  _recomputeAll(rebuild3DMesh = false) {
    const s = this.state;
    this.extrema = locateIceCoreExtrema(s.meltScale);
    this.scene3d.cacheExtremaRefs(this.extrema, this.extractedCores);

    // 1. Evaluate Lagrange Multiplier Reactor Optimization (App #20)
    const preNav = evaluateThermalNavigation(s.worldX, s.worldY, (s.headingDeg * Math.PI) / 180, 3.2);
    this.lagrange = solveLagrangeOptimization(s.cryoPowerX, preNav.T, preNav.mag);

    // Thruster speed scales with Lagrange thruster power y
    const thrustSpeedKm = 1.4 + (this.lagrange.y / 65) * 3.4;
    this.nav = evaluateThermalNavigation(s.worldX, s.worldY, (s.headingDeg * Math.PI) / 180, thrustSpeedKm);

    // 2. Evaluate Multiple Integrals, Varying Density Mass, Center of Mass G & Buoyancy B (Apps #21–#32)
    this.balance = computeIcebergIntegralsAndBalance(s, this.placedModules);

    // 3. Check if any Deep Core Drill is within 6.4m of an unextracted Ice-Core extremum
    this.lockableCoreSite = null;
    for (const mod of this.placedModules) {
      if (mod.type !== 'drill') continue;
      for (const site of this.extrema) {
        if (this.extractedCores.has(site.id)) continue;
        if (Math.hypot(mod.x - site.x, mod.y - site.y) <= 6.4) {
          this.lockableCoreSite = site;
          break;
        }
      }
      if (this.lockableCoreSite) break;
    }

    // 4. Evaluate 3D Parametric Supply Drone Trajectory r(t) (Apps #1–#10)
    const padMod = [...this.placedModules].reverse().find((m) => m.type === 'helipad') || { x: 0, y: 0 };
    const padD = deckDerivatives(padMod.x, padMod.y, s.meltScale);
    // Tilt normal slightly by iceberg pitch/roll
    const padPos = { x: padMod.x, y: padMod.y, z: padD.z + 1.0 };
    this.drone = computeDroneMission(
      padPos,
      padD.normal,
      s.droneApex,
      s.droneWindComp,
      s.stormActive ? 2.1 : 1.0
    );

    // 5. Manage Emergency Rebalance Grace Window when horizontal offset >= 5.4m or right after Calving
    if (!s.gameOver) {
      if (this.balance.horizontalOffset >= CRITICAL_OFFSET_M) {
        if (this.balance.horizontalOffset > 9.2) {
          this._triggerGameOver('capsize');
        } else {
          this.balance.isCapsized = false; // Hold at steep warning tilt during 10s rescue window!
          if (s.emergencyTimer === null) {
            s.emergencyTimer = 10.0;
          }
          this.audio.playIceCreak(0.95);
        }
      } else if (
        s.emergencyTimer !== null &&
        !s.calvingShockLock &&
        this.balance.horizontalOffset < CRITICAL_OFFSET_M * 0.72
      ) {
        // Player actively counter-balanced the iceberg into the safe envelope!
        s.emergencyTimer = null;
      }

      if (this.balance.isSunk) {
        this._triggerGameOver('melt');
      }
    }

    // 6. Sync 3D Scene & 2D Canvases
    if (rebuild3DMesh) {
      this.scene3d.rebuildIcebergGeometry(s, this.extrema, this.extractedCores);
    }
    this.scene3d.syncModules(this.placedModules, s, this.lockableCoreSite?.id || null);
    this.scene3d.updateBalanceVisuals(this.balance);
    this.scene3d.updateDroneTrajectory(this.drone);
    this.thermalCanvas.render(this._getSimSnapshot(), this.mathXray);
    this.lagrangeCanvas.render(this.lagrange);

    this._renderHUD();
  }

  _getSimSnapshot() {
    return {
      state: this.state,
      nav: this.nav,
      balance: this.balance,
      lagrange: this.lagrange,
      drone: this.drone,
      hoverProbe: this.hoverProbe,
      extrema: this.extrema
    };
  }

  /**
   * Advances simulation by 1 Polar Cycle (drifting along ocean field, melting unevenly, testing thermal stress)
   */
  advanceCycle() {
    const s = this.state;
    if (s.gameOver) return;

    s.cycle += 1;
    s.worldX = Math.max(-94, Math.min(94, s.worldX + this.nav.vx));
    s.worldY = Math.max(-94, Math.min(94, s.worldY + this.nav.vy));
    s.driftTrail.push({ x: s.worldX, y: s.worldY });
    if (s.driftTrail.length > 40) s.driftTrail.shift();

    // Cryo-Shield Towers + Lagrange Efficiency reduce thermal ablation rate
    const cryoTowers = this.placedModules.filter((m) => m.type === 'cryo').length;
    const cryoMitigation = Math.max(0.38, 1 - cryoTowers * 0.14 - (this.lagrange.x / 100) * 0.32);
    const tempSeverity = Math.max(0.18, (this.nav.T + 3.6) / 7.5);
    const meltLoss = 0.022 * tempSeverity * cryoMitigation;

    s.meltScale = Math.max(0.42, s.meltScale - meltLoss);

    // Asymmetric ablation shifts toward warm gradient direction +∇T
    if (this.nav.mag > 1e-6) {
      s.asymX = Math.max(-0.9, Math.min(0.9, s.asymX + (this.nav.Tx / this.nav.mag) * 0.055));
      s.asymY = Math.max(-0.9, Math.min(0.9, s.asymY + (this.nav.Ty / this.nav.mag) * 0.055));
    }

    // Drop any edge modules that melted into the sea
    this.placedModules = this.placedModules.filter((m) => isInsideIcebergDomain(m.x, m.y, s));

    // Periodic Aurora Wind Storm every 4th cycle
    if (s.cycle % 4 === 0) {
      s.stormActive = !s.stormActive;
      this.scene3d.setStormVisuals(s.stormActive);
    }

    // Automatic Thermal Stress Calving if ||∇T|| front stress is high and < 2 fractures so far
    if (this.nav.mag > 0.056 && s.calvingFractures.length < 2 && s.cycle >= 3) {
      this.triggerCalvingEvent();
      return;
    }

    s.stabilityHistory.push(this.balance.stabilityRatio);
    s.lagrangeHistory.push(this.lagrange.efficiencyRatio);

    this._recomputeAll(true);
  }

  /**
   * Dramatic Parabolic Calving Fracture Event (App #26)
   */
  triggerCalvingEvent() {
    const s = this.state;
    if (s.gameOver) return;

    // Pick fracture angle facing warm gradient (or cycling quadrants so repeated Sandbox clicks always carve a fresh slab!)
    const baseAngle =
      s.calvingFractures.length === 0
        ? Math.atan2(this.nav.Ty, this.nav.Tx)
        : s.calvingFractures[s.calvingFractures.length - 1].angle + 2.25;

    // Keep offset >= 21.5m so the 3 interior Ice-Core extrema (~13–15m radius) stay safely drillable on deck!
    const offset = Math.max(19.5, 24.5 * s.meltScale);
    s.calvingFractures.push({
      angle: baseAngle,
      offset,
      curvature: 0.014
    });

    // Drop any outer modules caught on the detached slab
    this.placedModules = this.placedModules.filter((m) => isInsideIcebergDomain(m.x, m.y, s));

    // Start 10-second Emergency Rebalance visual alert so player feels the sudden G–B shift!
    s.emergencyTimer = 10.0;
    s.calvingShockLock = true;

    this.audio.playCalvingCrack();
    this.scene3d.spawnCalvingChunkEffect(baseAngle);
    this._recomputeAll(true);
  }

  _handleSurfaceHover(x, y) {
    if (x === null || y === null) return;
    this.hoverProbe = {
      ...tangentPlaneApprox(x, y, 1.0, 1.0, this.state.meltScale),
      deriv: deckDerivatives(x, y, this.state.meltScale)
    };
    this._renderHoverProbe();
  }

  _handleSurfaceClick(x, y) {
    const s = this.state;
    if (s.gameOver) return;
    if (!isInsideIcebergDomain(x, y, s)) return;

    if (this.selectedTool === 'remove') {
      // Find nearest module within 4.5m
      let nearestIdx = -1;
      let bestDist = 4.5;
      this.placedModules.forEach((m, idx) => {
        const d = Math.hypot(m.x - x, m.y - y);
        if (d < bestDist) {
          bestDist = d;
          nearestIdx = idx;
        }
      });
      if (nearestIdx >= 0) {
        this.placedModules.splice(nearestIdx, 1);
        this.audio.playPlaceModule(false);
        this._recomputeAll(false);
      }
      return;
    }

    const spec = MODULE_SPECS[this.selectedTool];
    if (!spec) return;

    // Limit to 1 active Deep Core Drill & 1 Helipad (relocates existing one cleanly!)
    if (spec.type === 'drill' || spec.type === 'helipad') {
      this.placedModules = this.placedModules.filter((m) => m.type !== spec.type);
    } else if (this.placedModules.length >= 10) {
      return;
    }

    this.placedModules.push({
      id: this.nextModId++,
      type: spec.type,
      x,
      y,
      massKt: spec.massKt
    });

    // Placing a counterweight module unlocks emergency banner dismissal if offset is now safe
    if (spec.type === 'ballast') {
      s.calvingShockLock = false;
    }

    this.audio.playPlaceModule(spec.massKt >= 10);
    this._recomputeAll(false);
  }

  _handleModuleClick(modId) {
    if (this.selectedTool !== 'remove') return false;
    const idx = this.placedModules.findIndex((m) => m.id === modId);
    if (idx >= 0) {
      this.placedModules.splice(idx, 1);
      this.audio.playPlaceModule(false);
      this._recomputeAll(false);
      return true;
    }
    return false;
  }

  extractLockedCore() {
    if (!this.lockableCoreSite || this.state.gameOver) return;
    const site = this.lockableCoreSite;
    this.extractedCores.add(site.id);
    this.audio.playCoreExtracted();
    this.scene3d.launchDroneAnimation(true);
    this._recomputeAll(true);

    if (this.extractedCores.size >= 3) {
      setTimeout(() => {
        if (!this.state.gameOver) this._triggerGameOver('win');
      }, 1300);
    }
  }

  _triggerGameOver(reason) {
    this.state.gameOver = true;
    this.autoDrift = false;
    this.state.emergencyTimer = null;

    if (reason === 'capsize') {
      this.balance.isCapsized = true;
      this.scene3d.updateBalanceVisuals(this.balance);
      this.audio.playCalvingCrack();
    }

    const t = I18N[this.lang];
    const dlg = document.getElementById('endgame-dialog');
    const titleEl = document.getElementById('endgame-title');
    const descEl = document.getElementById('endgame-desc');
    const statsEl = document.getElementById('endgame-stats');

    if (reason === 'win') {
      titleEl.textContent = t.winTitle;
      descEl.textContent =
        this.lang === 'zh'
          ? '你在动态非均匀融化的极地冰山上精准维持了三重积分质心平衡，成功钻取并空运全部 3 枚 Hessian 驻点远古冰芯！'
          : 'You maintained 3D Center-of-Mass stability across a melting, fracturing glacial solid and airlifted all 3 Hessian extrema ice cores!';
    } else if (reason === 'capsize') {
      titleEl.textContent = t.loseCapsizeTitle;
      descEl.textContent = `Horizontal lever arm |G_xy − B_xy| reached ${this.balance.horizontalOffset.toFixed(
        2
      )} m (> ${CRITICAL_OFFSET_M} m), generating ${this.balance.torque.mag.toFixed(
        0
      )} MN·m of cross-product capsizing torque τ = (r_G − r_B) × F_g.`;
    } else {
      titleEl.textContent = t.loseMeltTitle;
      descEl.textContent = `Submerged keel triple integral V_sub dropped to ${this.balance.subVolume.toFixed(
        0
      )} m³, insufficient for Archimedes buoyancy equilibrium.`;
    }

    const avgStab =
      this.state.stabilityHistory.length > 0
        ? (this.state.stabilityHistory.reduce((a, b) => a + b, 0) / this.state.stabilityHistory.length) * 100
        : this.balance.stabilityRatio * 100;
    const avgLag =
      this.state.lagrangeHistory.length > 0
        ? (this.state.lagrangeHistory.reduce((a, b) => a + b, 0) / this.state.lagrangeHistory.length) * 100
        : this.lagrange.efficiencyRatio * 100;

    statsEl.innerHTML = `
      <div><dt>${t.coresLabel}</dt><dd>${this.extractedCores.size} / 3</dd></div>
      <div><dt>${t.cycleLabel}</dt><dd>${this.state.cycle}</dd></div>
      <div><dt>Avg Balance Margin</dt><dd>${avgStab.toFixed(1)}%</dd></div>
      <div><dt>Lagrange Efficiency</dt><dd>${avgLag.toFixed(1)}%</dd></div>
    `;

    setTimeout(() => {
      if (dlg && !dlg.open) dlg.showModal();
    }, reason === 'capsize' ? 1100 : 300);
  }

  _bindUIEvents() {
    // Auto Drift / Step / Reset
    document.getElementById('btn-play').addEventListener('click', () => {
      this.audio.init();
      this.autoDrift = !this.autoDrift;
      this._renderHUD();
    });

    document.getElementById('btn-step').addEventListener('click', () => {
      this.audio.init();
      this.advanceCycle();
    });

    const doReset = () => {
      const endDlg = document.getElementById('endgame-dialog');
      if (endDlg?.open) endDlg.close();
      this._resetGameState();
      this.scene3d.resetTilt();
      this.scene3d.setStormVisuals(false);
      this._setSliderValue('slider-heading', -135);
      this._setSliderValue('slider-cryo', 52);
      this._recomputeAll(true);
    };
    document.getElementById('btn-reset').addEventListener('click', doReset);
    document.getElementById('btn-play-again').addEventListener('click', doReset);

    // Math X-Ray Master Toggle
    document.getElementById('btn-xray').addEventListener('click', () => {
      this.mathXray = !this.mathXray;
      document.body.classList.toggle('xray-active', this.mathXray);
      document.getElementById('btn-xray').setAttribute('aria-pressed', String(this.mathXray));
      document.getElementById('xray-hud-overlay').hidden = !this.mathXray;

      if (this.mathXray && Number(document.getElementById('slider-subsurface').value) < 68) {
        this._setSliderValue('slider-subsurface', 72);
        this.scene3d.setSubsurfaceXray(0.72);
        document.getElementById('val-subsurface').textContent = '72%';
      }
      this.scene3d.setMathXray(this.mathXray, this.state);
      this.thermalCanvas.render(this._getSimSnapshot(), this.mathXray);
      this._renderHUD();
    });

    // 32 Applications Live Ledger Modal
    document.getElementById('btn-ledger').addEventListener('click', () => {
      this._populateLedgerModal();
      document.getElementById('ledger-dialog').showModal();
    });

    document.getElementById('btn-copy-markdown').addEventListener('click', async () => {
      const apps = buildLive32Applications(this._getSimSnapshot(), this.lang);
      const md = exportApplicationsMarkdown(apps, this.lang);
      try {
        await navigator.clipboard.writeText(md);
        const toast = document.getElementById('copy-toast');
        toast.textContent = I18N[this.lang].copiedToast;
        toast.hidden = false;
        setTimeout(() => {
          toast.hidden = true;
        }, 3200);
      } catch {
        // Fallback selection ignore
      }
    });

    // Briefing, Audio, Language
    document.getElementById('btn-briefing').addEventListener('click', () => {
      document.getElementById('briefing-dialog').showModal();
    });

    document.getElementById('btn-audio').addEventListener('click', (e) => {
      const muted = this.audio.toggleMute();
      e.currentTarget.textContent = muted ? '🔇' : '🔊';
      e.currentTarget.setAttribute('aria-pressed', String(!muted));
    });

    document.getElementById('btn-lang').addEventListener('click', () => {
      this.lang = this.lang === 'en' ? 'zh' : 'en';
      document.documentElement.lang = this.lang;
      this._applyLanguage();
      this._recomputeAll(false);
    });

    // Thruster Heading Slider & Align to −∇T button
    document.getElementById('slider-heading').addEventListener('input', (e) => {
      this.state.headingDeg = Number(e.target.value);
      this._recomputeAll(false);
    });

    document.getElementById('btn-align-grad').addEventListener('click', () => {
      const optDeg = Math.round((Math.atan2(this.nav.escapeUy, this.nav.escapeUx) * 180) / Math.PI);
      this.state.headingDeg = optDeg;
      this._setSliderValue('slider-heading', optDeg);
      this._recomputeAll(false);
    });

    // Subsurface Abyssal X-Ray Slider
    document.getElementById('slider-subsurface').addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      document.getElementById('val-subsurface').textContent = `${pct}%`;
      this.scene3d.setSubsurfaceXray(pct / 100);
    });

    // Lagrange Reactor Slider & Snap to Optimum
    document.getElementById('slider-cryo').addEventListener('input', (e) => {
      this.state.cryoPowerX = Number(e.target.value);
      this._recomputeAll(false);
    });

    document.getElementById('btn-snap-lagrange').addEventListener('click', () => {
      const xOpt = Math.round(this.lagrange.xOpt);
      this.state.cryoPowerX = xOpt;
      this._setSliderValue('slider-cryo', xOpt);
      this._recomputeAll(false);
    });

    // 3D Drone Trajectory Sliders & Launch
    document.getElementById('slider-apex').addEventListener('input', (e) => {
      this.state.droneApex = Number(e.target.value);
      this._recomputeAll(false);
    });

    document.getElementById('slider-windcomp').addEventListener('input', (e) => {
      this.state.droneWindComp = Number(e.target.value) / 100;
      this._recomputeAll(false);
    });

    document.getElementById('btn-launch-drone').addEventListener('click', () => {
      this.audio.playDroneLaunch();
      this.scene3d.launchDroneAnimation(false);
    });

    document.getElementById('btn-extract-core').addEventListener('click', () => {
      this.extractLockedCore();
    });

    // Outpost Module Selection Palette
    for (const btn of document.querySelectorAll('.module-btn')) {
      btn.addEventListener('click', () => {
        this.selectedTool = btn.dataset.module;
        for (const b of document.querySelectorAll('.module-btn')) {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-pressed', String(active));
        }
      });
    }

    // Demo Sandbox Popover Triggers
    const hidePopover = () => {
      const pop = document.getElementById('sandbox-menu');
      if (pop && typeof pop.hidePopover === 'function' && pop.matches(':popover-open')) {
        pop.hidePopover();
      }
    };

    document.getElementById('sb-calve').addEventListener('click', () => {
      hidePopover();
      this.triggerCalvingEvent();
    });

    document.getElementById('sb-aurora').addEventListener('click', () => {
      hidePopover();
      this.state.stormActive = !this.state.stormActive;
      this.scene3d.setStormVisuals(this.state.stormActive);
      this._recomputeAll(false);
    });

    document.getElementById('sb-drone').addEventListener('click', () => {
      hidePopover();
      this.audio.playDroneLaunch();
      this.scene3d.launchDroneAnimation(true);
    });

    document.getElementById('sb-xray-max').addEventListener('click', () => {
      hidePopover();
      this._setSliderValue('slider-subsurface', 95);
      document.getElementById('val-subsurface').textContent = '95%';
      this.scene3d.setSubsurfaceXray(0.95);
    });
  }

  _applyLanguage() {
    const t = I18N[this.lang];
    const map = {
      'app-title': t.appTitle,
      'app-subtitle': t.appSubtitle,
      'lbl-cycle': t.cycleLabel,
      'lbl-cores': t.coresLabel,
      'lbl-stability': t.stabilityLabel,
      'lbl-buoyancy': t.buoyancyLabel,
      'txt-xray': t.mathXrayBtn,
      'txt-ledger': t.ledgerBtn,
      'txt-sandbox': t.sandboxBtn,
      'txt-briefing': t.briefingBtn,
      'btn-lang': t.langBtn,
      'txt-step': t.stepBtn,
      'txt-reset': t.resetBtn,
      'h-thermal': t.thermalTitle,
      'txt-thermal-hint': t.thermalHint,
      'lbl-heading': t.headingLabel,
      'txt-align-grad': t.alignNegGradBtn,
      'lbl-temp': t.tempReadout,
      'lbl-gradmag': t.gradMagReadout,
      'lbl-dirderiv': t.dirDerivReadout,
      'lbl-chain': t.chainRuleReadout,
      'lbl-subsurface': t.subsurfaceLabel,
      'txt-probe-title': t.cursorInspectorTitle,
      'txt-emerg-title': t.emergencyTitle,
      'txt-emerg-sub': t.emergencySub,
      'txt-drone-btn': t.launchDroneBtn,
      'h-modules': t.modulesTitle,
      'txt-mod-drill': t.mod_drill,
      'txt-mod-drill-desc': t.mod_drill_desc,
      'txt-mod-ballast': t.mod_ballast,
      'txt-mod-ballast-desc': t.mod_ballast_desc,
      'txt-mod-cryo': t.mod_cryo,
      'txt-mod-cryo-desc': t.mod_cryo_desc,
      'txt-mod-helipad': t.mod_helipad,
      'txt-mod-helipad-desc': t.mod_helipad_desc,
      'txt-mod-remove': t.mod_remove,
      'txt-mod-remove-desc': t.mod_remove_desc,
      'h-lagrange': t.lagrangeTitle,
      'txt-lagrange-sub': t.lagrangeSub,
      'lbl-cryo-alloc': t.cryoAllocLabel,
      'txt-snap-lagrange': t.applyLagrangeBtn,
      'h-drone-tuning': t.droneTuningTitle,
      'lbl-apex': t.apexSliderLabel,
      'lbl-windcomp': t.windCompLabel,
      'h-math-panel': t.mathPanelTitle,
      'sum-pillar-a': t.pillarA,
      'sum-pillar-b': t.pillarB,
      'sum-pillar-c': t.pillarC,
      'sb-calve': `⚡ ${t.sbCalve}`,
      'sb-aurora': `🌌 ${t.sbAurora}`,
      'sb-drone': `🚁 ${t.sbDrone}`,
      'sb-xray-max': `🌊 ${t.sbXrayMax}`,
      'brief-title': t.briefTitle,
      'brief-lead': t.briefLead,
      'brief-s1-title': t.briefStep1Title,
      'brief-s1-body': t.briefStep1Body,
      'brief-s2-title': t.briefStep2Title,
      'brief-s2-body': t.briefStep2Body,
      'brief-s3-title': t.briefStep3Title,
      'brief-s3-body': t.briefStep3Body,
      'btn-start-mission': t.startMissionBtn,
      'btn-play-again': t.playAgainBtn,
      'txt-copy-report': t.copyReportBtn
    };

    for (const [id, text] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }

    const zh = this.lang === 'zh';
    document.getElementById('leg-g').textContent = zh ? 'G (联合重心)' : 'G (Center of Mass)';
    document.getElementById('leg-b').textContent = zh ? 'B (阿基米德浮心)' : 'B (Center of Buoyancy)';
    document.getElementById('leg-rock').textContent = zh ? '冰碛岩核 ρ(x,y,z)' : 'Moraine Rock ρ(x,y,z)';
    document.getElementById('xray-tag-balance').textContent = zh
      ? '∭ 变密度三重积分 · 重心与浮心平衡'
      : '∭ Triple Integral Balance';
    document.getElementById('xray-tag-torque').textContent = zh
      ? '三维叉积倾覆力矩 τ = (r_G − r_B) × F_g'
      : 'τ = (r_G − r_B) × F_g';
    document.getElementById('xray-tag-drone').textContent = zh
      ? 'r(t) 无人机空间弧长与曲率 κ'
      : 'r(t) 3D Drone & Curvature κ';
    document.getElementById('txt-badge-alpha').innerHTML = zh
      ? '<strong>CORE-α</strong> (极大值, D&gt;0)'
      : '<strong>CORE-α</strong> (Max, D&gt;0)';
    document.getElementById('txt-badge-beta').innerHTML = zh
      ? '<strong>CORE-β</strong> (极小值, D&gt;0)'
      : '<strong>CORE-β</strong> (Min, D&gt;0)';
    document.getElementById('txt-badge-gamma').innerHTML = zh
      ? '<strong>CORE-γ</strong> (鞍点, D&lt;0)'
      : '<strong>CORE-γ</strong> (Saddle, D&lt;0)';
    this._renderHoverProbe();
  }

  _renderHoverProbe() {
    const p = this.hoverProbe;
    if (!p) return;
    const d = p.deriv || deckDerivatives(p.x0, p.y0, this.state.meltScale);

    const labels = {
      local_max: this.lang === 'zh' ? '局部极大值 (冰峰)' : 'Local Max (D>0, h_xx<0)',
      local_min: this.lang === 'zh' ? '局部极小值 (冰谷)' : 'Local Min (D>0, h_xx>0)',
      saddle: this.lang === 'zh' ? '鞍点 (冰脊山口)' : 'Saddle Point (D<0)',
      regular: this.lang === 'zh' ? '常规曲面点' : 'Regular Surface'
    };

    document.getElementById('val-probe-class').textContent = labels[d.classification] || labels.regular;
    document.getElementById('val-probe-coords').textContent = `(x, y, h) = (${p.x0.toFixed(1)}, ${p.y0.toFixed(
      1
    )}, ${p.z0.toFixed(2)}) m`;
    document.getElementById('val-probe-grad').textContent = `∇h = ⟨${d.hx.toFixed(2)}, ${d.hy.toFixed(
      2
    )}⟩ | D = ${d.hessianD.toFixed(4)}`;
    document.getElementById('val-probe-tangent').textContent = `Tangent L(x,y): |h − L| = ${p.approxError.toFixed(
      3
    )} m`;
  }

  _renderHUD() {
    const t = I18N[this.lang];
    const s = this.state;
    const b = this.balance;
    const nav = this.nav;
    const lag = this.lagrange;
    const dr = this.drone;

    // Top Header
    document.getElementById('txt-play').textContent = this.autoDrift ? t.pauseBtn : t.playBtn;
    document.getElementById('val-cycle').textContent = String(s.cycle);
    document.getElementById('val-cores').textContent = `${this.extractedCores.size} / 3`;

    const stabPct = Math.round(b.stabilityRatio * 100);
    const stabEl = document.getElementById('val-stability');
    stabEl.textContent = `${stabPct}%`;
    stabEl.className = `metric-val ${
      stabPct > 48 ? 'accent-emerald' : stabPct > 22 ? 'accent-gold' : 'accent-red'
    }`;

    document.getElementById('val-buoyancy').textContent = `${b.totalMassKt.toFixed(1)} / ${b.maxBuoyancyKt.toFixed(
      0
    )} kt`;

    // Left Thermal Readouts
    document.getElementById('val-world-coords').textContent = `(${s.worldX.toFixed(1)}, ${s.worldY.toFixed(1)}) km`;
    document.getElementById('val-heading').textContent = `${s.headingDeg}°`;
    document.getElementById('val-temp').textContent = `${nav.T >= 0 ? '+' : ''}${nav.T.toFixed(2)} °C`;
    document.getElementById('val-gradmag').textContent = `${nav.mag.toFixed(3)} °C/km`;
    document.getElementById('val-dirderiv').textContent = `${nav.dirDeriv >= 0 ? '+' : ''}${nav.dirDeriv.toFixed(
      3
    )} °C/km`;
    document.getElementById('val-chain').textContent = `${nav.dTdt >= 0 ? '+' : ''}${nav.dTdt.toFixed(3)} °C/cyc`;

    // Core Badges & Extract CTA
    ['alpha', 'beta', 'gamma'].forEach((id) => {
      const badge = document.getElementById(`badge-core-${id}`);
      if (badge) badge.classList.toggle('extracted', this.extractedCores.has(id));
    });

    const extractBtn = document.getElementById('btn-extract-core');
    if (this.lockableCoreSite) {
      extractBtn.hidden = false;
      document.getElementById('txt-extract-btn').textContent = `${t.extractReadyBtn} (${this.lockableCoreSite.code})`;
    } else {
      extractBtn.hidden = true;
    }

    // Emergency Banner
    const emergEl = document.getElementById('emergency-banner');
    if (s.emergencyTimer !== null && !s.gameOver) {
      emergEl.hidden = false;
      document.getElementById('val-emerg-timer').textContent = `${Math.max(0, s.emergencyTimer).toFixed(1)}s`;
    } else {
      emergEl.hidden = true;
    }

    // Right Panel Lagrange & Drone Readouts
    document.getElementById('val-lagrange-eff').textContent = `Eff: ${(lag.efficiencyRatio * 100).toFixed(1)}%`;
    document.getElementById('val-cryo-alloc').textContent = `x=${lag.x.toFixed(0)} MW | y=${lag.y.toFixed(1)} MW`;
    document.getElementById('val-apex').textContent = `${s.droneApex} m`;
    document.getElementById('val-windcomp').textContent = `${Math.round(s.droneWindComp * 100)}%`;

    // Math X-Ray Viewport Live Equations
    if (this.mathXray) {
      document.getElementById('xray-eq-balance').textContent = `G=(${b.G.x.toFixed(2)}, ${b.G.y.toFixed(
        2
      )}, ${b.G.z.toFixed(1)})m | B=(${b.B.x.toFixed(2)}, ${b.B.y.toFixed(2)}, ${b.B.z.toFixed(
        1
      )})m | Δr_⊥=${b.horizontalOffset.toFixed(2)}/${CRITICAL_OFFSET_M}m`;

      const pitchDeg = ((b.targetPitch * 180) / Math.PI).toFixed(1);
      const rollDeg = ((b.targetRoll * 180) / Math.PI).toFixed(1);
      document.getElementById('xray-eq-torque').textContent = `‖τ‖ = ‖(r_G−r_B)×F_g‖ = ${b.torque.mag.toFixed(
        1
      )} MN·m | Tilt=(${pitchDeg}°, ${rollDeg}°)`;

      document.getElementById('xray-eq-drone').textContent = `L = ∫₀¹‖r′(t)‖dt = ${dr.arcLength.toFixed(
        1
      )}m | κ_max = ${dr.maxCurvature.toFixed(4)}m⁻¹ | θ_land = ${dr.landingAngleDeg.toFixed(1)}°`;
    }

    // Populate Right Panel 3-Pillar Live Telemetry Accordions
    const zh = this.lang === 'zh';
    const row = (k, v) => `<div class="formula-row"><dt>${k}</dt><dd>${v}</dd></div>`;

    document.getElementById('dl-pillar-c').innerHTML = [
      row(zh ? '∬_R 1 dA (不规则冰面面积)' : '∬_R 1 dA (Deck Area)', `${b.deckArea.toFixed(0)} m²`),
      row(zh ? '∬_R h(x,y) dA (水上冰体积)' : '∬_R h(x,y) dA (Top Vol)', `${b.topVolume.toFixed(0)} m³`),
      row(zh ? '∭_{E_sub} 1 dV (水下体积)' : '∭_{E_sub} 1 dV (Keel Vol)', `${b.subVolume.toFixed(0)} m³`),
      row(zh ? '∭_E ρ(x,y,z) dV (变密度质量)' : '∭_E ρ(x,y,z) dV (Ice Mass)', `${b.iceMass.toFixed(1)} kt`),
      row(zh ? '联合重心 G(x̄,ȳ,z̄)' : 'Center of Mass G(x̄,ȳ,z̄)', `(${b.G.x.toFixed(2)}, ${b.G.y.toFixed(2)}, ${b.G.z.toFixed(1)}) m`),
      row(zh ? '阿基米德浮心 B' : 'Center of Buoyancy B', `(${b.B.x.toFixed(2)}, ${b.B.y.toFixed(2)}, ${b.B.z.toFixed(1)}) m`),
      row(zh ? '水平平衡偏移 |G_xy − B_xy|' : 'Balance Offset |G_xy − B_xy|', `${b.horizontalOffset.toFixed(2)} / ${CRITICAL_OFFSET_M} m`)
    ].join('');

    document.getElementById('dl-pillar-b').innerHTML = [
      row(zh ? '温度梯度 ∇T(X, Y)' : 'Gradient ∇T(X, Y)', `⟨${nav.Tx.toFixed(3)}, ${nav.Ty.toFixed(3)}⟩`),
      row(zh ? '方向导数 D_u T = ∇T·u' : 'Directional D_u T = ∇T·u', `${nav.dirDeriv.toFixed(4)} °C/km`),
      row(zh ? '链式变温率 dT/dt = ∇T·v' : 'Chain Rule dT/dt = ∇T·v', `${nav.dTdt.toFixed(3)} °C/cyc`),
      row(zh ? 'Hessian 三驻点 (α/β/γ)' : 'Hessian Extrema (α/β/γ)', zh ? '极大 / 极小 / 鞍点' : 'Max / Min / Saddle'),
      row(zh ? '拉格朗日最优 (x*, y*, λ*)' : 'Lagrange Opt (x*, y*, λ*)', `(${lag.xOpt.toFixed(1)}, ${lag.yOpt.toFixed(1)}), λ=${lag.lambdaOpt.toFixed(2)}`)
    ].join('');

    document.getElementById('dl-pillar-a').innerHTML = [
      row(zh ? '三维相对位移 ‖P₃ − P₀‖' : 'Displacement ‖P₃ − P₀‖', `${dr.dist.toFixed(1)} m`),
      row(zh ? '极光涡旋风场 W(x,y,z)' : 'Aurora Wind W(x,y,z)', `⟨${dr.midWind.x.toFixed(1)}, ${dr.midWind.y.toFixed(1)}, ${dr.midWind.z.toFixed(1)}⟩ m/s`),
      row(zh ? '航线弧长 ∫₀¹‖r′(t)‖dt' : 'Arc Length ∫₀¹‖r′(t)‖dt', `${dr.arcLength.toFixed(1)} m`),
      row(zh ? '最大空间曲率 κ_max' : 'Max Curvature κ_max', `${dr.maxCurvature.toFixed(4)} m⁻¹`),
      row(zh ? '点积着陆夹角 θ_land' : 'Touchdown Dot Angle θ', `${dr.landingAngleDeg.toFixed(1)}°`),
      row(zh ? '叉积倾覆力矩 ‖(r_G−r_B)×F_g‖' : 'Cross Torque ‖(r_G−r_B)×F_g‖', `${b.torque.mag.toFixed(0)} MN·m`)
    ].join('');
  }

  _populateLedgerModal() {
    const apps = buildLive32Applications(this._getSimSnapshot(), this.lang);
    const tbody = document.getElementById('ledger-tbody');
    tbody.innerHTML = apps
      .map(
        (a) => `
        <tr>
          <td><strong>#${String(a.id).padStart(2, '0')}</strong></td>
          <td><span class="pillar-pill pillar-${a.pillar}">Pillar ${a.pillar}</span></td>
          <td><strong>${a.concept}</strong></td>
          <td>${a.location}</td>
          <td><code>${a.formula}</code></td>
          <td><code>${a.liveValue}</code></td>
          <td>${a.impact}</td>
        </tr>
      `
      )
      .join('');
  }

  _loop() {
    requestAnimationFrame(() => this._loop());

    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    // Auto-drift cycle timer (1 cycle every 3.5 seconds when Auto Drift is active)
    if (this.autoDrift && !this.state.gameOver) {
      this.autoDriftAccumulator += dt;
      if (this.autoDriftAccumulator >= 3.5) {
        this.autoDriftAccumulator = 0;
        this.advanceCycle();
      }
    }

    // Emergency 10s Rebalance countdown
    if (this.state.emergencyTimer !== null && !this.state.gameOver) {
      this.state.emergencyTimer -= dt;
      const timerEl = document.getElementById('val-emerg-timer');
      if (timerEl) timerEl.textContent = `${Math.max(0, this.state.emergencyTimer).toFixed(1)}s`;

      if (this.state.emergencyTimer <= 0) {
        this.state.calvingShockLock = false;
        if (this.balance.horizontalOffset >= CRITICAL_OFFSET_M) {
          this._triggerGameOver('capsize');
        } else {
          // Survived the calving shock!
          this.state.emergencyTimer = null;
          document.getElementById('emergency-banner').hidden = true;
        }
      }
    }

    this.scene3d.tick();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.driftApp = new DriftOutpostApp();
});
