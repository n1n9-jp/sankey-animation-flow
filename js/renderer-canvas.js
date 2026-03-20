/**
 * renderer-canvas.js - Canvas 2D fallback renderer
 * Used when WebGL is unavailable. Computes Bezier positions in JS.
 */

import { STREAK } from './config.js?v=7';

export class CanvasRenderer {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.ctx = canvas.getContext('2d');
    this.particleSystem = null;
    this.colors = [];
  }

  setup(particleSystem, colors) {
    this.particleSystem = particleSystem;
    this.colors = colors;
  }

  draw(time) {
    if (!this.particleSystem) return;

    const ctx = this.ctx;
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const { particleSize = 2 } = this.config;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);

    const PCT = this.config.curvePoint || 0.37;
    const particles = this.particleSystem.particles;
    const halfW = w / (2 * dpr);
    const halfH = h / (2 * dpr);
    const size = particleSize / 2;

    for (let i = 0; i < particles.length; i++) {
      const d = particles[i];
      const t = d.x + time * d.speed;

      if (t < -1 || t > 1.5) continue;

      const ct = (t - PCT) / (d.pct_end - PCT);

      const x = t;
      let y;
      if (ct < 0) {
        y = d.y0;
      } else if (ct > 1) {
        y = d.y1;
      } else {
        const omc = 1 - ct;
        y = omc * omc * omc * d.y0 +
            3 * omc * omc * ct * d.y0 +
            3 * omc * ct * ct * d.y1 +
            ct * ct * ct * d.y1;
      }

      // Apply dy spread in curve region
      const dy2 = Math.abs(d.y1 - d.y0) * d.dy
        * smoothstep(0.37, 0.50, t)
        * smoothstep(0.58, 0.50, t) * STREAK.spreadMultiplier;

      const yFinal = y + d.dy + dy2;

      // Convert from [-1,1] to canvas pixels
      const px = (x + 1) * halfW * dpr;
      const py = (-yFinal + 1) * halfH * dpr;

      ctx.fillStyle = this.colors[d.groupIndex] || '#999';
      ctx.beginPath();
      ctx.arc(px, py, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  destroy() {
    this.particleSystem = null;
  }
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
