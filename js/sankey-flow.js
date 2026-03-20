/**
 * sankey-flow.js - Main orchestrator class
 * Public API for the Animated Sankey Flow template.
 */

import { computeLayout } from './layout.js?v=7';
import { ParticleSystem } from './particle-system.js?v=7';
import { WebGLRenderer } from './renderer-webgl.js?v=7';
import { CanvasRenderer } from './renderer-canvas.js?v=7';
import { Labels } from './labels.js?v=7';
import {
  PARTICLE_DEFAULTS, LAYOUT_DEFAULTS, ANIM_DEFAULTS,
  STREAK, RENDERER, MOBILE, UI, COUNTER_DISPLAY,
} from './config.js?v=7';

const DEFAULTS = {
  ...LAYOUT_DEFAULTS,
  ...PARTICLE_DEFAULTS,
  ...ANIM_DEFAULTS,
  renderer: RENDERER.type,
  autoPlay: UI.autoPlay,
  showReplayButton: UI.showReplayButton,
  counterDisplay: COUNTER_DISPLAY,
  sourceFilter: null,
  isMobile: false,
  onComplete: null,
};

export class SankeyFlow {
  constructor(selector, options = {}) {
    this.containerEl = typeof selector === 'string'
      ? document.querySelector(selector)
      : selector;

    if (!this.containerEl) throw new Error(`Container not found: ${selector}`);

    this.options = { ...DEFAULTS, ...options };
    this.data = null;
    this.layout = null;
    this.particleSystem = null;
    this.renderer = null;
    this.labels = null;
    this.animationId = null;
    this.startTime = null;
    this.prevEndIndex = 0;
    this.isPlaying = false;
    this.isComplete = false;
    this.container = null;

    // Detect mobile
    if (window.innerWidth < MOBILE.breakpoint) {
      this.options.isMobile = true;
      this.options.margin.left = MOBILE.marginLeft;
      this.options.margin.right = MOBILE.marginRight;
    }
  }

  async init(data) {
    if (typeof data === 'string') {
      const response = await fetch(data);
      this.data = await response.json();
    } else {
      this.data = data;
    }

    this._buildDOM();
    this._computeLayout();
    this._createParticles();
    await this._initRenderer();
    this._createLabels();

    if (this.options.autoPlay) {
      this.play();
    }

    return this;
  }

  _buildDOM() {
    const { width, height } = this.options;
    const dpr = window.devicePixelRatio || 1;

    this.containerEl.innerHTML = '';
    this.container = d3.select(this.containerEl)
      .append('div')
      .attr('class', 'sankey-flow-container')
      .style('position', 'relative')
      .style('width', width + 'px')
      .style('height', height + 'px');

    // Follows original NYT structure:
    // - WebGL div: innerWidth x innerHeight, offset by margin
    // - SVG: full size, with g translated by margin
    const { margin } = this.options;
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    // WebGL canvas: covers inner drawing area only
    this.canvas = this.container.append('canvas')
      .attr('class', 'sankey-flow-canvas')
      .attr('width', innerWidth * dpr)
      .attr('height', innerHeight * dpr)
      .style('width', innerWidth + 'px')
      .style('height', innerHeight + 'px')
      .style('position', 'absolute')
      .style('top', margin.top + 'px')
      .style('left', margin.left + 'px')
      .node();

    // SVG: full container, with g element translated by margin
    this.svgEl = this.container.append('svg')
      .attr('class', 'sankey-flow-svg')
      .attr('width', width)
      .attr('height', height)
      .style('position', 'absolute')
      .style('top', '0')
      .style('left', '0')
      .style('pointer-events', 'none')
      .style('overflow', 'hidden')
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Canvas overlay for streak/accumulation effect at endpoints
    const streakCanvas = this.container.append('canvas')
      .attr('class', 'sankey-flow-streak')
      .attr('width', innerWidth * dpr)
      .attr('height', innerHeight * dpr)
      .style('width', innerWidth + 'px')
      .style('height', innerHeight + 'px')
      .style('position', 'absolute')
      .style('top', margin.top + 'px')
      .style('left', margin.left + 'px')
      .style('pointer-events', 'none')
      .node();
    this.streakCtx = streakCanvas.getContext('2d');
    this.streakCtx.scale(dpr, dpr);
    this.streakCanvas = streakCanvas;
    this.streaking = [];
    this.prevEndIndex = 0;

    // Replay button
    if (this.options.showReplayButton) {
      this.replayBtn = this.container.append('div')
        .attr('class', 'sankey-flow-replay')
        .style('display', 'none')
        .text('Replay')
        .on('click', () => this.reset().play());
    }
  }

  _computeLayout() {
    this.layout = computeLayout(this.data, this.options);
  }

  _createParticles() {
    this.particleSystem = new ParticleSystem(this.layout, this.data, this.options);
  }

  async _initRenderer() {
    const { renderer: rendererType } = this.options;
    const colors = this.data.groups.map(g => g.color);

    if (rendererType === 'canvas') {
      this._useCanvasRenderer(colors);
      return;
    }

    if (rendererType === 'webgl' || rendererType === 'auto') {
      try {
        this.renderer = new WebGLRenderer(this.canvas, {
          ...this.options,
          curvePoint: this.layout.curvePoint,
        });
        await this.renderer.init();
        this.renderer.setup(this.particleSystem, colors);
        this.rendererType = 'webgl';
        return;
      } catch (e) {
        console.warn('WebGL unavailable, falling back to Canvas 2D:', e);
        if (rendererType === 'webgl') throw e;
      }
    }

    this._useCanvasRenderer(colors);
  }

  _useCanvasRenderer(colors) {
    this.renderer = new CanvasRenderer(this.canvas, {
      ...this.options,
      curvePoint: this.layout.curvePoint,
    });
    this.renderer.setup(this.particleSystem, colors);
    this.rendererType = 'canvas';
  }

  _createLabels() {
    this.labels = new Labels(
      this.container, this.svgEl,
      this.layout, this.data, this.options
    );
    this.labels.render();
  }

  play() {
    if (this.isPlaying) return this;
    this.isPlaying = true;

    if (this.replayBtn) this.replayBtn.style('display', 'none');

    if (!this.startTime) {
      this.startTime = performance.now();
    } else if (this._pauseTime) {
      this.startTime += performance.now() - this._pauseTime;
      this._pauseTime = null;
    }

    this._animate();
    return this;
  }

  pause() {
    this.isPlaying = false;
    this._pauseTime = performance.now();
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    return this;
  }

  reset() {
    this.pause();
    this.startTime = null;
    this._pauseTime = null;
    this.prevEndIndex = 0;
    this.isComplete = false;

    // Clear canvases
    if (this.rendererType === 'webgl') {
      this.renderer.draw(-10);
    } else {
      const ctx = this.canvas.getContext('2d');
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    // Clear streak canvas
    this.streakCtx.clearRect(0, 0, this.streakCanvas.width, this.streakCanvas.height);
    this.streaking = [];

    // Reset counters
    if (this.labels) {
      const groups = this.data.groups;
      const targetNodes = this.data.nodes.target;
      const zeroCounts = {};
      groups.forEach(g => {
        zeroCounts[g.key] = {};
        targetNodes.forEach(n => { zeroCounts[g.key][n.id] = 0; });
      });
      this.labels.updateCounters(zeroCounts, 0);
    }

    return this;
  }

  filter(sourceIds) {
    if (sourceIds && !Array.isArray(sourceIds)) sourceIds = [sourceIds];
    this.options.sourceFilter = sourceIds;

    // Rebuild
    this.pause();
    this._computeLayout();
    this._createParticles();

    const colors = this.data.groups.map(g => g.color);
    this.renderer.setup(this.particleSystem, colors);

    if (this.labels) this.labels.destroy();
    this._createLabels();

    this.startTime = null;
    this._pauseTime = null;
    this.prevEndIndex = 0;
    this.isComplete = false;

    return this;
  }

  showAll() {
    return this.filter(null);
  }

  _animate() {
    if (!this.isPlaying) return;

    const rawTime = performance.now() - this.startTime;
    const animTimeK = this.options.isMobile ? MOBILE.animSpeed : this.options.animSpeed;
    const time = rawTime / ANIM_DEFAULTS.animTimeScale * 100 / animTimeK;

    // Draw particles
    this.renderer.draw(time);

    // Draw streak accumulation at endpoints
    this._drawStreaks(time);

    // Update counters
    const { counts, arrivedCount } = this.particleSystem.getArrivedCounts(
      time, this.data.groups, this.data.nodes.target
    );
    this.labels.updateCounters(counts);
    this.prevEndIndex = arrivedCount;

    // Check completion
    if (arrivedCount >= this.particleSystem.totalParticleCount && !this.isComplete) {
      this.isComplete = true;
      if (this.replayBtn) this.replayBtn.style('display', 'flex');
      if (this.options.onComplete) this.options.onComplete();
    }

    if (!this.isComplete) {
      this.animationId = requestAnimationFrame(() => this._animate());
    } else {
      // Keep rendering a few more frames for visual settling
      let remaining = 30;
      const settle = () => {
        if (remaining-- > 0) {
          const rawTime2 = performance.now() - this.startTime;
          const time2 = rawTime2 / ANIM_DEFAULTS.animTimeScale * 100 / animTimeK;
          this.renderer.draw(time2);
          requestAnimationFrame(settle);
        }
      };
      settle();
    }
  }

  _drawStreaks(time) {
    const ctx = this.streakCtx;
    const innerWidth = this.layout.innerWidth;
    const innerHeight = this.layout.innerHeight;
    const particles = this.particleSystem.particlesByEndTime;
    const endTimeValues = this.particleSystem.endTimeValues;
    const colors = this.data.groups.map(g => g.color);
    const RECT_W = STREAK.barWidth;

    // Find newly arrived particles
    const curEndIndex = d3.bisect(endTimeValues, time);
    for (let i = this.prevEndIndex; i < curEndIndex; i++) {
      const p = particles[i];
      // Convert WebGL y to pixel y within canvas
      // clip y → pixel: (1 - clip_y) / 2 * innerHeight
      const pixelY = (1 - (p.y1 + p.dy * STREAK.spreadMultiplier)) / 2 * innerHeight;
      this.streaking.push({
        eT: p.eT,
        pixelY,
        groupIndex: p.groupIndex,
      });
    }

    // Draw active streaks
    this.streaking = this.streaking.filter(d => {
      const t = (time - d.eT) / STREAK.duration * 30000;
      ctx.fillStyle = colors[d.groupIndex] || '#999';
      ctx.globalAlpha = Math.max(0, 1 - t * STREAK.fadeFactor);
      ctx.fillRect(
        innerWidth - RECT_W,
        d.pixelY - 0.5,
        RECT_W * Math.min(t, 1),
        1.5
      );
      ctx.globalAlpha = 1;
      return t < 1;
    });
  }

  destroy() {
    this.pause();
    if (this.renderer) this.renderer.destroy();
    if (this.labels) this.labels.destroy();
    this.containerEl.innerHTML = '';
  }
}
