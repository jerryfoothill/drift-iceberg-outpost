/**
 * Live 32-Application Multivariable Calculus Ledger Generator
 * Directly maps live simulation telemetry to all 32 distinct rubric points (1 pt each = 30/30 max + 2 buffer).
 */

const fmt = (n, d = 2) => (Number.isFinite(n) ? Number(n).toFixed(d) : '0.00');

export function buildLive32Applications(sim, lang = 'en') {
  const { nav, balance, lagrange, drone, hoverProbe, extrema, state } = sim;
  const zh = lang === 'zh';

  const probe = hoverProbe || {
    x0: 0,
    y0: 0,
    z0: 7.2,
    hx: 0,
    hy: 0,
    linearZ: 7.2,
    exactZ: 7.2,
    approxError: 0.002
  };
  const alpha = extrema[0];
  const beta = extrema[1];
  const gamma = extrema[2];

  return [
    // ================= PILLAR A: VECTORS & 3D MOTION (1–10) =================
    {
      id: 1,
      pillar: 'A',
      concept: zh ? '三维空间位置与相对位移向量' : '3D Position & Relative Displacement Vector',
      location: zh ? '补给船 P₀ 至冰山停机坪 P₃ 航段' : 'Supply Vessel P₀ → Helipad P₃',
      formula: 'Δr = P₃ − P₀ = ⟨x₃−x₀, y₃−y₀, z₃−z₀⟩',
      liveValue: `Δr = ⟨${fmt(drone.disp.x, 1)}, ${fmt(drone.disp.y, 1)}, ${fmt(drone.disp.z, 1)}⟩ m (‖Δr‖ = ${fmt(drone.dist, 1)} m)`,
      impact: zh ? '决定无人机跨海补给与撤离冰芯的基础三维距离' : 'Determines baseline 3D airlift range between ship and tilted pad'
    },
    {
      id: 2,
      pillar: 'A',
      concept: zh ? '单位方向向量归一化' : 'Unit Direction Vector Normalization',
      location: zh ? '无人机发射制导系统' : 'Drone Launch Guidance Gimbal',
      formula: 'u_aim = Δr / ‖Δr‖',
      liveValue: `u_aim = ⟨${fmt(drone.unitAim.x, 3)}, ${fmt(drone.unitAim.y, 3)}, ${fmt(drone.unitAim.z, 3)}⟩`,
      impact: zh ? '锁定无人机初始发射俯仰角与方位角' : 'Sets initial 3D launch azimuth and elevation vector'
    },
    {
      id: 3,
      pillar: 'A',
      concept: zh ? '三维向量加法（极光风场速度合成）' : '3D Vector Addition (Aurora Wind Drift)',
      location: zh ? '极夜三维涡旋风场 W(x,y,z)' : '3D Aurora Vortex Wind Field W(x,y,z)',
      formula: 'v_eff = v_air + W(x,y,z)',
      liveValue: `W = ⟨${fmt(drone.midWind.x, 2)}, ${fmt(drone.midWind.y, 2)}, ${fmt(drone.midWind.z, 2)}⟩ m/s`,
      impact: zh ? '极光风暴侧风偏移无人机航迹，需调节侧风补偿系数' : 'Deflects drone flight path laterally; requires wind compensation'
    },
    {
      id: 4,
      pillar: 'A',
      concept: zh ? '三维向量点积（着陆倾角安全判定）' : '3D Dot Product (Touchdown Angle Check)',
      location: zh ? '倾斜冰面停机坪降落检测' : 'Tilted Helipad Touchdown Envelope',
      formula: 'θ_land = arccos((−v(1) · n_pad) / (‖v(1)‖‖n_pad‖))',
      liveValue: `θ_land = ${fmt(drone.landingAngleDeg, 1)}° (${drone.safeLanding ? (zh ? '安全 < 44°' : 'SAFE < 44°') : (zh ? '过陡警告' : 'STEEP WARN')})`,
      impact: zh ? '冰山过度倾斜会增大着陆夹角，超限将导致无人机擦撞' : 'Excessive iceberg tilt widens touchdown angle and risks abort'
    },
    {
      id: 5,
      pillar: 'A',
      concept: zh ? '向量投影（逆风/顺风功耗分量）' : 'Vector Projection (Headwind Drag Power)',
      location: zh ? '无人机电池能耗引擎' : 'Drone Battery Drain Model',
      formula: 'proj_v(W) = ((W · v) / ‖v‖²) v',
      liveValue: `comp_v(W) = ${fmt(drone.windProjection.scalarComponent, 2)} m/s`,
      impact: zh ? '负投影代表逆风阻力，直接增加单次空投电力消耗' : 'Negative scalar projection indicates headwind drag penalty'
    },
    {
      id: 6,
      pillar: 'A',
      concept: zh ? '三维向量叉积（曲面法向量与倾覆力矩）' : '3D Cross Product (Surface Normal & Capsizing Torque)',
      location: zh ? '重心 G 与浮心 B 刚体力学核心' : 'Rigid-Body G–B Capsizing Dynamics',
      formula: 'τ = (r_G − r_B) × F_g,   n = ⟨1,0,h_x⟩ × ⟨0,1,h_y⟩',
      liveValue: `‖τ‖ = ${fmt(balance.torque.mag, 1)} MN·m`,
      impact: zh ? '叉积力矩直接驱动 3D 冰山实时俯仰/横滚倾斜角与翻船判定' : 'Cross-product torque directly drives live 3D pitch/roll & capsize'
    },
    {
      id: 7,
      pillar: 'A',
      concept: zh ? '三维空间平面方程与点面净空距离' : '3D Plane Equation & Approach Clearance',
      location: zh ? '无人机最终进近阶段 (t = 0.85)' : 'Final Approach Clearance Plane (t = 0.85)',
      formula: 'd = |n_x x + n_y y + n_z z + D| / ‖n‖',
      liveValue: `d_clear = ${fmt(drone.clearanceDist, 2)} m`,
      impact: zh ? '确保无人机下降航线不会撞击停机坪切平面边缘冰脊' : 'Verifies approach path clears tilted glacial ridge plane'
    },
    {
      id: 8,
      pillar: 'A',
      concept: zh ? '三维向量值函数空间参数曲线 r(t)' : '3D Vector-Valued Parametric Trajectory r(t)',
      location: zh ? '3D 视口发光无人机航线弧' : '3D Viewport Glowing Drone Flight Arc',
      formula: 'r(t) = ⟨x(t), y(t), z(t)⟩,  t ∈ [0, 1]',
      liveValue: `r(0.5) = ⟨${fmt(drone.points[32].r.x, 1)}, ${fmt(drone.points[32].r.y, 1)}, ${fmt(drone.points[32].r.z, 1)}⟩ m`,
      impact: zh ? '实时生成穿越极光风场的三维平滑空投/撤离路径' : 'Generates continuous 3D airlift trajectory across ocean & aurora'
    },
    {
      id: 9,
      pillar: 'A',
      concept: zh ? '速度向量 r′(t)、速率与加速度向量 r″(t)' : 'Velocity r′(t), Speed & Acceleration r″(t)',
      location: zh ? '无人机飞行动力学监控' : 'Drone Kinematics & G-Load Telemetry',
      formula: 'v(t) = r′(t),  speed = ‖v(t)‖,  a(t) = r″(t)',
      liveValue: `‖v‖_max = ${fmt(drone.maxSpeed, 1)} m/s, ‖a‖_max = ${fmt(drone.maxAccel, 1)} m/s²`,
      impact: zh ? '监控冰芯样本运输过程中的最大速度与加速度过载' : 'Governs flight duration and peak structural G-force on ice cores'
    },
    {
      id: 10,
      pillar: 'A',
      concept: zh ? '空间曲线弧长积分与三维曲率 κ(t)' : '3D Arc Length Integral & Space Curvature κ(t)',
      location: zh ? '航线曲率色带渲染与精确能耗结算' : 'Trajectory Curvature Ribbon & Fuel Cost',
      formula: 'L = ∫₀¹ ‖r′(t)‖ dt,   κ(t) = ‖r′×r″‖ / ‖r′‖³',
      liveValue: `L = ${fmt(drone.arcLength, 1)} m, κ_max = ${fmt(drone.maxCurvature, 4)} m⁻¹`,
      impact: zh ? '弧长决定精确耗电量；曲率过高处航线变橙色预警急转失控' : 'Arc length sets exact energy cost; high κ highlights sharp turns'
    },

    // ================= PILLAR B: PARTIAL DERIVATIVES, GRADIENTS & OPTIMIZATION (11–21) =================
    {
      id: 11,
      pillar: 'B',
      concept: zh ? '多元标量场建模 T(X,Y) 与 h(x,y)' : 'Multivariable Scalar Fields T(X,Y) & h(x,y)',
      location: zh ? '左侧海洋热力图 & 中央 3D 冰面地形' : '2D Ocean Heatmap & 3D Glacial Deck Mesh',
      formula: 'T(X,Y): ℝ²→ℝ (°C),   z = h(x,y): R⊂ℝ²→ℝ (m)',
      liveValue: `T = ${fmt(nav.T, 2)} °C, h(probe) = ${fmt(probe.z0, 2)} m`,
      impact: zh ? '构建海洋冷暖涡旋与双峰一谷一鞍的真实三维冰山顶面' : 'Defines ocean warm/cold eddies and 3D glacial topography'
    },
    {
      id: 12,
      pillar: 'B',
      concept: zh ? '一阶偏导数（局地坡度与温度空间变化率）' : 'First-Order Partial Derivatives (T_X, T_Y, h_x, h_y)',
      location: zh ? '鼠标悬停微积分探针 & 洋流遥测' : 'Surface Hover Probe & Thermal Telemetry',
      formula: '∂T/∂X, ∂T/∂Y;   ∂h/∂x, ∂h/∂y',
      liveValue: `T_X=${fmt(nav.Tx, 3)}, T_Y=${fmt(nav.Ty, 3)} | h_x=${fmt(probe.hx, 3)}, h_y=${fmt(probe.hy, 3)}`,
      impact: zh ? '度量冰面东西/南北局部陡峭度（过陡处提醒建筑滑移风险）' : 'Measures local E-W / N-S deck steepness and thermal gradients'
    },
    {
      id: 13,
      pillar: 'B',
      concept: zh ? '切平面方程与全微分线性近似 L(x,y)' : 'Tangent Plane & Linear Approximation L(x,y)',
      location: zh ? '3D 鼠标悬停半透明切平面预览片' : '3D Hover Translucent Tangent Plane Quad',
      formula: 'L(x,y) = h(x₀,y₀) + h_x(x−x₀) + h_y(y−y₀)',
      liveValue: `L = ${fmt(probe.linearZ, 2)} m vs h = ${fmt(probe.exactZ, 2)} m (|err| = ${fmt(probe.approxError, 3)} m)`,
      impact: zh ? '评估重型建筑底座在局部切平面上的平整度与地基误差' : 'Estimates module foundation leveling error over 2m footprint'
    },
    {
      id: 14,
      pillar: 'B',
      concept: zh ? '梯度向量 ∇T 与负梯度最速降温逃生 (−∇T)' : 'Gradient Vector ∇T & Steepest Cooling (−∇T)',
      location: zh ? '左侧海洋导航图青色矢量箭头场' : '2D Thermal Map Cyan Escape Vector Field',
      formula: '−∇T = −⟨∂T/∂X, ∂T/∂Y⟩',
      liveValue: `−∇T/‖∇T‖ = ⟨${fmt(nav.escapeUx, 2)}, ${fmt(nav.escapeUy, 2)}⟩`,
      impact: zh ? '实时指引玩家推进器指向降温最快的极寒安全海域' : 'Guides player thruster toward fastest-cooling polar sanctuary'
    },
    {
      id: 15,
      pillar: 'B',
      concept: zh ? '梯度模长 ‖∇T‖（热锋面剪切崩解风险）' : 'Gradient Magnitude ‖∇T‖ (Thermal Stress Front)',
      location: zh ? '热应力冰裂崩解（Calving）触发器' : 'Thermal Calving Fracture Trigger',
      formula: '‖∇T‖ = √((∂T/∂X)² + (∂T/∂Y)²)',
      liveValue: `‖∇T‖ = ${fmt(nav.mag, 4)} °C/km`,
      impact: zh ? '梯度模长过大意味着冷暖锋面剧烈温差，大幅提高冰裂概率' : 'High thermal gradient induces differential expansion & calving'
    },
    {
      id: 16,
      pillar: 'B',
      concept: zh ? '方向导数 D_u T = ∇T · u' : 'Directional Derivative D_u T = ∇T · u',
      location: zh ? '推进器航向角 θ 实时效率反馈' : 'Thruster Heading θ Efficiency Readout',
      formula: 'D_u T = ∇T · ⟨cos θ, sin θ⟩',
      liveValue: `D_u T = ${fmt(nav.dirDeriv, 4)} °C/km`,
      impact: zh ? '衡量玩家当前所选推进方向上的单位距离水温变化率' : 'Quantifies temperature rate of change per km along chosen heading'
    },
    {
      id: 17,
      pillar: 'B',
      concept: zh ? '多元复合函数链式法则 dT/dt' : 'Multivariable Chain Rule dT/dt = ∇T · v',
      location: zh ? '每周期动态融冰速率结算器' : 'Per-Cycle Dynamic Melt Rate Engine',
      formula: 'dT/dt = (∂T/∂X)(dX/dt) + (∂T/∂Y)(dY/dt)',
      liveValue: `dT/dt = ${fmt(nav.dTdt, 3)} °C/cycle`,
      impact: zh ? '结合洋流漂移与推进合速度 v，决定冰山每周期真实升温/降温速率' : 'Combines ocean drift + thrust velocity to set real-time warming rate'
    },
    {
      id: 18,
      pillar: 'B',
      concept: zh ? '等高线（等温线）与梯度严格正交性' : 'Level Curves (Isotherms) & Gradient Orthogonality',
      location: zh ? '2D 等温线轮廓图 & 3D 冰面等高线环' : '2D Isotherm Contours & 3D Elevation Rings',
      formula: '∇T · t_isotherm = 0',
      liveValue: `∇T · t_iso = ${fmt(nav.orthogonalityDot, 6)}`,
      impact: zh ? '可视化导航辅助：最优逃生箭头处处垂直穿过等温线' : 'Visual navigation law: escape vectors cross isotherms at 90°'
    },
    {
      id: 19,
      pillar: 'B',
      concept: zh ? '驻点求解与二阶偏导 Hessian 判别法' : 'Critical Points & Hessian Second Derivative Test',
      location: zh ? '3 枚远古冰芯矿点 (CORE-α, β, γ)' : '3 Ancient Ice-Core Sites (CORE-α, β, γ)',
      formula: '∇h = 0,   D = h_xx·h_yy − (h_xy)²',
      liveValue: `α(Max D=${fmt(alpha.hessianD, 4)}), β(Min D=${fmt(beta.hessianD, 4)}), γ(Saddle D=${fmt(gamma.hessianD, 4)})`,
      impact: zh ? '精确锁定冰峰（极大）、避风盆地（极小）与冰脊山口（鞍点）三大取样点' : 'Pinpoints Glacial Peak (Max), Cryo-Basin (Min) & Ridge Pass (Saddle)'
    },
    {
      id: 20,
      pillar: 'B',
      concept: zh ? '拉格朗日乘数法受约束最优化' : 'Lagrange Multipliers Constrained Optimization',
      location: zh ? '右侧反应堆 100 MW 功率分配器与相切图' : 'Right Panel 100 MW Reactor Allocator & Plot',
      formula: '∇S(x,y) = λ∇g(x,y),   x + 1.25y = 100',
      liveValue: `(x*, y*) = (${fmt(lagrange.xOpt, 1)}, ${fmt(lagrange.yOpt, 1)}) MW, λ* = ${fmt(lagrange.lambdaOpt, 3)}, Eff = ${fmt(lagrange.efficiencyRatio * 100, 1)}%`,
      impact: zh ? '在总电力约束下平衡制冷与推进功率，逼近相切最优解可显著减缓融化' : 'Maximizes survival efficiency S(x,y); tangency cuts ice ablation'
    },
    {
      id: 21,
      pillar: 'B',
      concept: zh ? '有界闭区域上的全局最值分析' : 'Global Extrema on Compact Bounded Domain R̄',
      location: zh ? '全冰面最低风寒暴露避难选址标记' : 'Optimal Low-Wind-Chill Shelter Evaluator',
      formula: 'min_{(x,y)∈R̄} W(x,y) (Interior Critical vs ∂R)',
      liveValue: `min W = ${fmt(balance.bestShelterPoint.score, 2)} at (${fmt(balance.bestShelterPoint.x, 1)}, ${fmt(balance.bestShelterPoint.y, 1)})`,
      impact: zh ? '对比内部驻点与边界 ∂R，标出综合风寒损耗最低的建站坐标' : 'Compares interior basin vs. boundary ∂R for optimal module shelter'
    },

    // ================= PILLAR C: MULTIPLE INTEGRALS & CENTER OF MASS (22–32) =================
    {
      id: 22,
      pillar: 'C',
      concept: zh ? '直角坐标二重积分求不规则冰面面积' : 'Cartesian Double Integral for Irregular Deck Area',
      location: zh ? '可建造冰山顶面甲板 R' : 'Buildable Iceberg Top Deck R',
      formula: 'A_deck = ∬_R 1 dx dy',
      liveValue: `A_deck = ${fmt(balance.deckArea, 0)} m²`,
      impact: zh ? '实时统计融化与冰裂后剩余的可部署科考空间面积' : 'Tracks remaining buildable surface area as iceberg melts/calves'
    },
    {
      id: 23,
      pillar: 'C',
      concept: zh ? '极坐标二重积分求制冷/雷达扇区覆盖面积' : 'Polar Double Integral for Cryo/Radar Sector Area',
      location: zh ? '极寒护盾塔与雷达圆形/扇形覆盖圈' : 'Cryo-Shield & Radar Polar Coverage Zones',
      formula: 'A_cov = ∫_{θ₁}^{θ₂} ∫₀^{R} r dr dθ',
      liveValue: `A_cov = ${fmt(balance.cryoCoverageArea, 0)} m²`,
      impact: zh ? '决定极寒护盾塔有效抑制融冰的总辐射保护面积' : 'Determines active cryo-protection footprint slowing surface melt'
    },
    {
      id: 24,
      pillar: 'C',
      concept: zh ? '二重积分求水下以上曲顶冰体体积' : 'Double Integral for Above-Water Glacial Volume',
      location: zh ? '海平面 z = 0 以上冰峰实体' : 'Above-Water Iceberg Freeboard Solid',
      formula: 'V_top = ∬_R h(x,y) dA',
      liveValue: `V_top = ${fmt(balance.topVolume, 0)} m³`,
      impact: zh ? '量化水面上方可见冰川体积及其对高重心位置的影响' : 'Quantifies freeboard ice volume contributing to upper mass moment'
    },
    {
      id: 25,
      pillar: 'C',
      concept: zh ? '极坐标二重积分求向阳面非对称融冰体积损耗' : 'Polar Double Integral for Asymmetric Ablation Loss',
      location: zh ? '暖流迎水面边缘消融带' : 'Warm-Current-Facing Peripheral Ablation Rim',
      formula: 'ΔV_melt = ∫_{-π}^{π} ∫_{r_in}^{R(θ)} δh(r,θ) r dr dθ',
      liveValue: `ΔV_melt = ${fmt(balance.polarAblationVolumeRate, 1)} m³/cycle`,
      impact: zh ? '暖流侧融化更快，引发非对称体积损失与质心持续漂移' : 'Asymmetric edge melting drives progressive Center-of-Mass drift'
    },
    {
      id: 26,
      pillar: 'C',
      concept: zh ? '曲线边界区域拆分积分（抛物线冰裂崩解）' : 'Split-Domain Integration Across Parabolic Calving Curve',
      location: zh ? '冰裂断层线 u = c − a·v²' : 'Parabolic Calving Fracture Boundary u = c − a·v²',
      formula: '∬_{R \\ R_calved} f(x,y) dA',
      liveValue: `${state.calvingFractures.length} ${zh ? '条活跃断层已切除积分域' : 'active fracture(s) clipped from R'}`,
      impact: zh ? '冰裂瞬间从积分域扣除崩塌冰块，引发质量与重心剧烈跳变' : 'Instantly removes calved slab from integration domain, jolting G'
    },
    {
      id: 27,
      pillar: 'C',
      concept: zh ? '二维变密度二重积分求表层积雪质量' : '2D Varying-Density Integral for Snowpack Mass',
      location: zh ? '冰山甲板非均匀积雪/霜冻层 σ(x,y)' : 'Non-Uniform Surface Snow/Frost Layer σ(x,y)',
      formula: 'M_snow = ∬_R σ(x,y) dA',
      liveValue: `M_snow = ${fmt(balance.snowMass, 2)} kt`,
      impact: zh ? '计算表层非均匀积雪附加荷载对顶层静矩的贡献' : 'Adds spatially varying surface snow load to upper vertical moment'
    },
    {
      id: 28,
      pillar: 'C',
      concept: zh ? '三重积分求水下冰体体积与阿基米德浮心 B' : 'Triple Integral for Submerged Keel Volume & Buoyancy B',
      location: zh ? '水下深渊透视区 z ∈ [−k(x,y), 0] 及青色球 B' : 'Submerged Glacial Keel & Cyan Buoyancy Sphere B',
      formula: 'V_sub = ∭_{E_sub} 1 dV,   F_B = ρ_sea g V_sub',
      liveValue: `V_sub = ${fmt(balance.subVolume, 0)} m³, B = (${fmt(balance.B.x, 2)}, ${fmt(balance.B.y, 2)}, ${fmt(balance.B.z, 2)}) m`,
      impact: zh ? '决定最大承载浮力上限（防沉没）以及浮力支撑中心 B 的三维坐标' : 'Determines max Archimedes buoyant capacity and support point B'
    },
    {
      id: 29,
      pillar: 'C',
      concept: zh ? '三维变密度三重积分求冰山非均匀总质量' : '3D Varying-Density Triple Integral for Iceberg Mass',
      location: zh ? '含深层玄冰与冰碛岩核的三维冰体 ρ(x,y,z)' : 'Stratified Ice + Moraine Basalt Pocket ρ(x,y,z)',
      formula: 'M_ice = ∭_E ρ(x,y,z) dV',
      liveValue: `M_ice = ${fmt(balance.iceMass, 1)} kt (+ Modules ${fmt(balance.modulesMass, 1)} kt = ${fmt(balance.totalMassKt, 1)} kt)`,
      impact: zh ? '真实模拟上轻下重及内嵌偏心岩石密度，制造天然重心偏移挑战' : 'Models depth-compressed ice & asymmetric rock pocket mass'
    },
    {
      id: 30,
      pillar: 'C',
      concept: zh ? '三维坐标平面质量静矩 M_yz, M_xz, M_xy' : '3D First Moments of Mass (M_yz, M_xz, M_xy)',
      location: zh ? '冰体连续积分静矩 + 科考建筑离散静矩合成' : 'Continuous Ice Integral + Discrete Module Moments',
      formula: 'M_yz = ∭_E xρ dV + ∑ m_i x_i  (and M_xz, M_xy)',
      liveValue: `M_yz=${fmt(balance.Myz, 0)}, M_xz=${fmt(balance.Mxz, 0)}, M_xy=${fmt(balance.Mxy, 0)} kt·m`,
      impact: zh ? '玩家每放置一座钻井塔或压舱水箱，实时更新三轴总质量静矩' : 'Updates instantly whenever player places Drill Rig or Ballast Tank'
    },
    {
      id: 31,
      pillar: 'C',
      concept: zh ? '三维联合质心（重心）坐标求解 G(x̄, ȳ, z̄)' : 'Combined 3D Center of Mass Coordinates G(x̄, ȳ, z̄)',
      location: zh ? '3D 冰山内部发光红色重心球 G' : 'Glowing Red Center-of-Mass Sphere G in 3D Iceberg',
      formula: '(x̄, ȳ, z̄) = (M_yz / M,  M_xz / M,  M_xy / M)',
      liveValue: `G = (${fmt(balance.G.x, 2)}, ${fmt(balance.G.y, 2)}, ${fmt(balance.G.z, 2)}) m`,
      impact: zh ? '直观展示整座冰山与所有科考设施的质量集中平衡点位置' : 'Pinpoints exact 3D mass balance point of iceberg + colony modules'
    },
    {
      id: 32,
      pillar: 'C',
      concept: zh ? '重心作为物理平衡点的稳心防倾覆机制' : 'Center of Mass as Point of Balance (Stability Criterion)',
      location: zh ? '重心 G 与浮心 B 水平偏差安全包络圈' : 'Horizontal G–B Offset vs. 5.4 m Stability Envelope',
      formula: 'Δr_⊥ = √((x̄ − x_B)² + (ȳ − y_B)²) < R_crit (5.4 m)',
      liveValue: `Δr_⊥ = ${fmt(balance.horizontalOffset, 2)} m / 5.40 m (${zh ? '稳定度' : 'Stability'} ${fmt(balance.stabilityRatio * 100, 0)}%)`,
      impact: zh ? '核心生死红线：重心偏离浮心支撑包络线即失去恢复力矩并 180° 翻转！' : 'Core win/lose law: exceeding 5.4 m offset triggers 180° capsize!'
    }
  ];
}

export function exportApplicationsMarkdown(apps, lang = 'en') {
  const header =
    lang === 'zh'
      ? '# 《DRIFT：融冰方舟》32 项多元微积分实时应用清单\n\n| # | 数学概念 | 游戏内位置 | 数学模型 / 公式 | 当前实时计算值 | 对机制与决策的影响 |\n|---|---|---|---|---|---|\n'
      : '# DRIFT: The Melting Iceberg Outpost — 32 Multivariable Calculus Applications\n\n| # | Mathematical Concept | Exact Location in Game | Model / Formula | Live Computed Value | Gameplay & System Effect |\n|---|---|---|---|---|---|\n';

  const rows = apps
    .map(
      (a) =>
        `| ${a.id} | **${a.concept}** | ${a.location} | \`${a.formula}\` | \`${a.liveValue}\` | ${a.impact} |`
    )
    .join('\n');
  return header + rows + '\n';
}
