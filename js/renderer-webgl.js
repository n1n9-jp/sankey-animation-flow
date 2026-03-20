/**
 * renderer-webgl.js - WebGL particle renderer using regl
 * Renders particles as point sprites with cubic Bezier interpolation
 * computed in the vertex shader (matching NYT original approach).
 */

import { RENDERER, STREAK } from './config.js?v=7';

export class WebGLRenderer {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.config = config;
    this.regl = null;
    this.drawCommand = null;
    this.ready = false;
  }

  async init() {
    return new Promise((resolve, reject) => {
      try {
        this.regl = createREGL({
          canvas: this.canvas,
          attributes: { antialias: true, alpha: true },
        });
        this.ready = true;
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  }

  setup(particleSystem, colors) {
    if (!this.ready) return;

    const { particleSize = 2 } = this.config;
    const attrs = particleSystem.getAttributes();
    const count = particleSystem.particles.length;

    // Build color uniform array
    const maxGroups = RENDERER.maxColorGroups;
    const colorArray = new Float32Array(maxGroups * 3);
    colors.forEach((c, i) => {
      if (i >= maxGroups) return;
      const rgb = hexToRGB(c);
      colorArray[i * 3] = rgb[0];
      colorArray[i * 3 + 1] = rgb[1];
      colorArray[i * 3 + 2] = rgb[2];
    });

    // Build color uniforms object
    const colorUniforms = {};
    for (let i = 0; i < maxGroups; i++) {
      colorUniforms[`colors[${i}]`] = [
        colorArray[i * 3] || 0.5,
        colorArray[i * 3 + 1] || 0.5,
        colorArray[i * 3 + 2] || 0.5,
      ];
    }

    const PCT = this.config.curvePoint || 0.37;

    this.drawCommand = this.regl({
      vert: `
        precision mediump float;
        attribute vec4 p;    // [x, y0, dy, speed]
        attribute vec3 q;    // [pct_end, y1, groupIndex]
        varying float vGroup;
        uniform float time;
        uniform float PCT;

        void main() {
          float t = p.x + time * p.w;
          float ct = (t - PCT) / (q.x - PCT);

          float x = 2.0 * t - 1.0;
          float y = ct < 0.0 ? p.y :
            ct > 1.0 ? q.y :
            (1.0 - ct) * (1.0 - ct) * (1.0 - ct) * p.y +
              3.0 * (1.0 - ct) * (1.0 - ct) * ct * p.y +
              3.0 * (1.0 - ct) * ct * ct * q.y +
              ct * ct * ct * q.y;

          float dy2 = abs(q.y - p.y) * p.z
            * smoothstep(0.37, 0.50, t)
            * smoothstep(0.58, 0.50, t) * 0.3;

          gl_Position = vec4(x, y + p.z + dy2, 0.0, 1.0);
          gl_PointSize = x < -1.0 ? 0.0 : ${(particleSize * (window.devicePixelRatio || 1)).toFixed(1)};

          vGroup = q.z;
        }`,

      frag: `
        precision mediump float;
        varying float vGroup;
        uniform vec3 colors[${maxGroups}];

        void main() {
          int idx = int(vGroup + 0.5);
          vec3 c = colors[0];
          ${Array.from({length: maxGroups}, (_, i) =>
            i === 0 ? '' : `if (idx == ${i}) c = colors[${i}];`
          ).join('\n          ')}

          gl_FragColor = vec4(c, 1.0);
        }`,

      attributes: {
        p: attrs.p,
        q: attrs.q,
      },
      uniforms: {
        time: (ctx, props) => props.time,
        PCT: PCT,
        ...colorUniforms,
      },
      primitive: 'point',
      count: count,
      depth: { enable: false },
    });
  }

  draw(time) {
    if (!this.ready || !this.drawCommand) return;
    this.regl.clear({ color: [1, 1, 1, 1] });
    this.drawCommand({ time });
  }

  destroy() {
    if (this.regl) {
      this.regl.destroy();
      this.regl = null;
    }
    this.ready = false;
  }
}

function hexToRGB(hex) {
  hex = hex.replace('#', '');
  return [
    parseInt(hex.slice(0, 2), 16) / 255,
    parseInt(hex.slice(2, 4), 16) / 255,
    parseInt(hex.slice(4, 6), 16) / 255,
  ];
}
