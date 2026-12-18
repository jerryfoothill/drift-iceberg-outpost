/**
 * DRIFT: The Melting Iceberg Outpost (v2.0) — Main Cockpit Controller
 *
 * Refactored Core Gameplay Loop:
 *   Observe Iceberg & Ocean → Analyze Site & Calculus Data → Optimize Energy (Lagrange x, y)
 *   → Deploy Facilities (Slope & Energy Gated) → Multi-Cycle Drilling (α, β, γ)
 *   → Plan & Validate Safe 3D Drone Flight r(τ) → Advance Cycles (Real Integrated Melt & Recharge)
 *   → Complete Safe Core Airlift to Supply Ship → Victory & Comprehensive Mission Report
 */

import {
  CRITICAL_OFFSET_M,
  DRONE_LIMITS,
  MAX_SAFE_SLOPE,
  MODULE_SPECS,
  evaluateThermalNavigation,
  deckDerivatives,
  evaluateSiteTerrainAnalysis,
  locateIceCoreExtrema,
  isInsideIcebergDomain,
  computeIcebergIntegralsAndBalance,
  solveLagrangeOptimization,
  computeDroneMission
} from './mathEngine.js';
import { OceanThermalCanvas, LagrangeTangencyCanvas } from './thermalMap2d.js';
import { PolarScene3D, DEFAULT_LAYERS } from './scene3d.js';
import { PolarAudioEngine } from './audioEngine.js';
import { I18N } from './i18n.js';
import {
  buildLiveMathApplications,
  exportApplicationsMarkdown,
  exportApplicationsJSON,
  sanitizeMarkdownCell
} from './ledger32.js';

const TUTORIAL_STEPS = {
  en: [
    {
      title: 'Step 1/6 — Observe Ocean Field & Iceberg Balance',
      body: 'Check the Ocean Thermal Map on the left (−∇T cooling direction) and slide Subsurface X-Ray to inspect Red G vs Cyan B below sea level.',
      layers: { centerMassBuoyancy: true, forcesTorque: true, submergedVolume: true }
    },
    {
      title: 'Step 2/6 — Inspect Terrain with Taylor & Hessian',
      body: 'Select "Terrain Site Analyzer" and click any point on the iceberg to inspect ∇h, Tangent Plane L, 2nd-Order Taylor Q, and Hessian D before placing heavy rigs.',
      layers: { tangentPlane: true, criticalPoints: true, contours: true }
    },
    {
      title: 'Step 3/6 — Optimize 100 MW Reactor via Lagrange',
      body: 'Use the right-hand Lagrange Optimizer to split 100 MW between Cryo-Cooling x (reduces real melt ΔV_melt) and Ops/Thrust y (boosts escape speed & +MWh recharge).',
      layers: { cryoCoverage: true, thermalHeatmap: true }
    },
    {
      title: 'Step 4/6 — Place Drill & Counter-Balance with Ballast',
      body: 'Deploy the 18.5 kt Deep Core Drill near CORE-α (Gold Max), β (Cyan Min), or γ (Magenta Saddle), then place a Ballast Tank on the opposite side to pull G back over B!',
      layers: { centerMassBuoyancy: true, forcesTorque: true, criticalPoints: true }
    },
    {
      title: 'Step 5/6 — Advance Cycles to Complete Multi-Cycle Drilling',
      body: 'Click +1 CYCLE twice while powered so the drill extracts the core (0% → 50% → 100% Extracted). Watch real integrated melt ΔV_melt and ocean drift update each cycle!',
      layers: { criticalPoints: true, centerMassBuoyancy: true, integralDomain: true }
    },
    {
      title: 'Step 6/6 — Plan Safe 3D Drone Path r(τ) & Airlift Core',
      body: 'Tune Apex, Lateral Control, Flight Time T, Wind Comp, or Helipad P₃ until all 5 checks are SAFE, then click AIRLIFT EXTRACTED CORE. Deliver all 3 cores to win!',
      layers: { droneTrajectory: true, droneCurvatureDanger: true, criticalPoints: true }
    }
  ],
  zh: [
    {
      title: '第 1/6 步 — 观察海洋温度场与水下质心平衡',
      body: '观察左侧等温线热力图（青色 −∇T 最速降温方向），拖动底部“冰下深渊透视”滑块查看红色重心 G、青色浮心 B 与力矩矢量。',
      layers: { centerMassBuoyancy: true, forcesTorque: true, submergedVolume: true }
    },
    {
      title: '第 2/6 步 — 使用切平面与二阶泰勒分析地形',
      body: '点选“地形选点分析工具”后点击任意冰面，查看梯度 ∇h、切平面 L、二阶泰勒误差 |h−Q| 与 Hessian 判别，避开过陡斜坡（‖∇h‖>0.42）。',
      layers: { tangentPlane: true, criticalPoints: true, contours: true }
    },
    {
      title: '第 3/6 步 — 用拉格朗日乘数法分配 100 MW 能源',
      body: '调节右侧制冷功率 x（增强真实并集防融化效率）与推进/充能功率 y（提升航速与每周期 MWh 电池恢复），对比你的方案与受约束最优解 (x*, y*)。',
      layers: { cryoCoverage: true, thermalHeatmap: true }
    },
    {
      title: '第 4/6 步 — 部署钻井塔并用压舱水箱实时配平',
      body: '在 CORE-α(极大)、β(极小) 或 γ(鞍点) 附近部署 18.5 kt 钻井塔，并在反侧放置压舱水箱观察红色质心 G 与残影 G_prev 的实时位移！',
      layers: { centerMassBuoyancy: true, forcesTorque: true, criticalPoints: true }
    },
    {
      title: '第 5/6 步 — 推进时间周期完成多周期钻取',
      body: '钻井部署后需点击 +1 周期（约 2 周期）并消耗电力完成钻取。每次推进都会依据实际二重/极坐标融冰积分更新冰山体积与能量。',
      layers: { criticalPoints: true, centerMassBuoyancy: true, integralDomain: true }
    },
    {
      title: '第 6/6 步 — 规划安全 3D 无人机航线并运抵补给船',
      body: '调节拱顶、横向偏移、物理时长 T 或停机坪位置 P₃ 使 5 项安全检验全部通过，点击“无人机空运”将 3 枚核心全部送达补给船即可获胜！',
      layers: { droneTrajectory: true, droneCurvatureDanger: true, criticalPoints: true }
    }
  ]
};

class DriftOutpostApp {
  constructor() {
    this.lang = 'en';
    this.mode = 'mission'; // 'tutorial' | 'mission' | 'demo'
    this.tutorialStep = 0;
    this.autoDrift = false;
    this.selectedTool = 'drill';
    this.nextModId = 2;
    this.ledgerFilter = 'ALL';

    this.audio = new PolarAudioEngine();
    this._balanceCacheKey = null;
    this._perf = {
      integralRuns: 0,
      lastIntegralMs: 0,
      totalIntegralMs: 0,
      resetsCount: 0
    };

    this._initDialogFallbacks();
    this._initRangeSliders();
    this._resetGameState();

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
      this._markAppTriggered(16, 18, 19);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    this.lagrangeCanvas = new LagrangeTangencyCanvas(document.getElementById('lagrange-canvas'));

    this._bindUIEvents();
    this._applyLanguage();
    this.scene3d.setSubsurfaceXray(0.4);
    this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
    this._recordInitialBaseline();

    const briefDialog = document.getElementById('briefing-dialog');
    if (briefDialog && typeof briefDialog.showModal === 'function') {
      briefDialog.showModal();
    }

    this.lastFrameTime = performance.now();
    this.autoDriftAccumulator = 0;
    this._loop();

    // Expose real performance & state diagnostics for testing & classroom QA
    window.__driftPerf = () => ({
      fps: this.scene3d.measuredFps,
      integralRuns: this._perf.integralRuns,
      lastIntegralMs: Number(this._perf.lastIntegralMs.toFixed(2)),
      avgIntegralMs:
        this._perf.integralRuns > 0
          ? Number((this._perf.totalIntegralMs / this._perf.integralRuns).toFixed(2))
          : 0,
      resetsCount: this._perf.resetsCount,
      geometries: this.scene3d.renderer.info.memory.geometries,
      textures: this.scene3d.renderer.info.memory.textures
    });
  }

  _resetGameState() {
    this.state = {
      cycle: 1,
      energyMWh: 72,
      energyCapMWh: 120,
      totalEnergyConsumedMWh: 0,
      worldX: 8.0,
      worldY: 10.0,
      driftTrail: [{ x: 8.0, y: 10.0 }],
      headingDeg: -135,
      meltScale: 1.0,
      asymX: 0.25,
      asymY: 0.18,
      calvingFractures: [],
      cryoPowerX: 52,
      lagrangeSnapCount: 0,
      droneApex: 22,
      droneLateralOffset: 0,
      droneDurationSec: 16,
      droneWindComp: 0.75,
      stormActive: false,
      windShiftRad: 0,
      gameOver: false,
      outcomeReason: null,
      emergencyTimer: null,
      calvingShockLock: false,
      stabilityHistory: [],
      minStability: 1.0,
      lagrangeHistory: [],
      totalDroneDistanceM: 0,
      droneFlightsCompleted: 0,
      droneFlightsRejected: 0,
      calvingCount: 0,
      initialVolume: null,
      initialMass: null,
      initialDeckArea: null,
      placedModulesCount: { drill: 0, ballast: 0, cryo: 0, helipad: 1 }
    };

    // 3-Stage Core Pipeline: untapped -> drilling -> extracted -> in_transit -> delivered
    this.coreStates = {
      alpha: { status: 'untapped', progress: 0 },
      beta: { status: 'untapped', progress: 0 },
      gamma: { status: 'untapped', progress: 0 }
    };

    this.triggeredApps = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 29, 31, 32, 33, 34, 35, 36]);
    this.placedModules = [{ id: 1, type: 'helipad', x: -8.0, y: -6.0, massKt: MODULE_SPECS.helipad.massKt }];
    this.hoverProbe = evaluateSiteTerrainAnalysis(0, 0, 2.5, 1.0, this.state);
    this.selectedSite = null;
    this.activeDrillCore = null;
    this.activeDrillSiteAnalysis = null;
    this._balanceCacheKey = null;
  }

  _recordInitialBaseline() {
    if (this.balance && this.state.initialVolume === null) {
      this.state.initialVolume = this.balance.totalVolume;
      this.state.initialMass = this.balance.totalMassKt;
      this.state.initialDeckArea = this.balance.deckArea;
      this.state.minStability = this.balance.stabilityRatio;
      this.state.stabilityHistory.push(this.balance.stabilityRatio);
      this.state.lagrangeHistory.push(this.lagrange.efficiencyRatio);
    }
  }

  _markAppTriggered(...ids) {
    for (const id of ids) this.triggeredApps.add(id);
  }

  _getDeliveredCount() {
    return Object.values(this.coreStates).filter((c) => c.status === 'delivered').length;
  }

  _getNextExtractedCoreId() {
    for (const id of ['alpha', 'beta', 'gamma']) {
      if (this.coreStates[id].status === 'extracted') return id;
    }
    return null;
  }

  _getInTransitCoreId() {
    for (const id of ['alpha', 'beta', 'gamma']) {
      if (this.coreStates[id].status === 'in_transit') return id;
    }
    return null;
  }

  _showToast(message, variant = 'info', durationMs = 4500) {
    const el = document.getElementById('status-toast');
    if (!el) return;
    el.textContent = message;
    el.className = `status-toast ${variant === 'warn' ? 'warn' : variant === 'ok' ? 'ok' : ''}`;
    el.hidden = false;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      el.hidden = true;
    }, durationMs);
  }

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

  _computeBalanceCacheKey() {
    const s = this.state;
    const modsKey = this.placedModules.map((m) => `${m.type}:${m.x.toFixed(2)},${m.y.toFixed(2)}`).join('|');
    const fracKey = s.calvingFractures.map((f) => `${f.angle.toFixed(2)},${f.offset.toFixed(2)}`).join(';');
    return `${s.cycle}|${s.worldX.toFixed(2)},${s.worldY.toFixed(2)}|${s.meltScale.toFixed(4)}|${s.asymX.toFixed(3)},${s.asymY.toFixed(3)}|${s.cryoPowerX}|${fracKey}|${modsKey}`;
  }

  /**
   * Master Calculus Evaluation Pipeline (with Integral Caching so non-geometric slider drags cost ~0ms)
   */
  _recomputeAll({ rebuild3DMesh = false, forceIntegrals = false } = {}) {
    const s = this.state;
    const t = Math.max(0, s.cycle - 1);

    // Count placed modules by type
    s.placedModulesCount = { drill: 0, ballast: 0, cryo: 0, helipad: 0 };
    for (const m of this.placedModules) {
      if (s.placedModulesCount[m.type] !== undefined) s.placedModulesCount[m.type] += 1;
    }

    this.extrema = locateIceCoreExtrema(s.meltScale);

    // 1. Evaluate Lagrange Multiplier Reactor Optimization (App #22) with real energy & cryo state
    const preNav = evaluateThermalNavigation(s.worldX, s.worldY, (s.headingDeg * Math.PI) / 180, 3.0, t);
    this.lagrange = solveLagrangeOptimization(
      s.cryoPowerX,
      preNav.T,
      preNav.mag,
      s.energyMWh / s.energyCapMWh,
      s.placedModulesCount.cryo
    );

    // Real thruster speed directly coupled to Lagrange output y!
    this.nav = evaluateThermalNavigation(
      s.worldX,
      s.worldY,
      (s.headingDeg * Math.PI) / 180,
      this.lagrange.playerThrustSpeed,
      t
    );

    // 2. Cached Multiple/Surface/Triple Integral Solver (Apps #23–#36)
    const cacheKey = this._computeBalanceCacheKey();
    if (forceIntegrals || !this.balance || cacheKey !== this._balanceCacheKey) {
      const t0 = performance.now();
      this.balance = computeIcebergIntegralsAndBalance(s, this.placedModules, this.nav);
      const elapsedMs = performance.now() - t0;
      this._perf.integralRuns += 1;
      this._perf.lastIntegralMs = elapsedMs;
      this._perf.totalIntegralMs += elapsedMs;
      this._balanceCacheKey = cacheKey;
      if (this.balance.cryoUnionArea > 0) this._markAppTriggered(28);
      if (s.calvingFractures.length > 0) this._markAppTriggered(30);
    }

    // 3. Check if Deep Core Drill is locked onto an untapped/drilling core site
    this.activeDrillCore = null;
    this.activeDrillSiteAnalysis = null;
    const drillMod = this.placedModules.find((m) => m.type === 'drill');
    if (drillMod) {
      for (const site of this.extrema) {
        const st = this.coreStates[site.id].status;
        if (st === 'extracted' || st === 'in_transit' || st === 'delivered') continue;
        if (Math.hypot(drillMod.x - site.x, drillMod.y - site.y) <= 6.2) {
          this.activeDrillCore = site;
          this.activeDrillSiteAnalysis = evaluateSiteTerrainAnalysis(drillMod.x, drillMod.y, 2.5, s.meltScale, s);
          if (this.coreStates[site.id].status === 'untapped') {
            this.coreStates[site.id].status = 'drilling';
          }
          break;
        }
      }
    }

    // 4. Evaluate Real-Time 3D Drone Mission r(τ) including Iceberg Tilt & Full-Path Collision (Apps #01–#11)
    const padMod = [...this.placedModules].reverse().find((m) => m.type === 'helipad') || { x: -8, y: -6 };
    const padD = deckDerivatives(padMod.x, padMod.y, s.meltScale);
    const padPos = { x: padMod.x, y: padMod.y, z: padD.z + 1.0 };
    // Use equilibrium tilt (immediate responsiveness) blended with live tilt
    const liveTilt = this.scene3d ? this.scene3d.getCurrentTilt() : { pitch: 0, roll: 0 };
    const effectivePitch = Math.abs(this.balance.targetPitch) > Math.abs(liveTilt.pitch) ? -this.balance.targetPitch : liveTilt.pitch;
    const effectiveRoll = Math.abs(this.balance.targetRoll) > Math.abs(liveTilt.roll) ? this.balance.targetRoll : liveTilt.roll;

    this.drone = computeDroneMission(padPos, padD.normal, {
      apexBoost: s.droneApex,
      lateralOffset: s.droneLateralOffset,
      flightDurationSec: s.droneDurationSec,
      windComp: s.droneWindComp,
      stormIntensity: s.stormActive ? 2.0 : 1.0,
      windShiftRad: s.windShiftRad,
      state: s,
      placedModules: this.placedModules,
      tiltPitch: effectivePitch,
      tiltRoll: effectiveRoll,
      availableEnergyMWh: s.energyMWh
    });

    // 5. Manage Stability Emergency Grace Window & Sinking Checks
    if (!s.gameOver) {
      if (this.balance.stabilityRatio < s.minStability) {
        s.minStability = this.balance.stabilityRatio;
      }

      if (this.balance.horizontalOffset >= CRITICAL_OFFSET_M) {
        if (this.balance.horizontalOffset > 9.2) {
          this._triggerGameOver('capsize');
        } else {
          this.balance.isCapsized = false;
          if (s.emergencyTimer === null) s.emergencyTimer = 10.0;
          this.audio.playIceCreak(0.95);
        }
      } else if (
        s.emergencyTimer !== null &&
        !s.calvingShockLock &&
        this.balance.horizontalOffset < CRITICAL_OFFSET_M * 0.82
      ) {
        s.emergencyTimer = null;
      }

      if (this.balance.isSunk) {
        this._triggerGameOver('melt');
      }
    }

    // 6. Sync 3D Scene & 2D Canvases
    if (rebuild3DMesh) {
      this.scene3d.rebuildIcebergGeometry(s, this.extrema, this.coreStates, this.placedModules, this.nav, this.balance);
    } else {
      this.scene3d._rebuildIceCoreBeacons(this.extrema, this.coreStates);
    }
    this.scene3d.syncModules(this.placedModules, s, this.activeDrillCore?.id || null, this.balance);
    this.scene3d.updateBalanceVisuals(this.balance);
    this.scene3d.updateDroneTrajectory(this.drone);
    this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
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
      selectedSite: this.selectedSite,
      extrema: this.extrema,
      coreStates: this.coreStates,
      placedModules: this.placedModules,
      triggeredApps: this.triggeredApps
    };
  }

  /**
   * Advances simulation by 1 Polar Cycle:
   *   - Drifts iceberg along V_curr + V_thrust(y)
   *   - Applies REAL integrated melt volume ΔV_melt = ∬ m dA + ΔV_edge
   *   - Advances multi-cycle drilling progress (energy & Taylor-foundation scaled)
   *   - Recharges battery from Lagrange y minus Cryo upkeep (with Global Shelter min W discount!)
   *   - Updates Aurora wind storm & checks thermal stress calving
   */
  advanceCycle() {
    const s = this.state;
    if (s.gameOver) return;

    s.cycle += 1;
    s.worldX = Math.max(-94, Math.min(94, s.worldX + this.nav.vx));
    s.worldY = Math.max(-94, Math.min(94, s.worldY + this.nav.vy));
    s.driftTrail.push({ x: s.worldX, y: s.worldY });
    if (s.driftTrail.length > 48) s.driftTrail.shift();

    // 1. REAL Integrated Volume Melt -> drives actual meltScale shrinkage!
    const totalVol = Math.max(2000, this.balance.totalVolume);
    const volFracLost = Math.min(0.14, (this.balance.totalMeltVolumeRate * 1.45) / totalVol);
    s.meltScale = Math.max(0.42, s.meltScale * Math.pow(Math.max(0.7, 1 - volFracLost), 1 / 3));

    // Asymmetric warm-side ablation shift along +∇T
    if (this.nav.mag > 1e-6) {
      s.asymX = Math.max(-0.88, Math.min(0.88, s.asymX + (this.nav.Tx / this.nav.mag) * 0.052));
      s.asymY = Math.max(-0.88, Math.min(0.88, s.asymY + (this.nav.Ty / this.nav.mag) * 0.052));
    }

    // Drop any outer facilities lost to edge melt
    const beforeCount = this.placedModules.length;
    this.placedModules = this.placedModules.filter((m) => isInsideIcebergDomain(m.x, m.y, s));
    if (this.placedModules.length < beforeCount) {
      this._showToast(
        this.lang === 'zh' ? '边缘设施因冰山融缩坠入海中！' : 'An edge facility slid into the sea due to ice ablation!',
        'warn'
      );
    }

    // 2. Energy Recharge from Lagrange Ops Power y minus Cryo-Shield upkeep (with Shelter min W bonus!)
    const sp = this.balance.bestShelterPoint;
    let cryoUpkeep = 0;
    for (const m of this.placedModules) {
      if (m.type === 'cryo') {
        const nearShelter = sp && Math.hypot(m.x - sp.x, m.y - sp.y) <= 8.5;
        cryoUpkeep += MODULE_SPECS.cryo.upkeepEnergyMWh * (nearShelter ? 0.65 : 1.0);
        if (nearShelter) this._markAppTriggered(23);
      }
    }
    const netRecharge = this.lagrange.playerRechargeMWh - cryoUpkeep;
    s.energyMWh = Math.max(0, Math.min(s.energyCapMWh, s.energyMWh + netRecharge));

    // 3. Multi-Cycle Core Drilling Progress (Requires active drill near α/β/γ + Drilling Energy!)
    if (this.activeDrillCore && this.activeDrillSiteAnalysis) {
      const site = this.activeDrillCore;
      const coreSt = this.coreStates[site.id];
      const drillCost = Number((MODULE_SPECS.drill.upkeepEnergyMWh * this.activeDrillSiteAnalysis.costMultiplier).toFixed(1));
      if (coreSt.status === 'drilling') {
        if (s.energyMWh >= drillCost) {
          s.energyMWh -= drillCost;
          s.totalEnergyConsumedMWh += drillCost;
          const gain = Math.round(52 * this.activeDrillSiteAnalysis.drillSpeedFactor);
          coreSt.progress = Math.min(100, coreSt.progress + gain);
          this._markAppTriggered(14, 15, 21);

          if (coreSt.progress >= 100) {
            coreSt.status = 'extracted';
            this.audio.playCoreExtracted();
            this._showToast(
              this.lang === 'zh'
                ? `${site.code} 已完成钻取（存放于甲板）！请确认安全 3D 无人机航线并点击“无人机空运”将其送达补给船！`
                : `${site.code} extracted on deck! Verify safe 3D drone path and click AIRLIFT EXTRACTED CORE to deliver it!`,
              'ok',
              6000
            );
          } else {
            this._showToast(
              this.lang === 'zh'
                ? `${site.code} 钻取进度 ${coreSt.progress}%（消耗 ${drillCost} MWh，Taylor 效率 ${Math.round(this.activeDrillSiteAnalysis.drillSpeedFactor * 100)}%）`
                : `${site.code} drilling ${coreSt.progress}% (−${drillCost} MWh, Taylor speed ${Math.round(this.activeDrillSiteAnalysis.drillSpeedFactor * 100)}%)`,
              'info',
              3600
            );
          }
        } else {
          this._showToast(
            this.lang === 'zh'
              ? `电能不足（钻取需 ${drillCost} MWh，当前 ${s.energyMWh.toFixed(1)} MWh），请提高拉格朗日 y 充能！`
              : `Insufficient energy to drill (need ${drillCost} MWh, have ${s.energyMWh.toFixed(1)} MWh) — increase y!`,
            'warn'
          );
        }
      }
    }

    // 4. Evolving Aurora Wind Field & Periodic Storm (creates meaningful flight timing decisions!)
    s.windShiftRad = (s.windShiftRad + 0.42) % (Math.PI * 2);
    if (s.cycle % 4 === 0) {
      s.stormActive = !s.stormActive;
    }
    this.scene3d.setStormVisuals(s.stormActive, s.windShiftRad);

    // 5. Thermal Stress Calving Check (if lingering in sharp thermal front ||∇T|| > 0.056)
    if (this.nav.mag > 0.056 && s.calvingFractures.length < 2 && s.cycle >= 4) {
      this.triggerCalvingEvent();
      return;
    }

    s.stabilityHistory.push(this.balance.stabilityRatio);
    s.lagrangeHistory.push(this.lagrange.efficiencyRatio);

    this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
  }

  /**
   * Parabolic Calving Fracture Event (App #30): clips unified domain R & recomputes ALL integrals cleanly
   */
  triggerCalvingEvent() {
    const s = this.state;
    if (s.gameOver) return;

    const baseAngle =
      s.calvingFractures.length === 0
        ? Math.atan2(this.nav.Ty, this.nav.Tx)
        : s.calvingFractures[s.calvingFractures.length - 1].angle + 2.25;

    const offset = Math.max(19.5, 24.0 * s.meltScale);
    s.calvingFractures.push({
      angle: baseAngle,
      offset,
      curvature: 0.014
    });
    s.calvingCount += 1;

    this.placedModules = this.placedModules.filter((m) => isInsideIcebergDomain(m.x, m.y, s));
    s.emergencyTimer = 10.0;
    s.calvingShockLock = true;

    this._markAppTriggered(30, 32, 34, 35, 36);
    this.audio.playCalvingCrack();
    this.scene3d.spawnCalvingChunkEffect(baseAngle);
    this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
    this._showToast(
      this.lang === 'zh'
        ? '热应力引发抛物线冰裂！已按新积分域重算面积、体积、融化与质心/浮心，请检查是否需要配平！'
        : 'Thermal calving fracture! Recomputed area, volume, melt, G & B over the new clipped domain — check stability!',
      'warn',
      5500
    );
  }

  _handleSurfaceHover(x, y) {
    if (x === null || y === null) {
      if (this.selectedSite) this._renderSiteAnalyzer(this.selectedSite, true);
      return;
    }
    this.hoverProbe = evaluateSiteTerrainAnalysis(x, y, 2.5, this.state.meltScale, this.state);
    this._markAppTriggered(13, 14, 15);
    if (!this.selectedSite || this.selectedTool === 'inspect') {
      this._renderSiteAnalyzer(this.hoverProbe, false);
    }
  }

  _handleSurfaceClick(x, y) {
    const s = this.state;
    if (s.gameOver) return;
    if (!isInsideIcebergDomain(x, y, s)) return;

    // 1. Terrain Site Analyzer mode: pin clicked site & show full math diagnostics
    if (this.selectedTool === 'inspect') {
      this.selectedSite = evaluateSiteTerrainAnalysis(x, y, 2.5, s.meltScale, s);
      this.scene3d.setPinnedSite(this.selectedSite);
      this._markAppTriggered(13, 14, 15, 21);
      this._renderSiteAnalyzer(this.selectedSite, true);
      this._showToast(
        this.lang === 'zh'
          ? `已锁定选点 (${x.toFixed(1)}, ${y.toFixed(1)}) m：坡度 ${this.selectedSite.slopeDeg.toFixed(1)}°，Taylor 残差 ${this.selectedSite.quadraticError.toFixed(4)}m，钻井倍率 ${Math.round(this.selectedSite.drillSpeedFactor * 100)}%`
          : `Pinned (${x.toFixed(1)}, ${y.toFixed(1)}) m: slope ${this.selectedSite.slopeDeg.toFixed(1)}°, Taylor err ${this.selectedSite.quadraticError.toFixed(4)}m, drill speed ${Math.round(this.selectedSite.drillSpeedFactor * 100)}%`,
        'info',
        4200
      );
      return;
    }

    // 2. Deconstruct mode (+50% energy refund!)
    if (this.selectedTool === 'remove') {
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
        this._removeModuleAt(nearestIdx);
      }
      return;
    }

    const spec = MODULE_SPECS[this.selectedTool];
    if (!spec) return;

    // 3. Terrain Slope & Taylor Foundation Cost Check!
    const analysis = evaluateSiteTerrainAnalysis(x, y, 2.5, s.meltScale, s);
    this.selectedSite = analysis;
    this.scene3d.setPinnedSite(analysis);
    this._renderSiteAnalyzer(analysis, true);

    if (spec.heavy && analysis.slopeTooSteep) {
      this.audio.playIceCreak(0.8);
      this._showToast(
        this.lang === 'zh'
          ? `此处坡度 ‖∇h‖=${analysis.gradMag.toFixed(2)} > ${MAX_SAFE_SLOPE}（${analysis.slopeDeg.toFixed(1)}°），禁止部署重型设施！请选更平缓或靠近驻点位置。`
          : `Slope ‖∇h‖=${analysis.gradMag.toFixed(2)} > ${MAX_SAFE_SLOPE} (${analysis.slopeDeg.toFixed(1)}°) — too steep for heavy ${spec.type}! Pick flatter terrain.`,
        'warn',
        5000
      );
      return;
    }

    const deployCost = Number((spec.deployEnergyMWh * analysis.costMultiplier).toFixed(1));
    if (s.energyMWh < deployCost) {
      this._showToast(
        this.lang === 'zh'
          ? `电能不足！部署需 ${deployCost} MWh（当前仅 ${s.energyMWh.toFixed(1)} MWh），请推进周期充能或拆除旧设施。`
          : `Not enough energy! Deploying ${spec.type} needs ${deployCost} MWh (have ${s.energyMWh.toFixed(1)} MWh).`,
        'warn',
        4800
      );
      return;
    }

    // Count limits (drill/helipad relocate cleanly; cryo/ballast capped to keep strategic placement meaningful)
    if (spec.type === 'drill' || spec.type === 'helipad') {
      const prevIdx = this.placedModules.findIndex((m) => m.type === spec.type);
      if (prevIdx >= 0) {
        this.placedModules.splice(prevIdx, 1);
      }
    } else {
      const sameCount = this.placedModules.filter((m) => m.type === spec.type).length;
      if (sameCount >= spec.maxCount) {
        this._showToast(
          this.lang === 'zh'
            ? `已达到 ${spec.type} 最大部署数量上限（${spec.maxCount} 座），请先用拆除模式调整布局。`
            : `Reached max limit (${spec.maxCount}) for ${spec.type} — use Deconstruct to relocate.`,
          'warn'
        );
        return;
      }
    }

    // Record pre-placement Center of Mass G so Ballast adjustment displays visual before/after delta!
    if (this.balance) {
      this.scene3d.recordPrevCenterOfMass(this.balance.G);
    }

    s.energyMWh -= deployCost;
    s.totalEnergyConsumedMWh += deployCost;
    this.placedModules.push({
      id: this.nextModId++,
      type: spec.type,
      x,
      y,
      massKt: spec.massKt,
      paidEnergyMWh: deployCost
    });

    if (spec.type === 'ballast') {
      s.calvingShockLock = false;
      this._markAppTriggered(34, 35, 36);
    } else if (spec.type === 'cryo') {
      this._markAppTriggered(28, 29);
    }

    this.audio.playPlaceModule(spec.heavy);
    this._recomputeAll({ rebuild3DMesh: this.scene3d.layers.thermalHeatmap, forceIntegrals: true });

    if (spec.type === 'ballast' && this.scene3d.prevG) {
      const dG = Math.hypot(this.balance.G.x - this.scene3d.prevG.x, this.balance.G.y - this.scene3d.prevG.y);
      this._showToast(
        this.lang === 'zh'
          ? `压舱配重生效：质心 G 移动了 ${dG.toFixed(2)} m，新偏心距 Δr_⊥ = ${this.balance.horizontalOffset.toFixed(2)} m，稳定度 ${(this.balance.stabilityRatio * 100).toFixed(0)}%！`
          : `Ballast balanced! Center of Mass G shifted ${dG.toFixed(2)} m → new Δr_⊥ = ${this.balance.horizontalOffset.toFixed(2)} m (${(this.balance.stabilityRatio * 100).toFixed(0)}% stability).`,
        'ok',
        4500
      );
    } else if (spec.type === 'drill' && this.activeDrillCore) {
      this._showToast(
        this.lang === 'zh'
          ? `钻井已锁定 ${this.activeDrillCore.code}！消耗 ${deployCost} MWh，请点击“+1 周期”开始多周期钻取。`
          : `Drill locked onto ${this.activeDrillCore.code} (−${deployCost} MWh)! Click +1 CYCLE to drill.`,
        'ok',
        4500
      );
    }
  }

  _removeModuleAt(idx) {
    const mod = this.placedModules[idx];
    if (!mod) return;
    if (mod.type === 'helipad' && this.placedModules.filter((m) => m.type === 'helipad').length <= 1) {
      this._showToast(
        this.lang === 'zh' ? '至少保留 1 座停机坪，如需移动请直接选“无人机停机坪”点击新位置。' : 'Keep at least 1 Helipad — select Helipad tool and click a new spot to relocate it.',
        'warn'
      );
      return;
    }
    if (this.balance) this.scene3d.recordPrevCenterOfMass(this.balance.G);
    const refund = Number(((mod.paidEnergyMWh || MODULE_SPECS[mod.type]?.deployEnergyMWh || 8) * 0.5).toFixed(1));
    this.placedModules.splice(idx, 1);
    this.state.energyMWh = Math.min(this.state.energyCapMWh, this.state.energyMWh + refund);
    this.audio.playPlaceModule(false);
    this._recomputeAll({ rebuild3DMesh: this.scene3d.layers.thermalHeatmap, forceIntegrals: true });
    this._showToast(
      this.lang === 'zh' ? `已拆除 ${mod.type}，回收 +${refund} MWh 电能。` : `Deconstructed ${mod.type} (+${refund} MWh recovered).`,
      'info'
    );
  }

  _handleModuleClick(modId) {
    if (this.selectedTool !== 'remove') return false;
    const idx = this.placedModules.findIndex((m) => m.id === modId);
    if (idx >= 0) {
      this._removeModuleAt(idx);
      return true;
    }
    return false;
  }

  /**
   * Launches a validated 3D Drone Flight:
   *   - Enforces ALL 5 mathematical safety constraints + MWh energy check!
   *   - If carryingCore=true, core ONLY counts as DELIVERED when the safe flight finishes!
   */
  launchDroneFlight(carryingCore = false, instantForTest = false) {
    const s = this.state;
    if (s.gameOver) return false;
    if (this.scene3d.droneAnim.active) {
      this._showToast(this.lang === 'zh' ? '无人机正在执行航线，请等待抵达完成！' : 'Drone already in transit — wait for arrival!', 'warn');
      return false;
    }

    const coreId = carryingCore ? this._getNextExtractedCoreId() : null;
    if (carryingCore && !coreId) {
      this._showToast(
        this.lang === 'zh' ? '当前没有已完成钻取的冰芯可供空运，请先推进周期完成钻取！' : 'No extracted core awaiting airlift — finish drilling first!',
        'warn'
      );
      return false;
    }

    // Strict Full-Path Safety & Energy Gate!
    if (!this.drone.canLaunch) {
      s.droneFlightsRejected += 1;
      this.audio.playIceCreak(0.85);
      // Automatically show curvature/danger layer so player sees WHY it was rejected!
      if (!this.scene3d.layers.droneCurvatureDanger) {
        this._setLayerCheckbox('droneCurvatureDanger', true);
      }
      const firstErr = this.drone.violations[0];
      const msg = this.lang === 'zh' ? `起飞被拒：${firstErr.zh}` : `LAUNCH REJECTED: ${firstErr.en}`;
      this._showToast(msg, 'warn', 6500);
      return false;
    }

    // Deduct real energy cost (L + headwind projection + wind compensation)
    const cost = this.drone.energyCostMWh;
    s.energyMWh = Math.max(0, s.energyMWh - cost);
    s.totalEnergyConsumedMWh += cost;
    s.totalDroneDistanceM += this.drone.arcLength;
    s.droneFlightsCompleted += 1;
    this._markAppTriggered(1, 2, 3, 4, 5, 7, 8, 9, 10, 11);

    const onArrival = () => {
      if (coreId && !s.gameOver) {
        this.coreStates[coreId].status = 'delivered';
        this.audio.playCoreExtracted();
        this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
        const delivered = this._getDeliveredCount();
        this._showToast(
          this.lang === 'zh'
            ? `无人机安全抵达补给船！CORE-${coreId} 正式入库（${delivered} / 3）`
            : `Safe drone touchdown at Supply Ship! CORE-${coreId} officially delivered (${delivered} / 3).`,
          'ok',
          5000
        );
        if (delivered >= 3) {
          setTimeout(() => {
            if (!s.gameOver) this._triggerGameOver('win');
          }, 600);
        }
      }
    };

    if (coreId) {
      this.coreStates[coreId].status = 'in_transit';
    }
    this.audio.playDroneLaunch();
    this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });

    if (instantForTest) {
      onArrival();
    } else {
      const speedMult = this.mode === 'demo' ? 2.0 : 1.0;
      this.scene3d.launchDroneAnimation(Boolean(coreId), onArrival, speedMult);
    }
    return true;
  }

  /**
   * Builds Comprehensive Mission Report (Section 12) for Victory, Failure, or Live Export
   */
  _buildMissionSummary(reason = null) {
    const s = this.state;
    const b = this.balance;
    const delivered = this._getDeliveredCount();
    const avgStab =
      s.stabilityHistory.length > 0
        ? (s.stabilityHistory.reduce((a, v) => a + v, 0) / s.stabilityHistory.length) * 100
        : b.stabilityRatio * 100;
    const avgLag =
      s.lagrangeHistory.length > 0
        ? (s.lagrangeHistory.reduce((a, v) => a + v, 0) / s.lagrangeHistory.length) * 100
        : this.lagrange.efficiencyRatio * 100;

    const volInitial = s.initialVolume || b.totalVolume;
    const volChangePct = ((b.totalVolume - volInitial) / Math.max(1, volInitial)) * 100;
    const massInitial = s.initialMass || b.totalMassKt;
    const massChangePct = ((b.totalMassKt - massInitial) / Math.max(1, massInitial)) * 100;

    // Classify player's real strategy from telemetry
    let strategyType = 'Balanced Precision Expedition';
    let strategyNote =
      'Combined thermal gradient steering, counterweight management, and Lagrange reactor balancing across multi-cycle operations.';
    if (s.placedModulesCount.cryo >= 2 && volChangePct > -22) {
      strategyType = 'Thermal Sanctuary & Cryo-Defense Strategy';
      strategyNote =
        'Prioritized union Cryo-Shield coverage (R∩⋃D_i) and −∇T cooling escape, preserving high glacial volume & stability margins.';
    } else if (s.cycle <= 10 && s.placedModulesCount.cryo <= 1 && delivered >= 3) {
      strategyType = 'High-Propulsion Rapid Extraction Strategy';
      strategyNote =
        'Allocated higher Ops/Thrust power (y) for fast battery recharge and low-mass rapid drilling/airlift before severe melting.';
    } else if (s.calvingCount > 0 && delivered >= 3) {
      strategyType = 'Crisis Recovery & Dynamic Rebalance Strategy';
      strategyNote =
        'Survived parabolic calving fracture(s) by actively adjusting Counterweight Ballast to re-center G over B.';
    }

    const layoutSummary = ['drill', 'ballast', 'cryo', 'helipad']
      .map((k) => `${k}: ${s.placedModulesCount[k]}`)
      .join(', ');

    return {
      outcome: reason || s.outcomeReason || (delivered >= 3 ? 'win' : 'in_progress'),
      allCoresDelivered: delivered >= 3,
      coresDelivered: delivered,
      cycles: s.cycle,
      totalEnergyConsumedMWh: Number(s.totalEnergyConsumedMWh.toFixed(1)),
      remainingEnergyMWh: Number(s.energyMWh.toFixed(1)),
      initialVolumeM3: Math.round(volInitial),
      finalVolumeM3: Math.round(b.totalVolume),
      volumeChangePct: Number(volChangePct.toFixed(1)),
      initialMassKt: Number(massInitial.toFixed(1)),
      finalMassKt: Number(b.totalMassKt.toFixed(1)),
      massChangePct: Number(massChangePct.toFixed(1)),
      avgStabilityPct: Number(avgStab.toFixed(1)),
      minStabilityPct: Number((s.minStability * 100).toFixed(1)),
      finalStabilityPct: Number((b.stabilityRatio * 100).toFixed(1)),
      totalDroneDistanceM: Number(s.totalDroneDistanceM.toFixed(1)),
      droneFlightsCompleted: s.droneFlightsCompleted,
      droneFlightsRejected: s.droneFlightsRejected,
      facilityLayout: layoutSummary,
      avgLagrangeEffPct: Number(avgLag.toFixed(1)),
      lagrangeSnapsUsed: s.lagrangeSnapCount,
      triggeredAppsCount: this.triggeredApps.size,
      triggeredAppIds: [...this.triggeredApps].sort((a, b2) => a - b2),
      strategyType,
      strategyNote
    };
  }

  _exportMissionReportMarkdown(summary) {
    const lines = [
      '# DRIFT: The Melting Iceberg Outpost — Mission Report',
      '',
      `- **Outcome:** ${summary.outcome.toUpperCase()} (Cores Delivered: ${summary.coresDelivered} / 3)`,
      `- **Total Cycles:** ${summary.cycles}`,
      `- **Total Energy Consumed:** ${summary.totalEnergyConsumedMWh} MWh (Remaining: ${summary.remainingEnergyMWh} MWh)`,
      `- **Iceberg Volume Change:** ${summary.initialVolumeM3} m³ → ${summary.finalVolumeM3} m³ (${summary.volumeChangePct}%)`,
      `- **Iceberg Mass Change:** ${summary.initialMassKt} kt → ${summary.finalMassKt} kt (${summary.massChangePct}%)`,
      `- **Stability (Avg / Min / Final):** ${summary.avgStabilityPct}% / ${summary.minStabilityPct}% / ${summary.finalStabilityPct}%`,
      `- **Drone Total Flight Distance:** ${summary.totalDroneDistanceM} m (${summary.droneFlightsCompleted} completed, ${summary.droneFlightsRejected} unsafe paths blocked)`,
      `- **Final Facility Layout:** ${summary.facilityLayout}`,
      `- **Lagrange Optimization:** Avg Efficiency ${summary.avgLagrangeEffPct}% (Auto-Optimum Applied ${summary.lagrangeSnapsUsed} times)`,
      `- **Triggered Math Applications:** ${summary.triggeredAppsCount} / 36 (${summary.triggeredAppIds.join(', ')})`,
      `- **Strategy Analysis (${summary.strategyType}):** ${summary.strategyNote}`
    ];
    return lines.join('\n');
  }

  _triggerGameOver(reason) {
    this.state.gameOver = true;
    this.state.outcomeReason = reason;
    this.autoDrift = false;
    this.state.emergencyTimer = null;

    if (reason === 'capsize') {
      this.balance.isCapsized = true;
      this.scene3d.updateBalanceVisuals(this.balance);
      this.audio.playCalvingCrack();
    }

    document.getElementById('btn-report').hidden = false;
    this._openMissionReportDialog(reason);
  }

  _openMissionReportDialog(reason) {
    const t = I18N[this.lang];
    const zh = this.lang === 'zh';
    const summary = this._buildMissionSummary(reason);
    this._lastMissionSummary = summary;

    const dlg = document.getElementById('endgame-dialog');
    const titleEl = document.getElementById('endgame-title');
    const descEl = document.getElementById('endgame-desc');
    const statsEl = document.getElementById('endgame-stats');
    const analysisEl = document.getElementById('endgame-analysis');

    if (summary.outcome === 'win') {
      titleEl.textContent = t.winTitle;
      descEl.textContent = zh
        ? '你完成了全部 3 枚 Hessian 驻点远古冰芯的多周期钻取与安全 3D 无人机空运，全程维持了冰山平衡与能量调度！'
        : 'You completed multi-cycle drilling AND mathematically validated 3D drone airlifts for all 3 Hessian extrema ice cores!';
    } else if (summary.outcome === 'capsize') {
      titleEl.textContent = t.loseCapsizeTitle;
      descEl.textContent = `Horizontal lever arm Δr_⊥ reached ${this.balance.horizontalOffset.toFixed(2)} m (> ${CRITICAL_OFFSET_M} m), producing ${this.balance.torque.mag.toFixed(0)} MN·m torque and ${this.balance.angularAccelMag.toFixed(4)} rad/s² angular acceleration (I_x=${this.balance.Ix.toFixed(0)} kt·m²).`;
    } else {
      titleEl.textContent = t.loseMeltTitle;
      descEl.textContent = `Submerged keel volume V_sub dropped to ${this.balance.subVolume.toFixed(0)} m³ (Deck Area ${this.balance.deckArea.toFixed(0)} m²), failing Archimedes buoyancy capacity.`;
    }

    statsEl.innerHTML = `
      <div><dt>${t.coresLabel}</dt><dd>${summary.coresDelivered} / 3</dd></div>
      <div><dt>${t.cycleLabel}</dt><dd>${summary.cycles}</dd></div>
      <div><dt>${zh ? '总电能消耗' : 'Energy Used'}</dt><dd>${summary.totalEnergyConsumedMWh} MWh</dd></div>
      <div><dt>${zh ? '冰山体积变化' : 'Volume Change'}</dt><dd>${summary.volumeChangePct}% (${summary.finalVolumeM3} m³)</dd></div>
      <div><dt>${zh ? '冰山质量变化' : 'Mass Change'}</dt><dd>${summary.massChangePct}% (${summary.finalMassKt} kt)</dd></div>
      <div><dt>${zh ? '稳定度 (均/低)' : 'Stability (Avg/Min)'}</dt><dd>${summary.avgStabilityPct}% / ${summary.minStabilityPct}%</dd></div>
      <div><dt>${zh ? '无人机总航程' : 'Drone Distance'}</dt><dd>${summary.totalDroneDistanceM} m (${summary.droneFlightsCompleted}✓ / ${summary.droneFlightsRejected}✕)</dd></div>
      <div><dt>${zh ? '拉格朗日效率' : 'Lagrange Eff'}</dt><dd>${summary.avgLagrangeEffPct}% (${summary.lagrangeSnapsUsed}×)</dd></div>
      <div><dt>${zh ? '已触发数学应用' : 'Math Apps Used'}</dt><dd>${summary.triggeredAppsCount} / 36</dd></div>
    `;

    analysisEl.innerHTML = `
      <h3>${zh ? '策略分析与设施布局' : 'Strategy Analysis & Outpost Layout'}</h3>
      <p><strong>${summary.strategyType}</strong> — ${summary.strategyNote}</p>
      <p><strong>${zh ? '最终设施布局' : 'Final Facilities'}:</strong> ${summary.facilityLayout} | <strong>${zh ? '保护并集面积' : 'Cryo Union Area'}:</strong> ${this.balance.cryoUnionArea.toFixed(0)} m²</p>
      <p><strong>${zh ? '实测触发的应用编号' : 'Triggered Application IDs'}:</strong> #${summary.triggeredAppIds.join(', #')}</p>
    `;

    setTimeout(() => {
      if (dlg && !dlg.open) dlg.showModal();
    }, summary.outcome === 'capsize' ? 950 : 250);
  }

  /**
   * 3 Modes & 6 Reproducible Classroom Demonstration Scenarios (Section 11)
   */
  setMode(newMode) {
    this.mode = newMode;
    for (const btn of document.querySelectorAll('.mode-btn')) {
      const active = btn.dataset.mode === newMode;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    const tutBar = document.getElementById('tutorial-bar');
    if (newMode === 'tutorial') {
      this.tutorialStep = 0;
      tutBar.hidden = false;
      this._applyTutorialStep();
    } else {
      tutBar.hidden = true;
    }

    if (newMode === 'demo') {
      const pop = document.getElementById('sandbox-menu');
      if (pop && typeof pop.showPopover === 'function') {
        try { pop.showPopover(); } catch { /* ignore */ }
      }
    }
  }

  _applyTutorialStep() {
    const steps = TUTORIAL_STEPS[this.lang] || TUTORIAL_STEPS.en;
    const st = steps[this.tutorialStep] || steps[0];
    document.getElementById('tut-step-title').textContent = st.title;
    document.getElementById('tut-step-body').textContent = st.body;
    const merged = { ...DEFAULT_LAYERS, ...st.layers };
    this._syncLayerCheckboxes(merged);
    this.scene3d.setLayersBatch(merged, this._getSimSnapshot());
    this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
  }

  loadDemoScenario(scenarioId) {
    this.setMode('demo');
    this._resetGameState();
    this.scene3d.resetTilt();
    this.scene3d.setStormVisuals(false, 0);
    document.getElementById('btn-report').hidden = true;

    let layers = { ...DEFAULT_LAYERS };
    let msgEn = '';
    let msgZh = '';

    if (scenarioId === 'balance') {
      // Eccentric drill placed on CORE-α -> shows G shifted from B, Forces F_g/F_B & Torque τ; ready for Ballast demo
      this.placedModules.push({ id: this.nextModId++, type: 'drill', x: -11.8, y: 8.8, massKt: MODULE_SPECS.drill.massKt });
      layers = { ...DEFAULT_LAYERS, submergedVolume: true, centerMassBuoyancy: true, forcesTorque: true };
      this._setSliderValue('slider-subsurface', 92);
      document.getElementById('val-subsurface').textContent = '92%';
      this.scene3d.setSubsurfaceXray(0.92);
      msgEn = 'Demo 1 (Balance & Torque): Heavy 18.5kt Drill shifts G off B. Place a Ballast Tank in the SE quadrant (+x, −y) to watch G_prev → G stabilize!';
      msgZh = '演示 1（质心与力矩）：18.5 kt 钻井使 G 偏离 B，请点选压舱水箱放在东南侧（+x, −y），实时观察 G 移动与力矩 τ 缩小！';
    } else if (scenarioId === 'calve') {
      layers = { ...DEFAULT_LAYERS, integralDomain: true, submergedVolume: true, centerMassBuoyancy: true, forcesTorque: true };
      this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
      this.triggerCalvingEvent();
      this._syncLayerCheckboxes(layers);
      this.scene3d.setLayersBatch(layers, this._getSimSnapshot());
      return;
    } else if (scenarioId === 'lagrange') {
      // High heat + cryo shields pushes α > 0.85 -> triggers BOUNDARY OPTIMUM check!
      this.state.worldX = 24.0;
      this.state.worldY = 20.0;
      this.state.cryoPowerX = 35;
      this.placedModules.push(
        { id: this.nextModId++, type: 'cryo', x: 8, y: 6, massKt: MODULE_SPECS.cryo.massKt },
        { id: this.nextModId++, type: 'cryo', x: -8, y: -5, massKt: MODULE_SPECS.cryo.massKt }
      );
      this._setSliderValue('slider-cryo', 35);
      layers = { ...DEFAULT_LAYERS, thermalHeatmap: true, cryoCoverage: true };
      msgEn = 'Demo 3 (Lagrange Boundary Check): Extreme warm eddy pushes unconstrained x_stat > 85 MW! Compare Player x=35 vs Constrained Boundary Optimum x*=85 MW.';
      msgZh = '演示 3（拉格朗日边界校验）：处于强暖涡中导致无约束驻点越界 (>85 MW)，系统自动检验端点并锁定边界最优 x*=85 MW！';
    } else if (scenarioId === 'drone') {
      // Deliberately unsafe low apex flight through terrain to demonstrate full-path collision rejection!
      this.coreStates.alpha = { status: 'extracted', progress: 100 };
      this.placedModules = [
        { id: 1, type: 'helipad', x: -2.0, y: 4.0, massKt: MODULE_SPECS.helipad.massKt },
        { id: 2, type: 'drill', x: -12.0, y: 8.8, massKt: MODULE_SPECS.drill.massKt },
        { id: 3, type: 'ballast', x: 14.0, y: -10.0, massKt: MODULE_SPECS.ballast.massKt }
      ];
      this.state.droneApex = 2;
      this.state.droneDurationSec = 6;
      this.state.droneLateralOffset = 16;
      this._setSliderValue('slider-apex', 2);
      this._setSliderValue('slider-duration', 6);
      this._setSliderValue('slider-lateral', 16);
      layers = { ...DEFAULT_LAYERS, droneTrajectory: true, droneCurvatureDanger: true, contours: true };
      msgEn = 'Demo 4 (Unsafe Drone Path): Red segments violate terrain clearance & landing angle and block launch! Set Apex=26m, Lateral=0m, Flight Time T=16s to turn SAFE.';
      msgZh = '演示 4（危险航线拦截）：当前红色航段违反地形净空与着陆夹角已禁止起飞！将拱顶调至 26m、横向偏移调至 0m、时长 T 调至 16s 即可转绿安全起飞。';
    } else if (scenarioId === 'cryo') {
      // Overlapping Cryo-Shields vs Spread Cryo-Shields demonstration!
      this.state.worldX = 18.0;
      this.state.worldY = 14.0;
      this.placedModules.push(
        { id: this.nextModId++, type: 'cryo', x: 4, y: 4, massKt: MODULE_SPECS.cryo.massKt },
        { id: this.nextModId++, type: 'cryo', x: 7, y: 5, massKt: MODULE_SPECS.cryo.massKt }
      );
      layers = { ...DEFAULT_LAYERS, cryoCoverage: true, thermalHeatmap: true, integralDomain: true };
      msgEn = 'Demo 5 (Cryo Union Area): Two overlapping Cryo-Shields waste overlap area (counted ONCE in R∩⋃D_i). Deconstruct & spread them apart to lower ΔV_melt!';
      msgZh = '演示 5（防融化并集面积）：两座重叠制冷塔不会重复计面积！拆除一座并分散部署到未覆盖区，观察 A_prot 增大与 ΔV_melt 下降。';
    } else if (scenarioId === 'airlift') {
      // 2 cores already delivered, 3rd extracted & ready for final safe drone delivery to show Victory Report!
      this.coreStates.alpha = { status: 'delivered', progress: 100 };
      this.coreStates.beta = { status: 'delivered', progress: 100 };
      this.coreStates.gamma = { status: 'extracted', progress: 100 };
      this.state.cycle = 9;
      this.state.totalDroneDistanceM = 164.2;
      this.state.droneFlightsCompleted = 2;
      this.state.totalEnergyConsumedMWh = 148.5;
      this.placedModules.push(
        { id: this.nextModId++, type: 'drill', x: 0.4, y: 8.5, massKt: MODULE_SPECS.drill.massKt },
        { id: this.nextModId++, type: 'ballast', x: 2.0, y: -9.0, massKt: MODULE_SPECS.ballast.massKt }
      );
      layers = { ...DEFAULT_LAYERS, droneTrajectory: true, droneCurvatureDanger: true, criticalPoints: true };
      msgEn = 'Demo 6 (Final Core Airlift): 2/3 cores delivered & CORE-γ extracted! Click AIRLIFT EXTRACTED CORE to watch the 3D drone deliver #3 and generate the Mission Report.';
      msgZh = '演示 6（最终核心空运与结算）：前 2 枚已运抵、CORE-γ 已钻出！点击“无人机空运”完成第 3 枚安全运抵并生成完整任务报告。';
    }

    this._syncLayerCheckboxes(layers);
    this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
    this.scene3d.setLayersBatch(layers, this._getSimSnapshot());
    this._recordInitialBaseline();
    this._showToast(this.lang === 'zh' ? msgZh : msgEn, 'info', 7000);
  }

  _syncLayerCheckboxes(layerMap) {
    for (const cb of document.querySelectorAll('input[data-layer]')) {
      const k = cb.dataset.layer;
      if (k in layerMap) cb.checked = Boolean(layerMap[k]);
    }
  }

  _setLayerCheckbox(name, val) {
    const cb = document.querySelector(`input[data-layer="${name}"]`);
    if (cb) cb.checked = Boolean(val);
    this.scene3d.setLayer(name, val, this._getSimSnapshot());
    this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
  }

  _bindUIEvents() {
    // Mode Switcher
    for (const btn of document.querySelectorAll('.mode-btn')) {
      btn.addEventListener('click', () => this.setMode(btn.dataset.mode));
    }

    document.getElementById('btn-start-tutorial').addEventListener('click', () => {
      document.getElementById('briefing-dialog')?.close();
      this.setMode('tutorial');
    });

    document.getElementById('btn-tut-prev').addEventListener('click', () => {
      this.tutorialStep = Math.max(0, this.tutorialStep - 1);
      this._applyTutorialStep();
    });
    document.getElementById('btn-tut-next').addEventListener('click', () => {
      const maxIdx = TUTORIAL_STEPS.en.length - 1;
      if (this.tutorialStep < maxIdx) {
        this.tutorialStep += 1;
        this._applyTutorialStep();
      } else {
        this.setMode('mission');
      }
    });

    // Auto Drift / +1 Cycle / Reset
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
      document.getElementById('btn-report').hidden = true;
      this._perf.resetsCount += 1;
      this._resetGameState();
      this.scene3d.resetTilt();
      this.scene3d.setStormVisuals(false, 0);
      this._setSliderValue('slider-heading', -135);
      this._setSliderValue('slider-cryo', 52);
      this._setSliderValue('slider-apex', 22);
      this._setSliderValue('slider-lateral', 0);
      this._setSliderValue('slider-duration', 16);
      this._setSliderValue('slider-windcomp', 75);
      this._setSliderValue('slider-subsurface', 40);
      document.getElementById('val-subsurface').textContent = '40%';
      this.scene3d.setSubsurfaceXray(0.4);
      this._syncLayerCheckboxes(DEFAULT_LAYERS);
      this.scene3d.setLayersBatch({ ...DEFAULT_LAYERS });
      this._recomputeAll({ rebuild3DMesh: true, forceIntegrals: true });
      this._recordInitialBaseline();
      this._renderSiteAnalyzer(this.hoverProbe, false);
    };
    document.getElementById('btn-reset').addEventListener('click', doReset);
    document.getElementById('btn-play-again').addEventListener('click', doReset);

    // 12 Independent Math Layer Toggles
    for (const cb of document.querySelectorAll('input[data-layer]')) {
      cb.addEventListener('change', (e) => {
        const name = e.target.dataset.layer;
        this.scene3d.setLayer(name, e.target.checked, this._getSimSnapshot());
        this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
        this._renderHUD();
      });
    }

    document.getElementById('btn-layers-all').addEventListener('click', () => {
      const allOn = Object.fromEntries(Object.keys(DEFAULT_LAYERS).map((k) => [k, true]));
      this._syncLayerCheckboxes(allOn);
      this.scene3d.setLayersBatch(allOn, this._getSimSnapshot());
      this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
      this._renderHUD();
    });

    document.getElementById('btn-layers-default').addEventListener('click', () => {
      this._syncLayerCheckboxes(DEFAULT_LAYERS);
      this.scene3d.setLayersBatch({ ...DEFAULT_LAYERS }, this._getSimSnapshot());
      this.thermalCanvas.render(this._getSimSnapshot(), this.scene3d.layers);
      this._renderHUD();
    });

    // 36-Application Ledger Modal + Filters + Safe Markdown/JSON Export
    document.getElementById('btn-ledger').addEventListener('click', () => {
      this._populateLedgerModal();
      document.getElementById('ledger-dialog').showModal();
    });

    for (const fBtn of document.querySelectorAll('[data-pillar-filter]')) {
      fBtn.addEventListener('click', () => {
        this.ledgerFilter = fBtn.dataset.pillarFilter;
        for (const b of document.querySelectorAll('[data-pillar-filter]')) {
          b.classList.toggle('active', b === fBtn);
        }
        this._populateLedgerModal();
      });
    }

    const triggerDownload = (filename, content, mime) => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    document.getElementById('btn-copy-markdown').addEventListener('click', async () => {
      const apps = buildLiveMathApplications(this._getSimSnapshot(), this.lang);
      const md = exportApplicationsMarkdown(apps, this.lang);
      try {
        await navigator.clipboard.writeText(md);
      } catch { /* ignore clipboard perms */ }
      const toast = document.getElementById('copy-toast');
      toast.textContent = I18N[this.lang].copiedToast;
      toast.hidden = false;
      setTimeout(() => { toast.hidden = true; }, 3200);
    });

    document.getElementById('btn-download-md').addEventListener('click', () => {
      const apps = buildLiveMathApplications(this._getSimSnapshot(), this.lang);
      triggerDownload('DRIFT_36_Math_Applications.md', exportApplicationsMarkdown(apps, this.lang), 'text/markdown');
    });

    document.getElementById('btn-download-json').addEventListener('click', () => {
      const apps = buildLiveMathApplications(this._getSimSnapshot(), this.lang);
      const summary = this._buildMissionSummary();
      triggerDownload('DRIFT_Math_Ledger_Snapshot.json', exportApplicationsJSON(apps, summary), 'application/json');
    });

    // Mission Report button & copy
    document.getElementById('btn-report').addEventListener('click', () => {
      this._openMissionReportDialog(this.state.outcomeReason);
    });

    document.getElementById('btn-copy-mission-report').addEventListener('click', async () => {
      const summary = this._lastMissionSummary || this._buildMissionSummary();
      const md = this._exportMissionReportMarkdown(summary);
      try {
        await navigator.clipboard.writeText(md);
        this._showToast(this.lang === 'zh' ? '已复制任务结算报告 Markdown！' : 'Copied Mission Report Markdown!', 'ok');
      } catch { /* ignore */ }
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
      if (this.mode === 'tutorial') this._applyTutorialStep();
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    // Thermal Heading Slider & Align to -∇T
    document.getElementById('slider-heading').addEventListener('input', (e) => {
      this.state.headingDeg = Number(e.target.value);
      this._markAppTriggered(16, 18, 19);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    document.getElementById('btn-align-grad').addEventListener('click', () => {
      const optDeg = Math.round((Math.atan2(this.nav.escapeUy, this.nav.escapeUx) * 180) / Math.PI);
      this.state.headingDeg = optDeg;
      this._setSliderValue('slider-heading', optDeg);
      this._markAppTriggered(16, 18, 19, 20);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    // Subsurface X-Ray Slider
    document.getElementById('slider-subsurface').addEventListener('input', (e) => {
      const pct = Number(e.target.value);
      document.getElementById('val-subsurface').textContent = `${pct}%`;
      this.scene3d.setSubsurfaceXray(pct / 100);
    });

    // Lagrange Reactor Slider & Apply Constrained Optimum
    document.getElementById('slider-cryo').addEventListener('input', (e) => {
      this.state.cryoPowerX = Number(e.target.value);
      this._markAppTriggered(22, 29);
      this._recomputeAll({ rebuild3DMesh: this.scene3d.layers.thermalHeatmap, forceIntegrals: true });
    });

    document.getElementById('btn-snap-lagrange').addEventListener('click', () => {
      const xOpt = Math.round(this.lagrange.xOpt);
      this.state.cryoPowerX = xOpt;
      this.state.lagrangeSnapCount += 1;
      this._setSliderValue('slider-cryo', xOpt);
      this._markAppTriggered(22, 29);
      this._recomputeAll({ rebuild3DMesh: this.scene3d.layers.thermalHeatmap, forceIntegrals: true });
    });

    // 3D Drone Planner Sliders (fast, zero-integral recompute!)
    document.getElementById('slider-apex').addEventListener('input', (e) => {
      this.state.droneApex = Number(e.target.value);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    document.getElementById('slider-lateral').addEventListener('input', (e) => {
      this.state.droneLateralOffset = Number(e.target.value);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    document.getElementById('slider-duration').addEventListener('input', (e) => {
      this.state.droneDurationSec = Number(e.target.value);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    document.getElementById('slider-windcomp').addEventListener('input', (e) => {
      this.state.droneWindComp = Number(e.target.value) / 100;
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });

    document.getElementById('btn-launch-drone').addEventListener('click', () => {
      this.audio.init();
      this.launchDroneFlight(false);
    });

    document.getElementById('btn-airlift-core').addEventListener('click', () => {
      this.audio.init();
      this.launchDroneFlight(true);
    });

    // Module Palette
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

    // Demonstration Scenarios Popover
    const hideDemoPopover = () => {
      const pop = document.getElementById('sandbox-menu');
      if (pop && typeof pop.hidePopover === 'function' && pop.matches(':popover-open')) {
        pop.hidePopover();
      }
    };

    ['balance', 'calve', 'lagrange', 'drone', 'cryo', 'airlift'].forEach((sc) => {
      const btn = document.getElementById(`demo-sc-${sc}`);
      if (btn) {
        btn.addEventListener('click', () => {
          hideDemoPopover();
          this.loadDemoScenario(sc);
        });
      }
    });

    document.getElementById('sb-calve').addEventListener('click', () => {
      hideDemoPopover();
      this.triggerCalvingEvent();
    });

    document.getElementById('sb-aurora').addEventListener('click', () => {
      hideDemoPopover();
      this.state.stormActive = !this.state.stormActive;
      this.scene3d.setStormVisuals(this.state.stormActive, this.state.windShiftRad);
      this._recomputeAll({ rebuild3DMesh: false, forceIntegrals: false });
    });
  }

  _applyLanguage() {
    const t = I18N[this.lang];
    const map = {
      'app-title': t.appTitle,
      'app-subtitle': t.appSubtitle,
      'lbl-cycle': t.cycleLabel,
      'lbl-energy': t.energyLabel,
      'lbl-cores': t.coresLabel,
      'lbl-stability': t.stabilityLabel,
      'lbl-buoyancy': t.buoyancyLabel,
      'txt-layers': t.layersBtn,
      'txt-ledger': t.ledgerBtn,
      'txt-sandbox': t.sandboxBtn,
      'txt-briefing': t.briefingBtn,
      'btn-lang': t.langBtn,
      'txt-step': t.stepBtn,
      'txt-reset': t.resetBtn,
      'btn-mode-mission': t.modeMission,
      'btn-mode-tutorial': t.modeTutorial,
      'btn-mode-demo': t.modeDemo,
      'h-thermal': t.thermalTitle,
      'txt-thermal-hint': t.thermalHint,
      'lbl-heading': t.headingLabel,
      'txt-align-grad': t.alignNegGradBtn,
      'lbl-temp': t.tempReadout,
      'lbl-gradmag': t.gradMagReadout,
      'lbl-dirderiv': t.dirDerivReadout,
      'lbl-chain': t.chainRuleReadout,
      'lbl-avgtemp': t.avgTempReadout,
      'lbl-meltvol': t.meltVolReadout,
      'lbl-subsurface': t.subsurfaceLabel,
      'txt-probe-title': t.cursorInspectorTitle,
      'txt-emerg-title': t.emergencyTitle,
      'txt-emerg-sub': t.emergencySub,
      'txt-drone-btn': t.launchDroneBtn,
      'h-modules': t.modulesTitle,
      'txt-mod-inspect': t.mod_inspect,
      'txt-mod-inspect-desc': t.mod_inspect_desc,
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
      'lbl-lateral': t.lateralSliderLabel,
      'lbl-duration': t.durationSliderLabel,
      'lbl-windcomp': t.windCompLabel,
      'h-math-panel': t.mathPanelTitle,
      'sum-pillar-a': t.pillarA,
      'sum-pillar-b': t.pillarB,
      'sum-pillar-c': t.pillarC,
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
      'btn-reanalyze': t.reanalyzeBtn,
      'txt-copy-report': t.copyReportBtn
    };
    for (const [id, text] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    }
    this._renderSiteAnalyzer(this.selectedSite || this.hoverProbe, Boolean(this.selectedSite));
  }

  _renderSiteAnalyzer(p, isPinned = false) {
    if (!p) return;
    const zh = this.lang === 'zh';
    const labels = {
      local_max: zh ? '局部极大值 (D>0,h_xx<0)' : 'Local Max (D>0, h_xx<0)',
      local_min: zh ? '局部极小值 (D>0,h_xx>0)' : 'Local Min (D>0, h_xx>0)',
      saddle: zh ? '鞍点 (D<0)' : 'Saddle Point (D<0)',
      regular: isPinned ? (zh ? '已锁定选点' : 'Pinned Site') : (zh ? '常规冰面点' : 'Regular Surface')
    };

    document.getElementById('val-probe-class').textContent = labels[p.classification] || labels.regular;
    document.getElementById('val-probe-coords').textContent = `(x, y, h) = (${p.x0.toFixed(1)}, ${p.y0.toFixed(1)}, ${p.z0.toFixed(2)}) m`;
    document.getElementById('val-probe-grad').textContent = `∇h = ⟨${p.hx.toFixed(2)}, ${p.hy.toFixed(2)}⟩ | ‖∇h‖=${p.gradMag.toFixed(2)} (${p.slopeDeg.toFixed(1)}°)`;
    document.getElementById('val-probe-hessian').textContent = `Hessian D = ${p.hessianD >= 0 ? '+' : ''}${p.hessianD.toFixed(4)} (h_xx=${p.hxx.toFixed(3)})`;
    document.getElementById('val-probe-tangent').textContent = `Linear |h−L|=${p.approxError.toFixed(3)}m | 2nd Taylor |h−Q|=${p.quadraticError.toFixed(4)}m`;

    const feasEl = document.getElementById('val-probe-feas');
    if (p.feasibility === 'blocked_heavy') {
      feasEl.className = 'probe-feasibility blocked';
      feasEl.textContent = zh ? `✕ 坡度过陡（>${MAX_SAFE_SLOPE}），禁止放重型钻井/压舱` : `✕ Too steep (>${MAX_SAFE_SLOPE}): heavy Drill/Ballast blocked`;
    } else if (p.feasibility === 'caution') {
      feasEl.className = 'probe-feasibility warn';
      feasEl.textContent = zh
        ? `⚠ 中等坡度/弯曲：钻速 ${Math.round(p.drillSpeedFactor * 100)}% • 能耗 ${p.costMultiplier.toFixed(2)}×`
        : `⚠ Moderate curvature: Drill ${Math.round(p.drillSpeedFactor * 100)}% • Cost ${p.costMultiplier.toFixed(2)}×`;
    } else {
      feasEl.className = 'probe-feasibility';
      feasEl.textContent = zh
        ? `✓ 优质平整地基：钻速 ${Math.round(p.drillSpeedFactor * 100)}% • 能耗 ${p.costMultiplier.toFixed(2)}×`
        : `✓ Optimal foundation: Drill ${Math.round(p.drillSpeedFactor * 100)}% • Cost ${p.costMultiplier.toFixed(2)}×`;
    }
  }

  _renderHUD() {
    const t = I18N[this.lang];
    const zh = this.lang === 'zh';
    const s = this.state;
    const b = this.balance;
    const nav = this.nav;
    const lag = this.lagrange;
    const dr = this.drone;

    // Header
    document.getElementById('txt-play').textContent = this.autoDrift ? t.pauseBtn : t.playBtn;
    document.getElementById('val-cycle').textContent = String(s.cycle);
    document.getElementById('val-energy').textContent = `${s.energyMWh.toFixed(0)} / ${s.energyCapMWh} MWh`;
    document.getElementById('val-cores').textContent = `${this._getDeliveredCount()} / 3`;

    const stabPct = Math.round(b.stabilityRatio * 100);
    const stabEl = document.getElementById('val-stability');
    stabEl.textContent = `${stabPct}%`;
    stabEl.className = `metric-val ${stabPct > 48 ? 'accent-emerald' : stabPct > 22 ? 'accent-gold' : 'accent-red'}`;
    document.getElementById('val-buoyancy').textContent = `${b.totalMassKt.toFixed(0)} / ${b.maxBuoyancyKt.toFixed(0)} kt`;

    // Left Thermal Readouts
    document.getElementById('val-world-coords').textContent = `(${s.worldX.toFixed(1)}, ${s.worldY.toFixed(1)}) km`;
    document.getElementById('val-heading').textContent = `${s.headingDeg}°`;
    document.getElementById('val-temp').textContent = `${nav.T >= 0 ? '+' : ''}${nav.T.toFixed(2)} °C`;
    document.getElementById('val-gradmag').textContent = `${nav.mag.toFixed(3)} °C/km`;
    document.getElementById('val-dirderiv').textContent = `${nav.dirDeriv >= 0 ? '+' : ''}${nav.dirDeriv.toFixed(3)} °C/km`;
    document.getElementById('val-chain').textContent = `${nav.dTdt >= 0 ? '+' : ''}${nav.dTdt.toFixed(3)} °C/cyc`;
    document.getElementById('val-avgtemp').textContent = `${b.avgDeckTempC >= 0 ? '+' : ''}${b.avgDeckTempC.toFixed(2)} °C`;
    document.getElementById('val-meltvol').textContent = `${b.totalMeltVolumeRate.toFixed(0)} m³/cyc`;

    // Core Badges (show exact pipeline status!)
    const coreLabels = { alpha: ['CORE-α', zh ? '极大' : 'Max'], beta: ['CORE-β', zh ? '极小' : 'Min'], gamma: ['CORE-γ', zh ? '鞍点' : 'Saddle'] };
    for (const id of ['alpha', 'beta', 'gamma']) {
      const st = this.coreStates[id];
      const badge = document.getElementById(`badge-core-${id}`);
      const txtEl = document.getElementById(`txt-badge-${id}`);
      badge.classList.remove('extracted', 'drilling', 'awaiting-airlift');
      let statusStr = `${st.progress}%`;
      if (st.status === 'delivered') {
        badge.classList.add('extracted');
        statusStr = zh ? '✓ 已运抵' : '✓ Delivered';
      } else if (st.status === 'in_transit') {
        badge.classList.add('awaiting-airlift');
        statusStr = zh ? '🚁 空运中' : '🚁 In Transit';
      } else if (st.status === 'extracted') {
        badge.classList.add('awaiting-airlift');
        statusStr = zh ? '待空运!' : 'Ready!';
      } else if (st.status === 'drilling') {
        badge.classList.add('drilling');
        statusStr = `${zh ? '钻取' : 'Drill'} ${st.progress}%`;
      }
      txtEl.innerHTML = `<strong>${coreLabels[id][0]}</strong> ${coreLabels[id][1]} • ${statusStr}`;
    }

    // Bottom CTA: Drill status & Core Airlift CTA
    const drillPill = document.getElementById('drill-status-pill');
    if (this.activeDrillCore && this.coreStates[this.activeDrillCore.id].status === 'drilling') {
      const pct = this.coreStates[this.activeDrillCore.id].progress;
      drillPill.hidden = false;
      drillPill.textContent = zh
        ? `⛏ 正在钻取 ${this.activeDrillCore.code} (${pct}%) — 点“+1 周期”推进`
        : `⛏ Drilling ${this.activeDrillCore.code} (${pct}%) — Click +1 CYCLE`;
    } else {
      drillPill.hidden = true;
    }

    const airliftBtn = document.getElementById('btn-airlift-core');
    const readyCoreId = this._getNextExtractedCoreId();
    if (readyCoreId) {
      airliftBtn.hidden = false;
      document.getElementById('txt-airlift-btn').textContent = zh
        ? `空运 CORE-${readyCoreId} (${dr.energyCostMWh.toFixed(1)} MWh)`
        : `AIRLIFT CORE-${readyCoreId} (${dr.energyCostMWh.toFixed(1)} MWh)`;
    } else {
      airliftBtn.hidden = true;
    }

    // Emergency Banner
    const emergEl = document.getElementById('emergency-banner');
    if (s.emergencyTimer !== null && !s.gameOver) {
      emergEl.hidden = false;
      document.getElementById('val-emerg-timer').textContent = `${Math.max(0, s.emergencyTimer).toFixed(1)}s`;
    } else {
      emergEl.hidden = true;
    }

    // Right Panel Lagrange Comparison
    document.getElementById('val-lagrange-eff').textContent = `Eff: ${(lag.efficiencyRatio * 100).toFixed(1)}%`;
    document.getElementById('val-cryo-alloc').textContent = `x=${lag.x.toFixed(0)} MW | y=${lag.y.toFixed(1)} MW`;
    const optTag = lag.isBoundaryOptimum ? (zh ? '边界最优' : 'Boundary Opt') : (zh ? '内部驻点' : 'Interior ∇F=λ∇g');
    document.getElementById('lagrange-compare').innerHTML = `
      <span>${zh ? '当前' : 'You'}: Cryo ${(lag.playerCryoEff * 100).toFixed(0)}% • Thrust ${lag.playerThrustSpeed.toFixed(1)} km/c • +${lag.playerRechargeMWh.toFixed(0)} MWh</span>
      <span class="accent-emerald">${optTag}: x*=${lag.xOpt.toFixed(1)}, y*=${lag.yOpt.toFixed(1)} MW (λ*=${lag.lambdaOpt.toFixed(2)})</span>
    `;

    // Right Panel Drone Planner & 5-Factor Safety Strip
    document.getElementById('val-apex').textContent = `${s.droneApex} m`;
    document.getElementById('val-lateral').textContent = `${s.droneLateralOffset > 0 ? '+' : ''}${s.droneLateralOffset} m`;
    document.getElementById('val-duration').textContent = `${s.droneDurationSec} s`;
    document.getElementById('val-windcomp').textContent = `${Math.round(s.droneWindComp * 100)}%`;

    const badge = document.getElementById('val-drone-safety');
    badge.textContent = dr.canLaunch ? (zh ? '航线安全' : 'SAFE') : (zh ? '拒绝起飞' : 'BLOCKED');
    badge.className = `flight-badge ${dr.canLaunch ? 'safe' : 'unsafe'}`;

    const setChk = (id, text, ok) => {
      const el = document.getElementById(id);
      el.textContent = text;
      el.className = ok ? '' : 'fail';
    };
    const clearOk = dr.minTerrainClearance >= DRONE_LIMITS.minTerrainClearanceM && dr.minBuildingClearance >= DRONE_LIMITS.minBuildingClearanceM;
    setChk('chk-clear', `Clear:${Math.min(dr.minTerrainClearance, dr.minBuildingClearance).toFixed(1)}m`, clearOk);
    setChk('chk-kappa', `κ:${dr.maxCurvature.toFixed(3)}`, dr.maxCurvature <= DRONE_LIMITS.maxCurvatureInvM);
    setChk('chk-accel', `a:${dr.maxAccel.toFixed(1)}m/s²`, dr.maxAccel <= DRONE_LIMITS.maxAccelMS2);
    setChk('chk-angle', `θ:${dr.landingAngleDeg.toFixed(0)}°`, dr.landingAngleDeg <= DRONE_LIMITS.maxLandingAngleDeg);
    setChk('chk-energy', `${dr.energyCostMWh.toFixed(1)}MWh`, dr.energyCostMWh <= s.energyMWh);

    const violBox = document.getElementById('drone-violation-box');
    if (dr.violations.length > 0) {
      violBox.hidden = false;
      violBox.textContent = dr.violations.map((v) => (zh ? `• ${v.zh}` : `• ${v.en}`)).join(' ');
    } else {
      violBox.hidden = true;
    }

    // Active Layer HUD Formula Cards (show when forces/integral/curvature layers active)
    const activeLayerCount = Object.values(this.scene3d.layers).filter(Boolean).length;
    const showOverlay = activeLayerCount >= 5 || this.scene3d.layers.forcesTorque || this.scene3d.layers.integralDomain;
    document.getElementById('xray-hud-overlay').hidden = !showOverlay;
    if (showOverlay) {
      document.getElementById('xray-eq-balance').textContent = `G=(${b.G.x.toFixed(2)},${b.G.y.toFixed(2)},${b.G.z.toFixed(1)})m | B=(${b.B.x.toFixed(2)},${b.B.y.toFixed(2)},${b.B.z.toFixed(1)})m | Δr_⊥=${b.horizontalOffset.toFixed(2)}/${CRITICAL_OFFSET_M}m`;
      document.getElementById('xray-eq-torque').textContent = `‖τ‖=${b.torque.mag.toFixed(0)} MN·m | I_x=${b.Ix.toFixed(0)} kt·m² | ‖α‖=${b.angularAccelMag.toFixed(4)} rad/s²`;
      document.getElementById('xray-eq-drone').textContent = `L=${dr.arcLength.toFixed(1)}m | T=${dr.flightDurationSec}s | ‖v‖=${dr.maxSpeed.toFixed(1)}m/s | κ=${dr.maxCurvature.toFixed(4)}m⁻¹`;
    }

    // 3-Pillar Telemetry Accordions
    const row = (k, v) => `<div class="formula-row"><dt>${k}</dt><dd>${v}</dd></div>`;
    document.getElementById('dl-pillar-c').innerHTML = [
      row(zh ? '∬_R 1 dA (投影面积)' : '∬_R 1 dA (Deck Area)', `${b.deckArea.toFixed(0)} m²`),
      row(zh ? '∬_R √(1+h_x²+h_y²) dA (曲面积)' : 'S_deck (3D Surface Area)', `${b.surfaceArea3D.toFixed(0)} m²`),
      row(zh ? 'A_prot = ∬_{R∩⋃D_i} 1 dA' : 'Cryo Union Area R∩⋃D_i', `${b.cryoUnionArea.toFixed(0)} m²`),
      row(zh ? 'V_top / V_sub (水上/水下)' : 'V_top / V_sub', `${b.topVolume.toFixed(0)} / ${b.subVolume.toFixed(0)} m³`),
      row(zh ? 'G(x̄,ȳ,z̄) / B(x_B,y_B,z_B)' : 'G vs B (m)', `Δr_⊥ = ${b.horizontalOffset.toFixed(2)} m`),
      row(zh ? '转动惯量 I_x / I_y' : 'Inertia I_x / I_y', `${b.Ix.toFixed(0)} / ${b.Iy.toFixed(0)} kt·m²`),
      row(zh ? '简化旋转响应 ‖α‖=‖τ/I‖' : 'Angular Accel ‖α‖', `${b.angularAccelMag.toFixed(4)} rad/s²`)
    ].join('');

    document.getElementById('dl-pillar-b').innerHTML = [
      row(zh ? '温度梯度 ∇T(X,Y,t)' : 'Gradient ∇T(X,Y,t)', `⟨${nav.Tx.toFixed(3)}, ${nav.Ty.toFixed(3)}⟩`),
      row(zh ? '方向导数 D_u T / 链式 dT/dt' : 'D_u T / Chain dT/dt', `${nav.dirDeriv.toFixed(3)} / ${nav.dTdt.toFixed(3)}`),
      row(zh ? '区域均温 T_avg / 融冰 ΔV' : 'T_avg / Melt ΔV', `${b.avgDeckTempC.toFixed(2)}°C / ${b.totalMeltVolumeRate.toFixed(0)} m³`),
      row(zh ? '全局避风最值 min W' : 'Shelter Optimum min W', `(${b.bestShelterPoint.x.toFixed(1)}, ${b.bestShelterPoint.y.toFixed(1)}) m`),
      row(zh ? '拉格朗日 (x*, y*, λ*)' : 'Lagrange (x*, y*, λ*)', `(${lag.xOpt.toFixed(1)}, ${lag.yOpt.toFixed(1)}), λ=${lag.lambdaOpt.toFixed(2)}`)
    ].join('');

    document.getElementById('dl-pillar-a').innerHTML = [
      row(zh ? '三维位移 ‖P₃−P₀‖ / 弧长 L' : '‖Δr‖ / Arc Length L', `${dr.dist.toFixed(1)} / ${dr.arcLength.toFixed(1)} m`),
      row(zh ? '物理速度 / 加速度 (T=${dr.flightDurationSec}s)' : `Phys ‖v‖ / ‖a‖ (T=${dr.flightDurationSec}s)`, `${dr.maxSpeed.toFixed(1)} m/s / ${dr.maxAccel.toFixed(1)} m/s²`),
      row(zh ? '风速投影 comp_v(W)' : 'Wind Proj comp_v(W)', `${dr.windProjection.scalarComponent.toFixed(2)} m/s`),
      row(zh ? '最大曲率 κ_max / 净空' : 'κ_max / Min Clearance', `${dr.maxCurvature.toFixed(4)} m⁻¹ / ${dr.minTerrainClearance.toFixed(1)} m`),
      row(zh ? '倾斜着陆角 θ_land' : 'Tilted Touchdown θ', `${dr.landingAngleDeg.toFixed(1)}°`),
      row(zh ? '重力 F_g / 浮力 F_B' : 'Gravity F_g / Buoy F_B', `${b.gravityForceMN.toFixed(0)} / ${b.buoyancyForceMN.toFixed(0)} MN`)
    ].join('');
  }

  _populateLedgerModal() {
    const allApps = buildLiveMathApplications(this._getSimSnapshot(), this.lang);
    const filtered = this.ledgerFilter === 'ALL' ? allApps : allApps.filter((a) => a.pillar === this.ledgerFilter);
    const tbody = document.getElementById('ledger-tbody');
    const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    tbody.innerHTML = filtered
      .map(
        (a) => `
        <tr>
          <td><strong>#${String(a.id).padStart(2, '0')}</strong>${a.triggered ? '<span class="ledger-triggered-tag">✓</span>' : ''}</td>
          <td>
            <span class="pillar-pill pillar-${a.pillar}">Pillar ${a.pillar}</span>
            <span class="ledger-subnote">${esc(a.chapter)}</span>
          </td>
          <td>
            <strong>${esc(a.concept)}</strong>
            <span class="ledger-subnote">${esc(a.location)}</span>
          </td>
          <td>
            <code>${esc(a.formula)}</code>
            <span class="ledger-subnote">${esc(a.variables)}</span>
          </td>
          <td>
            <code>${esc(a.currentData)}</code>
            <span class="ledger-subnote">${esc(a.calculationProcess)}</span>
          </td>
          <td>
            <code>${esc(a.liveValue)}</code>
            <span class="ledger-subnote">${esc(a.impact)}</span>
          </td>
          <td>
            <code>${esc(a.sourceRef)}</code>
            <span class="ledger-subnote">${esc(a.assumptions)}</span>
          </td>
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

    if (this.autoDrift && !this.state.gameOver) {
      this.autoDriftAccumulator += dt;
      if (this.autoDriftAccumulator >= 3.8) {
        this.autoDriftAccumulator = 0;
        this.advanceCycle();
      }
    }

    if (this.state.emergencyTimer !== null && !this.state.gameOver) {
      this.state.emergencyTimer -= dt;
      const timerEl = document.getElementById('val-emerg-timer');
      if (timerEl) timerEl.textContent = `${Math.max(0, this.state.emergencyTimer).toFixed(1)}s`;

      if (this.state.emergencyTimer <= 0) {
        this.state.calvingShockLock = false;
        if (this.balance.horizontalOffset >= CRITICAL_OFFSET_M) {
          this._triggerGameOver('capsize');
        } else {
          this.state.emergencyTimer = null;
          document.getElementById('emergency-banner').hidden = true;
        }
      }
    }

    this.scene3d.tick();

    // Update lightweight real performance strip every ~500ms
    if (!this._lastPerfUiAt || now - this._lastPerfUiAt >= 500) {
      this._lastPerfUiAt = now;
      const perfEl = document.getElementById('val-perf-strip');
      if (perfEl) {
        const avgMs = this._perf.integralRuns > 0 ? this._perf.totalIntegralMs / this._perf.integralRuns : 0;
        const geoms = this.scene3d.renderer.info.memory.geometries;
        perfEl.textContent = `${this.scene3d.measuredFps} FPS • ∫ ${avgMs.toFixed(2)} ms (${this._perf.integralRuns}×) • ${geoms} geoms`;
      }
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.driftApp = new DriftOutpostApp();
});
