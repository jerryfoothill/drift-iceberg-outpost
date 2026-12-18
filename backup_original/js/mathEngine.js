/**
 * DRIFT: The Melting Iceberg Outpost
 * Multivariable Calculus Physics, Navigation & Optimization Engine
 *
 * Implements 32 distinct, live multivariable calculus applications across:
 *   - Pillar A (Apps 1–10): 3D Vectors & Vector-Valued Functions r(t)
 *   - Pillar B (Apps 11–21): Partial Derivatives, Gradients, Directional Derivatives, Hessian & Lagrange Multipliers
 *   - Pillar C (Apps 22–32): Double/Triple Integrals, Varying Density Mass & Center of Mass vs. Buoyancy Balance
 */

export const SEA_DENSITY = 1.025; // kt / 1000 m^3 (1025 kg/m^3 -> 0.001025 kt/m^3)
export const GRAVITY = 9.81; // m/s^2
export const CRITICAL_OFFSET_M = 5.4; // meters max horizontal |G_xy - B_xy| before capsizing

// Supply vessel fixed 3D position in local scene coordinates (meters)
export const SUPPLY_SHIP_POS = { x: -58, y: -46, z: 7.5 };

/**
 * ============================================================================
 * PILLAR B (Part 1): 2D Ocean Thermal Field T(X, Y) on [-100, 100]^2 km
 * ============================================================================
 */
const THERMAL_FEATURES = [
  { A: 4.6, x0: 28, y0: 22, s: 1750 },   // Warm North-Atlantic eddy (+°C)
  { A: 3.3, x0: -34, y0: 36, s: 1350 },  // Secondary warm anomaly
  { A: -5.1, x0: -32, y0: -30, s: 2100 }, // Deep polar cryo-sanctuary (-°C)
  { A: 2.2, x0: 38, y0: -26, s: 1500 }   // Southeast thermal ridge
];

// App #11: Multivariable Scalar Field T(X, Y) (°C)
export function oceanTemperature(X, Y) {
  let T = 2.1 + 0.026 * Y;
  for (const f of THERMAL_FEATURES) {
    const dx = X - f.x0;
    const dy = Y - f.y0;
    T += f.A * Math.exp(-(dx * dx + dy * dy) / f.s);
  }
  return T;
}

// App #12 & #14 & #15: Exact Partial Derivatives (T_X, T_Y), Gradient ∇T, and Magnitude ||∇T||
export function oceanGradient(X, Y) {
  let Tx = 0;
  let Ty = 0.026;
  for (const f of THERMAL_FEATURES) {
    const dx = X - f.x0;
    const dy = Y - f.y0;
    const e = f.A * Math.exp(-(dx * dx + dy * dy) / f.s);
    Tx += e * (-2 * dx / f.s);
    Ty += e * (-2 * dy / f.s);
  }
  const mag = Math.hypot(Tx, Ty);
  // Steepest cooling escape unit vector -∇T / ||∇T||
  const escapeUx = mag > 1e-8 ? -Tx / mag : 0;
  const escapeUy = mag > 1e-8 ? -Ty / mag : -1;
  // App #18: Isotherm unit tangent vector orthogonal to ∇T
  const isoTx = mag > 1e-8 ? -Ty / mag : 1;
  const isoTy = mag > 1e-8 ? Tx / mag : 0;
  const orthogonalityDot = Tx * isoTx + Ty * isoTy; // identically 0

  return { Tx, Ty, mag, escapeUx, escapeUy, isoTx, isoTy, orthogonalityDot };
}

// Ambient ocean current vector field V_curr(X, Y) (km / cycle)
export function oceanCurrent(X, Y) {
  const vx = 1.35 + 0.7 * Math.cos(Y * 0.035) - 0.008 * Y;
  const vy = 0.95 + 0.6 * Math.sin(X * 0.035) + 0.006 * X;
  return { vx, vy };
}

// App #16 & #17: Directional Derivative D_u T and Multivariable Chain Rule dT/dt = ∇T · v
export function evaluateThermalNavigation(X, Y, headingRad, thrustSpeed) {
  const T = oceanTemperature(X, Y);
  const grad = oceanGradient(X, Y);
  const ux = Math.cos(headingRad);
  const uy = Math.sin(headingRad);
  // Directional derivative along thruster unit vector u
  const dirDeriv = grad.Tx * ux + grad.Ty * uy;

  const curr = oceanCurrent(X, Y);
  const vx = curr.vx + thrustSpeed * ux;
  const vy = curr.vy + thrustSpeed * uy;
  // Chain rule dT/dt = (∂T/∂X)(dX/dt) + (∂T/∂Y)(dY/dt)
  const dTdt = grad.Tx * vx + grad.Ty * vy;

  return {
    T,
    ...grad,
    ux,
    uy,
    dirDeriv,
    vx,
    vy,
    speed: Math.hypot(vx, vy),
    dTdt
  };
}

/**
 * ============================================================================
 * PILLAR B (Part 2): Iceberg Surface Elevation z = h(x, y), Hessian & Tangent Plane
 * ============================================================================
 */
const SURFACE_BUMPS = [
  { A: 5.3, x0: -12.0, y0: 9.0, s: 82 },   // Northwest Glacial Apex (Peak 1)
  { A: 4.9, x0: 13.0, y0: 8.2, s: 82 },    // Northeast Twin Peak (Peak 2)
  { A: -4.3, x0: 2.0, y0: -12.8, s: 92 }   // South Sheltered Cryo-Basin (Depression)
];

export function rawDeckHeight(x, y, meltScale = 1.0) {
  let z = 7.2 * (0.68 + 0.32 * meltScale) - 0.0018 * (x * x + y * y);
  for (const b of SURFACE_BUMPS) {
    const dx = x - b.x0;
    const dy = y - b.y0;
    z += b.A * (0.72 + 0.28 * meltScale) * Math.exp(-(dx * dx + dy * dy) / b.s);
  }
  return Math.max(0.85, z);
}

// Analytical 1st & 2nd partial derivatives + Hessian discriminant D = h_xx * h_yy - h_xy^2
export function deckDerivatives(x, y, meltScale = 1.0) {
  const ampFactor = 0.72 + 0.28 * meltScale;
  let z = 7.2 * (0.68 + 0.32 * meltScale) - 0.0018 * (x * x + y * y);
  let hx = -0.0036 * x;
  let hy = -0.0036 * y;
  let hxx = -0.0036;
  let hyy = -0.0036;
  let hxy = 0;

  for (const b of SURFACE_BUMPS) {
    const dx = x - b.x0;
    const dy = y - b.y0;
    const e = b.A * ampFactor * Math.exp(-(dx * dx + dy * dy) / b.s);
    z += e;
    hx += e * (-2 * dx / b.s);
    hy += e * (-2 * dy / b.s);
    hxx += e * ((-2 / b.s) + (4 * dx * dx) / (b.s * b.s));
    hyy += e * ((-2 / b.s) + (4 * dy * dy) / (b.s * b.s));
    hxy += e * ((4 * dx * dy) / (b.s * b.s));
  }

  // App #19: Second Derivative Test via Hessian determinant D
  const hessianD = hxx * hyy - hxy * hxy;
  const gradMag = Math.hypot(hx, hy);

  let classification = 'regular';
  if (gradMag < 0.045) {
    if (hessianD > 0 && hxx < 0) classification = 'local_max';
    else if (hessianD > 0 && hxx > 0) classification = 'local_min';
    else if (hessianD < 0) classification = 'saddle';
  }

  // App #6: Upward surface normal n = <-h_x, -h_y, 1> via cross product <1,0,h_x> x <0,1,h_y>
  const nLen = Math.hypot(hx, hy, 1);
  const normal = { x: -hx / nLen, y: -hy / nLen, z: 1 / nLen };

  return { z: Math.max(0.85, z), hx, hy, hxx, hyy, hxy, hessianD, gradMag, classification, normal };
}

// App #13: Tangent Plane & Linear Approximation L(x, y) near (x0, y0)
export function tangentPlaneApprox(x0, y0, dx, dy, meltScale = 1.0) {
  const d = deckDerivatives(x0, y0, meltScale);
  const linearZ = d.z + d.hx * dx + d.hy * dy;
  const exactZ = rawDeckHeight(x0 + dx, y0 + dy, meltScale);
  return {
    x0,
    y0,
    z0: d.z,
    hx: d.hx,
    hy: d.hy,
    linearZ,
    exactZ,
    approxError: Math.abs(exactZ - linearZ)
  };
}

// 2D Newton-Raphson solver to lock exact critical points (∇h = 0) for the 3 Ice-Core Sites
export function solveCriticalPoint(seedX, seedY, meltScale = 1.0) {
  let x = seedX;
  let y = seedY;
  for (let i = 0; i < 12; i++) {
    const d = deckDerivatives(x, y, meltScale);
    const det = d.hxx * d.hyy - d.hxy * d.hxy;
    if (Math.abs(det) < 1e-10) break;
    const stepX = (d.hyy * d.hx - d.hxy * d.hy) / det;
    const stepY = (-d.hxy * d.hx + d.hxx * d.hy) / det;
    x -= stepX;
    y -= stepY;
    if (Math.hypot(stepX, stepY) < 1e-7) break;
  }
  const info = deckDerivatives(x, y, meltScale);
  return { x, y, ...info };
}

export function locateIceCoreExtrema(meltScale = 1.0) {
  const alpha = solveCriticalPoint(-12.0, 9.0, meltScale);  // Local Maximum
  const beta = solveCriticalPoint(2.0, -12.8, meltScale);   // Local Minimum
  const gamma = solveCriticalPoint(0.4, 8.5, meltScale);    // Saddle Point
  return [
    { id: 'alpha', code: 'CORE-α', type: 'local_max', ...alpha },
    { id: 'beta', code: 'CORE-β', type: 'local_min', ...beta },
    { id: 'gamma', code: 'CORE-γ', type: 'saddle', ...gamma }
  ];
}

/**
 * ============================================================================
 * PILLAR C: Irregular Polar Domain, Parabolic Calving, Multiple Integrals & Balance
 * ============================================================================
 */

// Irregular polar outer radius R(θ) with asymmetric thermal ablation
export function polarBoundaryRadius(theta, state) {
  const { meltScale, asymX, asymY } = state;
  const baseR = 34.5 * meltScale;
  const shapeMod =
    1.0 +
    0.11 * Math.cos(2 * theta - 0.45) +
    0.075 * Math.sin(3 * theta + 0.8) -
    0.045 * Math.cos(5 * theta - 0.2);
  // Asymmetric warm-side ablation shrinks the warm-facing side faster
  const dirDot = Math.cos(theta) * asymX + Math.sin(theta) * asymY;
  const asymMod = Math.max(0.68, 1.0 - 0.16 * dirDot);
  return baseR * shapeMod * asymMod;
}

// Check if (x, y) lies inside remaining intact iceberg domain R (including parabolic calving fractures)
export function isInsideIcebergDomain(x, y, state) {
  const r = Math.hypot(x, y);
  const theta = Math.atan2(y, x);
  const maxR = polarBoundaryRadius(theta, state);
  if (r > maxR) return false;

  // App #26: Split-domain check against each parabolic calving fracture curve:
  // u < c - a * v^2  in rotated fracture coordinates (u, v)
  for (const frac of state.calvingFractures) {
    const cosP = Math.cos(frac.angle);
    const sinP = Math.sin(frac.angle);
    const u = x * cosP + y * sinP;
    const v = -x * sinP + y * cosP;
    const boundaryU = frac.offset - frac.curvature * v * v;
    if (u > boundaryU) return false;
  }
  return true;
}

// Submerged glacial keel depth k(x, y) > 0 (so z ranges from -k(x, y) up to +h(x, y))
export function keelDepth(x, y, state) {
  const r = Math.hypot(x, y);
  const theta = Math.atan2(y, x);
  const maxR = Math.max(1.0, polarBoundaryRadius(theta, state));
  const edgeTaper = Math.pow(Math.max(0, 1 - Math.pow(r / maxR, 1.95)), 0.52);
  const h = rawDeckHeight(x, y, state.meltScale);
  const stalactite = 1.0 + 0.18 * Math.cos(0.16 * x) * Math.sin(0.16 * y) - 0.1 * Math.cos(0.24 * (x - y));
  return Math.max(1.4, (6.9 * h + 21.5 * state.meltScale) * edgeTaper * stalactite);
}

// App #29: 3D Varying Density Function ρ(x, y, z) in kt / m^3
// Stratified glacial firn-ice + dense asymmetric moraine basalt rock inclusion
export function iceDensityKtPerM3(x, y, z) {
  const stratified = 0.000515 - 0.0000019 * z;
  // Asymmetric embedded glacial moraine rock pocket centered at (-12.5, 8.0, -14.0)
  const dx = x + 12.5;
  const dy = y - 8.0;
  const dz = z + 14.0;
  const moraineRock = 0.00038 * Math.exp(-(dx * dx + dy * dy + dz * dz) / 310);
  return Math.min(0.00112, Math.max(0.00046, stratified + moraineRock));
}

// App #27: 2D Surface Snow/Frost Density σ(x, y) in kt / m^2
export function surfaceSnowDensityKtPerM2(x, y) {
  return 0.00042 * (1 + 0.25 * Math.cos(0.08 * x) + 0.2 * Math.sin(0.08 * y));
}

/**
 * Master Multiple Integral & Center-of-Mass / Buoyancy Solver (Apps #21–#32)
 * Uses 2D midpoint quadrature over [-38, 38]^2 + analytical/Simpson z-quadrature over [-k(x,y), h(x,y)]
 */
export function computeIcebergIntegralsAndBalance(state, placedModules) {
  const N = 38; // 38x38x6 = 8,664 integration cells -> ultra-fast (<1.2ms) & smooth accuracy
  const L = 39;
  const step = (2 * L) / N;
  const dA = step * step;

  let deckArea = 0;         // App #22: ∬_R 1 dA
  let topVolume = 0;        // App #24: ∬_R h(x,y) dA
  let subVolume = 0;        // App #28: ∭_{E_sub} 1 dV
  let snowMass = 0;         // App #27: ∬_R σ(x,y) dA
  let iceMass = 0;          // App #29: ∭_E ρ(x,y,z) dV

  // First moments for Iceberg + Snow
  let Myz = 0;              // App #30: ∭ x ρ dV
  let Mxz = 0;              // App #30: ∭ y ρ dV
  let Mxy = 0;              // App #30: ∭ z ρ dV

  // First volume moments for Center of Buoyancy B (submerged volume centroid)
  let subBx = 0;
  let subBy = 0;
  let subBz = 0;

  // App #21: Global minimum wind-chill exposure index W(x, y) on compact bounded domain R
  let bestShelterScore = Infinity;
  let bestShelterPoint = { x: 0, y: 0, z: 0, onBoundary: false };

  const NZ = 6;

  for (let i = 0; i < N; i++) {
    const x = -L + (i + 0.5) * step;
    for (let j = 0; j < N; j++) {
      const y = -L + (j + 0.5) * step;
      if (!isInsideIcebergDomain(x, y, state)) continue;

      const h = rawDeckHeight(x, y, state.meltScale);
      const k = keelDepth(x, y, state);

      deckArea += dA;
      topVolume += h * dA;
      subVolume += k * dA;

      const dSnow = surfaceSnowDensityKtPerM2(x, y) * dA;
      snowMass += dSnow;
      Myz += x * dSnow;
      Mxz += y * dSnow;
      Mxy += h * dSnow;

      // Center of buoyancy moments over z in [-k, 0]
      subBx += x * (k * dA);
      subBy += y * (k * dA);
      subBz += (-0.5 * k) * (k * dA);

      // 3D Triple Integral over z in [-k, h]
      const totalThickness = h + k;
      const dz = totalThickness / NZ;
      const dV = dA * dz;
      for (let m = 0; m < NZ; m++) {
        const z = -k + (m + 0.5) * dz;
        const rho = iceDensityKtPerM3(x, y, z);
        const dm = rho * dV;
        iceMass += dm;
        Myz += x * dm;
        Mxz += y * dm;
        Mxy += z * dm;
      }

      // App #21: Wind-chill exposure function W(x,y) = 1.6*h(x,y) + 0.012*(x^2 + y^2) + 0.08*y
      const windChill = 1.6 * h + 0.012 * (x * x + y * y) + 0.08 * y;
      if (windChill < bestShelterScore) {
        bestShelterScore = windChill;
        const r = Math.hypot(x, y);
        const maxR = polarBoundaryRadius(Math.atan2(y, x), state);
        bestShelterPoint = { x, y, z: h, score: windChill, onBoundary: maxR - r < step * 1.3 };
      }
    }
  }

  // App #23: Polar Double Integral for Cryo-Cooler / Radar Sector Coverage
  let cryoCoverageArea = 0;
  for (const mod of placedModules) {
    if (mod.type === 'cryo' || mod.type === 'helipad') {
      const R_cov = mod.type === 'cryo' ? 11.5 : 14.0;
      const spanAngle = mod.type === 'cryo' ? Math.PI * 2 : Math.PI * 1.5; // ∫∫ r dr dθ = 0.5 * Δθ * R^2
      cryoCoverageArea += 0.5 * spanAngle * R_cov * R_cov;
    }
  }
  if (cryoCoverageArea === 0) {
    // Base outpost beacon sector ∫_{-2π/3}^{2π/3} ∫_0^{10} r dr dθ
    cryoCoverageArea = 0.5 * ((4 * Math.PI) / 3) * 100;
  }

  // App #25: Polar Double Integral for Asymmetric Edge Ablation Loss Rate
  let polarAblationVolumeRate = 0;
  const N_THETA = 36;
  const dTheta = (Math.PI * 2) / N_THETA;
  for (let t = 0; t < N_THETA; t++) {
    const theta = -Math.PI + (t + 0.5) * dTheta;
    const R_edge = polarBoundaryRadius(theta, state);
    const rIn = R_edge * 0.86;
    // ∫_{rIn}^{R_edge} δh(θ) r dr dθ
    const warmFactor = Math.max(0.2, 1 + 0.65 * (Math.cos(theta) * state.asymX + Math.sin(theta) * state.asymY));
    const dh = 0.085 * warmFactor;
    polarAblationVolumeRate += dh * 0.5 * (R_edge * R_edge - rIn * rIn) * dTheta;
  }

  // Add discrete placed colony modules to total mass and 3D moments
  let modulesMass = 0;
  for (const mod of placedModules) {
    const mz = rawDeckHeight(mod.x, mod.y, state.meltScale) + 1.2;
    modulesMass += mod.massKt;
    Myz += mod.x * mod.massKt;
    Mxz += mod.y * mod.massKt;
    Mxy += mz * mod.massKt;
  }

  const totalMassKt = Math.max(1.0, iceMass + snowMass + modulesMass);

  // App #31: Combined 3D Center of Mass G(x̄, ȳ, z̄)
  const G = {
    x: Myz / totalMassKt,
    y: Mxz / totalMassKt,
    z: Mxy / totalMassKt
  };

  // App #28: Center of Buoyancy B(x_B, y_B, z_B) & Archimedes Max Buoyant Capacity
  // Asymmetric wave-notch underwater shelf loss during parabolic calving shifts B relative to upper cliff G
  let calveShiftBx = 0;
  let calveShiftBy = 0;
  for (const frac of state.calvingFractures) {
    calveShiftBx -= 2.85 * Math.cos(frac.angle);
    calveShiftBy -= 2.85 * Math.sin(frac.angle);
  }
  const safeSubVol = Math.max(1.0, subVolume);
  const B = {
    x: subBx / safeSubVol + calveShiftBx,
    y: subBy / safeSubVol + calveShiftBy,
    z: subBz / safeSubVol
  };
  const maxBuoyancyKt = subVolume * (SEA_DENSITY / 1000); // SEA_DENSITY=1.025 -> 0.001025 kt/m^3

  // App #32 & App #6: Center of Mass as Point of Balance & 3D Cross-Product Torque τ = (r_G - r_B) × F_g
  const dxGB = G.x - B.x;
  const dyGB = G.y - B.y;
  const dzGB = G.z - B.z;
  const horizontalOffset = Math.hypot(dxGB, dyGB);

  // Gravity vector F_g = <0, 0, -M*g> (in MN: 1 kt * 9.81 m/s^2 = 9.81 MN)
  const Fg_MN = -totalMassKt * GRAVITY;
  // Cross product (r_G - r_B) × <0, 0, Fg_MN> = <dyGB * Fg_MN, -dxGB * Fg_MN, 0>
  const torque = {
    x: dyGB * Fg_MN,
    y: -dxGB * Fg_MN,
    z: 0,
    mag: Math.hypot(dyGB * Fg_MN, -dxGB * Fg_MN)
  };

  const stabilityRatio = Math.max(0, 1 - horizontalOffset / CRITICAL_OFFSET_M);
  const buoyancyMarginRatio = maxBuoyancyKt > 0 ? Math.max(0, 1 - totalMassKt / maxBuoyancyKt) : 0;

  // Equilibrium pitch & roll angles (radians) driven directly by G - B offset
  const maxTiltRad = 0.46; // ~26.3° right at critical threshold
  const targetRollZ = -Math.atan2(dxGB, 11.5) * 2.15;  // +dx tilts right (-Z rotation in Three.js X-right, Y-up mapped)
  const targetPitchX = Math.atan2(dyGB, 11.5) * 2.15;

  return {
    deckArea,
    cryoCoverageArea,
    topVolume,
    subVolume,
    totalVolume: topVolume + subVolume,
    polarAblationVolumeRate,
    snowMass,
    iceMass,
    modulesMass,
    totalMassKt,
    maxBuoyancyKt,
    buoyancyReserveKt: maxBuoyancyKt - totalMassKt,
    buoyancyMarginRatio,
    Myz,
    Mxz,
    Mxy,
    G,
    B,
    dxGB,
    dyGB,
    dzGB,
    horizontalOffset,
    torque,
    stabilityRatio,
    isCapsized: horizontalOffset >= CRITICAL_OFFSET_M,
    isSunk: totalMassKt >= maxBuoyancyKt || deckArea < 420,
    targetRoll: Math.max(-maxTiltRad * 1.3, Math.min(maxTiltRad * 1.3, targetRollZ)),
    targetPitch: Math.max(-maxTiltRad * 1.3, Math.min(maxTiltRad * 1.3, targetPitchX)),
    bestShelterPoint
  };
}

/**
 * ============================================================================
 * PILLAR B (Part 3): Constrained Optimization via Lagrange Multipliers (App #20)
 * Maximize Survival Index S(x, y) = 10 * x^α * y^β subject to g(x, y) = c1*x + c2*y = E_max
 * ============================================================================
 */
export function solveLagrangeOptimization(cryoPowerX, ambientTempC, gradMag) {
  const E_MAX = 100; // MW total reactor budget
  const c1 = 1.0;    // Cryo-Shield cost weight
  const c2 = 1.25;   // Magneto-Thruster cost weight

  // Dynamic Cobb-Douglas exponents respond to ocean heat vs. thermal gradient front
  const heatUrgency = Math.max(0.25, Math.min(0.75, 0.48 + 0.035 * ambientTempC - 1.4 * gradMag));
  const alpha = Number(heatUrgency.toFixed(3));
  const beta = Number((1 - alpha).toFixed(3));

  const x = Math.max(4, Math.min(E_MAX - 5, cryoPowerX));
  const y = (E_MAX - c1 * x) / c2;

  const evalS = (px, py) => (px > 0 && py > 0 ? 10 * Math.pow(px, alpha) * Math.pow(py, beta) : 0);
  const playerS = evalS(x, y);

  // Analytical partial derivatives ∂S/∂x and ∂S/∂y at player's (x, y)
  const Sx = 10 * alpha * Math.pow(x, alpha - 1) * Math.pow(y, beta);
  const Sy = 10 * beta * Math.pow(x, alpha) * Math.pow(y, beta - 1);

  // Exact Lagrange Multiplier closed-form solution: ∇S = λ ∇g
  const xOpt = (alpha / (alpha + beta)) * (E_MAX / c1);
  const yOpt = (beta / (alpha + beta)) * (E_MAX / c2);
  const optS = evalS(xOpt, yOpt);
  const lambdaOpt = (10 * alpha * Math.pow(xOpt, alpha - 1) * Math.pow(yOpt, beta)) / c1;

  const efficiencyRatio = optS > 0 ? Math.min(1, playerS / optS) : 1;

  return {
    E_MAX,
    c1,
    c2,
    alpha,
    beta,
    x,
    y,
    Sx,
    Sy,
    playerS,
    xOpt,
    yOpt,
    optS,
    lambdaOpt,
    efficiencyRatio
  };
}

/**
 * ============================================================================
 * PILLAR A: 3D Vectors & Vector-Valued Functions — Supply Drone & Aurora Wind (Apps #1–#10)
 * ============================================================================
 */
export function auroraWindVector(x, y, z, stormIntensity = 1.0) {
  const scale = 4.2 * stormIntensity;
  return {
    x: scale * (-Math.sin(0.055 * y) + 0.35 * Math.cos(0.04 * z)),
    y: scale * (Math.cos(0.055 * x) * 0.85),
    z: scale * (0.22 * Math.sin(0.07 * (x + y)))
  };
}

export function computeDroneMission(helipadPos, padNormal, apexBoost = 18, windComp = 0.65, stormIntensity = 1.0) {
  const P0 = SUPPLY_SHIP_POS;
  const P3 = helipadPos;

  // App #1: 3D Relative Displacement Vector Δr = P3 - P0
  const disp = {
    x: P3.x - P0.x,
    y: P3.y - P0.y,
    z: P3.z - P0.z
  };
  const dist = Math.hypot(disp.x, disp.y, disp.z);

  // App #2: Normalized Unit Aiming Direction u = Δr / ||Δr||
  const unitAim = {
    x: disp.x / Math.max(1e-6, dist),
    y: disp.y / Math.max(1e-6, dist),
    z: disp.z / Math.max(1e-6, dist)
  };

  const midWind = auroraWindVector((P0.x + P3.x) * 0.5, (P0.y + P3.y) * 0.5, 16, stormIntensity);
  const uncompensatedDriftX = midWind.x * (1 - windComp) * 2.4;
  const uncompensatedDriftY = midWind.y * (1 - windComp) * 2.4;

  // Control points for 3D cubic parametric trajectory r(t), t in [0, 1]
  const P1 = {
    x: P0.x + disp.x * 0.32 + uncompensatedDriftX,
    y: P0.y + disp.y * 0.32 + uncompensatedDriftY,
    z: Math.max(P0.z, P3.z) + apexBoost
  };
  const P2 = {
    x: P0.x + disp.x * 0.72 + uncompensatedDriftX * 0.6,
    y: P0.y + disp.y * 0.72 + uncompensatedDriftY * 0.6,
    z: P3.z + apexBoost * 0.85
  };

  // App #8: r(t) = (1-t)^3 P0 + 3(1-t)^2 t P1 + 3(1-t) t^2 P2 + t^3 P3
  const evalR = (t) => {
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    return {
      x: b0 * P0.x + b1 * P1.x + b2 * P2.x + b3 * P3.x,
      y: b0 * P0.y + b1 * P1.y + b2 * P2.y + b3 * P3.y,
      z: b0 * P0.z + b1 * P1.z + b2 * P2.z + b3 * P3.z
    };
  };

  // App #9: Velocity v(t) = r'(t)
  const evalV = (t) => {
    const u = 1 - t;
    const c0 = 3 * u * u;
    const c1 = 6 * u * t;
    const c2 = 3 * t * t;
    return {
      x: c0 * (P1.x - P0.x) + c1 * (P2.x - P1.x) + c2 * (P3.x - P2.x),
      y: c0 * (P1.y - P0.y) + c1 * (P2.y - P1.y) + c2 * (P3.y - P2.y),
      z: c0 * (P1.z - P0.z) + c1 * (P2.z - P1.z) + c2 * (P3.z - P2.z)
    };
  };

  // App #9: Acceleration a(t) = r''(t)
  const evalA = (t) => {
    const u = 1 - t;
    return {
      x: 6 * u * (P2.x - 2 * P1.x + P0.x) + 6 * t * (P3.x - 2 * P2.x + P1.x),
      y: 6 * u * (P2.y - 2 * P1.y + P0.y) + 6 * t * (P3.y - 2 * P2.y + P1.y),
      z: 6 * u * (P2.z - 2 * P1.z + P0.z) + 6 * t * (P3.z - 2 * P2.z + P1.z)
    };
  };

  // Sample trajectory, integrate Arc Length L = ∫_0^1 ||r'(t)|| dt, and compute Curvature κ(t) (App #10)
  const SAMPLES = 64;
  const points = [];
  let arcLength = 0;
  let maxCurvature = 0;
  let maxSpeed = 0;
  let maxAccel = 0;

  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const r = evalR(t);
    const v = evalV(t);
    const a = evalA(t);
    const speed = Math.hypot(v.x, v.y, v.z);
    const accelMag = Math.hypot(a.x, a.y, a.z);

    // Cross product v × a for curvature κ(t) = ||v × a|| / ||v||^3
    const cx = v.y * a.z - v.z * a.y;
    const cy = v.z * a.x - v.x * a.z;
    const cz = v.x * a.y - v.y * a.x;
    const kappa = speed > 1e-5 ? Math.hypot(cx, cy, cz) / Math.pow(speed, 3) : 0;

    if (i > 0) {
      const prev = points[i - 1];
      arcLength += 0.5 * (prev.speed + speed) * (1 / SAMPLES);
    }
    maxCurvature = Math.max(maxCurvature, kappa);
    maxSpeed = Math.max(maxSpeed, speed);
    maxAccel = Math.max(maxAccel, accelMag);

    points.push({ t, r, v, a, speed, accelMag, kappa });
  }

  // App #3: 3D Vector Addition at midpoint (Air velocity + Wind vector)
  const midSample = points[Math.floor(SAMPLES / 2)];
  const netGroundVel = {
    x: midSample.v.x + midWind.x,
    y: midSample.v.y + midWind.y,
    z: midSample.v.z + midWind.z
  };

  // App #5: Vector Projection of Wind W onto flight velocity v: proj_v(W) = ((W·v)/||v||^2) v
  const vSq = Math.max(1e-6, midSample.speed * midSample.speed);
  const wDotV = midWind.x * midSample.v.x + midWind.y * midSample.v.y + midWind.z * midSample.v.z;
  const projScalar = wDotV / midSample.speed; // + tailwind, - headwind
  const windProjection = {
    x: (wDotV / vSq) * midSample.v.x,
    y: (wDotV / vSq) * midSample.v.y,
    z: (wDotV / vSq) * midSample.v.z,
    scalarComponent: projScalar
  };

  // App #4: Landing Dot Product Angle Check between incoming (-v(1)) and tilted Helipad Normal n_pad
  const endV = points[SAMPLES].v;
  const endSpeed = Math.max(1e-6, points[SAMPLES].speed);
  const nLen = Math.max(1e-6, Math.hypot(padNormal.x, padNormal.y, padNormal.z));
  const cosLanding = Math.max(
    -1,
    Math.min(1, (-endV.x * padNormal.x - endV.y * padNormal.y - endV.z * padNormal.z) / (endSpeed * nLen))
  );
  const landingAngleDeg = (Math.acos(cosLanding) * 180) / Math.PI;

  // App #7: 3D Helipad Plane Equation n_x(x - x_H) + n_y(y - y_H) + n_z(z - z_H) = 0
  // Evaluate approach clearance distance at t = 0.85
  const approachPt = points[Math.floor(SAMPLES * 0.85)].r;
  const planeD = -(padNormal.x * P3.x + padNormal.y * P3.y + padNormal.z * P3.z);
  const clearanceDist =
    Math.abs(padNormal.x * approachPt.x + padNormal.y * approachPt.y + padNormal.z * approachPt.z + planeD) / nLen;

  const fuelCostMW = arcLength * 0.14 + Math.max(0, -projScalar) * 1.1;
  const safeLanding = landingAngleDeg <= 44 && maxCurvature <= 0.085;

  return {
    P0,
    P1,
    P2,
    P3,
    disp,
    dist,
    unitAim,
    midWind,
    netGroundVel,
    windProjection,
    points,
    arcLength,
    maxCurvature,
    maxSpeed,
    maxAccel,
    landingAngleDeg,
    planeEquation: { nx: padNormal.x, ny: padNormal.y, nz: padNormal.z, d: planeD },
    clearanceDist,
    fuelCostMW,
    safeLanding
  };
}
