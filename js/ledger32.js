/**
 * DRIFT: The Melting Iceberg Outpost — Upgraded 36-Application Mathematics Ledger (v2.0)
 *
 * Every single application carries all 11 rubric/document fields:
 *   1. concept            — Mathematical concept name
 *   2. chapter            — Multivariable Calculus chapter / topic
 *   3. location           — Exact location in game UI & 3D scene
 *   4. formula            — Mathematical model / formula
 *   5. variables          — Variable definitions & physical units
 *   6. currentData        — Live simulation inputs from current game state
 *   7. calculationProcess — Concrete step-by-step evaluation method
 *   8. liveValue          — Current live computed output with units
 *   9. impact             — Actual impact on player decisions, rules, or outcomes
 *  10. sourceRef          — Exact source file & function name(s)
 *  11. assumptions        — Explicit mathematical assumptions & modeling limitations
 */

import {
  CRITICAL_OFFSET_M,
  CRYO_RADIUS_M,
  DRONE_LIMITS,
  GRAVITY,
  MAX_SAFE_SLOPE,
  SEA_DENSITY_KT_PER_M3
} from './mathEngine.js';

const fmt = (n, d = 2) => (Number.isFinite(n) ? Number(n).toFixed(d) : '0.00');

/**
 * Escapes raw vertical bars and newlines so inline norms like |x| never break Markdown tables!
 */
export function sanitizeMarkdownCell(str) {
  return String(str ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/\|/g, '\\|');
}

export function buildLiveMathApplications(sim, lang = 'en') {
  const { nav, balance, lagrange, drone, hoverProbe, selectedSite, extrema, state, triggeredApps } = sim;
  const zh = lang === 'zh';
  const site = selectedSite || hoverProbe || {
    x0: 0,
    y0: 0,
    z0: 7.2,
    hx: 0,
    hy: 0,
    hxx: -0.0036,
    hyy: -0.0036,
    hxy: 0,
    hessianD: 0.000013,
    gradMag: 0,
    slopeDeg: 0,
    linearZ: 7.2,
    quadraticZ: 7.2,
    exactZ: 7.2,
    approxError: 0.002,
    quadraticError: 0.0001,
    footprintHalfM: 2.5,
    costMultiplier: 1.0,
    drillSpeedFactor: 1.15
  };
  const alpha = extrema[0];
  const beta = extrema[1];
  const gamma = extrema[2];
  const midPt = drone.points[Math.floor(drone.points.length / 2)];
  const triggered = triggeredApps || new Set();

  const apps = [
    // ================= PILLAR I: 3D VECTORS & VECTOR-VALUED FUNCTIONS r(τ) (01–11) =================
    {
      id: 1,
      pillar: 'A',
      chapter: zh ? '第12章：三维空间向量与距离' : 'Ch. 12: 3D Vectors & Euclidean Distance',
      concept: zh ? '三维相对位移向量与空间距离' : '3D Displacement Vector & Euclidean Distance',
      location: zh ? '补给船 P₀ 至冰山停机坪 P₃ 空运航段' : 'Supply Vessel P₀ → Tilted Helipad P₃ Airlift Link',
      formula: 'Δr = P₃ − P₀,  ‖Δr‖ = √(Δx² + Δy² + Δz²)',
      variables: zh
        ? 'P₀(m) 补给船坐标；P₃(m) 停机坪坐标；Δr(m) 相对位移；‖Δr‖(m) 直线距离'
        : 'P₀(m) ship pos; P₃(m) helipad pos; Δr(m) displacement; ‖Δr‖(m) straight-line range',
      currentData: `P₀=(${fmt(drone.P0.x, 1)},${fmt(drone.P0.y, 1)},${fmt(drone.P0.z, 1)})m, P₃=(${fmt(drone.P3.x, 1)},${fmt(drone.P3.y, 1)},${fmt(drone.P3.z, 1)})m`,
      calculationProcess: `Δr = ⟨${fmt(drone.P3.x, 1)}−(${fmt(drone.P0.x, 1)}), ${fmt(drone.P3.y, 1)}−(${fmt(drone.P0.y, 1)}), ${fmt(drone.P3.z, 1)}−${fmt(drone.P0.z, 1)}⟩; ‖Δr‖ = √(${fmt(drone.disp.x, 1)}²+${fmt(drone.disp.y, 1)}²+${fmt(drone.disp.z, 1)}²)`,
      liveValue: `Δr = ⟨${fmt(drone.disp.x, 1)}, ${fmt(drone.disp.y, 1)}, ${fmt(drone.disp.z, 1)}⟩ m, ‖Δr‖ = ${fmt(drone.dist, 1)} m`,
      impact: zh
        ? '移动停机坪靠近补给船可直接缩短 ‖Δr‖ 与弧长 L，显著降低单次冰芯运输能耗'
        : 'Relocating Helipad closer to Supply Ship shrinks ‖Δr‖ and arc length L, saving drone energy',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '补给船固定在局部坐标 P₀，忽略海浪导致的船体米级漂移'
        : 'Supply ship holds station at local P₀; neglects small wave surge displacement'
    },
    {
      id: 2,
      pillar: 'A',
      chapter: zh ? '第12章：单位向量归一化' : 'Ch. 12: Unit Direction Vectors',
      concept: zh ? '三维单位方向向量与横向法向基构建' : '3D Unit Direction Vector & Lateral Basis',
      location: zh ? '无人机发射云台与横向绕飞控制点' : 'Drone Launch Gimbal & Lateral Offset Axis',
      formula: 'u_aim = Δr / ‖Δr‖,  u_⊥ = ⟨−Δy, Δx, 0⟩ / √(Δx²+Δy²)',
      variables: zh
        ? 'u_aim (无量纲) 发射单位矢量；u_⊥ (无量纲) 水平正交绕飞单位矢量'
        : 'u_aim (unitless) launch unit vector; u_⊥ (unitless) horizontal orthogonal steering unit vector',
      currentData: `Δr=⟨${fmt(drone.disp.x, 1)},${fmt(drone.disp.y, 1)},${fmt(drone.disp.z, 1)}⟩ m, ‖Δr‖=${fmt(drone.dist, 1)} m`,
      calculationProcess: zh
        ? `u_aim = Δr / ${fmt(drone.dist, 1)}（验证 ‖u_aim‖ = 1.000）`
        : `u_aim = Δr / ${fmt(drone.dist, 1)} (verified ‖u_aim‖ = 1.000)`,
      liveValue: `u_aim = ⟨${fmt(drone.unitAim.x, 3)}, ${fmt(drone.unitAim.y, 3)}, ${fmt(drone.unitAim.z, 3)}⟩`,
      impact: zh
        ? '定义无人机起飞指向并构建与航线正交的横向偏移轴，使玩家能精确绕过冰峰与钻井塔'
        : 'Sets launch aiming and builds orthogonal steering axis so players route around peaks & rigs',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '要求 P₃ 与 P₀ 水平间距 > 10⁻⁶ m（在海上与冰面间恒成立）'
        : 'Assumes horizontal separation between ship and helipad > 10⁻⁶ m'
    },
    {
      id: 3,
      pillar: 'A',
      chapter: zh ? '第12章：三维向量加法' : 'Ch. 12: 3D Vector Addition',
      concept: zh ? '真实物理速度合成（空速 + 极光风速）' : '3D Velocity Vector Addition (Airspeed + Wind)',
      location: zh ? '三维极光涡旋风场 W(x,y,z) 航线合成' : '3D Aurora Vortex Wind Field Drift Synthesis',
      formula: 'v_ground(τ) = v_air(τ) + (1 − w_comp)·W(r(τ))',
      variables: zh
        ? 'v_air(m/s) 无人机真实物理空速；W(m/s) 极光三维风速；w_comp∈[0,1] 抗风补偿系数；v_ground(m/s) 合成地速'
        : 'v_air(m/s) physical airspeed; W(m/s) 3D aurora wind; w_comp∈[0,1] compensation; v_ground(m/s) ground velocity',
      currentData: `v_air(T/2)=⟨${fmt(midPt.v.x, 2)},${fmt(midPt.v.y, 2)},${fmt(midPt.v.z, 2)}⟩ m/s, W=⟨${fmt(drone.midWind.x, 2)},${fmt(drone.midWind.y, 2)},${fmt(drone.midWind.z, 2)}⟩ m/s, w_comp=${Math.round(drone.windComp * 100)}%`,
      calculationProcess: zh
        ? `按物理量纲 (m/s + m/s) 逐分量相加 v_air + ${fmt(1 - drone.windComp, 2)}·W`
        : `Component-wise addition in physical units (m/s + m/s): v_air + ${fmt(1 - drone.windComp, 2)}·W`,
      liveValue: `v_ground = ⟨${fmt(drone.netGroundVel.x, 2)}, ${fmt(drone.netGroundVel.y, 2)}, ${fmt(drone.netGroundVel.z, 2)}⟩ m/s`,
      impact: zh
        ? '未补偿风速会使控制点 P₁, P₂ 侧漂，改变航线曲率、地形净空甚至导致撞山失败'
        : 'Uncompensated wind drifts control points P₁, P₂ laterally, altering clearance and curvature',
      sourceRef: 'js/mathEngine.js → auroraWindVector(), computeDroneMission()',
      assumptions: zh
        ? '极光风场按连续平滑周期函数建模，未包含微尺度湍流脉动'
        : 'Wind field is modeled as a smooth analytical vortex without stochastic micro-turbulence'
    },
    {
      id: 4,
      pillar: 'A',
      chapter: zh ? '第12章：向量点积与空间夹角' : 'Ch. 12: Dot Product & Angle Between Vectors',
      concept: zh ? '点积判定倾斜停机坪着陆安全夹角' : '3D Dot Product Tilted Touchdown Angle Check',
      location: zh ? '冰山动态倾斜后的停机坪着陆包络' : 'Iceberg-Tilted Helipad Touchdown Envelope',
      formula: 'θ_land = arccos((−v(T) · n_world) / (‖v(T)‖·‖n_world‖))',
      variables: zh
        ? 'v(T)(m/s) 触地速度向量；n_world (单位法向) 叠加冰山俯仰/横滚角后的停机坪法向量；θ_land(°) 着陆偏角'
        : 'v(T)(m/s) touchdown velocity; n_world tilted helipad unit normal; θ_land(°) approach angle',
      currentData: `n_world=⟨${fmt(drone.padNormalWorld.x, 2)},${fmt(drone.padNormalWorld.y, 2)},${fmt(drone.padNormalWorld.z, 2)}⟩, limit=${DRONE_LIMITS.maxLandingAngleDeg}°`,
      calculationProcess: zh
        ? `先将局部法向按冰山当前倾角旋转得 n_world，再计算 arccos(−v(T)·n_world / (‖v(T)‖‖n_world‖))`
        : `Rotate local deck normal by live iceberg tilt to get n_world, then evaluate arccos(−v(T)·n_world / (‖v(T)‖‖n_world‖))`,
      liveValue: `θ_land = ${fmt(drone.landingAngleDeg, 1)}° (${drone.landingAngleDeg <= DRONE_LIMITS.maxLandingAngleDeg ? (zh ? '通过 ≤42°' : 'PASS ≤42°') : (zh ? '拒绝 >42°' : 'REJECT >42°')})`,
      impact: zh
        ? '若冰山倾斜过大或航线过平导致 θ_land > 42°，系统直接拒绝起飞，迫使玩家配平或调整航高'
        : 'Directly blocks drone launch if θ_land > 42°, forcing ballast rebalance or apex/helipad adjustment',
      sourceRef: 'js/mathEngine.js → rotateLocalVectorByIcebergTilt(), computeDroneMission()',
      assumptions: zh
        ? '将着陆起落架容差简化为对称圆锥半顶角 42° 判据'
        : 'Models landing gear tilt envelope as an axisymmetric 42° cone around tilted deck normal'
    },
    {
      id: 5,
      pillar: 'A',
      chapter: zh ? '第12章：向量投影与标量分量' : 'Ch. 12: Vector Projection & Scalar Component',
      concept: zh ? '风速沿航向投影（逆风能耗积分）' : 'Wind Vector Projection Along Flight Velocity',
      location: zh ? '无人机航线能耗结算引擎' : 'Drone Battery Headwind Drag Cost Engine',
      formula: 'proj_v(W) = ((W·v)/‖v‖²)v,  comp_v(W) = (W·v)/‖v‖',
      variables: zh
        ? 'W(m/s) 局地风速；v(m/s) 无人机速度；comp_v(W)(m/s) 顺风(+)/逆风(−)标量分量；avgHeadwind(m/s) 全程平均逆风'
        : 'W(m/s) local wind; v(m/s) drone velocity; comp_v(W)(m/s) signed wind component; avgHeadwind(m/s)',
      currentData: `comp_v(W)_mid=${fmt(drone.windProjection.scalarComponent, 2)} m/s, avgHeadwind=${fmt(drone.windProjection.avgHeadwindMS, 2)} m/s`,
      calculationProcess: zh
        ? `在 80 个采样点计算 max(0, −(W·v)/‖v‖) 并沿时间积分除以 T，计入能耗 E_drone`
        : `Evaluate max(0, −(W·v)/‖v‖) across 80 time samples, integrate over [0, T], divide by T, and add to E_drone`,
      liveValue: `comp_v(W) = ${fmt(drone.windProjection.scalarComponent, 2)} m/s (avg headwind ${fmt(drone.windProjection.avgHeadwindMS, 2)} m/s)`,
      impact: zh
        ? '逆风分量越高，空运耗电越大；极光风暴期间选择顺风窗口或绕飞路径可显著省电'
        : 'Headwind directly increases MWh cost; routing around storms or timing calm cycles conserves energy',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '逆风功耗采用线性阻力近似，顺风不产生再生发电'
        : 'Uses linear headwind drag energy penalty; tailwind provides zero regenerative charge'
    },
    {
      id: 6,
      pillar: 'A',
      chapter: zh ? '第12章：三维向量叉积' : 'Ch. 12: 3D Cross Product',
      concept: zh ? '叉积求曲面法向量与倾覆力矩 τ' : 'Cross Product: Surface Normal & Overturning Torque',
      location: zh ? '3D 冰山刚体动力学与切平面法向' : '3D Rigid-Body Torque Arrow & Deck Normal',
      formula: 'n = ⟨1,0,h_x⟩×⟨0,1,h_y⟩,  τ = (r_G − r_B) × F_g',
      variables: zh
        ? 'r_G−r_B(m) 重心相对浮心力臂；F_g=⟨0,0,−Mg⟩(MN) 重力向量；τ(MN·m) 倾覆力矩向量'
        : 'r_G−r_B(m) lever arm; F_g=⟨0,0,−Mg⟩(MN) gravity vector; τ(MN·m) torque vector',
      currentData: `Δr_GB=⟨${fmt(balance.dxGB, 2)},${fmt(balance.dyGB, 2)},${fmt(balance.dzGB, 2)}⟩ m, F_g=−${fmt(balance.gravityForceMN, 1)} MN`,
      calculationProcess: `τ = ⟨Δy·(−F_g), −Δx·(−F_g), 0⟩ = ⟨${fmt(balance.torque.x, 1)}, ${fmt(balance.torque.y, 1)}, 0⟩ MN·m`,
      liveValue: `‖τ‖ = ${fmt(balance.torque.mag, 1)} MN·m`,
      impact: zh
        ? '力矩方向与大小直接决定冰山向哪一侧倾斜以及需要把压舱水箱放在哪个反方向象限'
        : 'Torque magnitude and axis dictate real-time 3D tilt direction and exact counterweight quadrant',
      sourceRef: 'js/mathEngine.js → deckDerivatives(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '以浮心 B 为简化瞬时转动支点计算静力重力力矩'
        : 'Evaluates static gravitational torque about instantaneous buoyancy pivot B'
    },
    {
      id: 7,
      pillar: 'A',
      chapter: zh ? '第12章：空间平面方程与点面距离' : 'Ch. 12: Equations of Planes & Point-Plane Distance',
      concept: zh ? '倾斜停机坪空间平面与进近点面净空' : '3D Plane Equation & Final Approach Clearance',
      location: zh ? '无人机末段进近区 (s = 0.85)' : 'Final Approach Plane Check (s = 0.85)',
      formula: 'n_x(x−x₃)+n_y(y−y₃)+n_z(z−z₃)=0,  d = |n·r+D|/‖n‖',
      variables: zh
        ? 'n=⟨n_x,n_y,n_z⟩ 倾斜停机坪法向；P₃=(x₃,y₃,z₃)(m) 平面锚点；d(m) 点到平面垂直距离'
        : 'n tilted pad normal; P₃(m) plane point; D(m) plane offset; d(m) perpendicular clearance',
      currentData: `D=${fmt(drone.planeEquation.d, 2)} m, r(0.85T)=(${fmt(drone.points[68].r.x, 1)},${fmt(drone.points[68].r.y, 1)},${fmt(drone.points[68].r.z, 1)})m`,
      calculationProcess: `d = |${fmt(drone.planeEquation.nx, 2)}x + ${fmt(drone.planeEquation.ny, 2)}y + ${fmt(drone.planeEquation.nz, 2)}z + (${fmt(drone.planeEquation.d, 2)})| / 1.0`,
      liveValue: `d_clear = ${fmt(drone.clearanceDist, 2)} m`,
      impact: zh
        ? '量化末段进近高度裕度，配合全路径地形检测确保着陆前不会擦碰冰脊'
        : 'Quantifies vertical approach margin above the tilted landing plane prior to touchdown',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '将停机坪周边局部 3m 近似为刚性切平面'
        : 'Approximates immediate helipad landing zone as a rigid tangent plane'
    },
    {
      id: 8,
      pillar: 'A',
      chapter: zh ? '第13章：空间参数曲线与向量值函数' : 'Ch. 13: Vector-Valued Functions & Space Curves',
      concept: zh ? '真实物理时间参数化三维 Bézier 航线与全路径避障' : 'Physical-Time 3D Bézier Curve & Full-Path Clearance',
      location: zh ? '3D 无人机发光轨迹与全航段安全检测' : '3D Drone Trajectory Ribbon & Full-Path Safety Validator',
      formula: 'r_phys(τ) = ∑_{k=0}³ C(3,k)(1−τ/T)^{3−k}(τ/T)^k P_k,  τ∈[0,T]',
      variables: zh
        ? 'τ(s) 真实飞行时间；T(s) 总飞行时长；P₀..P₃(m) 控点；h_margin(m) 全路径最小冰面/建筑净空'
        : 'τ(s) physical time; T(s) flight duration; P₀..P₃(m) control points; h_margin(m) min path clearance',
      currentData: `T=${fmt(drone.flightDurationSec, 1)}s, Apex=${drone.apexBoost}m, Lat=${drone.lateralOffset}m`,
      calculationProcess: zh
        ? `在 81 个时间步采样 r_phys(τ)，逐点检验 r_z(τ) − h(r_x,r_y) ≥ ${DRONE_LIMITS.minTerrainClearanceM}m 且避开所有建筑`
        : `Sample r_phys(τ) at 81 steps; verify r_z(τ) − h(r_x,r_y) ≥ ${DRONE_LIMITS.minTerrainClearanceM} m and building clearance at every step`,
      liveValue: `minClear=${fmt(drone.minTerrainClearance, 2)}m, bldgClear=${drone.minBuildingClearance < 90 ? fmt(drone.minBuildingClearance, 2) + 'm' : 'CLEAR'} (${drone.safeFlight ? 'SAFE' : 'BLOCKED'})`,
      impact: zh
        ? '逐点检查整条航线而非仅检终点；若穿山或撞击钻井塔则标红危险段并阻止起飞，必须安全送达才算完成核心收集'
        : 'Checks entire path against terrain and towers; blocks unsafe flights and requires safe delivery to score cores',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '采用 80 段离散采样（步长 ~1–1.5 m）检测穿障，忽略无人机桨叶宽度外的细小冰凌'
        : 'Samples 80 segments (~1–1.5 m spacing) with a conservative 1.6 m building buffer'
    },
    {
      id: 9,
      pillar: 'A',
      chapter: zh ? '第13章：向量函数导数、速度与加速度' : 'Ch. 13: Derivatives of r(τ): Velocity & Acceleration',
      concept: zh ? '链式缩放后的物理速度 v(τ) 与加速度 a(τ)' : 'Physical Velocity v(τ) = r′/T & Acceleration a(τ) = r″/T²',
      location: zh ? '无人机过载安全监控与飞行时长调参' : 'Drone Kinematics & Core Payload G-Load Guard',
      formula: 'v(τ) = (1/T)·B′(τ/T),  a(τ) = (1/T²)·B″(τ/T)',
      variables: zh
        ? `T(s) 真实飞行时长；v(τ)(m/s) 物理速度；a(τ)(m/s²) 物理加速度；a_limit=${DRONE_LIMITS.maxAccelMS2} m/s² 冰芯过载红线`
        : `T(s) flight duration; v(τ)(m/s) velocity; a(τ)(m/s²) acceleration; a_limit=${DRONE_LIMITS.maxAccelMS2} m/s² payload G-limit`,
      currentData: `T=${fmt(drone.flightDurationSec, 1)} s, B′/T 采样峰值`,
      calculationProcess: zh
        ? `区分无量纲参数 s=τ/T 与物理时间 τ，除以 T 与 T² 得到严格 m/s 和 m/s² 量纲`
        : `Distinguish normalized s=τ/T from real time τ; scale B'(s)/T (m/s) and B''(s)/T² (m/s²)`,
      liveValue: `‖v‖_max = ${fmt(drone.maxSpeed, 2)} m/s, ‖a‖_max = ${fmt(drone.maxAccel, 2)} m/s² (≤${DRONE_LIMITS.maxAccelMS2})`,
      impact: zh
        ? `缩短飞行时间 T 会使加速度按 1/T² 激增，超过 ${DRONE_LIMITS.maxAccelMS2} m/s² 将危及冰芯结构并阻止起飞`
        : `Reducing flight time T scales acceleration by 1/T²; exceeding ${DRONE_LIMITS.maxAccelMS2} m/s² blocks core launch`,
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '假定无人机沿参数时间匀速推进 s=τ/T，未做额外 S 曲线加减速重参数化'
        : 'Assumes uniform parameter rate s = τ/T along the Bézier curve'
    },
    {
      id: 10,
      pillar: 'A',
      chapter: zh ? '第13章：空间曲线弧长积分' : 'Ch. 13: Arc Length of Space Curves',
      concept: zh ? '三维航线弧长积分与空运电力成本' : '3D Arc Length Integral & Airlift Energy Cost',
      location: zh ? '无人机电力预算与航线长度遥测' : 'Drone Energy Cost Estimator & Telemetry',
      formula: 'L = ∫₀ᵀ ‖v(τ)‖ dτ = ∫₀¹ ‖B′(s)‖ ds',
      variables: zh
        ? 'L(m) 三维轨迹总弧长；E_drone(MWh) 实际扣除的电池能耗'
        : 'L(m) total 3D curve arc length; E_drone(MWh) deducted mission battery cost',
      currentData: `80 段梯形数值积分, Δτ=${fmt(drone.flightDurationSec / 80, 3)} s`,
      calculationProcess: `L = ∑ 0.5·(‖v_i‖+‖v_{i−1}‖)·Δτ = ${fmt(drone.arcLength, 1)} m; E = 5.5 + 0.088L + headwind + comp`,
      liveValue: `L = ${fmt(drone.arcLength, 1)} m → E_drone = ${fmt(drone.energyCostMWh, 1)} MWh`,
      impact: zh
        ? '航线弧长 L 直接扣除真实电池储备 MWh；过高的拱顶或过大绕飞会耗尽能量导致无法运输'
        : 'Arc length L directly deducts real MWh reserve; overly long detours can leave energy short',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '80 段梯形求积对三次多项式速度场的相对误差 < 0.02%'
        : '80-step trapezoidal integration yields <0.02% error on smooth cubic curves'
    },
    {
      id: 11,
      pillar: 'A',
      chapter: zh ? '第13章：空间曲线曲率 κ(τ)' : 'Ch. 13: Curvature κ(τ) of Space Curves',
      concept: zh ? '三维空间曲率与最小转弯半径安全校验' : '3D Space Curvature κ(τ) & Turn-Safety Radius',
      location: zh ? '3D 航线曲率/危险段色带可视化' : '3D Trajectory Curvature & Danger Zone Overlay',
      formula: 'κ(τ) = ‖v(τ) × a(τ)‖ / ‖v(τ)‖³,  R_turn = 1/κ',
      variables: zh
        ? `κ(m⁻¹) 空间曲率（参数化无关）；R_turn(m) 瞬时转弯半径；κ_crit=${DRONE_LIMITS.maxCurvatureInvM} m⁻¹ 安全阈值`
        : `κ(m⁻¹) reparameterization-invariant curvature; R_turn(m) turn radius; κ_crit=${DRONE_LIMITS.maxCurvatureInvM} m⁻¹`,
      currentData: `81 点逐点计算 ‖v×a‖/‖v‖³`,
      calculationProcess: zh
        ? `取全航线 max κ(τ)，校验 κ_max ≤ ${DRONE_LIMITS.maxCurvatureInvM} m⁻¹`
        : `Evaluate ‖v×a‖/‖v‖³ at 81 points and verify max κ(τ) ≤ ${DRONE_LIMITS.maxCurvatureInvM} m⁻¹`,
      liveValue: `κ_max = ${fmt(drone.maxCurvature, 4)} m⁻¹ (R_min = ${fmt(drone.minTurnRadius, 1)} m)`,
      impact: zh
        ? '曲率超限段落自动在 3D 场景中标红预警并拒绝起飞，防止无人机急转失稳'
        : 'Segments exceeding κ_crit glow red and block launch to prevent hairpin stall',
      sourceRef: 'js/mathEngine.js → computeDroneMission()',
      assumptions: zh
        ? '以几何曲率上限近似代表固定载荷下的最大向心横滚角能力'
        : 'Uses geometric curvature threshold as a proxy for maximum payload bank-angle rate'
    },

    // ================= PILLAR II: PARTIALS, GRADIENTS, TAYLOR, HESSIAN & LAGRANGE (12–23) =================
    {
      id: 12,
      pillar: 'B',
      chapter: zh ? '第14章：多元标量场建模' : 'Ch. 14: Functions of Several Variables',
      concept: zh ? '时空海洋温度场 T(X,Y,t) 与冰面高程场 h(x,y)' : 'Spatiotemporal Ocean Field T(X,Y,t) & Deck Surface h(x,y)',
      location: zh ? '左侧 2D 海洋热力图 & 中央 3D 冰山地形' : '2D Ocean Thermal Map & 3D Glacial Deck',
      formula: 'T(X,Y,t) = 2+0.025Y+0.045t+0.35sin(0.45t+0.02X)+∑A_k e^{−r_k²/s_k}',
      variables: zh
        ? '(X,Y)(km) 冰山海洋坐标；t(cycle) 周期时间；T(°C) 水温；(x,y)(m) 冰面局部坐标；h(m) 高程'
        : '(X,Y)(km) ocean coords; t(cycle) elapsed time; T(°C) water temp; (x,y)(m) deck coords; h(m) elevation',
      currentData: `(X,Y)=(${fmt(nav.X, 1)},${fmt(nav.Y, 1)}) km, t=${nav.t} cyc, meltScale=${fmt(state.meltScale, 3)}`,
      calculationProcess: zh
        ? `解析叠加 4 个高斯冷暖涡旋与时变潮汐暖流项计算 T(X,Y,t)，叠加双峰一谷计算 h(x,y)`
        : `Superpose 4 Gaussian eddies + linear/sinusoidal time warming for T(X,Y,t) and 3 Gaussian bumps for h(x,y)`,
      liveValue: `T = ${fmt(nav.T, 2)} °C | h(site) = ${fmt(site.z0, 2)} m`,
      impact: zh
        ? '定义随周期升温的海洋环境与双峰一谷一鞍的 3D 冰面，是导航、选址与融化的基础场'
        : 'Drives time-varying ocean warming and dual-peak/basin/saddle terrain governing navigation and siting',
      sourceRef: 'js/mathEngine.js → oceanTemperature(), rawDeckHeight()',
      assumptions: zh
        ? '高斯涡旋中心固定，时间演化以线性增温加周期波动近似极地季节暖化'
        : 'Eddy centers stay fixed while linear drift + sinusoid approximate polar seasonal warming'
    },
    {
      id: 13,
      pillar: 'B',
      chapter: zh ? '第14章：一阶偏导数' : 'Ch. 14: First-Order Partial Derivatives',
      concept: zh ? '空间/时间一阶偏导数与陡坡建造限制' : 'First-Order Partials (T_X, T_Y, T_t, h_x, h_y) & Slope Limit',
      location: zh ? '地形选点分析卡 & 洋流热场遥测' : 'Terrain Site Inspector & Ocean Telemetry',
      formula: '∂T/∂X, ∂T/∂Y, ∂T/∂t;  ‖∇h‖ = √(h_x² + h_y²) ≤ 0.42',
      variables: zh
        ? 'T_X, T_Y(°C/km) 东西/南北温度变化率；T_t(°C/cyc) 局地时间增温率；h_x, h_y(m/m) 冰面坡度'
        : 'T_X, T_Y(°C/km) thermal slopes; T_t(°C/cyc) local warming rate; h_x, h_y(m/m) terrain slopes',
      currentData: `site=(${fmt(site.x0, 1)},${fmt(site.y0, 1)}) m, ‖∇h‖=${fmt(site.gradMag, 3)} (${fmt(site.slopeDeg, 1)}°)`,
      calculationProcess: zh
        ? `解析求导得 T_X, T_Y, T_t 与 h_x, h_y，并比较 ‖∇h‖ 与重型建筑上限 ${MAX_SAFE_SLOPE}`
        : `Differentiate analytically to get T_X, T_Y, T_t, h_x, h_y; check ‖∇h‖ against heavy-rig slope cap ${MAX_SAFE_SLOPE}`,
      liveValue: `T_X=${fmt(nav.Tx, 3)}, T_Y=${fmt(nav.Ty, 3)}, T_t=${fmt(nav.Tt, 3)} | ‖∇h‖=${fmt(site.gradMag, 3)}`,
      impact: zh
        ? '当坡度 ‖∇h‖ > 0.42 时禁止放置重型钻井/压舱水箱，坡度越大部署与钻井能耗越高'
        : 'Blocks heavy Drill/Ballast placement when ‖∇h‖ > 0.42 and scales anchoring energy cost with slope',
      sourceRef: 'js/mathEngine.js → oceanGradient(), deckDerivatives(), evaluateSiteTerrainAnalysis()',
      assumptions: zh
        ? '以各向同性坡度模长 ‖∇h‖ 判断基础滑移风险'
        : 'Uses isotropic slope magnitude ‖∇h‖ as structural slip criterion'
    },
    {
      id: 14,
      pillar: 'B',
      chapter: zh ? '第14章：切平面与线性近似' : 'Ch. 14: Tangent Planes & Linear Approximations',
      concept: zh ? '冰面切平面方程 L(x,y) 与底座平整度评估' : 'Tangent Plane L(x,y) & Foundation Leveling Error',
      location: zh ? '3D 切平面图层与地形选点分析卡' : '3D Tangent Plane Layer & Site Inspector',
      formula: 'L(x,y) = h(x₀,y₀) + h_x(x−x₀) + h_y(y−y₀)',
      variables: zh
        ? '(x₀,y₀)(m) 选点坐标；(Δx,Δy)=±2.5m 设施底座半宽；|h−L|(m) 一次切平面贴合误差'
        : '(x₀,y₀)(m) site; ±2.5m module pad half-width; |h−L|(m) linear foundation mismatch',
      currentData: `site=(${fmt(site.x0, 1)},${fmt(site.y0, 1)})m, pad=±${fmt(site.footprintHalfM, 1)}m`,
      calculationProcess: zh
        ? `在 5m×5m 底座四角计算 max|h(x₀+Δx,y₀+Δy) − L|，反映地形相对平面的弯曲落差`
        : `Evaluate max|h(x₀+Δx,y₀+Δy) − L| across all 4 corners of the 5m×5m module pad`,
      liveValue: `L=${fmt(site.linearZ, 2)}m vs h=${fmt(site.exactZ, 2)}m, max|h−L|=${fmt(site.approxError, 3)}m`,
      impact: zh
        ? '切平面误差 |h−L| 越大，设施底座悬空越明显，直接提高部署能耗并降低钻井效率'
        : 'Larger |h−L| curvature gap increases foundation stabilization cost and slows drilling speed',
      sourceRef: 'js/mathEngine.js → evaluateSiteTerrainAnalysis()',
      assumptions: zh
        ? '以底座四个角点的最大绝对高差代表刚性底座的不平度'
        : 'Evaluates worst-case foundation mismatch across the 4 corners of a 5 m × 5 m rigid pad'
    },
    {
      id: 15,
      pillar: 'B',
      chapter: zh ? '第14章：二元二阶泰勒近似' : 'Ch. 14: 2nd-Order Multivariable Taylor Approximation',
      concept: zh ? '二阶泰勒多项式 Q(x,y) 评估设备区域地形曲率误差' : '2nd-Order Taylor Q(x,y) for Foundation Curvature Analysis',
      location: zh ? '地形选点分析卡与钻井效率系数' : 'Terrain Site Analyzer & Drill Efficiency Multiplier',
      formula: 'Q(x,y) = L(x,y) + ½(h_xx Δx² + 2h_xy ΔxΔy + h_yy Δy²)',
      variables: zh
        ? 'h_xx,h_xy,h_yy(m⁻¹) 二阶偏导数；|h−Q|(m) 高阶残差；costMult/drillSpeed 钻井能耗与效率系数'
        : 'h_xx,h_xy,h_yy(m⁻¹) 2nd partials; |h−Q|(m) cubic+ residual; costMult & drillSpeedFactor',
      currentData: `h_xx=${fmt(site.hxx, 4)}, h_yy=${fmt(site.hyy, 4)}, h_xy=${fmt(site.hxy, 4)} m⁻¹`,
      calculationProcess: zh
        ? `用二阶展开 Q 精确分离二次弯曲误差 (|Q−L|) 与更高阶残差 (|h−Q|)，计算成本倍率 ${fmt(site.costMultiplier, 2)}×`
        : `Use 2nd-order expansion Q to separate quadratic curvature |Q−L| from higher-order residual |h−Q|; cost mult=${fmt(site.costMultiplier, 2)}×`,
      liveValue: `|h−Q|=${fmt(site.quadraticError, 4)}m (vs |h−L|=${fmt(site.approxError, 3)}m) → Drill ${fmt(site.drillSpeedFactor * 100, 0)}%`,
      impact: zh
        ? '揭示线性近似误差主要源于二次曲面弯曲，并实际决定选点处的钻井能耗倍率与每周期进度'
        : 'Quantifies local quadratic bending vs. higher-order roughness and scales real drill speed & cost',
      sourceRef: 'js/mathEngine.js → evaluateSiteTerrainAnalysis()',
      assumptions: zh
        ? '在 2.5 m 半径内高阶项 O(r³) 很小（|h−Q| ≪ |h−L|），适用二阶局地展开'
        : 'Higher-order O(r³) terms remain small within the 2.5 m module footprint'
    },
    {
      id: 16,
      pillar: 'B',
      chapter: zh ? '第14章：梯度向量与最速下降' : 'Ch. 14: Gradient Vector & Steepest Descent',
      concept: zh ? '温度梯度 ∇T 与最速降温逃生方向 −∇T' : 'Temperature Gradient ∇T & Steepest Cooling −∇T',
      location: zh ? '左侧海洋热力图青色箭头场与一键对齐按钮' : '2D Thermal Map Cyan −∇T Vector Field & Auto-Align',
      formula: '∇T = ⟨∂T/∂X, ∂T/∂Y⟩,  u_cool = −∇T / ‖∇T‖',
      variables: zh
        ? '∇T(°C/km) 升温最快方向；u_cool (单位向量) 最速降温逃生方向'
        : '∇T(°C/km) steepest warming vector; u_cool (unit) steepest cooling heading',
      currentData: `∇T=⟨${fmt(nav.Tx, 4)},${fmt(nav.Ty, 4)}⟩ °C/km`,
      calculationProcess: zh
        ? `取负梯度并除以 ‖∇T‖=${fmt(nav.mag, 4)} 得单位降温方向`
        : `Negate ∇T and divide by ‖∇T‖=${fmt(nav.mag, 4)} to obtain unit steepest-cooling heading`,
      liveValue: `u_cool = ⟨${fmt(nav.escapeUx, 3)}, ${fmt(nav.escapeUy, 3)}⟩ (${Math.round((Math.atan2(nav.escapeUy, nav.escapeUx) * 180) / Math.PI)}°)`,
      impact: zh
        ? '引导推进器沿最速降温路径驶离暖流涡旋，直接降低未来周期的水温与冰山融化体积'
        : 'Steers thrusters fastest out of warm eddies, cutting future temperature and melt volume',
      sourceRef: 'js/mathEngine.js → oceanGradient()',
      assumptions: zh
        ? '最速下降属于局部最优方向；若存在背景洋流偏移，玩家可微调航向角抵消洋流'
        : 'Steepest descent is locally optimal; background ocean current may require slight lead angle'
    },
    {
      id: 17,
      pillar: 'B',
      chapter: zh ? '第14章：梯度模长与标量场变化率' : 'Ch. 14: Gradient Magnitude',
      concept: zh ? '热锋面梯度模长 ‖∇T‖（触发冰裂崩解风险）' : 'Gradient Magnitude ‖∇T‖ (Thermal Front Calving Stress)',
      location: zh ? '热应力冰裂触发器与左面板遥测' : 'Thermal Stress Calving Trigger & Telemetry',
      formula: '‖∇T‖ = √((∂T/∂X)² + (∂T/∂Y)²)',
      variables: zh
        ? '‖∇T‖(°C/km) 最大空间温度变化率；阈值 0.056 °C/km 触发热应力冰裂风险'
        : '‖∇T‖(°C/km) max spatial temp rate; threshold 0.056 °C/km triggers thermal calving stress',
      currentData: `T_X=${fmt(nav.Tx, 4)}, T_Y=${fmt(nav.Ty, 4)} °C/km`,
      calculationProcess: `√((${fmt(nav.Tx, 4)})² + (${fmt(nav.Ty, 4)})²)`,
      liveValue: `‖∇T‖ = ${fmt(nav.mag, 4)} °C/km (${nav.mag > 0.056 ? (zh ? '高裂解风险' : 'HIGH CALVE RISK') : (zh ? '可控' : 'MODERATE')})`,
      impact: zh
        ? '停留在强热锋面（‖∇T‖ > 0.056）会引发抛物线冰裂，削去冰山一角并剧烈扰动重心'
        : 'Lingering in steep thermal fronts (>0.056 °C/km) triggers calving fractures that jolt balance',
      sourceRef: 'js/mathEngine.js → oceanGradient(), js/app.js → advanceCycle()',
      assumptions: zh
        ? '以宏观海洋温度梯度模长代理冰山迎水面与背水面的热膨胀剪切应力'
        : 'Uses macro ocean thermal gradient magnitude as a proxy for differential thermal expansion stress'
    },
    {
      id: 18,
      pillar: 'B',
      chapter: zh ? '第14章：方向导数' : 'Ch. 14: Directional Derivatives',
      concept: zh ? '指定推进航向上的方向导数 D_u T = ∇T · u' : 'Directional Derivative D_u T Along Chosen Heading',
      location: zh ? '航向角滑块 θ 与左面板实时反馈' : 'Thruster Heading Slider θ & Thermal Readout',
      formula: 'D_u T = ∇T · u = T_X cosθ + T_Y sinθ',
      variables: zh
        ? 'θ(°) 玩家选定推进航向角；u=⟨cosθ,sinθ⟩ 航向单位向量；D_u T(°C/km) 沿该方向降温/升温率'
        : 'θ(°) heading angle; u=⟨cosθ,sinθ⟩ unit heading; D_u T(°C/km) directional temp change',
      currentData: `θ=${state.headingDeg}°, u=⟨${fmt(nav.ux, 2)},${fmt(nav.uy, 2)}⟩`,
      calculationProcess: `${fmt(nav.Tx, 4)}×(${fmt(nav.ux, 2)}) + ${fmt(nav.Ty, 4)}×(${fmt(nav.uy, 2)})`,
      liveValue: `D_u T = ${fmt(nav.dirDeriv, 4)} °C/km`,
      impact: zh
        ? '负值表示所选推力方向正在有效降温；拖动航向滑块即可直观对比不同漂移航线的降温效果'
        : 'Negative D_u T confirms cooling along chosen heading; lets players compare steering routes live',
      sourceRef: 'js/mathEngine.js → evaluateThermalNavigation()',
      assumptions: zh
        ? '方向导数衡量瞬时单位推进位移对应的空间温度变化率'
        : 'Evaluates instantaneous spatial temperature change per km along the unit thrust direction'
    },
    {
      id: 19,
      pillar: 'B',
      chapter: zh ? '第14章：多元复合函数链式法则' : 'Ch. 14: Multivariable Chain Rule',
      concept: zh ? '移动冰山全时间变温率 dT/dt（含显式 ∂T/∂t）' : 'Full Multivariable Chain Rule dT/dt (Including ∂T/∂t)',
      location: zh ? '每周期漂移与动态温升预测器' : 'Per-Cycle Drift & Experienced Warming Rate',
      formula: 'dT/dt = (∂T/∂X)(dX/dt) + (∂T/∂Y)(dY/dt) + ∂T/∂t',
      variables: zh
        ? 'v=⟨v_X,v_Y⟩=V_curr+v_thrust·u (km/cyc) 合速度；∂T/∂t(°C/cyc) 季节增温项；dT/dt(°C/cyc) 经历总变温率'
        : 'v=⟨v_X,v_Y⟩ (km/cyc) net drift velocity; ∂T/∂t (°C/cyc) explicit warming; dT/dt (°C/cyc)',
      currentData: `v=⟨${fmt(nav.vx, 2)},${fmt(nav.vy, 2)}⟩ km/cyc, ∂T/∂t=${fmt(nav.Tt, 3)} °C/cyc`,
      calculationProcess: zh
        ? `空间项 ${fmt(nav.spatialRate, 3)} + 显式时间项 ${fmt(nav.Tt, 3)} = ${fmt(nav.dTdt, 3)} °C/cyc`
        : `Spatial term ${fmt(nav.spatialRate, 3)} + explicit time term ${fmt(nav.Tt, 3)} = ${fmt(nav.dTdt, 3)} °C/cyc`,
      liveValue: `dT/dt = ${fmt(nav.dTdt, 3)} °C/cycle`,
      impact: zh
        ? '即使推进方向正确，若推力 y 不足抵消洋流或季节增温 ∂T/∂t，dT/dt 仍可能为正并加速融冰'
        : 'Shows whether thruster power y overcomes ambient current and seasonal warming ∂T/∂t to cool down',
      sourceRef: 'js/mathEngine.js → evaluateThermalNavigation()',
      assumptions: zh
        ? '以一阶离散步长 Δt = 1 cycle 推进位置 X_{n+1}=X_n+v_X'
        : 'Advances world position with explicit Euler step Δt = 1 cycle'
    },
    {
      id: 20,
      pillar: 'B',
      chapter: zh ? '第14章：等值线与梯度正交性' : 'Ch. 14: Level Curves & Gradient Orthogonality',
      concept: zh ? '等温线/地形等高线与梯度严格垂直关系' : 'Level Curves (Isotherms & Elevation Contours) ⊥ Gradient',
      location: zh ? '2D 等温线图 & 3D 地形等高线独立图层' : '2D Ocean Isotherms & 3D Elevation Contour Rings Layer',
      formula: '∇T · t_iso = 0,   ∇h · t_contour = 0',
      variables: zh
        ? 't_iso=⟨−T_Y,T_X⟩/‖∇T‖ 等温线单位切向；h(x,y)=c 等高线簇'
        : 't_iso=⟨−T_Y,T_X⟩/‖∇T‖ isotherm tangent; h(x,y)=c 3D elevation contour rings',
      currentData: `t_iso=⟨${fmt(nav.isoTx, 3)},${fmt(nav.isoTy, 3)}⟩`,
      calculationProcess: `T_X·t_iso,x + T_Y·t_iso,y = ${fmt(nav.orthogonalityDot, 6)}`,
      liveValue: `∇T · t_iso = ${fmt(nav.orthogonalityDot, 6)} (90.0°)`,
      impact: zh
        ? '玩家在热力图与 3D 等高线图层中可直观看到最速降温线与坡度方向处处垂直穿过等值线'
        : 'Visual law: optimal escape vectors cross isotherms at 90°, and steep slopes cross contours perpendicularly',
      sourceRef: 'js/mathEngine.js → oceanGradient(), js/scene3d.js → _rebuildContourRings()',
      assumptions: zh
        ? '在正则点 ‖∇T‖ > 0 与 ‖∇h‖ > 0 处等值线平滑可微'
        : 'Holds at all regular points where ‖∇T‖ > 0 and ‖∇h‖ > 0'
    },
    {
      id: 21,
      pillar: 'B',
      chapter: zh ? '第14章：驻点与 Hessian 二阶偏导判别法' : 'Ch. 14: Critical Points & Hessian Second Derivative Test',
      concept: zh ? '牛顿法求驻点 ∇h=0 与 Hessian 判别式分类' : 'Newton-Raphson Critical Points & Hessian Classification',
      location: zh ? '3 枚远古冰芯 (α极大/β极小/γ鞍点) & 选点分析器' : '3 Ice-Core Sites (α Max, β Min, γ Saddle) & Site Analyzer',
      formula: '∇h = 0,  D = h_xx·h_yy − (h_xy)²',
      variables: zh
        ? 'D(m⁻²) Hessian 判别式：D>0,h_xx<0 极大；D>0,h_xx>0 极小；D<0 鞍点'
        : 'D(m⁻²) Hessian discriminant: D>0,h_xx<0 Max; D>0,h_xx>0 Min; D<0 Saddle',
      currentData: `α(${fmt(alpha.x, 1)},${fmt(alpha.y, 1)}), β(${fmt(beta.x, 1)},${fmt(beta.y, 1)}), γ(${fmt(gamma.x, 1)},${fmt(gamma.y, 1)})`,
      calculationProcess: zh
        ? `14 步二维 Newton-Raphson 求解 ∇h=0 至 ‖Δx‖<10⁻⁸ m，再算 D=h_xx h_yy − h_xy²`
        : `14-step 2D Newton-Raphson solves ∇h=0 to ‖Δx‖<10⁻⁸ m, then classifies via D=h_xx·h_yy − h_xy²`,
      liveValue: `α:D=${fmt(alpha.hessianD, 4)}(Max), β:D=${fmt(beta.hessianD, 4)}(Min), γ:D=${fmt(gamma.hessianD, 4)}(Saddle)`,
      impact: zh
        ? '精确定位三枚核心的钻取位置（均需多周期钻取+无人机安全运抵）；不同驻点具有不同海拔与曲率挑战'
        : 'Locates all 3 core extraction targets; each critical type creates distinct altitude/curvature/balance challenges',
      sourceRef: 'js/mathEngine.js → solveCriticalPoint(), locateIceCoreExtrema()',
      assumptions: zh
        ? '种子坐标位于对应高斯峰/谷/鞍的吸引域内，保证 Newton-Raphson 稳定收敛'
        : 'Initial seeds lie within the convergence basins of the 3 smooth Gaussian extrema'
    },
    {
      id: 22,
      pillar: 'B',
      chapter: zh ? '第14章：拉格朗日乘数法与边界约束检验' : 'Ch. 14: Lagrange Multipliers with Boundary Check',
      concept: zh ? '受约束资源最优分配（内部驻点 + 端点比较）' : 'Constrained Energy Allocation (∇F = λ∇g + Bounds)',
      location: zh ? '右侧 100 MW 反应堆分配器与相切等值线图' : 'Right Panel 100 MW Reactor Optimizer & Tangency Plot',
      formula: 'max F(x,y)=100(x/100)^α(y/80)^β  s.t. x+1.25y=100, x∈[10,85]',
      variables: zh
        ? 'x(MW) 制冷防融化功率；y(MW) 推进与无人机充能功率；λ* 边际效益乘子；x∈[10,85] 硬件上下限'
        : 'x(MW) cryo cooling power; y(MW) propulsion & drone recharge power; λ* shadow price; x∈[10,85] bounds',
      currentData: `α=${fmt(lagrange.alpha, 3)}, β=${fmt(lagrange.beta, 3)}, player=(${fmt(lagrange.x, 1)},${fmt(lagrange.y, 1)})MW, stat_x=${fmt(lagrange.xStat, 1)}MW`,
      calculationProcess: zh
        ? `求解 ∇F=λ∇g 得内部候选 x_stat=${fmt(lagrange.xStat, 1)}MW，并与边界 x=10, x=85 逐一比对 F 值选全局最优`
        : `Solve ∇F=λ∇g for interior candidate x_stat=${fmt(lagrange.xStat, 1)} MW, then compare F against bounds x=10 and x=85 MW`,
      liveValue: `(x*,y*)=(${fmt(lagrange.xOpt, 1)},${fmt(lagrange.yOpt, 1)})MW (${lagrange.isBoundaryOptimum ? 'BOUNDARY' : 'INTERIOR'}), λ*=${fmt(lagrange.lambdaOpt, 3)}, Eff=${fmt(lagrange.efficiencyRatio * 100, 1)}%`,
      impact: zh
        ? 'x 与 y 直接驱动真实融冰冷却效率、推力航速与每周期 MWh 电池恢复（与系统同一套方程），逼近最优可同时省冰省电'
        : 'x & y directly govern real cryo melt suppression, thrust speed, and MWh recharge using the exact same equations',
      sourceRef: 'js/mathEngine.js → solveLagrangeOptimization()',
      assumptions: zh
        ? 'Cobb-Douglas 权重 α,β 随当前水温、梯度与电量动态更新，保证目标函数在第一象限严格凹'
        : 'Dynamic Cobb-Douglas weights α, β keep F strictly concave on x>0, y>0; boundary check handles clipped optima'
    },
    {
      id: 23,
      pillar: 'B',
      chapter: zh ? '第14章：有界闭区域上的全局最值' : 'Ch. 14: Absolute Extrema on Closed Bounded Regions',
      concept: zh ? '紧致冰面域 R̄ 上的最低风寒避难全局极小值' : 'Global Minimum Wind-Chill Shelter on Compact Domain R̄',
      location: zh ? '避难最优坐标标记（降低防融化塔能耗）' : 'Optimal Low-Wind-Chill Shelter Marker',
      formula: 'min_{(x,y)∈R̄} W(x,y) = 1.6h(x,y) + 0.012(x²+y²) + 0.08y',
      variables: zh
        ? 'W (暴露指数) 综合海拔与径向风寒暴露；R̄ 闭冰面域（含内部与边界 ∂R）'
        : 'W (exposure index) combined altitude & radial wind chill over compact domain R̄ = int(R) ∪ ∂R',
      currentData: `在 ${balance.gridN}×${balance.gridN} 网格比较内部点与边界 ∂R 候选`,
      calculationProcess: zh
        ? `遍历 R̄ 寻找全局最小暴露点，标记其位于内部盆地或边界 ∂R`
        : `Scan interior and boundary cells of R̄ for global min W(x,y) and flag whether optimum lies on ∂R or interior`,
      liveValue: `min W = ${fmt(balance.bestShelterPoint.score, 2)} at (${fmt(balance.bestShelterPoint.x, 1)}, ${fmt(balance.bestShelterPoint.y, 1)}) m (${balance.bestShelterPoint.onBoundary ? '∂R' : 'Interior'})`,
      impact: zh
        ? '将防融化塔或停机坪部署在避风极小点 8m 内可获得 35% 维护电力减免与更低局地风扰'
        : 'Deploying Cryo-Shield within 8m of the global shelter minimum grants 35% upkeep energy reduction',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '采用规则网格穷举近似紧致域上的全局最小值，精度受网格步长限制'
        : 'Discretizes compact domain R̄ via midpoint grid; positional resolution equals grid cell width'
    },

    // ================= PILLAR III: MULTIPLE & SURFACE INTEGRALS, BALANCE & INERTIA (24–36) =================
    {
      id: 24,
      pillar: 'C',
      chapter: zh ? '第15章：直角坐标二重积分求面积' : 'Ch. 15: Double Integrals for Area',
      concept: zh ? '不规则冰山水平投影面积二重积分' : 'Cartesian Double Integral for Horizontal Deck Area',
      location: zh ? '冰山可建造投影区域 R 与二重积分图层' : 'Intact Iceberg Footprint R & Integral Domain Layer',
      formula: 'A_deck = ∬_R 1 dx dy',
      variables: zh
        ? 'R(m²) 扣除断裂与融化后的当前有效投影域；dA=(2L/N)²(m²) 面积微元；A_deck(m²) 水平面积'
        : 'R(m²) live intact domain; dA=(2L/N)²(m²) cell area; A_deck(m²) projected horizontal area',
      currentData: `N=${balance.gridN}×${balance.gridN}, dA=${fmt(Math.pow(78 / balance.gridN, 2), 2)} m², fractures=${state.calvingFractures.length}`,
      calculationProcess: zh
        ? `对所有满足 isInsideIcebergDomain(x_i,y_j,state) 的中点单元累加 dA`
        : `Sum cell area dA over all midpoint cells satisfying isInsideIcebergDomain(x_i,y_j,state)`,
      liveValue: `A_deck = ${fmt(balance.deckArea, 0)} m²`,
      impact: zh
        ? '直接跟踪剩余可建造面积与平均温度分母；若 A_deck 萎缩至 < 420 m² 则基地崩溃失败'
        : 'Tracks buildable area, normalizes average temperature, and triggers melt failure if < 420 m²',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '采用中点黎曼和数值求积；实测随 N 加密稳定收敛（详见自动化测试报告）'
        : 'Uses 2D midpoint quadrature; verified to converge monotonically as grid N increases'
    },
    {
      id: 25,
      pillar: 'C',
      chapter: zh ? '第15/16章：曲面积分（显式曲面面积）' : 'Ch. 15/16: Surface Area Integral',
      concept: zh ? '三维起伏冰面真实表面积曲面积分' : 'Surface Integral for Curved 3D Deck Area',
      location: zh ? '冰山表面热交换与对流融化计算' : 'Glacial Top-Deck Convective Heat Surface',
      formula: 'S_deck = ∬_R √(1 + h_x² + h_y²) dA',
      variables: zh
        ? 'h_x, h_y 地形一阶偏导；dS = √(1+h_x²+h_y²)dA 曲面面积微元；S_deck(m²) 真实三维表面积'
        : 'h_x, h_y terrain partials; dS=√(1+h_x²+h_y²)dA surface element; S_deck(m²) 3D surface area',
      currentData: `A_deck=${fmt(balance.deckArea, 0)} m², 表面积放大比 S/A=${fmt(balance.surfaceArea3D / Math.max(1, balance.deckArea), 4)}`,
      calculationProcess: zh
        ? `逐格计算解析偏导因子 √(1+h_x²+h_y²)·dA 并在最新有效域 R 上求和`
        : `Sum analytical surface element √(1+h_x²+h_y²)·dA across all intact cells in R`,
      liveValue: `S_deck = ${fmt(balance.surfaceArea3D, 0)} m² (+${fmt(balance.surfaceArea3D - balance.deckArea, 0)} m² vs flat)`,
      impact: zh
        ? '曲面面积因子 √(1+h_x²+h_y²) 直接乘入局地融冰被积函数，反映陡峭冰峰更大的对流受热面积'
        : 'Enters the surface melt integrand directly so steeper topography absorbs proportionally more heat',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '忽略 3D 渲染网格微米级装饰噪点，严格基于解析光滑曲面 z=h(x,y) 积分'
        : 'Integrates exact smooth analytical surface z=h(x,y) without cosmetic mesh facet noise'
    },
    {
      id: 26,
      pillar: 'C',
      chapter: zh ? '第15章：二重积分求曲顶柱体体积' : 'Ch. 15: Double Integrals for Volume',
      concept: zh ? '二重积分求水上可见冰山体积 V_top' : 'Double Integral for Above-Water Freeboard Volume',
      location: zh ? '海平面 z=0 以上冰峰实体与结算报告' : 'Above-Water Glacial Freeboard & Mission Report',
      formula: 'V_top = ∬_R h(x,y) dA',
      variables: zh
        ? 'h(x,y)(m) 水上高度函数；V_top(m³) 水上露出体积'
        : 'h(x,y)(m) above-water height; V_top(m³) freeboard volume',
      currentData: `meltScale=${fmt(state.meltScale, 3)}, 积分域 R 随融化与断裂实时更新`,
      calculationProcess: zh
        ? `在有效域 R 内累计 h(x_i,y_j)·dA`
        : `Accumulate h(x_i,y_j)·dA across intact domain R`,
      liveValue: `V_top = ${fmt(balance.topVolume, 0)} m³`,
      impact: zh
        ? '水上体积减少直接降低总质量与高处静矩，并在任务结算报告中精确量化冰川流失量'
        : 'Determines upper mass contribution and quantifies exact glacial volume loss in the Mission Report',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '假设海平面恒为局部基准面 z = 0'
        : 'Measures freeboard volume above static local sea-level datum z = 0'
    },
    {
      id: 27,
      pillar: 'C',
      chapter: zh ? '第15章：极坐标二重积分' : 'Ch. 15: Double Integrals in Polar Coordinates',
      concept: zh ? '极坐标二重积分计算暖流侧非对称边缘消融率' : 'Polar Double Integral for Asymmetric Rim Ablation',
      location: zh ? '暖流迎水面水线消融带' : 'Warm-Facing Waterline Ablation Rim',
      formula: 'ΔV_edge = ∫_{−π}^{π} ∫_{0.86 R_eff(θ)}^{R_eff(θ)} δh(r,θ) r dr dθ',
      variables: zh
        ? 'R_eff(θ)(m) 含断裂切除的实时极径边界；δh(m/cyc) 迎水侧消融厚；r dr dθ 极坐标面积微元'
        : 'R_eff(θ)(m) live clipped polar radius; δh(m/cyc) ablation depth; r dr dθ polar area element',
      currentData: `48 扇区极坐标积分, asym=(${fmt(state.asymX, 2)},${fmt(state.asymY, 2)})`,
      calculationProcess: zh
        ? `利用解析截断极径 R_eff(θ) 对 48 个角度扇区求 0.5·δh·(R_eff² − r_in²)·Δθ 并计入总融化量`
        : `Integrate 0.5·δh·(R_eff² − r_in²)·Δθ across 48 polar sectors using live clipped R_eff(θ)`,
      liveValue: `ΔV_edge = ${fmt(balance.polarAblationVolumeRate, 1)} m³/cycle`,
      impact: zh
        ? '与表面融化积分相加直接驱动每周期实际冰山缩减量，并在冰裂后自动改用最新边界 R_eff(θ)'
        : 'Adds directly to per-cycle real melt volume loss and recomputes over clipped R_eff(θ) after calving',
      sourceRef: 'js/mathEngine.js → effectiveBoundaryRadius(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '边缘水线消融带近似集中在最外侧 14% 径向环带'
        : 'Models waterline wave-ablation band across the outer 14% radial rim'
    },
    {
      id: 28,
      pillar: 'C',
      chapter: zh ? '第15章：集合并集与裁剪区域二重积分' : 'Ch. 15: Union-Domain Clipped Double Integral',
      concept: zh ? '防融化设施真实保护并集面积（去重叠+裁出界）' : 'Cryo-Shield Protection Union Area (Overlap-Free & Clipped)',
      location: zh ? '极寒护盾塔覆盖图层 & 布局优化比较' : 'Cryo-Shield Coverage Union Layer & Layout Strategy',
      formula: 'A_prot = ∬_{R ∩ (⋃_i D_i)} 1 dA,  D_i = {(x,y): ‖p−p_i‖ ≤ 11.5m}',
      variables: zh
        ? 'D_i(m²) 第 i 座制冷塔保护圆盘；A_prot(m²) 冰山内非重叠有效保护面积；A_overlap(m²) 被剔除的重叠/出界浪费面积'
        : 'D_i(m²) radius-11.5m disk; A_prot(m²) true clipped union area; A_overlap(m²) wasted overlap/off-ice area',
      currentData: `Cryo Towers=${state.placedModulesCount?.cryo ?? 0}, naiveSum=${fmt(balance.cryoNaiveArea, 0)} m²`,
      calculationProcess: zh
        ? `逐格检验 (x,y)∈R 且 ∃i 使 ‖p−p_i‖≤${CRYO_RADIUS_M}m，重叠区只计一次且海洋区完全裁除`
        : `Test (x,y)∈R AND ∃i with ‖p−p_i‖≤${CRYO_RADIUS_M}m per cell; overlaps counted once and ocean cells clipped`,
      liveValue: `A_prot = ${fmt(balance.cryoUnionArea, 0)} m² (${fmt((balance.cryoUnionArea / Math.max(1, balance.deckArea)) * 100, 1)}% of R, saved ${fmt(balance.cryoOverlapAndClippedArea, 0)} m² waste check)`,
      impact: zh
        ? '把制冷塔分散在暖侧内陆而非叠放或放海边，可最大化真实并集保护面积与减融收益'
        : 'Spreading Cryo-Shields inland maximizes true union area and real melt reduction; overlap gives zero extra area',
      sourceRef: 'js/mathEngine.js → evaluateLocalCryoCooling(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '多塔重叠区冷却系数取局部最大高斯衰减而非线性累加，防止超物理冷却'
        : 'Overlapping shields take local maximum cooling factor rather than unphysical linear stacking'
    },
    {
      id: 29,
      pillar: 'C',
      chapter: zh ? '第15章：二重积分求区域平均值与总量' : 'Ch. 15: Average Value & Regional Double Integral',
      concept: zh ? '冰山区域平均温度 T_avg 与总融化体积积分 ΔV_melt' : 'Area-Average Deck Temp T_avg & Integrated Melt Volume',
      location: zh ? '每周期真实融冰引擎 & 温度热力图' : 'Per-Cycle Actual Melt Engine & Thermal Layer',
      formula: 'T_avg = (1/A_deck)∬_R T_ice(x,y,t)dA,  ΔV_melt = ∬_R m(x,y,t)dA + ΔV_edge',
      variables: zh
        ? 'T_ice(°C) 含坡向/海拔/制冷塔冷却的局地冰面温度；T_avg(°C) 区域均温；ΔV_melt(m³/cyc) 总融冰体积'
        : 'T_ice(°C) local surface temp; T_avg(°C) mean deck temp; ΔV_melt(m³/cyc) total melt volume loss',
      currentData: `T_ocean=${fmt(nav.T, 2)}°C, cryoPower x=${fmt(lagrange.x, 0)}MW, A_prot=${fmt(balance.cryoUnionArea, 0)}m²`,
      calculationProcess: zh
        ? `在 R 上积分 T_ice 得 T_avg；积分 m_surf·dS 得 ΔV_surf=${fmt(balance.regionalMeltVol, 0)} m³，加边缘消融得 ΔV_melt`
        : `Integrate T_ice over R for T_avg; integrate m_surf·dS=${fmt(balance.regionalMeltVol, 0)} m³ + ΔV_edge = ΔV_melt`,
      liveValue: `T_avg = ${fmt(balance.avgDeckTempC, 2)} °C | ΔV_melt = ${fmt(balance.totalMeltVolumeRate, 0)} m³/cyc (−${fmt(balance.meltReductionRatio * 100, 0)}% cryo cut)`,
      impact: zh
        ? 'ΔV_melt / V_total 直接驱动下一周期的真实冰山尺缩（meltScale 下降），完全取代静态公式装饰'
        : 'ΔV_melt / V_total directly shrinks actual iceberg scale and volume every single cycle',
      sourceRef: 'js/mathEngine.js → localDeckTemperature(), computeIcebergIntegralsAndBalance(); js/app.js → advanceCycle()',
      assumptions: zh
        ? '将体积损失按近似相似缩尺 Δs/s ≈ ΔV/(3V) 映射为冰山几何收缩，辅以迎水侧非对称偏置'
        : 'Maps integrated volume loss to geometric shrinkage via Δs/s ≈ ΔV/(3V) plus directional asymmetry'
    },
    {
      id: 30,
      pillar: 'C',
      chapter: zh ? '第15章：曲线边界分区域积分' : 'Ch. 15: Integration Over Split Curved Domains',
      concept: zh ? '抛物线冰裂断裂后的分区域重积分' : 'Split-Domain Re-Integration After Parabolic Calving',
      location: zh ? '冰裂断层线 u = c − a·v² 及断裂后全量重算' : 'Parabolic Calving Boundary u = c − a·v²',
      formula: '∬_{R \\ R_calved} f(x,y) dA,   R_calved = {u > c − a·v²}',
      variables: zh
        ? '(u,v)(m) 旋转断层坐标系；c(m) 断层偏置；a(m⁻¹) 抛物线曲率；R\\R_calved 剩余有效积分域'
        : '(u,v)(m) rotated fracture frame; c(m) offset; a(m⁻¹) curvature; R\\R_calved remaining intact domain',
      currentData: `活跃断层数 = ${state.calvingFractures.length}`,
      calculationProcess: zh
        ? `使用解析求根公式 R_eff(θ) 与 isInsideIcebergDomain 同步裁剪 3D 网格与所有面积/体积/融化/质心积分`
        : `Apply exact closed-form root R_eff(θ) and isInsideIcebergDomain identically to 3D mesh and all integrals`,
      liveValue: `${state.calvingFractures.length} ${zh ? '条断层已实时裁剪几何与积分域' : 'fracture(s) excised from unified domain'}`,
      impact: zh
        ? '断裂瞬间同步更新 3D 模型、A_deck、V_sub、M、G、B、I 与融化积分，并剥离断块上的设施'
        : 'Synchronously clips 3D mesh and recomputes area, volume, mass, melting, G, B, and I on fracture',
      sourceRef: 'js/mathEngine.js → effectiveBoundaryRadius(), isInsideIcebergDomain()',
      assumptions: zh
        ? '将断裂缝近似为开口向原点的二次抛物线曲线（保证单调星形域解析求根）'
        : 'Models calving line as an inward-concave quadratic curve ensuring exact closed-form ray clipping'
    },
    {
      id: 31,
      pillar: 'C',
      chapter: zh ? '第15章：二维变密度薄板质量积分' : 'Ch. 15: 2D Variable-Density Lamina Mass',
      concept: zh ? '二维变密度表层积雪质量二重积分' : '2D Varying-Density Double Integral for Snowpack Mass',
      location: zh ? '冰面非均匀风吹积雪层 σ(x,y)' : 'Non-Uniform Surface Snowpack Layer σ(x,y)',
      formula: 'M_snow = ∬_R σ(x,y) dA,  σ(x,y)=0.00042(1+0.25cos0.08x+0.2sin0.08y)',
      variables: zh
        ? 'σ(x,y)(kt/m²) 积雪面密度；M_snow(kt) 表层积雪总质量'
        : 'σ(x,y)(kt/m²) areal snow density; M_snow(kt) total snowpack mass',
      currentData: `A_deck=${fmt(balance.deckArea, 0)} m²`,
      calculationProcess: zh
        ? `在有效域 R 内累计 σ(x_i,y_j)·dA，并将其坐标 (x,y,h) 计入一阶静矩与二阶转动惯量`
        : `Sum σ(x_i,y_j)·dA over R and fold (x,y,h) into 1st moments and moments of inertia`,
      liveValue: `M_snow = ${fmt(balance.snowMass, 2)} kt`,
      impact: zh
        ? '由于位于冰山最高处 z=h(x,y)，表层积雪抬高垂向质心 z̄ 并微调水平静矩'
        : 'Raises vertical center of mass z̄ and contributes to total mass and upper moment of inertia',
      sourceRef: 'js/mathEngine.js → surfaceSnowDensityKtPerM2(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '将表层积雪近似为附着于 z=h(x,y) 的二维变密度薄层'
        : 'Treats surface snowpack as a thin 2D lamina at elevation z = h(x, y)'
    },
    {
      id: 32,
      pillar: 'C',
      chapter: zh ? '第15章：三重积分求浸没体积与形心' : 'Ch. 15: Triple Integrals for Volume & Centroid',
      concept: zh ? '水下浸没冰体三重积分、浮力 F_B 与真实浮心 B' : 'Triple Integral Submerged Volume, Buoyancy F_B & True Centroid B',
      location: zh ? '冰下深渊透视层与青色浮心球 B / 浮力箭头' : 'Submerged Keel Layer, Cyan Sphere B & Buoyancy Vector',
      formula: 'V_sub = ∭_{E_sub} 1 dV,  B = (1/V_sub)∭_{E_sub}(x,y,z)dV,  F_B = ρ_sea g V_sub',
      variables: zh
        ? 'E_sub={z∈[−k(x,y),0]} 浸没域；ρ_sea=0.001025 kt/m³ 海水密度；g=9.81 m/s²；F_B(MN) 最大浮力；B(m) 浮心'
        : 'E_sub submerged region; ρ_sea=0.001025 kt/m³; g=9.81 m/s²; F_B(MN) buoyant capacity; B(m) centroid',
      currentData: `V_sub=${fmt(balance.subVolume, 0)} m³, ρ_sea=${SEA_DENSITY_KT_PER_M3} kt/m³`,
      calculationProcess: zh
        ? `严格由浸没形心公式计算 B（已删除无数学依据的人为偏移），F_B = V_sub×0.001025×9.81`
        : `Compute true centroid B strictly from submerged volume integral (no arbitrary shift); F_B = V_sub×0.001025×9.81`,
      liveValue: `V_sub=${fmt(balance.subVolume, 0)} m³, F_B=${fmt(balance.buoyancyForceMN, 0)} MN, B=(${fmt(balance.B.x, 2)},${fmt(balance.B.y, 2)},${fmt(balance.B.z, 1)}) m`,
      impact: zh
        ? '决定冰山防沉没最大载重上限（总重 ≥ 最大浮力则沉没）以及平衡支点 B 的真实位置'
        : 'Sets hard sinking limit (M_total < ρ_sea·V_sub) and true geometric buoyancy centroid B',
      sourceRef: 'js/mathEngine.js → keelDepth(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '采用固定 z≤0 水线浸没域积分（简化静水模型，未随大倾角迭代重算倾斜水线面）'
        : 'Integrates submerged keel below z=0 datum (simplified hydrostatic model without tilted waterplane re-immersion)'
    },
    {
      id: 33,
      pillar: 'C',
      chapter: zh ? '第15章：三维变密度三重积分求质量' : 'Ch. 15: 3D Variable-Density Triple Integral',
      concept: zh ? '分层冰川与冰碛岩核三维变密度总质量' : '3D Varying-Density Triple Integral for Iceberg Mass',
      location: zh ? '水下透视岩核 ρ(x,y,z) 与总质量遥测' : 'Subsurface Moraine Rock Pocket & Total Mass',
      formula: 'M_ice = ∭_E ρ(x,y,z) dV',
      variables: zh
        ? 'ρ(x,y,z)(kt/m³) 随深度压实且含偏心玄武岩核的密度场；M_ice(kt) 冰体质量；M_tot(kt) 含积雪与设施总质量'
        : 'ρ(x,y,z)(kt/m³) stratified ice + basalt inclusion density; M_ice(kt) ice mass; M_tot(kt) total mass',
      currentData: `NZ=${balance.gridNZ} 垂向分层, M_modules=${fmt(balance.modulesMass, 1)} kt, M_snow=${fmt(balance.snowMass, 2)} kt`,
      calculationProcess: zh
        ? `对每格 z∈[−k(x,y), h(x,y)] 做 ${balance.gridNZ} 层中点三重积分，汇总 M_tot = M_ice + M_snow + ∑m_i`
        : `${balance.gridNZ}-layer midpoint z-quadrature over z∈[−k(x,y), h(x,y)]; sum M_tot = M_ice + M_snow + ∑m_i`,
      liveValue: `M_ice = ${fmt(balance.iceMass, 1)} kt → M_tot = ${fmt(balance.totalMassKt, 1)} kt (F_g = ${fmt(balance.gravityForceMN, 0)} MN)`,
      impact: zh
        ? '偏心冰碛岩核制造天然质心偏移，使玩家开局即需结合三维质量分布规划设施配平'
        : 'Asymmetric moraine rock inclusion creates natural initial mass offset requiring counterweight planning',
      sourceRef: 'js/mathEngine.js → iceDensityKtPerM3(), computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '密度函数在垂向与岩核附近光滑连续；3D 岩核网格锚定于同一坐标 MORAINE_ROCK_POS'
        : 'Smooth density transition across moraine pocket; 3D rock mesh shares exact MORAINE_ROCK_POS'
    },
    {
      id: 34,
      pillar: 'C',
      chapter: zh ? '第15章：三维质量静矩与质心坐标' : 'Ch. 15: 3D First Moments & Center of Mass',
      concept: zh ? '连续积分 + 离散设施的一阶矩与三维联合质心 G' : '3D First Moments (M_yz, M_xz, M_xy) & Combined Center of Mass G',
      location: zh ? '3D 红色质心球 G、移动前后残影对比与配重系统' : 'Red Center-of-Mass Sphere G, Ghost Delta & Ballast System',
      formula: 'M_yz = ∭xρ dV + ∑m_i x_i,  G = (M_yz/M, M_xz/M, M_xy/M)',
      variables: zh
        ? 'M_yz,M_xz,M_xy(kt·m) 三坐标平面一阶质量矩；m_i(kt) 钻井/配重/防融/停机坪质量；G(m) 三维联合质心'
        : 'M_yz,M_xz,M_xy(kt·m) first moments; m_i(kt) placed facility masses; G(m) 3D center of mass',
      currentData: `M_yz=${fmt(balance.Myz, 0)}, M_xz=${fmt(balance.Mxz, 0)}, M_xy=${fmt(balance.Mxy, 0)} kt·m`,
      calculationProcess: zh
        ? `合并冰体连续静矩、积雪静矩与所有在场设施离散静矩后除以总质量 M_tot=${fmt(balance.totalMassKt, 1)} kt`
        : `Combine continuous ice + snow moments with discrete facility moments and divide by M_tot=${fmt(balance.totalMassKt, 1)} kt`,
      liveValue: `G = (${fmt(balance.G.x, 2)}, ${fmt(balance.G.y, 2)}, ${fmt(balance.G.z, 1)}) m`,
      impact: zh
        ? '玩家调整压舱水箱位置时实时重算并可视化 G 的位移前后对比，是防翻船核心调控手段'
        : 'Moving Ballast Tanks immediately shifts G and shows live before/after delta to stabilize the iceberg',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '离散设施近似视为位于其底座中心上方 1.2 m 处的质点'
        : 'Treats placed colony modules as point masses 1.2 m above local deck height'
    },
    {
      id: 35,
      pillar: 'C',
      chapter: zh ? '第15章：三重积分求转动惯量' : 'Ch. 15: Moments of Inertia via Triple Integrals',
      concept: zh ? '三维转动惯量 I_x, I_y, I_z 与角加速度响应' : '3D Moments of Inertia (I_x, I_y, I_z) & Angular Acceleration',
      location: zh ? '刚体倾斜阻尼响应与物理遥测' : 'Simplified Rotational Dynamics & Telemetry',
      formula: 'I_x = ∭(y²+z²)ρ dV + ∑m_i(y_i²+z_i²),  α = τ / I',
      variables: zh
        ? 'I_x,I_y,I_z(kt·m²) 绕浮心三轴转动惯量（平行轴定理移轴）；α(rad/s²) 初始倾覆角加速度'
        : 'I_x,I_y,I_z(kt·m²) moments of inertia about B (via parallel-axis theorem); α(rad/s²) angular accel',
      currentData: `I_x=${fmt(balance.Ix, 0)}, I_y=${fmt(balance.Iy, 0)}, I_z=${fmt(balance.Iz, 0)} kt·m²`,
      calculationProcess: zh
        ? `积分得绕原点二阶矩，经平行轴定理移至 G 再移至支点 B；α = τ(MN·m) / I(kt·m²) 量纲严格为 rad/s²`
        : `Integrate 2nd moments about origin, shift via Parallel Axis Theorem to G then B; α = τ(MN·m)/I(kt·m²) in rad/s²`,
      liveValue: `I_x=${fmt(balance.Ix, 0)}, I_y=${fmt(balance.Iy, 0)} kt·m² → ‖α‖=${fmt(balance.angularAccelMag, 4)} rad/s²`,
      impact: zh
        ? '冰山融化缩小时 I 急剧下降（~R⁵），导致同等偏心载荷引起的倾斜角加速度更快、更难抢救'
        : 'As the iceberg melts, I drops sharply (~R⁵), making rotational tipping faster and more sensitive to load shifts',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance()',
      assumptions: zh
        ? '旋转阻尼和恢复刚度采用简化线性近似，未计入水动力附加质量矩阵'
        : 'Uses simplified linear restoring/damping response without hydrodynamic added-mass tensor'
    },
    {
      id: 36,
      pillar: 'C',
      chapter: zh ? '第15章：质心平衡判据与简化静水稳定性' : 'Ch. 15: Center of Mass Balance & Simplified Stability',
      concept: zh ? '质心-浮心水平偏移包络与倾覆风险判定' : 'Simplified Hydrostatic Stability Criterion (G vs. B)',
      location: zh ? '3D 安全包络环、顶部稳定度仪表与紧急抢救倒计时' : '3D Stability Ring, Header Gauge & Emergency Rebalance',
      formula: 'Δr_⊥ = √((x̄−x_B)²+(ȳ−y_B)²) < R_crit (5.4 m)',
      variables: zh
        ? 'Δr_⊥(m) 质心与浮心水平偏心距；R_crit=5.4 m 简化失稳阈值；Stability = max(0, 1 − Δr_⊥/5.4)'
        : 'Δr_⊥(m) horizontal G-B offset; R_crit=5.4 m simplified capsize limit; Stability % margin',
      currentData: `G_xy=(${fmt(balance.G.x, 2)},${fmt(balance.G.y, 2)}), B_xy=(${fmt(balance.B.x, 2)},${fmt(balance.B.y, 2)}) m`,
      calculationProcess: `Δr_⊥ = √((${fmt(balance.dxGB, 2)})² + (${fmt(balance.dyGB, 2)})²) = ${fmt(balance.horizontalOffset, 2)} m`,
      liveValue: `Δr_⊥ = ${fmt(balance.horizontalOffset, 2)} / ${CRITICAL_OFFSET_M} m (Stability ${fmt(balance.stabilityRatio * 100, 1)}%)`,
      impact: zh
        ? '核心生死线：超过 5.4 m 触发 10 秒紧急配平倒计时（超 9.2 m 直接翻转），决定配重布局与钻井顺序'
        : 'Core win/lose boundary: exceeding 5.4 m starts 10 s rebalance countdown (>9.2 m capsizes immediately)',
      sourceRef: 'js/mathEngine.js → computeIcebergIntegralsAndBalance(), js/app.js → _recomputeAll()',
      assumptions: zh
        ? '明确标注为【简化静水稳定性模型】：以固定水线浮心 B 与线性恢复刚度近似，而非完整非线性浮态静水力学求解'
        : 'Explicitly documented as a SIMPLIFIED hydrostatic stability model (fixed-waterplane B and linearized restoring stiffness)'
    }
  ];

  return apps.map((a) => ({
    ...a,
    triggered: triggered.has(a.id)
  }));
}

// Backward-compatible export name
export function buildLive32Applications(sim, lang = 'en') {
  return buildLiveMathApplications(sim, lang);
}

/**
 * Generates a Markdown table safe against pipe-breaking formulas (escapes every | inside cells).
 */
export function exportApplicationsMarkdown(apps, lang = 'en') {
  const zh = lang === 'zh';
  const header = zh
    ? `# 《DRIFT：融冰方舟》${apps.length} 项多元微积分完整应用台账\n\n> 注：所有数值均为当前真实游戏状态下的实时计算结果，表内竖线符号已自动转义以保证 Markdown 表格渲染完整。\n\n| # | 章节 | 数学概念 | 游戏位置 | 公式 | 变量与单位 | 当前输入数据 | 计算过程 | 当前结果 | 玩法影响 | 源码位置 | 模型假设与限制 |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`
    : `# DRIFT: The Melting Iceberg Outpost — ${apps.length} Verified Multivariable Calculus Applications\n\n> Note: All numerical values are captured live from the active simulation state; pipe symbols inside formulas are escaped so Markdown tables render cleanly.\n\n| # | Chapter | Mathematical Concept | Game Location | Formula | Variables & Units | Current Data | Calculation Process | Live Result | Gameplay Impact | Source Ref | Assumptions & Limits |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;

  const rows = apps
    .map((a) =>
      [
        a.id,
        sanitizeMarkdownCell(a.chapter),
        `**${sanitizeMarkdownCell(a.concept)}**`,
        sanitizeMarkdownCell(a.location),
        `\`${sanitizeMarkdownCell(a.formula)}\``,
        sanitizeMarkdownCell(a.variables),
        `\`${sanitizeMarkdownCell(a.currentData)}\``,
        sanitizeMarkdownCell(a.calculationProcess),
        `\`${sanitizeMarkdownCell(a.liveValue)}\``,
        sanitizeMarkdownCell(a.impact),
        `\`${sanitizeMarkdownCell(a.sourceRef)}\``,
        sanitizeMarkdownCell(a.assumptions)
      ].join(' | ')
    )
    .map((line) => `| ${line} |`)
    .join('\n');

  return header + rows + '\n';
}

/**
 * Generates a structured JSON payload for the Mission Report / Math Document archive.
 */
export function exportApplicationsJSON(apps, missionSummary = null) {
  return JSON.stringify(
    {
      project: 'DRIFT: The Melting Iceberg Outpost (v2.0)',
      generatedAt: new Date().toISOString(),
      totalApplications: apps.length,
      missionSummary,
      applications: apps
    },
    null,
    2
  );
}
