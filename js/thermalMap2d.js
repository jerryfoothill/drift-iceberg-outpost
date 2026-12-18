/**
 * 2D Mathematical Visualization Canvases (v2.0):
 *   1. Spatiotemporal Ocean Thermal Field T(X, Y, t) Contour Heatmap + −∇T Vector Field + Interactive Heading Control
 *   2. Lagrange Multiplier Tangency Plot: F(x, y) Iso-Curves vs. Budget Constraint g(x, y) = 100 MW & Feasibility Bounds [10, 85]
 */

import { oceanTemperature, oceanGradient } from './mathEngine.js';

function tempToRGB(T) {
  const norm = Math.max(0, Math.min(1, (T + 3.2) / 10.6));
  const stops = [
    [8, 26, 58],     // Deep freezing abyss (-3.2°C)
    [14, 78, 128],   // Sub-zero polar blue
    [22, 148, 162],  // 0°C–1.8°C glacial cyan
    [214, 158, 46],  // Warm current amber
    [218, 58, 58]    // Critical thermal eddy (+7.4°C)
  ];
  const scaled = norm * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const f = scaled - idx;
  const c0 = stops[idx];
  const c1 = stops[idx + 1];
  return [
    Math.round(c0[0] + (c1[0] - c0[0]) * f),
    Math.round(c0[1] + (c1[1] - c0[1]) * f),
    Math.round(c0[2] + (c1[2] - c0[2]) * f)
  ];
}

export class OceanThermalCanvas {
  constructor(canvas, onHeadingChange) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHeadingChange = onHeadingChange;
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = 160;
    this.offscreen.height = 160;
    this.cachedTime = null;
    this.isPointerDown = false;
    this.lastSim = null;

    this._bindEvents();
    this._bakeHeatmap(0);
  }

  _bakeHeatmap(t = 0) {
    if (this.cachedTime === t) return;
    this.cachedTime = t;
    const w = this.offscreen.width;
    const h = this.offscreen.height;
    const octx = this.offscreen.getContext('2d');
    const img = octx.createImageData(w, h);
    const data = img.data;

    for (let py = 0; py < h; py++) {
      const Y = 100 - (py / (h - 1)) * 200;
      for (let px = 0; px < w; px++) {
        const X = -100 + (px / (w - 1)) * 200;
        const T = oceanTemperature(X, Y, t);
        const contourDist = Math.abs(T - Math.round(T));
        const isLine = contourDist < 0.048;
        const [r, g, b] = tempToRGB(T);
        const idx = (py * w + px) * 4;
        data[idx] = isLine ? Math.min(255, r + 48) : r;
        data[idx + 1] = isLine ? Math.min(255, g + 55) : g;
        data[idx + 2] = isLine ? Math.min(255, b + 60) : b;
        data[idx + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
  }

  _bindEvents() {
    const steerFromEvent = (e) => {
      if (!this.lastSim) return;
      const rect = this.canvas.getBoundingClientRect();
      const cx = ((this.lastSim.state.worldX + 100) / 200) * rect.width;
      const cy = ((100 - this.lastSim.state.worldY) / 200) * rect.height;
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const dx = mx - cx;
      const dy = -(my - cy);
      if (Math.hypot(dx, dy) > 3) {
        this.onHeadingChange(Math.atan2(dy, dx));
      }
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.isPointerDown = true;
      this.canvas.setPointerCapture(e.pointerId);
      steerFromEvent(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isPointerDown) steerFromEvent(e);
    });
    this.canvas.addEventListener('pointerup', () => {
      this.isPointerDown = false;
    });
  }

  render(sim, layers = {}) {
    this.lastSim = sim;
    const t = Math.max(0, (sim.state.cycle || 1) - 1);
    const showHeatmap = layers.thermalHeatmap !== false;
    const showGrad = Boolean(layers.gradientField);
    const showContours = Boolean(layers.contours);

    if (showHeatmap) {
      this._bakeHeatmap(t);
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(200, Math.floor(rect.width));
    const h = Math.max(200, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Background ocean field
    if (showHeatmap) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.offscreen, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#07182b';
      ctx.fillRect(0, 0, w, h);
    }

    const toPx = (X, Y) => [((X + 100) / 200) * w, ((100 - Y) / 200) * h];

    // 2. Coordinate grid
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 1;
    for (let g = -50; g <= 50; g += 50) {
      const [gx] = toPx(g, 0);
      const [, gy] = toPx(0, g);
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // 3. −∇T(X, Y, t) gradient field (always subtle; amplified when Gradient Vector Field layer is toggled ON)
    const GRID = showGrad ? 9 : 6;
    for (let ix = 1; ix < GRID; ix++) {
      for (let iy = 1; iy < GRID; iy++) {
        const X = -100 + (ix / GRID) * 200;
        const Y = -100 + (iy / GRID) * 200;
        const g = oceanGradient(X, Y, t);
        const [px, py] = toPx(X, Y);
        const len = Math.min(18, (showGrad ? 7 : 5) + g.mag * 135);
        const ex = px + g.escapeUx * len;
        const ey = py - g.escapeUy * len;

        ctx.strokeStyle = showGrad ? 'rgba(103, 232, 249, 0.9)' : 'rgba(186, 230, 253, 0.34)';
        ctx.lineWidth = showGrad ? 1.5 : 1.0;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        const ang = Math.atan2(-g.escapeUy, g.escapeUx);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 4 * Math.cos(ang - 0.55), ey - 4 * Math.sin(ang - 0.55));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 4 * Math.cos(ang + 0.55), ey - 4 * Math.sin(ang + 0.55));
        ctx.stroke();
      }
    }

    // Sanctuary & Warm Eddy markers
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    const [sx, sy] = toPx(-32, -30);
    const tSanc = oceanTemperature(-32, -30, t);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.95)';
    ctx.fillText(`CRYO (${tSanc.toFixed(1)}°C)`, Math.max(6, sx - 36), Math.min(h - 24, sy + 4));

    const [wx, wy] = toPx(28, 22);
    const tWarm = oceanTemperature(28, 22, t);
    ctx.fillStyle = 'rgba(254, 202, 202, 0.95)';
    ctx.fillText(`WARM (+${tWarm.toFixed(1)}°C)`, Math.min(w - 92, wx - 36), Math.max(14, wy));

    // 4. Historical drift trail
    if (sim.state.driftTrail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      sim.state.driftTrail.forEach((pt, idx) => {
        const [tx, ty] = toPx(pt.x, pt.y);
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Iceberg position + optimal −∇T vector + orthogonal isotherm tangent + player heading u
    const [ix, iy] = toPx(sim.state.worldX, sim.state.worldY);
    const { nav } = sim;

    // Optimal −∇T vector
    const optLen = 30;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ix + nav.escapeUx * optLen, iy - nav.escapeUy * optLen);
    ctx.stroke();
    ctx.setLineDash([]);

    // Orthogonal isotherm tangent t_iso ⊥ ∇T
    if (showGrad || showContours) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.95)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(ix - nav.isoTx * 22, iy + nav.isoTy * 22);
      ctx.lineTo(ix + nav.isoTx * 22, iy - nav.isoTy * 22);
      ctx.stroke();
    }

    // Player thruster heading vector u
    const uLen = 32;
    const uxPx = ix + nav.ux * uLen;
    const uyPx = iy - nav.uy * uLen;
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(uxPx, uyPx);
    ctx.stroke();

    const uAng = Math.atan2(-nav.uy, nav.ux);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(uxPx, uyPx);
    ctx.lineTo(uxPx - 7 * Math.cos(uAng - 0.5), uyPx - 7 * Math.sin(uAng - 0.5));
    ctx.lineTo(uxPx - 7 * Math.cos(uAng + 0.5), uyPx - 7 * Math.sin(uAng + 0.5));
    ctx.closePath();
    ctx.fill();

    // Iceberg pulsing dot
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(ix, iy, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ix, iy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Legend bar
    ctx.fillStyle = 'rgba(7, 19, 31, 0.82)';
    ctx.fillRect(6, h - 22, w - 12, 17);
    ctx.font = '500 9.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('━▶ Thruster u', 11, h - 10);
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('╌▶ −∇T', 92, h - 10);
    if (showGrad || showContours) {
      ctx.fillStyle = '#c084fc';
      ctx.fillText('━ t_iso ⊥ ∇T', 148, h - 10);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`t=${t} cyc`, w - 52, h - 10);
    }

    ctx.restore();
  }
}

export class LagrangeTangencyCanvas {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(lagrange) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(180, Math.floor(rect.width));
    const h = Math.max(115, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(6, 18, 32, 0.88)';
    ctx.fillRect(0, 0, w, h);

    const padL = 26;
    const padR = 12;
    const padT = 12;
    const padB = 20;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const toPx = (x, y) => [padL + (x / 105) * pw, padT + ph - (y / 86) * ph];

    // Shade infeasible hardware regions x < X_MIN and x > X_MAX
    const [xminPx] = toPx(lagrange.X_MIN, 0);
    const [xmaxPx] = toPx(lagrange.X_MAX, 0);
    ctx.fillStyle = 'rgba(239, 68, 68, 0.12)';
    ctx.fillRect(padL, padT, xminPx - padL, ph);
    ctx.fillRect(xmaxPx, padT, padL + pw - xmaxPx, ph);

    // Boundary dashed guides
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
    ctx.setLineDash([2, 3]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xminPx, padT);
    ctx.lineTo(xminPx, padT + ph);
    ctx.moveTo(xmaxPx, padT);
    ctx.lineTo(xmaxPx, padT + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    // Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // Iso-benefit curves F(x, y) = 100 * (x/100)^α * (y/80)^β = level
    const levels = [0.72, 0.88, 1.0, 1.12].map((k) => lagrange.optF * k);
    levels.forEach((Fval, idx) => {
      const isOptCurve = idx === 2;
      ctx.strokeStyle = isOptCurve ? 'rgba(52, 211, 153, 0.9)' : 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = isOptCurve ? 1.7 : 1;
      ctx.beginPath();
      let started = false;
      for (let x = 4; x <= 102; x += 2) {
        const y = 80 * Math.pow(Fval / (100 * Math.pow(x / 100, lagrange.alpha)), 1 / lagrange.beta);
        if (!Number.isFinite(y) || y > 85 || y < 0) continue;
        const [px, py] = toPx(x, y);
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    });

    // Full budget line g(x,y)=100 (dashed) & feasible segment [X_MIN, X_MAX] (solid bright)
    const [bx0, by0] = toPx(0, lagrange.E_MAX / lagrange.c2);
    const [bx1, by1] = toPx(lagrange.E_MAX / lagrange.c1, 0);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(bx1, by1);
    ctx.stroke();
    ctx.setLineDash([]);

    const [fx0, fy0] = toPx(lagrange.X_MIN, (lagrange.E_MAX - lagrange.c1 * lagrange.X_MIN) / lagrange.c2);
    const [fx1, fy1] = toPx(lagrange.X_MAX, (lagrange.E_MAX - lagrange.c1 * lagrange.X_MAX) / lagrange.c2);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(fx0, fy0);
    ctx.lineTo(fx1, fy1);
    ctx.stroke();

    // If stationary point is outside bounds, show it as hollow magenta circle to teach boundary checking!
    if (!lagrange.statInBounds) {
      const [sx, sy] = toPx(lagrange.xStat, lagrange.yStat);
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Constrained Global Optimum (x*, y*)
    const [ox, oy] = toPx(lagrange.xOpt, lagrange.yOpt);
    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(ox, oy, 4.8, 0, Math.PI * 2);
    ctx.fill();

    // Player Operating Point (x, y)
    const [px, py] = toPx(lagrange.x, lagrange.y);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Labels
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#34d399';
    const tag = lagrange.isBoundaryOptimum ? 'BOUND OPT' : '∇F=λ∇g';
    ctx.fillText(`(${lagrange.xOpt.toFixed(0)},${lagrange.yOpt.toFixed(0)}) ${tag}`, Math.min(w - 118, Math.max(padL + 4, ox - 20)), Math.max(12, oy - 7));
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('x: Cryo (MW)', w - 76, h - 5);
    ctx.fillText('y: Ops', 4, 11);

    ctx.restore();
  }
}
