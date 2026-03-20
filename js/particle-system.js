/**
 * particle-system.js - Particle generation and state management
 *
 * Uses webglNodes from layout for per-node center/bandwidth in clip space.
 */

export class ParticleSystem {
  constructor(layout, data, config) {
    this.layout = layout;
    this.data = data;
    this.config = config;
    this.particles = [];
    this.totalParticleCount = 0;
    this.generate();
  }

  generate() {
    const { particleMode = 'proportional' } = this.config;

    if (particleMode === 'exact') {
      this._generateExact();
    } else {
      this._generateProportional();
    }

    this.totalParticleCount = this.particles.length;
    this.particlesByEndTime = [...this.particles].sort((a, b) => a.eT - b.eT);
    this.endTimeValues = this.particlesByEndTime.map(p => p.eT);
  }

  _makeParticle(sourceId, targetId, groupIndex) {
    const { webglNodes, curvePoint } = this.layout;
    const { isMobile = false } = this.config;
    const targetNodes = this.data.nodes.target;
    const PCT = curvePoint;

    const src = webglNodes.source[sourceId];
    const tgt = webglNodes.target[targetId];

    const sT = Math.random() * 4;
    const speed = Math.random() + 0.5 + (isMobile ? 2 : 0);
    const x = -speed * sT;
    const eT = (1 - x) / speed;

    const y0 = src.center;
    const y1 = tgt.center;
    const dy = (Math.random() - 0.5) * (src.bandwidth * 0.4);

    const targetIndex = targetNodes.findIndex(n => n.id === targetId);
    const pct_end = 1 - PCT - 0.004 * (targetNodes.length - targetIndex);

    const p = [x, y0, dy, speed];
    const q = [pct_end, y1, groupIndex];

    return {
      speed, x, y0, y1, dy, pct_end, p, q,
      sT, eT,
      targetId, targetIndex,
      groupIndex, sourceId,
    };
  }

  _generateExact() {
    const { sourceFilter = null, particleScale = 1 } = this.config;
    const groups = this.data.groups;
    const particles = [];

    let flows = this.data.flows;
    if (sourceFilter) {
      flows = flows.filter(f => sourceFilter.includes(f.source));
    }

    flows.forEach(flow => {
      const count = Math.round(flow.value * particleScale);
      const groupIndex = groups.findIndex(g => g.key === flow.group);
      if (groupIndex === -1) return;

      for (let i = 0; i < count; i++) {
        particles.push(this._makeParticle(flow.source, flow.target, groupIndex));
      }
    });

    this.particles = particles;
  }

  _generateProportional() {
    const {
      particleCount = 10000,
      sourceFilter = null,
    } = this.config;

    const { flowScales, parentScales } = this.layout;
    const groups = this.data.groups;
    const sourceNodes = this.data.nodes.source;
    const targetNodes = this.data.nodes.target;
    const groupCount = groups.length;
    const particles = [];

    for (let i = 0; i < particleCount; i++) {
      const groupIndex = i % groupCount;
      const group = groups[groupIndex];

      let sourceId;
      if (sourceFilter && sourceFilter.length === 1) {
        sourceId = sourceFilter[0];
      } else {
        const parentScale = parentScales[group.key];
        if (parentScale) {
          sourceId = parentScale(Math.random());
        } else {
          sourceId = sourceNodes[Math.floor(Math.random() * sourceNodes.length)].id;
        }
      }

      const fScale = flowScales[sourceId]?.[group.key];
      let targetId;
      if (fScale) {
        targetId = fScale(i / particleCount);
      } else {
        targetId = targetNodes[Math.floor(Math.random() * targetNodes.length)].id;
      }

      particles.push(this._makeParticle(sourceId, targetId, groupIndex));
    }

    this.particles = particles;
  }

  getAttributes() {
    return {
      p: this.particles.map(d => d.p),
      q: this.particles.map(d => d.q),
    };
  }

  getArrivedCounts(time, groups, targetNodes) {
    const idx = d3.bisect(this.endTimeValues, time);
    const counts = {};
    groups.forEach(g => {
      counts[g.key] = {};
      targetNodes.forEach(n => { counts[g.key][n.id] = 0; });
    });

    for (let i = 0; i < idx; i++) {
      const p = this.particlesByEndTime[i];
      counts[groups[p.groupIndex].key][p.targetId]++;
    }

    return { counts, arrivedCount: idx };
  }
}
