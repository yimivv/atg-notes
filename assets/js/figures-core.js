/* ==========================================================================
   figures-core.js — hand-built interactive figures for Chapters 0–4
   Registered on window.ATG.figures:
     ch0-cable     sharing one bit: the detour gain of a third reader
     ch1-tensors   slices of the 3-way agreement tensor vs. three private wires
     ch2-cutrank   flattening across a cut; equal cut ranks of Y and U
     ch3-decomp    the three-term decomposition of the addition tensor
     ch4-width     rotating projection width b(theta); mean width = half-perimeter
   ========================================================================== */
(function () {
  'use strict';

  var F = (window.ATG = window.ATG || {}).figures || (window.ATG.figures = {});
  var ATG = window.ATG;

  function pal(ctx) { return (ctx && ctx.palette) || (ATG && ATG.palette && ATG.palette()) || {}; }
  function rm(node) { if (ATG && ATG.renderMath) ATG.renderMath(node); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fmt(v, n) { return (Math.round(v * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n); }
  function reduceMotion() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function pillLabel(ctx, text, x, y, fg, bg, border) {
    ctx.save();
    ctx.font = '600 11.5px Inter, "PingFang SC", "Noto Sans SC", system-ui, sans-serif';
    var w = ctx.measureText(text).width + 14;
    var h = 20;
    var lx = x - w / 2, ty = y - h / 2;
    roundRect(ctx, lx, ty, w, h, 7);
    ctx.fillStyle = bg;
    ctx.fill();
    if (border) { ctx.strokeStyle = border; ctx.lineWidth = 1; ctx.stroke(); }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y + 0.5);
    ctx.restore();
  }

  /* ====================================================================== *
   * ch0-cable — 三读者共享一个比特：导线开销与绕行增益
   * ====================================================================== */
  F['ch0-cable'] = {
    caption: '三位读者共享一个比特的导线几何。A、B 固定在相距 1 的位置；把 C 在线段 AB 上挪动，半周长 \\(\\Delta(ABC)\\) 始终等于 \\(|AB|=1\\)，第三位读者不增加开销。C 一旦离开直线，绕行增益 \\(g(C)=\\frac{|AC|+|CB|-|AB|}{2}>0\\) 立刻出现；对单位等边三角形，每比特的下界就是 \\(\\Delta=\\tfrac32\\)，而沿 AB、BC 铺两根线的树方案要 2 比特。悬停或拖动 C，也可选一个预设位置。',
    mount: function (el, ctx) {
      var P = pal(ctx);
      el.innerHTML = '';
      var A = { x: 0, y: 0 }, B = { x: 1, y: 0 };
      var C = { x: 0.5, y: Math.sqrt(3) / 2 };
      var presets = [
        { id: 'equi', label: '等边三角形（每比特 3/2）', x: 0.5, y: Math.sqrt(3) / 2 },
        { id: 'flat', label: 'C 贴着线段 AB', x: 0.5, y: 0.018 },
        { id: 'r345', label: '缩放后的 3-4-5 直角三角形', x: 0.36, y: 0.48 }
      ];

      var wrap = document.createElement('div');
      wrap.className = 'canvas-wrap';
      var canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', '三读者导线图：A 与 B 相距 1，C 可移动。');
      wrap.appendChild(canvas);
      el.appendChild(wrap);

      var chips = document.createElement('div');
      chips.className = 'chips';
      chips.innerHTML = '<span class="chips-label">把 C 放到</span>';
      presets.forEach(function (p) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.dataset.preset = p.id; b.textContent = p.label;
        b.addEventListener('pointerenter', function () { goPreset(p.id); });
        b.addEventListener('click', function () { goPreset(p.id); });
        chips.appendChild(b);
      });
      el.appendChild(chips);

      var readout = document.createElement('div');
      readout.className = 'dual-readout';
      readout.innerHTML =
        '<div class="stat"><span class="stat-k">半周长 Δ(ABC)</span><span class="stat-v accent" data-r="delta">1.500</span><span class="stat-s">每共享 1 比特的几何下界</span></div>' +
        '<div class="stat"><span class="stat-k">绕行增益 g(C)</span><span class="stat-v" data-r="gain">0.000</span><span class="stat-s">离开直线立刻为正</span></div>' +
        '<div class="stat"><span class="stat-k">树方案 AB + BC</span><span class="stat-v teal" data-r="tree">2.000</span><span class="stat-s">直接铺两段线，每比特 2</span></div>';
      el.appendChild(readout);

      var hint = document.createElement('div');
      hint.className = 'fig-hint';
      hint.innerHTML = '<span>在图上<b>移动指针</b>（触屏可拖动）改变 C：把 C 放在线段 AB 上时 \\(g=0\\)，\\(\\Delta\\) 回落到 \\(|AB|=1\\)；一离开直线，绕行就出现。等边三角形对应每比特 \\(\\tfrac32\\)。</span>';
      el.appendChild(hint);
      rm(readout); rm(hint);

      var ctx2d = canvas.getContext('2d');
      var W = 0, H = 0, dpr = 1, geo = null;
      var anim = 0;

      function dist(p, q) { return Math.hypot(p.x - q.x, p.y - q.y); }
      function sides() {
        return { ab: dist(A, B), bc: dist(B, C), ca: dist(C, A) };
      }
      function geometry() {
        var s = sides();
        var delta = (s.ab + s.bc + s.ca) / 2;
        return { ab: s.ab, bc: s.bc, ca: s.ca, delta: delta, gain: delta - s.ab, perim: 2 * delta };
      }
      function updateStats() {
        var g = geometry();
        var q = function (k) { return readout.querySelector('[data-r="' + k + '"]'); };
        if (q('delta')) q('delta').textContent = fmt(g.delta, 3);
        if (q('gain')) {
          q('gain').textContent = fmt(Math.max(0, g.gain), 3);
          q('gain').classList.toggle('teal', g.gain < 0.002);
          if (g.gain < 0.002) q('gain').classList.remove('accent');
        }
        if (q('tree')) q('tree').textContent = '2.000';
        canvas.setAttribute('aria-label', '三读者导线图：AB 长 1，C 在 (' + fmt(C.x, 2) + ', ' + fmt(C.y, 2) + ')。半周长 ' + fmt(g.delta, 3) + '，绕行增益 ' + fmt(Math.max(0, g.gain), 3) + '。');
      }
      function layout() {
        dpr = Math.min(2.5, window.devicePixelRatio || 1);
        W = Math.max(220, Math.round(wrap.clientWidth || el.clientWidth || 320));
        H = clamp(Math.round(W * 0.55), 250, 372);
        canvas.style.width = '100%';
        canvas.style.height = H + 'px';
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        var wx0 = -0.12, wx1 = 1.12, wy0 = -0.18, wy1 = 0.99;
        var s = Math.min(W / (wx1 - wx0), (H - 6) / (wy1 - wy0));
        var ox = (W - (wx1 - wx0) * s) / 2 + (-wx0) * s;
        var oy = H - (H - (wy1 - wy0) * s) / 2 - (-wy0) * s;
        geo = { s: s, ox: ox, oy: oy };
      }
      function toPx(p) { return { x: geo.ox + p.x * geo.s, y: geo.oy - p.y * geo.s }; }
      function toWorld(px, py) { return { x: (px - geo.ox) / geo.s, y: (geo.oy - py) / geo.s }; }

      function draw() {
        if (!geo) return;
        var c = ctx2d;
        c.clearRect(0, 0, W, H);
        var PA = toPx(A), PB = toPx(B), PC = toPx(C);
        var g = geometry();
        var ink = P.ink, soft = P.inkSoft, muted = P.muted, sur = P.surface;
        var accent = P.accent, blue = P.blue, teal = P.teal;

        // soft triangle fill
        c.beginPath(); c.moveTo(PA.x, PA.y); c.lineTo(PB.x, PB.y); c.lineTo(PC.x, PC.y); c.closePath();
        c.fillStyle = hexA(accent, 0.075); c.fill();

        // edges: AB (accent, pinned), BC (blue), CA (teal)
        function edge(p, q, color, lw) {
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y);
          c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.stroke();
        }
        edge(PA, PB, accent, 2.4);
        edge(PB, PC, blue, 2.2);
        edge(PC, PA, teal, 2.2);

        // edge length pills, placed outward from the centroid
        var cen = { x: (PA.x + PB.x + PC.x) / 3, y: (PA.y + PB.y + PC.y) / 3 };
        function edgePill(p, q, text, color) {
          var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
          var nx = mx - cen.x, ny = my - cen.y;
          var len = Math.hypot(nx, ny);
          if (len < 0.001) { nx = 0; ny = 1; len = 1; }
          nx /= len; ny /= len;
          var lx = clamp(mx + nx * 22, 40, W - 40), ly = clamp(my + ny * 22, 16, H - 14);
          pillLabel(c, text, lx, ly, color, mix(sur, color, 0.10), hexA(color, 0.36));
        }
        edgePill(PA, PB, '|AB| = 1.000', accent);
        edgePill(PB, PC, '|BC| = ' + fmt(g.bc, 3), blue);
        edgePill(PC, PA, '|CA| = ' + fmt(g.ca, 3), teal);

        // vertex dots + labels
        c.fillStyle = ink;
        [[PA, 'A', -11, 16, 'center'], [PB, 'B', 11, 16, 'center']].forEach(function (t) {
          c.beginPath(); c.arc(t[0].x, t[0].y, 3.2, 0, Math.PI * 2); c.fill();
          c.font = '700 12px Inter, "PingFang SC", system-ui, sans-serif';
          c.textAlign = t[4]; c.textBaseline = 'middle'; c.fillStyle = soft;
          c.fillText(t[1], t[0].x + t[2], clamp(t[0].y + t[3], 12, H - 8));
        });

        // C handle
        c.beginPath(); c.arc(PC.x, PC.y, 14, 0, Math.PI * 2);
        c.fillStyle = hexA(accent, 0.16); c.fill();
        c.beginPath(); c.arc(PC.x, PC.y, 6.2, 0, Math.PI * 2);
        c.fillStyle = sur; c.fill(); c.strokeStyle = accent; c.lineWidth = 2.2; c.stroke();
        c.beginPath(); c.arc(PC.x, PC.y, 2.6, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
        c.font = '700 12.5px Inter, "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillStyle = ink;
        c.fillText('C', clamp(PC.x, 12, W - 12), clamp(PC.y - 13, 16, H - 6));

        updateStats();
      }

      function hexA(hex, a) {
        hex = String(hex || '#000000').replace('#', '');
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        var n = parseInt(hex, 16);
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
      }
      function mix(hexA_, hexB_, t) {
        function rgb(h) { h = String(h).replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
        var a = rgb(hexA_), b = rgb(hexB_);
        return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * t) + ',' + Math.round(a[1] + (b[1] - a[1]) * t) + ',' + Math.round(a[2] + (b[2] - a[2]) * t) + ')';
      }

      function markChip(id) {
        Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) {
          var on = b.dataset.preset === id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
      }
      function goPreset(id) {
        var p = presets.filter(function (q) { return q.id === id; })[0];
        if (!p) return;
        markChip(id);
        if (reduceMotion()) { C.x = p.x; C.y = p.y; draw(); return; }
        if (anim) cancelAnimationFrame(anim);
        var from = { x: C.x, y: C.y }, to = { x: p.x, y: p.y }, t0 = performance.now();
        (function step(now) {
          if (!canvas.isConnected) { anim = 0; return; }
          var t = Math.min(1, (now - t0) / 260);
          var e = 1 - Math.pow(1 - t, 3);
          C.x = from.x + (to.x - from.x) * e;
          C.y = from.y + (to.y - from.y) * e;
          draw();
          if (t < 1) anim = requestAnimationFrame(step); else anim = 0;
        })(t0);
      }

      function pointerC(e) {
        var r = canvas.getBoundingClientRect();
        var w = toWorld(e.clientX - r.left, e.clientY - r.top);
        C.x = clamp(w.x, -0.02, 1.02);
        C.y = clamp(w.y, 0.0, 0.97);
        markChip(null);
        draw();
      }
      canvas.addEventListener('pointermove', function (e) {
        if (anim) { cancelAnimationFrame(anim); anim = 0; }
        pointerC(e);
      });
      canvas.addEventListener('pointerdown', function (e) {
        if (anim) { cancelAnimationFrame(anim); anim = 0; }
        pointerC(e);
      });
      canvas.addEventListener('pointerleave', function () { updateStats(); });

      var ro = null, lastW = 0;
      function onResize() {
        if (!canvas.isConnected) { if (ro) ro.disconnect(); return; }
        var w = Math.round(wrap.clientWidth || 0);
        if (!w || w === lastW) return;
        lastW = w;
        layout();
        draw();
      }
      if (window.ResizeObserver) {
        ro = new ResizeObserver(onResize);
        ro.observe(wrap);
      } else {
        window.addEventListener('resize', onResize);
      }
      markChip('equi');
      layout();
      draw();
    }
  };

  /* ====================================================================== *
   * ch1-tensors — 三向一致张量的切片（以及三条私有线之和 U）
   * ====================================================================== */
  function tensorVal(mode, d, i, j, k) {
    if (mode === 'Y' || mode === 'Y4') return (i === j && j === k) ? 1 : 0;
    if (mode === 'U') {
      if (i === 0 && j === k && j >= 1) return 1;
      if (j === 0 && i === k && i >= 1) return 1;
      if (k === 0 && i === j && i >= 1) return 1;
      return 0;
    }
    return 0;
  }

  F['ch1-tensors'] = {
    caption: '同一个 0–1 数组的两种读法。\\(Y=D_{ABC}(d)=\\sum_{j=1}^{d}e_j\\otimes e_j\\otimes e_j\\) 只有体对角线为 1，三个人必须拿到同一个编号；\\(U\\) 是三条“私有线”之和，每项只牵动两个人，第三个被钉在哑元 \\(e_1\\) 上。悬停任意一格：行 \\(i\\) 是 Ada 的选择，列 \\(j\\) 是 Ben 的选择，切片 \\(k\\) 是 Cleo 的选择；固定 \\((i,j)\\) 沿三层看，就是一根“纤维”。',
    mount: function (el, ctx) {
      var P = pal(ctx);
      el.innerHTML = '';
      var state = { mode: 'Y' };

      var chips = document.createElement('div');
      chips.className = 'chips';
      chips.innerHTML = '<span class="chips-label">看的数组</span>';
      [
        { id: 'Y', label: 'D_ABC(3) · 三方共享标签' },
        { id: 'U', label: 'U · 三条私有线之和' },
        { id: 'Y4', label: 'D_ABC(4) · 四个取值' }
      ].forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.dataset.mode = m.id; b.textContent = m.label;
        b.addEventListener('pointerenter', function () { setMode(m.id); });
        b.addEventListener('click', function () { setMode(m.id); });
        chips.appendChild(b);
      });
      el.appendChild(chips);

      var legend = document.createElement('div');
      legend.className = 'tensor-legend';
      legend.innerHTML = '<span><i class="lg-a"></i>A · Ada 的选择 = 行 i</span><span><i class="lg-b"></i>B · Ben 的选择 = 列 j</span><span><i class="lg-c"></i>C · Cleo 的选择 = 切片 k</span>';
      el.appendChild(legend);

      var stage = document.createElement('div');
      stage.className = 'tensor-stage';
      var slices = document.createElement('div');
      slices.className = 'tensor-slices';
      stage.appendChild(slices);
      el.appendChild(stage);

      var axes = document.createElement('div');
      axes.className = 'tensor-axesnote';
      axes.innerHTML = '<span><b>切片</b>：固定 Cleo 的 k，得到一张 d×d 表</span><span><b>格中数字</b>：\(T_{ijk}\)（0 或 1）</span><span><b>沿 k 方向</b>：固定 (i,j) 的三个格子</span>';
      el.appendChild(axes);

      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      el.appendChild(readout);

      var hint = document.createElement('div');
      hint.className = 'fig-hint';
      hint.innerHTML = '<span>悬停任意格子（或聚焦后用键盘浏览）：高亮同一根沿 \\(k\\) 方向的纤维，并读出 \\(T_{ijk}\\) 与对应的简单张量。切换数组，看“三方共享”和“三根私有线”在数组层面差在哪。</span>';
      el.appendChild(hint);
      rm(axes); rm(hint);

      var hovered = null;

      function overview() {
        if (state.mode === 'Y') {
          readout.innerHTML = '<b>D<sub>ABC</sub>(3) = e<sub>1</sub>⊗e<sub>1</sub>⊗e<sub>1</sub> + e<sub>2</sub>⊗e<sub>2</sub>⊗e<sub>2</sub> + e<sub>3</sub>⊗e<sub>3</sub>⊗e<sub>3</sub>。</b> 27 个格子里只有体对角线上的 3 个 1：三人拿到同一编号才记录为 1。固定 \(k\) 就得到一层 3×3 切片。';
        } else if (state.mode === 'U') {
          readout.innerHTML = '<b>U = Σ<sub>j=2..3</sub> (e<sub>1</sub>⊗e<sub>j</sub>⊗e<sub>j</sub> + e<sub>j</sub>⊗e<sub>1</sub>⊗e<sub>j</sub> + e<sub>j</sub>⊗e<sub>j</sub>⊗e<sub>1</sub>)。</b> 只有 6 个 1，每一项都是两根线之间的“私有通话”，第三个人被钉在哑元 e<sub>1</sub>。它没有一项同时牵动三人，但每个割上的秩都与 Y 相同——第 2 章来解释。';
        } else {
          readout.innerHTML = '<b>D<sub>ABC</sub>(4)</b>：四层 4×4 切片，依然只有体对角线 (j,j,j) 上为 1。增大 d 只是把“共享的编号”变多，结构不变。';
        }
        rm(readout);
      }

      function build() {
        hovered = null;
        var d = state.mode === 'Y4' ? 4 : 3;
        slices.innerHTML = '';
        slices.style.gridTemplateColumns = 'repeat(' + d + ', minmax(' + (d > 3 ? '86px' : '0') + ', 1fr))';
        for (var k = 0; k < d; k++) {
          var slice = document.createElement('div');
          slice.className = 't-slice';
          slice.dataset.slice = String(k);
          var cap = document.createElement('div');
          cap.className = 't-slice-cap';
          cap.innerHTML = '<span>切片 <b>k = ' + (k + 1) + '</b></span><span class="t-site">' + (state.mode === 'U' ? 'Cleo · ' + (k === 0 ? '哑元' : '第 ' + k + ' 个值') : 'Cleo · 第 ' + (k + 1) + ' 个取值') + '</span>';
          slice.appendChild(cap);
          var mat = document.createElement('div');
          mat.className = 't-matrix';
          mat.setAttribute('role', 'grid');
          mat.setAttribute('aria-label', 'k 等于 ' + (k + 1) + ' 的切片');
          // header row
          var corner = document.createElement('div'); corner.className = 'tm-corner'; corner.textContent = 'i╲j'; mat.appendChild(corner);
          for (var j = 0; j < d; j++) {
            var h = document.createElement('div'); h.className = 'tm-h'; h.textContent = String(j + 1); mat.appendChild(h);
          }
          for (var i = 0; i < d; i++) {
            var v = document.createElement('div'); v.className = 'tm-v'; v.textContent = String(i + 1); mat.appendChild(v);
            for (var j2 = 0; j2 < d; j2++) {
              var val = tensorVal(state.mode, d, i, j2, k);
              var cell = document.createElement('div');
              cell.className = 't-cell' + (val ? ' is-one' : '');
              cell.setAttribute('role', 'gridcell');
              cell.setAttribute('tabindex', '0');
              cell.dataset.i = String(i); cell.dataset.j = String(j2); cell.dataset.k = String(k); cell.dataset.v = String(val);
              cell.setAttribute('aria-label', 'T_' + (i + 1) + ',' + (j2 + 1) + ',' + (k + 1) + ' = ' + val);
              cell.textContent = String(val);
              mat.appendChild(cell);
            }
          }
          slice.appendChild(mat);
          slices.appendChild(slice);
        }
        overview();
      }

      function cellInfo(cell) {
        var i = +cell.dataset.i, j = +cell.dataset.j, k = +cell.dataset.k, v = +cell.dataset.v;
        var d = state.mode === 'Y4' ? 4 : 3;
        var fiber = [];
        for (var kk = 0; kk < d; kk++) fiber.push(tensorVal(state.mode, d, i, j, kk));
        var head = 'T<sub>' + (i + 1) + ',' + (j + 1) + ',' + (k + 1) + '</sub> = <b>' + v + '</b>';
        var body;
        if (state.mode === 'Y') {
          body = v ? '三方共享标签的第 ' + (i + 1) + ' 个取值：\(e_{' + (i + 1) + '}\\otimes e_{' + (j + 1) + '}\\otimes e_{' + (k + 1) + '}\)，三个下标相等。' : '三人的编号不完全相同（' + [i + 1, j + 1, k + 1].join('、') + '），共享标签不允许，所以是 0。';
        } else if (state.mode === 'Y4') {
          body = v ? '第 ' + (i + 1) + ' 个共享取值：\(e_{' + (i + 1) + '}\\otimes e_{' + (i + 1) + '}\\otimes e_{' + (i + 1) + '}\)；三个下标相等。' : '三个下标 (' + [i + 1, j + 1, k + 1].join(',') + ') 不全相等，因此为 0。';
        } else {
          if (!v) {
            body = '这个位置三条私有线都不经过，所以是 0。';
          } else if (i === 0) {
            body = '来自 BC 上的私有线 \(e_1\\otimes e_j\\otimes e_j\)：A 被钉在哑元 e<sub>1</sub>，真正共享编号的是 B、C。';
          } else if (j === 0) {
            body = '来自 CA 上的私有线 \(e_j\\otimes e_1\\otimes e_j\)：B 被钉在哑元 e<sub>1</sub>，真正共享编号的是 A、C。';
          } else {
            body = '来自 AB 上的私有线 \(e_j\\otimes e_j\\otimes e_1\)：C 被钉在哑元 e<sub>1</sub>，真正共享编号的是 A、B。';
          }
        }
        readout.innerHTML = head + '　' + body + '<br><span style="color:var(--muted);font-size:11.5px">固定 (i,j)=( ' + (i + 1) + ', ' + (j + 1) + ' ) 沿 k 看，纤维是 (' + fiber.join(', ') + ')。</span>';
        rm(readout);
      }

      function onEnter(e) {
        var cell = e.target.closest ? e.target.closest('.t-cell') : null;
        if (!cell || !slices.contains(cell)) return;
        if (hovered === cell) return;
        hovered = cell;
        var i = cell.dataset.i, j = cell.dataset.j, k = cell.dataset.k;
        Array.prototype.forEach.call(slices.querySelectorAll('.t-cell'), function (c) {
          c.classList.toggle('is-hit', c.dataset.i === i && c.dataset.j === j && c.dataset.k === k);
          c.classList.toggle('is-fiber', c.dataset.i === i && c.dataset.j === j);
        });
        Array.prototype.forEach.call(slices.querySelectorAll('.t-slice'), function (s) {
          s.classList.toggle('is-current', s.dataset.slice === k);
        });
        cellInfo(cell);
      }
      function clearHover() {
        hovered = null;
        Array.prototype.forEach.call(slices.querySelectorAll('.t-cell'), function (c) { c.classList.remove('is-hit', 'is-fiber'); });
        Array.prototype.forEach.call(slices.querySelectorAll('.t-slice'), function (s) { s.classList.remove('is-current'); });
        overview();
      }
      slices.addEventListener('pointerover', onEnter);
      slices.addEventListener('focusin', onEnter);
      slices.addEventListener('pointerleave', clearHover);
      slices.addEventListener('focusout', function (e) {
        if (!e.relatedTarget || !slices.contains(e.relatedTarget)) clearHover();
      });

      function setMode(id) {
        if (state.mode === id) return;
        state.mode = id;
        Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) {
          var on = b.dataset.mode === id;
          b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        build();
      }

      // initial
      Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) { b.setAttribute('aria-pressed', 'false'); });
      var activeChip = chips.querySelector('[data-mode="Y"]');
      if (activeChip) { activeChip.classList.add('is-active'); activeChip.setAttribute('aria-pressed', 'true'); }
      build();
      rm(readout);
    }
  };

  /* ====================================================================== *
   * ch2-cutrank — 展平与割秩：Y 与 U 在每个割上同秩
   * ====================================================================== */
  function rankFloat(mat) {
    // Gaussian elimination with partial pivoting; matrices here are 0/1, tiny and exact enough.
    var m = mat.length, n = m ? mat[0].length : 0;
    var A = mat.map(function (r) { return r.slice(); });
    var rank = 0, eps = 1e-9;
    for (var c = 0; c < n && rank < m; c++) {
      var piv = -1, best = eps;
      for (var i = rank; i < m; i++) { if (Math.abs(A[i][c]) > best) { best = Math.abs(A[i][c]); piv = i; } }
      if (piv < 0) continue;
      var tmp = A[rank]; A[rank] = A[piv]; A[piv] = tmp;
      for (var r = rank + 1; r < m; r++) {
        var f = A[r][c] / A[rank][c];
        if (f) for (var cc = c; cc < n; cc++) A[r][cc] -= f * A[rank][cc];
      }
      rank++;
    }
    return rank;
  }

  F['ch2-cutrank'] = {
    caption: '把一个 3×3×3 的数组沿割 \\(A\\mid BC\\) 展平：把被隔离站点的指标放到行，另外两站的指标放到列。悬停某一行或某个格子，看它的非零支撑。惊人的事实是：三方共享标签 \\(Y\\) 与三条私有线之和 \\(U\\) 在三个割上秩都等于 3（把 \\(d\\) 换成任意 \\(d\\) 也一样）——这一章因此必须找到比单个割更强的工具。',
    mount: function (el, ctx) {
      var P = pal(ctx);
      el.innerHTML = '';
      var d = 3;
      var names = ['A', 'B', 'C'], full = ['Ada', 'Ben', 'Cleo'];
      var Y = {}, U = {};
      function K(arr) { return arr.join(','); }
      for (var j = 0; j < d; j++) Y[K([j, j, j])] = 1;
      for (var jj = 1; jj < d; jj++) { U[K([0, jj, jj])] = 1; U[K([jj, 0, jj])] = 1; U[K([jj, jj, 0])] = 1; }
      var state = { cut: 0 };

      var chips = document.createElement('div');
      chips.className = 'chips';
      chips.innerHTML = '<span class="chips-label">沿哪个割展平</span>';
      [0, 1, 2].forEach(function (s) {
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'chip'; b.dataset.cut = String(s);
        b.textContent = '割 ' + names[s] + ' | ' + names[(s + 1) % 3] + names[(s + 2) % 3];
        b.addEventListener('pointerenter', function () { setCut(s); });
        b.addEventListener('click', function () { setCut(s); });
        chips.appendChild(b);
      });
      el.appendChild(chips);

      var stage = document.createElement('div');
      stage.className = 'cut-stage';
      var mats = document.createElement('div');
      mats.className = 'cut-mats';
      stage.appendChild(mats);
      el.appendChild(stage);

      var summary = document.createElement('div');
      summary.className = 'cut-summary';
      el.appendChild(summary);

      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      el.appendChild(readout);

      var hint = document.createElement('div');
      hint.className = 'fig-hint';
      hint.innerHTML = '<span>悬停矩阵中的<b>一行或一格</b>：高亮整行支撑，并读出它来自哪个简单张量。切换割只是重新排列行列——“同秩”不是巧合。</span>';
      el.appendChild(hint);
      rm(hint);

      function cosine(s, arr) { // insert site s's coordinate into arr at right place
        var out = []; var p = 0;
        for (var t = 0; t < 3; t++) { if (t === s) out.push(arr[p++]); else out.push(null); }
        return out;
      }
      function flatten(T, s) {
        var others = [0, 1, 2].filter(function (o) { return o !== s; });
        var cols = [];
        for (var a = 0; a < d; a++) for (var b = 0; b < d; b++) {
          var arr = []; arr[s] = null; arr[others[0]] = a; arr[others[1]] = b;
          cols.push({ a: a, b: b, arr: arr });
        }
        var rows = [];
        for (var i = 0; i < d; i++) {
          var row = [];
          for (var c = 0; c < cols.length; c++) {
            var coords = cols[c].arr.slice(); coords[s] = i;
            row.push(T[K(coords)] || 0);
          }
          rows.push(row);
        }
        return { rows: rows, cols: cols, others: others, rank: rankFloat(rows) };
      }

      var cached = {};
      function precompute() {
        [0, 1, 2].forEach(function (s) {
          cached[s] = { Y: flatten(Y, s), U: flatten(U, s) };
        });
      }
      precompute();

      function overview() {
        var f = cached[state.cut].Y;
        var s = state.cut, others = f.others;
        readout.innerHTML = '沿割 <b>' + names[s] + ' | ' + names[others[0]] + names[others[1]] + '</b>：行是 ' + full[s] + ' 的指标，列是 (' + full[others[0]] + ', ' + full[others[1]] + ') 的联合指标。两个矩阵的秩都是 <b>' + f.rank + '</b>：\\(Y\\) 的每一行只有一个 1，\\(U\\) 的每一行有两个 1，三行各自支撑在互不相交的列上，因此都线性无关。<br><span style="color:var(--muted);font-size:11.5px">提示：把列按 \\((j,k)=(1,1),(1,2),…,(3,3)\\) 排；悬停一行，看它亮起的位置。</span>';
        rm(readout);
      }

      function rowSupport(rows, ri) {
        var out = [];
        for (var c = 0; c < rows[ri].length; c++) if (rows[ri][c]) out.push(c);
        return out;
      }

      function describe(name, f, ri, ci) {
        var s = state.cut, others = f.others;
        var rows = f.rows;
        var sup = rowSupport(rows, ri).map(function (c) { return '(' + (f.cols[c].a + 1) + ',' + (f.cols[c].b + 1) + ')'; }).join('、');
        var rowName = full[s] + ' = ' + (ri + 1);
        var title = name === 'Y' ? '目标 Y = D_ABC(3)' : '冒充者 U = 三条私有线';
        var html = '<b>' + title + '</b>　' + rowName + ' 行：非零列是 ' + sup + '。';
        if (ci != null) {
          var val = rows[ri][ci];
          var coords = f.cols[ci].arr.slice(); coords[s] = ri;
          html += ' 格 (' + coords.map(function (x) { return x + 1; }).join(',') + ') 处为 <b>' + val + '</b>。';
        }
        if (name === 'Y') {
          html += ' 这一行只有一个 1：\\(e_{' + (ri + 1) + '}\\otimes e_{' + (ri + 1) + '}\\otimes e_{' + (ri + 1) + '}\\)，孤立 ' + names[s] + ' 后只有一个列被占用。';
        } else {
          html += ' 这一行的两个 1 来自两条经过 ' + names[s] + ' 的私有线；三行支撑彼此不交，所以行秩仍是 ' + f.rank + '。';
        }
        readout.innerHTML = html;
        rm(readout);
      }

      function renderMatrices() {
        var f = cached[state.cut];
        var s = state.cut;
        mats.innerHTML = '';
        [['Y', '目标 Y = D_ABC(3)'], ['U', '冒充者 U = 三条私有线']].forEach(function (pair) {
          var name = pair[0], fl = f[name];
          var card = document.createElement('div');
          card.className = 'cut-card' + (name === 'Y' ? ' is-prime' : '');
          card.dataset.tensor = name;
          var head = document.createElement('div');
          head.className = 'cut-card-head';
          head.innerHTML = '<div class="cut-card-title">' + pair[1] + '<span>行 ' + names[s] + ' = i　·　列 (' + names[fl.others[0]] + ',' + names[fl.others[1]] + ') = (a,b)</span></div><span class="cut-rank">rank <b>' + fl.rank + '</b></span>';
          card.appendChild(head);

          var scroller = document.createElement('div');
          scroller.className = 'cut-scroll';
          var table = document.createElement('table');
          table.className = 'cut-table';
          table.setAttribute('role', 'grid');
          table.setAttribute('aria-label', pair[1] + ' 沿割 ' + names[s] + ' 的展平矩阵');
          var thead = document.createElement('thead');
          var hr = document.createElement('tr');
          var corner = document.createElement('th');
          corner.className = 'ct-corner';
          corner.scope = 'col';
          corner.textContent = names[s] + ' ╲ ' + names[fl.others[0]] + names[fl.others[1]];
          hr.appendChild(corner);
          fl.cols.forEach(function (col, ci) {
            var th = document.createElement('th');
            th.className = 'ct-col'; th.scope = 'col';
            th.dataset.col = String(ci);
            th.textContent = String(col.a + 1) + String(col.b + 1);
            th.title = '(' + names[fl.others[0]] + ',' + names[fl.others[1]] + ') = (' + (col.a + 1) + ',' + (col.b + 1) + ')';
            hr.appendChild(th);
          });
          thead.appendChild(hr); table.appendChild(thead);
          var tbody = document.createElement('tbody');
          for (var ri = 0; ri < d; ri++) {
            var tr = document.createElement('tr');
            tr.dataset.row = String(ri);
            var rh = document.createElement('th');
            rh.className = 'ct-row'; rh.scope = 'row'; rh.tabIndex = 0;
            rh.dataset.rowLabel = String(ri);
            rh.textContent = String(ri + 1);
            rh.setAttribute('aria-label', names[s] + ' 的指标为 ' + (ri + 1) + ' 的行');
            tr.appendChild(rh);
            for (var ci = 0; ci < fl.cols.length; ci++) {
              var val = fl.rows[ri][ci];
              var td = document.createElement('td');
              td.className = 'cut-cell' + (val ? ' is-one' : '');
              td.tabIndex = 0;
              td.dataset.row = String(ri); td.dataset.col = String(ci);
              td.setAttribute('role', 'gridcell');
              td.setAttribute('aria-label', '第 ' + (ri + 1) + ' 行第 ' + (ci + 1) + ' 列，值为 ' + val);
              td.textContent = String(val);
              tr.appendChild(td);
            }
            tbody.appendChild(tr);
          }
          table.appendChild(tbody);
          scroller.appendChild(table);
          card.appendChild(scroller);
          card._fl = fl; card._name = name;
          mats.appendChild(card);
        });
      }

      function clearHighlight() {
        Array.prototype.forEach.call(mats.querySelectorAll('.cut-cell'), function (c) { c.classList.remove('is-hit', 'is-rowhit', 'is-fiber'); });
        Array.prototype.forEach.call(mats.querySelectorAll('.cut-row'), function (r) { r.classList.remove('is-hot'); });
        Array.prototype.forEach.call(mats.querySelectorAll('.ct-row'), function (r) { r.classList.remove('is-hot'); });
      }
      function highlightRow(card, amount) {
        Array.prototype.forEach.call(mats.querySelectorAll('.cut-card'), function (c) { c.classList.toggle('is-dim', amount && c !== card); });
      }
      function hoverTarget(td, isRow) {
        var card = td.closest('.cut-card');
        var ri = +td.dataset.row;
        var ci = td.classList.contains('cut-cell') ? +td.dataset.col : null;
        clearHighlight();
        var fl = card._fl;
        Array.prototype.forEach.call(mats.querySelectorAll('.cut-card'), function (c) { c.classList.toggle('is-dim', c !== card); });
        Array.prototype.forEach.call(card.querySelectorAll('tr, .ct-row'), function (tr) {
          if (+tr.dataset.row === ri || +tr.dataset.rowLabel === ri) tr.classList.add('is-hot');
        });
        Array.prototype.forEach.call(card.querySelectorAll('.cut-cell'), function (cell) {
          if (+cell.dataset.row === ri) {
            cell.classList.add('is-rowhit');
            if (ci != null && +cell.dataset.col === ci) cell.classList.add('is-hit');
            if (ci != null && +cell.dataset.col === ci) {
              // highlight same column (fiber) in the other rows too
            }
          }
          if (ci != null && +cell.dataset.col === ci) cell.classList.add('is-fiber');
        });
        describe(card._name, fl, ri, ci);
      }

      mats.addEventListener('pointerover', function (e) {
        var el2 = e.target;
        if (!el2 || !el2.closest) return;
        var cell = el2.closest('.cut-cell');
        if (cell) { hoverTarget(cell, false); return; }
        var rowHead = el2.closest('.ct-row');
        if (rowHead) {
          var card = rowHead.closest('.cut-card');
          var ri = +rowHead.dataset.rowLabel;
          var fake = card.querySelector('.cut-cell[data-row="' + ri + '"]');
          if (fake) hoverTarget(fake, true);
        }
      });
      mats.addEventListener('focusin', function (e) {
        var el2 = e.target;
        if (!el2 || !el2.closest) return;
        var cell = el2.closest('.cut-cell');
        if (cell) { hoverTarget(cell, false); return; }
        var rowHead = el2.closest('.ct-row');
        if (rowHead) {
          var card = rowHead.closest('.cut-card'); var ri = +rowHead.dataset.rowLabel;
          var fake = card.querySelector('.cut-cell[data-row="' + ri + '"]');
          if (fake) hoverTarget(fake, true);
        }
      });
      mats.addEventListener('pointerleave', function () { clearHighlight(); overview(); });
      mats.addEventListener('focusout', function (e) {
        if (!e.relatedTarget || !mats.contains(e.relatedTarget)) { clearHighlight(); overview(); }
      });

      function setCut(s) {
        if (state.cut === s) return;
        state.cut = s;
        Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) {
          var on = +b.dataset.cut === s;
          b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderMatrices();
        clearHighlight();
        overview();
      }

      function buildSummary() {
        var html = '';
        [0, 1, 2].forEach(function (s) {
          var o = [0, 1, 2].filter(function (x) { return x !== s; });
          html += '<span class="cs-pill">' + names[s] + '|' + names[o[0]] + names[o[1]] + '：Y <b>' + cached[s].Y.rank + '</b> · U <b>' + cached[s].U.rank + '</b></span>';
        });
        html += '<span class="cs-note">三个割上两种张量的秩完全一致。单看任何一个割，都分不出“三方会议”和“三根私有线”。</span>';
        summary.innerHTML = html;
      }

      Array.prototype.forEach.call(chips.querySelectorAll('.chip'), function (b) { b.setAttribute('aria-pressed', 'false'); });
      var first = chips.querySelector('[data-cut="0"]');
      if (first) { first.classList.add('is-active'); first.setAttribute('aria-pressed', 'true'); }
      renderMatrices();
      buildSummary();
      overview();
    }
  };

  /* ====================================================================== *
   * ch3-decomp — 加法表的三项分解
   * ====================================================================== */
  F['ch3-decomp'] = {
    caption: '两比特加法表的三个简单张量。把指针移到任一项上：项 1 先在所有四个格子里写下中间答案 \\(e_1\\)，项 2、3 再用负系数把两个角落分别修正为 \\(e_0\\) 与 \\(e_2\\)。最后 \\(T=\\sum_{i,j}e_i\\otimes e_j\\otimes e_{i+j}\\)。C 端按输出展平有 3 个非零行，割秩迫使至少 3 项，所以三项最优。',
    mount: function (el, ctx) {
      var P = pal(ctx);
      el.innerHTML = '';
      var terms = [
        { id: '0', k: '项 1 · 先铺满中间答案', formula: '(e_0+e_1)\\otimes(e_0+e_1)\\otimes e_1', cells: { '0,0': 'e_1', '0,1': 'e_1', '1,0': 'e_1', '1,1': 'e_1' } },
        { id: '1', k: '项 2 · 修正 (0,0)', formula: 'e_0\\otimes e_0\\otimes(e_0-e_1)', cells: { '0,0': 'e_0-e_1' } },
        { id: '2', k: '项 3 · 修正 (1,1)', formula: 'e_1\\otimes e_1\\otimes(e_2-e_1)', cells: { '1,1': 'e_2-e_1' } },
        { id: 'sum', k: '和 T = 项 1 + 项 2 + 项 3', formula: 'T=\\sum_{i,j}e_i\\otimes e_j\\otimes e_{i+j}', cells: { '0,0': 'e_0', '0,1': 'e_1', '1,0': 'e_1', '1,1': 'e_2' }, sum: true }
      ];
      var infos = {
        none: '<b>三项相加得到完整的加法表。</b> 把指针移到任一项上（或用 Tab 聚焦），看它负责哪些格子、又如何被负系数抵消；悬停“和”看最终输出。',
        '0': '<b>项 1 是铺满的底稿：</b> \\((e_0+e_1)\\otimes(e_0+e_1)\\) 展开成四个输入格子，Cleo 端统一先给中间答案 \\(e_1\\)。一个简单张量就覆盖了全部四种输入，代价是角落里写错了答案。',
        '1': '<b>项 2 只改 (0,0)：</b> 在 \\(e_0\\otimes e_0\\) 这一格加上 \\(e_0-e_1\\)。与项 1 留下的 \\(e_1\\) 相加得 \\(e_0\\)，角落 (0,0) 就恢复正确；负系数让它只“修”这一格，不会污染别处。',
        '2': '<b>项 3 只改 (1,1)：</b> 在 \\(e_1\\otimes e_1\\) 这一格加上 \\(e_2-e_1\\)。抵消掉项 1 的 \\(e_1\\)，剩下 \\(e_2\\)，正是 \\(1+1=2\\)。',
        sum: '<b>四个格子的最终输出：</b> \\(e_0,e_1,e_1,e_2\\)，对应 \\(0,1,1,2\\)。在 Cleo 端按输出 \\(k\\) 展平：输出 0、1、2 各占一个非零行，割秩为 3，所以至少需要 3 个简单张量——这三项已经最优。'
      };

      var decomp = document.createElement('div');
      decomp.className = 'decomp';
      var cols = document.createElement('div');
      cols.className = 'dc-cols';
      decomp.appendChild(cols);
      el.appendChild(decomp);

      var foot = document.createElement('div');
      foot.className = 'dc-foot';
      foot.innerHTML = '<span><b>C 端展平</b>：输出 0、1、2 各有一行 → 割秩 3 → 至少 3 项</span><span><b>只许非负系数</b>：不能“先铺再修”，四个格子要 4 项</span>';
      el.appendChild(foot);

      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      readout.innerHTML = infos.none;
      el.appendChild(readout);

      var hint = document.createElement('div');
      hint.className = 'fig-hint';
      hint.innerHTML = '<span>悬停 / 聚焦任一项看它的支撑；新出现的负号有实际作用：把“覆盖全部输入”与“逐个修正”分开，正是它带来的开销。</span>';
      el.appendChild(hint);
      rm(foot); rm(readout); rm(hint);

      terms.forEach(function (t) {
        var col = document.createElement('div');
        col.className = 'dc-col'; col.dataset.term = t.id; col.tabIndex = 0;
        col.setAttribute('role', 'group');
        col.setAttribute('aria-label', t.k);
        var head = document.createElement('div');
        head.className = 'dc-head';
        head.innerHTML = '<span class="dc-k">' + (t.sum ? '和' : t.k.split(' · ')[0]) + '</span><span class="dc-k" style="color:var(--ink-soft);text-transform:none;letter-spacing:0;font-weight:600">' + (t.sum ? t.k : t.k.split(' · ')[1]) + '</span><div class="dc-formula"><span>\\(' + t.formula + '\\)</span></div>';
        col.appendChild(head);
        var grid = document.createElement('div');
        grid.className = 'dc-grid';
        grid.innerHTML = '<div class="dg-corner">i╲j</div><div class="dg-h">0</div><div class="dg-h">1</div>';
        for (var i = 0; i < 2; i++) {
          var vr = document.createElement('div'); vr.className = 'dg-v'; vr.textContent = String(i); grid.appendChild(vr);
          for (var j = 0; j < 2; j++) {
            var key = i + ',' + j;
            var has = !!t.cells[key];
            var cell = document.createElement('div');
            cell.className = 'dc-cell' + (has ? ' is-on' : ' is-zero');
            cell.innerHTML = has ? '<span>\\(' + t.cells[key] + '\\)</span>' : '<span>0</span>';
            grid.appendChild(cell);
          }
        }
        col.appendChild(grid);
        cols.appendChild(col);

        if (t.sum) return;
        col.addEventListener('pointerenter', function () { focusTerm(t.id); });
        col.addEventListener('focusin', function () { focusTerm(t.id); });
      });

      function focusTerm(id) {
        decomp.dataset.focus = id;
        readout.innerHTML = infos[id];
        rm(readout);
      }
      function clearFocus() {
        delete decomp.dataset.focus;
        readout.innerHTML = infos.none;
        rm(readout);
      }
      decomp.addEventListener('pointerleave', clearFocus);
      decomp.addEventListener('focusout', function (e) {
        if (!e.relatedTarget || !decomp.contains(e.relatedTarget)) clearFocus();
      });
      var sumCol = cols.querySelector('[data-term="sum"]');
      if (sumCol) {
        sumCol.addEventListener('pointerenter', function () { delete decomp.dataset.focus; readout.innerHTML = infos.sum; rm(readout); });
        sumCol.addEventListener('focusin', function () { delete decomp.dataset.focus; readout.innerHTML = infos.sum; rm(readout); });
      }
      rm(readout); rm(foot); rm(hint);
      rm(cols);
    }
  };

  /* ====================================================================== *
   * ch4-width — 平均宽度 = 半周长：旋转方向、影子宽度、积分
   * ====================================================================== */
  F['ch4-width'] = {
    caption: '平均宽度就是半周长。左：单位等边三角形在方向 \\(u_\\theta\\) 上的投影宽度 \\(b_I(\\theta)=\\max x\\cdot u_\\theta-\\min x\\cdot u_\\theta\\)，两条虚线是支撑线，双箭头是宽度。右：\\(b_I(\\theta)\\) 随 \\(\\theta\\in[0,\\pi]\\) 的整条曲线；曲线下面积 \\(\\int_0^\\pi b_I(\\theta)\\,d\\theta=2\\Delta\\) 等于周长，所以 \\(\\Delta=\\tfrac12\\int_0^\\pi b_I\\,d\\theta\\) 恰是半周长。悬停曲线上任意位置选 \\(\\theta\\)（或在左图让 \\(u_\\theta\\) 指向指针）；离开后方向缓慢转动。',
    mount: function (el, ctx) {
      var P = pal(ctx);
      el.innerHTML = '';
      var reduce = reduceMotion();

      var wrap = document.createElement('div');
      wrap.className = 'canvas-wrap';
      var canvas = document.createElement('canvas');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', '旋转方向上的投影宽度：左图是单位等边三角形及其支撑线，右图是宽度随角度变化的曲线，曲线下面积等于周长。');
      wrap.appendChild(canvas);
      el.appendChild(wrap);

      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      readout.innerHTML =
        '<span style="display:inline-flex;gap:6px;align-items:baseline;margin-right:16px"><span class="k">方向</span><span class="v" data-r="theta"></span></span>' +
        '<span style="display:inline-flex;gap:6px;align-items:baseline;margin-right:16px"><span class="k">宽度 \\(b_I(\\theta)\\)</span><span class="v" data-r="b" style="color:var(--accent)"></span></span>' +
        '<span style="display:inline-flex;gap:6px;align-items:baseline;margin-right:16px"><span class="k">面积 \\(\\int_0^\\pi b\\,d\\theta\\)</span><span class="v" data-r="int" style="color:var(--teal)"></span></span>' +
        '<span style="display:inline-flex;gap:6px;align-items:baseline"><span class="k">半周长 \\(\\Delta\\)</span><span class="v" data-r="delta" style="color:var(--ink)"></span></span>';
      el.appendChild(readout);

      var hint = document.createElement('div');
      hint.className = 'fig-hint';
      hint.innerHTML = '<span>在右图曲线上<b>左右移动指针</b>选 \\(\\theta\\)；在左图移动，则让方向 \\(u_\\theta\\) 指向指针。两条虚线随方向转动、始终夹住三角形，它们之间的距离就是 \\(b_I(\\theta)\\)；曲线下的面积恒等于 \\(2\\Delta\\)。</span>';
      el.appendChild(hint);
      rm(readout); rm(hint);

      var c2d = canvas.getContext('2d');
      var W = 0, H = 0, dpr = 1;
      var layout = null;
      var theta = Math.PI / 3;
      var hovering = false;
      var alive = true;
      var raf = 0;
      var lastT = 0;
      var reduce = reduceMotion();

      var h0 = Math.sqrt(3) / 6, h1 = Math.sqrt(3) / 3;
      var pts = [{ x: -0.5, y: -h0 }, { x: 0.5, y: -h0 }, { x: 0, y: h1 }];
      var side = 1;
      var halfPerim = 1.5;

      function widthAt(a) {
        var ux = Math.cos(a), uy = Math.sin(a);
        var mn = Infinity, mx = -Infinity;
        for (var i = 0; i < pts.length; i++) {
          var p = pts[i].x * ux + pts[i].y * uy;
          if (p < mn) mn = p; if (p > mx) mx = p;
        }
        return mx - mn;
      }

      function hexA(hex, a) {
        hex = String(hex || '#000000').replace('#', '');
        if (hex.length === 3) hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
        var n = parseInt(hex, 16);
        return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
      }
      function font(size, weight) { return (weight || 500) + ' ' + size + 'px Inter, "PingFang SC", "Noto Sans SC", system-ui, sans-serif'; }

      function computeLayout() {
        dpr = Math.min(2.5, window.devicePixelRatio || 1);
        var w = Math.max(230, Math.round(wrap.clientWidth || el.clientWidth || 320));
        var wide = w >= 600;
        W = w;
        H = wide ? 372 : 506;
        canvas.style.width = '100%';
        canvas.style.height = H + 'px';
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        c2d.setTransform(dpr, 0, 0, dpr, 0, 0);
        var left, right;
        if (wide) {
          left = { x: 0, y: 0, w: Math.round(W * 0.47), h: H };
          right = { x: left.w + 6, y: 0, w: W - left.w - 6, h: H };
        } else {
          left = { x: 0, y: 0, w: W, h: 236 };
          right = { x: 0, y: 246, w: W, h: H - 246 };
        }
        var polyCx = left.x + left.w / 2;
        var polyCy = left.y + left.h / 2 + 4;
        var s = Math.min(left.w * 0.55, left.h * 0.56);
        layout = {
          wide: wide, left: left, right: right,
          poly: { cx: polyCx, cy: polyCy, s: s },
          plot: {
            x0: right.x + 46, x1: right.x + right.w - 16,
            y0: right.y + 18, y1: right.y + right.h - 34,
            yMax: 1.25
          }
        };
      }

      function toPx(x, y) {
        var p = layout.poly;
        return { x: p.cx + x * p.s, y: p.cy - y * p.s };
      }

      function draw() {
        if (!layout) return;
        var c = c2d;
        var ink = P.ink, soft = P.inkSoft, muted = P.muted, faint = P.faint, sur = P.surface;
        var accent = P.accent, teal = P.teal, gold = P.gold, border = P.border, grid = P.grid;
        c.clearRect(0, 0, W, H);

        var L = layout.left, R = layout.right, p = layout.poly, plot = layout.plot;
        var thetaDisp = ((theta % Math.PI) + Math.PI) % Math.PI;
        var ux = Math.cos(thetaDisp), uy = Math.sin(thetaDisp);
        var nx = -uy, ny = ux;

        /* ---------------- left panel ---------------- */
        c.save();
        c.beginPath(); c.rect(L.x, L.y, L.w, L.h); c.clip();

        // projections onto u
        var proj = pts.map(function (q) { return q.x * ux + q.y * uy; });
        var mn = Math.min.apply(null, proj), mx = Math.max.apply(null, proj);
        var qs = pts.map(function (q) { return q.x * nx + q.y * ny; });
        var qMax = Math.max.apply(null, qs), qMin = Math.min.apply(null, qs);
        var span = 1.35;
        // strip between the two support lines
        function ptOn(pv, tv) { // pv * u + tv * n  in world
          return toPx(pv * ux + tv * nx, pv * uy + tv * ny);
        }
        var s1 = ptOn(mn, -span), s2 = ptOn(mn, span), s3 = ptOn(mx, span), s4 = ptOn(mx, -span);
        c.beginPath(); c.moveTo(s1.x, s1.y); c.lineTo(s2.x, s2.y); c.lineTo(s3.x, s3.y); c.lineTo(s4.x, s4.y); c.closePath();
        c.fillStyle = hexA(accent, 0.085); c.fill();

        // polygon
        var pp = pts.map(function (q) { return toPx(q.x, q.y); });
        c.beginPath(); c.moveTo(pp[0].x, pp[0].y); c.lineTo(pp[1].x, pp[1].y); c.lineTo(pp[2].x, pp[2].y); c.closePath();
        c.fillStyle = hexA(accent, 0.10); c.fill();
        c.strokeStyle = soft; c.lineWidth = 1.4; c.lineJoin = 'round'; c.stroke();

        // support lines (dashed)
        [mn, mx].forEach(function (pv) {
          var a = ptOn(pv, -span), b = ptOn(pv, span);
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y);
          c.setLineDash([5, 4]); c.strokeStyle = hexA(accent, 0.85); c.lineWidth = 1.25; c.stroke(); c.setLineDash([]);
        });

        // width arrow: placed on the emptier side along n
        var sidePlus = qMax + 0.23, sideMinus = -(qMin - 0.23);
        var t = sidePlus <= sideMinus ? sidePlus : (qMin - 0.23);
        t = clamp(t, -0.66, 0.66);
        var a1 = ptOn(mn, t), a2 = ptOn(mx, t);
        c.beginPath(); c.moveTo(a1.x, a1.y); c.lineTo(a2.x, a2.y);
        c.strokeStyle = accent; c.lineWidth = 1.9; c.lineCap = 'round'; c.stroke();
        // arrowheads
        [[a1, a2], [a2, a1]].forEach(function (pair) {
          var from = pair[0], to = pair[1];
          var ang = Math.atan2(to.y - from.y, to.x - from.x);
          var hd = 6.5;
          c.beginPath();
          c.moveTo(from.x + Math.cos(ang + 0.48) * hd, from.y + Math.sin(ang + 0.48) * hd);
          c.lineTo(from.x, from.y);
          c.lineTo(from.x + Math.cos(ang - 0.48) * hd, from.y + Math.sin(ang - 0.48) * hd);
          c.strokeStyle = accent; c.lineWidth = 1.9; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
        });

        // direction u_theta from the centroid
        var cenW = { x: 0, y: (-h0 - h0 + h1) / 3 };
        var o = toPx(cenW.x, cenW.y);
        var len = 0.56 * p.s;
        var tip = { x: o.x + ux * len, y: o.y - uy * len };
        c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(tip.x, tip.y);
        c.strokeStyle = ink; c.lineWidth = 1.5; c.stroke();
        c.beginPath(); c.arc(o.x, o.y, 2.6, 0, Math.PI * 2); c.fillStyle = ink; c.fill();
        // arrowhead
        var angU = Math.atan2(tip.y - o.y, tip.x - o.x);
        c.beginPath(); c.moveTo(tip.x, tip.y);
        c.lineTo(tip.x - Math.cos(angU - 0.42) * 8, tip.y - Math.sin(angU - 0.42) * 8);
        c.lineTo(tip.x - Math.cos(angU + 0.42) * 8, tip.y - Math.sin(angU + 0.42) * 8);
        c.closePath(); c.fillStyle = ink; c.fill();
        // angle arc from +x
        c.beginPath(); c.arc(o.x, o.y, 22, 0, -thetaDisp, true);
        c.strokeStyle = hexA(accent, 0.9); c.lineWidth = 1.2; c.stroke();

        // vertex dots and letters
        var letterOff = [[-10, 13], [10, 13], [0, -14]];
        pp.forEach(function (q, i) {
          c.beginPath(); c.arc(q.x, q.y, 3.4, 0, Math.PI * 2); c.fillStyle = ink; c.fill();
          c.font = font(12, 700); c.fillStyle = soft; c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(['A', 'B', 'C'][i], q.x + letterOff[i][0], q.y + letterOff[i][1]);
        });

        // labels on canvas
        c.font = font(11, 600); c.fillStyle = muted; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText('单位等边三角形 · 投影宽度', L.x + 14, L.y + 12);
        pillLabel(c, 'b(θ) = ' + widthAt(thetaDisp).toFixed(3), (a1.x + a2.x) / 2, (a1.y + a2.y) / 2, accent, sur, hexA(accent, 0.38));
        // u_theta label near the tip
        var lx = tip.x + ux * 14, ly = tip.y - uy * 14;
        c.font = font(11.5, 650); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('u', clamp(lx, 14, L.x + L.w - 14), clamp(ly, 16, L.y + L.h - 12));
        c.font = font(8.5, 600); c.fillText('θ', clamp(lx, 14, L.x + L.w - 14) + 6, clamp(ly, 16, L.y + L.h - 12) + 4);
        c.restore();

        /* ---------------- divider ---------------- */
        c.beginPath();
        if (layout.wide) { c.moveTo(L.x + L.w + 3, L.y + 14); c.lineTo(L.x + L.w + 3, L.y + L.h - 14); }
        else { c.moveTo(14, L.y + L.h + 3); c.lineTo(W - 14, L.y + L.h + 3); }
        c.strokeStyle = border; c.lineWidth = 1; c.stroke();

        /* ---------------- right panel: b(theta) ---------------- */
        var x0 = plot.x0, x1 = plot.x1, y0 = plot.y0, y1 = plot.y1, yMax = plot.yMax;
        function X(a) { return x0 + (a / Math.PI) * (x1 - x0); }
        function Yv(v) { return y1 - (v / yMax) * (y1 - y0); }

        // horizontal grid + y ticks
        c.font = font(10.5, 500); c.textBaseline = 'middle'; c.textAlign = 'right';
        [0, 0.5, 1.0].forEach(function (v) {
          c.beginPath(); c.moveTo(x0, Yv(v)); c.lineTo(x1, Yv(v));
          c.strokeStyle = v === 0 ? border : grid; c.lineWidth = 1; c.stroke();
          c.fillStyle = muted; c.fillText(v.toFixed(1), x0 - 8, Yv(v));
        });
        // x ticks
        c.textAlign = 'center'; c.textBaseline = 'top';
        [[0, '0'], [Math.PI / 2, 'π/2'], [Math.PI, 'π']].forEach(function (t) {
          c.beginPath(); c.moveTo(X(t[0]), y1); c.lineTo(X(t[0]), y1 + 4); c.strokeStyle = border; c.stroke();
          c.fillStyle = muted; c.fillText(t[1], X(t[0]), y1 + 8);
        });

        // sample curve
        var N = 180, samples = [];
        for (var k = 0; k <= N; k++) { var a = (k / N) * Math.PI; samples.push({ a: a, b: widthAt(a) }); }
        // area fill
        c.beginPath(); c.moveTo(X(0), y1);
        samples.forEach(function (s) { c.lineTo(X(s.a), Yv(s.b)); });
        c.lineTo(X(Math.PI), y1); c.closePath();
        c.fillStyle = hexA(accent, 0.11); c.fill();
        // curve
        c.beginPath();
        samples.forEach(function (s, i) { if (i === 0) c.moveTo(X(s.a), Yv(s.b)); else c.lineTo(X(s.a), Yv(s.b)); });
        c.strokeStyle = accent; c.lineWidth = 2.1; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();

        // mean line (2Δ/π)
        var meanB = 2 * halfPerim / Math.PI;
        c.beginPath(); c.moveTo(x0, Yv(meanB)); c.lineTo(x1, Yv(meanB));
        c.setLineDash([5, 4]); c.strokeStyle = teal; c.lineWidth = 1.4; c.stroke(); c.setLineDash([]);
        c.font = font(10.5, 600); c.fillStyle = teal; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText('平均值 2Δ/π = ' + meanB.toFixed(3), x0 + 5, Yv(meanB) + 5);

        // current theta
        var curB = widthAt(thetaDisp);
        var cx = X(thetaDisp), cy = Yv(curB);
        c.beginPath(); c.moveTo(cx, y1); c.lineTo(cx, cy);
        c.strokeStyle = hexA(ink, 0.35); c.lineWidth = 1; c.stroke();
        c.beginPath(); c.arc(cx, cy, 5, 0, Math.PI * 2); c.fillStyle = accent; c.fill();
        c.strokeStyle = sur; c.lineWidth = 2; c.stroke();
        // little pill for current b
        var tagText = 'θ = ' + Math.round((thetaDisp * 180 / Math.PI)) + '°   b = ' + curB.toFixed(3);
        var tagX = thetaDisp > Math.PI * 0.72 ? cx - 68 : cx + 68;
        tagX = clamp(tagX, x0 + 58, x1 - 58);
        pillLabel(c, tagText, tagX, clamp(cy - 20, y0 + 10, y1 - 12), ink, sur, border);

        // axis labels
        c.font = font(11, 600); c.fillStyle = muted; c.textAlign = 'left'; c.textBaseline = 'top';
        c.fillText('投影宽度 b(θ) 随方向的变化', R.x + 14, R.y + 4);
        c.textAlign = 'right'; c.textBaseline = 'bottom'; c.font = font(11, 600);
        c.fillStyle = muted; c.fillText('θ（方向角）', x1, R.y + R.h - 4);

        // readout
        var q = function (key) { return readout.querySelector('[data-r="' + key + '"]'); };
        var integral = 0; for (var t2 = 0; t2 < samples.length - 1; t2++) integral += (samples[t2].b + samples[t2 + 1].b) * 0.5 * (Math.PI / N);
        if (q('theta')) q('theta').textContent = Math.round(thetaDisp * 180 / Math.PI) + '°';
        if (q('b')) q('b').textContent = curB.toFixed(3);
        if (q('int')) q('int').textContent = integral.toFixed(3);
        if (q('delta')) q('delta').textContent = (integral / 2).toFixed(3);
        canvas.setAttribute('aria-label', '投影宽度图：方向角 ' + Math.round(thetaDisp * 180 / Math.PI) + ' 度，宽度 ' + curB.toFixed(3) + '；宽度曲线下面积 ' + integral.toFixed(3) + '，等于周长，故半周长 ' + (integral / 2).toFixed(3) + '。');
      }

      function loop(now) {
        if (!alive || !canvas.isConnected) { alive = false; return; }
        if (!lastT) lastT = now;
        var dt = Math.min(0.05, (now - lastT) / 1000);
        lastT = now;
        if (!hovering && !reduce) {
          theta = (theta + dt * 0.34) % Math.PI;
          draw();
        }
        raf = requestAnimationFrame(loop);
      }

      function setFromPointer(e) {
        var r = canvas.getBoundingClientRect();
        var x = e.clientX - r.left, y = e.clientY - r.top;
        var plot = layout.plot;
        var inRight;
        if (layout.wide) inRight = x >= layout.left.x + layout.left.w;
        else inRight = y >= layout.right.y - 4;
        if (inRight) {
          theta = clamp((x - plot.x0) / (plot.x1 - plot.x0), 0, 1) * Math.PI;
        } else {
          var p = layout.poly;
          var dx = (x - p.cx) / p.s, dy = -(y - p.cy) / p.s;
          if (Math.hypot(dx, dy) < 0.06) return;
          var a = Math.atan2(dy, dx);
          theta = ((a % Math.PI) + Math.PI) % Math.PI;
        }
        draw();
      }
      canvas.addEventListener('pointermove', function (e) { hovering = true; setFromPointer(e); });
      canvas.addEventListener('pointerdown', function (e) { hovering = true; setFromPointer(e); });
      canvas.addEventListener('pointerleave', function () { hovering = false; lastT = 0; });
      canvas.addEventListener('pointercancel', function () { hovering = false; lastT = 0; });
      canvas.addEventListener('pointerup', function () { hovering = false; lastT = 0; });

      var ro = null;
      function onResize() {
        if (!canvas.isConnected) { alive = false; if (ro) ro.disconnect(); if (raf) cancelAnimationFrame(raf); return; }
        var w = Math.round(wrap.clientWidth || 0);
        if (!w) return;
        var prevW = W;
        computeLayout();
        if (w !== prevW) draw();
      }
      computeLayout();
      draw();
      if (!reduce) raf = requestAnimationFrame(loop);
      if (window.ResizeObserver) {
        ro = new ResizeObserver(onResize);
        ro.observe(wrap);
      } else {
        window.addEventListener('resize', onResize);
      }
    }
  };
})();
