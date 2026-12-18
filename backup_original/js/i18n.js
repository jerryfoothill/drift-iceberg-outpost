/**
 * Bilingual Dictionary (English / 中文) for DRIFT: The Melting Iceberg Outpost
 */

export const I18N = {
  en: {
    appTitle: 'DRIFT: THE MELTING ICEBERG OUTPOST',
    appSubtitle: 'Multivariable Calculus Real-Time Polar Physics & Strategy Lab',
    cycleLabel: 'CYCLE',
    coresLabel: 'ICE CORES',
    stabilityLabel: 'STABILITY',
    buoyancyLabel: 'BUOYANCY',
    mathXrayBtn: 'MATH X-RAY',
    ledgerBtn: '32 MATH APPS',
    sandboxBtn: 'DEMO SANDBOX',
    briefingBtn: 'BRIEFING',
    langBtn: '中文',
    playBtn: 'AUTO DRIFT',
    pauseBtn: 'PAUSE',
    stepBtn: '+1 CYCLE',
    resetBtn: 'RESET',

    // Left Panel
    thermalTitle: 'Ocean Thermal Field T(X, Y)',
    thermalHint: 'Steer along steepest cooling −∇T to slow melting & prevent thermal calving.',
    headingLabel: 'Thruster Heading θ',
    alignNegGradBtn: 'Align to −∇T (Optimal Cooling)',
    tempReadout: 'Water Temp T',
    gradMagReadout: 'Front Stress ‖∇T‖',
    dirDerivReadout: 'Dir. Deriv D_u T',
    chainRuleReadout: 'Chain Rule dT/dt',

    // Center Overlays
    subsurfaceLabel: 'Subsurface Abyssal X-Ray',
    cursorInspectorTitle: 'Surface Calculus Probe',
    emergencyTitle: 'CALVING FRACTURE! EMERGENCY REBALANCE',
    emergencySub: 'Parabolic slab detached — counter-place Ballast Tank before capsize!',
    extractReadyBtn: 'EXTRACT ICE CORE & AIRLIFT',
    launchDroneBtn: 'LAUNCH 3D SUPPLY DRONE',

    // Modules
    modulesTitle: 'Outpost Modules (Click Deck to Deploy)',
    mod_drill: 'Deep Core Drill',
    mod_drill_desc: '18.5 kt • Deploy near CORE-α/β/γ extrema to extract ancient cores',
    mod_ballast: 'Cryo-Ballast Tank',
    mod_ballast_desc: '16.0 kt • Heavy counterweight to pull Center of Mass G back to B',
    mod_cryo: 'Cryo-Shield Tower',
    mod_cryo_desc: '5.2 kt • Slows local ablation over polar sector ∬ r dr dθ',
    mod_helipad: 'Drone Helipad',
    mod_helipad_desc: '3.8 kt • Relocates 3D parametric drone landing target P₃',
    mod_remove: 'Deconstruct Mode',
    mod_remove_desc: 'Click any placed module on the iceberg to remove it',

    // Right Panel
    lagrangeTitle: 'Lagrange Reactor Optimizer',
    lagrangeSub: 'Max S(x,y) = 10·x^α·y^β  s.t.  g(x,y) = x + 1.25y = 100 MW',
    cryoAllocLabel: 'Cryo-Cooling Power (x)',
    applyLagrangeBtn: 'Snap to ∇S = λ∇g Optimum',
    droneTuningTitle: '3D Drone Vector Trajectory r(t)',
    apexSliderLabel: 'Trajectory Apex Altitude',
    windCompLabel: 'Aurora Wind Compensation',
    mathPanelTitle: 'Live Multivariable Calculus Telemetry',
    pillarA: 'I. Vectors & 3D Motion r(t) (Apps 1–10)',
    pillarB: 'II. Gradients, Hessian & Lagrange (Apps 11–21)',
    pillarC: 'III. Multiple Integrals & Balance (Apps 22–32)',

    // Sandbox controls
    sbCalve: 'Trigger Calving Fracture',
    sbAurora: 'Toggle Aurora Wind Storm',
    sbDrone: 'Test 3D Drone Flight',
    sbXrayMax: 'Full Underwater X-Ray',

    // Modals
    briefTitle: 'MISSION BRIEFING: PROJECT DRIFT',
    briefLead:
      'Your Arctic research colony rests atop a drifting, non-uniformly melting 3D iceberg. Every visual and rule is governed in real time by Multivariable Calculus.',
    briefStep1Title: '1. Thermal Gradient Navigation (−∇T)',
    briefStep1Body:
      'Steer the iceberg along −∇T(X,Y) on the left contour map to escape warm currents and minimize dT/dt = ∇T · v.',
    briefStep2Title: '2. Triple Integrals & Center-of-Mass Balance (G vs. B)',
    briefStep2Body:
      'Slide "Subsurface X-Ray" to inspect the 90% submerged glacial keel. Keep the Red Center of Mass G aligned over the Cyan Center of Buoyancy B (|G_xy − B_xy| < 5.4 m) or torque τ = (r_G − r_B) × F_g will flip the iceberg!',
    briefStep3Title: '3. Extract 3 Extrema Ice Cores & 3D Drone Airlift',
    briefStep3Body:
      'Deploy the heavy 14.5 kt Deep Core Drill onto the 3 Hessian critical points (Local Max CORE-α, Local Min CORE-β, Saddle CORE-γ) while counter-balancing with Ballast Tanks, then airlift via 3D trajectory r(t)!',
    startMissionBtn: 'ENTER COMMAND COCKPIT',
    winTitle: 'MISSION ACCOMPLISHED — ALL 3 ANCIENT CORES SECURED!',
    loseCapsizeTitle: 'CRITICAL CAPSIZE — CENTER OF MASS EXCEEDED STABILITY ENVELOPE',
    loseMeltTitle: 'BUOYANCY COLLAPSE — ICEBERG VOLUME MELTED BELOW THRESHOLD',
    playAgainBtn: 'LAUNCH NEW EXPEDITION',
    copyReportBtn: 'Copy Markdown Table for Math Doc',
    copiedToast: 'Copied all 32 live calculus applications to clipboard!'
  },
  zh: {
    appTitle: 'DRIFT：融冰方舟 · 极地漂浮科考站',
    appSubtitle: '多元微积分实时物理引擎与三维交互策略实验室',
    cycleLabel: '周期',
    coresLabel: '远古冰芯',
    stabilityLabel: '倾覆稳定度',
    buoyancyLabel: '浮力储备',
    mathXrayBtn: '数学透视仪',
    ledgerBtn: '32项数学台账',
    sandboxBtn: '答辩演示台',
    briefingBtn: '任务简报',
    langBtn: 'EN',
    playBtn: '自动漂流',
    pauseBtn: '暂停时间',
    stepBtn: '+1 周期',
    resetBtn: '重置新局',

    thermalTitle: '海洋温度场导航 T(X, Y)',
    thermalHint: '沿负梯度 −∇T 最速降温方向航行，减缓融冰并避免热应力冰裂。',
    headingLabel: '推进器航向角 θ',
    alignNegGradBtn: '一键锁定 −∇T 最速降温航向',
    tempReadout: '当前水温 T',
    gradMagReadout: '热锋面强度 ‖∇T‖',
    dirDerivReadout: '方向导数 D_u T',
    chainRuleReadout: '链式变温率 dT/dt',

    subsurfaceLabel: '冰下深渊 X 光透视滑块',
    cursorInspectorTitle: '冰面微积分实时探针',
    emergencyTitle: '热应力冰裂崩解！10秒紧急配平警报',
    emergencySub: '边缘冰体沿抛物线断裂入海，重心剧变——请立即在对侧部署压舱水箱！',
    extractReadyBtn: '钻取远古冰芯并无人机空运',
    launchDroneBtn: '发射 3D 极地补给无人机',

    modulesTitle: '科考站模块（选择后点击 3D 冰面部署）',
    mod_drill: '深层冰芯钻井塔',
    mod_drill_desc: '18.5 千吨 • 部署于 α/β/γ 三个驻点极值处钻取冰芯（极重，注意配平！）',
    mod_ballast: '低温压舱配重水箱',
    mod_ballast_desc: '16.0 千吨 • 部署于倾斜反侧，将红色重心 G 拉回青色浮心 B 上方',
    mod_cryo: '极寒护盾制冷塔',
    mod_cryo_desc: '5.2 千吨 • 通过极坐标重积分扇区 ∬ r dr dθ 抑制局地融化',
    mod_helipad: '3D 无人机停机坪',
    mod_helipad_desc: '3.8 千吨 • 改变三维向量值函数航线终点 P₃ 与切平面法向量',
    mod_remove: '拆除回收模式',
    mod_remove_desc: '点击冰面上已部署的建筑将其移除并释放载重',

    lagrangeTitle: '拉格朗日反应堆约束优化',
    lagrangeSub: '最大化 S(x,y) = 10·x^α·y^β  约束: x + 1.25y = 100 MW',
    cryoAllocLabel: '制冷护盾功率分配 (x)',
    applyLagrangeBtn: '一键对齐 ∇S = λ∇g 理论最优解',
    droneTuningTitle: '3D 无人机向量轨迹 r(t) 调参',
    apexSliderLabel: '航线拱顶高度',
    windCompLabel: '极光侧风补偿系数',
    mathPanelTitle: '多元微积分实时遥测面板',
    pillarA: 'I. 三维向量与空间曲线运动 r(t) (应用 1–10)',
    pillarB: 'II. 偏导、梯度、Hessian 与拉格朗日 (应用 11–21)',
    pillarC: 'III. 重积分、变密度质量与重心平衡 (应用 22–32)',

    sbCalve: '现场触发：热应力冰裂崩解',
    sbAurora: '现场切换：极光强风涡旋场',
    sbDrone: '现场演示：3D 无人机空投航线',
    sbXrayMax: '一键开启：100% 冰下深渊透视',

    briefTitle: '任务简报：《DRIFT：融冰方舟》',
    briefLead:
      '你是漂浮冰山科考站总工程师。本系统中没有任何生硬的“做题弹窗”——32 项多元微积分公式实时驱动着洋流、融冰、三维无人机与倾覆物理。',
    briefStep1Title: '1. 洋流热场与负梯度逃生 (−∇T)',
    briefStep1Body:
      '在左侧等温线热力图中调整推进器方向 u，尽量沿着 −∇T 最速降温方向航行，降低链式法则融冰率 dT/dt = ∇T · v。',
    briefStep2Title: '2. 变密度三重积分与重心/浮心平衡 (G vs. B)',
    briefStep2Body:
      '拖动“冰下深渊透视滑块”观察水下 90% 的冰体：必须让红色联合重心 G 与青色浮心 B 的水平偏移保持在 5.4 m 以内，否则力矩 τ = (r_G − r_B) × F_g 会令冰山 180° 翻转倾覆！',
    briefStep3Title: '3. 抢救 3 枚极值点冰芯 + 3D 无人机撤离',
    briefStep3Body:
      '将沉重的“深层冰芯钻井塔”依次部署到 Hessian 判别出的 3 个驻点（极大值 CORE-α、极小值 CORE-β、鞍点 CORE-γ），在对侧加压舱水箱维持平衡，钻取并由 3D 无人机空运撤离即可获胜！',
    startMissionBtn: '进入科考站总控舱',
    winTitle: '科考任务圆满成功 —— 3 枚远古气候冰芯全部安全撤离！',
    loseCapsizeTitle: '冰山失衡倾覆 —— 联合重心 G 超出浮心 B 稳心安全包络线',
    loseMeltTitle: '浮力崩溃 —— 冰山水下重积分体积不足以承载基地总质量',
    playAgainBtn: '开启新一轮极地科考',
    copyReportBtn: '一键复制 32 项实时微积分应用 Markdown（直填作业文档）',
    copiedToast: '已将全部 32 项微积分实时公式与计算值复制到剪贴板！'
  }
};
