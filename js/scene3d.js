/**
 * Three.js Interactive 3D Polar Simulation Viewport (v2.0)
 *
 * Features:
 *   - Unified geometry source from mathEngine.js (effectiveBoundaryRadius & MORAINE_ROCK_POS -> zero 3D/math drift)
 *   - 12 independently toggleable mathematical visualization layers (clean default cockpit; zero clutter)
 *   - Gravity F_g, Buoyancy F_B, Torque τ vectors + Center-of-Mass G_prev before/after ballast delta indicator
 *   - Real marching-squares 3D elevation contours, clipped Cryo-Shield union mesh, integral domain grid,
 *     drone curvature & collision danger highlights, and pinned/hover tangent plane L(x,y)
 *   - Strict recursive WebGL geometry/material disposal (zero memory leaks across resets/cycles)
 *   - Inertia-scaled rotational spring-damper dynamics & live FPS measurement
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CRITICAL_OFFSET_M,
  CRYO_RADIUS_M,
  MORAINE_ROCK_POS,
  SUPPLY_SHIP_POS,
  rawDeckHeight,
  deckDerivatives,
  effectiveBoundaryRadius,
  isInsideIcebergDomain,
  keelDepth,
  auroraWindVector,
  localDeckTemperature,
  oceanGradient,
  oceanTemperature
} from './mathEngine.js';

// Right-handed mapping: Math (x East, y North, z Up) -> Three.js (X Right, Y Up, -Z North)
export function mathToThree(x, y, z) {
  return new THREE.Vector3(x, z, -y);
}

export function threeToMath(vec3) {
  return { x: vec3.x, y: -vec3.z, z: vec3.y };
}

// Recursive disposal helper to prevent Three.js GPU memory leaks on rebuilds & resets
function disposeObject3D(root) {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.geometry && typeof obj.geometry.dispose === 'function') {
      obj.geometry.dispose();
    }
    if (obj.material) {
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
      } else if (typeof obj.material.dispose === 'function') {
        obj.material.dispose();
      }
    }
  });
}

function clearGroup(group) {
  while (group.children.length > 0) {
    const child = group.children[0];
    group.remove(child);
    disposeObject3D(child);
  }
}

export const DEFAULT_LAYERS = Object.freeze({
  thermalHeatmap: false,       // 3D thermal overlay (2D ocean map stays visible in left panel)
  gradientField: false,        // 3D -∇h & wind vectors + boosted 2D -∇T
  contours: false,             // 3D elevation contour rings h(x,y) = c
  tangentPlane: false,         // 3D tangent plane quad L(x,y) & normal n
  criticalPoints: true,        // Core extrema beacons α/β/γ (essential gameplay markers)
  integralDomain: false,       // Double integral grid R & clipped boundary outline
  submergedVolume: false,      // Quick full subsurface X-Ray keel focus
  centerMassBuoyancy: true,    // G, B, stability ring & before/after ballast delta
  forcesTorque: false,         // F_g (Red), F_B (Cyan), Torque τ (Gold) vectors
  droneTrajectory: true,       // 3D Bézier flight curve r(τ)
  droneCurvatureDanger: false, // Curvature color ribbon + danger markers + speed ticks
  cryoCoverage: false          // True clipped union protection mesh R ∩ (⋃ D_i)
});

export class PolarScene3D {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.clock = new THREE.Clock();

    this.layers = { ...DEFAULT_LAYERS };
    this.subsurfaceXray = 0.38;
    this.stormActive = false;

    this.currentPitch = 0;
    this.currentRoll = 0;
    this.velPitch = 0;
    this.velRoll = 0;
    this.capsizeAnimProgress = 0;

    // Previous G snapshot for before/after counterweight delta visualization
    this.prevG = null;
    this.pinnedSite = null;

    // Active animations
    this.droneAnim = {
      active: false,
      t: 0,
      carryingCore: false,
      points: [],
      speedMultiplier: 1.0,
      onComplete: null
    };
    this.calvedChunks = [];

    // Live FPS tracking
    this._fpsFrames = 0;
    this._fpsLastTime = performance.now();
    this.measuredFps = 60;

    this._initEngine();
    this._buildEnvironment();
    this._buildSupplyVessel();
    this._buildIcebergHierarchy();
    this._buildHoverProbe();
    this._buildDroneSystem();
    this._bindInteractions();
    this.applyLayerVisibility();
  }

  _initEngine() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040d1a);
    this.scene.fog = new THREE.FogExp2(0x051324, 0.004);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 450);
    this.camera.position.set(68, 36, 74);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, -6.5, 0);
    this.controls.minDistance = 26;
    this.controls.maxDistance = 190;
    this.controls.maxPolarAngle = Math.PI * 0.68;

    this.resizeObserver = new ResizeObserver(() => this._onResize());
    this.resizeObserver.observe(this.container);
  }

  _onResize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _buildEnvironment() {
    const hemi = new THREE.HemisphereLight(0xbbe6ff, 0x06233f, 0.96);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1dc, 1.45);
    sun.position.set(-65, 58, 45);
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.78);
    rimLight.position.set(60, 22, -55);
    this.scene.add(rimLight);

    this.abyssLight = new THREE.PointLight(0x06b6d4, 2.8, 125);
    this.abyssLight.position.set(0, -28, 0);
    this.scene.add(this.abyssLight);

    // Ocean Water Surface
    const seaGeo = new THREE.PlaneGeometry(340, 340, 48, 48);
    seaGeo.rotateX(-Math.PI / 2);
    this.seaGeo = seaGeo;
    this.seaMat = new THREE.MeshPhysicalMaterial({
      color: 0x073152,
      emissive: 0x03182b,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.seaMesh = new THREE.Mesh(seaGeo, this.seaMat);
    this.scene.add(this.seaMesh);

    const horizonGrid = new THREE.PolarGridHelper(95, 12, 6, 64, 0x0e4a6f, 0x082a42);
    horizonGrid.position.y = -0.08;
    this.scene.add(horizonGrid);

    // Aurora Borealis Ribbon Curtains
    const auroraGeo = new THREE.PlaneGeometry(190, 34, 60, 6);
    const colors = [];
    const pos = auroraGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vNorm = (pos.getY(i) + 17) / 34;
      const c = new THREE.Color();
      c.setHSL(0.46 + 0.18 * vNorm, 0.92, 0.45 * (1 - Math.abs(vNorm - 0.35)));
      colors.push(c.r, c.g, c.b);
    }
    auroraGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.auroraGeo = auroraGeo;
    this.auroraMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    this.auroraMesh.position.set(0, 44, -95);
    this.scene.add(this.auroraMesh);

    // Drifting snow particles
    const snowCount = 260;
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 160;
      snowPos[i * 3 + 1] = Math.random() * 55 - 5;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 160;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snowMat = new THREE.PointsMaterial({
      color: 0xe0f2fe,
      size: 0.52,
      transparent: true,
      opacity: 0.5
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snowPoints);
  }

  _buildSupplyVessel() {
    const ship = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(11, 3.2, 4.4),
      new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.45 })
    );
    hull.position.y = 1.4;
    ship.add(hull);

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 3.4, 3.4),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
    );
    bridge.position.set(-1.2, 4.2, 0);
    ship.add(bridge);

    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 0.3, 16),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    pad.position.set(2.8, 3.2, 0);
    ship.add(pad);

    const beacon = new THREE.PointLight(0xfbbf24, 2.0, 26);
    beacon.position.set(-1.2, 7.2, 0);
    ship.add(beacon);

    ship.position.copy(mathToThree(SUPPLY_SHIP_POS.x, SUPPLY_SHIP_POS.y, 0));
    ship.rotation.y = -0.65;
    this.supplyVessel = ship;
    this.scene.add(ship);
  }

  _buildIcebergHierarchy() {
    this.icebergPivot = new THREE.Group();
    this.scene.add(this.icebergPivot);

    // 1. Above-water glacial deck mesh
    this.deckMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.26,
      metalness: 0.05,
      clearcoat: 0.32,
      flatShading: true,
      transparent: true,
      opacity: 0.96
    });
    this.deckMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.deckMat);
    this.icebergPivot.add(this.deckMesh);

    // 2. Submerged Abyssal Glacial Keel
    this.keelMat = new THREE.MeshPhongMaterial({
      vertexColors: true,
      color: 0x38bdf8,
      emissive: 0x062d4a,
      specular: 0xbae6fd,
      shininess: 95,
      transparent: true,
      opacity: 0.72,
      flatShading: true,
      side: THREE.DoubleSide
    });
    this.keelMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.keelMat);
    this.icebergPivot.add(this.keelMesh);

    // 3. Embedded Moraine Basalt Rock Inclusion anchored at exact MORAINE_ROCK_POS!
    this.moraineGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0x451a03,
      roughness: 0.85,
      flatShading: true
    });
    const rockMain = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), rockMat);
    rockMain.position.copy(mathToThree(MORAINE_ROCK_POS.x, MORAINE_ROCK_POS.y, MORAINE_ROCK_POS.z));
    const rockSub = new THREE.Mesh(new THREE.DodecahedronGeometry(2.6, 0), rockMat);
    rockSub.position.copy(
      mathToThree(MORAINE_ROCK_POS.x + 3.0, MORAINE_ROCK_POS.y + 1.5, MORAINE_ROCK_POS.z + 1.8)
    );
    this.moraineGroup.add(rockMain, rockSub);
    this.icebergPivot.add(this.moraineGroup);

    // 4. Center of Mass G, Buoyancy B, Stability Ring & Before/After Delta Ghost
    this.balanceGroup = new THREE.Group();
    this.icebergPivot.add(this.balanceGroup);

    this.gSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xef4444, depthTest: false })
    );
    this.gSphere.renderOrder = 10;

    this.gPrevGhost = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xfb923c, wireframe: true, transparent: true, opacity: 0.85, depthTest: false })
    );
    this.gPrevGhost.renderOrder = 9;
    this.gPrevGhost.visible = false;

    this.gShiftArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 3, 0xfb923c, 1.0, 0.55);
    this.gShiftArrow.visible = false;

    this.bSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, depthTest: false })
    );
    this.bSphere.renderOrder = 10;

    this.gProjDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.82, 14, 14),
      new THREE.MeshBasicMaterial({ color: 0xf87171, depthTest: false })
    );
    this.gProjDot.renderOrder = 11;

    const ringGeo = new THREE.RingGeometry(CRITICAL_OFFSET_M - 0.28, CRITICAL_OFFSET_M, 48);
    ringGeo.rotateX(-Math.PI / 2);
    this.stabilityRingMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      depthTest: false
    });
    this.stabilityRing = new THREE.Mesh(ringGeo, this.stabilityRingMat);
    this.stabilityRing.renderOrder = 9;

    this.plumbLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: 0xf87171, dashSize: 0.9, gapSize: 0.5, depthTest: false })
    );
    this.plumbLine.renderOrder = 9;

    this.balanceGroup.add(
      this.gSphere,
      this.gPrevGhost,
      this.gShiftArrow,
      this.bSphere,
      this.gProjDot,
      this.stabilityRing,
      this.plumbLine
    );

    // 5. Forces & Torque Layer Group (Gravity F_g, Buoyancy F_B, Torque τ)
    this.forcesGroup = new THREE.Group();
    this.icebergPivot.add(this.forcesGroup);

    this.gravityArrow = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(), 11, 0xef4444, 1.9, 1.0);
    this.buoyancyArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 11, 0x22d3ee, 1.9, 1.0);
    this.torqueArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(), 7, 0xfbbf24, 1.7, 0.95);
    this.forcesGroup.add(this.gravityArrow, this.buoyancyArrow, this.torqueArrow);

    // 6. Independent Math Layer Groups
    this.coresGroup = new THREE.Group();
    this.modulesGroup = new THREE.Group();
    this.gradientGroup = new THREE.Group();
    this.contoursGroup = new THREE.Group();
    this.integralDomainGroup = new THREE.Group();
    this.cryoUnionGroup = new THREE.Group();
    this.axesGroup = new THREE.Group();

    this.icebergPivot.add(
      this.coresGroup,
      this.modulesGroup,
      this.gradientGroup,
      this.contoursGroup,
      this.integralDomainGroup,
      this.cryoUnionGroup,
      this.axesGroup
    );

    // 3D Coordinate Axes (shown with Gradient or Integral Domain layer)
    const xArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.4, 0), 42, 0xf87171, 2.0, 1.0);
    const yArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.4, 0), 42, 0x4ade80, 2.0, 1.0);
    const zArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -32, 0), 54, 0x60a5fa, 2.0, 1.0);
    this.axesGroup.add(xArrow, yArrow, zArrow);

    // 3D Aurora Wind Field in world space
    this.windFieldGroup = new THREE.Group();
    this.scene.add(this.windFieldGroup);
    this._rebuildWindField(1.0, 0);
  }

  _rebuildWindField(stormIntensity = 1.0, windShiftRad = 0) {
    clearGroup(this.windFieldGroup);
    for (let x = -45; x <= 25; x += 22) {
      for (let y = -35; y <= 25; y += 20) {
        const z = 20;
        const w = auroraWindVector(x, y, z, stormIntensity, windShiftRad);
        const dir = mathToThree(w.x, w.y, w.z).normalize();
        const len = Math.min(8.5, 4.2 + Math.hypot(w.x, w.y, w.z) * 0.45);
        const arr = new THREE.ArrowHelper(dir, mathToThree(x, y, z), len, 0xa855f7, 1.3, 0.65);
        this.windFieldGroup.add(arr);
      }
    }
  }

  _buildHoverProbe() {
    this.probeGroup = new THREE.Group();
    this.probeGroup.visible = false;
    this.icebergPivot.add(this.probeGroup);

    const planeGeo = new THREE.PlaneGeometry(5.2, 5.2, 4, 4);
    this.tangentQuad = new THREE.Mesh(
      planeGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthWrite: false
      })
    );
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(planeGeo),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.8 })
    );
    this.tangentQuad.add(wire);

    this.normalArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 5.2, 0xfbbf24, 1.2, 0.65);
    this.probeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.35, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );

    this.probeGroup.add(this.tangentQuad, this.normalArrow, this.probeRing);
  }

  _buildDroneSystem() {
    this.droneTrajGroup = new THREE.Group();
    this.scene.add(this.droneTrajGroup);

    this.trajectoryLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ vertexColors: true })
    );
    this.droneTrajGroup.add(this.trajectoryLine);

    // Control points P1, P2 + dashed control polygon
    this.droneControlGroup = new THREE.Group();
    this.droneTrajGroup.add(this.droneControlGroup);

    // Curvature danger markers + clearance drop lines + speed ticks
    this.droneDangerGroup = new THREE.Group();
    this.scene.add(this.droneDangerGroup);

    // 3D Quad-Rotor Supply Drone
    const drone = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x0ea5e9, emissiveIntensity: 0.35 })
    );
    body.scale.set(1.3, 0.55, 1.3);
    drone.add(body);

    const rotorGeo = new THREE.RingGeometry(0.45, 0.72, 16).rotateX(-Math.PI / 2);
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
    [
      [1.2, 0.3, 1.2],
      [-1.2, 0.3, 1.2],
      [1.2, 0.3, -1.2],
      [-1.2, 0.3, -1.2]
    ].forEach(([rx, ry, rz]) => {
      const r = new THREE.Mesh(rotorGeo, rotorMat);
      r.position.set(rx, ry, rz);
      drone.add(r);
    });

    this.dronePayload = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 1.3, 12),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    this.dronePayload.position.y = -0.95;
    drone.add(this.dronePayload);

    drone.add(new THREE.PointLight(0x38bdf8, 2.2, 18));
    drone.visible = false;
    this.droneMesh = drone;
    this.scene.add(drone);
  }

  /**
   * Sets independent layer flags and updates visibility / overlays immediately
   */
  setLayer(name, enabled, simSnapshot = null) {
    if (!(name in this.layers)) return;
    this.layers[name] = Boolean(enabled);
    this.applyLayerVisibility();

    if (simSnapshot) {
      const { state, extrema, coreStates, placedModules, nav, balance } = simSnapshot;
      if (name === 'thermalHeatmap') {
        this.rebuildIcebergGeometry(state, extrema, coreStates, placedModules, nav);
      } else if (name === 'gradientField' && enabled) {
        this._rebuildGradientArrows(state);
      } else if (name === 'contours' && enabled) {
        this._rebuildContourRings(state);
      } else if (name === 'integralDomain' && enabled) {
        this._rebuildIntegralDomainOverlay(state);
      } else if (name === 'cryoCoverage' && enabled) {
        this._rebuildCryoUnionOverlay(state, placedModules, balance);
      } else if (name === 'droneCurvatureDanger' && this.lastDroneData) {
        this.updateDroneTrajectory(this.lastDroneData);
      }
    }
  }

  setLayersBatch(partialLayers, simSnapshot = null) {
    Object.assign(this.layers, partialLayers);
    this.applyLayerVisibility();
    if (simSnapshot) {
      const { state, extrema, coreStates, placedModules, nav, balance } = simSnapshot;
      this.rebuildIcebergGeometry(state, extrema, coreStates, placedModules, nav, balance);
      if (this.lastDroneData) this.updateDroneTrajectory(this.lastDroneData);
    }
  }

  applyLayerVisibility() {
    this.coresGroup.visible = this.layers.criticalPoints;
    this.balanceGroup.visible = this.layers.centerMassBuoyancy;
    this.forcesGroup.visible = this.layers.forcesTorque;
    this.gradientGroup.visible = this.layers.gradientField;
    this.contoursGroup.visible = this.layers.contours;
    this.integralDomainGroup.visible = this.layers.integralDomain;
    this.cryoUnionGroup.visible = this.layers.cryoCoverage;
    this.axesGroup.visible = this.layers.gradientField || this.layers.integralDomain;
    this.windFieldGroup.visible = this.layers.gradientField || this.stormActive;
    this.droneTrajGroup.visible = this.layers.droneTrajectory || this.layers.droneCurvatureDanger;
    this.droneDangerGroup.visible = this.layers.droneCurvatureDanger || Boolean(this.lastDroneData && !this.lastDroneData.safeFlight);

    // Submerged volume layer boosts underwater visibility cleanly
    const effectiveSub = this.layers.submergedVolume ? Math.max(0.88, this.subsurfaceXray) : this.subsurfaceXray;
    this._applySubsurfaceOpacity(effectiveSub);

    // Tangent plane visibility
    if (this.pinnedSite) {
      this._updateProbeVisual(this.pinnedSite.x0, this.pinnedSite.y0, true);
    } else if (!this.layers.tangentPlane) {
      this.tangentQuad.visible = false;
      this.normalArrow.visible = false;
    }
  }

  _applySubsurfaceOpacity(val01) {
    const v = Math.max(0, Math.min(1, val01));
    this.seaMat.opacity = 0.8 - v * 0.72;
    this.deckMat.opacity = 0.98 - Math.max(0, v - 0.25) * 0.54;
    this.abyssLight.intensity = 2.4 + v * 5.0;
  }

  setSubsurfaceXray(val01) {
    this.subsurfaceXray = Math.max(0, Math.min(1, val01));
    const eff = this.layers.submergedVolume ? Math.max(0.88, this.subsurfaceXray) : this.subsurfaceXray;
    this._applySubsurfaceOpacity(eff);
  }

  /**
   * Rebuilds procedural 3D Dual-Layer Iceberg Geometry using EXACT unified effectiveBoundaryRadius(theta, state)
   */
  rebuildIcebergGeometry(state, extrema, coreStates, placedModules = [], nav = null, balance = null) {
    this.lastState = state;
    this.lastExtrema = extrema;
    this.lastCoreStates = coreStates;

    const NR = 26;
    const NT = 64;
    const stride = NT + 1;
    const cryoMods = placedModules.filter((m) => m.type === 'cryo');
    const t = Math.max(0, (state.cycle || 1) - 1);
    const ambT = nav ? nav.T : oceanTemperature(state.worldX || 0, state.worldY || 0, t);
    const navGrad = nav || oceanGradient(state.worldX || 0, state.worldY || 0, t);

    // --- 1. Above-water glacial deck ---
    const deckPos = [];
    const deckCol = [];
    const deckIdx = [];

    for (let ir = 0; ir <= NR; ir++) {
      const s = ir / NR;
      for (let it = 0; it <= NT; it++) {
        const theta = (it / NT) * Math.PI * 2;
        const rEdge = effectiveBoundaryRadius(theta, state);
        const r = s * rEdge;
        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta);
        const z = ir === NR ? 0.1 : rawDeckHeight(x, y, state.meltScale);

        const p = mathToThree(x, y, z);
        deckPos.push(p.x, p.y, p.z);

        let c;
        if (this.layers.thermalHeatmap) {
          const lt = localDeckTemperature(x, y, ambT, navGrad, cryoMods, state.cryoPowerX ?? 52, state.meltScale);
          const tn = Math.max(0, Math.min(1, (lt.T_ice + 3.5) / 8.5));
          c = new THREE.Color().lerpColors(new THREE.Color(0x0284c7), new THREE.Color(0xf97316), tn);
          if (lt.insideUnion) c.lerp(new THREE.Color(0x22d3ee), 0.35);
        } else {
          const hNorm = Math.max(0, Math.min(1, (z - 1.5) / 10.5));
          c = new THREE.Color().lerpColors(new THREE.Color(0x67e8f9), new THREE.Color(0xf8fafc), hNorm);
          if (ir >= NR - 1) c.lerp(new THREE.Color(0x38bdf8), 0.45);
        }
        deckCol.push(c.r, c.g, c.b);
      }
    }

    for (let ir = 0; ir < NR; ir++) {
      for (let it = 0; it < NT; it++) {
        const a = ir * stride + it;
        const b = a + 1;
        const c = (ir + 1) * stride + it;
        const d = c + 1;
        deckIdx.push(a, c, b, b, c, d);
      }
    }

    const newDeckGeo = new THREE.BufferGeometry();
    newDeckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPos, 3));
    newDeckGeo.setAttribute('color', new THREE.Float32BufferAttribute(deckCol, 3));
    newDeckGeo.setIndex(deckIdx);
    newDeckGeo.computeVertexNormals();
    this.deckMesh.geometry.dispose();
    this.deckMesh.geometry = newDeckGeo;

    // --- 2. Submerged Abyssal Glacial Keel ---
    const keelPos = [];
    const keelCol = [];
    const keelIdx = [];
    const NKR = 18;

    for (let ir = 0; ir <= NKR; ir++) {
      const s = ir / NKR;
      for (let it = 0; it <= NT; it++) {
        const theta = (it / NT) * Math.PI * 2;
        const rEdge = effectiveBoundaryRadius(theta, state);
        const r = s * rEdge;
        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta);
        const depth = ir === NKR ? 0.0 : keelDepth(x, y, state);
        const p = mathToThree(x, y, -depth);
        keelPos.push(p.x, p.y, p.z);

        const dNorm = Math.max(0, Math.min(1, depth / 38));
        const c = new THREE.Color().lerpColors(new THREE.Color(0x38bdf8), new THREE.Color(0x082f49), dNorm);
        keelCol.push(c.r, c.g, c.b);
      }
    }

    for (let ir = 0; ir < NKR; ir++) {
      for (let it = 0; it < NT; it++) {
        const a = ir * stride + it;
        const b = a + 1;
        const c = (ir + 1) * stride + it;
        const d = c + 1;
        keelIdx.push(a, b, c, b, d, c);
      }
    }

    const newKeelGeo = new THREE.BufferGeometry();
    newKeelGeo.setAttribute('position', new THREE.Float32BufferAttribute(keelPos, 3));
    newKeelGeo.setAttribute('color', new THREE.Float32BufferAttribute(keelCol, 3));
    newKeelGeo.setIndex(keelIdx);
    newKeelGeo.computeVertexNormals();
    this.keelMesh.geometry.dispose();
    this.keelMesh.geometry = newKeelGeo;

    // --- 3. Beacons & Active Math Overlays ---
    this._rebuildIceCoreBeacons(extrema, coreStates);
    if (this.layers.gradientField) this._rebuildGradientArrows(state);
    if (this.layers.contours) this._rebuildContourRings(state);
    if (this.layers.integralDomain) this._rebuildIntegralDomainOverlay(state);
    if (this.layers.cryoCoverage) this._rebuildCryoUnionOverlay(state, placedModules, balance);
  }

  _rebuildIceCoreBeacons(extrema, coreStates) {
    clearGroup(this.coresGroup);

    const palette = {
      local_max: 0xfbbf24, // Gold: Local Max (CORE-α)
      local_min: 0x22d3ee, // Cyan: Local Min (CORE-β)
      saddle: 0xe879f9     // Magenta: Saddle (CORE-γ)
    };

    extrema.forEach((site) => {
      const st = coreStates?.[site.id]?.status || 'untapped';
      const delivered = st === 'delivered';
      const extracted = st === 'extracted' || st === 'in_transit';
      const color = delivered ? 0x10b981 : extracted ? 0x38bdf8 : palette[site.type];
      const g = new THREE.Group();

      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(delivered ? 0.8 : 1.25, 0),
        new THREE.MeshBasicMaterial({ color, wireframe: delivered })
      );
      crystal.scale.set(0.8, 1.8, 0.8);
      crystal.position.y = 2.3;
      g.add(crystal);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 10, 10),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: delivered ? 0.16 : 0.45 })
      );
      shaft.position.y = -3.2;
      g.add(shaft);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 2.75, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.82 })
      );
      halo.position.y = 0.22;
      g.add(halo);

      // Extra outer beacon ring if extracted & waiting for drone airlift!
      if (extracted) {
        const readyRing = new THREE.Mesh(
          new THREE.RingGeometry(3.2, 3.65, 32).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        readyRing.position.y = 0.35;
        g.add(readyRing);
      }

      g.position.copy(mathToThree(site.x, site.y, site.z));
      g.userData = { coreSite: site };
      this.coresGroup.add(g);
    });
  }

  _rebuildGradientArrows(state) {
    clearGroup(this.gradientGroup);
    for (let x = -24; x <= 24; x += 8) {
      for (let y = -24; y <= 24; y += 8) {
        if (!isInsideIcebergDomain(x, y, state)) continue;
        const d = deckDerivatives(x, y, state.meltScale);
        if (d.gradMag < 0.025) continue;
        const p0 = mathToThree(x, y, d.z + 0.35);
        const stepLen = Math.min(4.2, 1.6 + d.gradMag * 6.5);
        const p1 = mathToThree(
          x - (d.hx / d.gradMag) * stepLen,
          y - (d.hy / d.gradMag) * stepLen,
          d.z + 0.35
        );
        const dir = p1.clone().sub(p0).normalize();
        const col = d.gradMag > 0.38 ? 0xf97316 : 0x38bdf8;
        this.gradientGroup.add(new THREE.ArrowHelper(dir, p0, stepLen, col, 0.9, 0.5));
      }
    }
  }

  /**
   * Real Marching-Squares 3D Elevation Contour Rings h(x, y) = c across intact domain R
   */
  _rebuildContourRings(state) {
    clearGroup(this.contoursGroup);
    const levels = [3.5, 5.0, 6.5, 8.0, 9.5, 11.0];
    const levelColors = [0x38bdf8, 0x22d3ee, 0x34d399, 0xfacc15, 0xfb923c, 0xf87171];
    const GN = 34;
    const L = 36;
    const step = (2 * L) / GN;

    const H = [];
    const IN = [];
    for (let i = 0; i <= GN; i++) {
      H[i] = new Float32Array(GN + 1);
      IN[i] = new Uint8Array(GN + 1);
      const x = -L + i * step;
      for (let j = 0; j <= GN; j++) {
        const y = -L + j * step;
        IN[i][j] = isInsideIcebergDomain(x, y, state) ? 1 : 0;
        H[i][j] = rawDeckHeight(x, y, state.meltScale);
      }
    }

    levels.forEach((lvl, idx) => {
      const segs = [];
      for (let i = 0; i < GN; i++) {
        const x0 = -L + i * step;
        const x1 = x0 + step;
        for (let j = 0; j < GN; j++) {
          if (!(IN[i][j] && IN[i + 1][j] && IN[i][j + 1] && IN[i + 1][j + 1])) continue;
          const y0 = -L + j * step;
          const y1 = y0 + step;
          const v00 = H[i][j] - lvl;
          const v10 = H[i + 1][j] - lvl;
          const v11 = H[i + 1][j + 1] - lvl;
          const v01 = H[i][j + 1] - lvl;

          const crossings = [];
          const interp = (a, b, ax, ay, bx, by) => {
            if ((a < 0 && b >= 0) || (b < 0 && a >= 0)) {
              const t = a / (a - b);
              crossings.push([ax + t * (bx - ax), ay + t * (by - ay)]);
            }
          };
          interp(v00, v10, x0, y0, x1, y0);
          interp(v10, v11, x1, y0, x1, y1);
          interp(v11, v01, x1, y1, x0, y1);
          interp(v01, v00, x0, y1, x0, y0);

          if (crossings.length >= 2) {
            const pA = mathToThree(crossings[0][0], crossings[0][1], lvl + 0.16);
            const pB = mathToThree(crossings[1][0], crossings[1][1], lvl + 0.16);
            segs.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z);
          }
        }
      }
      if (segs.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
        const mat = new THREE.LineBasicMaterial({ color: levelColors[idx], transparent: true, opacity: 0.9 });
        this.contoursGroup.add(new THREE.LineSegments(geo, mat));
      }
    });
  }

  /**
   * Visualizes the Exact Double-Integral Domain R (waterline clipped boundary ∂R + Cartesian grid cells)
   */
  _rebuildIntegralDomainOverlay(state) {
    clearGroup(this.integralDomainGroup);

    // 1. Clipped outer boundary ∂R at z = 0.28m
    const bPts = [];
    const NT = 96;
    for (let i = 0; i <= NT; i++) {
      const th = (i / NT) * Math.PI * 2;
      const r = effectiveBoundaryRadius(th, state);
      bPts.push(mathToThree(r * Math.cos(th), r * Math.sin(th), 0.35));
    }
    const bGeo = new THREE.BufferGeometry().setFromPoints(bPts);
    const bLine = new THREE.Line(bGeo, new THREE.LineBasicMaterial({ color: 0x22d3ee }));
    this.integralDomainGroup.add(bLine);

    // 2. Quadrature cell grid projected cleanly onto waterline z = 0.25m
    const N = 22;
    const L = 36;
    const step = (2 * L) / N;
    const segs = [];
    for (let i = 0; i < N; i++) {
      const x = -L + (i + 0.5) * step;
      for (let j = 0; j < N; j++) {
        const y = -L + (j + 0.5) * step;
        if (!isInsideIcebergDomain(x, y, state)) continue;
        const h = rawDeckHeight(x, y, state.meltScale) + 0.12;
        const hs = step * 0.46;
        const p1 = mathToThree(x - hs, y - hs, h);
        const p2 = mathToThree(x + hs, y - hs, h);
        const p3 = mathToThree(x + hs, y + hs, h);
        const p4 = mathToThree(x - hs, y + hs, h);
        segs.push(
          p1.x, p1.y, p1.z, p2.x, p2.y, p2.z,
          p2.x, p2.y, p2.z, p3.x, p3.y, p3.z,
          p3.x, p3.y, p3.z, p4.x, p4.y, p4.z,
          p4.x, p4.y, p4.z, p1.x, p1.y, p1.z
        );
      }
    }
    if (segs.length > 0) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(segs, 3));
      const lines = new THREE.LineSegments(
        geo,
        new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
      );
      this.integralDomainGroup.add(lines);
    }
  }

  /**
   * Visualizes the TRUE Non-Overlapping Clipped Cryo-Shield Union Area R ∩ (⋃ D_i) + Shelter Optimum Marker
   */
  _rebuildCryoUnionOverlay(state, placedModules = [], balance = null) {
    clearGroup(this.cryoUnionGroup);
    const cryoMods = placedModules.filter((m) => m.type === 'cryo');

    if (cryoMods.length > 0) {
      const N = 34;
      const L = 36;
      const step = (2 * L) / N;
      const hs = step * 0.5;
      const verts = [];

      for (let i = 0; i < N; i++) {
        const x = -L + (i + 0.5) * step;
        for (let j = 0; j < N; j++) {
          const y = -L + (j + 0.5) * step;
          if (!isInsideIcebergDomain(x, y, state)) continue;
          let covered = false;
          for (const m of cryoMods) {
            if (Math.hypot(x - m.x, y - m.y) <= CRYO_RADIUS_M) {
              covered = true;
              break;
            }
          }
          if (!covered) continue;
          const z = rawDeckHeight(x, y, state.meltScale) + 0.24;
          const a = mathToThree(x - hs, y - hs, z);
          const b = mathToThree(x + hs, y - hs, z);
          const c = mathToThree(x + hs, y + hs, z);
          const d = mathToThree(x - hs, y + hs, z);
          verts.push(
            a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
            a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z
          );
        }
      }

      if (verts.length > 0) {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        const mat = new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false
        });
        this.cryoUnionGroup.add(new THREE.Mesh(geo, mat));
      }
    }

    // Shelter Global Minimum Marker (App #23)
    if (balance && balance.bestShelterPoint) {
      const sp = balance.bestShelterPoint;
      const marker = new THREE.Mesh(
        new THREE.OctahedronGeometry(1.1, 0),
        new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true })
      );
      marker.position.copy(mathToThree(sp.x, sp.y, sp.z + 1.8));
      this.cryoUnionGroup.add(marker);
    }
  }

  /**
   * Rebuilds placed 3D Outpost Modules on the glacial deck (with clean GPU resource disposal)
   */
  syncModules(placedModules, state, activeDrillTargetId = null, balance = null) {
    clearGroup(this.modulesGroup);

    placedModules.forEach((mod) => {
      const z = rawDeckHeight(mod.x, mod.y, state.meltScale);
      const root = new THREE.Group();
      root.position.copy(mathToThree(mod.x, mod.y, z));
      root.userData = { moduleId: mod.id };

      if (mod.type === 'drill') {
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(2.3, 2.6, 1.0, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
        );
        base.position.y = 0.5;
        const tower = new THREE.Mesh(
          new THREE.ConeGeometry(1.7, 6.2, 4),
          new THREE.MeshStandardMaterial({ color: 0xf97316, flatShading: true })
        );
        tower.position.y = 3.8;
        const laser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 16, 10),
          new THREE.MeshBasicMaterial({
            color: activeDrillTargetId ? 0xfbbf24 : 0x38bdf8,
            transparent: true,
            opacity: activeDrillTargetId ? 0.92 : 0.42
          })
        );
        laser.position.y = -4.5;
        root.add(base, tower, laser);
      } else if (mod.type === 'ballast') {
        const mat = new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.35, roughness: 0.35 });
        const pad = new THREE.Mesh(
          new THREE.BoxGeometry(4.2, 0.7, 2.8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b })
        );
        pad.position.y = 0.35;
        const t1 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.0, 16), mat);
        t1.position.set(-1.05, 1.85, 0);
        const t2 = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.0, 16), mat);
        t2.position.set(1.05, 1.85, 0);
        root.add(pad, t1, t2);
      } else if (mod.type === 'cryo') {
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 1.3, 4.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.45 })
        );
        spire.position.y = 2.25;
        const frostSector = new THREE.Mesh(
          new THREE.RingGeometry(CRYO_RADIUS_M - 0.5, CRYO_RADIUS_M, 40).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
        );
        frostSector.position.y = 0.28;
        root.add(spire, frostSector);
      } else if (mod.type === 'helipad') {
        const platform = new THREE.Mesh(
          new THREE.CylinderGeometry(3.0, 3.3, 0.8, 8),
          new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 })
        );
        platform.position.y = 0.4;
        const hRing = new THREE.Mesh(
          new THREE.RingGeometry(1.9, 2.3, 24).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide })
        );
        hRing.position.y = 0.84;
        root.add(platform, hRing);
      }

      this.modulesGroup.add(root);
    });

    if (this.layers.cryoCoverage) {
      this._rebuildCryoUnionOverlay(state, placedModules, balance);
    }
  }

  /**
   * Snapshot previous G right before placing/moving a Ballast Tank so player visually sees the shift!
   */
  recordPrevCenterOfMass(G) {
    this.prevG = G ? { ...G } : null;
  }

  /**
   * Updates G, B, G_prev delta, Stability Ring, Gravity F_g, Buoyancy F_B & Torque τ vectors
   */
  updateBalanceVisuals(balance) {
    this.lastBalance = balance;

    const posG = mathToThree(balance.G.x, balance.G.y, balance.G.z);
    const posB = mathToThree(balance.B.x, balance.B.y, balance.B.z);
    const ringY = 0.35;
    const posRingCenter = mathToThree(balance.B.x, balance.B.y, ringY);
    const posGProj = mathToThree(balance.G.x, balance.G.y, ringY);

    this.gSphere.position.copy(posG);
    this.bSphere.position.copy(posB);
    this.gProjDot.position.copy(posGProj);
    this.stabilityRing.position.copy(posRingCenter);

    if (this.prevG) {
      const posPrev = mathToThree(this.prevG.x, this.prevG.y, this.prevG.z);
      const shift = posG.clone().sub(posPrev);
      if (shift.length() > 0.15) {
        this.gPrevGhost.visible = true;
        this.gPrevGhost.position.copy(posPrev);
        this.gShiftArrow.visible = true;
        this.gShiftArrow.position.copy(posPrev);
        this.gShiftArrow.setDirection(shift.clone().normalize());
        this.gShiftArrow.setLength(shift.length(), Math.min(1.1, shift.length() * 0.4), 0.55);
      } else {
        this.gPrevGhost.visible = false;
        this.gShiftArrow.visible = false;
      }
    } else {
      this.gPrevGhost.visible = false;
      this.gShiftArrow.visible = false;
    }

    if (balance.stabilityRatio > 0.48) {
      this.stabilityRingMat.color.setHex(0x10b981);
    } else if (balance.stabilityRatio > 0.22) {
      this.stabilityRingMat.color.setHex(0xf59e0b);
    } else {
      this.stabilityRingMat.color.setHex(0xef4444);
    }

    this.plumbLine.geometry.dispose();
    this.plumbLine.geometry = new THREE.BufferGeometry().setFromPoints([posG, posGProj]);
    this.plumbLine.computeLineDistances();

    // Forces & Torque vectors
    const fScale = Math.max(7, Math.min(16, balance.gravityForceMN * 0.015));
    const bScale = Math.max(7, Math.min(16, balance.buoyancyForceMN * 0.015));
    this.gravityArrow.position.copy(posG);
    this.gravityArrow.setDirection(new THREE.Vector3(0, -1, 0));
    this.gravityArrow.setLength(fScale, 1.8, 0.95);

    this.buoyancyArrow.position.copy(posB);
    this.buoyancyArrow.setDirection(new THREE.Vector3(0, 1, 0));
    this.buoyancyArrow.setLength(bScale, 1.8, 0.95);

    const tVec = mathToThree(balance.torque.x, balance.torque.y, balance.torque.z);
    const tLen = tVec.length();
    if (tLen > 5) {
      this.torqueArrow.visible = true;
      this.torqueArrow.position.copy(posG);
      this.torqueArrow.setDirection(tVec.normalize());
      this.torqueArrow.setLength(Math.min(14, 3.5 + tLen * 0.0028), 1.6, 0.88);
    } else {
      this.torqueArrow.visible = false;
    }
  }

  /**
   * Updates 3D Drone Parametric Trajectory r(τ), Control Points, Curvature Color Ribbon & Danger Highlights
   */
  updateDroneTrajectory(droneData) {
    this.lastDroneData = droneData;
    const pos = [];
    const col = [];
    const showCurv = this.layers.droneCurvatureDanger || !droneData.safeFlight;

    for (const pt of droneData.points) {
      const p = mathToThree(pt.r.x, pt.r.y, pt.r.z);
      pos.push(p.x, p.y, p.z);
      let c;
      if (pt.isDanger) {
        c = new THREE.Color(0xef4444); // Bright Red for collision / curvature / G-load danger
      } else if (showCurv) {
        const kNorm = Math.min(1, pt.kappa / 0.07);
        c = new THREE.Color().lerpColors(new THREE.Color(0x22d3ee), new THREE.Color(0xf97316), kNorm);
      } else {
        c = new THREE.Color(0x38bdf8);
      }
      col.push(c.r, c.g, c.b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.trajectoryLine.geometry.dispose();
    this.trajectoryLine.geometry = geo;

    // Control points P1, P2 markers + dashed control hull
    clearGroup(this.droneControlGroup);
    if (showCurv) {
      const p0 = mathToThree(droneData.P0.x, droneData.P0.y, droneData.P0.z);
      const p1 = mathToThree(droneData.P1.x, droneData.P1.y, droneData.P1.z);
      const p2 = mathToThree(droneData.P2.x, droneData.P2.y, droneData.P2.z);
      const p3 = mathToThree(droneData.P3.x, droneData.P3.y, droneData.P3.z);

      const ctrlLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([p0, p1, p2, p3]),
        new THREE.LineDashedMaterial({ color: 0x94a3b8, dashSize: 1.5, gapSize: 1.2 })
      );
      ctrlLine.computeLineDistances();
      this.droneControlGroup.add(ctrlLine);

      [p1, p2].forEach((pt) => {
        const m = new THREE.Mesh(
          new THREE.SphereGeometry(0.95, 12, 12),
          new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
        );
        m.position.copy(pt);
        this.droneControlGroup.add(m);
      });
    }

    // Danger spheres, clearance drop-lines, and equal-time speed ticks
    clearGroup(this.droneDangerGroup);
    if (showCurv) {
      // Equal-time speed ticks (every 10% of flight time T)
      for (let i = 8; i < droneData.points.length - 4; i += 8) {
        const pt = droneData.points[i];
        const p = mathToThree(pt.r.x, pt.r.y, pt.r.z);
        const tickColor = pt.isDanger ? 0xef4444 : 0x67e8f9;
        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(pt.isDanger ? 0.9 : 0.45, 10, 10),
          new THREE.MeshBasicMaterial({ color: tickColor })
        );
        dot.position.copy(p);
        this.droneDangerGroup.add(dot);
      }

      // Highlight worst terrain/building violation point with red beacon & vertical drop line
      if (droneData.worstTerrainSample && droneData.minTerrainClearance < 2.2) {
        const ws = droneData.worstTerrainSample;
        const pTop = mathToThree(ws.r.x, ws.r.y, ws.r.z);
        const pSurf = mathToThree(ws.r.x, ws.r.y, ws.surfZ);
        const warnRing = new THREE.Mesh(
          new THREE.SphereGeometry(1.5, 14, 14),
          new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true })
        );
        warnRing.position.copy(pTop);
        const dropLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([pTop, pSurf]),
          new THREE.LineBasicMaterial({ color: 0xef4444 })
        );
        this.droneDangerGroup.add(warnRing, dropLine);
      }
    }

    this.droneDangerGroup.visible = this.layers.droneCurvatureDanger || !droneData.safeFlight;
  }

  launchDroneAnimation(carryingCore = false, onComplete = null, speedMultiplier = 1.0) {
    if (!this.lastDroneData) return;
    this.droneAnim.active = true;
    this.droneAnim.t = 0;
    this.droneAnim.carryingCore = carryingCore;
    this.droneAnim.points = this.lastDroneData.points;
    this.droneAnim.speedMultiplier = speedMultiplier;
    this.droneAnim.onComplete = onComplete;
    this.dronePayload.visible = carryingCore;
    this.droneMesh.visible = true;
  }

  spawnCalvingChunkEffect(fractureAngle) {
    const dist = 26;
    const cx = Math.cos(fractureAngle) * dist;
    const cy = Math.sin(fractureAngle) * dist;

    const chunkGroup = new THREE.Group();
    const topChunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(6.8, 0),
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, flatShading: true, roughness: 0.3 })
    );
    topChunk.scale.set(1.1, 0.7, 1.7);
    topChunk.position.y = 2.0;

    const subChunk = new THREE.Mesh(
      new THREE.DodecahedronGeometry(8.5, 0),
      new THREE.MeshPhongMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.72, flatShading: true })
    );
    subChunk.scale.set(1.0, 1.9, 1.6);
    subChunk.position.y = -7.0;

    const flash = new THREE.PointLight(0x38bdf8, 6.0, 32);
    flash.position.y = 2;

    chunkGroup.add(topChunk, subChunk, flash);
    chunkGroup.position.copy(mathToThree(cx, cy, 0));
    chunkGroup.rotation.y = -fractureAngle;

    this.scene.add(chunkGroup);
    this.calvedChunks.push({
      mesh: chunkGroup,
      flash,
      outDir: mathToThree(Math.cos(fractureAngle), Math.sin(fractureAngle), 0),
      age: 0
    });
  }

  setStormVisuals(active, windShiftRad = 0) {
    this.stormActive = active;
    this.windFieldGroup.visible = active || this.layers.gradientField;
    this.auroraMat.opacity = active ? 0.78 : 0.36;
    this._rebuildWindField(active ? 2.0 : 1.0, windShiftRad);
  }

  setPinnedSite(site) {
    this.pinnedSite = site;
    if (site) {
      this._updateProbeVisual(site.x0, site.y0, true);
    } else if (!this.layers.tangentPlane) {
      this.probeGroup.visible = false;
    }
  }

  getCurrentTilt() {
    return { pitch: this.currentPitch, roll: this.currentRoll };
  }

  _bindInteractions() {
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const updatePointer = (e) => {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    this.renderer.domElement.addEventListener('pointermove', (e) => {
      updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const hits = this.raycaster.intersectObject(this.deckMesh, false);
      if (hits.length > 0) {
        const localPt = this.icebergPivot.worldToLocal(hits[0].point.clone());
        const mPt = threeToMath(localPt);
        if (mPt.z > 0.45) {
          this._updateProbeVisual(mPt.x, mPt.y, false);
          this.callbacks.onHoverSurface?.(mPt.x, mPt.y);
          return;
        }
      }
      if (this.pinnedSite) {
        this._updateProbeVisual(this.pinnedSite.x0, this.pinnedSite.y0, true);
      } else {
        this.probeGroup.visible = false;
      }
      this.callbacks.onHoverSurface?.(null, null);
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 9) return;
      updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      const modHits = this.raycaster.intersectObjects(this.modulesGroup.children, true);
      if (modHits.length > 0) {
        let obj = modHits[0].object;
        while (obj && !obj.userData?.moduleId) obj = obj.parent;
        if (obj?.userData?.moduleId) {
          const handled = this.callbacks.onClickModule?.(obj.userData.moduleId);
          if (handled) return;
        }
      }

      const deckHits = this.raycaster.intersectObject(this.deckMesh, false);
      if (deckHits.length > 0) {
        const localPt = this.icebergPivot.worldToLocal(deckHits[0].point.clone());
        const mPt = threeToMath(localPt);
        if (mPt.z > 0.45) {
          this.callbacks.onClickSurface?.(mPt.x, mPt.y);
        }
      }
    });
  }

  _updateProbeVisual(x, y, forceTangent = false) {
    const meltScale = this.callbacks.getMeltScale ? this.callbacks.getMeltScale() : 1.0;
    const d = deckDerivatives(x, y, meltScale);
    const p = mathToThree(x, y, d.z + 0.14);

    this.probeGroup.visible = true;
    this.probeRing.position.copy(p);
    this.tangentQuad.position.copy(p);

    const nThree = mathToThree(d.normal.x, d.normal.y, d.normal.z).normalize();
    this.tangentQuad.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nThree);
    this.normalArrow.position.copy(p);
    this.normalArrow.setDirection(nThree);

    const showTP = this.layers.tangentPlane || forceTangent;
    this.tangentQuad.visible = showTP;
    this.normalArrow.visible = showTP;
  }

  resetTilt() {
    this.currentPitch = 0;
    this.currentRoll = 0;
    this.velPitch = 0;
    this.velRoll = 0;
    this.capsizeAnimProgress = 0;
    this.prevG = null;
    this.pinnedSite = null;
    this.gPrevGhost.visible = false;
    this.gShiftArrow.visible = false;
    this.icebergPivot.position.y = 0;
    this.icebergPivot.rotation.set(0, 0, 0);
    // Clean up any active calved chunks & drone animation
    while (this.calvedChunks.length > 0) {
      const c = this.calvedChunks.pop();
      this.scene.remove(c.mesh);
      disposeObject3D(c.mesh);
    }
    this.droneAnim.active = false;
    this.droneAnim.onComplete = null;
    this.droneMesh.visible = false;
  }

  tick() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // Measure live FPS over 500ms windows
    this._fpsFrames += 1;
    const now = performance.now();
    if (now - this._fpsLastTime >= 500) {
      this.measuredFps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLastTime));
      this._fpsFrames = 0;
      this._fpsLastTime = now;
    }

    // 1. Ocean wave animation
    const seaPos = this.seaGeo.attributes.position;
    for (let i = 0; i < seaPos.count; i++) {
      const vx = seaPos.getX(i);
      const vz = seaPos.getZ(i);
      seaPos.setY(i, 0.22 * Math.sin(vx * 0.09 + elapsed * 1.4) + 0.16 * Math.cos(vz * 0.08 + elapsed * 1.1));
    }
    seaPos.needsUpdate = true;

    // 2. Aurora curtains
    const aurPos = this.auroraGeo.attributes.position;
    const stormBoost = this.stormActive ? 2.1 : 1.0;
    for (let i = 0; i < aurPos.count; i++) {
      const ax = aurPos.getX(i);
      const ay = aurPos.getY(i);
      aurPos.setZ(
        i,
        6.2 * stormBoost * Math.sin(ax * 0.045 + elapsed * 0.9) + 2.4 * Math.cos(ay * 0.12 + elapsed * 1.4)
      );
    }
    aurPos.needsUpdate = true;

    // 3. Snowfall
    const sPos = this.snowPoints.geometry.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      let sy = sPos.getY(i) - dt * (this.stormActive ? 8.5 : 3.5);
      let sx = sPos.getX(i) + dt * (this.stormActive ? 9.0 : 1.8);
      if (sy < -4) sy = 50;
      if (sx > 80) sx = -80;
      sPos.setY(i, sy);
      sPos.setX(i, sx);
    }
    sPos.needsUpdate = true;

    // 4. Inertia-scaled Simplified Rotational Response (ω² ~ K_restore / I)
    if (this.lastBalance) {
      if (this.lastBalance.isCapsized) {
        this.capsizeAnimProgress = Math.min(1, this.capsizeAnimProgress + dt * 0.55);
        const flipAngle = this.capsizeAnimProgress * Math.PI * 0.92;
        const dirSignX = this.lastBalance.dyGB >= 0 ? -1 : 1;
        const dirSignZ = this.lastBalance.dxGB >= 0 ? -1 : 1;
        this.icebergPivot.rotation.x = THREE.MathUtils.lerp(this.currentPitch, dirSignX * flipAngle * 0.7, 0.12);
        this.icebergPivot.rotation.z = THREE.MathUtils.lerp(this.currentRoll, dirSignZ * flipAngle, 0.12);
        this.icebergPivot.position.y = -this.capsizeAnimProgress * 3.5;
      } else if (this.lastBalance.isSunk) {
        this.icebergPivot.position.y = THREE.MathUtils.lerp(this.icebergPivot.position.y, -14, dt * 1.2);
      } else {
        const targetRollZ = this.lastBalance.targetRoll + 0.01 * Math.sin(elapsed * 1.3);
        const targetPitchX = -this.lastBalance.targetPitch + 0.009 * Math.cos(elapsed * 1.05);

        const kRoll = Math.min(26, Math.max(8, (this.lastBalance.omegaRoll || 3.5) ** 2));
        const kPitch = Math.min(26, Math.max(8, (this.lastBalance.omegaPitch || 3.5) ** 2));
        const cDamp = 5.4;

        this.velRoll += ((targetRollZ - this.currentRoll) * kRoll - this.velRoll * cDamp) * dt;
        this.velPitch += ((targetPitchX - this.currentPitch) * kPitch - this.velPitch * cDamp) * dt;
        this.currentRoll += this.velRoll * dt;
        this.currentPitch += this.velPitch * dt;

        this.icebergPivot.rotation.z = this.currentRoll;
        this.icebergPivot.rotation.x = this.currentPitch;
        this.icebergPivot.position.y = 0.22 * Math.sin(elapsed * 1.15);
      }
    }

    // Rotate beacons gently
    this.coresGroup.children.forEach((g, idx) => {
      if (g.children[0]) g.children[0].rotation.y = elapsed * 1.5 + idx;
    });

    // 5. Supply vessel gentle ocean bob
    if (this.supplyVessel) {
      this.supplyVessel.position.y = 0.22 * Math.sin(elapsed * 1.5 + 1.2);
      this.supplyVessel.rotation.z = 0.03 * Math.cos(elapsed * 1.2);
    }

    // 6. Animate 3D Drone along r_phys(τ) and invoke completion callback upon arrival!
    if (this.droneAnim.active && this.droneAnim.points.length > 1) {
      this.droneAnim.t += dt * 0.42 * this.droneAnim.speedMultiplier;
      if (this.droneAnim.t >= 1) {
        const cb = this.droneAnim.onComplete;
        this.droneAnim.active = false;
        this.droneAnim.onComplete = null;
        this.droneMesh.visible = false;
        if (typeof cb === 'function') cb();
      } else {
        const paramS = this.droneAnim.carryingCore ? 1 - this.droneAnim.t : this.droneAnim.t;
        const idx = Math.min(
          this.droneAnim.points.length - 1,
          Math.floor(paramS * (this.droneAnim.points.length - 1))
        );
        const sample = this.droneAnim.points[idx];
        this.droneMesh.position.copy(mathToThree(sample.r.x, sample.r.y, sample.r.z));
        this.droneMesh.rotation.y = elapsed * 3.2;
      }
    }

    // 7. Calved chunks sinking + GPU disposal on cleanup
    for (let i = this.calvedChunks.length - 1; i >= 0; i--) {
      const c = this.calvedChunks[i];
      c.age += dt;
      c.mesh.position.addScaledVector(c.outDir, dt * 3.8);
      c.mesh.position.y -= dt * (c.age * 2.4);
      c.mesh.rotation.z += dt * 0.45;
      c.flash.intensity = Math.max(0, 6.0 - c.age * 4.5);
      if (c.age > 4.5) {
        this.scene.remove(c.mesh);
        disposeObject3D(c.mesh);
        this.calvedChunks.splice(i, 1);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
