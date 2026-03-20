/**
 * labels.js - SVG paths, source/target labels, and real-time counters
 *
 * NYT layout:
 *   Left:  [source label] [====== band ======]
 *   Right: [== band == target label] [count1 pct1] [count2 pct2]
 *   Target labels are INSIDE the band, counters are OUTSIDE to the right.
 */

import { COUNTER_LAYOUT, LABEL_LAYOUT, COUNTER_DISPLAY } from './config.js?v=7';

export class Labels {
  constructor(container, svg, layout, data, config) {
    this.container = container;
    this.svg = svg;
    this.layout = layout;
    this.data = data;
    this.config = config;
    this.counterElements = {};
  }

  render() {
    this.renderPaths();
    this.renderSourceLabels();
    this.renderTargetLabels();
    this.renderCounterHeaders();
    this.renderCounters();
  }

  renderPaths() {
    const { pathData } = this.layout;
    const { sourceFilter } = this.config;

    const filteredPaths = sourceFilter
      ? pathData.filter(p => sourceFilter.includes(p.source))
      : pathData;

    const g = this.svg.append('g').attr('class', 'sankey-paths');

    g.selectAll('path')
      .data(filteredPaths)
      .enter()
      .append('path')
      .attr('d', d => d.d)
      .attr('fill', '#ccc')
      .attr('fill-opacity', 0.4)
      .attr('stroke', 'none');
  }

  renderSourceLabels() {
    const { sourcePositions } = this.layout;
    const { margin, sourceFilter } = this.config;
    const positions = sourceFilter
      ? sourcePositions.filter(p => sourceFilter.includes(p.id))
      : sourcePositions;

    const labelDiv = this.container.append('div')
      .attr('class', 'sankey-labels sankey-source-labels');

    labelDiv.selectAll('.sankey-source-label-halo')
      .data(positions)
      .enter()
      .append('div')
      .attr('class', 'sankey-source-label sankey-source-label-halo')
      .style('top', d => d.y + 'px')
      .style('right', (this.config.width - margin.left + LABEL_LAYOUT.sourceLabelOffset) + 'px')
      .text(d => d.label);

    labelDiv.selectAll('.sankey-source-label-fg')
      .data(positions)
      .enter()
      .append('div')
      .attr('class', 'sankey-source-label')
      .style('top', d => d.y + 'px')
      .style('right', (this.config.width - margin.left + LABEL_LAYOUT.sourceLabelOffset) + 'px')
      .text(d => d.label);
  }

  renderTargetLabels() {
    const { targetPositions } = this.layout;
    const { margin } = this.config;
    const bandRight = margin.left + this.layout.innerWidth;

    const labelDiv = this.container.append('div')
      .attr('class', 'sankey-labels sankey-target-labels');

    labelDiv.selectAll('.sankey-target-label')
      .data(targetPositions)
      .enter()
      .append('div')
      .attr('class', 'sankey-target-label')
      .style('top', d => d.y + 'px')
      .style('right', (this.config.width - bandRight + LABEL_LAYOUT.targetLabelOffset) + 'px')
      .text(d => d.label);
  }

  renderCounterHeaders() {
    const { margin } = this.config;
    const groups = this.data.groups;
    const { colWidth, offsetFromBand, headerFontSize, headerFontWeight } = COUNTER_LAYOUT;
    const countersLeft = margin.left + this.layout.innerWidth + offsetFromBand;

    const headerDiv = this.container.append('div')
      .attr('class', 'sankey-labels sankey-counter-headers');

    groups.forEach((group, gi) => {
      headerDiv.append('div')
        .attr('class', 'sankey-counter-header')
        .style('position', 'absolute')
        .style('top', '0px')
        .style('left', (countersLeft + gi * colWidth) + 'px')
        .style('width', colWidth + 'px')
        .style('color', group.color)
        .style('font-size', headerFontSize)
        .style('font-weight', headerFontWeight)
        .style('text-transform', 'uppercase')
        .style('text-align', 'center')
        .style('line-height', '1.3')
        .style('word-wrap', 'break-word')
        .style('overflow-wrap', 'break-word')
        .text(group.label);
    });
  }

  renderCounters() {
    const { targetPositions } = this.layout;
    const { margin } = this.config;
    const groups = this.data.groups;
    const { colWidth, offsetFromBand } = COUNTER_LAYOUT;
    const countersLeft = margin.left + this.layout.innerWidth + offsetFromBand;

    const counterDiv = this.container.append('div')
      .attr('class', 'sankey-labels sankey-counters');

    targetPositions.forEach(tPos => {
      groups.forEach((group, gi) => {
        const key = `${group.key}_${tPos.id}`;

        const wrapper = counterDiv.append('div')
          .attr('class', 'sankey-counter')
          .style('top', tPos.y + 'px')
          .style('left', (countersLeft + gi * colWidth) + 'px')
          .style('width', colWidth + 'px')
          .style('text-align', 'center')
          .style('color', group.color);

        const numEl = wrapper.append('div')
          .attr('class', 'sankey-counter-number')
          .text('0');

        const pctEl = wrapper.append('div')
          .attr('class', 'sankey-counter-pct')
          .text('');

        this.counterElements[key] = { numEl, pctEl };
      });
    });
  }

  updateCounters(counts) {
    const groups = this.data.groups;
    const targetNodes = this.data.nodes.target;
    const display = this.config.counterDisplay || COUNTER_DISPLAY;

    groups.forEach(group => {
      let groupTotal = 0;
      targetNodes.forEach(tNode => {
        groupTotal += counts[group.key][tNode.id] || 0;
      });

      targetNodes.forEach(tNode => {
        const key = `${group.key}_${tNode.id}`;
        const el = this.counterElements[key];
        if (!el) return;

        const count = counts[group.key][tNode.id] || 0;

        if (display === 'count' || display === 'both') {
          el.numEl.text(d3.format(',')(count));
        } else {
          el.numEl.text('');
        }

        if ((display === 'percent' || display === 'both') && groupTotal > 0) {
          el.pctEl.text(d3.format('.0%')(count / groupTotal));
        } else if (display === 'percent' && groupTotal === 0) {
          el.pctEl.text('');
        } else if (display === 'count') {
          el.pctEl.text('');
        }
      });
    });
  }

  destroy() {
    this.container.selectAll('.sankey-labels').remove();
    this.svg.selectAll('.sankey-paths').remove();
  }
}
