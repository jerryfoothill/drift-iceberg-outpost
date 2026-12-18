/**
 * Three.js Interactive 3D Polar Simulation Viewport
 *
 * Renders:
 *   - Dual-layer procedural 3D iceberg (glacial surface z = h(x,y) + 90% submerged glowing abyssal keel z = -k(x,y))
 *   - Internal moraine rock density pocket ρ(x,y,z), Red Center of Mass G, Cyan Center of Buoyancy B, Torque Vector τ, and 5.4m Stability Ring
 *   - Subsurface X-Ray ocean transparency slider (0%–100%)
 *   - 3 Hessian Extrema Ice-Core Beacons (Local Max CORE-α, Local Min CORE-β, Saddle CORE-γ)
 *   - Click-to-place 3D Outpost Modules + live Surface Calculus Hover Probe with translucent Tangent Plane Quad L(x,y)
 *   - Shimmering 3D Aurora Borealis ribbons + 3D Wind Vector Field + Parametric Supply Drone Trajectory r(t) color-coded by Curvature κ(t)
 *   - Dramatic Parabolic Calving Fracture & Sinking Ice Slab physics
 *   - Math X-Ray 3D Overlay (Coordinate Axes, Elevation Contours, Surface Normals, −∇h Runoff Vectors)
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CRITICAL_OFFSET_M,
  SUPPLY_SHIP_POS,
  rawDeckHeight,
  deckDerivatives,
  polarBoundaryRadius,
  keelDepth,
  auroraWindVector
} from './mathEngine.js';

// Right-handed mapping: Math (x East, y North, z Up) -> Three.js (X Right, Y Up, -Z North)
export function mathToThree(x, y, z) {
  return new THREE.Vector3(x, z, -y);
}

export function threeToMath(vec3) {
  return { x: vec3.x, y: -vec3.z, z: vec3.y };
}

export class PolarScene3D {
  constructor(container, callbacks) {
    this.container = container;
    this.callbacks = callbacks; // { onHoverSurface, onClickSurface, onClickModule }
    this.clock = new THREE.Clock();

    this.subsurfaceXray = 0.35; // 0 = opaque sea, 1 = crystal clear abyssal X-ray
    this.mathXray = false;
    this.stormActive = false;

    this.currentPitch = 0;
    this.currentRoll = 0;
    this.velPitch = 0;
    this.velRoll = 0;
    this.capsizeAnimProgress = 0;

    // Active animations
    this.droneAnim = { active: false, t: 0, carryingCore: false, points: [] };
    this.calvedChunks = [];

    this._initEngine();
    this._buildEnvironment();
    this._buildSupplyVessel();
    this._buildIcebergHierarchy();
    this._buildHoverProbe();
    this._buildDroneSystem();
    this._bindInteractions();
  }

  _initEngine() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 600;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040d1a);
    this.scene.fog = new THREE.FogExp2(0x051324, 0.0042);

    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 450);
    this.camera.position.set(68, 34, 74);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, -7.5, 0);
    this.controls.minDistance = 28;
    this.controls.maxDistance = 185;
    this.controls.maxPolarAngle = Math.PI * 0.66; // Allow underwater abyssal camera angle!

    // Resize observer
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
    // Polar twilight lighting
    const hemi = new THREE.HemisphereLight(0xbbe6ff, 0x06233f, 0.95);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1dc, 1.45);
    sun.position.set(-65, 58, 45);
    this.scene.add(sun);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.75);
    rimLight.position.set(60, 22, -55);
    this.scene.add(rimLight);

    // Abyssal underwater upward bioluminescent scatter light
    this.abyssLight = new THREE.PointLight(0x06b6d4, 2.8, 120);
    this.abyssLight.position.set(0, -28, 0);
    this.scene.add(this.abyssLight);

    // Ocean Water Surface Mesh (with dynamic X-Ray transparency)
    const seaGeo = new THREE.PlaneGeometry(340, 340, 56, 56);
    seaGeo.rotateX(-Math.PI / 2);
    this.seaGeo = seaGeo;
    this.seaBaseY = new Float32Array(seaGeo.attributes.position.count);

    this.seaMat = new THREE.MeshPhysicalMaterial({
      color: 0x073152,
      emissive: 0x03182b,
      roughness: 0.18,
      metalness: 0.12,
      transmission: 0.0,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.seaMesh = new THREE.Mesh(seaGeo, this.seaMat);
    this.scene.add(this.seaMesh);

    // Subtle ocean coordinate horizon ring
    const horizonGrid = new THREE.PolarGridHelper(95, 12, 6, 64, 0x0e4a6f, 0x082a42);
    horizonGrid.position.y = -0.08;
    this.scene.add(horizonGrid);

    // 3D Shimmering Aurora Borealis Ribbon Curtains in the northern sky
    const auroraGeo = new THREE.PlaneGeometry(190, 34, 72, 8);
    const colors = [];
    const pos = auroraGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vNorm = (pos.getY(i) + 17) / 34; // 0 bottom -> 1 top
      const c = new THREE.Color();
      c.setHSL(0.46 + 0.18 * vNorm, 0.92, 0.45 * (1 - Math.abs(vNorm - 0.35)));
      colors.push(c.r, c.g, c.b);
    }
    auroraGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.auroraGeo = auroraGeo;
    this.auroraMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.auroraMesh = new THREE.Mesh(auroraGeo, this.auroraMat);
    this.auroraMesh.position.set(0, 44, -95);
    this.scene.add(this.auroraMesh);

    // Drifting polar snow particles
    const snowCount = 320;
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
      size: 0.55,
      transparent: true,
      opacity: 0.55
    });
    this.snowPoints = new THREE.Points(snowGeo, snowMat);
    this.scene.add(this.snowPoints);
  }

  _buildSupplyVessel() {
    // Distant Polar Research Icebreaker Ship at SUPPLY_SHIP_POS
    const ship = new THREE.Group();
    const hullGeo = new THREE.BoxGeometry(11, 3.2, 4.4);
    const hullMat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.45 });
    const hull = new THREE.Mesh(hullGeo, hullMat);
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

    const p = mathToThree(SUPPLY_SHIP_POS.x, SUPPLY_SHIP_POS.y, 0);
    ship.position.copy(p);
    ship.rotation.y = -0.65;
    this.supplyVessel = ship;
    this.scene.add(ship);
  }

  _buildIcebergHierarchy() {
    this.icebergPivot = new THREE.Group();
    this.scene.add(this.icebergPivot);

    // 1. Above-water glacial deck mesh (raycast target for hover probe & building deployment)
    this.deckMat = new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      roughness: 0.25,
      metalness: 0.05,
      clearcoat: 0.35,
      flatShading: true,
      transparent: true,
      opacity: 0.96
    });
    this.deckMesh = new THREE.Mesh(new THREE.BufferGeometry(), this.deckMat);
    this.icebergPivot.add(this.deckMesh);

    // 2. Submerged 90% Abyssal Glacial Keel mesh (translucent sapphire ice)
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

    // 3. Embedded Moraine Basalt Rock Inclusion at (-11, 7, -15) visualizing varying ρ(x,y,z)!
    this.moraineGroup = new THREE.Group();
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x78350f,
      emissive: 0x451a03,
      roughness: 0.85,
      flatShading: true
    });
    const rockMain = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 0), rockMat);
    rockMain.position.copy(mathToThree(-11, 7, -15));
    const rockSub = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 0), rockMat);
    rockSub.position.copy(mathToThree(-7.8, 9.2, -12.5));
    this.moraineGroup.add(rockMain, rockSub);
    this.icebergPivot.add(this.moraineGroup);

    // 4. Center of Mass G (Red) & Center of Buoyancy B (Cyan) + Stability Envelope Ring + Torque Vector
    this.balanceGroup = new THREE.Group();
    this.icebergPivot.add(this.balanceGroup);

    this.gSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0xef4444, depthTest: false })
    );
    this.gSphere.renderOrder = 10;

    this.bSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.35, 20, 20),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, depthTest: false })
    );
    this.bSphere.renderOrder = 10;

    // Projected G dot on waterline stability ring
    this.gProjDot = new THREE.Mesh(
      new THREE.SphereGeometry(0.85, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xf87171, depthTest: false })
    );
    this.gProjDot.renderOrder = 11;

    // Stability ring of radius CRITICAL_OFFSET_M = 5.4m around B_xy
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

    // Plumb line connecting G to projected G on stability ring
    this.plumbLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: 0xf87171, dashSize: 0.9, gapSize: 0.5, depthTest: false })
    );
    this.plumbLine.renderOrder = 9;

    // Torque vector arrow τ = (r_G - r_B) × F_g
    this.torqueArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      6,
      0xfbbf24,
      1.6,
      0.9
    );

    this.balanceGroup.add(
      this.gSphere,
      this.bSphere,
      this.gProjDot,
      this.stabilityRing,
      this.plumbLine,
      this.torqueArrow
    );

    // 5. 3 Ancient Ice-Core Extrema Beacons Group
    this.coresGroup = new THREE.Group();
    this.icebergPivot.add(this.coresGroup);

    // 6. Deployed Outpost Modules Group
    this.modulesGroup = new THREE.Group();
    this.icebergPivot.add(this.modulesGroup);

    // 7. Math X-Ray 3D Overlay Group (Axes, Contours, −∇h Arrows, Wind Vectors)
    this.xrayGroup = new THREE.Group();
    this.xrayGroup.visible = false;
    this.icebergPivot.add(this.xrayGroup);
    this._buildStaticXrayHelpers();
  }

  _buildStaticXrayHelpers() {
    // 3D Coordinate Axes (-42m .. +42m)
    const xArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0.4, 0), 42, 0xf87171, 2.2, 1.1);
    const yArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0.4, 0), 42, 0x4ade80, 2.2, 1.1);
    const zArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -32, 0), 54, 0x60a5fa, 2.2, 1.1);
    this.xrayGroup.add(xArrow, yArrow, zArrow);

    this.contourGroup = new THREE.Group();
    this.xrayGroup.add(this.contourGroup);

    // 3D Aurora Wind Field arrows in world space
    this.windFieldGroup = new THREE.Group();
    this.windFieldGroup.visible = false;
    this.scene.add(this.windFieldGroup);
    for (let x = -45; x <= 25; x += 22) {
      for (let y = -35; y <= 25; y += 20) {
        const z = 20;
        const w = auroraWindVector(x, y, z, 1.0);
        const dir = mathToThree(w.x, w.y, w.z).normalize();
        const arr = new THREE.ArrowHelper(dir, mathToThree(x, y, z), 5.5, 0xa855f7, 1.4, 0.7);
        this.windFieldGroup.add(arr);
      }
    }
  }

  _buildHoverProbe() {
    // Translucent Tangent Plane Quad L(x,y) = h(x0,y0) + h_x(x-x0) + h_y(y-y0) + Normal Arrow n
    this.probeGroup = new THREE.Group();
    this.probeGroup.visible = false;
    this.icebergPivot.add(this.probeGroup);

    const planeGeo = new THREE.PlaneGeometry(5.5, 5.5, 4, 4);
    const planeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    this.tangentQuad = new THREE.Mesh(planeGeo, planeMat);
    const wire = new THREE.LineSegments(
      new THREE.WireframeGeometry(planeGeo),
      new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.75 })
    );
    this.tangentQuad.add(wire);

    this.normalArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(),
      5.0,
      0xfbbf24,
      1.2,
      0.65
    );

    this.probeRing = new THREE.Mesh(
      new THREE.RingGeometry(1.9, 2.3, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee, side: THREE.DoubleSide })
    );

    this.probeGroup.add(this.tangentQuad, this.normalArrow, this.probeRing);
  }

  _buildDroneSystem() {
    // Curvature-colored 3D parametric trajectory ribbon r(t)
    this.trajectoryLine = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ vertexColors: true, linewidth: 2 })
    );
    this.scene.add(this.trajectoryLine);

    // 3D Quad-Rotor Supply Drone Mesh
    const drone = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x0ea5e9, emissiveIntensity: 0.35 })
    );
    body.scale.set(1.3, 0.55, 1.3);
    drone.add(body);

    const rotorGeo = new THREE.RingGeometry(0.45, 0.72, 16);
    rotorGeo.rotateX(-Math.PI / 2);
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

    // Glowing golden Ice-Core payload canister beneath drone
    this.dronePayload = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 1.2, 12),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
    );
    this.dronePayload.position.y = -0.95;
    drone.add(this.dronePayload);

    const droneLight = new THREE.PointLight(0x38bdf8, 2.2, 18);
    drone.add(droneLight);

    drone.visible = false;
    this.droneMesh = drone;
    this.scene.add(drone);
  }

  /**
   * Rebuilds procedural 3D Dual-Layer Iceberg Geometry whenever meltScale, asymmetry, or calving changes
   */
  rebuildIcebergGeometry(state, extrema, extractedIds) {
    const NR = 26;
    const NT = 64;

    // Max clipped radius at angle theta respecting parabolic calving fractures
    const effectiveMaxRadius = (theta) => {
      let rMax = polarBoundaryRadius(theta, state);
      const cx = Math.cos(theta);
      const sy = Math.sin(theta);
      for (const frac of state.calvingFractures) {
        const cosP = Math.cos(frac.angle);
        const sinP = Math.sin(frac.angle);
        // Binary search exact intersection along ray theta if ray crosses fracture
        const ux = rMax * cx * cosP + rMax * sy * sinP;
        const vx = -rMax * cx * sinP + rMax * sy * cosP;
        if (ux > frac.offset - frac.curvature * vx * vx) {
          let lo = 4;
          let hi = rMax;
          for (let k = 0; k < 12; k++) {
            const mid = 0.5 * (lo + hi);
            const u = mid * (cx * cosP + sy * sinP);
            const v = mid * (-cx * sinP + sy * cosP);
            if (u > frac.offset - frac.curvature * v * v) hi = mid;
            else lo = mid;
          }
          rMax = Math.min(rMax, lo);
        }
      }
      return Math.max(5.5, rMax);
    };

    // --- 1. Build Above-Water Deck + Cliff Skirt ---
    const deckPos = [];
    const deckCol = [];
    const deckIdx = [];

    for (let ir = 0; ir <= NR; ir++) {
      const s = ir / NR;
      for (let it = 0; it <= NT; it++) {
        const theta = (it / NT) * Math.PI * 2;
        const rEdge = effectiveMaxRadius(theta);
        const r = s * rEdge;
        const x = r * Math.cos(theta);
        const y = r * Math.sin(theta);
        // Subtle crystalline facet micro-relief away from smooth origin
        const facetNoise =
          ir > 1 && ir < NR
            ? 0.26 * Math.sin(5 * theta + ir * 0.9) * Math.cos(3 * theta - ir * 0.7)
            : 0;
        const z = ir === NR ? 0.12 : rawDeckHeight(x, y, state.meltScale) + facetNoise;

        const p = mathToThree(x, y, z);
        deckPos.push(p.x, p.y, p.z);

        // Vertex color: crisp snow white on peaks -> frosted glacial cyan in cryo-basin & rim
        const hNorm = Math.max(0, Math.min(1, (z - 1.5) / 10.5));
        const c = new THREE.Color().lerpColors(new THREE.Color(0x67e8f9), new THREE.Color(0xf8fafc), hNorm);
        if (ir >= NR - 1) c.lerp(new THREE.Color(0x38bdf8), 0.45);
        deckCol.push(c.r, c.g, c.b);
      }
    }

    const stride = NT + 1;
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

    // --- 2. Build 90%-Submerged Abyssal Glacial Keel ---
    const keelPos = [];
    const keelCol = [];
    const keelIdx = [];
    const NKR = 18;

    for (let ir = 0; ir <= NKR; ir++) {
      const s = ir / NKR;
      for (let it = 0; it <= NT; it++) {
        const theta = (it / NT) * Math.PI * 2;
        const rEdge = effectiveMaxRadius(theta);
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

    // --- 3. Update 3 Ancient Ice-Core Extrema Beacons ---
    this._rebuildIceCoreBeacons(extrema, extractedIds);

    // --- 4. Rebuild Math X-Ray Surface Gradient & Contour Vectors ---
    if (this.mathXray) {
      this._rebuildXraySurfaceVectors(state, effectiveMaxRadius);
    }
  }

  _rebuildIceCoreBeacons(extrema, extractedIds) {
    while (this.coresGroup.children.length) {
      this.coresGroup.remove(this.coresGroup.children[0]);
    }

    const palette = {
      local_max: 0xfbbf24, // Gold: Glacial Apex (Local Max)
      local_min: 0x22d3ee, // Cyan: Sheltered Cryo-Basin (Local Min)
      saddle: 0xe879f9     // Magenta: Bifurcation Ridge (Saddle Point)
    };

    extrema.forEach((site) => {
      const done = extractedIds.has(site.id);
      const color = done ? 0x10b981 : palette[site.type];
      const g = new THREE.Group();

      // Crystal core column extending down into the ice + glowing beacon above
      const crystal = new THREE.Mesh(
        new THREE.OctahedronGeometry(done ? 0.85 : 1.25, 0),
        new THREE.MeshBasicMaterial({ color, wireframe: done })
      );
      crystal.scale.set(0.8, 1.8, 0.8);
      crystal.position.y = 2.2;
      g.add(crystal);

      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 10, 10),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: done ? 0.18 : 0.45 })
      );
      shaft.position.y = -3.2;
      g.add(shaft);

      const halo = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 2.65, 32).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
      );
      halo.position.y = 0.22;
      g.add(halo);

      g.position.copy(mathToThree(site.x, site.y, site.z));
      g.userData = { coreSite: site };
      this.coresGroup.add(g);
    });
  }

  _rebuildXraySurfaceVectors(state, effectiveMaxRadius) {
    while (this.contourGroup.children.length) {
      this.contourGroup.remove(this.contourGroup.children[0]);
    }
    // Sample −∇h steepest runoff vectors across the deck
    for (let x = -22; x <= 22; x += 9) {
      for (let y = -22; y <= 22; y += 9) {
        const r = Math.hypot(x, y);
        if (r > effectiveMaxRadius(Math.atan2(y, x)) * 0.88) continue;
        const d = deckDerivatives(x, y, state.meltScale);
        if (d.gradMag < 0.02) continue;
        const p0 = mathToThree(x, y, d.z + 0.35);
        const p1 = mathToThree(x - (d.hx / d.gradMag) * 3.2, y - (d.hy / d.gradMag) * 3.2, d.z + 0.35);
        const dir = p1.clone().sub(p0).normalize();
        const arr = new THREE.ArrowHelper(dir, p0, 3.0, 0x38bdf8, 0.9, 0.5);
        this.contourGroup.add(arr);
      }
    }
  }

  /**
   * Rebuilds placed 3D Outpost Modules on the glacial deck
   */
  syncModules(placedModules, state, activeDrillTargetId = null) {
    while (this.modulesGroup.children.length) {
      this.modulesGroup.remove(this.modulesGroup.children[0]);
    }

    placedModules.forEach((mod) => {
      const z = rawDeckHeight(mod.x, mod.y, state.meltScale);
      const root = new THREE.Group();
      root.position.copy(mathToThree(mod.x, mod.y, z));
      root.userData = { moduleId: mod.id };

      if (mod.type === 'drill') {
        // Heavy 14.5 kt Deep Core Drill Derrick + Laser Bore
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(2.3, 2.6, 1.0, 8),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 })
        );
        base.position.y = 0.5;
        const tower = new THREE.Mesh(
          new THREE.ConeGeometry(1.7, 6.2, 4),
          new THREE.MeshStandardMaterial({ color: 0xf97316, wireframe: false, flatShading: true })
        );
        tower.position.y = 3.8;
        const laser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.22, 16, 10),
          new THREE.MeshBasicMaterial({
            color: activeDrillTargetId ? 0xfbbf24 : 0x38bdf8,
            transparent: true,
            opacity: activeDrillTargetId ? 0.92 : 0.45
          })
        );
        laser.position.y = -4.5;
        root.add(base, tower, laser);
      } else if (mod.type === 'ballast') {
        // Heavy 12.5 kt Twin Cryo-Ballast Counterweight Tanks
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
        // Cryo-Shield Emitter Spire + Polar Sector Frost Ring (App #23)
        const spire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 1.3, 4.5, 6),
          new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.45 })
        );
        spire.position.y = 2.25;
        const frostSector = new THREE.Mesh(
          new THREE.RingGeometry(10.9, 11.5, 40).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
        );
        frostSector.position.y = 0.25;
        root.add(spire, frostSector);
      } else if (mod.type === 'helipad') {
        // Illuminated 3D Drone Helipad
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
  }

  /**
   * Updates 3D Center of Mass G, Center of Buoyancy B, Plumb Line, Torque Vector & Rigid-Body Target Tilt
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

    // Color-code stability ring by safety margin
    if (balance.stabilityRatio > 0.48) {
      this.stabilityRingMat.color.setHex(0x10b981); // Safe Emerald
    } else if (balance.stabilityRatio > 0.22) {
      this.stabilityRingMat.color.setHex(0xf59e0b); // Warning Amber
    } else {
      this.stabilityRingMat.color.setHex(0xef4444); // Critical Red
    }

    // Update plumb line G -> projected G on ring
    this.plumbLine.geometry.setFromPoints([posG, posGProj]);
    this.plumbLine.computeLineDistances();

    // Update 3D torque arrow τ = (r_G - r_B) × F_g
    const tVec = mathToThree(balance.torque.x, balance.torque.y, balance.torque.z);
    const tLen = tVec.length();
    if (tLen > 5) {
      this.torqueArrow.visible = true;
      this.torqueArrow.position.copy(posG);
      this.torqueArrow.setDirection(tVec.normalize());
      this.torqueArrow.setLength(Math.min(13, 3 + tLen * 0.003), 1.5, 0.85);
    } else {
      this.torqueArrow.visible = false;
    }
  }

  /**
   * Updates the 3D Parametric Drone Trajectory Ribbon r(t) color-coded by Curvature κ(t)
   */
  updateDroneTrajectory(droneData) {
    this.lastDroneData = droneData;
    const pos = [];
    const col = [];
    for (const pt of droneData.points) {
      const p = mathToThree(pt.r.x, pt.r.y, pt.r.z);
      pos.push(p.x, p.y, p.z);
      // Color by space curvature κ(t): low curvature = cyan -> high curvature = hot amber/coral
      const kNorm = Math.min(1, pt.kappa / 0.065);
      const c = new THREE.Color().lerpColors(new THREE.Color(0x22d3ee), new THREE.Color(0xf97316), kNorm);
      col.push(c.r, c.g, c.b);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.trajectoryLine.geometry.dispose();
    this.trajectoryLine.geometry = geo;
  }

  launchDroneAnimation(carryingCore = false) {
    if (!this.lastDroneData) return;
    this.droneAnim.active = true;
    this.droneAnim.t = 0;
    this.droneAnim.carryingCore = carryingCore;
    this.droneAnim.points = this.lastDroneData.points;
    this.dronePayload.visible = carryingCore;
    this.droneMesh.visible = true;
  }

  /**
   * Spawns a dramatic 3D detached ice slab that fractures off and sinks into the Arctic sea
   */
  spawnCalvingChunkEffect(fractureAngle) {
    const dist = 27;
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
      new THREE.MeshPhongMaterial({
        color: 0x0ea5e9,
        transparent: true,
        opacity: 0.72,
        flatShading: true
      })
    );
    subChunk.scale.set(1.0, 1.9, 1.6);
    subChunk.position.y = -7.0;

    // Glowing fracture plane flash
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

  setSubsurfaceXray(val01) {
    this.subsurfaceXray = Math.max(0, Math.min(1, val01));
    // Smoothly transition sea surface from moody polar water (0.78 opacity) to crystal X-ray (0.08 opacity)
    // and turn the top glacial ice cap into translucent crystal glass so G, B, rock & keel shine through!
    this.seaMat.opacity = 0.8 - this.subsurfaceXray * 0.72;
    this.deckMat.opacity = 0.98 - Math.max(0, this.subsurfaceXray - 0.25) * 0.52;
    this.abyssLight.intensity = 2.4 + this.subsurfaceXray * 4.8;
  }

  setMathXray(enabled, state) {
    this.mathXray = enabled;
    this.xrayGroup.visible = enabled;
    this.windFieldGroup.visible = enabled || this.stormActive;
    this.deckMat.wireframe = false;
    if (enabled && state) {
      this.rebuildIcebergGeometry(state, this.lastExtrema || [], this.lastExtracted || new Set());
    }
  }

  setStormVisuals(active) {
    this.stormActive = active;
    this.windFieldGroup.visible = active || this.mathXray;
    this.auroraMat.opacity = active ? 0.78 : 0.38;
  }

  cacheExtremaRefs(extrema, extractedIds) {
    this.lastExtrema = extrema;
    this.lastExtracted = extractedIds;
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
        // Convert hit point into icebergPivot's local un-tilted frame so (x, y) match exact surface domain!
        const localPt = this.icebergPivot.worldToLocal(hits[0].point.clone());
        const mPt = threeToMath(localPt);
        if (mPt.z > 0.45) {
          this._updateProbeVisual(mPt.x, mPt.y);
          this.callbacks.onHoverSurface?.(mPt.x, mPt.y);
          return;
        }
      }
      this.probeGroup.visible = false;
      this.callbacks.onHoverSurface?.(null, null);
    });

    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      downPos = { x: e.clientX, y: e.clientY };
    });

    this.renderer.domElement.addEventListener('pointerup', (e) => {
      // Distinguish click from camera orbit drag
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 9) return;
      updatePointer(e);
      this.raycaster.setFromCamera(this.pointer, this.camera);

      // First check if clicking an existing placed module (for Deconstruct mode)
      const modHits = this.raycaster.intersectObjects(this.modulesGroup.children, true);
      if (modHits.length > 0) {
        let obj = modHits[0].object;
        while (obj && !obj.userData?.moduleId) obj = obj.parent;
        if (obj?.userData?.moduleId) {
          const handled = this.callbacks.onClickModule?.(obj.userData.moduleId);
          if (handled) return;
        }
      }

      // Otherwise check click on iceberg top deck
      const deckHits = this.raycaster.intersectObject(this.deckMesh, false);
      if (deckHits.length > 0) {
        const localPt = this.icebergPivot.worldToLocal(deckHits[0].point.clone());
        const mPt = threeToMath(localPt);
        if (mPt.z > 0.5) {
          this.callbacks.onClickSurface?.(mPt.x, mPt.y);
        }
      }
    });
  }

  _updateProbeVisual(x, y) {
    const meltScale = this.callbacks.getMeltScale ? this.callbacks.getMeltScale() : 1.0;
    const d = deckDerivatives(x, y, meltScale);
    const p = mathToThree(x, y, d.z + 0.12);

    this.probeGroup.visible = true;
    this.probeRing.position.copy(p);
    this.tangentQuad.position.copy(p);

    // Orient tangent plane quad perpendicular to surface normal n = <-h_x, -h_y, 1>
    const nThree = mathToThree(d.normal.x, d.normal.y, d.normal.z).normalize();
    this.tangentQuad.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nThree);

    this.normalArrow.position.copy(p);
    this.normalArrow.setDirection(nThree);
    this.normalArrow.visible = this.mathXray;
    this.tangentQuad.visible = true;
  }

  resetTilt() {
    this.currentPitch = 0;
    this.currentRoll = 0;
    this.velPitch = 0;
    this.velRoll = 0;
    this.capsizeAnimProgress = 0;
    this.icebergPivot.position.y = 0;
  }

  /**
   * 60 FPS Render & Rigid-Body Angular Dynamics Loop
   */
  tick() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    // 1. Animate ocean surface waves
    const seaPos = this.seaGeo.attributes.position;
    for (let i = 0; i < seaPos.count; i++) {
      const vx = seaPos.getX(i);
      const vz = seaPos.getZ(i);
      const wave = 0.24 * Math.sin(vx * 0.09 + elapsed * 1.4) + 0.18 * Math.cos(vz * 0.08 + elapsed * 1.1);
      seaPos.setY(i, wave);
    }
    seaPos.needsUpdate = true;

    // 2. Animate 3D Aurora Borealis curtains
    const aurPos = this.auroraGeo.attributes.position;
    const stormBoost = this.stormActive ? 2.1 : 1.0;
    for (let i = 0; i < aurPos.count; i++) {
      const ax = aurPos.getX(i);
      const ay = aurPos.getY(i);
      aurPos.setZ(
        i,
        6.5 * stormBoost * Math.sin(ax * 0.045 + elapsed * 0.9) + 2.5 * Math.cos(ay * 0.12 + elapsed * 1.4)
      );
    }
    aurPos.needsUpdate = true;

    // 3. Animate drifting snow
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

    // 4. Rigid-body Iceberg Pitch/Roll Spring-Damper + Bobbing (or 180° Capsize Flip!)
    if (this.lastBalance) {
      if (this.lastBalance.isCapsized) {
        // Dramatic 180° overturning flip along torque direction!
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
        // Exact mapping: +dxGB (East heavy) -> -Z roll; +dyGB (North heavy) -> -X pitch
        const targetRollZ = this.lastBalance.targetRoll + 0.012 * Math.sin(elapsed * 1.3);
        const targetPitchX = -this.lastBalance.targetPitch + 0.01 * Math.cos(elapsed * 1.05);

        const kSpring = 14.0;
        const cDamp = 5.2;
        this.velRoll += ((targetRollZ - this.currentRoll) * kSpring - this.velRoll * cDamp) * dt;
        this.velPitch += ((targetPitchX - this.currentPitch) * kSpring - this.velPitch * cDamp) * dt;
        this.currentRoll += this.velRoll * dt;
        this.currentPitch += this.velPitch * dt;

        this.icebergPivot.rotation.z = this.currentRoll;
        this.icebergPivot.rotation.x = this.currentPitch;
        this.icebergPivot.position.y = 0.25 * Math.sin(elapsed * 1.15);
      }
    }

    // Rotate ice-core crystals gently
    this.coresGroup.children.forEach((g, idx) => {
      if (g.children[0]) g.children[0].rotation.y = elapsed * 1.6 + idx;
    });

    // 5. Supply vessel gentle ocean bob
    if (this.supplyVessel) {
      this.supplyVessel.position.y = 0.22 * Math.sin(elapsed * 1.5 + 1.2);
      this.supplyVessel.rotation.z = 0.03 * Math.cos(elapsed * 1.2);
    }

    // 6. Animate 3D Drone along parametric trajectory r(t)
    if (this.droneAnim.active && this.droneAnim.points.length > 1) {
      this.droneAnim.t += dt * 0.36;
      if (this.droneAnim.t >= 1) {
        this.droneAnim.active = false;
        this.droneMesh.visible = false;
      } else {
        // If carrying core, fly from Helipad (t=1) back to Supply Ship (t=0); else Ship (0) -> Helipad (1)
        const paramT = this.droneAnim.carryingCore ? 1 - this.droneAnim.t : this.droneAnim.t;
        const idx = Math.min(
          this.droneAnim.points.length - 1,
          Math.floor(paramT * (this.droneAnim.points.length - 1))
        );
        const sample = this.droneAnim.points[idx];
        const pos = mathToThree(sample.r.x, sample.r.y, sample.r.z);
        this.droneMesh.position.copy(pos);
        this.droneMesh.rotation.y = elapsed * 3.0;
      }
    }

    // 7. Animate detached Calving ice chunks sinking into the sea
    for (let i = this.calvedChunks.length - 1; i >= 0; i--) {
      const c = this.calvedChunks[i];
      c.age += dt;
      c.mesh.position.addScaledVector(c.outDir, dt * 3.8);
      c.mesh.position.y -= dt * (c.age * 2.4);
      c.mesh.rotation.z += dt * 0.45;
      c.flash.intensity = Math.max(0, 6.0 - c.age * 4.5);
      if (c.age > 4.5) {
        this.scene.remove(c.mesh);
        this.calvedChunks.splice(i, 1);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
