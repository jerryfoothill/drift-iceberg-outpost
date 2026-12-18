/**
 * DRIFT: The Melting Iceberg Outpost — Upgraded Multivariable Calculus Engine (v2.0)
 *
 * Implements 36 distinct, unit-consistent, gameplay-coupled Multivariable Calculus applications:
 *   - Pillar I  (Apps 01–11): 3D Vectors, Real-Time Parameterized Curves r(τ), Speed, Accel, Arc Length, Curvature & Full-Path Safety
 *   - Pillar II (Apps 12–23): Spatiotemporal Scalar Fields T(X,Y,t), Partials, Tangent Plane, 2nd-Order Taylor Q(x,y),
 *                             Gradients, Directional Derivatives, Chain Rule, Hessian Extrema, Lagrange Multipliers w/ Boundary Check & Global Extrema
 *   - Pillar III(Apps 24–36): Double/Polar/Surface/Split-Domain/Union Integrals, Triple Integrals (V_sub, M_ice),
 *                             True Center of Mass G, True Buoyancy Center B, Moments of Inertia I, & Simplified Stability Response
 *
 * Single Source of Truth:
 *   - Unified module specifications (MODULE_SPECS), moraine rock pocket (MORAINE_ROCK_POS),
 *     exact closed-form clipped boundary effectiveBoundaryRadius(theta, state), and domain predicate isInsideIcebergDomain.
 *   - All physical units are consistent:
 *     * Length: m (local iceberg) and km (ocean map)
 *     * Mass: kt (1 kt = 10^6 kg)
 *     * Density: kt/m^3 (seawater = 0.001025 kt/m^3 = 1025 kg/m^3)
 *     * Force: MN (1 kt * 1 m/s^2 = 1 MN = 10^6 N)
 *     * Torque: MN·m, Moment of Inertia: kt·m^2 => angular acceleration τ/I in rad/s^2 (exact 1:1 factor)
 *     * Drone physical time: τ ∈ [0, T] in seconds => v in m/s, a in m/s^2, κ in m^-1, L in m
 *     * Reactor power: MW, Energy reserve: MWh (1 cycle = 1 h nominal operational step)
 */

export const SEA_DENSITY_KT_PER_M3 = 0.001025; // 1025 kg/m^3 = 0.001025 kt/m^3
export const SEA_DENSITY = 1.025;              // t/m^3 (kept for compatibility)
export const GRAVITY = 9.81;                   // m/s^2
export const CRITICAL_OFFSET_M = 5.4;          // Simplified hydrostatic horizontal G-B limit (m)
export const MAX_SAFE_SLOPE = 0.42;            // ||∇h|| limit (~22.8°) for heavy module placement
export const CRYO_RADIUS_M = 11.5;             // Physical protection radius of each Cryo-Shield Tower (m)

// Unified Supply Vessel fixed 3D position in local scene coordinates (m)
export const SUPPLY_SHIP_POS = Object.freeze({ x: -58, y: -46, z: 7.5 });

// Unified Moraine Basalt Rock inclusion center (shared by 3D mesh & triple integral ρ(x,y,z))
export const MORAINE_ROCK_POS = Object.freeze({ x: -12.5, y: 8.0, z: -14.0 });

// Unified Module Specifications (Single source of truth for UI, Physics, Cost, and Collision)
export const MODULE_SPECS = Object.freeze({
  drill: {
    type: 'drill',
    massKt: 18.5,
    deployEnergyMWh: 14,
    upkeepEnergyMWh: 10, // per drilling cycle
    heightM: 7.2,
    radiusM: 2.8,
    maxCount: 1,
    heavy: true
  },
  ballast: {
    type: 'ballast',
    massKt: 16.0,
    deployEnergyMWh: 9,
    upkeepEnergyMWh: 0,
    heightM: 3.6,
    radiusM: 2.5,
    maxCount: 4,
    heavy: true
  },
  cryo: {
    type: 'cryo',
    massKt: 5.2,
    deployEnergyMWh: 11,
    upkeepEnergyMWh: 2.0,
    heightM: 5.0,
    radiusM: 1.8,
    protectRadiusM: CRYO_RADIUS_M,
    maxCount: 3,
    heavy: false
  },
  helipad: {
    type: 'helipad',
    massKt: 3.8,
    deployEnergyMWh: 7,
    upkeepEnergyMWh: 0,
    heightM: 1.0,
    radiusM: 3.2,
    maxCount: 1,
    heavy: false
  }
});

// Flight envelope safety limits (real physical units)
export const DRONE_LIMITS = Object.freeze({
  maxLandingAngleDeg: 42.0,
  maxCurvatureInvM: 0.055,     // min turning radius ~18.2 m
  maxAccelMS2: 5.5,            // delicate ice-core structural G-load limit (~0.56 g)
  minTerrainClearanceM: 2.2,   // vertical safety margin over ice surface h(x,y)
  minBuildingClearanceM: 1.8   // vertical safety margin over non-helipad towers
});

/**
 * ============================================================================
 * PILLAR II (Part 1): Spatiotemporal Ocean Thermal Field T(X, Y, t) on [-100, 100]^2 km
 * ============================================================================
 */
const THERMAL_FEATURES = [
  { A: 4.6, x0: 28, y0: 22, s: 1750 },    // Warm North-Atlantic eddy (+°C)
  { A: 3.3, x0: -34, y0: 36, s: 1350 },   // Secondary warm anomaly
  { A: -5.1, x0: -32, y0: -30, s: 2100 }, // Deep polar cryo-sanctuary (-°C)
  { A: 2.2, x0: 38, y0: -26, s: 1500 }    // Southeast thermal ridge
];

// App #12: Spatiotemporal scalar field T(X, Y, t) in °C (t = elapsed cycles >= 0)
export function oceanTemperature(X, Y, t = 0) {
  let T = 2.0 + 0.025 * Y + 0.045 * t + 0.35 * Math.sin(0.45 * t + 0.02 * X);
  for (const f of THERMAL_FEATURES) {
    const dx = X - f.x0;
    const dy = Y - f.y0;
    T += f.A * Math.exp(-(dx * dx + dy * dy) / f.s);
  }
  return T;
}

// Apps #13, #16, #17, #20: Exact Analytical Partial Derivatives (T_X, T_Y, T_t), Gradient ∇T, ||∇T|| & Isotherm Tangent
export function oceanGradient(X, Y, t = 0) {
  let Tx = 0.35 * 0.02 * Math.cos(0.45 * t + 0.02 * X);
  let Ty = 0.025;
  const Tt = 0.045 + 0.35 * 0.45 * Math.cos(0.45 * t + 0.02 * X); // ∂T/∂t (°C/cycle)

  for (const f of THERMAL_FEATURES) {
    const dx = X - f.x0;
    const dy = Y - f.y0;
    const e = f.A * Math.exp(-(dx * dx + dy * dy) / f.s);
    Tx += e * (-2 * dx / f.s);
    Ty += e * (-2 * dy / f.s);
  }
  const mag = Math.hypot(Tx, Ty);
  const escapeUx = mag > 1e-8 ? -Tx / mag : 0;
  const escapeUy = mag > 1e-8 ? -Ty / mag : -1;
  const isoTx = mag > 1e-8 ? -Ty / mag : 1;
  const isoTy = mag > 1e-8 ? Tx / mag : 0;
  const orthogonalityDot = Tx * isoTx + Ty * isoTy; // identically 0

  return { Tx, Ty, Tt, mag, escapeUx, escapeUy, isoTx, isoTy, orthogonalityDot };
}

// Ambient ocean current vector field V_curr(X, Y) in km/cycle
export function oceanCurrent(X, Y) {
  const vx = 1.35 + 0.7 * Math.cos(Y * 0.035) - 0.008 * Y;
  const vy = 0.95 + 0.6 * Math.sin(X * 0.035) + 0.006 * X;
  return { vx, vy };
}

// Apps #18 & #19: Directional Derivative D_u T = ∇T·u and Full Chain Rule dT/dt = T_X v_X + T_Y v_Y + ∂T/∂t
export function evaluateThermalNavigation(X, Y, headingRad, thrustSpeed, t = 0) {
  const T = oceanTemperature(X, Y, t);
  const grad = oceanGradient(X, Y, t);
  const ux = Math.cos(headingRad);
  const uy = Math.sin(headingRad);
  const dirDeriv = grad.Tx * ux + grad.Ty * uy; // °C / km along heading u

  const curr = oceanCurrent(X, Y);
  const vx = curr.vx + thrustSpeed * ux;
  const vy = curr.vy + thrustSpeed * uy;

  const spatialRate = grad.Tx * vx + grad.Ty * vy;
  const dTdt = spatialRate + grad.Tt; // Full multivariable chain rule (°C / cycle)

  return {
    X,
    Y,
    t,
    T,
    ...grad,
    ux,
    uy,
    currVx: curr.vx,
    currVy: curr.vy,
    thrustSpeed,
    dirDeriv,
    vx,
    vy,
    speed: Math.hypot(vx, vy),
    spatialRate,
    dTdt
  };
}

/**
 * ============================================================================
 * PILLAR II (Part 2): Iceberg Surface Elevation z = h(x, y), Taylor L & Q, Hessian
 * ============================================================================
 */
const SURFACE_BUMPS = [
  { A: 5.3, x0: -12.0, y0: 9.0, s: 82 },   // Northwest Glacial Apex (Peak 1 -> CORE-α)
  { A: 4.9, x0: 13.0, y0: 8.2, s: 82 },    // Northeast Twin Peak (Peak 2)
  { A: -4.3, x0: 2.0, y0: -12.8, s: 92 }   // South Sheltered Cryo-Basin (Min -> CORE-β)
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

// Analytical 1st & 2nd partial derivatives + Hessian discriminant D = h_xx*h_yy - h_xy^2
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

  const hessianD = hxx * hyy - hxy * hxy;
  const gradMag = Math.hypot(hx, hy);
  const slopeDeg = (Math.atan(gradMag) * 180) / Math.PI;

  let classification = 'regular';
  if (gradMag < 0.05) {
    if (hessianD > 0 && hxx < 0) classification = 'local_max';
    else if (hessianD > 0 && hxx > 0) classification = 'local_min';
    else if (hessianD < 0) classification = 'saddle';
  }

  // Upward unit surface normal n = <-h_x, -h_y, 1> / sqrt(1 + h_x^2 + h_y^2)
  const surfaceFactor = Math.hypot(hx, hy, 1);
  const normal = { x: -hx / surfaceFactor, y: -hy / surfaceFactor, z: 1 / surfaceFactor };

  // Level-curve tangent perpendicular to ∇h
  const contTx = gradMag > 1e-8 ? -hy / gradMag : 1;
  const contTy = gradMag > 1e-8 ? hx / gradMag : 0;

  return {
    z: Math.max(0.85, z),
    hx,
    hy,
    hxx,
    hyy,
    hxy,
    hessianD,
    gradMag,
    slopeDeg,
    surfaceFactor,
    classification,
    normal,
    contTx,
    contTy
  };
}

// Apps #14 & #15: Tangent Plane Linear Approx L(x,y) AND 2nd-Order Taylor Approx Q(x,y) over module footprint
export function evaluateSiteTerrainAnalysis(x0, y0, footprintHalfM = 2.5, meltScale = 1.0, state = null) {
  const d = deckDerivatives(x0, y0, meltScale);
  const corners = [
    [footprintHalfM, footprintHalfM],
    [footprintHalfM, -footprintHalfM],
    [-footprintHalfM, footprintHalfM],
    [-footprintHalfM, -footprintHalfM]
  ];

  let maxLinearErr = 0;
  let maxQuadraticErr = 0;
  let sampleLinearZ = d.z;
  let sampleQuadZ = d.z;
  let sampleExactZ = d.z;

  for (let i = 0; i < corners.length; i++) {
    const [dx, dy] = corners[i];
    const L = d.z + d.hx * dx + d.hy * dy;
    const Q = L + 0.5 * (d.hxx * dx * dx + 2 * d.hxy * dx * dy + d.hyy * dy * dy);
    const exact = rawDeckHeight(x0 + dx, y0 + dy, meltScale);
    const errL = Math.abs(exact - L);
    const errQ = Math.abs(exact - Q);
    if (errL > maxLinearErr) {
      maxLinearErr = errL;
      sampleLinearZ = L;
      sampleQuadZ = Q;
      sampleExactZ = exact;
    }
    if (errQ > maxQuadraticErr) maxQuadraticErr = errQ;
  }

  const insideDomain = state ? isInsideIcebergDomain(x0, y0, state) : true;
  const slopeTooSteep = d.gradMag > MAX_SAFE_SLOPE;

  // Curvature roughness from |h - L| and higher-order Taylor residual |h - Q| directly affects drilling efficiency & cost
  const foundationErrorM = maxLinearErr;
  const taylorResidualM = maxQuadraticErr;
  const costMultiplier = Number((1 + 0.55 * d.gradMag + 0.75 * foundationErrorM).toFixed(3));
  // Higher drill speed on smooth, low-slope terrain (especially near ∇h ≈ 0 critical sites!)
  const drillSpeedFactor = Number(Math.max(0.65, Math.min(1.25, 1.15 - 0.5 * d.gradMag - 0.45 * foundationErrorM)).toFixed(3));

  let feasibility = 'optimal';
  let feasibilityReason = 'Flat foundation, low curvature error';
  if (!insideDomain) {
    feasibility = 'invalid';
    feasibilityReason = 'Outside intact iceberg boundary R';
  } else if (slopeTooSteep) {
    feasibility = 'blocked_heavy';
    feasibilityReason = `Slope ||∇h|| = ${d.gradMag.toFixed(2)} > ${MAX_SAFE_SLOPE} (${d.slopeDeg.toFixed(1)}°) — too steep for heavy Drill/Ballast`;
  } else if (d.gradMag > 0.24 || foundationErrorM > 0.28) {
    feasibility = 'caution';
    feasibilityReason = `Moderate slope/curvature (|h−L|=${foundationErrorM.toFixed(2)}m): +${Math.round((costMultiplier - 1) * 100)}% energy cost`;
  }

  return {
    x0,
    y0,
    z0: d.z,
    hx: d.hx,
    hy: d.hy,
    hxx: d.hxx,
    hyy: d.hyy,
    hxy: d.hxy,
    hessianD: d.hessianD,
    gradMag: d.gradMag,
    slopeDeg: d.slopeDeg,
    classification: d.classification,
    normal: d.normal,
    footprintHalfM,
    linearZ: sampleLinearZ,
    quadraticZ: sampleQuadZ,
    exactZ: sampleExactZ,
    approxError: maxLinearErr,
    quadraticError: maxQuadraticErr,
    foundationErrorM,
    taylorResidualM,
    costMultiplier,
    drillSpeedFactor,
    insideDomain,
    slopeTooSteep,
    feasibility,
    feasibilityReason,
    deriv: d
  };
}

// Backward-compatible wrapper
export function tangentPlaneApprox(x0, y0, dx = 2.0, dy = 2.0, meltScale = 1.0) {
  const half = Math.max(0.5, Math.max(Math.abs(dx), Math.abs(dy)));
  return evaluateSiteTerrainAnalysis(x0, y0, half, meltScale);
}

// 2D Newton-Raphson solver to lock exact critical points (∇h = 0) for CORE-α, β, γ
export function solveCriticalPoint(seedX, seedY, meltScale = 1.0) {
  let x = seedX;
  let y = seedY;
  for (let i = 0; i < 14; i++) {
    const d = deckDerivatives(x, y, meltScale);
    const det = d.hxx * d.hyy - d.hxy * d.hxy;
    if (Math.abs(det) < 1e-10) break;
    const stepX = (d.hyy * d.hx - d.hxy * d.hy) / det;
    const stepY = (-d.hxy * d.hx + d.hxx * d.hy) / det;
    x -= stepX;
    y -= stepY;
    if (Math.hypot(stepX, stepY) < 1e-8) break;
  }
  const info = deckDerivatives(x, y, meltScale);
  return { x, y, ...info };
}

export function locateIceCoreExtrema(meltScale = 1.0) {
  const alpha = solveCriticalPoint(-12.0, 9.0, meltScale);  // Local Maximum (D > 0, h_xx < 0)
  const beta = solveCriticalPoint(2.0, -12.8, meltScale);   // Local Minimum (D > 0, h_xx > 0)
  const gamma = solveCriticalPoint(0.4, 8.5, meltScale);    // Saddle Point  (D < 0)
  return [
    { id: 'alpha', code: 'CORE-α', type: 'local_max', drillCyclesBase: 2.0, hazard: 'High altitude & wind chill', ...alpha },
    { id: 'beta', code: 'CORE-β', type: 'local_min', drillCyclesBase: 2.0, hazard: 'Bowl curvature |h−L| stress', ...beta },
    { id: 'gamma', code: 'CORE-γ', type: 'saddle', drillCyclesBase: 2.0, hazard: 'Opposite-sign saddle shear', ...gamma }
  ];
}

/**
 * ============================================================================
 * PILLAR III: Unified Domain R, Surface/Double/Polar/Triple Integrals, Mass, G, B & I
 * ============================================================================
 */

// Base unfractured polar radius R_0(θ)
export function polarBoundaryRadius(theta, state) {
  const { meltScale, asymX, asymY } = state;
  const baseR = 34.5 * meltScale;
  const shapeMod =
    1.0 +
    0.11 * Math.cos(2 * theta - 0.45) +
    0.075 * Math.sin(3 * theta + 0.8) -
    0.045 * Math.cos(5 * theta - 0.2);
  const dirDot = Math.cos(theta) * asymX + Math.sin(theta) * asymY;
  const asymMod = Math.max(0.68, 1.0 - 0.16 * dirDot);
  return baseR * shapeMod * asymMod;
}

/**
 * Exact closed-form effective boundary radius R_eff(θ) incorporating all parabolic calving fractures.
 * Shared identically by 3D mesh builder AND polar/Cartesian integrators -> ZERO geometry mismatch!
 */
export function effectiveBoundaryRadius(theta, state) {
  let rMax = polarBoundaryRadius(theta, state);
  const fractures = state.calvingFractures || [];
  for (const frac of fractures) {
    const delta = theta - frac.angle;
    const cosD = Math.cos(delta);
    const sinD = Math.sin(delta);
    const a = frac.curvature;
    const c = frac.offset;
    // Inequality: a * sin^2(delta) * r^2 + cos(delta) * r - c <= 0
    const s2 = sinD * sinD;
    if (a * s2 < 1e-12) {
      if (cosD > 1e-12) {
        rMax = Math.min(rMax, c / cosD);
      }
    } else {
      const disc = cosD * cosD + 4 * a * c * s2;
      const rCut = (-cosD + Math.sqrt(Math.max(0, disc))) / (2 * a * s2);
      if (rCut > 0) rMax = Math.min(rMax, rCut);
    }
  }
  return Math.max(2.0, rMax);
}

// Exact domain membership predicate matching effectiveBoundaryRadius to floating-point precision
export function isInsideIcebergDomain(x, y, state) {
  const r = Math.hypot(x, y);
  const theta = Math.atan2(y, x);
  if (r > polarBoundaryRadius(theta, state)) return false;

  const fractures = state.calvingFractures || [];
  for (const frac of fractures) {
    const cosP = Math.cos(frac.angle);
    const sinP = Math.sin(frac.angle);
    const u = x * cosP + y * sinP;
    const v = -x * sinP + y * cosP;
    if (u > frac.offset - frac.curvature * v * v) return false;
  }
  return true;
}

/**
 * Submerged glacial keel depth k(x, y) > 0 (z ∈ [-k(x, y), h(x, y)]).
 * Incorporates physically modeled underwater wave-notch undercut near active calving cliff faces,
 * shared identically by both the 3D keel mesh and the triple integral V_sub & B!
 */
export function keelDepth(x, y, state) {
  const r = Math.hypot(x, y);
  const theta = Math.atan2(y, x);
  const maxR = Math.max(2.0, effectiveBoundaryRadius(theta, state));
  const radialRatio = Math.min(1.0, r / maxR);
  const edgeTaper = Math.pow(Math.max(0, 1 - Math.pow(radialRatio, 1.95)), 0.52);
  const h = rawDeckHeight(x, y, state.meltScale);
  const stalactite = 1.0 + 0.18 * Math.cos(0.16 * x) * Math.sin(0.16 * y) - 0.1 * Math.cos(0.24 * (x - y));

  // Underwater thermal wave-notch near any newly calved cliff face (geometrically unified in 3D & ∭!)
  let notchFactor = 1.0;
  const fractures = state.calvingFractures || [];
  for (const frac of fractures) {
    const cosP = Math.cos(frac.angle);
    const sinP = Math.sin(frac.angle);
    const u = x * cosP + y * sinP;
    const v = -x * sinP + y * cosP;
    const distToCliff = (frac.offset - frac.curvature * v * v) - u;
    if (distToCliff >= 0 && distToCliff < 10.0) {
      notchFactor *= 0.62 + 0.38 * (distToCliff / 10.0);
    }
  }

  return Math.max(1.2, (6.9 * h + 21.5 * state.meltScale) * edgeTaper * stalactite * notchFactor);
}

// App #33: 3D Varying Density ρ(x, y, z) in kt/m^3 (stratified ice + embedded moraine basalt inclusion)
export function iceDensityKtPerM3(x, y, z) {
  const stratified = 0.000515 - 0.0000019 * z;
  const dx = x - MORAINE_ROCK_POS.x;
  const dy = y - MORAINE_ROCK_POS.y;
  const dz = z - MORAINE_ROCK_POS.z;
  const moraineRock = 0.00041 * Math.exp(-(dx * dx + dy * dy + dz * dz) / 305);
  return Math.min(0.00112, Math.max(0.00046, stratified + moraineRock));
}

// App #31: 2D Surface Snow/Frost Density σ(x, y) in kt/m^2
export function surfaceSnowDensityKtPerM2(x, y) {
  return 0.00042 * (1 + 0.25 * Math.cos(0.08 * x) + 0.2 * Math.sin(0.08 * y));
}

// Local Cryo-Shield protection evaluation at (x, y) — Union (no double-counting!)
export function evaluateLocalCryoCooling(x, y, cryoModules, cryoPowerX) {
  const powerScale = Math.pow(Math.max(0, cryoPowerX) / 100, 0.72); // Directly tied to Lagrange x!
  let insideUnion = false;
  let maxLocalFactor = 0;
  for (const mod of cryoModules) {
    const r = Math.hypot(x - mod.x, y - mod.y);
    if (r <= CRYO_RADIUS_M) {
      insideUnion = true;
      // Smooth Gaussian falloff inside shield disk; take MAX across overlapping shields (no double-counting!)
      const f = Math.exp(-(r * r) / (2 * 8.2 * 8.2)) * (0.35 + 0.45 * powerScale);
      if (f > maxLocalFactor) maxLocalFactor = f;
    }
  }
  // Baseline hull cryo-loop cooling driven directly by reactor cryo power x
  const baseCooling = 0.22 * powerScale;
  const totalReduction = Math.min(0.78, baseCooling + maxLocalFactor * (1 - baseCooling));
  return { insideUnion, maxLocalFactor, totalReduction };
}

// Local deck surface temperature T_ice(x, y, t) in °C (spatial variation across iceberg + cryo shields)
export function localDeckTemperature(x, y, ambientTempC, navGrad, cryoModules, cryoPowerX, meltScale = 1.0) {
  const h = rawDeckHeight(x, y, meltScale);
  const gradDirX = navGrad.mag > 1e-8 ? navGrad.Tx / navGrad.mag : 0;
  const gradDirY = navGrad.mag > 1e-8 ? navGrad.Ty / navGrad.mag : 1;
  // Warm-facing rim is warmer; higher elevation is slightly cooler
  const directionalExposure = 0.032 * (x * gradDirX + y * gradDirY) * (1 + 8 * navGrad.mag);
  const elevCooling = -0.055 * h;
  const cryo = evaluateLocalCryoCooling(x, y, cryoModules, cryoPowerX);
  const cryoTempDrop = -3.8 * cryo.totalReduction;
  return {
    T_ice: ambientTempC + directionalExposure + elevCooling + cryoTempDrop,
    ...cryo
  };
}

/**
 * Master Multiple Integral, Thermal Ablation, Mass, Center of Mass G, Center of Buoyancy B,
 * Moments of Inertia I, and Simplified Hydrostatic Stability Solver (Apps #23–#36)
 *
 * Accepts optional grid resolution N (default 38, configurable for convergence testing!).
 */
export function computeIcebergIntegralsAndBalance(state, placedModules, navData = null, options = {}) {
  const N = options.gridN || 38;
  const NZ = options.gridNZ || 6;
  const L = 39;
  const step = (2 * L) / N;
  const dA = step * step;

  const cryoModules = placedModules.filter((m) => m.type === 'cryo');
  const cryoPowerX = state.cryoPowerX ?? 52;
  const ambientTempC = navData ? navData.T : oceanTemperature(state.worldX || 0, state.worldY || 0, (state.cycle || 1) - 1);
  const navGrad = navData || oceanGradient(state.worldX || 0, state.worldY || 0, (state.cycle || 1) - 1);

  let deckArea = 0;            // App #24: ∬_R 1 dA (m^2)
  let surfaceArea3D = 0;       // App #25: ∬_R √(1 + h_x^2 + h_y^2) dA (m^2)
  let topVolume = 0;           // App #26: ∬_R h(x,y) dA (m^3)
  let subVolume = 0;           // App #32: ∭_{E_sub} 1 dV (m^3)
  let cryoUnionArea = 0;       // App #28: ∬_{R ∩ ⋃ D_i} 1 dA (m^2)
  let tempIntegral = 0;        // App #29: ∬_R T_ice(x,y,t) dA (°C·m^2)
  let regionalMeltVol = 0;     // App #29: ∬_R m_surf(x,y,t) dA (m^3/cycle)
  let unshieldedMeltVol = 0;   // Reference melt without cryo shields (for comparison!)

  let snowMass = 0;            // App #31: ∬_R σ(x,y) dA (kt)
  let iceMass = 0;             // App #33: ∭_E ρ(x,y,z) dV (kt)

  // First moments of mass (kt·m)
  let Myz = 0;
  let Mxz = 0;
  let Mxy = 0;

  // Second moments about origin (parallel-axis theorem shifts accurately to B later!)
  let IxxOrigin = 0; // ∭ (y^2 + z^2) ρ dV
  let IyyOrigin = 0; // ∭ (x^2 + z^2) ρ dV
  let IzzOrigin = 0; // ∭ (x^2 + y^2) ρ dV

  // First volume moments for true Archimedes Center of Buoyancy B (m^4)
  let subBx = 0;
  let subBy = 0;
  let subBz = 0;

  // App #23: Global minimum wind-chill exposure on compact bounded domain R̄
  let bestShelterScore = Infinity;
  let bestShelterPoint = { x: 0, y: 0, z: 0, score: 0, onBoundary: false };

  for (let i = 0; i < N; i++) {
    const x = -L + (i + 0.5) * step;
    for (let j = 0; j < N; j++) {
      const y = -L + (j + 0.5) * step;
      if (!isInsideIcebergDomain(x, y, state)) continue;

      const dSurf = deckDerivatives(x, y, state.meltScale);
      const h = dSurf.z;
      const k = keelDepth(x, y, state);

      deckArea += dA;
      surfaceArea3D += dSurf.surfaceFactor * dA;
      topVolume += h * dA;
      subVolume += k * dA;

      // Local thermal field & union cryo protection
      const locT = localDeckTemperature(x, y, ambientTempC, navGrad, cryoModules, cryoPowerX, state.meltScale);
      tempIntegral += locT.T_ice * dA;
      if (locT.insideUnion) cryoUnionArea += dA;

      // Surface melt integrand m(x, y, t) scaled by true 3D surface area factor √(1 + h_x^2 + h_y^2)
      const baseTempFactor = Math.max(0.18, (ambientTempC + 3.8) / 5.2);
      const localTempFactor = Math.max(0.12, (locT.T_ice + 4.4) / 5.2);
      const mUnshielded = 0.082 * baseTempFactor * dSurf.surfaceFactor;
      const mActual = 0.082 * localTempFactor * (1 - 0.55 * locT.totalReduction) * dSurf.surfaceFactor;
      unshieldedMeltVol += mUnshielded * dA;
      regionalMeltVol += mActual * dA;

      // 2D surface snowpack mass & moments
      const dSnow = surfaceSnowDensityKtPerM2(x, y) * dA;
      snowMass += dSnow;
      Myz += x * dSnow;
      Mxz += y * dSnow;
      Mxy += h * dSnow;
      IxxOrigin += (y * y + h * h) * dSnow;
      IyyOrigin += (x * x + h * h) * dSnow;
      IzzOrigin += (x * x + y * y) * dSnow;

      // Pure submerged volume moments over z ∈ [-k, 0] (NO artificial offset!)
      const dVsub = k * dA;
      subBx += x * dVsub;
      subBy += y * dVsub;
      subBz += -0.5 * k * dVsub;

      // 3D Triple Integral over z ∈ [-k, h]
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
        IxxOrigin += (y * y + z * z) * dm;
        IyyOrigin += (x * x + z * z) * dm;
        IzzOrigin += (x * x + y * y) * dm;
      }

      // App #23: Compact-domain wind-chill exposure W(x, y)
      const windChill = 1.6 * h + 0.012 * (x * x + y * y) + 0.08 * y;
      if (windChill < bestShelterScore) {
        bestShelterScore = windChill;
        const r = Math.hypot(x, y);
        const maxR = effectiveBoundaryRadius(Math.atan2(y, x), state);
        bestShelterPoint = { x, y, z: h, score: windChill, onBoundary: maxR - r < step * 1.4 };
      }
    }
  }

  // Raw sum of individual cryo disks (strictly for demonstrating overlap & clipping savings vs union!)
  const cryoNaiveArea = cryoModules.length * Math.PI * CRYO_RADIUS_M * CRYO_RADIUS_M;
  const cryoOverlapAndClippedArea = Math.max(0, cryoNaiveArea - cryoUnionArea);

  // App #27: Polar Double Integral for Asymmetric Peripheral Rim Ablation over LIVE clipped boundary R_eff(θ)
  let polarAblationVolumeRate = 0;
  const N_THETA = 48;
  const dTheta = (Math.PI * 2) / N_THETA;
  const globalPowerFactor = Math.pow(Math.max(0, cryoPowerX) / 100, 0.72);
  const edgeTempScale = Math.max(0.22, (ambientTempC + 3.6) / 5.4);
  for (let tIdx = 0; tIdx < N_THETA; tIdx++) {
    const theta = -Math.PI + (tIdx + 0.5) * dTheta;
    const R_edge = effectiveBoundaryRadius(theta, state);
    const rIn = R_edge * 0.86;
    const rMid = 0.5 * (R_edge + rIn);
    const ex = rMid * Math.cos(theta);
    const ey = rMid * Math.sin(theta);
    const cryoEdge = evaluateLocalCryoCooling(ex, ey, cryoModules, cryoPowerX);
    const warmFactor = Math.max(0.25, 1 + 0.65 * (Math.cos(theta) * state.asymX + Math.sin(theta) * state.asymY));
    const dh = 0.14 * edgeTempScale * warmFactor * (1 - 0.5 * cryoEdge.totalReduction) * (1 - 0.12 * globalPowerFactor);
    polarAblationVolumeRate += dh * 0.5 * (R_edge * R_edge - rIn * rIn) * dTheta;
  }

  const totalMeltVolumeRate = regionalMeltVol + polarAblationVolumeRate;
  const avgDeckTempC = deckArea > 0 ? tempIntegral / deckArea : ambientTempC;
  const meltReductionRatio = unshieldedMeltVol > 0 ? Math.max(0, 1 - regionalMeltVol / unshieldedMeltVol) : 0;

  // Discrete colony modules added to mass, 1st moments, and 2nd moments (inertia)
  let modulesMass = 0;
  for (const mod of placedModules) {
    const mz = rawDeckHeight(mod.x, mod.y, state.meltScale) + 1.2;
    modulesMass += mod.massKt;
    Myz += mod.x * mod.massKt;
    Mxz += mod.y * mod.massKt;
    Mxy += mz * mod.massKt;
    IxxOrigin += (mod.y * mod.y + mz * mz) * mod.massKt;
    IyyOrigin += (mod.x * mod.x + mz * mz) * mod.massKt;
    IzzOrigin += (mod.x * mod.x + mod.y * mod.y) * mod.massKt;
  }

  const totalMassKt = Math.max(1.0, iceMass + snowMass + modulesMass);

  // App #34: Combined 3D Center of Mass G(x̄, ȳ, z̄)
  const G = {
    x: Myz / totalMassKt,
    y: Mxz / totalMassKt,
    z: Mxy / totalMassKt
  };

  // App #32: True Center of Buoyancy B purely from submerged triple integral (NO artificial offset!)
  const safeSubVol = Math.max(1.0, subVolume);
  const B = {
    x: subBx / safeSubVol,
    y: subBy / safeSubVol,
    z: subBz / safeSubVol
  };

  // Forces in MN: F_g = -M*g, F_B = ρ_sea * V_sub * g
  const maxBuoyancyKt = subVolume * SEA_DENSITY_KT_PER_M3;
  const gravityForceMN = totalMassKt * GRAVITY;     // downward magnitude (MN)
  const buoyancyForceMN = maxBuoyancyKt * GRAVITY;  // upward max capacity (MN)

  // App #35: 3D Moments of Inertia about axes through G (via Parallel Axis Theorem: I_G = I_0 - M r_G^2),
  // then shifted to rotation pivot B: I_B = I_G + M d_{GB}^2
  const IxG = Math.max(50, IxxOrigin - totalMassKt * (G.y * G.y + G.z * G.z));
  const IyG = Math.max(50, IyyOrigin - totalMassKt * (G.x * G.x + G.z * G.z));
  const IzG = Math.max(50, IzzOrigin - totalMassKt * (G.x * G.x + G.y * G.y));

  const dxGB = G.x - B.x;
  const dyGB = G.y - B.y;
  const dzGB = G.z - B.z;
  const horizontalOffset = Math.hypot(dxGB, dyGB);

  const Ix = IxG + totalMassKt * (dyGB * dyGB + dzGB * dzGB); // Roll/Pitch inertia about x-axis through B (kt·m^2)
  const Iy = IyG + totalMassKt * (dxGB * dxGB + dzGB * dzGB); // Roll/Pitch inertia about y-axis through B (kt·m^2)
  const Iz = IzG + totalMassKt * (dxGB * dxGB + dyGB * dyGB); // Yaw inertia about z-axis through B (kt·m^2)

  // App #6 & #36: Cross-Product Overturning Torque τ = (r_G − r_B) × F_g (MN·m)
  // F_g = <0, 0, -gravityForceMN> => τ = <dyGB * (-Fg), -dxGB * (-Fg), 0> = <-dyGB*Fg, dxGB*Fg, 0>
  const FgZ = -gravityForceMN;
  const torque = {
    x: dyGB * FgZ,
    y: -dxGB * FgZ,
    z: 0,
    mag: Math.hypot(dyGB * FgZ, -dxGB * FgZ)
  };

  // Simplified Rotational Response: angular acceleration α = τ / I (rad/s^2)
  const angularAccelPitch = torque.x / Iy; // rad/s^2
  const angularAccelRoll = torque.y / Ix;  // rad/s^2
  const angularAccelMag = Math.hypot(angularAccelPitch, angularAccelRoll);

  // Simplified hydrostatic stability proxy (clearly documented as linearized model!)
  const stabilityRatio = Math.max(0, 1 - horizontalOffset / CRITICAL_OFFSET_M);
  const buoyancyMarginRatio = maxBuoyancyKt > 0 ? Math.max(0, 1 - totalMassKt / maxBuoyancyKt) : 0;

  // Equilibrium tilt angles driven by torque & rotational stiffness proxy proportional to waterplane area & I
  const maxTiltRad = 0.46;
  const effectiveRightingK = Math.max(1200, deckArea * 1.45); // MN·m/rad simplified righting stiffness
  const targetRollZ = -Math.atan2(dxGB * gravityForceMN, effectiveRightingK * 2.2) * 2.35;
  const targetPitchX = Math.atan2(dyGB * gravityForceMN, effectiveRightingK * 2.2) * 2.35;

  // Angular natural frequency proxy ω_n = sqrt(K_restore / I) for physically scaled spring-damper animation
  const omegaRoll = Math.sqrt(Math.max(2.0, (effectiveRightingK * 14) / Math.max(1000, Ix)));
  const omegaPitch = Math.sqrt(Math.max(2.0, (effectiveRightingK * 14) / Math.max(1000, Iy)));

  return {
    deckArea,
    surfaceArea3D,
    cryoCoverageArea: cryoUnionArea,
    cryoUnionArea,
    cryoNaiveArea,
    cryoOverlapAndClippedArea,
    avgDeckTempC,
    regionalMeltVol,
    unshieldedMeltVol,
    meltReductionRatio,
    polarAblationVolumeRate,
    totalMeltVolumeRate,
    topVolume,
    subVolume,
    totalVolume: topVolume + subVolume,
    snowMass,
    iceMass,
    modulesMass,
    totalMassKt,
    maxBuoyancyKt,
    buoyancyReserveKt: maxBuoyancyKt - totalMassKt,
    buoyancyMarginRatio,
    gravityForceMN,
    buoyancyForceMN,
    Myz,
    Mxz,
    Mxy,
    Ix,
    Iy,
    Iz,
    G,
    B,
    dxGB,
    dyGB,
    dzGB,
    horizontalOffset,
    torque,
    angularAccelPitch,
    angularAccelRoll,
    angularAccelMag,
    omegaRoll,
    omegaPitch,
    stabilityRatio,
    isCapsized: horizontalOffset >= CRITICAL_OFFSET_M,
    isSunk: totalMassKt >= maxBuoyancyKt || deckArea < 420,
    targetRoll: Math.max(-maxTiltRad * 1.3, Math.min(maxTiltRad * 1.3, targetRollZ)),
    targetPitch: Math.max(-maxTiltRad * 1.3, Math.min(maxTiltRad * 1.3, targetPitchX)),
    bestShelterPoint,
    gridN: N,
    gridNZ: NZ
  };
}

/**
 * ============================================================================
 * PILLAR II (Part 3): Unified Constrained Optimization via Lagrange Multipliers (App #22)
 *
 * Maximize unified system utility:
 *   F(x, y) = 100 * (x / 100)^α * (y / 80)^β
 * subject to linear reactor budget constraint:
 *   g(x, y) = c1*x + c2*y = E_MAX  (1.0*x + 1.25*y = 100 MW)
 * and operational hardware bounds:
 *   x ∈ [X_MIN, X_MAX] = [10, 85] MW  =>  y ∈ [12, 72] MW
 *
 * CRITICAL SYSTEM COUPLING:
 *   - x directly governs Cryo-Shield protection strength in evaluateLocalCryoCooling() -> real melt reduction!
 *   - y directly governs thruster speed v_thrust(y) AND per-cycle battery recharge energyRecharge(y)!
 *   - Explicitly checks BOTH interior stationary point (∇F = λ∇g) AND constraint boundaries!
 * ============================================================================
 */
export function solveLagrangeOptimization(cryoPowerX, ambientTempC, gradMag, energyRatio = 0.65, cryoShieldCount = 0) {
  const E_MAX = 100; // MW total reactor thermal-electrical budget
  const c1 = 1.0;    // Cryo-Cooling cost weight
  const c2 = 1.25;   // Propulsion & Drone Recharge cost weight
  const X_MIN = 10;  // Minimum cryo-loop standby power (MW)
  const X_MAX = 85;  // Maximum cryo-loop bus rating (MW)

  // Dynamic exponents α, β respond smoothly to REAL mission conditions:
  // Warm water & active cryo shields increase weight α on cryo cooling;
  // Low battery reserve or sharp gradient needing fast escape increases weight β on propulsion/ops!
  const rawAlpha =
    0.46 +
    0.055 * ambientTempC +
    0.05 * Math.min(3, cryoShieldCount) -
    1.6 * gradMag -
    0.32 * Math.max(0, 0.55 - energyRatio);
  const alpha = Number(Math.max(0.08, Math.min(0.92, rawAlpha)).toFixed(3));
  const beta = Number((1 - alpha).toFixed(3));

  const x = Math.max(X_MIN, Math.min(X_MAX, cryoPowerX));
  const y = (E_MAX - c1 * x) / c2;

  const evalF = (px, py) =>
    px > 0 && py > 0 ? 100 * Math.pow(px / 100, alpha) * Math.pow(py / 80, beta) : 0;

  // Real physical subsystem outputs driven by (x, y) — identical formulas used in advanceCycle!
  const cryoEffectiveness = (px) => Math.pow(Math.max(0, px) / 100, 0.72);
  const thrusterSpeedFromY = (py) => 1.3 + (py / 72) * 3.8; // km/cycle
  const energyRechargeFromY = (py) => 9.0 + 0.44 * py;      // MWh/cycle

  const playerF = evalF(x, y);

  // Analytical partial derivatives ∂F/∂x and ∂F/∂y at player's (x, y)
  const Fx = (alpha * playerF) / x;
  const Fy = (beta * playerF) / y;

  // Step 1: Unconstrained Lagrange stationary point from ∇F = λ∇g => (α/x)/c1 = (β/y)/c2
  const xStat = (alpha / (alpha + beta)) * (E_MAX / c1);
  const yStat = (beta / (alpha + beta)) * (E_MAX / c2);
  const statInBounds = xStat >= X_MIN && xStat <= X_MAX;

  // Step 2: Explicitly compare all feasible candidates (interior stationary point if feasible + both boundaries!)
  const candidates = [
    { label: 'left_boundary', x: X_MIN, y: (E_MAX - c1 * X_MIN) / c2 },
    { label: 'right_boundary', x: X_MAX, y: (E_MAX - c1 * X_MAX) / c2 }
  ];
  if (statInBounds) {
    candidates.push({ label: 'interior_stationary', x: xStat, y: yStat });
  }

  let best = candidates[0];
  let bestF = evalF(best.x, best.y);
  for (const cand of candidates) {
    const val = evalF(cand.x, cand.y);
    cand.F = val;
    if (val > bestF) {
      bestF = val;
      best = cand;
    }
  }

  const xOpt = best.x;
  const yOpt = best.y;
  const optF = bestF;
  const isBoundaryOptimum = best.label !== 'interior_stationary';

  // Exact Lagrange multiplier λ* at the optimal point (for interior: Fx/c1 === Fy/c2)
  const lambdaOpt = ((alpha * optF) / xOpt) / c1;
  const efficiencyRatio = optF > 0 ? Math.min(1, playerF / optF) : 1;

  return {
    E_MAX,
    c1,
    c2,
    X_MIN,
    X_MAX,
    alpha,
    beta,
    x,
    y,
    Fx,
    Fy,
    Sx: Fx,
    Sy: Fy,
    playerF,
    playerS: playerF,
    xStat,
    yStat,
    statInBounds,
    xOpt,
    yOpt,
    optF,
    optS: optF,
    isBoundaryOptimum,
    optimumSource: best.label,
    candidates,
    lambdaOpt,
    efficiencyRatio,
    // Directly coupled physical metrics (Player vs Optimum)
    playerCryoEff: cryoEffectiveness(x),
    optCryoEff: cryoEffectiveness(xOpt),
    playerThrustSpeed: thrusterSpeedFromY(y),
    optThrustSpeed: thrusterSpeedFromY(yOpt),
    playerRechargeMWh: energyRechargeFromY(y),
    optRechargeMWh: energyRechargeFromY(yOpt)
  };
}

/**
 * ============================================================================
 * PILLAR I: 3D Vectors & Real-Time Parameterized Drone Trajectory r_phys(τ) (Apps #01–#11)
 * ============================================================================
 */
export function auroraWindVector(x, y, z, stormIntensity = 1.0, windShiftRad = 0) {
  const scale = 4.2 * stormIntensity;
  const rawX = scale * (-Math.sin(0.055 * y) + 0.35 * Math.cos(0.04 * z));
  const rawY = scale * (Math.cos(0.055 * x) * 0.85);
  const rawZ = scale * (0.22 * Math.sin(0.07 * (x + y)));
  if (Math.abs(windShiftRad) < 1e-6) return { x: rawX, y: rawY, z: rawZ };
  const c = Math.cos(windShiftRad);
  const s = Math.sin(windShiftRad);
  return {
    x: rawX * c - rawY * s,
    y: rawX * s + rawY * c,
    z: rawZ
  };
}

// Rotate a local iceberg vector by current iceberg pitch (Three.js X) and roll (Three.js Z) into world math coords
export function rotateLocalVectorByIcebergTilt(vec, tiltPitchThreeX = 0, tiltRollThreeZ = 0) {
  // Convert math (x, y, z) -> Three.js (X=x, Y=z, Z=-y)
  const tx = vec.x;
  const ty = vec.z;
  const tz = -vec.y;

  // Apply Z rotation (roll), then X rotation (pitch) matching Three.js XYZ Euler approximation for small-medium angles
  const cosR = Math.cos(tiltRollThreeZ);
  const sinR = Math.sin(tiltRollThreeZ);
  const x1 = tx * cosR - ty * sinR;
  const y1 = tx * sinR + ty * cosR;
  const z1 = tz;

  const cosP = Math.cos(tiltPitchThreeX);
  const sinP = Math.sin(tiltPitchThreeX);
  const x2 = x1;
  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  // Convert back Three.js (X, Y, Z) -> math (x=X, y=-Z, z=Y)
  return { x: x2, y: -z2, z: y2 };
}

/**
 * Computes complete 3D Drone Mission with real physical flight time T (seconds),
 * full-path terrain + building collision detection, curvature, acceleration, tilted landing angle & energy cost.
 */
export function computeDroneMission(helipadPos, padNormalLocal, options = {}) {
  const {
    apexBoost = 22,
    lateralOffset = 0,          // Player-tunable lateral control point shift (m)
    flightDurationSec = 16.0,   // Real physical flight time T (seconds)
    windComp = 0.75,
    stormIntensity = 1.0,
    windShiftRad = 0,
    state = null,
    placedModules = [],
    tiltPitch = 0,
    tiltRoll = 0,
    availableEnergyMWh = Infinity
  } = typeof options === 'number'
    ? { apexBoost: options } // graceful fallback if old signature ever called
    : options;

  const T = Math.max(6.0, Math.min(40.0, flightDurationSec));
  const P0 = SUPPLY_SHIP_POS;
  const P3 = helipadPos;

  // App #01: 3D Relative Displacement Vector Δr = P3 − P0 & Euclidean Distance
  const disp = {
    x: P3.x - P0.x,
    y: P3.y - P0.y,
    z: P3.z - P0.z
  };
  const dist = Math.hypot(disp.x, disp.y, disp.z);

  // App #02: Unit Aiming Direction Vector u_aim = Δr / ||Δr||
  const unitAim = {
    x: disp.x / Math.max(1e-6, dist),
    y: disp.y / Math.max(1e-6, dist),
    z: disp.z / Math.max(1e-6, dist)
  };

  // Horizontal unit perpendicular vector for lateral control-point shaping
  const horizDist = Math.max(1e-6, Math.hypot(disp.x, disp.y));
  const perpX = -disp.y / horizDist;
  const perpY = disp.x / horizDist;

  const midWind = auroraWindVector((P0.x + P3.x) * 0.5, (P0.y + P3.y) * 0.5, Math.max(P0.z, P3.z) + apexBoost * 0.7, stormIntensity, windShiftRad);
  const uncompensatedDriftX = midWind.x * (1 - windComp) * 2.8;
  const uncompensatedDriftY = midWind.y * (1 - windComp) * 2.8;

  // Cubic Bézier Control Points P0, P1, P2, P3
  const P1 = {
    x: P0.x + disp.x * 0.32 + perpX * lateralOffset + uncompensatedDriftX,
    y: P0.y + disp.y * 0.32 + perpY * lateralOffset + uncompensatedDriftY,
    z: 0.5 * (P0.z + P3.z) + apexBoost
  };
  const P2 = {
    x: P0.x + disp.x * 0.78 + perpX * lateralOffset * 0.75 + uncompensatedDriftX * 0.65,
    y: P0.y + disp.y * 0.78 + perpY * lateralOffset * 0.75 + uncompensatedDriftY * 0.65,
    z: P3.z + apexBoost * 0.85
  };

  // Normalized Bézier B(s) where s = τ / T ∈ [0, 1]
  const evalR = (s) => {
    const u = 1 - s;
    const b0 = u * u * u;
    const b1 = 3 * u * u * s;
    const b2 = 3 * u * s * s;
    const b3 = s * s * s;
    return {
      x: b0 * P0.x + b1 * P1.x + b2 * P2.x + b3 * P3.x,
      y: b0 * P0.y + b1 * P1.y + b2 * P2.y + b3 * P3.y,
      z: b0 * P0.z + b1 * P1.z + b2 * P2.z + b3 * P3.z
    };
  };

  // App #09: Real Physical Velocity v_phys(τ) = (1/T) B'(s) in m/s
  const evalVPhys = (s) => {
    const u = 1 - s;
    const c0 = 3 * u * u;
    const c1 = 6 * u * s;
    const c2 = 3 * s * s;
    return {
      x: (c0 * (P1.x - P0.x) + c1 * (P2.x - P1.x) + c2 * (P3.x - P2.x)) / T,
      y: (c0 * (P1.y - P0.y) + c1 * (P2.y - P1.y) + c2 * (P3.y - P2.y)) / T,
      z: (c0 * (P1.z - P0.z) + c1 * (P2.z - P1.z) + c2 * (P3.z - P2.z)) / T
    };
  };

  // App #09: Real Physical Acceleration a_phys(τ) = (1/T^2) B''(s) in m/s^2
  const evalAPhys = (s) => {
    const u = 1 - s;
    const invT2 = 1 / (T * T);
    return {
      x: (6 * u * (P2.x - 2 * P1.x + P0.x) + 6 * s * (P3.x - 2 * P2.x + P1.x)) * invT2,
      y: (6 * u * (P2.y - 2 * P1.y + P0.y) + 6 * s * (P3.y - 2 * P2.y + P1.y)) * invT2,
      z: (6 * u * (P2.z - 2 * P1.z + P0.z) + 6 * s * (P3.z - 2 * P2.z + P1.z)) * invT2
    };
  };

  // Sample trajectory over real time τ ∈ [0, T]
  const SAMPLES = 80;
  const dTau = T / SAMPLES;
  const points = [];
  let arcLength = 0;
  let maxCurvature = 0;
  let maxSpeed = 0;
  let maxAccel = 0;
  let headwindIntegral = 0; // ∫ max(0, -comp_v(W)) dτ
  let minTerrainClearance = Infinity;
  let worstTerrainSample = null;
  let minBuildingClearance = Infinity;
  let worstBuildingCollision = null;
  const dangerSamples = [];

  const nonPadModules = placedModules.filter((m) => m.type !== 'helipad');
  const meltScale = state ? state.meltScale : 1.0;

  for (let i = 0; i <= SAMPLES; i++) {
    const s = i / SAMPLES;
    const tau = s * T;
    const r = evalR(s);
    const v = evalVPhys(s);
    const a = evalAPhys(s);
    const speed = Math.hypot(v.x, v.y, v.z);     // m/s
    const accelMag = Math.hypot(a.x, a.y, a.z);  // m/s^2

    // App #11: Space Curvature κ(τ) = ||v × a|| / ||v||^3 (m^-1)
    const cx = v.y * a.z - v.z * a.y;
    const cy = v.z * a.x - v.x * a.z;
    const cz = v.x * a.y - v.y * a.x;
    const kappa = speed > 1e-5 ? Math.hypot(cx, cy, cz) / Math.pow(speed, 3) : 0;

    // Local 3D Aurora Wind vector W(r(τ)) in m/s
    const wLoc = auroraWindVector(r.x, r.y, r.z, stormIntensity, windShiftRad);
    const wDotV = wLoc.x * v.x + wLoc.y * v.y + wLoc.z * v.z;
    const windCompScalar = speed > 1e-5 ? wDotV / speed : 0; // m/s (+tailwind, -headwind)

    // Arc length L = ∫_0^T ||v(τ)|| dτ (trapezoidal quadrature)
    if (i > 0) {
      const prev = points[i - 1];
      arcLength += 0.5 * (prev.speed + speed) * dTau;
      headwindIntegral += 0.5 * (Math.max(0, -prev.windCompScalar) + Math.max(0, -windCompScalar)) * dTau;
    }

    // Full-path terrain & building safety checks (exclude final touchdown s > 0.95 right over helipad)
    let terrainClearance = Infinity;
    let buildingClearance = Infinity;
    let isDanger = kappa > DRONE_LIMITS.maxCurvatureInvM || accelMag > DRONE_LIMITS.maxAccelMS2;

    if (s > 0.04 && s < 0.95) {
      // Check against actual iceberg domain & surface elevation h(x,y)
      if (!state || isInsideIcebergDomain(r.x, r.y, state)) {
        const surfZ = rawDeckHeight(r.x, r.y, meltScale);
        terrainClearance = r.z - surfZ;
        if (terrainClearance < minTerrainClearance) {
          minTerrainClearance = terrainClearance;
          worstTerrainSample = { s, tau, r, surfZ, clearance: terrainClearance };
        }
        if (terrainClearance < DRONE_LIMITS.minTerrainClearanceM) {
          isDanger = true;
        }
      } else {
        // Also enforce water clearance over open sea (z >= 2.5m)
        terrainClearance = r.z;
        if (r.z < 2.5) {
          if (r.z < minTerrainClearance) {
            minTerrainClearance = r.z;
            worstTerrainSample = { s, tau, r, surfZ: 0, clearance: r.z };
          }
          isDanger = true;
        }
      }

      // Check clearance against every placed building (Drill derrick, Cryo tower, Ballast tank)
      for (const mod of nonPadModules) {
        const spec = MODULE_SPECS[mod.type] || { heightM: 5.0, radiusM: 2.5 };
        const hDist = Math.hypot(r.x - mod.x, r.y - mod.y);
        if (hDist < spec.radiusM + 1.6) {
          const modTopZ = rawDeckHeight(mod.x, mod.y, meltScale) + spec.heightM;
          const bClear = r.z - modTopZ;
          if (bClear < buildingClearance) buildingClearance = bClear;
          if (bClear < minBuildingClearance) {
            minBuildingClearance = bClear;
            worstBuildingCollision = { s, tau, r, modType: mod.type, clearance: bClear };
          }
          if (bClear < DRONE_LIMITS.minBuildingClearanceM) {
            isDanger = true;
          }
        }
      }
    }

    if (isDanger) dangerSamples.push(i);
    maxCurvature = Math.max(maxCurvature, kappa);
    maxSpeed = Math.max(maxSpeed, speed);
    maxAccel = Math.max(maxAccel, accelMag);

    points.push({
      s,
      t: s, // alias for renderer compatibility
      tau,
      r,
      v,
      a,
      speed,
      accelMag,
      kappa,
      wind: wLoc,
      windCompScalar,
      terrainClearance,
      buildingClearance,
      isDanger
    });
  }

  // App #03: 3D Vector Addition in consistent physical units (m/s + m/s) at midpoint
  const midSample = points[Math.floor(SAMPLES / 2)];
  const netGroundVel = {
    x: midSample.v.x + midSample.wind.x * (1 - windComp),
    y: midSample.v.y + midSample.wind.y * (1 - windComp),
    z: midSample.v.z + midSample.wind.z * (1 - windComp)
  };

  // App #05: Vector Projection of Wind W onto physical velocity v_air at midpoint (m/s)
  const vSq = Math.max(1e-6, midSample.speed * midSample.speed);
  const wDotVMid =
    midSample.wind.x * midSample.v.x +
    midSample.wind.y * midSample.v.y +
    midSample.wind.z * midSample.v.z;
  const projScalar = wDotVMid / Math.max(1e-6, midSample.speed); // m/s
  const windProjection = {
    x: (wDotVMid / vSq) * midSample.v.x,
    y: (wDotVMid / vSq) * midSample.v.y,
    z: (wDotVMid / vSq) * midSample.v.z,
    scalarComponent: projScalar,
    avgHeadwindMS: headwindIntegral / T
  };

  // App #04: Dot Product Touchdown Angle using ICEBERG-TILTED Helipad Normal n_pad_world!
  const padNormalWorld = rotateLocalVectorByIcebergTilt(padNormalLocal, tiltPitch, tiltRoll);
  const endV = points[SAMPLES].v;
  const endSpeed = Math.max(1e-6, points[SAMPLES].speed);
  const nLen = Math.max(1e-6, Math.hypot(padNormalWorld.x, padNormalWorld.y, padNormalWorld.z));
  const cosLanding = Math.max(
    -1,
    Math.min(
      1,
      (-endV.x * padNormalWorld.x - endV.y * padNormalWorld.y - endV.z * padNormalWorld.z) / (endSpeed * nLen)
    )
  );
  const landingAngleDeg = (Math.acos(cosLanding) * 180) / Math.PI;

  // App #07: 3D Helipad Plane Equation & Final Approach Clearance at s = 0.85
  const approachPt = points[Math.floor(SAMPLES * 0.85)].r;
  const planeD = -(padNormalWorld.x * P3.x + padNormalWorld.y * P3.y + padNormalWorld.z * P3.z);
  const clearanceDist =
    Math.abs(
      padNormalWorld.x * approachPt.x +
        padNormalWorld.y * approachPt.y +
        padNormalWorld.z * approachPt.z +
        planeD
    ) / nLen;

  // Real physical drone mission energy cost (MWh): scales with arc length L, integrated headwind, and wind compensation effort
  const energyCostMWh = Number(
    (5.5 + 0.088 * arcLength + 0.95 * windProjection.avgHeadwindMS + 2.0 * windComp * stormIntensity).toFixed(2)
  );

  // Comprehensive Safety Validation with explicit actionable failure reasons
  const violations = [];
  if (minTerrainClearance < DRONE_LIMITS.minTerrainClearanceM) {
    violations.push({
      code: 'terrain_collision',
      zh: `航线在 τ=${worstTerrainSample.tau.toFixed(1)}s 处距冰面净空仅 ${minTerrainClearance.toFixed(1)}m（需 ≥${DRONE_LIMITS.minTerrainClearanceM}m），请提高拱顶高度或微调横向控制点`,
      en: `Terrain clearance ${minTerrainClearance.toFixed(1)}m < ${DRONE_LIMITS.minTerrainClearanceM}m at τ=${worstTerrainSample.tau.toFixed(1)}s — raise Apex Altitude or shift Lateral Control`
    });
  }
  if (minBuildingClearance < DRONE_LIMITS.minBuildingClearanceM && worstBuildingCollision) {
    violations.push({
      code: 'building_collision',
      zh: `航线在 τ=${worstBuildingCollision.tau.toFixed(1)}s 处过于接近 ${worstBuildingCollision.modType} 设施（净空 ${minBuildingClearance.toFixed(1)}m），请绕飞或抬高航线`,
      en: `Trajectory clears ${worstBuildingCollision.modType} by only ${minBuildingClearance.toFixed(1)}m at τ=${worstBuildingCollision.tau.toFixed(1)}s — adjust lateral offset or apex`
    });
  }
  if (maxCurvature > DRONE_LIMITS.maxCurvatureInvM) {
    violations.push({
      code: 'curvature_limit',
      zh: `最大曲率 κ_max = ${maxCurvature.toFixed(4)} m⁻¹ 超出安全上限 ${DRONE_LIMITS.maxCurvatureInvM} m⁻¹，请降低横向偏置或降低过陡拱顶`,
      en: `Max curvature κ_max=${maxCurvature.toFixed(4)} m⁻¹ exceeds ${DRONE_LIMITS.maxCurvatureInvM} m⁻¹ — smooth lateral offset or apex`
    });
  }
  if (maxAccel > DRONE_LIMITS.maxAccelMS2) {
    violations.push({
      code: 'accel_limit',
      zh: `最大加速度 ‖a‖_max = ${maxAccel.toFixed(1)} m/s² 超限（≤${DRONE_LIMITS.maxAccelMS2} m/s²），请增加飞行时长 T`,
      en: `Peak acceleration ${maxAccel.toFixed(1)} m/s² > ${DRONE_LIMITS.maxAccelMS2} m/s² — increase Flight Time T`
    });
  }
  if (landingAngleDeg > DRONE_LIMITS.maxLandingAngleDeg) {
    violations.push({
      code: 'landing_angle',
      zh: `着陆夹角 θ_land = ${landingAngleDeg.toFixed(1)}° 超出 ${DRONE_LIMITS.maxLandingAngleDeg}°，请用压舱水箱配平冰山、提高拱顶或重选平缓停机坪`,
      en: `Touchdown angle ${landingAngleDeg.toFixed(1)}° > ${DRONE_LIMITS.maxLandingAngleDeg}° — counter-balance iceberg, raise apex, or move Helipad`
    });
  }
  if (energyCostMWh > availableEnergyMWh) {
    violations.push({
      code: 'insufficient_energy',
      zh: `本次空运需 ${energyCostMWh.toFixed(1)} MWh，当前储备仅 ${availableEnergyMWh.toFixed(1)} MWh（请推进周期充能或把停机坪移向补给船侧缩短弧长 L）`,
      en: `Needs ${energyCostMWh.toFixed(1)} MWh (have ${availableEnergyMWh.toFixed(1)} MWh) — advance cycle to recharge or move Helipad closer to ship`
    });
  }

  const safeFlight = violations.filter((v) => v.code !== 'insufficient_energy').length === 0;
  const canLaunch = violations.length === 0;

  return {
    P0,
    P1,
    P2,
    P3,
    flightDurationSec: T,
    apexBoost,
    lateralOffset,
    windComp,
    disp,
    dist,
    unitAim,
    midWind: midSample.wind,
    netGroundVel,
    windProjection,
    points,
    arcLength,
    maxCurvature,
    minTurnRadius: maxCurvature > 1e-6 ? 1 / maxCurvature : Infinity,
    maxSpeed,
    maxAccel,
    padNormalWorld,
    landingAngleDeg,
    planeEquation: { nx: padNormalWorld.x, ny: padNormalWorld.y, nz: padNormalWorld.z, d: planeD },
    clearanceDist,
    minTerrainClearance: Number.isFinite(minTerrainClearance) ? minTerrainClearance : 99,
    minBuildingClearance: Number.isFinite(minBuildingClearance) ? minBuildingClearance : 99,
    worstTerrainSample,
    worstBuildingCollision,
    dangerSamples,
    energyCostMWh,
    fuelCostMW: energyCostMWh, // compatibility alias
    violations,
    safeFlight,
    safeLanding: safeFlight,
    canLaunch
  };
}
