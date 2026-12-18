/**
 * 2D Mathematical Visualization Canvases:
 *   1. Ocean Thermal Field T(X, Y) Contour Heatmap + −∇T Vector Field + Interactive Heading Control
 *   2. Lagrange Multiplier Tangency Plot: S(x, y) Iso-Curves vs. Budget Constraint g(x, y) = 100 MW
 */

import { oceanTemperature, oceanGradient } from './mathEngine.js';

function tempToRGB(T) {
  // Maps [-3.2°C .. +7.2°C] to Polar Indigo -> Cyan -> Emerald -> Amber -> Crimson
  const norm = Math.max(0, Math.min(1, (T + 3.2) / 10.4));
  const stops = [
    [8, 26, 58],     // 0.00: Deep freezing abyss (-3.2°C)
    [14, 78, 128],   // 0.25: Sub-zero polar blue
    [22, 148, 162],  // 0.48: 0°C–1.8°C glacial cyan
    [214, 158, 46],  // 0.74: Warm current amber
    [218, 58, 58]    // 1.00: Critical thermal eddy (+7.2°C)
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
    this.fieldCached = false;
    this.isPointerDown = false;
    this.lastSim = null;

    this._bindEvents();
    this._bakeHeatmap();
  }

  _bakeHeatmap() {
    const w = this.offscreen.width;
    const h = this.offscreen.height;
    const octx = this.offscreen.getContext('2d');
    const img = octx.createImageData(w, h);
    const data = img.data;

    for (let py = 0; py < h; py++) {
      // Top of canvas = +100 km North, Bottom = -100 km South
      const Y = 100 - (py / (h - 1)) * 200;
      for (let px = 0; px < w; px++) {
        const X = -100 + (px / (w - 1)) * 200;
        const T = oceanTemperature(X, Y);
        // Subtle contour band quantization + smooth shading for crisp isotherms
        const contourDist = Math.abs((T - Math.round(T)));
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
    this.fieldCached = true;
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
      const dy = -(my - cy); // +Y is North (up)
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

  render(sim, mathXray = false) {
    this.lastSim = sim;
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

    // 1. Draw baked ocean temperature field T(X, Y) + isotherms
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.offscreen, 0, 0, w, h);

    // Coordinate helpers: world [-100, 100] -> canvas [0, w/h]
    const toPx = (X, Y) => [((X + 100) / 200) * w, ((100 - Y) / 200) * h];

    // 2. Subtle grid & zone labels
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.12)';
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

    // 3. Draw −∇T(X, Y) steepest-cooling gradient vector field
    const GRID = mathXray ? 9 : 7;
    for (let ix = 1; ix < GRID; ix++) {
      for (let iy = 1; iy < GRID; iy++) {
        const X = -100 + (ix / GRID) * 200;
        const Y = -100 + (iy / GRID) * 200;
        const g = oceanGradient(X, Y);
        const [px, py] = toPx(X, Y);
        const len = Math.min(17, 6 + g.mag * 130);
        const ex = px + g.escapeUx * len;
        const ey = py - g.escapeUy * len;

        ctx.strokeStyle = mathXray ? 'rgba(103, 232, 249, 0.85)' : 'rgba(186, 230, 253, 0.42)';
        ctx.lineWidth = mathXray ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Arrowhead
        const ang = Math.atan2(-(g.escapeUy), g.escapeUx);
        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 4 * Math.cos(ang - 0.55), ey - 4 * Math.sin(ang - 0.55));
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 4 * Math.cos(ang + 0.55), ey - 4 * Math.sin(ang + 0.55));
        ctx.stroke();
      }
    }

    // Thermal Sanctuary & Warm Eddy markers
    ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const [sx, sy] = toPx(-32, -30);
    ctx.fillStyle = 'rgba(165, 243, 252, 0.92)';
    ctx.fillText('CRYO SANCTUARY (−3.0°C)', Math.max(6, sx - 52), Math.min(h - 8, sy + 4));

    const [wx, wy] = toPx(28, 22);
    ctx.fillStyle = 'rgba(254, 202, 202, 0.92)';
    ctx.fillText('WARM EDDY (+6.8°C)', Math.min(w - 112, wx - 42), Math.max(14, wy));

    // 4. Historical drift path
    if (sim.state.driftTrail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      sim.state.driftTrail.forEach((pt, idx) => {
        const [tx, ty] = toPx(pt.x, pt.y);
        if (idx === 0) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 5. Iceberg current position + −∇T escape vector (cyan) + Thruster heading u (gold)
    const [ix, iy] = toPx(sim.state.worldX, sim.state.worldY);
    const { nav } = sim;

    // Optimal −∇T vector
    const optLen = 30;
    const ox = ix + nav.escapeUx * optLen;
    const oy = iy - nav.escapeUy * optLen;
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(ix, iy);
    ctx.lineTo(ox, oy);
    ctx.stroke();
    ctx.setLineDash([]);

    // If Math X-Ray is ON, draw orthogonal isotherm tangent vector t_iso
    if (mathXray) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ix - nav.isoTx * 20, iy + nav.isoTy * 20);
      ctx.lineTo(ix + nav.isoTx * 20, iy - nav.isoTy * 20);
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

    // Iceberg pulsing beacon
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

    // Legend pill at bottom
    ctx.fillStyle = 'rgba(7, 19, 31, 0.78)';
    ctx.fillRect(6, h - 22, w - 12, 17);
    ctx.font = '500 10px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('━▶ Thruster u', 12, h - 10);
    ctx.fillStyle = '#22d3ee';
    ctx.fillText('╌▶ −∇T Cooling', 96, h - 10);
    if (mathXray) {
      ctx.fillStyle = '#c084fc';
      ctx.fillText('━ Isotherm ⊥ ∇T', 186, h - 10);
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
    const h = Math.max(105, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, w, h);

    // Background
    ctx.fillStyle = 'rgba(6, 18, 32, 0.85)';
    ctx.fillRect(0, 0, w, h);

    const padL = 26;
    const padR = 12;
    const padT = 10;
    const padB = 20;
    const pw = w - padL - padR;
    const ph = h - padT - padB;

    const toPx = (x, y) => [padL + (x / 105) * pw, padT + ph - (y / 86) * ph];

    // Axes
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, padT + ph);
    ctx.lineTo(padL + pw, padT + ph);
    ctx.stroke();

    // Iso-survival indifference curves S(x, y) = level
    const levels = [0.68, 0.86, 1.0, 1.14].map((k) => lagrange.optS * k);
    levels.forEach((Sval, idx) => {
      const isTangentCurve = idx === 2;
      ctx.strokeStyle = isTangentCurve ? 'rgba(52, 211, 153, 0.85)' : 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = isTangentCurve ? 1.7 : 1;
      ctx.beginPath();
      let started = false;
      for (let x = 4; x <= 102; x += 2) {
        // 10 * x^α * y^β = Sval => y = (Sval / (10 * x^α))^(1/β)
        const y = Math.pow(Sval / (10 * Math.pow(x, lagrange.alpha)), 1 / lagrange.beta);
        if (y > 85 || y < 0) continue;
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

    // Budget constraint line g(x, y): c1*x + c2*y = 100 => (0, 80) to (100, 0)
    const [bx0, by0] = toPx(0, lagrange.E_MAX / lagrange.c2);
    const [bx1, by1] = toPx(lagrange.E_MAX / lagrange.c1, 0);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(bx1, by1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Optimal tangency point (x*, y*) + parallel ∇S = λ∇g arrow
    const [ox, oy] = toPx(lagrange.xOpt, lagrange.yOpt);
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + 12, oy - 15);
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(ox, oy, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Player operating point (x, y)
    const [px, py] = toPx(lagrange.x, lagrange.y);
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Labels
    ctx.font = '500 9.5px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`Opt(${lagrange.xOpt.toFixed(0)},${lagrange.yOpt.toFixed(0)}) ∇S=λ∇g`, Math.min(w - 118, ox + 6), Math.max(12, oy - 6));
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('x: Cryo (MW)', w - 76, h - 5);
    ctx.fillText('y: Thrust', 4, 11);

    ctx.restore();
  }
}
