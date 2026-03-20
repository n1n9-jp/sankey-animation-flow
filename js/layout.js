/**
 * layout.js - 2-column Sankey layout computation
 *
 * Node heights are proportional to their total flow values.
 * Source total == Target total, so both sides have the same total height.
 */

export function computeLayout(data, config) {
  const {
    width, height,
    margin,
    nodePadding = 0.3,
    curvePoint = 0.37,
  } = config;

  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;

  const sourceNodes = data.nodes.source;
  const targetNodes = data.nodes.target;
  const N = sourceNodes.length;
  const NT = targetNodes.length;

  const flows = data.flows;
  const groups = data.groups;

  // Compute totals per node
  const sourceTotals = {};
  const targetTotals = {};
  sourceNodes.forEach(n => { sourceTotals[n.id] = 0; });
  targetNodes.forEach(n => { targetTotals[n.id] = 0; });
  flows.forEach(f => {
    sourceTotals[f.source] = (sourceTotals[f.source] || 0) + f.value;
    targetTotals[f.target] = (targetTotals[f.target] || 0) + f.value;
  });

  const grandTotal = Object.values(sourceTotals).reduce((a, b) => a + b, 0);

  // Band total height is fixed (same for both sides since grandTotal is equal).
  // Padding fills the remaining space.
  const bandTotalH = innerHeight * (1 - nodePadding); // e.g., 70% of height for bands
  const sourcePadPx = N > 1 ? (innerHeight - bandTotalH) / (N - 1) : 0;
  const targetPadPx = NT > 1 ? (innerHeight - bandTotalH) / (NT - 1) : 0;
  const sourceAvailH = bandTotalH;
  const targetAvailH = bandTotalH;

  // Compute node positions: y and height proportional to total flow
  function computeNodePositions(nodes, totals, availH, padPx) {
    const positions = [];
    let y = 0;
    nodes.forEach((n) => {
      const h = (totals[n.id] / grandTotal) * availH;
      positions.push({ id: n.id, label: n.label, y: y, h: h, center: y + h / 2 });
      y += h + padPx;
    });
    return positions;
  }

  const srcPos = computeNodePositions(sourceNodes, sourceTotals, sourceAvailH, sourcePadPx);
  const tgtPos = computeNodePositions(targetNodes, targetTotals, targetAvailH, targetPadPx);

  // Build lookup: id → {y, h, center}
  const srcMap = {};
  srcPos.forEach(p => { srcMap[p.id] = p; });
  const tgtMap = {};
  tgtPos.forEach(p => { tgtMap[p.id] = p; });

  // WebGL positions: map pixel y to clip space [-1, +1]
  // pixel y=0 → clip +1 (top), pixel y=innerHeight → clip -1 (bottom)
  const pxToClip = (py) => 1 - 2 * py / innerHeight;

  // Source/target ID to WebGL center
  const sourceIdToQ = {}; // not used for scaleBand anymore, but kept for particle-system
  const targetIdToQ = {};
  srcPos.forEach(p => { sourceIdToQ[p.id] = p; });
  tgtPos.forEach(p => { targetIdToQ[p.id] = p; });

  // For particle-system: provide webgl center and bandwidth per node
  const webglNodes = {
    source: {},
    target: {},
  };
  srcPos.forEach(p => {
    webglNodes.source[p.id] = {
      center: pxToClip(p.center),
      bandwidth: p.h / innerHeight * 2, // height in clip space
    };
  });
  tgtPos.forEach(p => {
    webglNodes.target[p.id] = {
      center: pxToClip(p.center),
      bandwidth: p.h / innerHeight * 2,
    };
  });

  // Build cumulative distribution scales for each (sourceNode, group)
  const flowScales = {};
  sourceNodes.forEach(sNode => {
    flowScales[sNode.id] = {};
    groups.forEach(group => {
      const groupFlows = flows.filter(
        f => f.source === sNode.id && f.group === group.key
      );
      groupFlows.sort((a, b) => {
        return targetNodes.findIndex(n => n.id === a.target) -
               targetNodes.findIndex(n => n.id === b.target);
      });

      let cumulative = 0;
      const domain = groupFlows.map(f => {
        cumulative += f.value;
        return cumulative;
      });
      const range = groupFlows.map(f => f.target);

      flowScales[sNode.id][group.key] = d3.scaleThreshold()
        .domain(domain)
        .range(range);
    });
  });

  // Parent distribution scales
  const parentScales = {};
  if (data.parentDistributions) {
    groups.forEach(group => {
      const dist = data.parentDistributions[group.key];
      if (dist) {
        let cumulative = 0;
        const domain = dist.map(d => {
          cumulative += d;
          return cumulative;
        });
        parentScales[group.key] = d3.scaleThreshold()
          .domain(domain)
          .range(sourceNodes.map(n => n.id));
      }
    });
  }

  // Label positions (DOM absolute coordinates)
  const sourcePositions = srcPos.map(p => ({
    id: p.id, label: p.label,
    y: margin.top + p.center,
  }));

  const targetPositions = tgtPos.map(p => ({
    id: p.id, label: p.label,
    y: margin.top + p.center,
  }));

  // Aggregate flows by (source, target) across groups
  const linkValues = {};
  flows.forEach(f => {
    const key = `${f.source}__${f.target}`;
    linkValues[key] = (linkValues[key] || 0) + f.value;
  });

  // SVG guide paths: filled Sankey links
  const PCT = curvePoint;
  const w = innerWidth;

  // Track stacking offsets within each node
  const sourceYOffset = {};
  const targetYOffset = {};
  srcPos.forEach(p => { sourceYOffset[p.id] = p.y; });
  tgtPos.forEach(p => { targetYOffset[p.id] = p.y; });

  const pathData = [];
  sourceNodes.forEach(sNode => {
    targetNodes.forEach(tNode => {
      const key = `${sNode.id}__${tNode.id}`;
      const value = linkValues[key] || 0;
      if (value === 0) return;

      const sTotal = sourceTotals[sNode.id] || 1;
      const tTotal = targetTotals[tNode.id] || 1;
      const linkHS = (value / sTotal) * srcMap[sNode.id].h;
      const linkHT = (value / tTotal) * tgtMap[tNode.id].h;

      const sy0 = sourceYOffset[sNode.id];
      const sy1 = sy0 + linkHS;
      sourceYOffset[sNode.id] = sy1;

      const ty0 = targetYOffset[tNode.id];
      const ty1 = ty0 + linkHT;
      targetYOffset[tNode.id] = ty1;

      const cx = w / 2;
      const ex = w * (1 - PCT);
      const px = PCT * w;
      pathData.push({
        source: sNode.id,
        target: tNode.id,
        value,
        d: `M 0,${sy0} L ${px},${sy0} C ${cx},${sy0} ${cx},${ty0} ${ex},${ty0} L ${w},${ty0}`
          + ` L ${w},${ty1} L ${ex},${ty1} C ${cx},${ty1} ${cx},${sy1} ${px},${sy1} L 0,${sy1} Z`,
      });
    });
  });

  return {
    webglNodes,
    flowScales,
    parentScales,
    sourcePositions,
    targetPositions,
    pathData,
    innerWidth,
    innerHeight,
    curvePoint,
    pxToClip,
  };
}
