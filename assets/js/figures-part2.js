/* ==========================================================================
 * figures-part2.js — interactive figures for Part II (Chapters 8–13)
 * Arithmetic Tensor Geometry · 中文可视化导读
 *
 * Registers six figures on window.ATG.figures:
 *   ch8-impostor   ch9-budget     ch10-tiling
 *   ch11-transfer  ch12-slicerank ch13-adelic
 *
 * Plain script, no build step, no external network. Uses the page's palette
 * through ctx.palette (falling back to window.ATG.palette() / CSS tokens),
 * Plotly where a chart is wanted, and hand-built HTML/SVG elsewhere.
 * ========================================================================== */
(function () {
  'use strict';

  const ATG = (window.ATG = window.ATG || {});
  const F = ATG.figures || (ATG.figures = {});

  /* Font stacks: Plotly wants a concrete list; CSS gets its own variables. */
  const FONT = "Inter, 'PingFang SC', 'Noto Sans SC', system-ui, sans-serif";

  /* ======================================================================
   * 0. Tiny utilities: colour, numbers, DOM lifecycle
   * ====================================================================== */

  const CLEAN = new WeakMap();   // el -> cleanup fn
  const LIVE = new WeakMap();    // el -> instance ({ resize })

  function runCleanup(el) {
    const fn = CLEAN.get(el);
    if (fn) {
      CLEAN.delete(el);
      try { fn(); } catch (e) { /* keep mounting */ }
    }
  }
  function setCleanup(el, fn) {
    if (fn) CLEAN.set(el, fn); else CLEAN.delete(el);
  }
  function setLive(el, inst) { LIVE.set(el, inst); }

  function parseColor(color) {
    if (typeof color !== 'string') return null;
    const s = color.trim();
    let m = /^#([0-9a-fA-F]{3,8})$/.exec(s);
    if (m) {
      let h = m[1];
      if (h.length === 3 || h.length === 4) h = h.split('').map(function (c) { return c + c; }).join('');
      if (h.length >= 6) return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      return null;
    }
    m = /^rgba?\(([^)]+)\)$/i.exec(s);
    if (m) {
      const p = m[1].split(',').map(function (x) { return parseFloat(x); });
      if (p.length >= 3 && p.every(function (x) { return isFinite(x); })) return p.slice(0, 3);
    }
    return null;
  }
  function rgba(color, a) {
    const c = parseColor(color);
    if (!c) return color;
    return 'rgba(' + c.map(function (v) { return Math.round(v); }).join(',') + ',' + a + ')';
  }
  function mix(c1, c2, t) {
    const a = parseColor(c1), b = parseColor(c2);
    if (!a || !b) return c1;
    return 'rgb(' + a.map(function (v, k) { return Math.round(v + (b[k] - v) * t); }).join(',') + ')';
  }

  /* number formatting -------------------------------------------------- */
  const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function supUnicode(n) {
    return String(n).replace('-', '⁻').replace(/[0-9]/g, function (d) { return SUP_DIGITS[+d]; });
  }
  function supNum(n) { return (n < 0 ? '−' : '') + String(Math.abs(n)); }
  function nowMs() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
  function sciParts(x, sig) {
    sig = sig || 3;
    if (!isFinite(x)) return { m: String(x), e: 0 };
    if (x === 0) return { m: '0', e: 0 };
    const sign = x < 0 ? '−' : '';
    const ax = Math.abs(x);
    let e = Math.floor(Math.log10(ax));
    let m = ax / Math.pow(10, e);
    if (Number(m.toFixed(sig - 1)) >= 10) { m /= 10; e += 1; }
    if (Number(m.toFixed(sig - 1)) < 1) { m *= 10; e -= 1; }
    return { m: sign + m.toFixed(sig - 1), e: e };
  }
  function sciHTML(x, sig) {
    if (x === 0) return '0';
    const p = sciParts(x, sig);
    if (p.e === 0) return p.m;
    return p.m + '×10<sup>' + supNum(p.e) + '</sup>';
  }
  function sciUnicode(x, sig) {
    if (x === 0) return '0';
    const p = sciParts(x, sig);
    if (p.e === 0) return p.m;
    return p.m + '×10' + supUnicode(p.e);
  }
  function pow2HTML(exp) {
    if (exp === 0) return '1';
    return '2<sup>' + (exp < 0 ? '−' : '') + Math.abs(exp) + '</sup>';
  }
  function expSigned(n) {
    if (n === 0) return '0';
    return (n > 0 ? '+' : '−') + Math.abs(n);
  }
  function fmtG(v, sig) {
    if (v === 0) return '0';
    return String(Number(v.toPrecision(sig || 4)));
  }

  /* ======================================================================
   * 1. Palette & CSS variables
   * ====================================================================== */

  function cssToken(name, fb) {
    try {
      const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      return v || fb;
    } catch (e) { return fb; }
  }

  function basePalette() {
    const mode = (document.documentElement && document.documentElement.dataset && document.documentElement.dataset.theme) || 'light';
    const ink = cssToken('--ink', '#211E1A');
    const blue = cssToken('--blue', '#0B78C0');
    const gold = cssToken('--gold', '#AD7609');
    return {
      mode: mode,
      paper: cssToken('--bg', '#FAF7F1'),
      bg: cssToken('--bg', '#FAF7F1'),
      bgSoft: cssToken('--bg-deep', '#F2ECE2'),
      surface: cssToken('--surface', '#FFFDF8'),
      ink: ink,
      inkSoft: cssToken('--ink-soft', '#4B443B'),
      muted: cssToken('--muted', '#786E62'),
      faint: cssToken('--faint', '#A2978A'),
      border: cssToken('--border', '#E6DED1'),
      borderStrong: cssToken('--border-strong', '#CEC3B2'),
      grid: cssToken('--border', '#E6DED1'),
      accent: cssToken('--accent', '#B0512A'),
      accentStrong: cssToken('--accent-strong', '#8F3E1D'),
      accentSoft: cssToken('--accent-soft', '#F7E8DD'),
      blue: blue, gold: gold,
      orchid: cssToken('--orchid', '#9640AB'),
      lime: cssToken('--lime', '#4C8A22'),
      orange: cssToken('--orange', '#CB6519'),
      magenta: cssToken('--magenta', '#C02C7C'),
      red: cssToken('--red', '#BF3B2C'),
      teal: cssToken('--teal', '#1E6D74'),
      series: [blue, cssToken('--orange', '#CB6519'), cssToken('--teal', '#1E6D74'), cssToken('--accent', '#B0512A')]
    };
  }

  function readPalette(ctx) {
    let p = basePalette();
    let given = null;
    if (ctx && ctx.palette && typeof ctx.palette === 'object') given = ctx.palette;
    else if (typeof ATG.palette === 'function') {
      try { given = ATG.palette(); } catch (e) { given = null; }
    }
    if (given) {
      Object.keys(given).forEach(function (k) {
        if (given[k] !== undefined && given[k] !== null) p[k] = given[k];
      });
    }
    if (!p.bg && p.paper) p.bg = p.paper;
    if (!p.paper && p.bg) p.paper = p.bg;
    if (!p.inkSoft) p.inkSoft = mix(p.ink, p.bg, 0.3);
    if (!p.bgSoft) p.bgSoft = p.surface;
    if (!p.grid) p.grid = p.border;
    if (!p.borderStrong) p.borderStrong = p.border;
    if (!p.series || !Array.isArray(p.series) || !p.series.length) {
      p.series = [p.blue, p.orange, p.teal, p.accent, p.orchid, p.gold, p.magenta, p.lime];
    }
    return p;
  }

  /* Mirror the palette into --f2-* variables on the figure root so that all
     hand-written CSS/SVG adapts on every remount (theme switches). */
  function applyVars(root, P) {
    const s = root.style;
    const put = function (k, v) { s.setProperty('--f2-' + k, v); };
    put('ink', P.ink);
    put('ink-soft', P.inkSoft);
    put('muted', P.muted);
    put('faint', P.faint || P.muted);
    put('paper', P.paper);
    put('bg', P.bg);
    put('bg-soft', P.bgSoft);
    put('surface', P.surface);
    put('border', P.border);
    put('border-strong', P.borderStrong || P.border);
    put('grid', P.grid);
    put('accent', P.accent);
    put('accent-ink', P.accentStrong || mix(P.accent, P.ink, 0.28));
    put('accent-soft', P.accentSoft || rgba(P.accent, 0.12));
    put('accent-line', rgba(P.accent, 0.38));

    put('blue', P.blue);
    put('blue-ink', mix(P.blue, P.ink, 0.16));
    put('blue-soft', rgba(P.blue, 0.11));
    put('blue-line', rgba(P.blue, 0.38));
    put('gold', P.gold);
    put('gold-ink', mix(P.gold, P.ink, 0.36));
    put('gold-soft', rgba(P.gold, 0.13));
    put('gold-line', rgba(P.gold, 0.46));
    put('red', P.red);
    put('red-ink', mix(P.red, P.ink, 0.2));
    put('red-soft', rgba(P.red, 0.085));
    put('red-line', rgba(P.red, 0.34));
    put('orange', P.orange);
    put('orange-ink', mix(P.orange, P.ink, 0.22));
    put('orange-soft', rgba(P.orange, 0.1));
    put('teal', P.teal);
    put('teal-ink', mix(P.teal, P.ink, 0.22));
    put('teal-soft', rgba(P.teal, 0.1));
    put('teal-line', rgba(P.teal, 0.38));
    put('orchid', P.orchid);
    put('orchid-ink', mix(P.orchid, P.ink, 0.16));
    put('magenta', P.magenta);
    put('lime', P.lime);

    /* special fills */
    put('w-fill', rgba(P.gold, 0.16));
    put('w-stroke', rgba(P.gold, 0.56));
    put('s-fill', rgba(P.blue, 0.13));
    put('s-stroke', rgba(P.blue, 0.5));
    put('z1-fill', P.ink);
    put('z1-stroke', P.ink);
    put('z1-text', P.paper);
    put('z1-ord', rgba(P.paper, 0.62));
    put('z0-fill', rgba(P.ink, 0.035));
    put('z0-stroke', rgba(P.ink, 0.18));
    put('z0-text', P.inkSoft);
    put('z0-ord', rgba(P.ink, 0.42));
  }

  /* ======================================================================
   * 2. Shared stylesheet (injected once; strictly scoped under .f2)
   * ====================================================================== */

  const STYLE_ID = 'atg-figures-part2-style';
  const CSS_TEXT = `
/* ---------- shared ---------- */
.f2, .f2 *, .f2 *::before, .f2 *::after { box-sizing: border-box; }
.f2 {
  --f2-sans: "Inter", "SF Pro Text", -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif;
  --f2-serif: "Iowan Old Style", "Palatino Linotype", "Book Antiqua", "Songti SC", Georgia, "Times New Roman", serif;
  --f2-mono: "JetBrains Mono", "SF Mono", "Menlo", "Cascadia Code", "Consolas", monospace;
  position: relative;
  color: var(--f2-ink);
  font-family: var(--f2-sans);
  font-size: 12.5px;
  line-height: 1.55;
  font-variant-numeric: tabular-nums;
  -webkit-font-smoothing: antialiased;
  text-rendering: optimizeLegibility;
}
.f2 button { font-family: inherit; }
.f2 sub, .f2 sup { font-size: .72em; line-height: 0; }
.f2 .f2-math { font-family: var(--f2-serif); font-size: 1.1em; line-height: 1.4; }
.f2 .f2-math i, .f2 i { font-style: italic; }
.f2-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 14px; margin-bottom: 9px; }
.f2-kicker { display: flex; align-items: center; gap: 7px; font-size: 10px; font-weight: 650; letter-spacing: .115em; color: var(--f2-muted); line-height: 1.5; }
.f2-kicker::before { content: ""; display: block; flex: none; width: 13px; height: 2px; border-radius: 2px; background: var(--f2-accent); }
.f2-top-right { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; }
.f2 .chips { margin: 0; gap: 5px; align-items: center; }
.f2 .chips-label { font-size: 9.5px; letter-spacing: .03em; color: var(--f2-muted); margin-right: 1px; text-transform: none; }
.f2 .chip { padding: 2px 8px 3px; font-size: 11px; line-height: 1.45; border-color: var(--f2-border); color: var(--f2-ink-soft); background: transparent; }
.f2 .chip:hover { border-color: var(--f2-accent); color: var(--f2-accent-ink); }
.f2 .chip.is-active { border-color: var(--f2-accent); color: var(--f2-accent-ink); background: var(--f2-accent-soft); }
.f2-mut { color: var(--f2-muted); }
.f2-note { margin-top: 6px; font-size: 11px; line-height: 1.65; color: var(--f2-muted); }
.f2-note b, .f2-note strong { color: var(--f2-ink-soft); font-weight: 600; }
.f2 .fig-readout { margin-top: 9px; padding: 9px 11px; border: 1px solid var(--f2-border); border-radius: 10px; background: var(--f2-bg); color: var(--f2-ink-soft); font-family: var(--f2-sans); font-size: 12px; line-height: 1.6; }
.f2 .fig-readout b, .f2 .fig-readout strong { color: var(--f2-ink); font-weight: 650; }

/* ---------- ch8 · impostor ---------- */
.f2-imp .f2-kicker::before { background: var(--f2-gold); }
.f2-imp-body { display: grid; grid-template-columns: minmax(0, 1.06fr) minmax(0, .94fr); gap: 14px 18px; align-items: start; }
.f2-imp.f2-stack .f2-imp-body { grid-template-columns: minmax(0, 1fr); gap: 11px; }
.f2-imp-matwrap { min-width: 0; container-type: inline-size; }
.f2-mrow { display: grid; grid-template-columns: 17px repeat(7, minmax(0, 1fr)); gap: 4px; margin-bottom: 4px; align-items: stretch; }
.f2-mrow:last-child { margin-bottom: 0; }
.f2-mhead { margin-bottom: 3px; }
.f2-mtick { display: flex; align-items: center; justify-content: center; font-family: var(--f2-mono); font-size: 9px; line-height: 1; color: var(--f2-muted); }
.f2-mhead .f2-mtick { align-items: flex-end; padding-bottom: 1px; }
.f2-mtick-corner { font-size: 8px; letter-spacing: -.06em; }
.f2-cell { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; aspect-ratio: 1 / 1; width: 100%; min-width: 0; margin: 0; padding: 0; border: 0; border-radius: 8px; overflow: hidden; cursor: pointer; font-family: var(--f2-mono); font-variant-numeric: tabular-nums; -webkit-tap-highlight-color: transparent; transition: background-color .22s ease, color .22s ease, box-shadow .16s ease; }
.f2-cell:focus-visible { outline: none; }
.f2-cell:hover { z-index: 1; }
.f2-cell-e { font-size: 13px; font-size: clamp(11px, 4.15cqw, 16px); font-weight: 650; line-height: 1.05; letter-spacing: -.03em; }
.f2-cell-v { font-size: 9px; font-size: clamp(7.5px, 2.6cqw, 10px); line-height: 1.1; letter-spacing: -.02em; white-space: nowrap; opacity: .84; }
.f2-cell-v sup { font-size: .78em; }
.f2-cell.is-diag { background-color: var(--f2-ink); color: var(--f2-paper); }
.f2-cell.is-diag .f2-cell-v { opacity: .68; }
.f2-cell.is-g { color: var(--f2-gold-ink); }
.f2-cell.is-l { color: var(--f2-blue-ink); }
.f2-cell.is-sel { z-index: 2; box-shadow: 0 0 0 1.6px var(--f2-surface), 0 0 0 3.4px var(--f2-ink); }
.f2-cell.is-diag.is-sel, .f2-cell.is-g.is-sel { box-shadow: 0 0 0 1.6px var(--f2-surface), 0 0 0 3.4px var(--f2-gold); }
.f2-cell.is-l.is-sel { box-shadow: 0 0 0 1.6px var(--f2-surface), 0 0 0 3.4px var(--f2-blue); }
.f2-imp-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; margin-top: 9px; font-size: 10.5px; line-height: 1.5; color: var(--f2-muted); }
.f2-leg { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.f2-swatch { display: inline-block; flex: none; width: 9px; height: 9px; border-radius: 3px; }
.f2 .f2-imp-ledger { display: flex; flex-direction: column; min-width: 0; margin-top: 0; }
.f2-imp-sel { min-height: 78px; padding-bottom: 5px; margin-bottom: 2px; border-bottom: 1px solid var(--f2-border); }
.f2-sel-head { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 7px; margin-bottom: 4px; }
.f2-sel-tag { padding: 1.5px 6px 2px; border-radius: 5px; font-size: 9.5px; font-weight: 650; letter-spacing: .05em; line-height: 1.35; white-space: nowrap; }
.f2-sel-tag.is-diag { background: var(--f2-bg-soft); color: var(--f2-ink); }
.f2-sel-tag.is-g { background: var(--f2-gold-soft); color: var(--f2-gold-ink); }
.f2-sel-tag.is-l { background: var(--f2-blue-soft); color: var(--f2-blue-ink); }
.f2-imp-pos { margin-left: auto; font-family: var(--f2-mono); font-size: 10.5px; color: var(--f2-muted); }
.f2-imp-val { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px; font-family: var(--f2-mono); font-size: 15px; font-weight: 650; line-height: 1.4; color: var(--f2-ink); }
.f2-imp-approx { font-family: var(--f2-mono); font-size: 11.5px; font-weight: 500; color: var(--f2-muted); }
.f2-imp-desc { min-height: 2.5em; margin-top: 2px; font-size: 11.5px; line-height: 1.62; color: var(--f2-ink-soft); }
.f2-imp-stats { display: flex; flex-direction: column; }
.f2-imp-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; padding: 2.6px 0; border-bottom: 1px dashed var(--f2-border); font-size: 11px; line-height: 1.5; }
.f2-imp-row:last-child { border-bottom: 0; }
.f2-imp-k { color: var(--f2-muted); }
.f2-imp-v { font-family: var(--f2-mono); font-size: 11px; font-weight: 600; color: var(--f2-ink); white-space: nowrap; }
.f2-imp-v.is-accent { color: var(--f2-accent-ink); }
.f2-imp-v small { margin-left: 4px; font-family: var(--f2-sans); font-size: 10px; font-weight: 400; color: var(--f2-muted); }
.f2-imp-spark { margin-top: 6px; padding-top: 6px; border-top: 1px solid var(--f2-border); }
.f2-imp-spark-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 8px; margin-bottom: 1px; font-size: 10px; line-height: 1.5; color: var(--f2-muted); }
.f2-imp-spark-head b { font-family: var(--f2-mono); font-size: 10.5px; font-weight: 650; color: var(--f2-accent-ink); }
.f2-imp-note { margin-top: 4px; padding-top: 5px; border-top: 1px dashed var(--f2-border); }
.f2-spark { display: block; width: 100%; height: auto; overflow: visible; }
.f2-spark text { font-family: var(--f2-mono); font-size: 8.5px; fill: var(--f2-muted); }
.f2-spark .sp-lab { font-family: var(--f2-sans); font-size: 9px; fill: var(--f2-muted); }
.f2-spark .sp-val { font-family: var(--f2-mono); font-size: 9px; font-weight: 650; fill: var(--f2-accent-ink); }
.f2-spark .sp-line { fill: none; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
.f2-spark .sp-err { stroke: var(--f2-accent); }
.f2-spark .sp-ratio { stroke: var(--f2-gold); }
.f2-spark .sp-dot { fill: var(--f2-surface); stroke-width: 1.4; }
.f2-spark .sp-dot.err { stroke: var(--f2-accent); }
.f2-spark .sp-dot.ratio { stroke: var(--f2-gold); }
.f2-spark .sp-dot.is-on.err { fill: var(--f2-accent); }
.f2-spark .sp-dot.is-on.ratio { fill: var(--f2-gold); }
.f2-spark .sp-cursor { stroke: var(--f2-accent); stroke-width: 1; stroke-dasharray: 2.5 3; opacity: .48; }

/* ---------- ch9 · budget ---------- */
.f2-bud-chart { width: 100%; min-height: 220px; }
.f2-bud-formula { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 5px; font-family: var(--f2-mono); font-size: 10px; line-height: 1.65; color: var(--f2-muted); }
.f2-bud-formula b { color: var(--f2-ink-soft); font-weight: 600; }
.f2 .f2-bud-readout { display: flex; flex-direction: column; gap: 1px; padding: 7px 11px 8px; }
.f2-bud-stats { row-gap: 2px; }
.f2-bud-stats { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 20px; }
.f2-bstat { display: flex; flex-direction: column; min-width: 58px; }
.f2-bstat-k { font-size: 9.5px; letter-spacing: .05em; line-height: 1.45; color: var(--f2-muted); white-space: nowrap; }
.f2-bstat-v { font-family: var(--f2-mono); font-size: 14px; font-weight: 600; line-height: 1.4; color: var(--f2-ink); white-space: nowrap; }
.f2-bstat-v.is-accent { color: var(--f2-accent-ink); }
.f2-bud-verdict { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 7px; margin-top: 4px; padding-top: 5px; border-top: 1px dashed var(--f2-border); font-size: 12px; line-height: 1.6; color: var(--f2-ink-soft); }
.f2-vdot { display: inline-block; flex: none; width: 7px; height: 7px; border-radius: 50%; transform: translateY(-1px); }
.f2-bud-verdict.is-ok .f2-vdot { background: var(--f2-teal); }
.f2-bud-verdict.is-ok b { color: var(--f2-teal-ink); }
.f2-bud-verdict.is-no .f2-vdot { background: var(--f2-orange); }
.f2-bud-verdict.is-no b { color: var(--f2-orange-ink); }
.f2-bud-verdict .f2-v-sub { color: var(--f2-muted); }

/* ---------- ch12/13 narrow readout tweaks ---------- */
.f2.f2-narrow .f2-ad-readout { min-height: 102px; }
.f2.f2-narrow .f2-sr-ds { margin-left: 0; }

/* ---------- ch10 · tiling ---------- */
.f2-tiling .f2-kicker::before { background: var(--f2-gold); }
.f2-til-body { display: grid; grid-template-columns: minmax(0, 1.16fr) minmax(0, .86fr); gap: 10px 20px; align-items: start; }
.f2-tiling.f2-narrow .f2-til-body { grid-template-columns: minmax(0, 1fr); gap: 9px; }
.f2-til-boardwrap { min-width: 0; }
.f2-til-boardcap { display: flex; flex-wrap: wrap; justify-content: center; gap: 1px 14px; margin-bottom: 1px; font-size: 10px; line-height: 1.55; color: var(--f2-muted); }
.f2-til-boardcap b { color: var(--f2-ink-soft); font-weight: 600; }
.f2-til-board { width: 100%; line-height: 0; }
.f2-til-board svg { display: block; width: 100%; height: auto; overflow: visible; -webkit-user-select: none; user-select: none; }
.f2-tg-tiles .f2-tile { cursor: pointer; outline: none; -webkit-tap-highlight-color: transparent; }
.f2-tg-tiles .f2-tile rect { transition: stroke .15s ease, stroke-width .15s ease, fill .15s ease; }
.f2-tg-tiles .f2-tile text { pointer-events: none; }
.f2-tg-tiles .f2-tile-w rect { fill: var(--f2-w-fill); stroke: var(--f2-w-stroke); stroke-width: 1.15; }
.f2-tg-tiles .f2-tile-w .f2-tile-bit, .f2-tg-tiles .f2-tile-w .f2-tile-sub { fill: var(--f2-gold-ink); }
.f2-tg-tiles .f2-tile-s rect { fill: var(--f2-s-fill); stroke: var(--f2-s-stroke); stroke-width: 1.15; }
.f2-tg-tiles .f2-tile-s .f2-tile-bit, .f2-tg-tiles .f2-tile-s .f2-tile-sub { fill: var(--f2-blue-ink); }
.f2-tg-tiles .f2-tile-z.z1 rect { fill: var(--f2-z1-fill); stroke: var(--f2-z1-stroke); stroke-width: 1.1; }
.f2-tg-tiles .f2-tile-z.z1 .f2-tile-z-val { fill: var(--f2-z1-text); }
.f2-tg-tiles .f2-tile-z.z1 .f2-tile-ord { fill: var(--f2-z1-ord); }
.f2-tg-tiles .f2-tile-z.z0 rect { fill: var(--f2-z0-fill); stroke: var(--f2-z0-stroke); stroke-width: 1; }
.f2-tg-tiles .f2-tile-z.z0 .f2-tile-z-val { fill: var(--f2-z0-text); }
.f2-tg-tiles .f2-tile-z.z0 .f2-tile-ord { fill: var(--f2-z0-ord); }
.f2-tg-tiles .f2-tile .f2-tile-bit, .f2-tg-tiles .f2-tile .f2-tile-z-val { font-family: var(--f2-mono); font-weight: 650; }
.f2-tg-tiles .f2-tile .f2-tile-sub, .f2-tg-tiles .f2-tile .f2-tile-ord { font-family: var(--f2-mono); font-weight: 500; }
.f2-tg-tiles .f2-tile.hl-self rect { stroke: var(--f2-accent); stroke-width: 3; }
.f2-tg-tiles .f2-tile.hl-u rect { stroke: var(--f2-gold); stroke-width: 3; }
.f2-tg-tiles .f2-tile.hl-v rect { stroke: var(--f2-blue); stroke-width: 3; }
.f2-tg-tiles .f2-tile.hl-out rect { stroke: var(--f2-accent); stroke-width: 2.4; stroke-dasharray: 3.6 2.6; }
.f2-tg-tiles .f2-tile.is-hover rect { stroke: var(--f2-ink); stroke-width: 2.8; }
.f2-tg-tiles .f2-tile:focus-visible rect { stroke: var(--f2-accent); stroke-width: 2.8; }
.f2-tg-arrows, .f2-tg-badges { pointer-events: none; }
.f2-tg-arrows line { fill: none; stroke-width: 1.8; stroke-linecap: round; }
.f2-tg-arrows .ar-u line { stroke: var(--f2-gold); }
.f2-tg-arrows .ar-u polygon { fill: var(--f2-gold); }
.f2-tg-arrows .ar-v line { stroke: var(--f2-blue); }
.f2-tg-arrows .ar-v polygon { fill: var(--f2-blue); }
.f2-tg-arrows .ar-z line { stroke: var(--f2-accent); }
.f2-tg-arrows .ar-z polygon { fill: var(--f2-accent); }
.f2-tg-badges text { font-family: var(--f2-mono); font-size: 9.5px; font-weight: 700; text-anchor: middle; dominant-baseline: central; }
.f2-tg-badges .bd-u circle { fill: var(--f2-gold); }
.f2-tg-badges .bd-v circle { fill: var(--f2-blue); }
.f2-tg-badges .bd-z circle { fill: var(--f2-accent); }
.f2-tg-badges .bd-u text, .f2-tg-badges .bd-v text, .f2-tg-badges .bd-z text { fill: var(--f2-paper); }
.f2-til-side { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.f2-til-readout { margin-top: 0; min-height: 132px; }
.f2-tiling.f2-narrow .f2-til-readout { min-height: 132px; }
.f2-tr-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 3px 8px; margin-bottom: 4px; }
.f2-tr-tag { padding: 1.5px 7px 2px; border-radius: 5px; background: var(--f2-bg-soft); color: var(--f2-ink); font-size: 10px; font-weight: 650; letter-spacing: .04em; line-height: 1.4; white-space: nowrap; }
.f2-tr-tag.is-w { background: var(--f2-gold-soft); color: var(--f2-gold-ink); }
.f2-tr-tag.is-s { background: var(--f2-blue-soft); color: var(--f2-blue-ink); }
.f2-tr-ord { font-family: var(--f2-mono); font-size: 10px; letter-spacing: .01em; color: var(--f2-muted); white-space: nowrap; }
.f2-tr-eq { margin-bottom: 2px; font-family: var(--f2-mono); font-size: 13px; line-height: 1.65; color: var(--f2-ink); }
.f2-tr-eq .mod { font-size: 11px; font-weight: 500; color: var(--f2-muted); }
.f2-tr-eq b.hl { color: var(--f2-accent-ink); font-weight: 700; }
.f2-tr-kv { font-size: 11.5px; line-height: 1.72; color: var(--f2-ink-soft); }
.f2-tr-kv .f2-c-u { font-family: var(--f2-mono); font-weight: 650; color: var(--f2-gold-ink); }
.f2-tr-kv .f2-c-v { font-family: var(--f2-mono); font-weight: 650; color: var(--f2-blue-ink); }
.f2-tr-kv .f2-c-z { font-family: var(--f2-mono); font-weight: 650; color: var(--f2-accent-ink); }
.f2-tr-kv .f2-kv-mut { color: var(--f2-muted); }
.f2-tr-kv .f2-kv-sep { margin: 0 5px; color: var(--f2-border-strong); }
.f2-til-stats { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid var(--f2-border); border-bottom: 1px solid var(--f2-border); }
.f2-tstat { padding: 6px 0 6px 9px; border-left: 1px solid var(--f2-border); min-width: 0; }
.f2-tiling.f2-narrow .f2-tstat { padding-left: 7px; }
.f2-tiling.f2-narrow .f2-tstat-v { font-size: 12.6px; }
.f2-tiling.f2-narrow .f2-tstat-k { font-size: 9px; }
.f2-tstat:first-child { padding-left: 0; border-left: 0; }
.f2-tstat-k { display: block; font-size: 9.5px; line-height: 1.45; letter-spacing: .04em; color: var(--f2-muted); white-space: nowrap; }
.f2-tstat-v { display: block; font-family: var(--f2-mono); font-size: 14px; font-weight: 650; line-height: 1.5; color: var(--f2-ink); white-space: nowrap; }
.f2-tstat-v .u { color: var(--f2-gold-ink); }
.f2-tstat-v .v { color: var(--f2-blue-ink); }
.f2-tstat-v.is-ratio { color: var(--f2-accent-ink); }
.f2-til-sub { margin-top: 7px; font-size: 10.5px; line-height: 1.65; color: var(--f2-muted); }
.f2-til-sub b { color: var(--f2-ink-soft); font-weight: 600; }
.f2-til-sub .f2-arr { font-family: var(--f2-mono); font-size: 10px; color: var(--f2-ink-soft); letter-spacing: -.02em; }
.f2-dirty { color: var(--f2-accent-ink); font-weight: 650; margin-left: 2px; }
.f2-til-legend { display: flex; flex-wrap: wrap; gap: 3px 11px; font-size: 10px; line-height: 1.6; color: var(--f2-muted); }
.f2-til-legend .f2-sw { display: inline-block; width: 10px; height: 10px; margin-right: 4px; border-radius: 3px; vertical-align: -1px; }
.f2-til-hint { margin-top: -3px; font-size: 10px; line-height: 1.6; color: var(--f2-muted); }
.f2-reset { appearance: none; -webkit-appearance: none; padding: 2px 8px 3px; border: 1px solid var(--f2-border); border-radius: 999px; background: transparent; color: var(--f2-muted); font-size: 10px; line-height: 1.45; cursor: pointer; white-space: nowrap; transition: border-color .15s, color .15s; }
.f2-reset:hover { border-color: var(--f2-accent); color: var(--f2-accent-ink); }
.f2-reset.is-dirty { border-color: var(--f2-accent); color: var(--f2-accent-ink); }

/* ---------- ch11 · transfer ---------- */
.f2-transfer .f2-kicker::before { background: var(--f2-red); }
.f2-hint { font-size: 10px; line-height: 1.5; color: var(--f2-muted); white-space: nowrap; }
.f2-transfer.f2-narrow .f2-hint { display: none; }
.f2-tr-embeds { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px 12px; }
.f2-transfer.f2-narrow .f2-tr-embeds { grid-template-columns: minmax(0, 1fr); gap: 8px; }
.f2-tr-embed { position: relative; min-width: 0; padding: 8px 11px 8px; border: 1px solid var(--f2-border); border-radius: 11px; background: var(--f2-bg); cursor: pointer; outline: none; transition: opacity .2s ease, box-shadow .18s ease, border-color .18s ease; }
.f2-tr-embed::after { content: ""; position: absolute; left: 50%; bottom: -11px; width: 1px; height: 10px; background: var(--f2-border); }
.f2-tr-plus { --c: var(--f2-blue); --c-ink: var(--f2-blue-ink); --c-soft: var(--f2-blue-soft); --c-line: var(--f2-blue-line); border-top: 2px solid var(--f2-blue); }
.f2-tr-minus { --c: var(--f2-red); --c-ink: var(--f2-red-ink); --c-soft: var(--f2-red-soft); --c-line: var(--f2-red-line); border-top: 2px solid var(--f2-red); }
.f2-tr-embed-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 2px; }
.f2-tr-embed-k { font-size: 9.5px; font-weight: 700; letter-spacing: .07em; color: var(--c-ink); white-space: nowrap; }
.f2-tr-embed-side { font-size: 9.5px; letter-spacing: .02em; color: var(--f2-muted); white-space: nowrap; }
.f2-tr-formula { margin: 1px 0 4px; font-family: var(--f2-serif); font-size: 17px; line-height: 1.35; color: var(--f2-ink); white-space: nowrap; }
.f2-tr-embed-target { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 7px; margin-bottom: 4px; font-size: 10.5px; line-height: 1.55; color: var(--f2-ink-soft); }
.f2-pill { display: inline-block; padding: 0 6px 1px; border: 1px solid var(--c-line); border-radius: 5px; background: var(--c-soft); color: var(--c-ink); font-family: var(--f2-serif); font-size: 13px; line-height: 1.4; white-space: nowrap; }
.f2-tr-embed-err { display: flex; flex-wrap: wrap; align-items: baseline; gap: 1px 5px; padding-top: 4px; border-top: 1px dashed var(--f2-border); font-family: var(--f2-serif); font-size: 12.5px; line-height: 1.5; color: var(--f2-ink-soft); }
.f2-tr-embed-err .err-k { font-family: var(--f2-sans); font-size: 8.5px; font-weight: 650; letter-spacing: .07em; color: var(--f2-muted); }
.f2-tr-embed-err .err-l { color: var(--f2-blue-ink); font-weight: 600; }
.f2-tr-band { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; margin-top: 17px; padding: 6px 11px 7px; border: 1px dashed var(--f2-gold-line); border-radius: 10px; background: var(--f2-gold-soft); cursor: pointer; outline: none; transition: opacity .2s ease, box-shadow .18s ease, border-color .18s ease; }
.f2-tr-band-k { padding: 1px 6px 2px; border: 1px solid var(--f2-gold-line); border-radius: 5px; background: var(--f2-surface); color: var(--f2-gold-ink); font-size: 9px; font-weight: 700; letter-spacing: .08em; line-height: 1.4; white-space: nowrap; }
.f2-tr-band-f { font-family: var(--f2-serif); font-size: 15.5px; line-height: 1.45; color: var(--f2-ink); white-space: nowrap; }
.f2-tr-band-note { font-size: 10px; line-height: 1.5; color: var(--f2-gold-ink); }
.f2-tr-down { display: flex; align-items: center; justify-content: center; height: 17px; margin: 0 0 1px; color: var(--f2-muted); }
.f2-tr-down svg { display: block; overflow: visible; }
.f2-tr-eqrow { display: grid; grid-template-columns: auto minmax(0, 1.06fr) auto minmax(0, 1.06fr) auto minmax(0, 1.62fr); gap: 6px; align-items: stretch; }
.f2-tr-lhs { align-self: center; padding-right: 1px; font-family: var(--f2-serif); font-size: 16px; line-height: 1.3; color: var(--f2-ink); white-space: nowrap; }
.f2-tr-op { align-self: center; padding: 0 1px; font-family: var(--f2-serif); font-size: 17px; color: var(--f2-muted); }
.f2-blk { --c: var(--f2-ink); --c-ink: var(--f2-ink); --c-soft: var(--f2-bg-soft); --c-line: var(--f2-border); min-width: 0; padding: 6px 9px 6px; border: 1px solid var(--c-line); border-left: 3px solid var(--c); border-radius: 9px; background: var(--c-soft); cursor: pointer; outline: none; transition: opacity .2s ease, box-shadow .18s ease, border-color .18s ease; }
.f2-blk-z { --c: var(--f2-red); --c-ink: var(--f2-red-ink); --c-soft: var(--f2-red-soft); --c-line: var(--f2-red-line); }
.f2-blk-gold { --c: var(--f2-gold); --c-ink: var(--f2-gold-ink); --c-soft: var(--f2-gold-soft); --c-line: var(--f2-gold-line); }
.f2-blk-l { --c: var(--f2-blue); --c-ink: var(--f2-blue-ink); --c-soft: var(--f2-blue-soft); --c-line: var(--f2-blue-line); }
.f2-blk-head { display: flex; align-items: baseline; gap: 6px; margin-bottom: 1px; }
.f2-blk-k { font-family: var(--f2-serif); font-size: 18px; font-style: italic; font-weight: 700; line-height: 1.1; color: var(--c-ink); }
.f2-blk-role { font-size: 9.5px; letter-spacing: .03em; color: var(--f2-muted); }
.f2-blk-f { font-family: var(--f2-serif); font-size: 14px; line-height: 1.45; color: var(--f2-ink); overflow-wrap: anywhere; }
.f2-blk-f2 { font-size: 12.2px; line-height: 1.5; }
.f2-blk-tag { display: inline-block; margin-top: 4px; padding: 1px 6px 2px; border-radius: 5px; background: var(--c-soft); color: var(--c-ink); font-size: 10px; font-weight: 650; letter-spacing: .02em; line-height: 1.45; white-space: nowrap; }
.f2-tr-embed.is-hl { border-color: var(--c); box-shadow: 0 0 0 2px var(--c); }
.f2-tr-band.is-hl { border-color: var(--f2-gold); box-shadow: 0 0 0 2px var(--f2-gold); }
.f2-blk.is-hl { border-color: var(--c); box-shadow: 0 0 0 2px var(--c); }
.f2-transfer.is-focusing .f2-tr-embed:not(.is-hl),
.f2-transfer.is-focusing .f2-tr-band:not(.is-hl),
.f2-transfer.is-focusing .f2-blk:not(.is-hl) { opacity: .42; }
.f2-transfer.f2-narrow .f2-tr-embed::after { display: none; }
.f2-transfer.f2-narrow .f2-tr-band { margin-top: 4px; }
.f2-transfer.f2-narrow .f2-tr-eqrow { grid-template-columns: minmax(0, 1fr); gap: 7px; }
.f2-transfer.f2-narrow .f2-tr-op { display: none; }
.f2-transfer.f2-narrow .f2-tr-lhs { padding-left: 2px; }
.f2-transfer.f2-narrow .f2-tr-down { height: 15px; margin-top: 1px; }
.f2 .f2-tr-readout { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; border-left: 3px solid var(--f2-read-accent, var(--f2-border)); transition: border-color .2s ease; }
.f2-tr-readnote { flex: 1 1 320px; min-width: 0; min-height: 4.95em; font-size: 12px; line-height: 1.65; color: var(--f2-ink-soft); }
.f2-transfer.f2-narrow .f2-tr-readnote { flex-basis: 100%; min-height: 6.6em; }
.f2-tr-readnote b { color: var(--f2-ink); font-weight: 650; }
.f2-tr-readnote sub, .f2-tr-readnote sup { font-family: var(--f2-serif); }
.f2-tr-readnote i { font-family: var(--f2-serif); }
.f2-tr-concl { flex: 0 1 auto; display: flex; flex-direction: column; gap: 1px; padding: 4px 10px 5px 11px; border: 1px solid var(--f2-teal-line); border-radius: 8px; background: var(--f2-teal-soft); }
.f2-tr-concl-k { font-size: 9px; font-weight: 700; letter-spacing: .08em; color: var(--f2-teal-ink); }
.f2-tr-concl-f { font-family: var(--f2-serif); font-size: 14.5px; line-height: 1.35; color: var(--f2-ink); white-space: nowrap; }
.f2-transfer.f2-narrow .f2-tr-concl { flex: 1 1 100%; }
.f2-transfer.f2-narrow .f2-tr-concl-f { white-space: normal; }

/* ---------- ch12 · slice rank ---------- */
.f2-sr-chart { width: 100%; min-height: 220px; }
.f2-sr-formula { display: flex; flex-wrap: wrap; gap: 2px 16px; margin-top: 5px; font-family: var(--f2-mono); font-size: 10px; line-height: 1.65; color: var(--f2-muted); }
.f2-sr-formula b { color: var(--f2-ink-soft); font-weight: 600; }
.f2-sr-readout { display: flex; flex-direction: column; gap: 3px; }
.f2-sr-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 18px; }
.f2-sr-kv { display: flex; flex-direction: column; min-width: 56px; }
.f2-sr-kv .k { font-size: 9.5px; line-height: 1.45; letter-spacing: .05em; color: var(--f2-muted); white-space: nowrap; }
.f2-sr-kv .v { font-family: var(--f2-mono); font-size: 13.5px; font-weight: 600; line-height: 1.45; color: var(--f2-ink); white-space: nowrap; }
.f2-sr-kv .v.is-pos { color: var(--f2-teal-ink); }
.f2-sr-kv .v.is-neg { color: var(--f2-orange-ink); }
.f2-sr-ds { display: flex; flex-wrap: wrap; gap: 3px 15px; margin-left: auto; }
.f2-sr-d { display: inline-flex; align-items: baseline; gap: 5px; font-size: 11px; line-height: 1.6; color: var(--f2-ink-soft); white-space: nowrap; }
.f2-sr-d .dsw { display: inline-block; align-self: center; width: 7px; height: 7px; border-radius: 50%; }
.f2-sr-d .dv { font-family: var(--f2-mono); font-size: 12px; font-weight: 600; color: var(--f2-ink); }
.f2-sr-d.is-vac .dv { color: var(--f2-muted); font-weight: 500; }
.f2-sr-verdict { margin-top: 2px; padding-top: 5px; border-top: 1px dashed var(--f2-border); font-size: 11px; line-height: 1.65; color: var(--f2-ink-soft); }
.f2-sr-verdict b { color: var(--f2-ink); font-weight: 650; }
.f2-sr-verdict .f2-tag-vac { color: var(--f2-muted); }

/* ---------- ch13 · adelic ---------- */
.f2-ad-chart { width: 100%; min-height: 220px; }
.f2-ad-readout { display: flex; flex-direction: column; gap: 3px; min-height: 74px; }
.f2-ad-toprow { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 2px 14px; }
.f2-ad-ident { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 9px; font-family: var(--f2-mono); font-size: 13px; font-weight: 600; line-height: 1.5; color: var(--f2-ink); }
.f2-ad-ident .f2-ad-fact { font-family: var(--f2-sans); font-size: 11px; font-weight: 400; color: var(--f2-muted); }
.f2-ad-zero { display: inline-flex; align-items: baseline; gap: 5px; font-size: 10.5px; line-height: 1.5; color: var(--f2-muted); white-space: nowrap; }
.f2-ad-zero b { font-family: var(--f2-mono); font-size: 12.5px; font-weight: 700; color: var(--f2-teal-ink); }
.f2-ad-terms { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 5px; font-family: var(--f2-mono); font-size: 11.5px; line-height: 1.65; }
.f2-ad-terms .t-pos { color: var(--f2-blue-ink); }
.f2-ad-terms .t-neg { color: var(--f2-orange-ink); }
.f2-ad-terms .t-eq { color: var(--f2-muted); }
.f2-ad-terms .t-sum { color: var(--f2-ink); font-weight: 650; }
.f2-ad-terms .t-sep { margin: 0 1px; color: var(--f2-border-strong); }
.f2-ad-note { font-size: 10px; line-height: 1.55; color: var(--f2-muted); }

@media (prefers-reduced-motion: reduce) {
  .f2 *, .f2 *::before, .f2 *::after { transition: none !important; animation: none !important; }
}
`;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS_TEXT;
    (document.head || document.documentElement).appendChild(st);
  }
  ensureStyle();

  /* ======================================================================
   * 3. ch8-impostor — the rank-one impostor Z_ij = M^{i-j}
   * ====================================================================== */

  function impostorErr2(q, r) {
    const M = Math.pow(2, q);
    let s = 0;
    for (let k = 1; k < r; k++) s += (r - k) * Math.pow(M, -2 * k);
    return s / r;
  }

  function sparkCh8(curQ, qs, rels) {
    /* Two aligned strips sharing the q axis: relative error (falls
       exponentially) and b/q (flat). Header above carries the values. */
    const W = 280, H = 74, x0 = 12, x1 = 268;
    const step = (x1 - x0) / (qs.length - 1);
    const xOf = function (idx) { return x0 + idx * step; };
    const logs = rels.map(function (v) { return Math.log10(v); });
    const lMax = Math.max.apply(null, logs), lMin = Math.min.apply(null, logs);
    const yT = 11, yB = 31;
    const yErr = function (l) { return yB - ((l - lMin) / (lMax - lMin)) * (yB - yT); };
    const curIdx = Math.max(0, qs.indexOf(curQ));
    const cx = xOf(curIdx);
    const yRatio = 52;
    let s = '<svg class="f2-spark" viewBox="0 0 280 74" role="img" aria-label="相对误差随 q 指数下降，b/q 保持 6">';
    s += '<line class="sp-cursor" x1="' + cx.toFixed(1) + '" y1="2" x2="' + cx.toFixed(1) + '" y2="60"/>';
    const errPts = qs.map(function (q, idx) { return xOf(idx).toFixed(1) + ',' + yErr(logs[idx]).toFixed(1); }).join(' ');
    s += '<polyline class="sp-line sp-err" points="' + errPts + '"/>';
    s += '<line class="sp-line sp-ratio" x1="' + xOf(0).toFixed(1) + '" y1="' + yRatio + '" x2="' + xOf(qs.length - 1).toFixed(1) + '" y2="' + yRatio + '"/>';
    qs.forEach(function (q, idx) {
      const x = xOf(idx).toFixed(1);
      const on = idx === curIdx ? ' is-on' : '';
      s += '<circle class="sp-dot err' + on + '" cx="' + x + '" cy="' + yErr(logs[idx]).toFixed(1) + '" r="' + (on ? 3.6 : 2.7) + '"/>';
      s += '<circle class="sp-dot ratio' + on + '" cx="' + x + '" cy="' + yRatio + '" r="' + (on ? 3.3 : 2.5) + '"/>';
      s += '<text x="' + x + '" y="68" text-anchor="middle"' + (idx === 0 ? ' style="font-size:8.5px"' : '') + '>' + q + '</text>';
    });
    s += '</svg>';
    return s;
  }

  F['ch8-impostor'] = {
    caption: '秩一冒名者 \\(Z_{ij}=M^{i-j}\\)（\\(M=2^q\\)，这里取 \\(r=7\\)）把下三角的 \\(M^{i-j}\\) 交给 \\(G\\)、把上三角的 \\(M^{-(j-i)}\\) 压进 \\(L\\)。增大 \\(q\\) 让平方误差按 \\(M^{-2}\\) 下降，却让最大分母指数 \\(b=q(r-1)\\) 与比值 \\(b/q=r-1\\) 一起随维度增长；误差再小，也逃不出第 9 章双误差定理要排除的区间。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);
      const R = 7, QS = [2, 4, 6, 8, 10];
      const rels = QS.map(function (v) { return Math.sqrt(impostorErr2(v, R)); });
      let q = 4;
      let sel = { i: 0, j: R - 1 };
      let lastHover = null;

      const root = document.createElement('div');
      root.className = 'f2 f2-imp';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 8 章 · 秩一冒名者&nbsp;&nbsp;M = 2^q，r = ' + R + '</div>',
          '<div class="chips f2-chips" role="group" aria-label="底数 q（M = 2 的 q 次方）">',
            '<span class="chips-label">q</span>',
            QS.map(function (v) { return '<button type="button" class="chip" data-q="' + v + '" aria-pressed="false">' + v + '</button>'; }).join(''),
          '</div>',
        '</div>',
        '<div class="f2-imp-body">',
          '<div class="f2-imp-matwrap">',
            '<div class="f2-imp-grid" role="group" aria-label="矩阵 Z：行 i 自上而下，列 j 自左而右"></div>',
            '<div class="f2-imp-legend">',
              '<span class="f2-leg"><i class="f2-swatch" style="background:' + P.ink + '"></i>对角 · 1</span>',
              '<span class="f2-leg"><i class="f2-swatch" style="background:' + rgba(P.gold, 0.72) + '"></i>下三角 · G（被 M 整除）</span>',
              '<span class="f2-leg"><i class="f2-swatch" style="background:' + rgba(P.blue, 0.72) + '"></i>上三角 · L（极小）</span>',
            '</div>',
          '</div>',
          '<div class="fig-readout f2-imp-ledger" aria-live="polite"></div>',
        '</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);
      root.classList.toggle('f2-stack', (el.clientWidth || 720) < 540);

      const gridEl = root.querySelector('.f2-imp-grid');
      const ledgerEl = root.querySelector('.f2-imp-ledger');
      const chips = Array.prototype.slice.call(root.querySelectorAll('.chip'));
      /* a freshly mounted figure may appear under a stationary cursor; ignore
         such synthetic pointerenter events for a moment so the default state
         (q = 4, top-right cell) is what the reader actually sees first. */
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };

      function kindOf(i, j) { return i === j ? 'diag' : (i > j ? 'g' : 'l'); }
      function typeName(k) { return k === 'diag' ? '对角 Z' : (k === 'g' ? '下三角 G' : '上三角 L'); }
      function tickText(k) { return k === 0 ? '0' : (k > 0 ? '+' + k : '−' + Math.abs(k)); }

      function syncChips() {
        chips.forEach(function (b) {
          const on = +b.dataset.q === q;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      function buildGrid() {
        lastHover = null;
        const M = Math.pow(2, q);
        let html = '<div class="f2-mrow f2-mhead"><span class="f2-mtick f2-mtick-corner">i＼j</span>';
        for (let j = 0; j < R; j++) html += '<span class="f2-mtick">' + j + '</span>';
        html += '</div>';
        for (let i = 0; i < R; i++) {
          html += '<div class="f2-mrow"><span class="f2-mtick">' + i + '</span>';
          for (let j = 0; j < R; j++) {
            const k = i - j, kind = kindOf(i, j), exp = q * k;
            let style = '';
            if (kind === 'g') style = ' style="background-color:' + rgba(P.gold, 0.085 + 0.037 * Math.abs(k)) + '"';
            else if (kind === 'l') style = ' style="background-color:' + rgba(P.blue, 0.07 + 0.034 * Math.abs(k)) + '"';
            const on = (i === sel.i && j === sel.j);
            const val = exp === 0 ? '1' : pow2HTML(exp);
            html += '<button type="button" class="f2-cell is-' + kind + (on ? ' is-sel' : '') + '" data-i="' + i + '" data-j="' + j + '"' + style +
              ' aria-label="格 ' + i + ',' + j + '，指数 ' + expSigned(k) + '，' + typeName(kind) + '">' +
              '<span class="f2-cell-e">' + tickText(k) + '</span>' +
              '<span class="f2-cell-v">' + val + '</span>' +
              '</button>';
          }
          html += '</div>';
        }
        gridEl.innerHTML = html;
      }

      function updateReadout() {
        const M = Math.pow(2, q);
        const exp = q * (sel.i - sel.j);
        const kind = kindOf(sel.i, sel.j);
        const err2 = impostorErr2(q, R);
        const bound = 1 / (M * M - 1);
        const tagClass = kind === 'g' ? 'is-g' : (kind === 'l' ? 'is-l' : 'is-diag');
        const tagText = kind === 'g' ? '下三角 · G' : (kind === 'l' ? '上三角 · L' : '对角 · Z');
        let valHTML, desc;

        if (kind === 'diag') {
          valHTML = '<span class="f2-imp-pow">1</span><span class="f2-imp-approx">= M<sup>0</sup> · 精确</span>';
          desc = '对角（Z）：Z<sub>' + sel.i + ',' + sel.i + '</sub> = M<sup>0</sup> = 1，冒充单位阵 I<sub>r</sub> 的 1。';
        } else if (kind === 'g') {
          const k = sel.i - sel.j;
          const val = Math.pow(2, exp);
          const exact = exp <= 30
            ? '= ' + val.toLocaleString('en-US') + '（精确整数）'
            : '≈ ' + sciHTML(val, 4);
          valHTML = '<span class="f2-imp-pow">' + pow2HTML(exp) + '</span><span class="f2-imp-approx">' + exact + '</span>';
          desc = '下三角（G）：Z<sub>' + sel.i + ',' + sel.j + '</sub> = M<sup>' + k + '</sup> = 2<sup>' + (q * k) + '</sup>，含因子 M = 2<sup>' + q + '</sup>，被 M 整除。';
        } else {
          const k = sel.j - sel.i;
          const val = Math.pow(2, exp);
          valHTML = '<span class="f2-imp-pow">' + pow2HTML(exp) + '</span><span class="f2-imp-approx">≈ ' + sciHTML(val, 4) + '</span>';
          desc = '上三角（L）：Z<sub>' + sel.i + ',' + sel.j + '</sub> = M<sup>−' + k + '</sup>，分母指数 q(j−i) = ' + q + '×' + k + ' = ' + (q * k) + '；极小。';
          if (sel.i === 0 && sel.j === R - 1) desc += ' 右上角给出最大的分母指数 b = q(r−1)。';
        }

        const b = q * (R - 1);
        const rows = [
          ['M = 2<sup>q</sup>', M.toLocaleString('en-US'), ''],
          ['最大分母指数 b = q(r−1)', String(b), '<small>' + pow2HTML(-b) + '</small>'],
          ['分母比 b/q = r−1', String(R - 1), '<small>不随 q 变</small>'],
          ['β = b/(b+q) = 6/7', ((R - 1) / R).toFixed(3), ''],
          ['精确误差 ‖L‖²<sub>F</sub>/r', sciHTML(err2, 4), ''],
          ['理论上界 1/(M²−1)', sciHTML(bound, 4), '']
        ];
        let statsHTML = '';
        rows.forEach(function (row, idx) {
          statsHTML += '<div class="f2-imp-row"><span class="f2-imp-k">' + row[0] + '</span>' +
            '<span class="f2-imp-v' + (idx === 2 ? ' is-accent' : '') + '">' + row[1] + row[2] + '</span></div>';
        });

        ledgerEl.innerHTML = [
          '<div class="f2-imp-sel">',
            '<div class="f2-sel-head"><span class="f2-sel-tag ' + tagClass + '">' + tagText + '</span><span class="f2-imp-pos">Z<sub>' + sel.i + ',' + sel.j + '</sub></span></div>',
            '<div class="f2-imp-val">' + valHTML + '</div>',
            '<div class="f2-imp-desc">' + desc + '</div>',
          '</div>',
          '<div class="f2-imp-stats">' + statsHTML + '</div>',
          '<div class="f2-imp-spark">',
            '<div class="f2-imp-spark-head"><span>相对误差 ‖L‖<sub>F</sub>/√r = <b>' + sciHTML(rels[QS.indexOf(q)], 3) + '</b>，随 q 下降</span><span>b/q = ' + (R - 1) + ' 恒定</span></div>',
            sparkCh8(q, QS, rels),
          '</div>',
          '<div class="f2-note f2-imp-note">q 只改变 M：误差按 2<sup>−q</sup> 下降，但 <b>β = ' + (R - 1) + '/' + R + '</b> 不随 q 变——分母占比被维数 r 锁死，压不向 0。</div>'
        ].join('');
      }

      function selectCell(i, j) {
        if (sel.i === i && sel.j === j) return;
        sel = { i: i, j: j };
        Array.prototype.forEach.call(gridEl.querySelectorAll('.f2-cell'), function (b) {
          b.classList.toggle('is-sel', +b.dataset.i === i && +b.dataset.j === j);
        });
        updateReadout();
      }

      function setQ(v) {
        if (v === q) return;
        q = v;
        syncChips();
        buildGrid();
        updateReadout();
      }

      function onGridHover(e) {
        if (!armed()) return;
        const b = e.target && e.target.closest ? e.target.closest('.f2-cell') : null;
        if (!b || b === lastHover) return;
        lastHover = b;
        selectCell(+b.dataset.i, +b.dataset.j);
      }
      gridEl.addEventListener('pointerover', onGridHover);
      gridEl.addEventListener('pointermove', onGridHover);
      gridEl.addEventListener('pointerleave', function () { lastHover = null; });
      gridEl.addEventListener('click', function (e) {
        const b = e.target && e.target.closest ? e.target.closest('.f2-cell') : null;
        if (!b) return;
        if (+b.dataset.i === sel.i && +b.dataset.j === sel.j) updateReadout();
        else selectCell(+b.dataset.i, +b.dataset.j);
      });
      gridEl.addEventListener('focusin', function (e) {
        const b = e.target && e.target.closest ? e.target.closest('.f2-cell') : null;
        if (b) selectCell(+b.dataset.i, +b.dataset.j);
      });
      chips.forEach(function (btn) {
        const v = +btn.dataset.q;
        const hoverPick = function () { if (armed()) setQ(v); };
        btn.addEventListener('pointerenter', hoverPick);
        btn.addEventListener('pointermove', hoverPick);
        btn.addEventListener('click', function () { setQ(v); });
        btn.addEventListener('focus', function () { setQ(v); });
      });

      syncChips();
      buildGrid();
      updateReadout();

      setCleanup(el, function () { setLive(el, null); });
      setLive(el, {
        resize: function () {
          root.classList.toggle('f2-stack', (el.clientWidth || 720) < 540);
        }
      });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };


  /* ======================================================================
   * 4. ch9-budget — the finite-n budget of the two-error theorem
   *    n = 1000, q = 99, m = 1024, eps = 0.001  (book example, p.58)
   * ====================================================================== */

  const BUD = { n: 1000, q: 99, m: 1024, eps: 0.001 };
  const BUD_W = 1500;                                   // w(Y^⊗n) = n·3/2
  const BUD_LOGNY = 3000;                               // log N_Y = 3n
  const BUD_ALPHA = Math.log2(1 + 3 * BUD.eps);         // log2(1.003)
  const BUD_TAIL = 1.5 * Math.log2(3 * BUD.m);          // (3/2) log2(3m), m = 1024
  function budgetBeta(b) { return b / (b + BUD.q); }
  function budgetT(b) { return BUD_ALPHA + budgetBeta(b); }
  /* c ≥ w − t·w − t·log N_Y − (3/2)log2(3m) = 1500 − 4500t − 17.3774 */
  function budgetC(b) { return BUD_W - (BUD_W + BUD_LOGNY) * budgetT(b) - BUD_TAIL; }
  const BUD_BSTAR = (function () {
    let lo = 1, hi = 15;
    for (let i = 0; i < 70; i++) { const mid = (lo + hi) / 2; if (budgetC(mid) > 1400) lo = mid; else hi = mid; }
    return lo;
  })();

  F['ch9-budget'] = {
    caption: '书例 \\(n=1000,\\ q=99,\\ m=1024,\\ \\varepsilon=0.001\\) 下，双误差定理给出线容量下界 \\(c_n(b)=1500-4500(\\alpha+\\beta)-\\tfrac32\\log_2(3m)\\)：\\(b=1\\) 时 \\(c_n\\approx1418.2\\)，足以反驳“每条线不超过 1400”的声称；\\(b\\) 稍大，下界就跌破 1400。这是必要条件给出的界：下界低于 1400 并不说明 1400 的构造存在。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);
      const narrow = (el.clientWidth || 720) < 560;

      const chartH = narrow ? 246 : 256;

      const root = document.createElement('div');
      root.className = 'f2 f2-bud';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 9 章 · 有限 n 的误差余量&nbsp;&nbsp;n = 1000 · q = 99 · m = 1024 · ε = 0.001</div>',
          '<div class="chips f2-chips" role="group" aria-label="定位分母指数 b">',
            '<span class="chips-label">定位 b</span>',
            [1, 2, 5, 10].map(function (v) { return '<button type="button" class="chip" data-b="' + v + '" aria-pressed="false">' + v + '</button>'; }).join(''),
          '</div>',
        '</div>',
        '<div class="f2-bud-chart" role="img" aria-label="线容量下界 c_n(b) 随分母指数 b 的曲线：b=1 时约 1418.2，b=10 时约 1050.3，1400 声称线在 b 约 1.41 处被跌破"></div>',
        '<div class="f2-bud-formula">',
          '<span><b>t</b> = log<sub>2</sub>(1 + 3ε) + b/(b + q)　（α = log<sub>2</sub>1.003 ≈ 0.004322）</span>',
          '<span><b>c<sub>n</sub>(b)</b> = 1500 − 4500·t − (3/2)·log<sub>2</sub>(3m)，m = 1024</span>',
        '</div>',
        '<div class="fig-readout f2-bud-readout" aria-live="polite"></div>',
        '<div class="f2-note"><b>读法</b>：c<sub>n</sub>(b) 是定理 9.2 给出的必要条件<b>下界</b>。c<sub>n</sub> &gt; 1400 才能反驳“每条线 ≤ 1400”的声称（按此界只有 b = 1 做得到，b* ≈ ' + BUD_BSTAR.toFixed(2) + '）；跌破 1400 只是<b>什么也说明不了</b>，并不代表 1400 的构造存在。</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);

      const chartEl = root.querySelector('.f2-bud-chart');
      /* Plotly's responsive resize sets the inner svg container to height:100%;
         give the graph div a concrete height so it cannot collapse under a
         stationary SVG. */
      chartEl.style.height = chartH + 'px';
      const readEl = root.querySelector('.f2-bud-readout');
      const chips = Array.prototype.slice.call(root.querySelectorAll('.chip'));
      const state = { active: 1, hover: null };
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };

      /* ---- traces ---- */
      const xs = [], ys = [], cdata = [];
      for (let i = 0; i <= 280; i++) {
        const b = 1 + i * 0.05;
        xs.push(+b.toFixed(2));
        ys.push(budgetC(b));
        cdata.push([budgetT(b), budgetBeta(b)]);
      }
      const CURVE = 4, CURSOR = 7;

      function buildTraces(activeB) {
        return [
          { /* 0 — b-band that can refute 1400 */
            type: 'scatter', mode: 'lines', x: [0.85, BUD_BSTAR, BUD_BSTAR, 0.85], y: [838, 838, 1560, 1560],
            fill: 'toself', fillcolor: rgba(P.accent, 0.065), line: { width: 0, color: 'rgba(0,0,0,0)' },
            hoverinfo: 'skip', showlegend: false
          },
          { /* 1 — target cost 1500 */
            type: 'scatter', mode: 'lines', x: [0.85, 16.75], y: [1500, 1500],
            line: { color: mix(P.teal, P.ink, 0.12), width: 1.4, dash: 'dot' }, hoverinfo: 'skip', showlegend: false
          },
          { /* 2 — engineer's claim 1400 */
            type: 'scatter', mode: 'lines', x: [0.85, 16.75], y: [1400, 1400],
            line: { color: mix(P.orange, P.ink, 0.12), width: 1.5, dash: 'dash' }, hoverinfo: 'skip', showlegend: false
          },
          { /* 3 — b* boundary */
            type: 'scatter', mode: 'lines', x: [BUD_BSTAR, BUD_BSTAR], y: [838, 1548],
            line: { color: rgba(P.accent, 0.5), width: 1.15, dash: 'dot' }, hoverinfo: 'skip', showlegend: false
          },
          { /* 4 — lower-bound curve (hover) */
            type: 'scatter', mode: 'lines', x: xs, y: ys, customdata: cdata,
            line: { color: P.accent, width: 2.8, shape: 'spline', smoothing: 0.6 },
            hovertemplate: 'b = %{x:.2f}<br>t = %{customdata[0]:.5f}　β = %{customdata[1]:.4f}<br><b>cₙ(b) ≥ %{y:.2f}</b> 条线<extra></extra>',
            showlegend: false
          },
          { /* 5 — pinned sample points b=1 and b=10 */
            type: 'scatter', mode: 'markers', x: [1, 10], y: [budgetC(1), budgetC(10)],
            marker: { size: [10, 8.5], color: [P.accent, P.ink], line: { color: P.surface, width: 1.8 } },
            hoverinfo: 'skip', showlegend: false
          },
          { /* 6 — crossing at (b*, 1400) */
            type: 'scatter', mode: 'markers', x: [BUD_BSTAR], y: [1400],
            marker: { symbol: 'circle-open', size: 10, color: P.accent, line: { width: 1.8 } },
            hoverinfo: 'skip', showlegend: false
          },
          { /* 7 — cursor halo for chips */
            type: 'scatter', mode: 'markers', x: [activeB], y: [budgetC(activeB)],
            marker: { size: 21, color: rgba(P.accent, 0.15), line: { width: 0 } },
            hoverinfo: 'skip', showlegend: false
          }
        ];
      }

      /* ---- annotations ---- */
      function buildAnnotations() {
        const fs = narrow ? 9.3 : 10.3;
        const font = function (color, size) { return { family: FONT, size: size || fs, color: color || P.inkSoft }; };
        return [
          {
            x: 1.04, y: 1424, ax: 1.74, ay: 1468, axref: 'x', ayref: 'y', xref: 'x', yref: 'y',
            text: narrow ? '<b>b = 1</b>：1418.2' : '<b>b = 1</b> · cₙ ≥ 1418.2（至少 1419 条）',
            showarrow: true, arrowhead: 2, arrowsize: 0.72, arrowwidth: 1.1, arrowcolor: P.accent,
            xanchor: 'left', yanchor: 'middle', font: font(P.ink)
          },
          {
            x: 9.97, y: 1052, ax: 9.35, ay: 975, axref: 'x', ayref: 'y', xref: 'x', yref: 'y',
            text: narrow ? '<b>b = 10</b>：1050.3' : '<b>b = 10</b> · cₙ ≥ 1050.3',
            showarrow: true, arrowhead: 2, arrowsize: 0.72, arrowwidth: 1.1, arrowcolor: P.inkSoft,
            xanchor: 'right', yanchor: 'middle', font: font(P.ink)
          },
          {
            x: 1.62, y: 872, xref: 'x', yref: 'y', showarrow: false, xanchor: 'left', yanchor: 'middle',
            text: narrow ? 'b* ≈ 1.41：再大就跌破 1400' : 'b* ≈ 1.41：cₙ(b*) = 1400；b 超过它，下界跌破 1400，反驳不了声称',
            font: font(mix(P.accent, P.ink, 0.25), narrow ? 9.1 : 9.8)
          },
          {
            x: 10.6, y: 1518, xref: 'x', yref: 'y', showarrow: false, xanchor: 'left', yanchor: 'middle',
            text: '目标开销 1500', bgcolor: P.surface, borderpad: 1.5, font: font(mix(P.teal, P.ink, 0.25))
          },
          {
            x: 10.6, y: 1418, xref: 'x', yref: 'y', showarrow: false, xanchor: 'left', yanchor: 'middle',
            text: narrow ? '声称 1400' : '工程师声称 1400', bgcolor: P.surface, borderpad: 1.5, font: font(mix(P.orange, P.ink, 0.22))
          }
        ];
      }

      function layoutFor(activeB) {
        return {
          paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 },
          height: chartH,
          margin: narrow ? { l: 42, r: 8, t: 9, b: 40 } : { l: 56, r: 14, t: 9, b: 40 },
          showlegend: false, hovermode: 'closest', hoverdistance: 70, dragmode: false,
          xaxis: {
            range: [0.85, 16.75], tickmode: 'array', tickvals: [1, 3, 5, 7, 9, 11, 13, 15],
            tickfont: { size: narrow ? 9.8 : 11, color: P.muted },
            gridcolor: P.grid, gridwidth: 1, zeroline: false, showline: false,
            ticks: 'outside', ticklen: 3, tickcolor: P.border, fixedrange: true,
            title: { text: '分母指数 b', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          yaxis: {
            range: [840, 1552], tickmode: 'array', tickvals: [900, 1000, 1100, 1200, 1300, 1400, 1500],
            tickfont: { size: narrow ? 9.8 : 11, color: P.muted },
            gridcolor: P.grid, gridwidth: 1, zeroline: false, showline: false,
            ticks: 'outside', ticklen: 3, tickcolor: P.border, fixedrange: true,
            title: { text: narrow ? 'cₙ(b) 下界（条线）' : '线容量下界 cₙ(b)（二进制单位线）', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          hoverlabel: { bgcolor: P.surface, bordercolor: P.border, font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 }, align: 'left' },
          annotations: buildAnnotations()
        };
      }

      /* ---- readout ---- */
      function updateReadout(b) {
        const beta = budgetBeta(b), t = budgetT(b), c = budgetC(b);
        const ok = c > 1400;
        const lines = Math.ceil(c - 1e-9);
        readEl.innerHTML = [
          '<div class="f2-bud-stats">',
            '<div class="f2-bstat"><span class="f2-bstat-k">分母指数 b</span><span class="f2-bstat-v">' + (Number.isInteger(b) ? b : b.toFixed(2)) + '</span></div>',
            '<div class="f2-bstat"><span class="f2-bstat-k">β = b/(b+q)</span><span class="f2-bstat-v">' + beta.toFixed(4) + '</span></div>',
            '<div class="f2-bstat"><span class="f2-bstat-k">t = α + β</span><span class="f2-bstat-v">' + t.toFixed(5) + '</span></div>',
            '<div class="f2-bstat"><span class="f2-bstat-k">cₙ(b) 下界</span><span class="f2-bstat-v is-accent">' + c.toFixed(2) + '</span></div>',
            '<div class="f2-bstat"><span class="f2-bstat-k">至少线数</span><span class="f2-bstat-v">' + lines + ' 条</span></div>',
          '</div>',
          '<div class="f2-bud-verdict ' + (ok ? 'is-ok' : 'is-no') + '"><span class="f2-vdot"></span>' + (ok
            ? '<b>能反驳</b>“每条线 ≤ 1400”的声称：cₙ = ' + c.toFixed(2) + ' &gt; 1400，至少 <b>' + lines + '</b> 条线。'
            : '<b>反驳不了</b>：cₙ = ' + c.toFixed(2) + ' &lt; 1400，低于声称线——这个下界什么也说明不了。') + '</div>'
        ].join('');
      }

      function syncChips() {
        chips.forEach(function (b) {
          const on = +b.dataset.b === state.active;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      /* ---- mount plot ---- */
      if (!window.Plotly || !window.Plotly.newPlot) {
        chartEl.innerHTML = '<div class="f2-note">Plotly 未加载，无法绘制估计曲线。</div>';
        updateReadout(1);
        return;
      }
      const gd = chartEl;
      Plotly.newPlot(gd, buildTraces(state.active), layoutFor(state.active), { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false }).then(function () {
        if (state.hover == null) updateReadout(state.active);
      });
      gd.on('plotly_hover', function (ev) {
        if (!ev || !ev.points || !ev.points.length) return;
        const pt = ev.points.filter(function (p) { return p.curveNumber === CURVE; })[0];
        if (!pt) return;
        state.hover = +pt.x;
        updateReadout(state.hover);
      });
      gd.on('plotly_unhover', function () {
        state.hover = null;
        updateReadout(state.active);
      });

      function pinB(v) {
        if (state.active !== v) {
          state.active = v;
          syncChips();
          try { Plotly.restyle(gd, { x: [[v]], y: [[budgetC(v)]] }, [CURSOR]); } catch (e) { /* ignore */ }
        }
        if (state.hover == null) updateReadout(state.active);
      }
      chips.forEach(function (btn) {
        const v = +btn.dataset.b;
        const hoverPick = function () { if (armed()) pinB(v); };
        btn.addEventListener('pointerenter', hoverPick);
        btn.addEventListener('pointermove', hoverPick);
        btn.addEventListener('click', function () { pinB(v); });
        btn.addEventListener('focus', function () { pinB(v); });
      });

      syncChips();
      updateReadout(state.active);

      setLive(el, {
        resize: function () {
          if (((el.clientWidth || 720) < 560) !== narrow) {
            try { F['ch9-budget'].mount(el, ctx); } catch (e) { /* ignore */ }
          }
        }
      });
      setCleanup(el, function () {
        try {
          if (gd.removeAllListeners) {
            gd.removeAllListeners('plotly_hover');
            gd.removeAllListeners('plotly_unhover');
          }
        } catch (e) { /* ignore */ }
        try { if (window.Plotly && Plotly.purge) Plotly.purge(gd); } catch (e) { /* ignore */ }
      });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };


  /* ======================================================================
   * 5. ch10-tiling — boundary bits determine an m × m grid (mod 2)
   *    Each cell reads u from the west and v from the south, broadcasts
   *    z = -u - v (mod 2) to the north and east.
   * ====================================================================== */

  /* Canonical boundary. For m = 3 this is exactly the book's example
     (p.63): w = [1,0,1] from south to north, s = [0,1,1] from west to east.
     For other m we reuse the same periodic pattern. */
  function canonicalTiling(m) {
    const w = [], s = [], pat = [0, 1, 1];
    for (let j = 0; j < m; j++) w.push(j % 2 === 0 ? 1 : 0);
    for (let i = 0; i < m; i++) s.push(pat[i % 3]);
    return { w: w, s: s };
  }
  function solveTiling(m, w, s) {
    const z = [], U = [], V = [];
    for (let i = 0; i < m; i++) {
      z.push([]); U.push([]); V.push([]);
      for (let j = 0; j < m; j++) { z[i].push(0); U[i].push(0); V[i].push(0); }
    }
    for (let j = 0; j < m; j++) {
      for (let i = 0; i < m; i++) {
        const u = i === 0 ? w[j] : z[i - 1][j];
        const v = j === 0 ? s[i] : z[i][j - 1];
        const zz = (((-u - v) % 2) + 2) % 2;
        U[i][j] = u; V[i][j] = v; z[i][j] = zz;
      }
    }
    return { z: z, U: U, V: V };
  }
  const SUB_DIGITS = ['₁', '₂', '₃', '₄', '₅', '₆'];

  F['ch10-tiling'] = {
    caption: '每个格子把西、南来的两个模 \\(2\\) 符号相加取负，再向东、北同时广播。边界上 \\(2m\\) 位决定体内 \\(m^2\\) 个格输出，边界/体积之比只有 \\(2/m\\)；这层几何压缩正是模比较把误差率放大到任意 \\(c\\) 的引擎。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);
      const M_LIST = [2, 3, 4, 5];
      let st = { m: 3, w: [], s: [], modified: false, sel: { i: 0, j: 0 }, mode: 'cell', bkind: 'w', bidx: 0 };
      let curGrid = null;
      let svgEl = null, arrowsEl = null, badgesEl = null;
      let geo = { s: 60, gap: 7, x0: 12, y0: 24 };
      let rafId = 0, ro = null, lastBoardW = 0;

      const root = document.createElement('div');
      root.className = 'f2 f2-tiling';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 10 章 · 模 2 网格：边界决定体内</div>',
          '<div class="f2-top-right">',
            '<div class="chips f2-chips" role="group" aria-label="选择网格阶数 m">',
              '<span class="chips-label">m</span>',
              M_LIST.map(function (v) { return '<button type="button" class="chip" data-m="' + v + '" aria-pressed="false">' + v + '</button>'; }).join(''),
            '</div>',
            '<button type="button" class="f2-reset" title="恢复当前 m 的默认边界">↺ 默认边界</button>',
          '</div>',
        '</div>',
        '<div class="f2-til-body">',
          '<div class="f2-til-boardwrap">',
            '<div class="f2-til-boardcap"><span>格内大字 = 输出 <b>z</b>（同时向北 ↑、向东 → 广播）</span><span>左上小字 = 波前序号 i+j+1</span></div>',
            '<div class="f2-til-board"></div>',
          '</div>',
          '<aside class="f2-til-side">',
            '<div class="fig-readout f2-til-readout" aria-live="polite"></div>',
            '<div class="f2-til-stats"></div>',
            '<div class="f2-til-sub"></div>',
            '<div class="f2-til-legend">',
              '<span><i class="f2-sw" style="background:' + rgba(P.gold, 0.5) + ';border:1px solid ' + rgba(P.gold, 0.8) + '"></i>西边界 w<sub>j</sub>（自南向北）</span>',
              '<span><i class="f2-sw" style="background:' + rgba(P.blue, 0.42) + ';border:1px solid ' + rgba(P.blue, 0.72) + '"></i>南边界 s<sub>i</sub>（自西向东）</span>',
              '<span><i class="f2-sw" style="background:' + P.ink + '"></i>格输出 z = 1</span>',
              '<span><i class="f2-sw" style="background:' + rgba(P.ink, 0.07) + ';border:1px solid ' + rgba(P.ink, 0.24) + '"></i>z = 0</span>',
            '</div>',
            '<div class="f2-til-hint">悬停任一格：看它的 u / v 从哪来、z 往哪去。点按边界位可翻转 0 ↔ 1，整张网格随之唯一重算。</div>',
          '</aside>',
        '</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);
      root.classList.toggle('f2-narrow', (el.clientWidth || 720) < 600);

      const boardEl = root.querySelector('.f2-til-board');
      const readEl = root.querySelector('.f2-til-readout');
      const statsEl = root.querySelector('.f2-til-stats');
      const subEl = root.querySelector('.f2-til-sub');
      const resetBtn = root.querySelector('.f2-reset');
      const mChips = Array.prototype.slice.call(root.querySelectorAll('.chip'));
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };

      st.w = canonicalTiling(st.m).w;
      st.s = canonicalTiling(st.m).s;

      /* ---------- geometry helpers ---------- */
      function cellXY(i, j) {
        const { s, gap, x0, y0 } = geo;
        const m = st.m;
        return { x: x0 + (i + 1) * (s + gap), y: y0 + (m - 1 - j) * (s + gap) };
      }
      function cellCenter(i, j) { const p = cellXY(i, j); return { cx: p.x + geo.s / 2, cy: p.y + geo.s / 2 }; }
      function srcCenter(src) {
        const { s, x0, y0 } = geo;
        const m = st.m;
        if (src.kind === 'w') { const row = m - 1 - src.idx; return { cx: x0 + s / 2, cy: y0 + row * (s + geo.gap) + s / 2 }; }
        if (src.kind === 's') { return { cx: x0 + (src.idx + 1) * (s + geo.gap) + s / 2, cy: y0 + m * (s + geo.gap) + s / 2 }; }
        return cellCenter(src.i, src.j);
      }
      function tileEl(src) {
        if (!svgEl) return null;
        if (src.kind === 'w' || src.kind === 's') return svgEl.querySelector('.f2-tile-' + src.kind + '[data-idx="' + src.idx + '"]');
        return svgEl.querySelector('.f2-tile-z[data-i="' + src.i + '"][data-j="' + src.j + '"]');
      }

      /* ---------- readout builders ---------- */
      function cellReadout(i, j) {
        const m = st.m, z = curGrid.z, U = curGrid.U, V = curGrid.V;
        const u = U[i][j], v = V[i][j], zz = z[i][j], ord = i + j + 1;
        const uSrc = i === 0 ? '西边界 w<sub>' + (j + 1) + '</sub>' : '格 (' + i + ', ' + (j + 1) + ') 的东输出';
        const vSrc = j === 0 ? '南边界 s<sub>' + (i + 1) + '</sub>' : '格 (' + (i + 1) + ', ' + j + ') 的北输出';
        const outN = j === m - 1 ? '北边界输出' : '格 (' + (i + 1) + ', ' + (j + 2) + ') 的南输入';
        const outE = i === m - 1 ? '东边界输出' : '格 (' + (i + 2) + ', ' + (j + 1) + ') 的西输入';
        return [
          '<div class="f2-tr-head"><span class="f2-tr-tag">格 (' + (i + 1) + ', ' + (j + 1) + ')</span><span class="f2-tr-ord">波前序号 i+j+1 = ' + ord + '</span></div>',
          '<div class="f2-tr-eq">z ≡ −u − v ≡ −' + u + ' − ' + v + ' ≡ <b class="hl">' + zz + '</b> <span class="mod">(mod 2)</span></div>',
          '<div class="f2-tr-kv"><span class="f2-c-u">u = ' + u + '</span> <span class="f2-kv-mut">← ' + uSrc + '</span><span class="f2-kv-sep">·</span><span class="f2-c-v">v = ' + v + '</span> <span class="f2-kv-mut">← ' + vSrc + '</span></div>',
          '<div class="f2-tr-kv"><span class="f2-c-z">z = ' + zz + '</span> <span class="f2-kv-mut">同时送往</span> 北：' + outN + '<span class="f2-kv-sep">·</span>东：' + outE + '</div>'
        ].join('');
      }
      function boundaryReadout(kind, idx) {
        const m = st.m, isW = kind === 'w';
        const bit = isW ? st.w[idx] : st.s[idx];
        const pos = idx + 1;
        const tag = (isW ? '西边界 w' : '南边界 s') + SUB_DIGITS[idx] + ' = ' + bit;
        const where = isW
          ? '自南向北第 ' + pos + ' 位，作为 u 从西侧送入格 (1, ' + pos + ')。'
          : '自西向东第 ' + pos + ' 位，作为 v 从南侧送入格 (' + pos + ', 1)。';
        return [
          '<div class="f2-tr-head"><span class="f2-tr-tag ' + (isW ? 'is-w' : 'is-s') + '">' + tag + '</span><span class="f2-tr-ord">' + (isW ? '自南向北' : '自西向东') + '第 ' + pos + ' 位</span></div>',
          '<div class="f2-tr-eq">' + (isW ? 'u' : 'v') + ' = ' + (isW ? 'w' : 's') + '<sub>' + pos + '</sub> = ' + bit + ' <span class="mod">→ 格 (' + (isW ? '1, ' + pos : pos + ', 1') + ')</span></div>',
          '<div class="f2-tr-kv">' + where + '</div>',
          '<div class="f2-tr-kv f2-kv-mut">点按可翻转 0 ↔ 1：新的 2m 个边界位会唯一重算整张 ' + m + '×' + m + ' 网格。' + (st.modified ? '<span class="f2-dirty">已改动</span>' : '') + '</div>'
        ].join('');
      }

      /* ---------- arrows & badges ---------- */
      function arrowMarkup(fromCx, fromCy, dir, isExit, cls, badge, badgeFs) {
        const { s, gap } = geo;
        const half = s / 2, gapHalf = gap / 2;
        const h = gap < 7 ? 5.2 : 6.2;
        const startOff = half + 1.0;
        const endOff = isExit ? half + 10.5 : half + gap - 1.2;
        const badgeR = gap < 7 ? 7.4 : 8.5;
        let x1, y1, lx2, ly2, tipX, tipY, mx, my, pts;
        if (dir === 'r') {
          x1 = fromCx + startOff; y1 = fromCy;
          tipX = fromCx + endOff; tipY = fromCy;
          lx2 = tipX - h * 0.78; ly2 = tipY;
          pts = tipX.toFixed(1) + ',' + tipY.toFixed(1) + ' ' + (tipX - h).toFixed(1) + ',' + (tipY - h * 0.62).toFixed(1) + ' ' + (tipX - h).toFixed(1) + ',' + (tipY + h * 0.62).toFixed(1);
          mx = fromCx + half + (isExit ? 5.4 : gapHalf); my = fromCy;
        } else {
          x1 = fromCx; y1 = fromCy - startOff;
          tipX = fromCx; tipY = fromCy - endOff;
          lx2 = tipX; ly2 = tipY + h * 0.78;
          pts = tipX.toFixed(1) + ',' + tipY.toFixed(1) + ' ' + (tipX - h * 0.62).toFixed(1) + ',' + (tipY + h).toFixed(1) + ' ' + (tipX + h * 0.62).toFixed(1) + ',' + (tipY + h).toFixed(1);
          mx = fromCx; my = fromCy - half - (isExit ? 5.4 : gapHalf);
        }
        let out = '<g class="ar-' + cls + '"><line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + lx2.toFixed(1) + '" y2="' + ly2.toFixed(1) + '"/><polygon points="' + pts + '"/></g>';
        if (badge) {
          out += '<g class="bd-' + badge + '"><circle cx="' + mx.toFixed(1) + '" cy="' + my.toFixed(1) + '" r="' + badgeR + '"/><text x="' + mx.toFixed(1) + '" y="' + my.toFixed(1) + '" font-size="' + badgeFs + '">' + badge + '</text></g>';
        }
        return out;
      }

      /* ---------- SVG ---------- */
      function renderBoard() {
        const m = st.m;
        const boardWpx = Math.max(240, Math.floor(boardEl.clientWidth || 360));
        lastBoardW = boardEl.clientWidth || boardWpx;
        const narrowBoard = boardWpx < 430;
        const gap = narrowBoard ? 6 : 8;
        const padX = narrowBoard ? 12 : 20;
        const y0 = 22;
        let s = Math.floor(Math.min(92, (boardWpx - 2 * padX - m * gap) / (m + 1)));
        if (!isFinite(s) || s < 20) s = 20;
        const boardW = (m + 1) * s + m * gap;
        const x0 = Math.max(padX, Math.round((boardWpx - boardW) / 2));
        const H = y0 + boardW + (narrowBoard ? 6 : 8);
        geo = { s: s, gap: gap, x0: x0, y0: y0 };
        const r = Math.min(13, Math.round(s * 0.2));
        const bitFs = Math.max(15, Math.min(32, Math.round(s * 0.4)));
        const zFs = Math.max(15, Math.min(32, Math.round(s * 0.42)));
        const ordFs = Math.max(8, Math.min(11.5, Math.round(s * 0.14)));
        const subFs = Math.max(8.2, Math.min(11, Math.round(s * 0.13)));
        const badgeFs = gap < 7 ? 8.4 : 9.4;

        function rect(x, y) {
          return '<rect x="' + (x + 0.75).toFixed(1) + '" y="' + (y + 0.75).toFixed(1) + '" width="' + (s - 1.5).toFixed(1) + '" height="' + (s - 1.5).toFixed(1) + '" rx="' + r + '"/>';
        }

        let html = '<svg viewBox="0 0 ' + boardWpx + ' ' + H + '" width="' + boardWpx + '" height="' + H + '" role="img" aria-label="' + m + ' 乘 ' + m + ' 的模 2 网格：西边界 w 与南边界 s 给定输入，格内 z 为输出">';
        html += '<g class="f2-tg-tiles">';

        /* west boundary: w_j, j = 0 is the southernmost row */
        for (let j = 0; j < m; j++) {
          const row = m - 1 - j;
          const x = x0, y = y0 + row * (s + gap);
          const cx = x + s / 2;
          html += '<g class="f2-tile f2-tile-w" data-kind="w" data-idx="' + j + '" tabindex="0" role="button" aria-label="西边界 w' + (j + 1) + ' 等于 ' + st.w[j] + '，点按翻转">' +
            rect(x, y) +
            '<text class="f2-tile-bit" x="' + cx.toFixed(1) + '" y="' + (y + s * 0.56).toFixed(1) + '" text-anchor="middle" font-size="' + bitFs + '">' + st.w[j] + '</text>' +
            '<text class="f2-tile-sub" x="' + cx.toFixed(1) + '" y="' + (y + s - 5.5).toFixed(1) + '" text-anchor="middle" font-size="' + subFs + '">w' + SUB_DIGITS[j] + '</text>' +
            '</g>';
        }
        /* south boundary: s_i, i = 0 is the westernmost column */
        for (let i = 0; i < m; i++) {
          const col = i + 1;
          const x = x0 + col * (s + gap), y = y0 + m * (s + gap);
          const cx = x + s / 2;
          html += '<g class="f2-tile f2-tile-s" data-kind="s" data-idx="' + i + '" tabindex="0" role="button" aria-label="南边界 s' + (i + 1) + ' 等于 ' + st.s[i] + '，点按翻转">' +
            rect(x, y) +
            '<text class="f2-tile-bit" x="' + cx.toFixed(1) + '" y="' + (y + s * 0.56).toFixed(1) + '" text-anchor="middle" font-size="' + bitFs + '">' + st.s[i] + '</text>' +
            '<text class="f2-tile-sub" x="' + cx.toFixed(1) + '" y="' + (y + s - 5.5).toFixed(1) + '" text-anchor="middle" font-size="' + subFs + '">s' + SUB_DIGITS[i] + '</text>' +
            '</g>';
        }
        /* cells: row = m-1-j, col = i+1 */
        for (let j = m - 1; j >= 0; j--) {
          for (let i = 0; i < m; i++) {
            const zz = curGrid.z[i][j];
            const x = x0 + (i + 1) * (s + gap), y = y0 + (m - 1 - j) * (s + gap);
            html += '<g class="f2-tile f2-tile-z ' + (zz ? 'z1' : 'z0') + '" data-i="' + i + '" data-j="' + j + '" tabindex="0" role="button" aria-label="格 ' + (i + 1) + ',' + (j + 1) + '：输出 z 等于 ' + zz + '，波前序号 ' + (i + j + 1) + '">' +
              rect(x, y) +
              '<text class="f2-tile-ord" x="' + (x + 7).toFixed(1) + '" y="' + (y + ordFs + 3.5).toFixed(1) + '" font-size="' + ordFs + '">' + (i + j + 1) + '</text>' +
              '<text class="f2-tile-z-val" x="' + (x + s / 2).toFixed(1) + '" y="' + (y + s * 0.67).toFixed(1) + '" text-anchor="middle" font-size="' + zFs + '">' + zz + '</text>' +
              '</g>';
          }
        }
        html += '</g><g class="f2-tg-arrows"></g><g class="f2-tg-badges"></g></svg>';
        boardEl.innerHTML = html;
        svgEl = boardEl.querySelector('svg');
        arrowsEl = svgEl.querySelector('.f2-tg-arrows');
        badgesEl = svgEl.querySelector('.f2-tg-badges');
        applyState();
      }

      /* ---------- highlight + arrows for current state ---------- */
      function applyState() {
        if (!svgEl) return;
        Array.prototype.forEach.call(svgEl.querySelectorAll('.hl-self, .hl-u, .hl-v, .hl-out, .is-hover'), function (n) {
          n.classList.remove('hl-self'); n.classList.remove('hl-u'); n.classList.remove('hl-v'); n.classList.remove('hl-out'); n.classList.remove('is-hover');
        });
        arrowsEl.innerHTML = '';
        badgesEl.innerHTML = '';
        const fs = geo.gap < 7 ? 8.4 : 9.4;

        if (st.mode === 'boundary') {
          const b = tileEl({ kind: st.bkind, idx: st.bidx });
          if (b) b.classList.add('is-hover');
          readEl.innerHTML = boundaryReadout(st.bkind, st.bidx);
          return;
        }

        const m = st.m, i = st.sel.i, j = st.sel.j;
        const self = tileEl({ i: i, j: j });
        if (self) self.classList.add('hl-self');
        const uSrc = i === 0 ? { kind: 'w', idx: j } : { i: i - 1, j: j };
        const vSrc = j === 0 ? { kind: 's', idx: i } : { i: i, j: j - 1 };
        const uEl = tileEl(uSrc), vEl = tileEl(vSrc);
        if (uEl) uEl.classList.add('hl-u');
        if (vEl) vEl.classList.add('hl-v');
        const hasN = j < m - 1, hasE = i < m - 1;
        const outN = hasN ? { i: i, j: j + 1 } : null;
        const outE = hasE ? { i: i + 1, j: j } : null;
        if (outN) { const elN = tileEl(outN); if (elN) elN.classList.add('hl-out'); }
        if (outE) { const elE = tileEl(outE); if (elE) elE.classList.add('hl-out'); }

        const pS = cellCenter(i, j);
        const pU = srcCenter(uSrc), pV = srcCenter(vSrc);
        let arrows = '';
        arrows += arrowMarkup(pU.cx, pU.cy, 'r', false, 'u', 'u', fs);
        arrows += arrowMarkup(pV.cx, pV.cy, 'u', false, 'v', 'v', fs);
        arrows += arrowMarkup(pS.cx, pS.cy, 'u', !hasN, 'z', 'z', fs);
        arrows += arrowMarkup(pS.cx, pS.cy, 'r', !hasE, 'z', 'z', fs);
        const split = arrows.indexOf('<g class="bd-');
        if (split >= 0) {
          arrowsEl.innerHTML = arrows.slice(0, split);
          badgesEl.innerHTML = arrows.slice(split);
        } else {
          arrowsEl.innerHTML = arrows;
        }
        readEl.innerHTML = cellReadout(i, j);
      }

      /* ---------- side panels ---------- */
      function updateSide() {
        const m = st.m, dirty = st.modified;
        statsEl.innerHTML = [
          '<div class="f2-tstat"><span class="f2-tstat-k">边界给定</span><span class="f2-tstat-v">2m = <span class="u">' + (2 * m) + '</span></span></div>',
          '<div class="f2-tstat"><span class="f2-tstat-k">各自独立需要</span><span class="f2-tstat-v">2m² = <span class="v">' + (2 * m * m) + '</span></span></div>',
          '<div class="f2-tstat"><span class="f2-tstat-k">边界 / 体积</span><span class="f2-tstat-v is-ratio">2/m ≈ ' + (2 / m).toFixed(2) + '</span></div>'
        ].join('');
        subEl.innerHTML = [
          '<b>当前边界</b>　西 w（自南向北）= <span class="f2-arr">[' + st.w.join(', ') + ']</span>　·　南 s（自西向东）= <span class="f2-arr">[' + st.s.join(', ') + ']</span>' + (dirty ? '<span class="f2-dirty">已改动</span>' : ''),
          '<br>2m = ' + (2 * m) + ' 个边界位唯一确定 m² = ' + (m * m) + ' 个格输出；独立取输入需 2m² = ' + (2 * m * m) + ' 位，压成 2/m ≈ ' + (2 / m).toFixed(2) + '。'
        ].join('');
        resetBtn.classList.toggle('is-dirty', dirty);
        resetBtn.textContent = dirty ? '↺ 恢复默认边界' : '↺ 默认边界';
        mChips.forEach(function (b) {
          const on = +b.dataset.m === m;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      function recompute() {
        curGrid = solveTiling(st.m, st.w, st.s);
      }

      /* ---------- state transitions ---------- */
      function selectCell(i, j) {
        st.mode = 'cell';
        st.sel = { i: i, j: j };
        applyState();
      }
      function showBoundary(kind, idx) {
        st.mode = 'boundary';
        st.bkind = kind;
        st.bidx = idx;
        applyState();
      }
      function toggleBoundary(kind, idx) {
        if (kind === 'w') st.w[idx] = st.w[idx] ? 0 : 1;
        else st.s[idx] = st.s[idx] ? 0 : 1;
        st.modified = true;
        recompute();
        renderBoard();
        updateSide();
      }
      function resetTiling() {
        const c = canonicalTiling(st.m);
        st.w = c.w; st.s = c.s; st.modified = false;
        st.mode = 'cell';
        recompute();
        renderBoard();
        updateSide();
      }
      function setM(v) {
        if (v === st.m) return;
        st.m = v;
        const c = canonicalTiling(v);
        st.w = c.w; st.s = c.s; st.modified = false;
        st.sel = { i: 0, j: 0 };
        st.mode = 'cell';
        recompute();
        renderBoard();
        updateSide();
      }

      /* ---------- events ---------- */
      function tileFrom(e) {
        let n = e.target;
        while (n && n !== boardEl) {
          if (n.classList && n.classList.contains('f2-tile')) return n;
          n = n.parentNode;
        }
        return null;
      }
      function onBoardHover(e) {
        if (!armed()) return;
        const t = tileFrom(e);
        if (!t) return;
        if (t.dataset.kind === 'w' || t.dataset.kind === 's') {
          if (st.mode !== 'boundary' || st.bkind !== t.dataset.kind || st.bidx !== +t.dataset.idx) showBoundary(t.dataset.kind, +t.dataset.idx);
        } else {
          const i = +t.dataset.i, j = +t.dataset.j;
          if (st.mode !== 'cell' || st.sel.i !== i || st.sel.j !== j) selectCell(i, j);
        }
      }
      boardEl.addEventListener('pointerover', onBoardHover);
      boardEl.addEventListener('pointermove', onBoardHover);
      boardEl.addEventListener('pointerleave', function () {
        if (st.mode === 'boundary') { st.mode = 'cell'; applyState(); }
      });
      boardEl.addEventListener('click', function (e) {
        const t = tileFrom(e);
        if (!t) return;
        if (t.dataset.kind === 'w' || t.dataset.kind === 's') toggleBoundary(t.dataset.kind, +t.dataset.idx);
        else selectCell(+t.dataset.i, +t.dataset.j);
      });
      boardEl.addEventListener('focusin', function (e) {
        const t = tileFrom(e);
        if (!t) return;
        if (t.dataset.kind === 'w' || t.dataset.kind === 's') showBoundary(t.dataset.kind, +t.dataset.idx);
        else selectCell(+t.dataset.i, +t.dataset.j);
      });
      boardEl.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
        const t = tileFrom(e);
        if (!t) return;
        e.preventDefault();
        if (t.dataset.kind === 'w' || t.dataset.kind === 's') toggleBoundary(t.dataset.kind, +t.dataset.idx);
        else selectCell(+t.dataset.i, +t.dataset.j);
      });
      mChips.forEach(function (btn) {
        const v = +btn.dataset.m;
        const hoverPick = function () { if (armed()) setM(v); };
        btn.addEventListener('pointerenter', hoverPick);
        btn.addEventListener('pointermove', hoverPick);
        btn.addEventListener('click', function () { setM(v); });
        btn.addEventListener('focus', function () { setM(v); });
      });
      resetBtn.addEventListener('click', function () { resetTiling(); });

      recompute();
      updateSide();
      renderBoard();
      readEl.innerHTML = cellReadout(st.sel.i, st.sel.j);
      applyState();

      /* ---------- responsive redraw ---------- */
      function scheduleRebuild() {
        if (rafId) return;
        rafId = requestAnimationFrame(function () { rafId = 0; renderBoard(); });
      }
      if (typeof ResizeObserver !== 'undefined') {
        ro = new ResizeObserver(function () {
          const w = boardEl.clientWidth || 0;
          if (Math.abs(w - lastBoardW) > 1) scheduleRebuild();
        });
        ro.observe(boardEl);
      }
      setLive(el, {
        resize: function () {
          root.classList.toggle('f2-narrow', (el.clientWidth || 720) < 600);
          scheduleRebuild();
        }
      });
      setCleanup(el, function () {
        if (rafId) cancelAnimationFrame(rafId);
        if (ro) { try { ro.disconnect(); } catch (e) { /* ignore */ } }
      });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };


  /* ======================================================================
   * 6. ch11-transfer — field trace turns two embeddings into Z + G + L
   * ====================================================================== */

  F['ch11-transfer'] = {
    caption: '域迹把两个嵌入相加，\\(\\sqrt2\\) 项相消：\\(T_n^++T_n^-=2A_n\\)。一个嵌入靠近开销大的共享目标 \\(Y_n\\)，另一个靠近开销小的整数张量 \\(V_n\\)，于是 \\(Y_n=(-V_n)+(2A_n)+L\\) 成为 \\(b=0,\\ q=1\\) 的双误差分解——第 9 章的几何下界就此落到整数张量上。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);

      const root = document.createElement('div');
      root.className = 'f2 f2-transfer';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 11 章 · 域迹转移：两个嵌入夹出双误差分解</div>',
          '<div class="f2-hint">悬停 / 点按卡片或色块，看它从哪来</div>',
        '</div>',

        '<div class="f2-tr-embeds">',
          '<div class="f2-tr-embed f2-tr-plus" data-hl="plusT" tabindex="0" role="button" aria-label="嵌入 +：T_n^+ = A_n + √2 B_n，靠近目标 Y_n">',
            '<div class="f2-tr-embed-head"><span class="f2-tr-embed-k">嵌入 +&nbsp;&nbsp;/&nbsp;&nbsp;恒等方向</span><span class="f2-tr-embed-side">√2 ↦ +√2</span></div>',
            '<div class="f2-tr-formula"><i>T</i><sub>n</sub><sup>+</sup> = <i>A</i><sub>n</sub> + √2 <i>B</i><sub>n</sub></div>',
            '<div class="f2-tr-embed-target"><span class="f2-pill">≈ <i>Y</i><sub>n</sub></span><span>共享标签积 · 目标 · 开销大（3n/2）</span></div>',
            '<div class="f2-tr-embed-err"><span class="err-k">误差</span><span class="err-l"><i>Y</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>+</sup> = o(‖<i>Y</i><sub>n</sub>‖<sub>F</sub>)</span></div>',
          '</div>',
          '<div class="f2-tr-embed f2-tr-minus" data-hl="minusT" tabindex="0" role="button" aria-label="嵌入 −：T_n^- = A_n − √2 B_n，靠近整数张量 V_n">',
            '<div class="f2-tr-embed-head"><span class="f2-tr-embed-k">嵌入 −&nbsp;&nbsp;/&nbsp;&nbsp;共轭方向</span><span class="f2-tr-embed-side">√2 ↦ −√2</span></div>',
            '<div class="f2-tr-formula"><i>T</i><sub>n</sub><sup>−</sup> = <i>A</i><sub>n</sub> − √2 <i>B</i><sub>n</sub></div>',
            '<div class="f2-tr-embed-target"><span class="f2-pill">≈ <i>V</i><sub>n</sub></span><span>整数张量 · 范数可任意大，但开销小</span></div>',
            '<div class="f2-tr-embed-err"><span class="err-k">误差</span><span class="err-l"><i>V</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>−</sup> = o(‖<i>Y</i><sub>n</sub>‖<sub>F</sub>)</span></div>',
          '</div>',
        '</div>',

        '<div class="f2-tr-band" data-hl="sum" tabindex="0" role="button" aria-label="两个嵌入相加：T_n^+ + T_n^- = 2 A_n，√2 项相消">',
          '<span class="f2-tr-band-k">相加</span>',
          '<span class="f2-tr-band-f"><i>T</i><sub>n</sub><sup>+</sup> + <i>T</i><sub>n</sub><sup>−</sup> = 2<i>A</i><sub>n</sub></span>',
          '<span class="f2-tr-band-note">√2 <i>B</i><sub>n</sub> 相消 · <i>A</i><sub>n</sub> 整数 ⇒ 2<i>A</i><sub>n</sub> 是偶整数张量</span>',
        '</div>',
        '<div class="f2-tr-down" aria-hidden="true"><svg width="14" height="16" viewBox="0 0 14 16" fill="none"><path d="M7 1v12M2.6 9.2 7 13.6l4.4-4.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg></div>',

        '<div class="f2-tr-eqrow">',
          '<div class="f2-tr-lhs"><i>Y</i><sub>n</sub> =</div>',
          '<div class="f2-blk f2-blk-z" data-hl="Z" tabindex="0" role="button" aria-label="Z = −V_n：整数张量，b = 0">',
            '<div class="f2-blk-head"><span class="f2-blk-k">Z</span><span class="f2-blk-role">整数近似</span></div>',
            '<div class="f2-blk-f">−<i>V</i><sub>n</sub></div>',
            '<div class="f2-blk-tag">整数张量 · b = 0</div>',
          '</div>',
          '<div class="f2-tr-op">+</div>',
          '<div class="f2-blk f2-blk-gold" data-hl="G" tabindex="0" role="button" aria-label="G = 2A_n：偶整数张量，q = 1">',
            '<div class="f2-blk-head"><span class="f2-blk-k">G</span><span class="f2-blk-role">可整除误差</span></div>',
            '<div class="f2-blk-f">2<i>A</i><sub>n</sub></div>',
            '<div class="f2-blk-tag">偶整数 · q = 1</div>',
          '</div>',
          '<div class="f2-tr-op">+</div>',
          '<div class="f2-blk f2-blk-l" data-hl="L" tabindex="0" role="button" aria-label="L = (Y_n − T_n^+) + (V_n − T_n^-)：相对误差 o(‖Y_n‖)">',
            '<div class="f2-blk-head"><span class="f2-blk-k">L</span><span class="f2-blk-role">范数误差</span></div>',
            '<div class="f2-blk-f f2-blk-f2">(<i>Y</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>+</sup>) + (<i>V</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>−</sup>)</div>',
            '<div class="f2-blk-tag">相对 ‖Y<sub>n</sub>‖<sub>F</sub> 为 o(1)</div>',
          '</div>',
        '</div>',

        '<div class="fig-readout f2-tr-readout" aria-live="polite">',
          '<div class="f2-tr-readnote"></div>',
          '<div class="f2-tr-concl"><span class="f2-tr-concl-k">定理 11.2 的结论</span><span class="f2-tr-concl-f">lim inf<sub>n→∞</sub> <i>P</i>(<i>V</i><sub>n</sub>)/<i>n</i> ≥ <i>w</i>(<i>Y</i>)</span></div>',
        '</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);
      root.classList.toggle('f2-narrow', (el.clientWidth || 720) < 520);
      root.style.setProperty('--f2-read-accent', P.border);

      const readEl = root.querySelector('.f2-tr-readout');
      const noteEl = root.querySelector('.f2-tr-readnote');
      const items = Array.prototype.slice.call(root.querySelectorAll('[data-hl]'));

      const TARGETS = {
        plusT: ['plusT', 'L'],
        minusT: ['minusT', 'Z', 'L'],
        sum: ['sum', 'plusT', 'minusT', 'G'],
        Z: ['Z', 'minusT'],
        G: ['G', 'sum'],
        L: ['L', 'plusT', 'minusT']
      };
      const ACCENT = {
        plusT: P.blue, minusT: P.red, sum: P.gold, Z: P.red, G: P.gold, L: P.blue
      };
      const TEXT = {
        'default': '两个嵌入相加消去 √2：靠近开销大目标 <i>Y</i><sub>n</sub> 的 <i>T</i><sub>n</sub><sup>+</sup> 与靠近整数张量 <i>V</i><sub>n</sub> 的 <i>T</i><sub>n</sub><sup>−</sup>，拼成 b = 0、q = 1 的双误差分解，于是第 9 章的几何下界落到 <i>V</i><sub>n</sub> 上。',
        plusT: '<b>嵌入 +</b> 把开销大的共享目标 <i>Y</i><sub>n</sub> 夹到 o(‖<i>Y</i><sub>n</sub>‖<sub>F</sub>) 以内。它不给出 Z，只贡献范数误差 L 的第一项 <i>Y</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>+</sup>。',
        minusT: '<b>嵌入 −</b> 靠近一个整数张量 <i>V</i><sub>n</sub>。误差仍相对 ‖<i>Y</i><sub>n</sub>‖<sub>F</sub> 趋零，而不是相对 ‖<i>V</i><sub>n</sub>‖<sub>F</sub>——所以 <i>V</i><sub>n</sub> 可以任意大。',
        sum: '<b>相加</b>：<i>T</i><sub>n</sub><sup>+</sup> + <i>T</i><sub>n</sub><sup>−</sup> = 2<i>A</i><sub>n</sub>，√2 <i>B</i><sub>n</sub> 相消。整数数组 <i>A</i><sub>n</sub> 让 2<i>A</i><sub>n</sub> 成为偶整数张量，正好充当 G（q = 1）。',
        Z: '<b>Z = −V<sub>n</sub></b> 是整数张量（b = 0），来自嵌入 −。P(Z) = P(V<sub>n</sub>)，正是定理要下界的对象；它只负责“整数”，不负责靠近 Y<sub>n</sub>。',
        G: '<b>G = 2A<sub>n</sub></b> 的每个分量都被 2 整除，故 q = 1。它只是把两个嵌入的和记下来，不承担任何逼近误差。',
        L: '<b>L</b> = (<i>Y</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>+</sup>) + (<i>V</i><sub>n</sub> − <i>T</i><sub>n</sub><sup>−</sup>)：两处误差都相对 ‖<i>Y</i><sub>n</sub>‖<sub>F</sub> 是 o(1)，所以 ‖<i>L</i>‖<sub>F</sub>/‖<i>Y</i><sub>n</sub>‖<sub>F</sub> → 0。第二次误差按 ‖<i>Y</i><sub>n</sub>‖<sub>F</sub> 计，不是按 ‖<i>V</i><sub>n</sub>‖<sub>F</sub>。'
      };

      let hoverId = null, pinned = null, activeId = '__none__';
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };

      function apply(id) {
        const targets = id ? TARGETS[id] : [];
        root.classList.toggle('is-focusing', !!id);
        items.forEach(function (n) {
          n.classList.toggle('is-hl', !!id && targets.indexOf(n.getAttribute('data-hl')) !== -1);
        });
        noteEl.innerHTML = TEXT[id || 'default'];
        readEl.style.setProperty('--f2-read-accent', id && ACCENT[id] ? ACCENT[id] : P.border);
      }
      function render() {
        const id = hoverId || pinned || null;
        if (id === activeId) return;
        activeId = id || '__none__';
        apply(id);
      }
      function setHover(id) { hoverId = id; render(); }
      function togglePin(id) { pinned = (pinned === id) ? null : id; render(); }

      items.forEach(function (n) {
        const id = n.getAttribute('data-hl');
        const hoverPick = function () { if (armed()) setHover(id); };
        n.addEventListener('pointerenter', hoverPick);
        n.addEventListener('pointermove', hoverPick);
        n.addEventListener('pointerleave', function () { if (hoverId === id) setHover(null); });
        n.addEventListener('click', function () { togglePin(id); });
        n.addEventListener('focus', function () { setHover(id); });
        n.addEventListener('blur', function () { if (hoverId === id) setHover(null); });
        n.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); togglePin(id); }
        });
      });
      root.addEventListener('click', function (e) {
        const t = e.target && e.target.closest ? e.target.closest('[data-hl]') : null;
        if (!t && pinned) { pinned = null; render(); }
      });
      root.addEventListener('pointerleave', function () { hoverId = null; render(); });

      render();

      setLive(el, {
        resize: function () {
          root.classList.toggle('f2-narrow', (el.clientWidth || 720) < 520);
        }
      });
      setCleanup(el, function () { /* no external listeners */ });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };


  /* ======================================================================
   * 7. ch12-slicerank — arithmetic lower bound on slice rank
   *    sr(Z) >= (1/27) d^{1/2 - 9t/2},  t < 1.
   *    t = log2(1 + 3||L||_F/sqrt(d)) + b/(b+q).
   * ====================================================================== */

  const SR_D = [
    { d: 1e3, label: '10³', exp: '3', key: 'teal' },
    { d: 1e6, label: '10⁶', exp: '6', key: 'blue' },
    { d: 1e9, label: '10⁹', exp: '9', key: 'orchid' }
  ];
  function srExpo(t) { return 0.5 - 4.5 * t; }
  function srBound(d, t) { return Math.pow(d, srExpo(t)) / 27; }
  const SR_TMAX = 0.12;

  F['ch12-slicerank'] = {
    caption: '定向分组把 \\(\\log r\\) 的系数从 \\(3/2\\) 降到 \\(1\\)：把孤立同一站点的 slice 按另一个站点展开，只需两条线。与平面双误差下界相抵，得到 \\(\\operatorname{sr}(Z)\\ge\\frac1{27}d^{1/2-9t/2}\\)；\\(t=0\\) 时精确值是 \\(d\\)，定理只给 \\(\\sqrt d/27\\)，这是为鲁棒性产生的尖锐度。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);
      const narrow = (el.clientWidth || 720) < 560;

      const chartH = narrow ? 258 : 260;

      const root = document.createElement('div');
      root.className = 'f2 f2-sr';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 12 章 · 切片秩的算术下界&nbsp;&nbsp;t &lt; 1/9 才保持增长</div>',
          '<div class="chips f2-chips" role="group" aria-label="定位误差参数 t">',
            '<span class="chips-label">定位 t</span>',
            '<button type="button" class="chip" data-t="0" aria-pressed="false">0</button>',
            '<button type="button" class="chip" data-t="0.05555555555555555" aria-pressed="false">1/18</button>',
            '<button type="button" class="chip" data-t="0.08333333333333333" aria-pressed="false">1/12</button>',
            '<button type="button" class="chip" data-t="0.1111111111111111" aria-pressed="false">1/9</button>',
          '</div>',
        '</div>',
        '<div class="f2-sr-chart" role="img" aria-label="三条对数刻度曲线：d=10³、10⁶、10⁹ 的切片秩下界随 t 下降，在 t=1/9 汇于 1/27"></div>',
        '<div class="f2-sr-formula">',
          '<span><b>r</b> ≥ (1/27) · d<sup>1/2 − 9t/2</sup></span>',
          '<span>t = log<sub>2</sub>(1 + 3‖L‖<sub>F</sub>/√d) + b/(b + q)</span>',
        '</div>',
        '<div class="fig-readout f2-sr-readout" aria-live="polite"></div>',
        '<div class="f2-note"><b>读法</b>：r &lt; 1 时对整数 slice 秩已无约束（非零 Z 的 slice 秩至少为 1），r = 1 的点线标出这个平凡边界。t 每增大一点，指数 1/2 − 9t/2 就被侵蚀一点；t = 1/9 时指数归零，三条曲线一起落到 1/27 ≈ 0.037。习题 12.1 取 d = 2<sup>40</sup>、t = 1/18 时指数为 1/4，下界 ⌈2<sup>10</sup>/27⌉ = 38。</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);
      root.classList.toggle('f2-narrow', narrow);

      const chartEl = root.querySelector('.f2-sr-chart');
      chartEl.style.height = chartH + 'px'; /* keep the box stable under Plotly responsive resize */
      const readEl = root.querySelector('.f2-sr-readout');
      const chips = Array.prototype.slice.call(root.querySelectorAll('.chip'));
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };
      const COLORS = SR_D.map(function (x) { return P[x.key]; });
      const state = { pinned: 0, hover: null, active: '__none__' };

      /* ---- traces ---- */
      const xGrid = [];
      for (let i = 0; i <= 150; i++) xGrid.push(+(i * SR_TMAX / 150).toFixed(5));
      const YMIN = 0.009, YMAX = 5000;
      const T_LINE = 1 / 9;
      const CURVE0 = 4, CURSOR = 8;

      function buildTraces(activeT) {
        const traces = [
          { /* 0 — power-growth region t < 1/9 */
            type: 'scatter', mode: 'lines', x: [-0.0015, T_LINE, T_LINE, -0.0015], y: [YMIN, YMIN, YMAX, YMAX],
            fill: 'toself', fillcolor: rgba(P.blue, 0.055), line: { width: 0, color: 'rgba(0,0,0,0)' },
            hoverinfo: 'skip', showlegend: false
          },
          { /* 1 — decaying region t > 1/9 */
            type: 'scatter', mode: 'lines', x: [T_LINE, SR_TMAX + 0.0015, SR_TMAX + 0.0015, T_LINE], y: [YMIN, YMIN, YMAX, YMAX],
            fill: 'toself', fillcolor: rgba(P.orange, 0.045), line: { width: 0, color: 'rgba(0,0,0,0)' },
            hoverinfo: 'skip', showlegend: false
          },
          { /* 2 — t = 1/9 (stops below the top annotation band) */
            type: 'scatter', mode: 'lines', x: [T_LINE, T_LINE], y: [YMIN, 210],
            line: { color: P.orange, width: 1.3, dash: 'dash' }, hoverinfo: 'skip', showlegend: false
          },
          { /* 3 — r = 1 */
            type: 'scatter', mode: 'lines', x: [0, SR_TMAX], y: [1, 1],
            line: { color: mix(P.muted, P.ink, 0.2), width: 1.15, dash: 'dot' }, hoverinfo: 'skip', showlegend: false
          }
        ];
        SR_D.forEach(function (row, idx) {
          traces.push({ /* 4..6 — lower bounds */
            type: 'scatter', mode: 'lines', x: xGrid,
            y: xGrid.map(function (t) { return srBound(row.d, t); }),
            line: { color: P[row.key], width: 2.6, shape: 'spline', smoothing: 0.6 },
            name: 'd = ' + row.label,
            hovertemplate: 'd = ' + row.label + '　r ≥ %{y:.4g}<extra></extra>',
            showlegend: false
          });
        });
        traces.push({ /* 7 — special dots: t=0 for three d, plus the meeting point */
          type: 'scatter', mode: 'markers',
          x: [0, 0, 0, T_LINE],
          y: [srBound(1e3, 0), srBound(1e6, 0), srBound(1e9, 0), 1 / 27],
          marker: { size: [8, 8, 8, 9.5], color: [P.teal, P.blue, P.orchid, P.ink], line: { color: P.surface, width: 1.6 } },
          hoverinfo: 'skip', showlegend: false
        });
        traces.push({ /* 8 — cursor ring at pinned / default t */
          type: 'scatter', mode: 'markers',
          x: [activeT, activeT, activeT],
          y: [srBound(1e3, activeT), srBound(1e6, activeT), srBound(1e9, activeT)],
          marker: { symbol: 'circle-open', size: 15, color: 'rgba(0,0,0,0)', line: { color: mix(P.ink, P.bg, 0.1), width: 1.6 } },
          hoverinfo: 'skip', showlegend: false
        });
        return traces;
      }

      function buildAnnotations() {
        const fs = narrow ? 9.3 : 10.3;
        const labelFont = function (c) { return { family: FONT, size: fs, color: c }; };
        /* NOTE: on a log y-axis Plotly positions annotations in log10
           coordinates, so every data-space height is wrapped in log10(). */
        const logy = Math.log10;
        const anns = [
          {
            x: -0.001, y: logy(YMAX * 0.92), xref: 'x', yref: 'y', showarrow: false, xanchor: 'left', yanchor: 'top',
            text: narrow ? 't &lt; 1/9：指数 &gt; 0，随 d 增长' : 't &lt; 1/9：指数 1/2 − 9t/2 &gt; 0，下界随 d 幂次增长',
            bgcolor: P.surface, borderpad: 1.5, font: labelFont(mix(P.blue, P.ink, 0.3))
          },
          {
            x: 0.1198, y: logy(760), xref: 'x', yref: 'y', showarrow: false, xanchor: 'right', yanchor: 'middle',
            text: narrow ? 't &gt; 1/9：指数为负' : 't &gt; 1/9：指数为负，随 d 不再增长',
            bgcolor: P.surface, borderpad: 1.5, font: labelFont(mix(P.orange, P.ink, 0.25))
          },
          {
            x: 0.1092, y: logy(0.0205), xref: 'x', yref: 'y', showarrow: false, xanchor: 'right', yanchor: 'middle',
            text: narrow ? '1/9：三线同落 1/27' : 't = 1/9：三线同落 1/27 ≈ 0.037',
            bgcolor: P.surface, borderpad: 1.5, font: labelFont(mix(P.inkSoft, P.ink, 0.2))
          },
          {
            x: 0.1198, y: logy(1.82), xref: 'x', yref: 'y', showarrow: false, xanchor: 'right', yanchor: 'middle',
            text: narrow ? 'r = 1（平凡线）' : 'r = 1：下界不足 1，已无信息',
            bgcolor: P.surface, borderpad: 1.5, font: labelFont(P.muted)
          }
        ];
        /* direct labels at the t = 0 ends */
        SR_D.forEach(function (row) {
          let yy = srBound(row.d, 0);
          if (row.d === 1e3) yy = 1.5;
          anns.push({
            x: 0.0038, y: logy(yy), xref: 'x', yref: 'y', showarrow: false, xanchor: 'left', yanchor: 'middle',
            text: 'd = ' + row.label,
            bgcolor: P.surface, borderpad: 1,
            font: { family: FONT, size: narrow ? 9.2 : 10.2, color: mix(P[row.key], P.ink, 0.22) }
          });
        });
        return anns;
      }

      function layoutFor() {
        return {
          paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 },
          height: chartH,
          margin: narrow ? { l: 42, r: 8, t: 25, b: 40 } : { l: 58, r: 14, t: 26, b: 42 },
          showlegend: false, hovermode: 'x unified', dragmode: false,
          hoverdistance: 60,
          xaxis: {
            range: [-0.0015, SR_TMAX + 0.0015], tickmode: 'array',
            tickvals: [0, 0.02, 0.04, 0.06, 0.08, 0.10, 0.12],
            ticktext: ['0', '0.02', '0.04', '0.06', '0.08', '0.10', '0.12'],
            hoverformat: '.4f',
            tickfont: { size: narrow ? 9.6 : 10.8, color: P.muted },
            gridcolor: P.grid, gridwidth: 1, zeroline: false, showline: false,
            ticks: 'outside', ticklen: 3, tickcolor: P.border, fixedrange: true,
            showspikes: true, spikemode: 'across', spikesnap: 'cursor', spikedash: 'dot', spikethickness: 1, spikecolor: rgba(P.ink, 0.35),
            title: { text: '误差参数 t', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          yaxis: {
            type: 'log', range: [Math.log10(YMIN), Math.log10(YMAX)],
            tickmode: 'array', tickvals: [0.01, 0.1, 1, 10, 100, 1000],
            ticktext: ['0.01', '0.1', '1', '10', '100', '1000'],
            tickfont: { size: narrow ? 9.6 : 10.8, color: P.muted },
            gridcolor: P.grid, gridwidth: 1, zeroline: false, showline: false,
            ticks: 'outside', ticklen: 3, tickcolor: P.border, fixedrange: true,
            title: { text: narrow ? 'r 下界（对数）' : 'slice 秩下界 r（对数刻度）', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          hoverlabel: { bgcolor: P.surface, bordercolor: P.border, font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 }, align: 'left' },
          annotations: buildAnnotations()
        };
      }

      /* ---- readout ---- */
      const FRACS = [
        { v: 0, s: '0' }, { v: 1 / 18, s: '1/18' }, { v: 1 / 12, s: '1/12' }, { v: 1 / 9, s: '1/9' }
      ];
      function tText(t) {
        let out = t.toFixed(4);
        for (let i = 0; i < FRACS.length; i++) {
          if (Math.abs(t - FRACS[i].v) < 6e-5) { out += '（' + FRACS[i].s + '）'; break; }
        }
        return out;
      }
      function updateReadout(t) {
        const expo = srExpo(t);
        const expCls = expo > 1e-9 ? ' is-pos' : (expo < -1e-9 ? ' is-neg' : '');
        let ds = '';
        SR_D.forEach(function (row) {
          const r = srBound(row.d, t);
          const vac = r < 1;
          ds += '<span class="f2-sr-d' + (vac ? ' is-vac' : '') + '"><i class="dsw" style="background:' + P[row.key] + '"></i>d = ' + row.label + ' <span class="dv">r ≥ ' + fmtG(r, 4) + '</span>' + (vac ? '<span class="f2-tag-vac">· 平凡</span>' : '') + '</span>';
        });
        let verdict;
        if (expo > 1e-9) {
          verdict = '<b>指数 ' + expo.toFixed(4) + ' &gt; 0</b>：下界仍随 d 幂次增长。标着“平凡”的值不足 1，对整数 slice 秩不构成额外约束（至少有 1 条）。';
        } else if (expo < -1e-9) {
          verdict = '<b>指数 ' + expo.toFixed(4) + ' &lt; 0</b>：下界 ≤ 1/27 &lt; 1，随 d 增大反而更小，对整数 slice 秩已无信息。';
        } else {
          verdict = '<b>指数 = 0</b>：三条曲线汇于 1/27 ≈ 0.037 &lt; 1，下界不再随 d 增长，也不排除任何 slice 秩 ≥ 1 的非零 Z。';
        }
        readEl.innerHTML = [
          '<div class="f2-sr-row">',
            '<div class="f2-sr-kv"><span class="k">误差参数 t</span><span class="v">' + tText(t) + '</span></div>',
            '<div class="f2-sr-kv"><span class="k">指数 1/2 − 9t/2</span><span class="v' + expCls + '">' + (expo > 0 ? '+' : '') + expo.toFixed(4) + '</span></div>',
            '<div class="f2-sr-ds">' + ds + '</div>',
          '</div>',
          '<div class="f2-sr-verdict">' + verdict + '</div>'
        ].join('');
      }
      function syncChips() {
        chips.forEach(function (b) {
          const on = Math.abs(+b.dataset.t - state.pinned) < 1e-9;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      function refresh() {
        const key = (state.hover == null ? 'p' : 'h') + (state.hover == null ? state.pinned : state.hover);
        if (key === state.active) return;
        state.active = key;
        updateReadout(state.hover == null ? state.pinned : state.hover);
      }

      if (!window.Plotly || !window.Plotly.newPlot) {
        chartEl.innerHTML = '<div class="f2-note">Plotly 未加载，无法绘制切片秩曲线。</div>';
        updateReadout(0);
        return;
      }
      const gd = chartEl;
      Plotly.newPlot(gd, buildTraces(state.pinned), layoutFor(), { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false });
      gd.on('plotly_hover', function (ev) {
        if (!ev || !ev.points || !ev.points.length) return;
        state.hover = +ev.points[0].x;
        refresh();
      });
      gd.on('plotly_unhover', function () {
        state.hover = null;
        refresh();
      });

      function pinT(t) {
        if (Math.abs(state.pinned - t) > 1e-12) {
          state.pinned = t;
          syncChips();
          try {
            Plotly.restyle(gd, {
              x: [[t, t, t]],
              y: [[srBound(1e3, t), srBound(1e6, t), srBound(1e9, t)]]
            }, [CURSOR]);
          } catch (e) { /* ignore */ }
        }
        if (state.hover == null) { state.active = '__none__'; refresh(); }
      }
      chips.forEach(function (btn) {
        const t = +btn.dataset.t;
        const hoverPick = function () { if (armed()) pinT(t); };
        btn.addEventListener('pointerenter', hoverPick);
        btn.addEventListener('pointermove', hoverPick);
        btn.addEventListener('click', function () { pinT(t); });
        btn.addEventListener('focus', function () { pinT(t); });
      });

      syncChips();
      updateReadout(state.pinned);
      state.active = 'p' + state.pinned;

      setLive(el, {
        resize: function () {
          if (((el.clientWidth || 720) < 560) !== narrow) {
            try { F['ch12-slicerank'].mount(el, ctx); } catch (e) { /* ignore */ }
          }
        }
      });
      setCleanup(el, function () {
        try {
          if (gd.removeAllListeners) {
            gd.removeAllListeners('plotly_hover');
            gd.removeAllListeners('plotly_unhover');
          }
        } catch (e) { /* ignore */ }
        try { if (window.Plotly && Plotly.purge) Plotly.purge(gd); } catch (e) { /* ignore */ }
      });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };

  /* ======================================================================
   * 8. ch13-adelic — the product formula as a zero-sum ledger of places
   *    log2|x|_inf + sum_p log2|x|_p = 0,  |x|_p = p^{-v_p(x)}.
   * ====================================================================== */

  const AD_XS = [
    { key: '40', label: '40', num: 40, den: 1, factor: '= 2<sup>3</sup> · 5' },
    { key: '45/28', label: '45/28', num: 45, den: 28, factor: '= 3<sup>2</sup> · 5 / (2<sup>2</sup> · 7)' },
    { key: '3/5', label: '3/5', num: 3, den: 5, factor: '= 3 / 5' },
    { key: '1/8', label: '1/8', num: 1, den: 8, factor: '= 2<sup>−3</sup>' }
  ];
  function primeFactorsOf(n) {
    const out = [];
    let m = n;
    for (let p = 2; p * p <= m; p++) {
      if (m % p === 0) { out.push(p); while (m % p === 0) m /= p; }
    }
    if (m > 1) out.push(m);
    return out;
  }
  function vpOfInt(n, p) { let e = 0; while (n % p === 0) { n /= p; e++; } return e; }
  function signedFixed(v, d, minus) {
    const sign = v >= 0 ? '+' : (minus === '−' ? '−' : '-');
    return sign + Math.abs(v).toFixed(d);
  }
  function adelicPlaces(x) {
    const places = [];
    const infVal = x.num / x.den;
    let infAbs;
    if (x.den === 1) infAbs = String(x.num);
    else infAbs = x.num + '/' + x.den + ' ≈ ' + String(Number(infVal.toPrecision(4)));
    places.push({
      place: '∞', kind: 'inf', bits: Math.log2(infVal),
      absText: infAbs, vpText: '普通绝对值（阿基米德位点）'
    });
    const ps = Array.from(new Set(primeFactorsOf(x.num).concat(primeFactorsOf(x.den)))).sort(function (a, b) { return a - b; });
    ps.forEach(function (p) {
      const vp = vpOfInt(x.num, p) - vpOfInt(x.den, p);
      if (vp === 0) return;
      let absText;
      if (vp > 0) absText = '1/' + p + (vp > 1 ? '<sup>' + vp + '</sup>' : '');
      else absText = String(Math.pow(p, -vp));
      places.push({
        place: String(p), kind: 'p', p: p, vp: vp, bits: -vp * Math.log2(p),
        absText: absText,
        vpText: 'v_' + p + '(x) = ' + (vp > 0 ? '+' + vp : String(vp).replace('-', '−')),
        vpPlain: vp
      });
    });
    return places;
  }

  F['ch13-adelic'] = {
    caption: '普通大小与各素数处的 \\(p\\)-adic 大小精确抵消：\\(\\log|x|_\\infty+\\sum_p\\log|x|_p=0\\)。第 13 章把这一零和会计搬到张量上，定义高度 \\(h(T)=\\sum_v\\log F_v(T)\\)，作为阿黛尔比较的全局总量。',

    mount: function (el, ctx) {
      runCleanup(el);
      el.innerHTML = '';
      ensureStyle();
      const P = readPalette(ctx);
      const narrow = (el.clientWidth || 720) < 560;
      const DATA = {};
      AD_XS.forEach(function (x) {
        const places = adelicPlaces(x);
        const sum = places.reduce(function (a, p) { return a + p.bits; }, 0);
        DATA[x.key] = { x: x, places: places, sum: sum, residual: Math.abs(sum) };
      });
      let curKey = '40';
      const chartH = narrow ? 270 : 284;

      const root = document.createElement('div');
      root.className = 'f2 f2-ad';
      root.innerHTML = [
        '<div class="f2-top">',
          '<div class="f2-kicker">第 13 章 · 乘积公式：所有位点的对数大小之和为零</div>',
          '<div class="chips f2-chips" role="group" aria-label="选择有理数 x">',
            '<span class="chips-label">x</span>',
            AD_XS.map(function (x) { return '<button type="button" class="chip" data-x="' + x.key + '" aria-pressed="false">' + x.label + '</button>'; }).join(''),
          '</div>',
        '</div>',
        '<div class="f2-ad-chart" role="img" aria-label="各阿基米德位点与素数位点的 log2 贡献柱状图：正贡献与负贡献相加为零"></div>',
        '<div class="fig-readout f2-ad-readout" aria-live="polite"></div>',
        '<div class="f2-note">各柱只列非零贡献的位点；<b>Σ = 0</b> 就是乘积公式。把 <i>x</i> 换成张量 <i>T</i>、把每一项换成 log F<sub>v</sub>(T)，得到的高度 h(T) = Σ<sub>v</sub> log F<sub>v</sub>(T) 就是第 13 章阿黛尔比较的全局总量。</div>'
      ].join('');
      el.appendChild(root);
      applyVars(root, P);
      root.classList.toggle('f2-narrow', narrow);

      const chartEl = root.querySelector('.f2-ad-chart');
      chartEl.style.height = chartH + 'px'; /* keep the box stable under Plotly responsive resize */
      const readEl = root.querySelector('.f2-ad-readout');
      const chips = Array.prototype.slice.call(root.querySelectorAll('.chip'));
      const armAt = nowMs() + 280;
      const armed = function () { return nowMs() >= armAt; };

      const Y_RANGE = [-4.05, 6.5];
      const Y_TICKS = [-3, -2, -1, 0, 1, 2, 3, 4, 5];
      const POS_COLOR = P.blue, NEG_COLOR = P.orange;

      function tracesFor(d) {
        const places = d.places;
        function mk(arr, color, name) {
          return {
            type: 'bar', name: name, x: arr.map(function (p) { return p.place; }), y: arr.map(function (p) { return p.bits; }),
            customdata: arr.map(function (p) { return [p.absText, p.vpText, signedFixed(p.bits, 4, '−')]; }),
            marker: { color: color, line: { width: 0 } },
            text: arr.map(function (p) { return signedFixed(p.bits, 2, '−'); }),
            textposition: 'outside', cliponaxis: false,
            textfont: { family: FONT, size: narrow ? 9.2 : 10.2, color: P.muted },
            width: 0.5,
            hovertemplate: '<b>位点 %{x}</b><br>|x|_v = %{customdata[0]}<br>%{customdata[1]}<br>贡献 = %{customdata[2]} bits<extra></extra>'
          };
        }
        return [
          mk(places.filter(function (p) { return p.bits > 0; }), POS_COLOR, '正贡献 · |x|_v > 1'),
          mk(places.filter(function (p) { return p.bits < 0; }), NEG_COLOR, '负贡献 · |x|_v < 1')
        ];
      }

      function layoutFor(d) {
        return {
          paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 },
          height: chartH,
          margin: narrow ? { l: 44, r: 8, t: 40, b: 36 } : { l: 58, r: 14, t: 40, b: 38 },
          barmode: 'overlay', bargap: 0.46, dragmode: false, hovermode: 'closest',
          legend: {
            orientation: 'h', x: 0.5, xanchor: 'center', y: 1.135, yanchor: 'top',
            font: { family: FONT, size: narrow ? 9.5 : 10.5, color: P.muted },
            bgcolor: 'rgba(0,0,0,0)', traceorder: 'normal', itemsizing: 'constant'
          },
          xaxis: {
            type: 'category', categoryorder: 'array', categoryarray: d.places.map(function (p) { return p.place; }),
            tickfont: { size: narrow ? 12 : 13, color: P.ink },
            ticks: 'outside', ticklen: 3, tickwidth: 1, tickcolor: P.border,
            showgrid: false, zeroline: false, showline: false, fixedrange: true,
            title: { text: '位点 v', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          yaxis: {
            range: Y_RANGE, tickmode: 'array', tickvals: Y_TICKS,
            tickfont: { size: narrow ? 9.6 : 10.8, color: P.muted },
            gridcolor: P.grid, gridwidth: 1, zeroline: true, zerolinecolor: P.inkSoft, zerolinewidth: 1.2,
            showline: false, ticks: 'outside', ticklen: 3, tickcolor: P.border, fixedrange: true,
            title: { text: narrow ? 'log₂|x|_v（bits）' : 'log₂|x|_v（bits）', font: { size: narrow ? 10 : 11, color: P.muted }, standoff: 6 }
          },
          hoverlabel: { bgcolor: P.surface, bordercolor: P.border, font: { family: FONT, color: P.ink, size: narrow ? 10.5 : 12 }, align: 'left' }
        };
      }

      function updateReadout(key) {
        const d = DATA[key], x = d.x;
        const terms = d.places.map(function (p) {
          return '<span class="' + (p.bits > 0 ? 't-pos' : 't-neg') + '">' + signedFixed(p.bits, 4, '−') + '</span>';
        }).join(' ');
        const residualText = d.residual === 0 ? '0' : sciHTML(d.residual, 2);
        readEl.innerHTML = [
          '<div class="f2-ad-toprow">',
            '<div class="f2-ad-ident"><span class="f2-ad-x">x = ' + x.label + '</span><span class="f2-ad-fact">' + x.factor + '</span></div>',
            '<div class="f2-ad-zero"><b>Σ = 0.0000</b><span>浮点残差 ' + residualText + ' &lt; 10<sup>−12</sup></span></div>',
          '</div>',
          '<div class="f2-ad-terms"><span class="t-eq">各柱贡献</span> ' + terms + ' <span class="t-eq">=</span> <span class="t-sum">0.0000</span></div>'
        ].join('');
      }
      function syncChips() {
        chips.forEach(function (b) {
          const on = b.dataset.x === curKey;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }

      if (!window.Plotly || !window.Plotly.newPlot) {
        chartEl.innerHTML = '<div class="f2-note">Plotly 未加载，无法绘制柱状图。</div>';
        updateReadout(curKey);
        return;
      }
      const gd = chartEl;
      Plotly.newPlot(gd, tracesFor(DATA[curKey]), layoutFor(DATA[curKey]), { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false });
      syncChips();
      updateReadout(curKey);

      function setX(key) {
        if (key === curKey || !DATA[key]) return;
        curKey = key;
        syncChips();
        const d = DATA[key];
        try {
          Plotly.react(gd, tracesFor(d), layoutFor(d), { responsive: true, displayModeBar: false, displaylogo: false, scrollZoom: false });
        } catch (e) { /* ignore */ }
        updateReadout(key);
      }
      chips.forEach(function (btn) {
        const key = btn.dataset.x;
        const hoverPick = function () { if (armed()) setX(key); };
        btn.addEventListener('pointerenter', hoverPick);
        btn.addEventListener('pointermove', hoverPick);
        btn.addEventListener('click', function () { setX(key); });
        btn.addEventListener('focus', function () { setX(key); });
      });

      setLive(el, {
        resize: function () {
          if (((el.clientWidth || 720) < 560) !== narrow) {
            try { F['ch13-adelic'].mount(el, ctx); } catch (e) { /* ignore */ }
          }
        }
      });
      setCleanup(el, function () {
        try { if (window.Plotly && Plotly.purge) Plotly.purge(gd); } catch (e) { /* ignore */ }
      });
    },

    resize: function (el) {
      const inst = LIVE.get(el);
      if (inst && typeof inst.resize === 'function') inst.resize();
    }
  };

  /* Give the page shell a cleanup hook for remounts (theme switch, resize).
     runCleanup purges Plotly graphs, disconnects observers and removes
     event listeners owned by the figure instance. */
  ['ch8-impostor', 'ch9-budget', 'ch10-tiling', 'ch11-transfer', 'ch12-slicerank', 'ch13-adelic'].forEach(function (key) {
    const def = F[key];
    if (def) def.destroy = function (el) { runCleanup(el); };
  });
})();
