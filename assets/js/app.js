/* ==========================================================================
   Arithmetic Tensor Geometry · 中文可视化导读 — app.js
   Vanilla JS. No build step. Handles: theme + KaTeX macros/re-render,
   catalog scrollspy, contextual marginalia, hover tooltips, resizable
   panels, mobile drawers, figure mounting, annotated code lab, glossary.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ *
   * 0. helpers & palette
   * ------------------------------------------------------------------ */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var docEl = document.documentElement;
  var body = document.body;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ATG = (window.ATG = window.ATG || {});
  ATG.figures = ATG.figures || {};

  var PALETTES = {
    light: {
      mode: 'light', paper: '#FAF7F1', bg: '#FAF7F1', bgSoft: '#F2ECE2', surface: '#FFFDF8',
      ink: '#211E1A', inkSoft: '#4B443B', muted: '#786E62', faint: '#A2978A',
      border: '#E6DED1', borderStrong: '#CEC3B2', grid: '#E8E1D6',
      accent: '#B0512A', accentStrong: '#8F3E1D', accentSoft: '#F7E8DD',
      blue: '#0B78C0', gold: '#AD7609', orchid: '#9640AB', lime: '#4C8A22',
      orange: '#CB6519', magenta: '#C02C7C', red: '#BF3B2C', teal: '#0E6E75',
      codeBg: '#F3EEE5', tooltipBg: '#FFFDF8'
    },
    dark: {
      mode: 'dark', paper: '#13110E', bg: '#13110E', bgSoft: '#24201A', surface: '#1C1915',
      ink: '#EFE8DB', inkSoft: '#CEC5B6', muted: '#9D9384', faint: '#71695D',
      border: '#332D25', borderStrong: '#4B4337', grid: '#2E2820',
      accent: '#F0A06A', accentStrong: '#FFB98C', accentSoft: '#2E2219',
      blue: '#6CC0FF', gold: '#F2C14E', orchid: '#E08BF0', lime: '#A6E06B',
      orange: '#FFA657', magenta: '#FF8FC0', red: '#FF8A80', teal: '#7DD2D8',
      codeBg: '#181511', tooltipBg: '#1F1B16'
    }
  };
  PALETTES.light.series = [PALETTES.light.blue, PALETTES.light.orange, PALETTES.light.teal, PALETTES.light.accent, PALETTES.light.orchid, PALETTES.light.gold, PALETTES.light.magenta, PALETTES.light.lime];
  PALETTES.dark.series = [PALETTES.dark.blue, PALETTES.dark.orange, PALETTES.dark.teal, PALETTES.dark.accent, PALETTES.dark.orchid, PALETTES.dark.gold, PALETTES.dark.magenta, PALETTES.dark.lime];

  // \color values for KaTeX macros, tuned per theme (bright enough for dark, deep enough for paper)
  var MATH_COLORS = {
    light: { blue: '#0B78C0', gold: '#A56E00', orchid: '#9640AB', lime: '#43801C', orange: '#C25E12', magenta: '#BF2B7A', red: '#C0392B', teal: '#0E6E75' },
    dark: { blue: '#6CC0FF', gold: '#F2C14E', orchid: '#E08BF0', lime: '#A6E06B', orange: '#FFA657', magenta: '#FF8FC0', red: '#FF8A80', teal: '#7DD2D8' }
  };

  var currentTheme = docEl.dataset.theme === 'dark' ? 'dark' : 'light';
  ATG.palette = function () { return PALETTES[currentTheme] || PALETTES.light; };

  function storageGet(key) { try { return window.localStorage.getItem(key); } catch (e) { return null; } }
  function storageSet(key, val) { try { window.localStorage.setItem(key, val); } catch (e) { /* file:// or private mode */ } }
  function storageRemove(key) { try { window.localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  var content = $('#content');
  var notes = $('#notes');
  var notesScroll = $('#notes-scroll');
  var catalog = $('#catalog');
  var tipEl = $('#tooltip');

  /* ------------------------------------------------------------------ *
   * 1. KaTeX rendering + theme-aware re-render
   * ------------------------------------------------------------------ */
  var DELIMS = [
    { left: '\\(', right: '\\)', display: false },
    { left: '\\[', right: '\\]', display: true }
  ];

  function macrosForTheme() {
    var c = MATH_COLORS[currentTheme] || MATH_COLORS.light;
    return {
      '\\cB': '\\color{' + c.blue + '}',
      '\\cG': '\\color{' + c.gold + '}',
      '\\cP': '\\color{' + c.orchid + '}',
      '\\cL': '\\color{' + c.lime + '}',
      '\\cO': '\\color{' + c.orange + '}',
      '\\cM': '\\color{' + c.magenta + '}',
      '\\cR': '\\color{' + c.red + '}',
      '\\cT': '\\color{' + c.teal + '}'
    };
  }

  function renderMath(root) {
    if (!root || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(root, {
        delimiters: DELIMS,
        macros: macrosForTheme(),
        throwOnError: false,
        strict: 'ignore',
        trust: false,
        errorColor: '#D14343',
        ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option']
      });
    } catch (err) {
      console.error('[ATG] KaTeX render failed:', err);
    }
  }

  // let figure modules render dynamically injected \( \) math in readouts
  ATG.renderMath = renderMath;
  ATG.escapeHtml = escapeHtml;

  // Turn already-rendered KaTeX back into \( \) / \[ \] source so it can be
  // re-rendered with the other theme's colour values. MathML annotations keep
  // the original TeX for us.
  function restoreMath(root) {
    if (!root) return;
    var displays = $$('.katex-display', root);
    displays.forEach(function (d) {
      var ann = d.querySelector('annotation[encoding="application/x-tex"]');
      if (!ann) return;
      var src = ann.textContent || '';
      var span = document.createElement('span');
      span.textContent = '\\[' + src + '\\]';
      d.replaceWith(span);
    });
    var inlines = $$('.katex', root).filter(function (k) {
      return !(k.parentElement && k.parentElement.closest('.katex-display'));
    });
    inlines.forEach(function (k) {
      if (k.parentElement && k.parentElement.closest('.katex')) return; // nested
      var ann = k.querySelector('annotation[encoding="application/x-tex"]');
      if (!ann) return;
      var src = ann.textContent || '';
      var span = document.createElement('span');
      span.textContent = '\\(' + src + '\\)';
      k.replaceWith(span);
    });
  }

  /* ------------------------------------------------------------------ *
   * 2. theme
   * ------------------------------------------------------------------ */
  var themeBtn = $('#btn-theme');

  function updateThemeButton() {
    if (!themeBtn) return;
    var dark = currentTheme === 'dark';
    var next = dark ? '日间模式' : '夜间模式';
    themeBtn.setAttribute('aria-label', '切换到' + next);
    themeBtn.setAttribute('title', '切换到' + next);
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#13110e' : '#faf7f1');
  }

  function applyTheme(mode, opts) {
    opts = opts || {};
    mode = mode === 'dark' ? 'dark' : 'light';
    if (mode === currentTheme && !opts.force) { updateThemeButton(); return; }
    // keep the original TeX before the palette changes (new colours need new macros)
    restoreMath(content);
    restoreMath(notes);
    currentTheme = mode;
    docEl.dataset.theme = mode;
    if (opts.persist) storageSet('atg.theme', mode);
    updateThemeButton();
    mountAllFigures(true);
    renderMath(content);
    renderMath(notes);
    scheduleScrollUpdate();
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(currentTheme === 'dark' ? 'light' : 'dark', { persist: true });
    });
  }

  /* ------------------------------------------------------------------ *
   * 3. hover tooltips (terms with data-tip)
   * ------------------------------------------------------------------ */
  var tipTarget = null;

  function placeTip(target) {
    if (!tipEl || !target) return;
    var r = target.getBoundingClientRect();
    var tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.max(8, Math.min(r.left, vw - tw - 8));
    var top = r.bottom + 8;
    if (top + th > vh - 8) top = Math.max(8, r.top - th - 8);
    if (top + th > vh - 8) top = Math.max(8, vh - th - 8);
    tipEl.style.left = Math.round(left) + 'px';
    tipEl.style.top = Math.round(top) + 'px';
  }

  function showTip(target) {
    if (!tipEl || !target) return;
    var text = target.getAttribute('data-tip') || '';
    if (!text) return;
    tipTarget = target;
    tipEl.textContent = '';
    var k = document.createElement('span');
    k.className = 'tip-k';
    k.textContent = target.getAttribute('data-tip-k') || '术语';
    tipEl.appendChild(k);
    tipEl.appendChild(document.createTextNode(text));
    tipEl.classList.add('is-on');
    tipEl.setAttribute('aria-hidden', 'false');
    target.setAttribute('aria-describedby', 'tooltip');
    placeTip(target);
  }

  function hideTip() {
    if (!tipEl) return;
    if (tipTarget) tipTarget.removeAttribute('aria-describedby');
    tipTarget = null;
    tipEl.classList.remove('is-on');
    tipEl.setAttribute('aria-hidden', 'true');
  }

  document.addEventListener('pointerover', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.term[data-tip]') : null;
    if (t && t !== tipTarget) showTip(t);
  });
  document.addEventListener('pointerout', function (e) {
    if (!tipTarget) return;
    var to = e.relatedTarget;
    if (to && tipTarget.contains && tipTarget.contains(to)) return;
    if (to && to.closest && to.closest('.term[data-tip]')) return;
    hideTip();
  });
  document.addEventListener('focusin', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.term[data-tip]') : null;
    if (t) showTip(t);
  });
  document.addEventListener('focusout', function (e) {
    if (tipTarget && e.target === tipTarget) hideTip();
  });
  document.addEventListener('pointerdown', function (e) {
    if (tipTarget && !(e.target.closest && e.target.closest('.term[data-tip]'))) hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });
  window.addEventListener('resize', hideTip, { passive: true });

  /* ------------------------------------------------------------------ *
   * 4. catalog / scrollspy / marginalia / progress
   * ------------------------------------------------------------------ */
  var progressEl = $('#progress');
  var footBar = $('#foot-bar');
  var footPct = $('#foot-pct');
  var footPct2 = $('#foot-pct-2');
  var crumb = $('#crumb');
  var notesCrumb = $('#notes-crumb');
  var catLinks = {};
  $$('#catalog .cat-item').forEach(function (a) { catLinks[a.getAttribute('data-target')] = a; });

  var sections = [];
  var notesMap = {};
  var activeId = null;

  function collectSections() {
    sections = $$('#content section[id]');
    notesMap = {};
    $$('template.notes').forEach(function (t) {
      var sec = t.getAttribute('data-section') || (t.closest('section') && t.closest('section').id);
      if (sec) notesMap[sec] = t.innerHTML;
    });
  }

  function fillNotes(id) {
    if (!notes) return;
    var html = notesMap[id];
    if (!html) {
      html = '<div class="note"><div class="note-k">边注 · 继续滚动</div><p>这一节暂时没有附加旁批。向下滚动，边注会随章节切换；带虚线的术语可悬停查看释义。</p></div>';
    }
    notes.innerHTML = html;
    notes.classList.remove('is-switching');
    void notes.offsetWidth; // restart the fade animation
    notes.classList.add('is-switching');
    if (notesScroll) notesScroll.scrollTop = 0;
    $$('.term[data-tip]', notes).forEach(function (t) { if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '0'); });
    renderMath(notes);
  }

  function setActive(id) {
    if (!id || id === activeId) return;
    // only switch when the target is a real section that exists in the catalog or content
    var link = catLinks[id];
    if (!link && !notesMap[id] && !sections.some(function (s) { return s.id === id; })) return;
    activeId = id;
    Object.keys(catLinks).forEach(function (k) {
      var a = catLinks[k];
      var on = k === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
    });
    var title = link ? (link.getAttribute('data-crumb') || link.textContent.trim()) : id;
    var num = link ? (link.getAttribute('data-num') || '') : '';
    if (crumb) {
      crumb.textContent = '';
      if (num) { var b = document.createElement('b'); b.textContent = num; crumb.appendChild(b); }
      crumb.appendChild(document.createTextNode(title));
    }
    if (notesCrumb) notesCrumb.textContent = title;
    fillNotes(id);

    // keep the active catalog entry visible, scrolling only the catalog itself
    if (link && catalog) {
      var cr = catalog.getBoundingClientRect();
      var ar = link.getBoundingClientRect();
      var fullyVisible = ar.top >= cr.top + 36 && ar.bottom <= cr.bottom - 36;
      if (!fullyVisible) {
        var target = catalog.scrollTop + (ar.top - cr.top) - (cr.height - ar.height) / 2;
        try { catalog.scrollTo({ top: Math.max(0, target), behavior: reduceMotion ? 'auto' : 'smooth' }); }
        catch (e) { catalog.scrollTop = Math.max(0, target); }
      }
    }
  }

  var scrollTicking = false;
  function scheduleScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(function () {
      scrollTicking = false;
      updateScroll();
    });
  }

  function updateScroll() {
    if (!sections.length) return;
    var y = window.pageYOffset || window.scrollY || 0;
    var vh = window.innerHeight;
    var docH = Math.max(document.documentElement.scrollHeight, body.scrollHeight);
    var max = Math.max(1, docH - vh);
    var p = Math.max(0, Math.min(1, y / max));
    if (progressEl) progressEl.style.width = (p * 100).toFixed(2) + '%';
    if (footBar) footBar.style.width = (p * 100).toFixed(1) + '%';
    if (footPct) footPct.textContent = Math.round(p * 100) + '%';
    if (footPct2) footPct2.textContent = Math.round(p * 100) + '%';

    // activation line: a little above the vertical middle so notes switch as a
    // heading enters the reading zone
    var probe = y + Math.min(vh * 0.34, 300);
    var cur = sections[0].id;
    for (var i = 0; i < sections.length; i++) {
      var top = sections[i].getBoundingClientRect().top + y;
      if (top <= probe) cur = sections[i].id; else break;
    }
    // bottom of page: always activate the last section
    if (y + vh >= docH - 6) cur = sections[sections.length - 1].id;
    // top of page: first section
    if (y < 40) cur = sections[0].id;
    setActive(cur);
  }

  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', scheduleScrollUpdate, { passive: true });
  window.addEventListener('load', scheduleScrollUpdate);
  window.addEventListener('hashchange', function () { window.setTimeout(scheduleScrollUpdate, 60); });

  /* ------------------------------------------------------------------ *
   * 5. small enhancements: anchors, callouts, try boxes
   * ------------------------------------------------------------------ */
  function initProse() {
    // anchor links on h3 headings
    $$('#content h3[id]').forEach(function (h) {
      if (h.querySelector('.anchor')) return;
      var a = document.createElement('a');
      a.className = 'anchor';
      a.href = '#' + h.id;
      a.setAttribute('aria-label', '链接到本节');
      a.textContent = '#';
      h.insertBefore(a, h.firstChild);
    });
    // hover/focus tooltips for terms anywhere
    $$('.term[data-tip]').forEach(function (t) {
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '0');
    });
    // try boxes: keyboard + touch friendly, and a subtle hint appended once
    $$('.callout.try').forEach(function (box) {
      if (!box.hasAttribute('tabindex')) box.setAttribute('tabindex', '0');
      var head = box.querySelector('.callout-head');
      if (head && !head.querySelector('.try-hint') && box.querySelector('.reveal')) {
        var hint = document.createElement('span');
        hint.className = 'try-hint';
        hint.textContent = '悬停 / 点按展开';
        head.appendChild(hint);
      }
      box.addEventListener('click', function (e) {
        if (e.target.closest && e.target.closest('a')) return;
        // tap toggles; hover is handled in CSS
        box.classList.toggle('is-open');
      });
      box.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          box.classList.toggle('is-open');
        }
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * 6. hero art — nested triangles from the cover motif
   * ------------------------------------------------------------------ */
  function initHeroArt() {
    var host = $('[data-hero-art]');
    if (!host) return;
    var base = [[120, 20], [222, 192], [18, 192]];
    var fracs = [0.5, 0.42, 0.5, 0.38, 0.47, 0.5, 0.43, 0.5, 0.4, 0.46, 0.44, 0.48];
    var cur = base.map(function (p) { return p.slice(); });
    var tris = [];
    fracs.forEach(function (f, i) {
      var next = cur.map(function (p, k) {
        var q = cur[(k + 1) % 3];
        return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
      });
      cur = next;
      tris.push({ pts: cur.map(function (p) { return p.slice(); }), f: f, i: i });
    });
    var svg = '<svg viewBox="0 0 240 212" role="img" aria-label="封面意象：三位读者各沿顺时针向下一角移动同一比例，得到一层层嵌套三角形；金色的是中点三角形。">';
    svg += '<title>三位读者共享一个比特：每一步把每个人沿顺时针向下一角移动同一比例。金色的中点三角形，其半周长是原三角形的一半。</title>';
    // outermost triangle
    svg += '<polygon class="ha-tri ha-outer" points="120,20 222,192 18,192" fill="var(--accent)" fill-opacity="0.045" stroke="var(--accent)" stroke-width="1.7" stroke-linejoin="round"/>';
    tris.forEach(function (t) {
      var pts = t.pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ');
      if (t.i === 0) {
        svg += '<polygon class="ha-tri ha-mid" points="' + pts + '" fill="var(--accent-soft)" stroke="var(--accent)" stroke-width="1.9" stroke-linejoin="round" opacity="1"/>';
      } else {
        var op = Math.max(0.22, 0.6 - t.i * 0.036);
        var color = t.i % 2 ? 'var(--teal)' : 'var(--accent)';
        svg += '<polygon class="ha-tri" points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="1" stroke-linejoin="round" opacity="' + op.toFixed(2) + '"/>';
      }
    });
    base.forEach(function (p) { svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.4" fill="var(--accent)"/>'; });
    var labels = [['A', 120, 11.5, 'middle'], ['B', 228, 200, 'start'], ['C', 12, 200, 'end']];
    labels.forEach(function (l) {
      svg += '<text x="' + l[1] + '" y="' + l[2] + '" text-anchor="' + l[3] + '" fill="var(--muted)" style="font: 600 9px Inter, sans-serif; letter-spacing:.1em">' + l[0] + '</text>';
    });
    svg += '</svg>';
    host.innerHTML = svg;
  }

  /* ------------------------------------------------------------------ *
   * 7. resizable side panels
   * ------------------------------------------------------------------ */
  var appEl = $('#app');
  var LEFT_DEFAULT = 272, RIGHT_DEFAULT = 332;
  var LEFT_MIN = 204, LEFT_MAX = 384;
  var RIGHT_MIN = 236, RIGHT_MAX = 440;

  function readWidth(side) {
    var cs = window.getComputedStyle(appEl);
    var v = parseFloat(cs.getPropertyValue(side === 'left' ? '--left-w' : '--right-w'));
    return isFinite(v) && v > 0 ? v : (side === 'left' ? LEFT_DEFAULT : RIGHT_DEFAULT);
  }

  function setWidth(side, w, persist) {
    if (!appEl) return;
    var vw = window.innerWidth;
    if (side === 'left') {
      w = Math.max(LEFT_MIN, Math.min(LEFT_MAX, w));
    } else {
      w = Math.max(RIGHT_MIN, Math.min(RIGHT_MAX, w));
    }
    // on wide layouts, keep at least ~520px for the article column
    if (vw >= 1181) {
      var lw = side === 'left' ? w : readWidth('left');
      var rw = side === 'right' ? w : readWidth('right');
      var overflow = lw + rw + 16 - (vw - 520);
      if (overflow > 0) {
        if (side === 'right') rw = Math.max(RIGHT_MIN, rw - overflow);
        else lw = Math.max(LEFT_MIN, lw - overflow);
      }
      appEl.style.setProperty('--left-w', Math.round(lw) + 'px');
      appEl.style.setProperty('--right-w', Math.round(rw) + 'px');
    } else if (side === 'left') {
      appEl.style.setProperty('--left-w', Math.round(w) + 'px');
    }
    if (persist) {
      storageSet('atg.leftW', String(Math.round(readWidth('left'))));
      storageSet('atg.rightW', String(Math.round(readWidth('right'))));
    }
    $$('.splitter').forEach(function (s) {
      var sd = s.getAttribute('data-side');
      s.setAttribute('aria-valuenow', String(Math.round(readWidth(sd))));
    });
  }

  function initSplitters() {
    if (!appEl) return;
    var vw = window.innerWidth;
    if (vw >= 1181) {
      var sl = parseFloat(storageGet('atg.leftW'));
      var sr = parseFloat(storageGet('atg.rightW'));
      if (isFinite(sl)) setWidth('left', sl, false);
      if (isFinite(sr)) setWidth('right', sr, false);
    }
    $$('.splitter').forEach(function (el) {
      var side = el.getAttribute('data-side');
      var dragging = false, startX = 0, startW = 0;
      function onDown(e) {
        if (e.button != null && e.button !== 0 && e.pointerType === 'mouse') return;
        dragging = true;
        startX = e.clientX;
        startW = readWidth(side);
        el.classList.add('is-dragging');
        body.classList.add('is-resizing');
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        e.preventDefault();
      }
      function onMove(e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        setWidth(side, side === 'left' ? startW + dx : startW - dx, false);
      }
      function onUp(e) {
        if (!dragging) return;
        dragging = false;
        el.classList.remove('is-dragging');
        body.classList.remove('is-resizing');
        try { el.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        setWidth(side, readWidth(side), true);
      }
      el.addEventListener('pointerdown', onDown);
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerup', onUp);
      el.addEventListener('pointercancel', onUp);
      el.addEventListener('dblclick', function () {
        appEl.style.removeProperty(side === 'left' ? '--left-w' : '--right-w');
        storageRemove(side === 'left' ? 'atg.leftW' : 'atg.rightW');
        // make sure main still has room
        setWidth(side, readWidth(side), false);
      });
      el.addEventListener('keydown', function (e) {
        var cur = readWidth(side), next = null;
        if (e.key === 'ArrowRight') next = side === 'left' ? cur + 16 : cur - 16;
        else if (e.key === 'ArrowLeft') next = side === 'left' ? cur - 16 : cur + 16;
        else if (e.key === 'Home') next = side === 'left' ? LEFT_DEFAULT : RIGHT_DEFAULT;
        if (next !== null) {
          e.preventDefault();
          setWidth(side, next, true);
        }
      });
      el.setAttribute('aria-valuenow', String(Math.round(readWidth(side))));
    });
    var lastW = window.innerWidth;
    window.addEventListener('resize', function () {
      if (appEl.style.getPropertyValue('--left-w') || appEl.style.getPropertyValue('--right-w')) {
        setWidth('left', readWidth('left'), false);
        setWidth('right', readWidth('right'), false);
      }
      lastW = window.innerWidth;
    }, { passive: true });
  }

  /* ------------------------------------------------------------------ *
   * 8. mobile drawers
   * ------------------------------------------------------------------ */
  var btnCatalog = $('#btn-catalog');
  var btnNotes = $('#btn-notes');
  var btnNotesClose = $('#btn-notes-close');
  var scrim = $('#scrim');
  var lastTrigger = null;

  function closeDrawers(opts) {
    opts = opts || {};
    var wasOpen = body.classList.contains('catalog-open') || body.classList.contains('notes-open');
    body.classList.remove('catalog-open', 'notes-open', 'no-scroll');
    if (btnCatalog) btnCatalog.setAttribute('aria-expanded', 'false');
    if (btnNotes) btnNotes.setAttribute('aria-expanded', 'false');
    if (wasOpen && opts.restoreFocus !== false && lastTrigger && lastTrigger.focus) {
      try { lastTrigger.focus({ preventScroll: true }); } catch (e) { lastTrigger.focus(); }
    }
    if (opts.restoreFocus !== false) lastTrigger = null;
  }

  function openDrawer(kind, trigger) {
    if (body.classList.contains(kind + '-open')) { closeDrawers(); return; }
    closeDrawers({ restoreFocus: false });
    lastTrigger = trigger;
    body.classList.add(kind === 'catalog' ? 'catalog-open' : 'notes-open', 'no-scroll');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    // move focus into the drawer for keyboard users
    var target = kind === 'catalog' ? catalog : notes;
    if (target) {
      window.setTimeout(function () {
        var first = target.querySelector('a, button');
        if (first) { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }
      }, 40);
    }
  }

  if (btnCatalog) btnCatalog.addEventListener('click', function () { openDrawer('catalog', btnCatalog); });
  if (btnNotes) btnNotes.addEventListener('click', function () { openDrawer('notes', btnNotes); });
  if (btnNotesClose) btnNotesClose.addEventListener('click', function () { closeDrawers(); });
  if (scrim) scrim.addEventListener('click', function () { closeDrawers(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      hideTip();
      if (body.classList.contains('catalog-open') || body.classList.contains('notes-open')) closeDrawers();
    }
  });
  // clicking a catalog entry on small screens closes the drawer and lets the anchor scroll
  if (catalog) {
    catalog.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.cat-item');
      if (a && window.innerWidth <= 900) closeDrawers({ restoreFocus: false, keepScroll: true });
    });
  }
  window.addEventListener('resize', function () {
    if (window.innerWidth > 900 && body.classList.contains('catalog-open')) closeDrawers({ restoreFocus: false });
    if (window.innerWidth > 1180 && body.classList.contains('notes-open')) closeDrawers({ restoreFocus: false });
    if (window.innerWidth > 1180 || window.innerWidth > 900) body.classList.remove('no-scroll');
  }, { passive: true });

  /* ------------------------------------------------------------------ *
   * 9. figure mounting
   * ------------------------------------------------------------------ */
  function mountAllFigures(remount) {
    if (!content) return;
    $$('[data-fig]', content).forEach(function (fig) {
      var key = fig.getAttribute('data-fig');
      var def = ATG.figures && ATG.figures[key];
      var cap = fig.querySelector(':scope > figcaption');
      if (!cap) { cap = document.createElement('figcaption'); fig.appendChild(cap); }
      var mount = fig.querySelector(':scope > .fig-mount');
      // Let the module release its previous instance (Plotly purge, rAF, observers)
      // while the old mount node is still attached, before swapping in a fresh one.
      if (remount && def && typeof def.destroy === 'function' && mount) {
        try { def.destroy(mount); } catch (e) { /* ignore */ }
      }
      if (!mount || remount) {
        var nm = document.createElement('div');
        nm.className = 'fig-mount';
        if (mount) mount.replaceWith(nm); else fig.insertBefore(nm, fig.firstChild);
        mount = nm;
      }
      if (!def || typeof def.mount !== 'function') {
        mount.innerHTML = '<div class="fig-error">交互图模块尚未挂载（<code>' + escapeHtml(key) + '</code>）。</div>';
        cap.innerHTML = '<span class="fig-tag">交互图</span> 这张图需要对应的脚本模块，请确认 <code>assets/js/figures-*.js</code> 已加载。';
        return;
      }
      cap.innerHTML = '<span class="fig-tag">交互图</span>' + (def.caption || '');
      try {
        def.mount(mount, { mode: currentTheme, palette: ATG.palette() });
      } catch (err) {
        console.error('[ATG] figure failed: ' + key, err);
        mount.innerHTML = '<div class="fig-error">交互图渲染出错：' + escapeHtml(String((err && err.message) || err)) + '</div>';
      }
    });
  }

  function resizeFigures() {
    $$('[data-fig]', content).forEach(function (fig) {
      var mount = fig.querySelector(':scope > .fig-mount');
      if (!mount) return;
      var key = fig.getAttribute('data-fig');
      var def = ATG.figures && ATG.figures[key];
      if (def && typeof def.resize === 'function') {
        try { def.resize(mount); } catch (e) { /* ignore */ }
      }
    });
    if (window.Plotly && window.Plotly.Plots && window.Plotly.Plots.resize) {
      $$('.js-plotly-plot', content).forEach(function (g) {
        try { window.Plotly.Plots.resize(g); } catch (e) { /* ignore */ }
      });
    }
  }

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { resizeFigures(); scheduleScrollUpdate(); }, 140);
  }, { passive: true });

  /* ------------------------------------------------------------------ *
   * 10. annotated code lab
   * ------------------------------------------------------------------ */
  var CODE_META = {
    cutrank: {
      overview: '把指针移到任意一行，查看这一行在算什么；也可以聚焦代码后用 ↑ ↓ 逐行读。',
      output: 'cut [0] | rest → rank(Y)=5, rank(U)=5\ncut [1] | rest → rank(Y)=5, rank(U)=5\ncut [2] | rest → rank(Y)=5, rank(U)=5',
      annotations: [
        '<b>引入 NumPy。</b> 下面只用它做数组变形和数值求秩；这里的张量都是 0/1 整数数组，不需要任何机器学习库。',
        '<span class="anno-hint">空行：把导入与数据分开，方便阅读。</span>',
        '<b>取 d = 5 个取值。</b> 后面你随时可以改成 3、4 或 8：结论的形状不变——每个割上两边的秩都等于 d。',
        '<b>分配 d×d×d 的整数数组 Y。</b> 三个下标分别属于 Ada、Ben、Cleo 三个站点，位置 (i,j,k) 就是 T<sub>ijk</sub>。',
        '<b>遍历 j = 0, …, d−1。</b> 代码从 0 开始编号（对应书里的 1, …, d）。',
        '<b>只在对角线上写 1：</b> Y<sub>jjj</sub>=1。这就是三方共享同一个标签的 D<sub>ABC</sub>(d) = Σ<sub>j</sub> e<sub>j</sub>⊗e<sub>j</sub>⊗e<sub>j</sub>——三个人拿到的数必须一致。',
        '<span class="anno-hint">空行：下面构造那个“看起来像三方共享、其实是三条私有线之和”的冒充者 U。</span>',
        '<b>U 与 Y 同形状。</b> 两者都住在 A、B、C 三个站点上，所以才能逐割比较秩。',
        '<b>j 从 1 开始：</b> 这里的 0 就是书里的“哑元” e<sub>1</sub>；j = 1, …, d−1 是真正传递的 d−1 个标号。',
        '<b>一次写三项：</b> AB 上的线、BC 上的线、CA 上的线，各把一位不参与的读者钉在哑元 0 上；系数都是 1。U 的每一项只牵涉两个人。',
        '<span class="anno-hint">空行：准备逐个割展平。</span>',
        '<b>三种单点割：</b> [0] 是 A | BC，[1] 是 B | AC，[2] 是 C | AB。每一个都单独拿来算一次秩。',
        '<b>展平 Y：</b> <code>moveaxis</code> 把割那一侧的坐标轴移到最前面，<code>reshape(d, -1)</code> 把它拉成 d 行、d² 列的矩阵——就是书里的 T<sub>A</sub>。',
        '<b>对 U 做完全相同的展平。</b> 行、列的排列方式一模一样，数值才有可比性。',
        '<b>求数值秩并打印。</b> <code>matrix_rank</code> 用奇异值判零；0/1 整数矩阵在这个规模下非常稳定。输出每行都是 5——每个割上 Y 与 U 的秩完全相等。'
      ]
    },
    twoerror: {
      overview: '这段代码把秩一冒充矩阵 Z、整除项 G、微小项 L 精确地算一遍：看误差确实小，同时看分母比怎样随维数增长。',
      output: 'b_min = 20   b/q = 5.0\nrelative error² = 0.0032654107394591847  ≤ 1/(M²−1) = 0.00392156862745098',
      annotations: [
        '<b>用精确有理数 <code>Fraction</code>，不用浮点。</b> 整除性、分母的 2 的幂次都是精确的算术信息，浮点会把它们弄丢。',
        '<span class="anno-hint">空行：参数与构造分开。</span>',
        '<b>取 r = 6、q = 4。</b> 目标是 I<sub>6</sub>；G 的每个元素都必须被 2<sup>4</sup> = 16 整除。r 可以改大，后面的现象形状不变。',
        '<b>记 M = 2<sup>q</sup> = 16。</b> 令 Z<sub>ij</sub> = M<sup>i−j</sup>：对角线上是 1，下方自动是 M 的倍数，上方则尽量小。',
        '<b>逐行构造秩一矩阵 Z。</b> i ≥ j 时直接写整数 M<sup>i−j</sup>（代码从 0 开始数下标，所以 i=j 时为 1）。',
        '<b>i &lt; j 时写分数 1/M<sup>j−i</sup>。</b> 不用负指数，避免产生浮点数；分母只会是 2 的幂。',
        '<b>把严格下三角交给 G：</b> i &gt; j 的位置取负，正是 Z 中所有可被 M 整除的部分；其余位置填 0。',
        '<b>把严格上三角交给 L：</b> i &lt; j 的位置取负，是那些微小但非零的分母项；对角元留在 Z 里不动。',
        '<b>写出目标 I<sub>r</sub>：</b> 对角为 1，其余为 0。目标一旦定下，G 与 L 的取值就完全确定了。',
        '<b>断言 Z + G + L = I。</b> 三个分数矩阵逐项相加必须恰好得到单位阵；如果哪里写错了，断言会立刻失败。',
        '<b>遍历全部 r×r 个位置。</b> 这是上一行断言的续行；Python 的括号让生成器可以跨行书写。',
        '<b>算相对误差平方：</b> ‖L‖²<sub>F</sub> 是 L 所有元素平方和，再除以 r 得到每维平均的相对误差平方。它不随 r 增大（见下一步注释）。',
        '<b>找最小分母位数 b：</b> 分母是 2 的幂，<code>denominator.bit_length()−1</code> 就读出指数；对所有元素取最大。易知最大值出现在最右上角：b = q(r−1)。',
        '<b>打印分母的代价：</b> b = 20、b/q = 5。误差虽然小，但分母比 b/q 随 r 线性增长——这正落在双误差定理“不管用”的区域。',
        '<b>把实际误差与理论界比较：</b> 实际 0.00327 &lt; 上界 1/(M²−1) = 1/255 ≈ 0.00392。误差可以任意小，但代价是 b/q 很大；定理 8.2 要求 b 与 q 同阶才有力。'
      ]
    },
    lagrange: {
      overview: '这段代码用三行有理数运算重建“两个比特相加”的全套局部映射：Ada、Ben 各给出采样值，Cleo 用 Lagrange 基把乘积分配回 t⁰、t¹、t²。',
      output: 'Cleo 的列: [[\'1\', \'0\', \'-1\'], [\'0\', \'1/2\', \'1/2\'], [\'0\', \'-1/2\', \'1/2\']]\n0 0 [\'1\', \'0\', \'0\']\n0 1 [\'0\', \'1\', \'0\']\n1 0 [\'0\', \'1\', \'0\']\n1 1 [\'0\', \'0\', \'1\']',
      annotations: [
        '<b>只用 <code>Fraction</code>。</b> 所有采样值与系数都是有精确分数的有理数，不需要浮点近似。',
        '<span class="anno-hint">空行：采样点与函数定义分开。</span>',
        '<b>三个采样点：0、1、−1。</b> 两个比特相乘后次数为 2（t⁰、t¹、t² 共 3 个系数），所以取 3 个互异点就够；书 p.25 正是取这三个。',
        '<b>定义 <code>lagrange(l)</code>：</b> 构造第 l 个 Lagrange 基多项式 L<sub>l</sub>(t)，返回它按 t⁰、t¹、t² 排列的系数列。',
        '<b>从常数多项式 1 开始。</b> 系数列表 <code>poly</code> 按次数从低到高排；下面逐步乘上每个 (t − t<sub>s</sub>) 因子。',
        '<b>分母初值 1。</b> 最后要除以 ∏<sub>s≠l</sub>(t<sub>l</sub> − t<sub>s</sub>)，这里先累计。',
        '<b>遍历 3 个采样点。</b> 对第 l 个基函数，要乘上除 s = l 之外的两个因子。',
        '<b>跳过 s = l。</b> 分子里没有 (t − t<sub>l</sub>) 这一项；这正是 L<sub>l</sub>(t<sub>l</sub>) = 1、而在别的采样点取 0 的原因。',
        '<b>准备乘一次 (t − t<sub>s</sub>)。</b> 次数升高 1，所以新列表比原来多一个位置。',
        '<b>逐项展开多项式乘法：</b> 对每个旧系数 a t<sup>k</sup>，乘 (t − t<sub>s</sub>) 会贡献两项。',
        '<b>常数项：</b> a t<sup>k</sup> · (−t<sub>s</sub>) 落在次数 k 上，累加 −t<sub>s</sub>·a。',
        '<b>高一次项：</b> a t<sup>k</sup> · t 落在次数 k+1 上，累加 a。',
        '<b>同步更新分子与分母：</b> poly 换成新系数，den 乘上 (t<sub>l</sub> − t<sub>s</sub>)。循环结束时分子、分母都齐了。',
        '<b>返回系数列：</b> 分子各系数除以 den。这就是 Cleo 在共享标签取第 l 个值时，该输出的系数向量。',
        '<span class="anno-hint">空行：构造三个站点的局部映射。</span>',
        '<b>Cleo 的三列：</b> L<sub>0</sub>、L<sub>1</sub>、L<sub>2</sub> 的系数。结果应为 (1,0,−1)、(0,1/2,1/2)、(0,−1/2,1/2)。',
        '<b>Ada 的列：</b> 第 l 列是 (t<sub>l</sub><sup>0</sup>, t<sub>l</sub><sup>1</sup>)<sup>T</sup> = (1, t<sub>l</sub>)<sup>T</sup>，所以行向量 a 点乘它得到 f(t<sub>l</sub>) = a<sub>0</sub> + a<sub>1</sub>t<sub>l</sub>。',
        '<b>Ben 的列同理：</b> （1, t<sub>l</sub>）<sup>T</sup>，点乘 b 得 g(t<sub>l</sub>)。两个站点做的是对称的事。',
        '<b>收缩三个局部映射：</b> T<sub>ijk</sub> = Σ<sub>l</sub> (t<sub>l</sub><sup>i</sup>)(t<sub>l</sub><sup>j</sup>)(L<sub>l</sub> 的 t<sup>k</sup> 系数)。第一项是 f(t<sub>l</sub>)，第二项是 g(t<sub>l</sub>)，第三项把乘积 f(t<sub>l</sub>)g(t<sub>l</sub>) 分回各次幂。',
        '<b>闭合三个下标：</b> i 遍历 Ada 的输入（行），j 遍历 Ben 的输入（列），k 遍历 Cleo 的输出答案（0、1、2）。',
        '<b>打印 Cleo 的列：</b> 与书 p.25 对照。注意 Cleo 的列就是“每个 t<sup>k</sup> 累积了 L<sub>l</sub> 多少系数”。',
        '<b>遍历 Ada 的两个输入：</b> i = 0 或 1（代码从 0 数起）。',
        '<b>遍历 Ben 的两个输入：</b> j = 0 或 1。',
        '<b>打印 T[i][j] 的三个输出系数。</b> 结果应为：右端答案 k = i + j 处是 1，其余为 0——这正是普通加法表；插值把四个格子的代价压到 3 个共享标签值。'
      ]
    },
    height: {
      overview: '高度 h(T) 在有理数数组上可以手算：清分母、除 gcd 得本原整数数组 U，然后 h = log₂‖U‖_F。这段代码把第 13 章的例子算给你看。',
      output: '[3, 4] → h = 2.321928\n[3, 2, 5] → h = 2.623964',
      annotations: [
        '<b>分母清理需要精确有理数。</b> 输入是分数，先引入 <code>Fraction</code>。',
        '<b>数论小工具：</b> <code>gcd</code> 最大公约数、<code>lcm</code> 最小公倍数、<code>log2</code> 以 2 为底的对数（单位是 bit）。',
        '<span class="anno-hint">空行：定义与调用分开。</span>',
        '<b>定义 <code>height(xs)</code>：</b> 输入一组有理数（看作 1 阶张量），返回它的高度与本原整数向量；书 p.78 的“整数配方”就是这个过程。',
        '<b>公分母初值 1。</b> 接着累积所有分母的最小公倍数。',
        '<b>遍历每个有理数。</b> 例如第二组的分母 2、3、6，lcm 为 6。',
        '<b>更新公分母：</b> den ← lcm(den, x.denominator)。通分后数组的 ∞ 位点尺度就是所得整数向量的长度。',
        '<b>清分母：</b> 每个数乘 den 都变成 Python 整数；这步之后已经没有分数。',
        '<b>gcd 初值 0。</b> 准备把所有整数条目的公因子除掉。',
        '<b>遍历每个整数条目。</b> 对负数和 0 都安全：下面取绝对值。',
        '<b>累求最大公约数：</b> g ← gcd(g, |a|)；例如 (3, 2, 5) 的 g = 1，而 (3, 6, 9) 的 g = 3。',
        '<b>除 gcd 得本原整数数组 U。</b> 此后没有任何素数能同时整除所有条目，即每个有限位点 p 都有 F<sub>p</sub>(U) = 1。',
        '<b>套公式：</b> ‖U‖<sub>F</sub> = √(ΣU<sub>i</sub>²)，所以 h = log₂‖U‖<sub>F</sub> = ½·log₂(ΣU<sub>i</sub>²)；同时返回占好约分的整数向量。',
        '<span class="anno-hint">空行：下面看两个书里的例子。</span>',
        '<b>第一个例子：</b> 数组 (3/5, 4/5)，对应书里的 T = (3/5, 4/5)，高度应为 log₂5。',
        '<b>第二个例子：</b> (1/2, 1/3, 5/6)，清分母得整数 (3, 2, 5)，高度 ½log₂38。',
        '<b>调用函数：</b> 一次返回 (高度, 本原数组)。',
        '<b>打印结果：</b> [3, 4] 给出 h = log₂5 ≈ 2.321928；[3, 2, 5] 给出 h = ½log₂38 ≈ 2.623964。可与直接在各素数位点求和的结果对照，二者一致。'
      ]
    }
  };

  function initCodeLab() {
    if (!window.Prism) return;
    $$('pre.code-block').forEach(function (pre) {
      var codeEl = pre.querySelector('code');
      if (!codeEl) return;
      var key = pre.getAttribute('data-code');
      var meta = CODE_META[key] || { annotations: [] };
      var raw = codeEl.textContent.replace(/\r/g, '').replace(/\n+$/, '');
      var lines = raw.split('\n');
      var lang = 'python';
      var grammar = window.Prism.languages && window.Prism.languages[lang];
      var wrap = document.createElement('div');
      wrap.className = 'code-lines';
      var rows = [];
      lines.forEach(function (line, i) {
        var row = document.createElement('div');
        row.className = 'code-line' + (meta.annotations[i] ? ' has-anno' : '');
        row.setAttribute('tabindex', '0');
        row.setAttribute('role', 'listitem');
        row.setAttribute('aria-label', '第 ' + (i + 1) + ' 行');
        row.dataset.line = String(i + 1);
        var ln = document.createElement('span');
        ln.className = 'ln';
        ln.setAttribute('aria-hidden', 'true');
        ln.textContent = String(i + 1);
        var lc = document.createElement('span');
        lc.className = 'lc';
        if (grammar) {
          try { lc.innerHTML = window.Prism.highlight(line, grammar, lang); }
          catch (e) { lc.textContent = line; }
        } else {
          lc.textContent = line;
        }
        row.appendChild(ln);
        row.appendChild(lc);
        wrap.appendChild(row);
        rows.push(row);
      });
      codeEl.innerHTML = '';
      codeEl.appendChild(wrap);

      // annotation panel lives with the code, always visible once expanded
      var anno = document.createElement('div');
      anno.className = 'code-anno';
      anno.setAttribute('aria-live', 'polite');
      var no = document.createElement('span');
      no.className = 'anno-no';
      no.textContent = '读法';
      var bodyEl = document.createElement('span');
      bodyEl.className = 'anno-body';
      var overview = document.createElement('span');
      overview.className = 'anno-hint';
      overview.textContent = meta.overview || '把指针移到任意一行，查看这一行的作用。';
      bodyEl.appendChild(overview);
      anno.appendChild(no);
      anno.appendChild(bodyEl);
      pre.insertAdjacentElement('afterend', anno);

      if (meta.output) {
        var out = document.createElement('pre');
        out.className = 'code-out';
        var lab = document.createElement('b');
        lab.textContent = '运行输出';
        out.appendChild(lab);
        out.appendChild(document.createTextNode(meta.output));
        anno.insertAdjacentElement('afterend', out);
      }

      var selected = null;
      function select(row) {
        if (selected === row) return;
        if (selected) selected.classList.remove('is-hover');
        selected = row;
        row.classList.add('is-hover');
        var idx = parseInt(row.dataset.line, 10) - 1;
        var note = (meta.annotations || [])[idx];
        no.textContent = '第 ' + (idx + 1) + ' 行';
        bodyEl.innerHTML = note || '<span class="anno-hint">这一行没有单独的注解。</span>';
      }
      rows.forEach(function (row, i) {
        row.addEventListener('pointerenter', function () { select(row); });
        row.addEventListener('focus', function () { select(row); });
        row.addEventListener('click', function () { select(row); });
        row.addEventListener('keydown', function (e) {
          var nextRow = null;
          if (e.key === 'ArrowDown') nextRow = rows[Math.min(rows.length - 1, i + 1)];
          else if (e.key === 'ArrowUp') nextRow = rows[Math.max(0, i - 1)];
          else if (e.key === 'Home') nextRow = rows[0];
          else if (e.key === 'End') nextRow = rows[rows.length - 1];
          if (nextRow) { e.preventDefault(); nextRow.focus(); }
        });
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * 11. glossary filter
   * ------------------------------------------------------------------ */
  function initGlossary() {
    var input = $('#gloss-filter');
    var count = $('#gloss-count');
    var empty = $('#gloss-empty');
    if (!input) return;
    var items = $$('.gloss-item');
    function update() {
      var q = input.value.trim().toLowerCase();
      var shown = 0;
      items.forEach(function (it) {
        var hay = ((it.getAttribute('data-terms') || '') + ' ' + it.textContent).toLowerCase();
        var ok = !q || hay.indexOf(q) !== -1;
        it.hidden = !ok;
        if (ok) shown++;
      });
      if (count) count.textContent = q ? ('显示 ' + shown + ' / ' + items.length + ' 个术语') : ('共 ' + items.length + ' 个术语');
      if (empty) empty.hidden = shown !== 0;
    }
    input.addEventListener('input', update);
    update();
  }

  /* ------------------------------------------------------------------ *
   * 12. boot
   * ------------------------------------------------------------------ */
  function init() {
    currentTheme = docEl.dataset.theme === 'dark' ? 'dark' : 'light';
    updateThemeButton();

    // Prime hero art before math render (no math inside it).
    initHeroArt();
    collectSections();

    // Which section should be active at load?
    if (location.hash) {
      var target = document.getElementById(location.hash.slice(1));
      if (target) { try { target.scrollIntoView({ behavior: 'auto', block: 'start' }); } catch (e) { /* ignore */ } }
    }

    // First paint: render math, set up prose enhancements, mount figures, then captions.
    renderMath(content);
    initProse();
    mountAllFigures(false);
    // captions may contain \( \) math; auto-render skips script/style/code and is idempotent for already-rendered spans
    $$('figcaption', content).forEach(renderMath);

    initSplitters();
    initCodeLab();
    initGlossary();

    // restore any saved theme preference into view (no-op if same)
    updateScroll();
    // second pass after layouts settle
    window.setTimeout(updateScroll, 120);
    window.setTimeout(updateScroll, 420);
    // when fonts/layout shift, refresh spy
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(scheduleScrollUpdate).catch(function () {});
    }
    // catch content height changes (figures mounting asynchronously etc.)
    if (window.ResizeObserver && content) {
      var ro = new ResizeObserver(function () { scheduleScrollUpdate(); });
      ro.observe(content);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
