/* ==========================================================================
   ATG 可视化导读 · figures-part1.js
   Ch5–7 交互图：ch5-gap · ch6-entropy · ch6-minkowski · ch7-simplex · ch7-ellipse
   普通脚本（IIFE），只挂 window.ATG.figures；不依赖任何外部网络资源。
   ========================================================================== */
(function () {
  'use strict';

  var ATG = (window.ATG = window.ATG || {});
  var F = (ATG.figures = ATG.figures || {});

  /* ------------------------------------------------------------------ *
   * 0. shared helpers
   * ------------------------------------------------------------------ */
  var FONT = "Inter, 'PingFang SC', 'Noto Sans SC', system-ui, sans-serif";
  var SERIF = "'Iowan Old Style', 'Palatino Linotype', 'Songti SC', 'Noto Serif CJK SC', Georgia, serif";
  var MONO = "'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace";
  var LN2 = Math.LN2;

  var FALLBACK = {
    mode: 'light', paper: '#FAF7F1', bg: '#FAF7F1', bgSoft: '#F2ECE2', surface: '#FFFDF8',
    ink: '#211E1A', inkSoft: '#4B443B', muted: '#786E62', faint: '#A2978A',
    border: '#E6DED1', borderStrong: '#CEC3B2', grid: '#E8E1D6',
    accent: '#B0512A', accentStrong: '#8F3E1D', accentSoft: '#F7E8DD',
    blue: '#0B78C0', gold: '#AD7609', orchid: '#9640AB', lime: '#4C8A22',
    orange: '#CB6519', magenta: '#C02C7C', red: '#BF3B2C', teal: '#1E6D74'
  };

  function paletteOf(ctx) {
    var base = (typeof ATG.palette === 'function' && ATG.palette()) || {};
    var out = {};
    var k;
    for (k in FALLBACK) out[k] = FALLBACK[k];
    for (k in base) if (base[k] != null) out[k] = base[k];
    if (ctx && ctx.palette) for (k in ctx.palette) if (ctx.palette[k] != null) out[k] = ctx.palette[k];
    return out;
  }

  /* hex / rgb -> rgba string; falls back to original colour */
  function alpha(color, a) {
    if (!color) return 'rgba(0,0,0,' + a + ')';
    var c = String(color).trim();
    if (c.charAt(0) === '#') {
      if (c.length === 4) c = '#' + c.charAt(1) + c.charAt(1) + c.charAt(2) + c.charAt(2) + c.charAt(3) + c.charAt(3);
      if (c.length === 7) {
        var r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
        return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
      }
    }
    var m = c.match(/^rgba?\(([^)]+)\)$/);
    if (m) {
      var ps = m[1].split(',').map(function (s) { return parseFloat(s); });
      return 'rgba(' + ps[0] + ',' + ps[1] + ',' + ps[2] + ',' + a + ')';
    }
    return c;
  }

  function log2(x) { return Math.log(x) / LN2; }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function fmt(x, d) {
    if (x == null || !isFinite(x)) return '—';
    var s = Number(x).toFixed(d == null ? 3 : d);
    return s.replace('-', '−');
  }

  var SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function supStr(n) {
    return String(n).split('').map(function (ch) { return SUP[ch] || ch; }).join('');
  }
  /* 1048576 -> 1.05×10⁶ */
  function sci(x, digits) {
    if (!isFinite(x) || x <= 0) return '—';
    var e = Math.floor(Math.log(x) / Math.LN10);
    var m = x / Math.pow(10, e);
    if (m >= 9.995) { m /= 10; e += 1; }
    return m.toFixed(digits == null ? 2 : digits) + '×10' + supStr(e);
  }
  function intStr(x) {
    return Math.round(x).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function make(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function setStyle(n, css) { n.style.cssText = css; return n; }

  /* log-gamma (Lanczos, g = 7) for robust log binomials */
  var LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];
  function lgamma(x) {
    if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
    x -= 1;
    var a = LANCZOS[0];
    var t = x + 7.5;
    for (var i = 1; i < LANCZOS.length; i++) a += LANCZOS[i] / (x + i);
    return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
  }
  /* log2 of the binomial coefficient for integer n and real k in [0,n] */
  function log2Binom(n, k) {
    if (k < 0 || k > n) return -Infinity;
    return (lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1)) / LN2;
  }

  /* ------------------------------------------------------------------ *
   * instance registry: app.js replaces .fig-mount on theme remount, so
   * stale instances are swept whenever any figure mounts.
   * ------------------------------------------------------------------ */
  var uidCounter = 0;
  var live = new Set();

  function pruneInstances() {
    live.forEach(function (inst) {
      if (inst.el && !inst.el.isConnected) {
        live.delete(inst);
        try { inst.cleanup(); } catch (e) { /* ignore */ }
      }
    });
  }
  function beginMount(el) {
    pruneInstances();
    Array.from(live).forEach(function (inst) {
      if (inst.el === el) {
        live.delete(inst);
        try { inst.cleanup(); } catch (e) { /* ignore */ }
      }
    });
    el.innerHTML = '';
  }
  function registerInstance(el, cleanup, resize) {
    live.add({ el: el, cleanup: cleanup, resize: resize || null });
  }
  function onMountResize(el) {
    Array.from(live).forEach(function (inst) {
      if (inst.el === el && inst.resize) { try { inst.resize(); } catch (e) { /* ignore */ } }
    });
  }

  /* ------------------------------------------------------------------ *
   * Plotly scaffolding
   * ------------------------------------------------------------------ */
  var PLOT_CFG = { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false };

  function baseLayout(P, extra) {
    var o = {
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: { family: FONT, color: P.ink, size: 12 },
      hoverlabel: {
        bgcolor: P.surface, bordercolor: P.border, align: 'left',
        font: { family: FONT, color: P.ink, size: 12.5 }
      },
      showlegend: false,
      hovermode: 'closest',
      dragmode: false,
      margin: { l: 54, r: 16, t: 30, b: 44 }
    };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* axis config with shared typography */
  function ax(P, titleText, extra) {
    var o = {
      tickfont: { family: FONT, size: 10.5, color: P.muted },
      gridcolor: P.grid,
      linecolor: P.border,
      zeroline: false,
      automargin: true,
      fixedrange: true
    };
    if (titleText) {
      o.title = { text: titleText, font: { family: FONT, size: 11.5, color: P.muted }, standoff: 10 };
    }
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }

  /* A Plotly stage: draws into `host`, rebuilds on narrow/wide crossings, and
     exposes paint/schedule so chips can trigger Plotly.react. */
  function stagePlot(host, P, build) {
    var narrow = (host.clientWidth || 640) < 560;
    var lastW = host.clientWidth || 0;
    var ready = false, disposed = false, bound = false;
    var raf = 0, pending = false, ro = null;
    var api = { onHover: null, onUnhover: null, narrow: function () { return narrow; } };

    function attach() {
      if (bound || typeof host.on !== 'function') return;
      bound = true;
      try {
        host.on('plotly_hover', function (d) { if (api.onHover) api.onHover(d); });
        host.on('plotly_unhover', function (d) { if (api.onUnhover) api.onUnhover(d); });
      } catch (e) { /* ignore */ }
    }
    function paint() {
      if (disposed) return;
      if (!window.Plotly || typeof window.Plotly.react !== 'function') {
        host.innerHTML = '<div class="fig-error">Plotly 尚未加载，无法绘制此图。</div>';
        return;
      }
      narrow = (host.clientWidth || 640) < 560;
      var out = build(narrow);
      var p = window.Plotly.react(host, out.traces, out.layout, PLOT_CFG);
      if (p && typeof p.then === 'function') {
        p.then(function () { if (!disposed) { ready = true; attach(); } }).catch(function () { /* ignore */ });
      } else { ready = true; attach(); }
    }
    function schedule() {
      if (disposed || pending) return;
      pending = true;
      raf = requestAnimationFrame(function () { pending = false; if (!disposed) paint(); });
    }
    function onResize() {
      if (disposed) return;
      var w = host.clientWidth || 0;
      if (w === lastW) return;
      lastW = w;
      var n = w < 560;
      if (n !== narrow) { schedule(); return; }
      if (!ready) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        if (disposed) return;
        if (window.Plotly && window.Plotly.Plots && window.Plotly.Plots.resize) {
          try { window.Plotly.Plots.resize(host); } catch (e) { /* ignore */ }
        }
      });
    }
    function dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      if (ro) { try { ro.disconnect(); } catch (e) { /* ignore */ } }
      if (window.Plotly && window.Plotly.purge) { try { window.Plotly.purge(host); } catch (e) { /* ignore */ } }
    }
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () { onResize(); });
      ro.observe(host);
    }
    paint();
    api.paint = paint;
    api.schedule = schedule;
    api.onResize = onResize;
    api.dispose = dispose;
    return api;
  }

  /* hybrid chip group: hover (pointerenter, mouse only) + click (all) + focus */
  function chipRow(labelText, labels, colors) {
    var wrap = make('div', 'chips');
    if (labelText) {
      var lab = make('span', 'chips-label');
      lab.textContent = labelText;
      wrap.appendChild(lab);
    }
    var btns = labels.map(function (text, i) {
      var b = make('button', 'chip');
      b.type = 'button';
      if (colors && colors[i]) {
        b.innerHTML = '<span class="swatch" style="background:' + colors[i] + '"></span>' + text;
      } else {
        b.textContent = text;
      }
      b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      wrap.appendChild(b);
      return b;
    });
    return { wrap: wrap, btns: btns };
  }
  function setChipActive(btns, idx) {
    btns.forEach(function (b, i) {
      var on = i === idx;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  function pickChips(btns, onPick) {
    btns.forEach(function (b, i) {
      b.addEventListener('pointerenter', function (ev) {
        if (ev.pointerType === 'touch') return;
        onPick(i, 'hover');
      });
      b.addEventListener('focus', function () { onPick(i, 'focus'); });
      b.addEventListener('click', function () { onPick(i, 'click'); });
    });
  }

  /* ================================================================== *
   * 1. ch5-gap — equal cut ranks, different spectral values (p.21, p.43)
   * ================================================================== */
  F['ch5-gap'] = {
    caption: '每条割的割秩都相同，所以割秩只给出 \\(\\log_2 d\\) 的下界（灰色点线）；但把 \\(Y=D_{ABC}(d)\\) 与三条大小 \\(d-1\\) 的两两导线之和 \\(U\\) 放在单位等边三角形上，相容测量给出 \\(H(Y)=\\tfrac32\\log_2 d\\) 与 \\(H(U)\\le\\log_2(d-1)+\\tfrac32\\log_2 3\\)。\\(d=64\\) 处 \\(H(Y)=9\\gt 8.36\\gt H(U)\\)，暖色带是 \\(Y\\) 已经高过 \\(U\\) 上界的部分，随 \\(\\log d\\) 持续变宽。',
    mount: function (el, ctx) {
      beginMount(el);
      var P = paletteOf(ctx);
      var D0 = 64;
      var C64 = 1.5 * log2(3);
      function yOf(d) { return 1.5 * log2(d); }
      function uOf(d) { return log2(d - 1) + C64; }
      function gapOf(d) { return yOf(d) - uOf(d); }
      /* crossover: first integer d where H(Y) exceeds the bound on H(U) */
      var cross = 25;
      for (var dd = 2; dd <= 1024; dd++) { if (gapOf(dd) > 0) { cross = dd; break; } }

      var plot = make('div');
      plot.style.width = '100%';
      el.appendChild(plot);

      var readout = make('div', 'fig-readout');
      readout.style.display = 'flex';
      readout.style.flexWrap = 'wrap';
      readout.style.alignItems = 'baseline';
      readout.style.gap = '2px 18px';
      el.appendChild(readout);

      function updateReadout(d) {
        var y = yOf(d), u = uOf(d), gap = y - u;
        var gapHtml = gap > 0
          ? '<span class="hl">≥ ' + fmt(gap, 3) + '</span> bits'
          : '<span style="color:var(--muted)">未分离</span>';
        readout.innerHTML =
          '<span><span class="k">d</span><b>' + d + '</b></span>' +
          '<span><span class="k">H(Y)</span><span class="v">' + fmt(y, 3) + '</span> bits</span>' +
          '<span><span class="k">H(U) 上界</span><span class="v">' + fmt(u, 3) + '</span> bits</span>' +
          '<span><span class="k">差</span>' + gapHtml + '</span>' +
          '<span><span class="k">割秩</span><span class="v">' + d + '</span> <span style="color:var(--muted)">（每条割）</span></span>' +
          '<span style="margin-left:auto;color:var(--muted);font-size:11px">悬停曲线 · 读数随 d 更新</span>';
      }

      var stage;
      var build = function (narrow) {
        var ds = [], ys = [], us = [], base = [], top = [], bot = [], gaps = [];
        for (var d = 2; d <= 1024; d++) {
          var y = yOf(d), u = uOf(d);
          ds.push(d); ys.push(y); us.push(u); base.push(log2(d)); gaps.push(y - u);
          if (y > u) { top.push(y); bot.push(u); } else { top.push(null); bot.push(null); }
        }
        /* separation band as one closed polygon (fill:'toself' does not force
           Plotly's legend order to reverse, unlike fill:'tonexty') */
        var bandX = [], bandY = [];
        for (var bd = 2; bd <= 1024; bd++) {
          if (yOf(bd) > uOf(bd)) { bandX.push(bd); bandY.push(yOf(bd)); }
        }
        for (var bd2 = 1024; bd2 >= 2; bd2--) {
          if (yOf(bd2) > uOf(bd2)) { bandX.push(bd2); bandY.push(uOf(bd2)); }
        }
        var traceBand = {
          type: 'scatter', mode: 'lines', x: bandX, y: bandY,
          fill: 'toself', fillcolor: alpha(P.accent, 0.11),
          line: { width: 0, color: 'rgba(0,0,0,0)' }, hoverinfo: 'skip', showlegend: false
        };
        var traceY = {
          type: 'scatter', mode: 'lines', x: ds, y: ys,
          name: narrow ? 'H(Y)' : 'H(Y) = 3/2·log₂d',
          line: { color: P.accent, width: 2.6 },
          hovertemplate: 'H(Y)　%{y:.3f} bits<extra></extra>'
        };
        var traceU = {
          type: 'scatter', mode: 'lines', x: ds, y: us,
          name: narrow ? 'H(U) 上界' : 'H(U) 上界 = log₂(d−1) + 3/2·log₂3',
          line: { color: P.blue, width: 2.3 },
          hovertemplate: 'H(U) 上界　%{y:.3f} bits<extra></extra>'
        };
        var traceB = {
          type: 'scatter', mode: 'lines', x: ds, y: base,
          name: narrow ? '割秩 log₂d' : '割秩基线 log₂d',
          line: { color: P.muted, width: 1.4, dash: 'dot' },
          hovertemplate: '割秩基线　%{y:.3f} bits<extra></extra>'
        };
        var traceG = {
          type: 'scatter', mode: 'markers', x: ds, y: gaps,
          marker: { size: 0.5, color: 'rgba(0,0,0,0)' },
          showlegend: false,
          hovertemplate: '分离差　%{customdata}<extra></extra>',
          customdata: gaps.map(function (g) { return g > 0 ? '≥ ' + fmt(g, 3) + ' bits' : '未分离（Y ≤ U 上界）'; })
        };
        var dotY = {
          type: 'scatter', mode: 'markers', x: [D0], y: [yOf(D0)], hoverinfo: 'skip', showlegend: false,
          marker: { size: 8, color: P.accent, line: { color: P.surface, width: 2.2 } }
        };
        var dotU = {
          type: 'scatter', mode: 'markers', x: [D0], y: [uOf(D0)], hoverinfo: 'skip', showlegend: false,
          marker: { size: 8, color: P.blue, line: { color: P.surface, width: 2.2 } }
        };
        var traces = [traceBand, traceY, traceG, traceU, traceB, dotY, dotU];

        var annots = [];
        var shapes = [];
        shapes.push({
          type: 'line', xref: 'x', yref: 'y', x0: D0, x1: D0, y0: 0, y1: 10.15,
          line: { color: alpha(P.muted, 0.5), width: 1, dash: 'dot' }
        });
        /* annotation x on a log axis is given in log10 space (Plotly quirk) */
        annots.push({
          x: Math.log10(D0), y: 10.34, xref: 'x', yref: 'y', text: 'd = 64', showarrow: false,
          font: { family: FONT, size: 10.5, color: P.muted }, xanchor: 'center', yanchor: 'bottom'
        });
        annots.push({
          x: Math.log10(57.5), y: 9.22, xref: 'x', yref: 'y', text: 'H(Y) = 9', showarrow: false,
          font: { family: FONT, size: 11, color: P.accent, weight: 600 }, xanchor: 'right', yanchor: 'bottom'
        });
        annots.push({
          x: Math.log10(D0), y: uOf(D0), xref: 'x', yref: 'y', text: 'H(U) 上界 = 8.355', showarrow: true,
          arrowcolor: P.blue, arrowwidth: 1, arrowhead: 2, arrowsize: 0.8,
          ax: 30, ay: 84, xanchor: 'left', yanchor: 'middle',
          font: { family: FONT, size: 11, color: P.blue }
        });
        annots.push({
          x: Math.log10(2.25), y: 15.45, xref: 'x', yref: 'y', text: '阴影：H(Y) > H(U) 上界', showarrow: false,
          font: { family: FONT, size: narrow ? 9.5 : 10.5, color: P.accent }, xanchor: 'left', yanchor: 'top'
        });

        var layout = baseLayout(P, {
          height: narrow ? 322 : 372,
          margin: narrow ? { l: 40, r: 10, t: 50, b: 38 } : { l: 54, r: 18, t: 54, b: 42 },
          showlegend: true,
          legend: {
            orientation: 'h', x: 0, y: 1.15, xanchor: 'left', yanchor: 'top',
            font: { family: FONT, size: narrow ? 10 : 11.5, color: P.inkSoft },
            bgcolor: 'rgba(0,0,0,0)', tracegroupgap: 0, traceorder: 'normal', itemsizing: 'constant'
          },
          hovermode: 'x unified',
          xaxis: ax(P, 'd（对数刻度）', {
            type: 'log',
            range: [Math.log10(1.86), Math.log10(1120)],
            tickvals: narrow ? [2, 8, 32, 64, 128, 512, 1024] : [2, 4, 8, 16, 32, 64, 128, 256, 512, 1024],
            ticktext: narrow ? ['2', '8', '32', '64', '128', '512', '1024'] : ['2', '4', '8', '16', '32', '64', '128', '256', '512', '1024'],
            tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted },
            showspikes: true, spikemode: 'across', spikesnap: 'cursor',
            spikecolor: alpha(P.ink, 0.26), spikethickness: 1, spikedash: 'dot', spikedistance: -1,
            hoverformat: 'd'
          }),
          yaxis: ax(P, '开销（bits）', {
            range: [0, 16.2], dtick: 2, tick0: 0,
            tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted }
          }),
          shapes: shapes,
          annotations: annots
        });
        return { traces: traces, layout: layout };
      };

      stage = stagePlot(plot, P, build);
      stage.onHover = function (d) {
        var pts = d && d.points;
        if (!pts || !pts.length) return;
        var x = Number(pts[0].x);
        if (!isFinite(x)) return;
        var di = Math.round(x);
        if (di < 2 || di > 1024) return;
        updateReadout(di);
      };
      stage.onUnhover = function () { updateReadout(D0); };

      updateReadout(D0);
      registerInstance(el, function () { stage.dispose(); }, function () { stage.onResize(); });
    }
  };

  /* ================================================================== *
   * 2. ch6-entropy — entropy pricing of readable labels (Ch6 §6.4, p.43–46)
   * ================================================================== */
  (function () {
    var NS = [10, 20, 40];
    function hOf(p) {
      if (p <= 0 || p >= 1) return 0;
      return -(p * log2(p) + (1 - p) * log2(1 - p));
    }
    function colorFor(P, n) {
      return n === 10 ? P.gold : (n === 20 ? P.blue : P.orchid);
    }
    function effAt(p, n) { return Math.pow(2, n * hOf(p)); }

    F['ch6-entropy'] = {
      caption: '长度为 \\(n\\)、含 \\(pn\\) 个 1 的不同词数是二项式系数 \\(L=\\binom{n}{pn}\\)，每符号只需约 \\(\\tfrac1n\\log_2L\\to h(p)\\) 比特（散点）。曲线 \\(h(p)=-p\\log_2p-(1-p)\\log_2(1-p)\\) 在 \\(p=\\tfrac12\\) 取到 1 bit；有限 \\(n\\) 时散点落在曲线下方，差 \\(h(p)-\\tfrac1n\\log_2L\\) 被有偏骰子论证压在 \\(\\tfrac{2\\log_2(n+1)}{n}\\) 以内。识别“是哪个块”本身要计入熵的开销：定理 6.4 中它是 \\(\\Delta(A)h(p)\\) 这一项。',
      mount: function (el, ctx) {
        beginMount(el);
        var P = paletteOf(ctx);
        var state = { n: 20 };

        var chips = chipRow('样本长度 n', ['n = 10', 'n = 20', 'n = 40'], [P.gold, P.blue, P.orchid]);
        el.appendChild(chips.wrap);

        var plot = make('div');
        plot.style.width = '100%';
        el.appendChild(plot);

        var readout = make('div', 'fig-readout');
        readout.style.display = 'flex';
        readout.style.flexWrap = 'wrap';
        readout.style.alignItems = 'baseline';
        readout.style.gap = '2px 18px';
        el.appendChild(readout);

        function readoutFor(p, n) {
          var h = hOf(p);
          var r = log2Binom(n, n * p) / n;
          var eff = Math.pow(2, n * h);
          var gap = h - r;
          return '<span><span class="k">p</span><b>' + fmt(p, 3) + '</b></span>' +
            '<span><span class="k">h(p)</span><span class="v">' + fmt(h, 3) + '</span> bits / 符号</span>' +
            '<span><span class="k">log₂L/n</span><span class="v">' + fmt(r, 3) + '</span> bits / 符号</span>' +
            '<span><span class="k">差</span><span class="v">' + fmt(gap, 3) + '</span></span>' +
            '<span><span class="k">2ⁿʰ</span><span class="v">' + sci(eff, 2) + '</span> 个词</span>' +
            '<span style="margin-left:auto;color:var(--muted);font-size:11px">n = ' + n + ' · 悬停曲线读数</span>';
        }
        function showDefault() { readout.innerHTML = readoutFor(0.5, state.n); }

        var stage;
        function build(narrow) {
          var sel = state.n;
          var pGrid = [], hGrid = [], cdGrid = [];
          var hTrace;
          for (var i = 0; i <= 500; i++) {
            var p = i / 500;
            var h = hOf(p);
            var r = (p === 0 || p === 1) ? 0 : log2Binom(sel, sel * p) / sel;
            pGrid.push(p); hGrid.push(h);
            cdGrid.push([h, r, sci(Math.pow(2, sel * h), 2), '', h - r]);
          }
          var traces = [];
          /* ideal entropy curve */
          traces.push({
            type: 'scatter', mode: 'lines', x: pGrid, y: hGrid,
            name: narrow ? 'h(p)' : 'h(p)：每符号的比特数',
            line: { color: P.ink, width: 2.4 },
            fill: 'tozeroy', fillcolor: alpha(P.ink, 0.035),
            customdata: cdGrid,
            hovertemplate: 'p = %{x:.3f}<br>h(p) = %{y:.3f} bits / 符号<br>log₂L/n ≈ %{customdata[1]:.3f} bits / 符号<br>2ⁿʰ = %{customdata[2]} 个词<extra></extra>'
          });
          /* non-selected n: faint dots, no hover */
          NS.forEach(function (n) {
            if (n === sel) return;
            var xs = [], ys = [];
            for (var k = 0; k <= n; k++) { xs.push(k / n); ys.push(log2Binom(n, k) / n); }
            traces.push({
              type: 'scatter', mode: 'markers', x: xs, y: ys, hoverinfo: 'skip', showlegend: false,
              marker: { size: narrow ? 2.6 : 3, color: alpha(colorFor(P, n), 0.42), line: { width: 0 } }
            });
          });
          /* selected n: dots + connecting line, hoverable */
          var xs = [], ys = [], cds = [];
          for (var k = 0; k <= sel; k++) {
            var pp = k / sel;
            var hh = hOf(pp);
            var rr = log2Binom(sel, k) / sel;
            var LL = Math.pow(2, log2Binom(sel, k));
            xs.push(pp); ys.push(rr);
            cds.push([hh, rr, sci(Math.pow(2, sel * hh), 2), intStr(LL), hh - rr]);
          }
          var nCol = colorFor(P, sel);
          traces.push({
            type: 'scatter', mode: 'lines+markers', x: xs, y: ys,
            name: narrow ? 'log₂L/n（n=' + sel + '）' : 'log₂L/n：实际词数（n = ' + sel + '）',
            line: { color: alpha(nCol, 0.55), width: 1.3 },
            marker: { size: narrow ? 5 : 5.6, color: nCol, line: { color: P.surface, width: 1.2 } },
            customdata: cds,
            hovertemplate: 'p = %{x:.3f}<br>log₂L/n = %{y:.3f} bits / 符号<br>h(p) = %{customdata[0]:.3f}<br>L = %{customdata[3]}<br>2ⁿʰ = %{customdata[2]} 个词<br>差 h − log₂L/n = %{customdata[4]:.3f}<extra></extra>'
          });
          /* peak marker */
          traces.push({
            type: 'scatter', mode: 'markers', x: [0.5], y: [1], hoverinfo: 'skip', showlegend: false,
            marker: { size: 8.5, color: P.accent, line: { color: P.surface, width: 2.2 } }
          });

          var annots = [
            {
              x: 0.5, y: 1.035, xref: 'x', yref: 'y', text: 'h(½) = 1 bit', showarrow: false,
              font: { family: FONT, size: narrow ? 10.5 : 11.5, color: P.ink }, xanchor: 'center', yanchor: 'bottom'
            },
            {
              x: 0.03, y: 0.97, xref: 'x', yref: 'y', text: 'n 越大，散点越贴近 h(p)', showarrow: false,
              font: { family: FONT, size: narrow ? 9.5 : 10.5, color: P.muted }, xanchor: 'left', yanchor: 'top'
            }
          ];

          var layout = baseLayout(P, {
            height: narrow ? 326 : 374,
            margin: narrow ? { l: 42, r: 12, t: 46, b: 40 } : { l: 54, r: 18, t: 50, b: 44 },
            showlegend: true,
            legend: {
              orientation: 'h', x: 0, y: 1.14, xanchor: 'left', yanchor: 'top',
              font: { family: FONT, size: narrow ? 10 : 11.5, color: P.inkSoft },
              bgcolor: 'rgba(0,0,0,0)', tracegroupgap: 0, traceorder: 'normal'
            },
            hovermode: 'closest',
            xaxis: ax(P, 'p（标签取 1 的比例）', {
              range: [0, 1], tickvals: [0, 0.25, 0.5, 0.75, 1], ticktext: ['0', '0.25', '0.5', '0.75', '1'],
              tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted },
              showspikes: true, spikemode: 'across', spikesnap: 'cursor',
              spikecolor: alpha(P.ink, 0.26), spikethickness: 1, spikedash: 'dot', spikedistance: -1
            }),
            yaxis: ax(P, '每符号的比特数（bits）', {
              range: [0, 1.13], tickvals: [0, 0.25, 0.5, 0.75, 1], ticktext: ['0', '0.25', '0.5', '0.75', '1'],
              tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted }
            }),
            annotations: annots
          });
          return { traces: traces, layout: layout };
        }

        function pick(i, source) {
          var n = NS[i];
          if (state.n === n) { if (source === 'click') showDefault(); return; }
          state.n = n;
          setChipActive(chips.btns, i);
          showDefault();
          stage.schedule();
        }
        pickChips(chips.btns, pick);

        stage = stagePlot(plot, P, build);
        stage.onHover = function (d) {
          var pts = d && d.points;
          if (!pts || !pts.length) return;
          var pt = pts[0];
          var cd = pt.customdata;
          if (!cd || !cd.length) return;
          var p = Number(pt.x), h = Number(cd[0]), r = Number(cd[1]), effStr = cd[2], gap = Number(cd[4]);
          readout.innerHTML = '<span><span class="k">p</span><b>' + fmt(p, 3) + '</b></span>' +
            '<span><span class="k">h(p)</span><span class="v">' + fmt(h, 3) + '</span> bits / 符号</span>' +
            '<span><span class="k">log₂L/n</span><span class="v">' + fmt(r, 3) + '</span> bits / 符号</span>' +
            '<span><span class="k">差</span><span class="v">' + fmt(gap, 3) + '</span></span>' +
            '<span><span class="k">2ⁿʰ</span><span class="v">' + effStr + '</span> 个词</span>' +
            '<span style="margin-left:auto;color:var(--muted);font-size:11px">n = ' + state.n + ' · 悬停曲线读数</span>';
        };
        stage.onUnhover = showDefault;

        showDefault();
        setChipActive(chips.btns, 1);
        registerInstance(el, function () { stage.dispose(); }, function () { stage.onResize(); });
      }
    };
  })();

  /* ================================================================== *
   * 4. ch7-simplex — choosing a triangle (Ch7, p.47–49)
   * ================================================================== */
  (function () {
    var N = 121;
    var TMIN = 0.6, TMAX = 4.0;

    /* d <= 3^(1/(1-t)) for t < 1; no bound for t >= 1 */
    function boundLabel(t) {
      if (t >= 1 - 1e-9) return 't ≥ 1：无法给界';
      var e = 1 / (1 - t);
      if (e > 300) return 'd ≤ 3^' + Math.round(e) + '（天文数字）';
      var es = Math.abs(e - Math.round(e)) < 1e-6 ? String(Math.round(e)) : e.toFixed(2);
      var b = Math.pow(3, e);
      if (e > 12) return 'd ≤ 3^' + es + ' ≈ ' + sci(b, 2);
      if (b >= 1000) return 'd ≤ 3^' + es + ' ≈ ' + sci(b, 2);
      return 'd ≤ 3^' + es + ' = ' + (Math.abs(b - Math.round(b)) < 1e-6 ? String(Math.round(b)) : b.toFixed(1));
    }

    var REGIMES = [
      {
        chip: 'AB 权重最大 (d², d, d)', weights: [2, 1, 1],
        opt: [0.4, 0.8], tStar: 0.8,
        optText: '(0.4, 0.8, 0.8)', tText: '0.800（= 4/5）',
        boundHtml: 'd ≤ 3⁵ = 243', boundOk: true,
        eqLabel: '盲均衡点', eqText: '可行（= 最优点）', eqOk: true,
        optAnn: '最优点 (0.4, 0.8, 0.8)<br>t = 4/5　→　d ≤ 243',
        optAnnAt: [0.05, 0.58], s1: [0.5, 0.5], s2: [0.5, 1],
        note: '虚线 t = 1 左上方的三角小区域里 t < 1，还能推出 d 的上界；其余区域 t > 1，什么也推不出。'
      },
      {
        chip: '三线等长 (d, d, d)', weights: [1, 1, 1],
        opt: [2 / 3, 2 / 3], tStar: 2 / 3,
        optText: '(0.667, 0.667, 0.667)', tText: '0.667（= 2/3）',
        boundHtml: 'd ≤ 3³ = 27', boundOk: true,
        eqLabel: '盲均衡点', eqText: '可行（= 最优点）', eqOk: true,
        optAnn: '最优点 = 盲均衡 (2/3, 2/3, 2/3)<br>t = 2/3　→　d ≤ 27',
        optAnnAt: [0.05, 0.45],
        note: '可行域内部处处 t < 1（只有三个顶点 t = 1），不需要对照线：三种情形里这个界最紧。'
      },
      {
        chip: '两根短粗 (d⁴, d⁴, d)', weights: [4, 4, 1],
        opt: [0.5, 0.5], tStar: 2,
        optText: '(0.5, 0.5, 1)', tText: '2.000',
        boundHtml: '无法给界（t ≥ 1）', boundOk: false,
        eqLabel: '盲均衡点', eqText: '不可行：z = 4/3 > 1', eqOk: false,
        optAnn: '最优点 (0.5, 0.5, 1)<br>t = 2　→　无法给界',
        optAnnAt: [0.05, 0.53],
        note: '整个可行域 t ≥ 2，t = 1 的对照线根本不存在：这些导线尺寸推不出任何上界。'
      }
    ];

    /* z, t and hover strings for a regime on the 121×121 grid (memoised) */
    var GRID_CACHE = [null, null, null];
    function getGrid(idx) {
      if (GRID_CACHE[idx]) return GRID_CACHE[idx];
      var R = REGIMES[idx];
      var xs = [], ys = [], tGrid = [], cdGrid = [];
      var tMin = Infinity, tMax = -Infinity;
      for (var i = 0; i < N; i++) xs.push(i / (N - 1));
      for (var j = 0; j < N; j++) {
        var y = j / (N - 1); ys.push(y);
        var tRow = [], cdRow = [];
        for (var k = 0; k < N; k++) {
          var x = xs[k];
          if (x + y < 1 - 1e-9) { tRow.push(null); cdRow.push(null); continue; }
          var z = 2 - x - y;
          var t = Math.max(R.weights[0] * x, R.weights[1] * y, R.weights[2] * z);
          tRow.push(t); cdRow.push([z, t, boundLabel(t)]);
          if (t < tMin) tMin = t;
          if (t > tMax) tMax = t;
        }
        tGrid.push(tRow); cdGrid.push(cdRow);
      }
      GRID_CACHE[idx] = { xs: xs, ys: ys, tGrid: tGrid, cdGrid: cdGrid, tMin: tMin, tMax: tMax };
      return GRID_CACHE[idx];
    }

    function colorScale(P) {
      function pos(t) { return clamp((t - TMIN) / (TMAX - TMIN), 0, 1); }
      return [
        [0, alpha(P.blue, 0.13)],
        [pos(0.75), alpha(P.blue, 0.30)],
        [pos(0.92), alpha(P.blue, 0.50)],
        [pos(0.997), alpha(P.blue, 0.66)],
        [pos(1.003), alpha(P.gold, 0.46)],
        [pos(1.5), alpha(P.gold, 0.62)],
        [pos(2.2), alpha(P.orange, 0.72)],
        [pos(3.0), alpha(P.orange, 0.86)],
        [1, alpha(P.orange, 0.96)]
      ];
    }

    function readoutHtml(R) {
      function cell(label, val, style) {
        return '<span><span class="k" style="display:block;margin:0">' + label + '</span>' +
          '<span class="v"' + (style ? ' style="' + style + '"' : '') + '>' + val + '</span></span>';
      }
      return cell('最优点 (x, y, z)', R.optText) +
        cell('最小 t', R.tText) +
        cell('和上界给出', R.boundHtml, R.boundOk ? 'color:var(--accent-strong);font-weight:650' : 'color:var(--muted)') +
        cell(R.eqLabel, R.eqText, R.eqOk ? '' : 'color:var(--red)');
    }

    F['ch7-simplex'] = {
      caption: '每一点是一个三角形形状：\\(x=|AB|,\\ y=|BC|,\\ z=|CA|\\)，归一化后 \\(x+y+z=2\\)；颜色是当前导线尺寸下权重最大那根线的归一化开销 \\(t=\\max(w_1x,w_2y,w_3z)\\)。冷色区 \\(t\\lt1\\) 内，和上界 \\(\\log_2 d\\le t\\log_2 d+\\log_2 3\\) 还能给出 \\(d\\le3^{1/(1-t)}\\)；暖色区 \\(t\\ge1\\) 推不出任何界。圆环标出可行域内的最优点，红叉则是只做开销均衡、却违反三角不等式的位置（只在 \\((d^4,d^4,d)\\) 出现）。',
      mount: function (el, ctx) {
        beginMount(el);
        var P = paletteOf(ctx);
        var state = { regime: 0 };

        var chips = chipRow('线尺寸 (AB, BC, CA)', REGIMES.map(function (r) { return r.chip; }));
        el.appendChild(chips.wrap);

        var plot = make('div');
        plot.style.width = '100%';
        el.appendChild(plot);

        var readout = make('div', 'fig-readout');
        readout.style.display = 'grid';
        readout.style.gridTemplateColumns = 'repeat(auto-fit, minmax(150px, 1fr))';
        readout.style.gap = '5px 16px';
        el.appendChild(readout);

        var note = make('div', 'fig-note');
        el.appendChild(note);

        function showMeta() {
          var R = REGIMES[state.regime];
          readout.innerHTML = readoutHtml(R);
          note.textContent = R.note;
        }

        var stage;
        function build(narrow) {
          var R = REGIMES[state.regime];
          var G = getGrid(state.regime);
          var traces = [];

          traces.push({
            type: 'heatmap', x: G.xs, y: G.ys, z: G.tGrid, customdata: G.cdGrid,
            colorscale: colorScale(P), zmin: TMIN, zmax: TMAX,
            hoverongaps: false, xgap: 0, ygap: 0, zsmooth: false,
            showscale: !narrow,
            colorbar: {
              x: 1.02, y: 0.5, len: 0.86, thickness: 7, outlinewidth: 0, ticks: '',
              tickvals: [0.6, 1, 1.5, 2, 3, 4], ticktext: ['0.6', '1', '1.5', '2', '3', '4'],
              tickfont: { family: FONT, size: 10, color: P.muted },
              title: { text: 't', side: 'top', font: { family: FONT, size: 11, color: P.muted } }
            },
            hovertemplate: 'x = %{x:.3f}　y = %{y:.3f}<br>z = %{customdata[0]:.3f}　t = %{customdata[1]:.3f}<br>%{customdata[2]}<extra></extra>'
          });

          /* crisp domain boundary: the inverted triangle x+y>=1 */
          traces.push({
            type: 'scatter', mode: 'lines', x: [0, 1, 1, 0], y: [1, 1, 0, 1],
            line: { color: alpha(P.ink, 0.62), width: 1.3 }, hoverinfo: 'skip', showlegend: false
          });

          /* t = 1 reference line, only where it exists inside the domain */
          if (R.s1) {
            traces.push({
              type: 'scatter', mode: 'lines', x: [R.s1[0], R.s2[0]], y: [R.s1[1], R.s2[1]],
              line: { color: P.ink, width: 1.6, dash: 'dash' }, hoverinfo: 'skip', showlegend: false
            });
          }

          /* infeasible blind equilibrium: only for (d^4, d^4, d) */
          if (!R.eqOk) {
            traces.push({
              type: 'scatter', mode: 'markers', x: [1 / 3], y: [1 / 3], showlegend: false,
              marker: { symbol: 'x', size: narrow ? 13 : 15, color: P.red, line: { color: P.red, width: 3 } },
              hovertemplate: '盲均衡 (1/3, 1/3, 4/3)<br>z = 4/3 &gt; 1：不可行<extra></extra>'
            });
          }

          /* optimum: ring + inner dot */
          var boundPlain = R.tStar >= 1 ? '无法给界' : boundLabel(R.tStar);
          traces.push({
            type: 'scatter', mode: 'markers', x: [R.opt[0]], y: [R.opt[1]], showlegend: false,
            marker: { symbol: 'circle', size: narrow ? 12 : 14, color: P.surface, line: { color: P.ink, width: 2.2 } },
            hovertemplate: '最优点 ' + R.optText + '<br>t = ' + R.tStar.toFixed(3) + '　·　' + boundPlain + '<extra></extra>'
          });
          traces.push({
            type: 'scatter', mode: 'markers', x: [R.opt[0]], y: [R.opt[1]], hoverinfo: 'skip', showlegend: false,
            marker: { symbol: 'circle', size: 4.6, color: P.ink }
          });

          var annots = [];
          var fs = narrow ? 9.5 : 10.5;
          /* optimum annotation, tail placed in the empty (infeasible) region */
          annots.push({
            x: R.opt[0], y: R.opt[1], xref: 'x', yref: 'y',
            ax: R.optAnnAt[0], ay: R.optAnnAt[1], axref: 'x', ayref: 'y',
            text: R.optAnn, showarrow: true, arrowhead: 2, arrowsize: 0.7, arrowwidth: 1,
            arrowcolor: P.inkSoft, font: { family: FONT, size: fs, color: P.ink },
            xanchor: 'left', yanchor: 'middle', align: 'left'
          });

          if (state.regime === 0) {
            annots.push({
              x: 0.525, y: 0.82, xref: 'x', yref: 'y', text: 't = 1', showarrow: false,
              font: { family: FONT, size: narrow ? 9.5 : 10.5, color: P.ink }, xanchor: 'left', yanchor: 'middle'
            });
            annots.push({
              x: 0.135, y: 0.945, xref: 'x', yref: 'y', text: 't < 1', showarrow: false,
              font: { family: FONT, size: narrow ? 9 : 10, color: P.inkSoft }, xanchor: 'left', yanchor: 'top'
            });
            annots.push({
              x: 0.73, y: 0.68, xref: 'x', yref: 'y', text: 't > 1', showarrow: false,
              font: { family: FONT, size: narrow ? 9 : 10, color: P.inkSoft }, xanchor: 'left', yanchor: 'middle'
            });
          }
          if (state.regime === 2) {
            annots.push({
              x: 1 / 3, y: 1 / 3, xref: 'x', yref: 'y',
              ax: 0.43, ay: 0.155, axref: 'x', ayref: 'y',
              text: '盲均衡 (1/3, 1/3, 4/3)<br>z = 4/3 &gt; 1，不可行',
              showarrow: true, arrowhead: 2, arrowsize: 0.7, arrowwidth: 1,
              arrowcolor: P.red, font: { family: FONT, size: fs, color: P.ink },
              xanchor: 'left', yanchor: 'middle', align: 'left'
            });
          }

          /* permanent reading aids in the empty lower-left region */
          annots.push({
            x: 0.025, y: 0.02, xref: 'x', yref: 'y', text: 'x + y + z = 2',
            showarrow: false, font: { family: FONT, size: narrow ? 8.5 : 9.5, color: P.muted },
            xanchor: 'left', yanchor: 'bottom'
          });
          annots.push({
            x: 0.90, y: 0.02, xref: 'x', yref: 'y', text: '空白区：z > 1（不可行）',
            showarrow: false, font: { family: FONT, size: narrow ? 8.5 : 9.5, color: P.muted },
            xanchor: 'right', yanchor: 'bottom'
          });

          var margin = narrow
            ? { l: 38, r: 10, t: 10, b: 36 }
            : { l: 50, r: 62, t: 12, b: 42 };
          var tickvals = narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1];
          var ticktext = narrow ? ['0', '0.5', '1'] : ['0', '0.25', '0.5', '0.75', '1'];
          var layout = baseLayout(P, {
            height: narrow ? 338 : 408,
            margin: margin,
            hovermode: 'closest',
            hoverdistance: 30,
            xaxis: ax(P, 'x = |AB|', {
              range: [-0.04, 1.04], tickvals: tickvals, ticktext: ticktext,
              tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted },
              showgrid: false, showline: true, linecolor: P.border, mirror: false
            }),
            yaxis: ax(P, 'y = |BC|', {
              range: [-0.04, 1.04], tickvals: tickvals, ticktext: ticktext,
              tickfont: { family: FONT, size: narrow ? 10 : 10.5, color: P.muted },
              showgrid: false, showline: true, linecolor: P.border,
              scaleanchor: 'x', scaleratio: 1
            }),
            annotations: annots
          });
          return { traces: traces, layout: layout };
        }

        function pick(i, source) {
          if (state.regime === i) { if (source === 'click') showMeta(); return; }
          state.regime = i;
          setChipActive(chips.btns, i);
          showMeta();
          stage.schedule();
        }
        pickChips(chips.btns, pick);

        stage = stagePlot(plot, P, build);
        showMeta();
        setChipActive(chips.btns, 0);
        registerInstance(el, function () { stage.dispose(); }, function () { stage.onResize(); });
      }
    };
  })();

  /* ================================================================== *
   * 5. ch7-ellipse — detour gain and ellipses (Ch7 p.49)
   * ================================================================== */
  (function () {
    var WX = 2.3;          /* world half-width shown */
    var YMIN = -0.55;      /* world y at the bottom edge */
    var N_BITS = 1000;
    var DEFAULT_C = { x: 0, y: 0.72 };

    F['ch7-ellipse'] = {
      caption: '固定 \\(A=(-1,0)\\)、\\(B=(1,0)\\)：走过 \\(AC\\) 与 \\(CB\\) 比直达 \\(AB\\) 多出的半份开销是 \\(g(C)=\\tfrac12(|AC|+|CB|-2)\\)。保持 \\(g\\) 不变，\\(C\\) 就落在一个以 \\(A,B\\) 为焦点的椭圆上（淡紫细线）；越往外的椭圆 \\(g\\) 越大。\\(C=(0,h)\\) 时 \\(g=\\sqrt{1+h^2}-1\\approx h^2/2\\)：高一点换来二次增长的增益，而 n 个独立比特的总增益 \\(n\\,g\\) 只按 \\(\\sqrt n\\) 放大——取 \\(h=n^{-1/4}\\) 时约为 \\(\\sqrt n/2\\)，第 14 章用它做检验站（读数取 n=1000）。',
      mount: function (el, ctx) {
        beginMount(el);
        var P = paletteOf(ctx);
        var C = { x: DEFAULT_C.x, y: DEFAULT_C.y };
        var view = null;
        var raf = 0, ro = null, disposed = false;

        var hint = make('div');
        hint.style.cssText = 'display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:2px 14px;margin:0 2px 6px;font:11.5px/1.5 var(--font-sans);color:var(--muted)';
        var hintL = make('span');
        hintL.innerHTML = 'C = <span data-cx style="font-family:var(--font-mono);font-size:11px;color:var(--ink)">(0.000, 0.720)</span>';
        var hintR = make('span');
        hintR.textContent = '移动指针 / 拖动改变 C · 同一条椭圆上 g 不变';
        hint.appendChild(hintL); hint.appendChild(hintR);
        el.appendChild(hint);
        var cxLabel = hint.querySelector('[data-cx]');

        var canvas = document.createElement('canvas');
        canvas.style.cssText = 'display:block;width:100%;touch-action:none;cursor:crosshair;outline:none';
        canvas.tabIndex = 0;
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', '以 A、B 为焦点的椭圆族与可移动的点 C；移动指针、拖动或按方向键改变 C 的位置');
        el.appendChild(canvas);

        var readout = make('div', 'fig-readout');
        readout.style.display = 'grid';
        readout.style.gridTemplateColumns = 'repeat(auto-fit, minmax(96px, 1fr))';
        readout.style.gap = '5px 14px';
        function cell(label, key, swatchColor) {
          return '<span><span class="k" style="display:block;margin:0">' +
            (swatchColor ? '<span class="swatch" style="background:' + swatchColor + '"></span>' : '') + label +
            '</span><span class="v" data-e="' + key + '">—</span></span>';
        }
        readout.innerHTML =
          cell('|AC|', 'ac', P.blue) +
          cell('|CB|', 'cb', P.orange) +
          cell('|AC| + |CB|', 'sum', null) +
          cell('g(C)', 'g', P.orchid) +
          cell('h²/2（近似）', 'approx', null) +
          cell('n·g(C)', 'total', P.accent);
        el.appendChild(readout);
        var outEls = {};
        Array.prototype.forEach.call(readout.querySelectorAll('[data-e]'), function (n) { outEls[n.getAttribute('data-e')] = n; });

        var note = make('div', 'fig-note');
        note.textContent = 'g(C) = (|AC| + |CB| − 2) / 2，|AB| = 2；取 n = 1000 时，n·g(C) 是 n 个独立比特的总增益（第 14 章）。';
        el.appendChild(note);

        /* ---------- geometry ---------- */
        function metricsFor(x, y) {
          var ac = Math.hypot(x + 1, y), cb = Math.hypot(x - 1, y);
          var sum = ac + cb;
          return { ac: ac, cb: cb, sum: sum, g: (sum - 2) / 2, h: y };
        }
        function computeView(cssW, cssH) {
          var scale = cssW / (2 * WX);
          var top = YMIN + cssH / scale;
          var vert = Math.sqrt(Math.max(0.04, top - 0.28) * Math.max(0.04, top - 0.28) + 1) - 1;
          var gMax = Math.min(1.2, WX - 1.24, vert);
          gMax = Math.max(0.35, gMax);
          return {
            cssW: cssW, cssH: cssH, scale: scale, top: top, gMax: gMax,
            X: function (wx) { return cssW / 2 + wx * scale; },
            Y: function (wy) { return cssH - (wy - YMIN) * scale; }
          };
        }
        /* clamp C to the upper half-plane and keep the current ellipse inside the view */
        function clampC(x, y) {
          var v = view;
          if (!v) return { x: x, y: y };
          x = clamp(x, -1.95, 1.95);
          y = clamp(y, 0.03, v.top - 0.05);
          if (metricsFor(x, y).g <= v.gMax) return { x: x, y: y };
          var lo = 0, hi = 1;
          for (var i = 0; i < 30; i++) {
            var mid = (lo + hi) / 2;
            if (metricsFor(x * mid, y * mid).g > v.gMax) hi = mid; else lo = mid;
          }
          return { x: x * lo, y: y * lo };
        }

        function haloText(g2, str, x, y, align, baseline, color, font, haloW) {
          g2.font = font;
          g2.textAlign = align;
          g2.textBaseline = baseline;
          g2.lineJoin = 'round';
          g2.lineWidth = haloW || 3.2;
          g2.strokeStyle = alpha(P.surface, 0.94);
          g2.strokeText(str, x, y);
          g2.fillStyle = color;
          g2.fillText(str, x, y);
        }
        function dot(g2, x, y, r, fill, ringColor, ringW) {
          g2.beginPath(); g2.arc(x, y, r, 0, Math.PI * 2);
          g2.fillStyle = fill; g2.fill();
          if (ringColor) { g2.lineWidth = ringW || 1.4; g2.strokeStyle = ringColor; g2.stroke(); }
        }

        function draw() {
          if (disposed) return;
          var cssW = el.clientWidth || 680;
          var cssH = cssW < 560 ? 252 : 360;
          if (canvas.style.height !== cssH + 'px') canvas.style.height = cssH + 'px';
          var dpr = Math.min(window.devicePixelRatio || 1, 2.5);
          var bw = Math.round(cssW * dpr), bh = Math.round(cssH * dpr);
          if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
          var g2 = canvas.getContext('2d');
          if (!g2) return;
          g2.setTransform(dpr, 0, 0, dpr, 0, 0);
          g2.clearRect(0, 0, cssW, cssH);
          view = computeView(cssW, cssH);
          C = clampC(C.x, C.y);
          var X = view.X, Y = view.Y, top = view.top, scale = view.scale;
          var met = metricsFor(C.x, C.y);
          var narrow = cssW < 560;

          /* faint grid */
          g2.lineWidth = 1;
          g2.strokeStyle = alpha(P.grid, 0.9);
          g2.beginPath();
          for (var gx = -2; gx <= 2; gx++) {
            var sx = Math.round(X(gx)) + 0.5;
            g2.moveTo(sx, Y(top)); g2.lineTo(sx, Y(0));
          }
          for (var gh = 0.5; gh < top - 0.04; gh += 0.5) {
            var sy = Math.round(Y(gh)) + 0.5;
            g2.moveTo(0, sy); g2.lineTo(cssW, sy);
          }
          g2.stroke();

          /* axes */
          g2.strokeStyle = alpha(P.muted, 0.55);
          g2.lineWidth = 1;
          g2.beginPath();
          g2.moveTo(0, Math.round(Y(0)) + 0.5); g2.lineTo(cssW, Math.round(Y(0)) + 0.5);
          g2.moveTo(Math.round(X(0)) + 0.5, Y(0)); g2.lineTo(Math.round(X(0)) + 0.5, Y(top));
          g2.stroke();

          /* ticks: x at integers (->), h every 0.5 (left labels) */
          g2.beginPath();
          for (var tx = -2; tx <= 2; tx++) {
            var tpx = Math.round(X(tx)) + 0.5;
            g2.moveTo(tpx, Y(0) - 3); g2.lineTo(tpx, Y(0) + 3);
          }
          g2.stroke();
          var hTickFont = (narrow ? 9 : 9.5) + 'px ' + FONT;
          for (var hh = 0.5; hh < top - 0.06; hh += 0.5) {
            haloText(g2, hh.toFixed(1), 5, Y(hh), 'left', 'middle', P.muted, hTickFont, 3);
          }
          haloText(g2, 'h', X(-WX) + 6, Y(top) + 13, 'left', 'middle', P.muted, 'italic 13px ' + SERIF, 3);
          haloText(g2, 'x', cssW - 8, Y(0) - 8, 'right', 'bottom', P.muted, 'italic 13px ' + SERIF, 3);

          /* level sets live in the upper half-plane: clip ellipses at the x-axis */
          g2.save();
          g2.beginPath(); g2.rect(0, 0, cssW, Y(0)); g2.clip();

          /* ghost ellipses at fixed g levels */
          var gNow = met.g;
          var spanTop = Math.min(view.gMax - 0.07, 0.96);
          var levels = [];
          for (var k = 0; k < 6; k++) levels.push(0.075 + k * (spanTop - 0.075) / 5);
          levels.forEach(function (gl) {
            if (Math.abs(gl - gNow) < 0.035) return;
            var a = 1 + gl, b = Math.sqrt(gl * (2 + gl));
            g2.beginPath();
            g2.ellipse(X(0), Y(0), a * scale, b * scale, 0, 0, Math.PI * 2);
            g2.strokeStyle = alpha(P.orchid, 0.30);
            g2.lineWidth = 1.1;
            g2.stroke();
            haloText(g2, 'g = ' + gl.toFixed(2), X(0), Y(b) - 4, 'center', 'bottom', P.muted,
              (narrow ? 8.5 : 9.5) + 'px ' + FONT, 3);
          });

          /* current ellipse */
          var aC = 1 + gNow, bC = Math.sqrt(gNow * (2 + gNow));
          g2.beginPath();
          g2.ellipse(X(0), Y(0), aC * scale, bC * scale, 0, 0, Math.PI * 2);
          g2.fillStyle = alpha(P.orchid, 0.055);
          g2.fill();
          g2.strokeStyle = P.orchid;
          g2.lineWidth = 2;
          g2.stroke();
          haloText(g2, 'g = ' + gNow.toFixed(3), X(0), Y(bC) - 5, 'center', 'bottom', P.orchid,
            '600 ' + (narrow ? 10.5 : 11.5) + 'px ' + FONT, 3.6);
          g2.restore();

          /* drop line C -> (x, 0), dashed AB */
          g2.save();
          g2.setLineDash([2, 4]);
          g2.strokeStyle = alpha(P.muted, 0.45); g2.lineWidth = 1;
          g2.beginPath(); g2.moveTo(X(C.x), Y(C.y)); g2.lineTo(X(C.x), Y(0)); g2.stroke();
          g2.restore();

          g2.save();
          g2.setLineDash([5, 4]);
          g2.strokeStyle = P.muted; g2.lineWidth = 1.4;
          g2.beginPath(); g2.moveTo(X(-1), Y(0)); g2.lineTo(X(1), Y(0)); g2.stroke();
          g2.restore();

          /* AC and CB */
          g2.lineCap = 'round';
          g2.lineWidth = 2.3;
          g2.strokeStyle = P.blue;
          g2.beginPath(); g2.moveTo(X(-1), Y(0)); g2.lineTo(X(C.x), Y(C.y)); g2.stroke();
          g2.strokeStyle = P.orange;
          g2.beginPath(); g2.moveTo(X(1), Y(0)); g2.lineTo(X(C.x), Y(C.y)); g2.stroke();
          g2.lineCap = 'butt';

          /* foci and C */
          dot(g2, X(-1), Y(0), 5.6, P.surface);
          dot(g2, X(1), Y(0), 5.6, P.surface);
          dot(g2, X(-1), Y(0), 3.1, P.ink);
          dot(g2, X(1), Y(0), 3.1, P.ink);
          dot(g2, X(C.x), Y(C.y), 7.6, P.surface);
          dot(g2, X(C.x), Y(C.y), 5.1, P.gold, P.ink, 1.1);

          /* labels */
          haloText(g2, 'A(−1, 0)', X(-1), Y(0) + 19, 'center', 'middle', P.inkSoft, '11px ' + FONT, 3.2);
          haloText(g2, 'B(1, 0)', X(1), Y(0) + 19, 'center', 'middle', P.inkSoft, '11px ' + FONT, 3.2);
          haloText(g2, '|AB| = 2', X(0), Y(0) + 19, 'center', 'middle', P.muted, '10.5px ' + FONT, 3);
          var cxp = X(C.x), cyp = Y(C.y);
          var cLabelY, cBase;
          if (cyp < 34) { cLabelY = cyp + 15; cBase = 'top'; } else { cLabelY = cyp - 12; cBase = 'bottom'; }
          var cLeft = C.x > 1.35;
          haloText(g2, 'C', cxp + (cLeft ? -12 : 12), cLabelY, cLeft ? 'right' : 'left', cBase, P.ink,
            'italic 600 14px ' + SERIF, 3.4);

          /* readout */
          cxLabel.textContent = '(' + fmt(C.x, 3) + ', ' + fmt(C.y, 3) + ')';
          outEls.ac.textContent = fmt(met.ac, 3);
          outEls.cb.textContent = fmt(met.cb, 3);
          outEls.sum.textContent = fmt(met.sum, 3);
          outEls.g.textContent = fmt(met.g, 3);
          outEls.approx.textContent = fmt(C.y * C.y / 2, 3);
          outEls.total.textContent = fmt(N_BITS * met.g, 1);
        }

        function scheduleDraw() {
          if (disposed || raf) return;
          raf = requestAnimationFrame(function () { raf = 0; if (!disposed) draw(); });
        }

        /* pointer + keyboard interaction */
        function worldFromEvent(ev) {
          var r = canvas.getBoundingClientRect();
          var w = r.width || 1, h = r.height || 1;
          var sc = w / (2 * WX);
          var px = ev.clientX - r.left, py = ev.clientY - r.top;
          return { x: (px - w / 2) / sc, y: YMIN + (h - py) / sc };
        }
        var dragging = false;
        canvas.addEventListener('pointerdown', function (ev) {
          dragging = true;
          try { canvas.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
          var w = worldFromEvent(ev);
          C = clampC(w.x, w.y);
          scheduleDraw();
          ev.preventDefault();
        });
        canvas.addEventListener('pointermove', function (ev) {
          if (ev.pointerType !== 'mouse' && !dragging) return;
          var w = worldFromEvent(ev);
          C = clampC(w.x, w.y);
          scheduleDraw();
        });
        function endDrag(ev) {
          dragging = false;
          try { if (ev && ev.pointerId != null) canvas.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        }
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
        canvas.addEventListener('keydown', function (ev) {
          var step = ev.shiftKey ? 0.02 : 0.06;
          var nx = C.x, ny = C.y, handled = true;
          if (ev.key === 'ArrowLeft') nx -= step;
          else if (ev.key === 'ArrowRight') nx += step;
          else if (ev.key === 'ArrowUp') ny += step;
          else if (ev.key === 'ArrowDown') ny -= step;
          else handled = false;
          if (!handled) return;
          ev.preventDefault();
          C = clampC(nx, ny);
          scheduleDraw();
        });

        /* resize */
        var lastW = 0;
        function onResize() {
          if (disposed) return;
          var w = el.clientWidth || 680;
          if (w === lastW) return;
          lastW = w;
          scheduleDraw();
        }
        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(onResize);
          ro.observe(el);
        }
        lastW = el.clientWidth || 680;
        draw();

        registerInstance(el, function () {
          disposed = true;
          cancelAnimationFrame(raf);
          if (ro) { try { ro.disconnect(); } catch (e) { /* ignore */ } }
        }, function () { onResize(); });
      }
    };
  })();

  /* ================================================================== *
   * 3. ch6-minkowski — why the scale is half the perimeter (Ch6 p.42)
   * ================================================================== */
  (function () {
    var A = [-0.9, -0.55], B = [1.0, -0.55], C = [0.15, 0.9];
    var v1 = [B[0] - A[0], B[1] - A[1]];
    var v2 = [C[0] - B[0], C[1] - B[1]];
    var v3 = [A[0] - C[0], A[1] - C[1]];
    var LEN = [Math.hypot(v1[0], v1[1]), Math.hypot(v2[0], v2[1]), Math.hypot(v3[0], v3[1])];
    var PERIM = LEN[0] + LEN[1] + LEN[2];
    /* K + (-K) hull vertices, CCW: pairwise differences of K's vertices */
    var H = [
      [B[0] - A[0], B[1] - A[1]],   /* = v1 */
      [C[0] - A[0], C[1] - A[1]],   /* = -v3 */
      [C[0] - B[0], C[1] - B[1]],   /* = v2 */
      [A[0] - B[0], A[1] - B[1]],   /* = -v1 */
      [A[0] - C[0], A[1] - C[1]],   /* = v3 */
      [B[0] - C[0], B[1] - C[1]]    /* = -v2 */
    ];
    /* the traced path H4 -> H5 -> H0 -> H1: edges v1, -v3, v2 */
    var STEPS = [
      { side: 'AB', dir: 0, from: 4, to: 5, label: 'v₁', len: LEN[0], state: '第 1/3 步 · AB' },
      { side: 'CA', dir: 1, from: 5, to: 0, label: '−v₃', len: LEN[2], state: '第 2/3 步 · CA' },
      { side: 'BC', dir: 2, from: 0, to: 1, label: 'v₂', len: LEN[1], state: '第 3/3 步 · BC，走完' }
    ];
    var GHOSTS = [
      { edge: 1, from: 1, to: 2, dir: 0, label: '−v₁' },
      { edge: 2, from: 2, to: 3, dir: 1, label: 'v₃' },
      { edge: 3, from: 3, to: 4, dir: 2, label: '−v₂' }
    ];

    function svgNum(n) { return String(Math.round(n * 10) / 10); }
    function ptsStr(pts) { return pts.map(function (p) { return svgNum(p[0]) + ',' + svgNum(p[1]); }).join(' '); }

    F['ch6-minkowski'] = {
      caption: '三角形 \\(K=ABC\\) 与它关于原点的反射 \\(-K\\) 的 Minkowski 和，平移后正是六边形 \\([0,v_1]+[0,v_2]+[0,v_3]\\)：三条有向边 \\(v_1=B-A,\\ v_2=C-B,\\ v_3=A-C\\) 满足 \\(v_1+v_2+v_3=0\\)，六边形上每种方向出现两次（\\(v_i\\) 与 \\(-v_i\\)）。每条线段 \\([0,v_i]\\) 恰好让 \\(\\delta\\) 增加 \\(|v_i|\\)，于是 \\(\\delta(K+(-K))=|v_1|+|v_2|+|v_3|=\\) 周长；而 \\(\\delta(K+(-K))\\le\\delta(K)+\\delta(-K)=2\\delta(K)\\)，所以 \\(\\delta(K)\\ge\\) 半周长。',
      mount: function (el, ctx) {
        beginMount(el);
        var P = paletteOf(ctx);
        var COLORS = [P.blue, P.teal, P.orange];      /* direction 0 = v1 (AB), 1 = v3 (CA), 2 = v2 (BC) */
        var uid = 'avm' + (++uidCounter);

        var chips = chipRow('沿六边形走三条边', [
          '① AB · ' + LEN[0].toFixed(3),
          '② CA · ' + LEN[2].toFixed(3),
          '③ BC · ' + LEN[1].toFixed(3)
        ], COLORS);
        el.appendChild(chips.wrap);

        var row = make('div');
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 22px';
        var leftWrap = make('div');
        leftWrap.style.cssText = 'flex:0 1 224px;min-width:0;max-width:240px';
        var rightWrap = make('div');
        rightWrap.style.cssText = 'flex:1 1 330px;min-width:0;max-width:400px';
        row.appendChild(leftWrap);
        row.appendChild(rightWrap);
        el.appendChild(row);

        /* ---------- left SVG: K and its reflection -K ---------- */
        var lmap = { cx: 140, cy: 118, s: 102 };
        function LM(p) { return [lmap.cx + p[0] * lmap.s, lmap.cy - p[1] * lmap.s]; }
        var LA = LM(A), LB = LM(B), LC = LM(C);
        var LnA = LM([-A[0], -A[1]]), LnB = LM([-B[0], -B[1]]), LnC = LM([-C[0], -C[1]]);
        var lsvg = '<svg viewBox="0 0 280 236" role="img" aria-label="三角形 K 与其关于原点的反射 −K；K 的三条有向边按 v1、v3、v2 着色" style="width:100%;height:auto;display:block;overflow:visible">';
        lsvg += '<polygon points="' + ptsStr([LnA, LnB, LnC]) + '" fill="' + alpha(P.orchid, 0.07) + '" stroke="none"/>';
        lsvg += '<polygon points="' + ptsStr([LA, LB, LC]) + '" fill="' + alpha(P.blue, 0.075) + '" stroke="none"/>';
        lsvg += '<polygon points="' + ptsStr([LnA, LnB, LnC]) + '" fill="none" stroke="' + alpha(P.orchid, 0.68) + '" stroke-width="1.5" stroke-dasharray="4 3.2" stroke-linejoin="round"/>';
        /* K edges: AB -> step 0, CA -> step 1, BC -> step 2 */
        var kedges = [
          { k: 0, from: LA, to: LB, c: COLORS[0] },
          { k: 1, from: LC, to: LA, c: COLORS[1] },
          { k: 2, from: LB, to: LC, c: COLORS[2] }
        ];
        kedges.forEach(function (e) {
          lsvg += '<line data-kedge="' + e.k + '" x1="' + svgNum(e.from[0]) + '" y1="' + svgNum(e.from[1]) + '" x2="' + svgNum(e.to[0]) + '" y2="' + svgNum(e.to[1]) + '" stroke="' + e.c + '" stroke-width="2.4" stroke-linecap="round"/>';
        });
        /* vertices */
        [LA, LB, LC].forEach(function (p) {
          lsvg += '<circle cx="' + svgNum(p[0]) + '" cy="' + svgNum(p[1]) + '" r="3" fill="' + P.ink + '" stroke="' + P.surface + '" stroke-width="1.4"/>';
        });
        /* origin cross */
        lsvg += '<line x1="' + (lmap.cx - 5) + '" y1="' + lmap.cy + '" x2="' + (lmap.cx + 5) + '" y2="' + lmap.cy + '" stroke="' + alpha(P.ink, 0.45) + '" stroke-width="1"/>';
        lsvg += '<line x1="' + lmap.cx + '" y1="' + (lmap.cy - 5) + '" x2="' + lmap.cx + '" y2="' + (lmap.cy + 5) + '" stroke="' + alpha(P.ink, 0.45) + '" stroke-width="1"/>';
        /* labels */
        var lserif = 'font-family="' + SERIF.replace(/"/g, "'") + '" font-style="italic"';
        lsvg += '<text x="' + svgNum(LC[0]) + '" y="' + svgNum(LC[1] - 10) + '" text-anchor="middle" font-size="14.5" ' + lserif + ' fill="' + P.ink + '" stroke="' + P.surface + '" stroke-width="3" paint-order="stroke">C</text>';
        lsvg += '<text x="' + svgNum(LA[0] - 5) + '" y="' + svgNum(LA[1] + 16) + '" text-anchor="end" font-size="14.5" ' + lserif + ' fill="' + P.ink + '" stroke="' + P.surface + '" stroke-width="3" paint-order="stroke">A</text>';
        lsvg += '<text x="' + svgNum(LB[0] + 5) + '" y="' + svgNum(LB[1] + 16) + '" text-anchor="start" font-size="14.5" ' + lserif + ' fill="' + P.ink + '" stroke="' + P.surface + '" stroke-width="3" paint-order="stroke">B</text>';
        var kPos = LM([0.62, -0.28]), nkPos = LM([-0.62, 0.28]);
        lsvg += '<text x="' + svgNum(kPos[0]) + '" y="' + svgNum(kPos[1]) + '" text-anchor="middle" dominant-baseline="middle" font-size="15" ' + lserif + ' font-weight="600" fill="' + P.ink + '" opacity="0.82">K</text>';
        lsvg += '<text x="' + svgNum(nkPos[0]) + '" y="' + svgNum(nkPos[1]) + '" text-anchor="middle" dominant-baseline="middle" font-size="15" ' + lserif + ' font-weight="600" fill="' + P.orchid + '">−K</text>';
        /* hit areas for K's edges */
        kedges.forEach(function (e) {
          lsvg += '<line data-step="' + e.k + '" x1="' + svgNum(e.from[0]) + '" y1="' + svgNum(e.from[1]) + '" x2="' + svgNum(e.to[0]) + '" y2="' + svgNum(e.to[1]) + '" stroke="rgba(0,0,0,0)" stroke-width="20" pointer-events="stroke" style="cursor:pointer"/>';
        });
        lsvg += '</svg>';
        leftWrap.innerHTML = lsvg;

        /* ---------- right SVG: hexagon K + (-K) ---------- */
        var rmap = { cx: 210, cy: 157, s: 88 };
        function RM(p) { return [rmap.cx + p[0] * rmap.s, rmap.cy - p[1] * rmap.s]; }
        var HP = H.map(RM);
        function unit(a, b) {
          var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
          return [dx / l, dy / l];
        }
        /* label point: midpoint + outward normal * offsetPx (screen units) */
        function labelPos(fromW, toW, offPx) {
          var dx = toW[0] - fromW[0], dy = toW[1] - fromW[1];
          var l = Math.hypot(dx, dy) || 1;
          var nx = dy / l, ny = -dx / l;  /* outward normal for a CCW polygon (world coords) */
          var w = [(fromW[0] + toW[0]) / 2 + nx * offPx / rmap.s,
                   (fromW[1] + toW[1]) / 2 + ny * offPx / rmap.s];
          return { p: RM(w), nx: nx };
        }
        function anchorFor(nx) { return nx > 0.22 ? 'start' : (nx < -0.22 ? 'end' : 'middle'); }

        var rsvg = '<svg viewBox="0 0 420 322" role="img" aria-label="六边形 K 加负 K：三条有向边向量 v1、v3、v2 依次出现在六边形上" style="width:100%;height:auto;display:block;overflow:visible">';
        rsvg += '<defs>' + COLORS.map(function (c, i) {
          return '<marker id="' + uid + '-arr-' + i + '" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" refX="7.4" refY="4.5" orient="auto"><path d="M0,0 L9,4.5 L0,9 Z" fill="' + c + '"/></marker>';
        }).join('') + '</defs>';
        rsvg += '<polygon points="' + ptsStr(HP) + '" fill="' + alpha(P.ink, 0.028) + '" stroke="none"/>';
        /* ghost edges: the other occurrence of each direction */
        GHOSTS.forEach(function (g) {
          var a = RM(H[g.from]), b = RM(H[g.to]);
          rsvg += '<g data-ghost="' + g.dir + '" opacity="0.24"><line x1="' + svgNum(a[0]) + '" y1="' + svgNum(a[1]) + '" x2="' + svgNum(b[0]) + '" y2="' + svgNum(b[1]) + '" stroke="' + COLORS[g.dir] + '" stroke-width="2.2" stroke-linecap="round"/></g>';
        });
        /* traced edges: H4->H5 (v1), H5->H0 (-v3), H0->H1 (v2) */
        STEPS.forEach(function (s, k) {
          var a = RM(H[s.from]), b = RM(H[s.to]);
          var u = unit(a, b);
          var x1 = a[0] + u[0] * 2, y1 = a[1] + u[1] * 2;
          var x2 = b[0] - u[0] * 6, y2 = b[1] - u[1] * 6;
          rsvg += '<g data-trace="' + k + '" opacity="0.4">' +
            '<line data-glow x1="' + svgNum(x1) + '" y1="' + svgNum(y1) + '" x2="' + svgNum(x2) + '" y2="' + svgNum(y2) + '" stroke="' + COLORS[s.dir] + '" stroke-width="14" stroke-linecap="round" opacity="0"/>' +
            '<line data-main x1="' + svgNum(x1) + '" y1="' + svgNum(y1) + '" x2="' + svgNum(x2) + '" y2="' + svgNum(y2) + '" stroke="' + COLORS[s.dir] + '" stroke-width="2.6" stroke-linecap="round" marker-end="url(#' + uid + '-arr-' + s.dir + ')"/>' +
            '</g>';
        });
        /* vertices */
        HP.forEach(function (p) {
          rsvg += '<circle cx="' + svgNum(p[0]) + '" cy="' + svgNum(p[1]) + '" r="2.5" fill="' + alpha(P.ink, 0.42) + '"/>';
        });
        /* centre mark */
        rsvg += '<line x1="' + (rmap.cx - 6) + '" y1="' + rmap.cy + '" x2="' + (rmap.cx + 6) + '" y2="' + rmap.cy + '" stroke="' + alpha(P.ink, 0.36) + '" stroke-width="1"/>';
        rsvg += '<line x1="' + rmap.cx + '" y1="' + (rmap.cy - 6) + '" x2="' + rmap.cx + '" y2="' + (rmap.cy + 6) + '" stroke="' + alpha(P.ink, 0.36) + '" stroke-width="1"/>';
        /* labels (traced) */
        var rserif = 'font-family="' + SERIF.replace(/"/g, "'") + '" font-style="italic"';
        STEPS.forEach(function (s, k) {
          var lp = labelPos(H[s.from], H[s.to], 19);
          rsvg += '<text data-tlabel="' + k + '" x="' + svgNum(lp.p[0]) + '" y="' + svgNum(lp.p[1]) + '" text-anchor="' + anchorFor(lp.nx) + '" dominant-baseline="middle" font-size="15.5" font-weight="600" ' + rserif + ' fill="' + COLORS[s.dir] + '" stroke="' + P.surface + '" stroke-width="3.4" paint-order="stroke" opacity="0.45">' + s.label + '</text>';
        });
        /* labels (ghost) */
        GHOSTS.forEach(function (g) {
          var lp = labelPos(H[g.from], H[g.to], 18);
          rsvg += '<text data-glabel="' + g.dir + '" x="' + svgNum(lp.p[0]) + '" y="' + svgNum(lp.p[1]) + '" text-anchor="' + anchorFor(lp.nx) + '" dominant-baseline="middle" font-size="14" ' + rserif + ' fill="' + COLORS[g.dir] + '" stroke="' + P.surface + '" stroke-width="3" paint-order="stroke" opacity="0.3">' + g.label + '</text>';
        });
        /* hit areas: every edge selects its direction's step */
        GHOSTS.forEach(function (g) {
          var a = RM(H[g.from]), b = RM(H[g.to]);
          rsvg += '<line data-step="' + g.dir + '" x1="' + svgNum(a[0]) + '" y1="' + svgNum(a[1]) + '" x2="' + svgNum(b[0]) + '" y2="' + svgNum(b[1]) + '" stroke="rgba(0,0,0,0)" stroke-width="20" pointer-events="stroke" style="cursor:pointer"/>';
        });
        STEPS.forEach(function (s, k) {
          var a = RM(H[s.from]), b = RM(H[s.to]);
          rsvg += '<line data-step="' + k + '" x1="' + svgNum(a[0]) + '" y1="' + svgNum(a[1]) + '" x2="' + svgNum(b[0]) + '" y2="' + svgNum(b[1]) + '" stroke="rgba(0,0,0,0)" stroke-width="20" pointer-events="stroke" style="cursor:pointer"/>';
        });
        rsvg += '</svg>';
        rightWrap.innerHTML = rsvg;

        var svgL = leftWrap.querySelector('svg');
        var svgR = rightWrap.querySelector('svg');
        var kEdges = Array.prototype.slice.call(svgL.querySelectorAll('[data-kedge]'));
        var traceGs = Array.prototype.slice.call(svgR.querySelectorAll('[data-trace]'));
        var ghostGs = Array.prototype.slice.call(svgR.querySelectorAll('[data-ghost]'));
        var tLabels = Array.prototype.slice.call(svgR.querySelectorAll('[data-tlabel]'));
        var gLabels = Array.prototype.slice.call(svgR.querySelectorAll('[data-glabel]'));

        /* ---------- readout: identity + cumulative bar ---------- */
        var readout = make('div', 'fig-readout');
        var segs = STEPS.map(function (s) {
          return '<div style="flex:' + s.len.toFixed(3) + ' 1 0;background:' + alpha(COLORS[s.dir], 0.20) + ';border-radius:3px;overflow:hidden">' +
            '<div data-fill style="height:100%;width:0%;background:' + COLORS[s.dir] + ';transition:width .3s ease"></div></div>';
        }).join('');
        readout.innerHTML =
          '<div style="display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 14px">' +
            '<span><span class="k">|v₁|+|v₂|+|v₃|</span><span class="v">' + LEN[0].toFixed(3) + ' + ' + LEN[1].toFixed(3) + ' + ' + LEN[2].toFixed(3) + ' = <b>' + PERIM.toFixed(3) + '</b></span></span>' +
            '<span class="hl" style="margin-left:auto">= 周长 = 2δ(K)</span>' +
          '</div>' +
          '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:5px 12px;margin-top:8px">' +
            '<span><span class="k">已累加</span><span class="v"><b data-sum>' + PERIM.toFixed(3) + '</b></span><span style="color:var(--muted);font-size:11px"> / ' + PERIM.toFixed(3) + '</span></span>' +
            '<div data-bar style="display:flex;gap:3px;flex:1 1 200px;min-width:150px;height:8px">' + segs + '</div>' +
            '<span data-state style="font-size:11px;color:var(--muted)">第 3/3 步 · BC，走完</span>' +
          '</div>';
        el.appendChild(readout);
        var sumEl = readout.querySelector('[data-sum]');
        var stateEl = readout.querySelector('[data-state]');
        var segFills = Array.prototype.slice.call(readout.querySelectorAll('[data-fill]'));

        var note = make('div', 'fig-note');
        note.textContent = '每条边向量在六边形上出现两次（vᵢ 与 −vᵢ），三组对边等长；悬停任一条边或上方按钮可跳到对应步骤。';
        el.appendChild(note);

        /* ---------- state & interaction ---------- */
        var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        var active = reduce ? 2 : 0;
        var timer = 0, lockTimer = 0, paused = false, hoverStep = null, hoverSource = null;
        var disposed = false;
        var ro = null;
        var DELAY = [2600, 2600, 3600];

        function updateReadout() {
          var sum = 0;
          for (var k = 0; k <= active; k++) sum += STEPS[k].len;
          sumEl.textContent = sum.toFixed(3);
          for (var j = 0; j < segFills.length; j++) segFills[j].style.width = j <= active ? '100%' : '0%';
          stateEl.textContent = STEPS[active].state;
        }
        function applyState() {
          setChipActive(chips.btns, active);
          kEdges.forEach(function (ln) {
            var k = +ln.getAttribute('data-kedge');
            ln.setAttribute('stroke-width', k === active ? 3.6 : 2.3);
            ln.setAttribute('opacity', k === active ? 1 : 0.58);
          });
          traceGs.forEach(function (g) {
            var k = +g.getAttribute('data-trace');
            g.setAttribute('opacity', k === active ? 1 : (k < active ? 0.92 : 0.4));
            var main = g.querySelector('[data-main]');
            var glow = g.querySelector('[data-glow]');
            if (main) main.setAttribute('stroke-width', k === active ? 4.4 : (k < active ? 3.0 : 2.4));
            if (glow) glow.setAttribute('opacity', k === active ? 1 : 0);
          });
          tLabels.forEach(function (t) {
            var k = +t.getAttribute('data-tlabel');
            t.setAttribute('opacity', k === active ? 1 : (k < active ? 0.86 : 0.45));
          });
          ghostGs.forEach(function (g) {
            var d = +g.getAttribute('data-ghost');
            g.setAttribute('opacity', d === active ? 0.62 : 0.24);
          });
          gLabels.forEach(function (t) {
            var d = +t.getAttribute('data-glabel');
            t.setAttribute('opacity', d === active ? 0.85 : 0.3);
          });
          updateReadout();
        }
        function setActive(i) { active = i; applyState(); }
        function scheduleNext() {
          if (timer) clearTimeout(timer);
          timer = 0;
          if (paused || reduce || disposed) return;
          timer = setTimeout(function () {
            timer = 0;
            if (paused || reduce || disposed) return;
            setActive((active + 1) % 3);
            scheduleNext();
          }, DELAY[active]);
        }
        function enterStep(i, pt, src) {
          if (pt === 'touch') return;
          if (hoverStep === i && hoverSource === src) return;
          hoverStep = i; hoverSource = src;
          paused = true;
          if (timer) { clearTimeout(timer); timer = 0; }
          if (lockTimer) { clearTimeout(lockTimer); lockTimer = 0; }
          if (active !== i) setActive(i); else updateReadout();
        }
        function leaveStep(i, src) {
          if (hoverStep !== i || hoverSource !== src) return;
          hoverStep = null; hoverSource = null;
          if (lockTimer) { clearTimeout(lockTimer); lockTimer = 0; }
          paused = false;
          scheduleNext();
        }
        function tapStep(i) {
          paused = true;
          if (timer) { clearTimeout(timer); timer = 0; }
          if (lockTimer) { clearTimeout(lockTimer); lockTimer = 0; }
          if (active !== i) setActive(i); else updateReadout();
          lockTimer = setTimeout(function () {
            lockTimer = 0;
            if (hoverStep == null && !disposed) { paused = false; scheduleNext(); }
          }, 4500);
        }

        chips.btns.forEach(function (b, i) {
          b.addEventListener('pointerenter', function (ev) { enterStep(i, ev.pointerType, 'chip'); });
          b.addEventListener('pointerleave', function () { leaveStep(i, 'chip'); });
          b.addEventListener('click', function () { tapStep(i); });
          b.addEventListener('focus', function () {
            if (b.matches && b.matches(':focus-visible')) enterStep(i, 'focus', 'chip');
          });
          b.addEventListener('blur', function () { leaveStep(i, 'chip'); });
        });

        function stepOf(target) {
          var t = target;
          while (t && t !== row) {
            if (t.getAttribute && t.getAttribute('data-step') != null) return +t.getAttribute('data-step');
            t = t.parentNode;
          }
          return -1;
        }
        row.addEventListener('pointerover', function (ev) {
          var k = stepOf(ev.target);
          if (k >= 0) enterStep(k, ev.pointerType, 'row');
        });
        row.addEventListener('pointerout', function (ev) {
          var k = stepOf(ev.target);
          if (k < 0) return;
          if (stepOf(ev.relatedTarget) === k) return;
          leaveStep(k, 'row');
        });
        row.addEventListener('pointerdown', function (ev) {
          var k = stepOf(ev.target);
          if (k >= 0) tapStep(k);
        });
        row.addEventListener('pointerleave', function () {
          if (hoverStep != null && hoverSource === 'row') {
            hoverStep = null; hoverSource = null;
            if (lockTimer) { clearTimeout(lockTimer); lockTimer = 0; }
            paused = false;
            scheduleNext();
          }
        });

        /* ---------- responsive column layout ---------- */
        var lastNarrow = null;
        function applyNarrow() {
          var n = (el.clientWidth || 680) < 560;
          if (n === lastNarrow) return;
          lastNarrow = n;
          if (n) {
            row.style.gap = '2px 10px';
            leftWrap.style.flex = '0 1 198px';
            leftWrap.style.maxWidth = '210px';
            rightWrap.style.flex = '1 1 280px';
            rightWrap.style.maxWidth = '100%';
          } else {
            row.style.gap = '8px 22px';
            leftWrap.style.flex = '0 1 224px';
            leftWrap.style.maxWidth = '240px';
            rightWrap.style.flex = '1 1 330px';
            rightWrap.style.maxWidth = '400px';
          }
        }
        if (typeof ResizeObserver !== 'undefined') {
          ro = new ResizeObserver(function () { if (!disposed) applyNarrow(); });
          ro.observe(el);
        }
        applyNarrow();
        applyState();
        scheduleNext();

        registerInstance(el, function () {
          disposed = true;
          if (timer) clearTimeout(timer);
          if (lockTimer) clearTimeout(lockTimer);
          if (ro) { try { ro.disconnect(); } catch (e) { /* ignore */ } }
        }, function () { applyNarrow(); });
      }
    };
  })();

  /* expose the optional resize hook used by app.js */
  ['ch5-gap', 'ch6-entropy', 'ch6-minkowski', 'ch7-simplex', 'ch7-ellipse'].forEach(function (k) {
    if (F[k] && !F[k].resize) F[k].resize = function (mount) { onMountResize(mount); };
  });

})();
