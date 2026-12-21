/* ==========================================================================
   figures-deep.js — 章节内的几何图解补丁 (Part I Ch1–5, Part II Ch8/10/12)
   Keys: ch1-localmaps · ch2-crossing · ch3-interp · ch4-directsum
         ch5-operations · ch8-errors · ch10-thresholds · ch12-orientation
   Pure DOM/SVG (plus one Plotly chart for ch3-interp); no network.
   ========================================================================== */
(function () {
  'use strict';
  var F = (window.ATG = window.ATG || {}).figures || (window.ATG.figures = {});
  function pal(ctx) { return (ctx && ctx.palette) || (window.ATG && window.ATG.palette && window.ATG.palette()) || {}; }
  function rm(n) { if (window.ATG && window.ATG.renderMath) window.ATG.renderMath(n); }
  function fmt(v, n) { return Number(v).toFixed(n); }
  function waitFor(fn, tries) { tries = tries == null ? 40 : tries; if (fn()) return Promise.resolve(true); return new Promise(function (res) { var t = 0; var id = setInterval(function () { t++; if (fn() || t > tries) { clearInterval(id); res(fn()); } }, 25); }); }
  function mkChips(label, items, onPick) {
    var row = document.createElement('div'); row.className = 'chips';
    if (label) { var l = document.createElement('span'); l.className = 'chips-label'; l.textContent = label; row.appendChild(l); }
    var buttons = {};
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = it.label; b.setAttribute('aria-pressed', 'false');
      function pick() { Object.keys(buttons).forEach(function (k) { var on = k === it.id; buttons[k].classList.toggle('is-active', on); buttons[k].setAttribute('aria-pressed', on ? 'true' : 'false'); }); onPick(it.id); }
      b.addEventListener('pointerenter', pick); b.addEventListener('click', pick); row.appendChild(b); buttons[it.id] = b;
    });
    return { row: row, pick: function (id) { if (buttons[id]) buttons[id].click(); } };
  }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }); }

  /* ====================================================================== *
   * ch1-localmaps — 三站接线板：每个站点只读自己的指标
   * ====================================================================== */
  F['ch1-localmaps'] = {
    caption: '局部映射的接线板：\\(Y\\) 的三条指标 \\(i,j,k\\) 分别属于 A、B、C；每个站点旁边各有一个只读自己指标的矩阵 \\(A,B,C\\)，输出 \\(X_{rst}=\\sum A_{ri}B_{sj}C_{tk}Y_{ijk}\\)。悬停站点方块看各自只“读”哪条指标；下方的“越界线”是为什么转置/跨站混合不算局部映射。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var info = {
        Y: '<b>Y · 输入张量。</b> 每个站点一条指标：A 的 \\(i\\)，B 的 \\(j\\)，C 的 \\(k\\)。可以把 \\(Y\\) 想成一叠 2×2 的表：固定 Cleo 的 \\(k\\)，就得到一层 \\(i\\times j\\) 的矩阵；三站点各有一根自己的轴。',
        A: '<b>A 站 · 矩阵 \\(A\\)。</b> 它只读 Ada 自己的指标 \\(i\\)，把它线性组合成输出指标 \\(r\\)：\\((Av)_r=\\sum_iA_{ri}v_i\\)。\\(A\\) 完全不知道 \\(j\\) 与 \\(k\\)；它只在自己的纵轴上混合。',
        B: '<b>B 站 · 矩阵 \\(B\\)。</b> 只读 Ben 的指标 \\(j\\)，输出 \\(s\\)：\\((Bv)_s=\\sum_jB_{sj}v_j\\)。若 Ben 同时拿着两根线的标号（两条腿），他可以对自己的两条腿做联合的局部映射——这仍不越界。',
        C: '<b>C 站 · 矩阵 \\(C\\)。</b> 只读 Cleo 的指标 \\(k\\)，输出 \\(t\\)：\\((Cv)_t=\\sum_kC_{tk}v_k\\)。三个矩阵一起张成 \\(A\\otimes B\\otimes C\\)，逐坐标公式就是上方的求和。',
        X: '<b>X · 输出张量。</b> 输出仍有三条指标 \\(r,s,t\\)，分别长在 A、B、C 上：局部映射没有把两条轴粘在一起。若把所有站点都合并成一张大矩阵，它就是一个 Kronecker 积；每个站点只改自己的那块轴。',
        illegal: '<b style="color:var(--red)">越界：不是局部映射。</b> 如果 A 的输出直接读了 Ben 的 \\(j\\)（例如做转置 \\(X_{ij}=Y_{ji}\\)），输出就不长在 A 自己的轴上了。它不再是 \\(A\\otimes B\\otimes C\\) 的形式；第 2 章的“割秩不增”正是在这一限制下证明的。'
      };
      var board = document.createElement('div');
      board.className = 'lm-board';
      board.innerHTML =
        '<div class="lm-side lm-node" data-node="Y" role="button" tabindex="0" aria-label="悬停看输入张量 Y 的指标"><div class="lm-h">Y</div><div class="lm-sub">输入数组</div><div class="lm-ports"><span class="pf pf-a">i</span><span class="pf pf-b">j</span><span class="pf pf-c">k</span></div></div>' +
        '<div class="lm-arrow" aria-hidden="true">→</div>' +
        '<div class="lm-gates">' +
          '<button type="button" class="lm-gate g-a" data-node="A"><span class="lg-site">A 站 · Ada</span><span class="lg-ports"><span class="pf pf-a">i</span>→<span class="pf pf-r">r</span></span><span class="lg-mat">A</span><span class="lg-d">只混自己的 i</span></button>' +
          '<button type="button" class="lm-gate g-b" data-node="B"><span class="lg-site">B 站 · Ben</span><span class="lg-ports"><span class="pf pf-b">j</span>→<span class="pf pf-r">s</span></span><span class="lg-mat">B</span><span class="lg-d">只混自己的 j</span></button>' +
          '<button type="button" class="lm-gate g-c" data-node="C"><span class="lg-site">C 站 · Cleo</span><span class="lg-ports"><span class="pf pf-c">k</span>→<span class="pf pf-r">t</span></span><span class="lg-mat">C</span><span class="lg-d">只混自己的 k</span></button>' +
        '</div>' +
        '<div class="lm-arrow" aria-hidden="true">→</div>' +
        '<div class="lm-side lm-node" data-node="X" role="button" tabindex="0" aria-label="悬停看输出张量 X 的指标"><div class="lm-h">X</div><div class="lm-sub">输出数组</div><div class="lm-ports"><span class="pf pf-r">r</span><span class="pf pf-r">s</span><span class="pf pf-r">t</span></div></div>' +
        '<div class="lm-cross" aria-hidden="true"><span>✕ 越界线：A 的输出若去读 Ben 的 j，就不再是局部映射</span></div>';
      var illegal = document.createElement('button');
      illegal.type = 'button'; illegal.className = 'lm-illegal'; illegal.dataset.node = 'illegal';
      illegal.innerHTML = '<span class="lm-illegal-x">✕</span><span>越界的诱惑：把 \\(Y\\) 转置，让 A 去读 B 的指标</span><em>悬停 / 聚焦看为什么不算</em>';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      el.appendChild(mkChips ? document.createElement('span') : document.createElement('span'));
      el.lastChild.remove();
      el.appendChild(board); el.appendChild(illegal); el.appendChild(readout);
      rm(illegal);

      function show(node) {
        board.dataset.focus = node;
        Array.prototype.forEach.call(board.querySelectorAll('[data-node]'), function (el2) { el2.classList.toggle('is-hot', el2.dataset.node === node); });
        illegal.classList.toggle('is-hot', node === 'illegal');
        board.classList.toggle('is-illegal', node === 'illegal');
        readout.innerHTML = info[node] || info.Y;
        rm(readout);
      }
      Array.prototype.forEach.call(el.querySelectorAll('[data-node]'), function (n) {
        n.addEventListener('pointerenter', function () { show(n.dataset.node); });
        n.addEventListener('focus', function () { show(n.dataset.node); });
      });
      board.addEventListener('pointerleave', function () { show(null); });
      board.addEventListener('focusout', function (e) { if (!e.relatedTarget || !el.contains(e.relatedTarget)) show(null); });
      illegal.addEventListener('pointerenter', function () { show('illegal'); });
      illegal.addEventListener('pointerleave', function () { show(null); });
      illegal.addEventListener('focus', function () { show('illegal'); });
      illegal.addEventListener('blur', function () { show(null); });
      show(null);
      function noop() {}
    }
  };

  /* ====================================================================== *
   * ch2-crossing — 交叉标签公式：割线切过哪些标签
   * ====================================================================== */
  F['ch2-crossing'] = {
    caption: '割线切过哪些标签，秩里就乘上哪些 \\(d\\)。图上三站点 A、B、C 之间有三个独立标签：AB 上 \\(d=2\\)、BC 上 \\(d=5\\)、三站共享的 ABC 上 \\(d=3\\)。悬停割选项：虚线只把跨割的标签点亮；例如 \\(A\\mid BC\\) 只切过 AB(2) 与 ABC(3)，所以 \\(r_A=2\\times3=6\\)。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var sites = [{ id: 'A', x: 74, y: 196, label: 'A' }, { id: 'B', x: 220, y: 52, label: 'B' }, { id: 'C', x: 366, y: 196, label: 'C' }];
      var labels = [{ id: 'AB', set: ['A', 'B'], d: 2, color: 'var(--teal)' }, { id: 'BC', set: ['B', 'C'], d: 5, color: 'var(--blue)' }, { id: 'ABC', set: ['A', 'B', 'C'], d: 3, color: 'var(--accent)' }];
      var cuts = [{ id: 'A', label: 'A | BC' }, { id: 'B', label: 'B | AC' }, { id: 'C', label: 'C | AB' }];
      var svgBox = document.createElement('div'); svgBox.className = 'cross-svgbox';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      var ctrl = mkChips('沿哪个割切：', cuts.map(function (c) { return { id: c.id, label: '割 ' + c.label }; }), function (id) { draw(id); });
      el.appendChild(ctrl.row); el.appendChild(svgBox); el.appendChild(readout);

      function badge(x, y, text, color, on, strong) {
        var w = text.length * 6.5 + 16, h = 20;
        return '<g opacity="' + (on ? 1 : 0.26) + '"><rect x="' + (x - w / 2) + '" y="' + (y - h / 2) + '" width="' + w + '" height="' + h + '" rx="7" fill="' + (on ? 'var(--surface)' : 'var(--bg-soft)') + '" stroke="' + color + '" stroke-width="' + (on ? (strong ? 2 : 1.5) : 1) + '"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="11.5" font-weight="650" fill="' + (on ? color : 'var(--muted)') + '">' + text + '</text></g>';
      }
      function draw(cutId) {
        var s = sites.filter(function (x) { return x.id === cutId; })[0];
        var others = sites.filter(function (x) { return x.id !== cutId; });
        // choose side label sets: crossing iff contains cut site and a site outside
        var cross = labels.filter(function (l) { return l.set.indexOf(cutId) !== -1 && l.set.length > 1; });
        // For a label spanning cut site and other side: all sites are either cut or others; for labels that connect two "other" sites e.g. AB when cut C? AB does not contain C => not crossing. ABC always crossing for any singleton cut.
        var r = 1; cross.forEach(function (l) { r *= l.d; });
        var A = sites[0], B = sites[1], C = sites[2];
        var mAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 }, mBC = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
        // cut line: midpoints of the two edges from cut site to the other two
        var m1, m2;
        if (cutId === 'A') { m1 = mAB; m2 = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 }; }
        else if (cutId === 'B') { m1 = mAB; m2 = mBC; }
        else { m1 = mBC; m2 = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 }; }
        var crossingIds = cross.map(function (l) { return l.id; });
        function ln(l, on) { return on ? 1 : 0.28; }
        var abOn = crossingIds.indexOf('AB') !== -1, bcOn = crossingIds.indexOf('BC') !== -1, abcOn = crossingIds.indexOf('ABC') !== -1;
        var svg = '<svg viewBox="0 0 440 246" role="img" aria-label="三站点 A、B、C 与三个标签 AB(2)、BC(5)、ABC(3)；当前割 ' + cutId + ' 的割秩为 ' + r + '。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif;overflow:visible">' +
          // ABC fill
          '<polygon points="' + [A, B, C].map(function (q) { return q.x + ',' + q.y; }).join(' ') + '" fill="var(--accent)" fill-opacity="' + (abcOn ? 0.075 : 0.025) + '"/>' +
          // edges AB / BC
          '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="var(--teal)" stroke-width="' + (abOn ? 3.2 : 1.6) + '" stroke-linecap="round" opacity="' + ln('AB', abOn) + '"/>' +
          '<line x1="' + B.x + '" y1="' + B.y + '" x2="' + C.x + '" y2="' + C.y + '" stroke="var(--blue)" stroke-width="' + (bcOn ? 3.2 : 1.6) + '" stroke-linecap="round" opacity="' + ln('BC', bcOn) + '"/>' +
          // cut dashed line
          '<line x1="' + m1.x + '" y1="' + m1.y + '" x2="' + m2.x + '" y2="' + m2.y + '" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/>' +
          '<text x="' + ((m1.x + m2.x) / 2 + 10) + '" y="' + ((m1.y + m2.y) / 2 - 12) + '" font-size="10" font-weight="650" fill="var(--accent)">割 ' + cutId + '</text>' +
          // badges (AB at midpoint pushed outward down-left, BC outward down-right, ABC at centroid)
          badge(mAB.x - 24, mAB.y + 20, 'AB · d=2', 'var(--teal)', abOn, true) +
          badge(mBC.x + 26, mBC.y + 18, 'BC · d=5', 'var(--blue)', bcOn, true) +
          badge((A.x + B.x + C.x) / 3, (A.y + B.y + C.y) / 3 - 2, 'ABC · d=3', 'var(--accent)', abcOn, true) +
          // site nodes
          sites.map(function (n) {
            var on = n.id === cutId;
            return '<g><circle cx="' + n.x + '" cy="' + n.y + '" r="' + (on ? 20 : 17) + '" fill="' + (on ? 'var(--accent)' : 'var(--surface)') + '" stroke="var(--accent)" stroke-width="' + (on ? 2 : 1.2) + '"/><text x="' + n.x + '" y="' + (n.y + 5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (on ? '#fff' : 'var(--ink)') + '">' + n.id + '</text></g>';
          }).join('') +
          '</svg>';
        svgBox.innerHTML = svg;
        var parts = cross.map(function (l) { return l.id + '（\\(d=' + l.d + '\\)）'; }).join(' × ');
        readout.innerHTML = '<b>沿割 ' + cutId + ' | ' + others.map(function (o) { return o.id; }).join('') + '：</b> 跨过割线的标签是 ' + parts + '；割秩 \\(r=' + cross.map(function (l) { return l.d; }).join('\\times') + '=' + r + '\\)。' +
          '<br><span style="color:var(--muted);font-size:11.5px">不跨割的标签只待在一侧，贡献 1。公式：\\(\\log r_A(Y)=\\sum_{I_\\nu\\text{ 跨割}}\\log d_\\nu\\)。把割换成 ' + cuts.filter(function (c) { return c.id !== cutId; }).map(function (c) { return c.id + '|' + cuts.filter(function (x) { return x.id !== cutId && x.id !== c.id; }).map(function (x) { return x.id; }).join(''); }).join(' 或 ') + '，看哪些标签被切到。</span>';
        rm(readout);
      }
      draw('A');
    }
  };

  /* ====================================================================== *
   * ch3-interp — 三点定一条抛物线：采样值怎样变回 h 的系数
   * ====================================================================== */
  F['ch3-interp'] = {
    caption: '三个采样点 \\(0,1,-1\\) 重建两个比特的卷积。Ada 在 \\(t\\) 处给出 \\(f(t)=a_0+a_1t\\)，Ben 给出 \\(g(t)=b_0+b_1t\\)，Cleo 用 \\(L_0,L_1,L_2\\)（虚线）把三个采样值 \\(h(t)=f(t)g(t)\\) 分配回 \\(t^0,t^1,t^2\\) 的系数。悬停三个预设，看 \\(h\\) 的系数如何正好是三种输入和 \\(0,1,2\\) 的计数。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var presets = [
        { id: 'p1', label: 'a=(1,1), b=(1,1)', a: [1, 1], b: [1, 1] },
        { id: 'p2', label: 'a=(1,2), b=(1,−1)', a: [1, 2], b: [1, -1] },
        { id: 'p3', label: 'a=(2,1), b=(1,2)', a: [2, 1], b: [1, 2] }
      ];
      var ctrl = mkChips('选一组输入：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { draw(id); });
      var plotBox = document.createElement('div'); plotBox.className = 'interp-plot';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      el.appendChild(ctrl.row); el.appendChild(plotBox); el.appendChild(readout);

      function poly(h) {
        var s = '';
        for (var k = 2; k >= 0; k--) {
          var c = h[k]; if (!c) continue;
          var mag = Math.abs(c);
          var coef = (k === 0) ? String(mag) : (mag === 1 ? '' : String(mag)) + (k === 1 ? 't' : 't^2');
          if (s === '') s += (c < 0 ? '-' : '') + coef;
          else s += (c < 0 ? ' - ' : ' + ') + coef;
        }
        return s || '0';
      }
      function draw(id) {
        var pr = presets.filter(function (p) { return p.id === id; })[0] || presets[0];
        var a = pr.a, b = pr.b;
        var h = [a[0] * b[0], a[0] * b[1] + a[1] * b[0], a[1] * b[1]];
        var ts = [], H = [], L0 = [], L1 = [], L2 = [];
        for (var k = 0; k <= 120; k++) {
          var t = -1.18 + 2.36 * k / 120;
          ts.push(t); H.push(h[0] + h[1] * t + h[2] * t * t); L0.push(1 - t * t); L1.push((t * t + t) / 2); L2.push((t * t - t) / 2);
        }
        var P = pal(ctx);
        var traces = [
          { x: ts, y: L0, mode: 'lines', name: 'L₀(t)=1−t²', line: { color: P.teal || '#1E6D74', width: 1.4, dash: 'dot' }, opacity: 0.7, hovertemplate: 'L₀ = %{y:.3f}<extra></extra>' },
          { x: ts, y: L1, mode: 'lines', name: 'L₁(t)=(t²+t)/2', line: { color: P.blue || '#0B78C0', width: 1.4, dash: 'dot' }, opacity: 0.7, hovertemplate: 'L₁ = %{y:.3f}<extra></extra>' },
          { x: ts, y: L2, mode: 'lines', name: 'L₂(t)=(t²−t)/2', line: { color: P.orchid || '#9640AB', width: 1.4, dash: 'dot' }, opacity: 0.7, hovertemplate: 'L₂ = %{y:.3f}<extra></extra>' },
          { x: ts, y: H, mode: 'lines', name: 'h(t)=f(t)g(t)', line: { color: P.accent || '#B0512A', width: 2.8 }, hovertemplate: 't=%{x:.2f}，h(t)=%{y:.3f}<extra></extra>' },
          { x: [-1, 0, 1], y: [h[0] - h[1] + h[2], h[0], h[0] + h[1] + h[2]], mode: 'markers+text', name: '采样点 h(t)', marker: { color: P.accent || '#B0512A', size: 8, line: { color: P.surface || '#fff', width: 1.6 } }, text: ['h(−1)', 'h(0)', 'h(1)'], textposition: 'top center', textfont: { color: P.muted || '#777', size: 10.5 }, hovertemplate: 't=%{x}，h(t)=%{y:.3f}<extra></extra>' }
        ];
        var layout = {
          height: 340, margin: { l: 46, r: 14, t: 30, b: 42 },
          paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: 'Inter, "PingFang SC", "Noto Sans SC", sans-serif', size: 11.5, color: P.ink || '#222' },
          showlegend: true, legend: { orientation: 'h', x: 0, y: 1.16, xanchor: 'left', yanchor: 'bottom', font: { size: 10.5, color: P.muted || '#777' }, bgcolor: 'rgba(0,0,0,0)' },
          hovermode: 'x unified', hoverlabel: { bgcolor: P.surface || '#fff', bordercolor: P.border || '#ddd', font: { color: P.ink || '#222', size: 11.5, family: 'Inter, "PingFang SC", sans-serif' } },
          xaxis: { title: { text: '采样点 t', font: { size: 11, color: P.muted || '#777' } }, range: [-1.22, 1.22], tickvals: [-1, -0.5, 0, 0.5, 1], gridcolor: P.grid || '#e5ddd0', zerolinecolor: P.border || '#ddd', linecolor: P.border || '#ddd', tickfont: { size: 10.5, color: P.muted || '#777' } },
          yaxis: { title: { text: '多项式值', font: { size: 11, color: P.muted || '#777' } }, range: [-2.8, 9.8], gridcolor: P.grid || '#e5ddd0', zerolinecolor: P.border || '#ddd', linecolor: P.border || '#ddd', tickfont: { size: 10.5, color: P.muted || '#777' } }
        };
        if (!window.Plotly) { plotBox.innerHTML = '<div class="fig-error">Plotly 未加载</div>'; return; }
        if (plotBox._plot && plotBox._plot.data) window.Plotly.react(plotBox, traces, layout, { responsive: true, displayModeBar: false });
        else { window.Plotly.newPlot(plotBox, traces, layout, { responsive: true, displayModeBar: false }); plotBox._plot = plotBox; }
        var hv = [h[0] - h[1] + h[2], h[0], h[0] + h[1] + h[2]];
        function lin(c0, c1) {
          var st = String(c0);
          if (c1 !== 0) { st += (c1 > 0 ? '+' : '-') + (Math.abs(c1) === 1 ? '' : Math.abs(c1)) + 't'; }
          return st;
        }
        readout.innerHTML = '<b>a=(' + a.join(',') + ')，b=(' + b.join(',') + ')：</b> f(t)=\\(' + lin(a[0], a[1]) + '\\)，g(t)=\\(' + lin(b[0], b[1]) + '\\)，h(t)=\\(' + poly(h) + '\\)。<br>采样值 h(−1)=' + hv[0] + '，h(0)=' + hv[1] + '，h(1)=' + hv[2] + '。用基函数拼回：\\(h=h(-1)L_2+h(0)L_0+h(1)L_1\\)，系数 \\((h_0,h_1,h_2)=(' + h.join(',') + ')\\)——正好是输入对 \\((0,0),(0,1),(1,0),(1,1)\\) 中三个和 \\(0,1,2\\) 的计数（中间和为 1 的有两对）。';
        rm(readout);
      }
      waitFor(function () { return !!window.Plotly; }).then(function () { draw('p1'); });
    }
  };

  /* ====================================================================== *
   * ch4-directsum — 正方形上的 U、V 与直和：割秩怎样相加
   * ====================================================================== */
  F['ch4-directsum'] = {
    caption: '直和为什么让逐割平均失灵。四站点正方形：底边是水平二元导线 \\(U\\)（站点 1–2），右边是竖直二元导线 \\(V\\)（站点 2–3）。竖切（左|右）：\\(U\\) 被切、\\(V\\) 没被切，秩 \\((2,1)\\)；横切（下|上）：\\(U\\) 留下、\\(V\\) 被切，秩 \\((1,2)\\)。悬停两种切法。直和 \\(U\\oplus V\\) 把两套块并排，割秩逐项相加，两条切线上都变成 3——两个“峰”不在同一位置，却还是被同时算进了总开销。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var svgBox = document.createElement('div'); svgBox.className = 'ds-svgbox';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      var ctrl = mkChips('切哪一刀：', [{ id: 'vertical', label: '竖切 左 | 右' }, { id: 'horizontal', label: '横切 下 | 上' }], function (id) { draw(id); });
      el.appendChild(ctrl.row); el.appendChild(svgBox); el.appendChild(readout);
      var corners = { 1: { x: 96, y: 206 }, 2: { x: 344, y: 206 }, 3: { x: 344, y: 48 }, 4: { x: 96, y: 48 } };
      function draw(cut) {
        var vertical = cut === 'vertical';
        var uCross = vertical, vCross = !vertical;
        var rU = uCross ? 2 : 1, rV = vCross ? 2 : 1, rD = rU + rV;
        var svg = '<svg viewBox="0 0 440 256" role="img" aria-label="正方形四站点：底边导线 U 与右边导线 V；当前切法使 U 的割秩 ' + rU + '、V 的割秩 ' + rV + '、直和 ' + rD + '。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif">' +
          '<rect x="96" y="48" width="248" height="158" fill="var(--accent)" fill-opacity="0.035" stroke="var(--border-strong)" stroke-width="1.2"/>' +
          // U bottom edge
          '<line x1="96" y1="206" x2="344" y2="206" stroke="var(--teal)" stroke-width="' + (uCross ? 4.2 : 1.8) + '" stroke-linecap="round" opacity="' + (uCross ? 1 : 0.42) + '"/>' +
          // V right edge
          '<line x1="344" y1="206" x2="344" y2="48" stroke="var(--orchid)" stroke-width="' + (vCross ? 4.2 : 1.8) + '" stroke-linecap="round" opacity="' + (vCross ? 1 : 0.42) + '"/>' +
          // cut line
          (vertical ? '<line x1="220" y1="26" x2="220" y2="238" stroke="var(--accent)" stroke-width="2" stroke-dasharray="7 5"/>' : '<line x1="64" y1="127" x2="376" y2="127" stroke="var(--accent)" stroke-width="2" stroke-dasharray="7 5"/>') +
          '<text x="' + (vertical ? 228 : 318) + '" y="' + (vertical ? 38 : 120) + '" font-size="10.5" font-weight="650" fill="var(--accent)" stroke="var(--surface)" stroke-width="4" paint-order="stroke" stroke-linejoin="round">' + (vertical ? '左 | 右' : '下 | 上') + '</text>' +
          Object.keys(corners).map(function (k) { var c = corners[k]; return '<circle cx="' + c.x + '" cy="' + c.y + '" r="14" fill="var(--surface)" stroke="var(--border-strong)" stroke-width="1.4"/><text x="' + c.x + '" y="' + (c.y + 5) + '" text-anchor="middle" font-size="13" font-weight="700" fill="var(--ink)">' + k + '</text>'; }).join('') +
          // labels
          '<text x="220" y="232" text-anchor="middle" font-size="11.5" font-weight="650" fill="var(--teal)">U：底边 1–2，r=' + rU + '</text>' +
          '<text x="356" y="132" font-size="11.5" font-weight="650" fill="var(--orchid)" transform="rotate(90 356 132)" text-anchor="middle">V：右边 2–3，r=' + rV + '</text>' +
          '<text x="220" y="123" text-anchor="middle" font-size="12" font-weight="650" fill="var(--muted)" stroke="var(--bg)" stroke-width="6" paint-order="stroke" stroke-linejoin="round">' + (vertical ? '竖切线切过 U，不切 V' : '横切线切过 V，不切 U') + '</text>' +
          '</svg>';
        svgBox.innerHTML = svg;
        readout.innerHTML = (vertical
          ? '<b>竖切（左 | 右）：</b> 左边是站点 {1,4}，右边是 {2,3}。\\(U\\) 的端点 1 与 2 分居两侧 → 跨割，\\(r=2\\)；\\(V\\) 的两端 2、3 都在右侧 → 不跨，\\(r=1\\)。直和把它俩的块并排：\\(r(U\\oplus V)=2+1=3\\)。'
          : '<b>横切（下 | 上）：</b> 下边是 {1,2}，上边是 {3,4}。\\(U\\) 两端都在下侧 → \\(r=1\\)；\\(V\\) 的端点 3 在上、2 在下 → 跨割，\\(r=2\\)。直和：\\(r(U\\oplus V)=1+2=3\\)。') +
          '<br><span style="color:var(--muted);font-size:11.5px">两条割的几何平均：\\(U:\\sqrt{2\\cdot1}=\\sqrt2\\)，\\(V:\\sqrt{1\\cdot2}=\\sqrt2\\)，\\(U\\oplus V:\\sqrt{3\\cdot3}=3\\)。两个 √2 若按可加性相加只得 \\(2\\sqrt2\\approx2.83\\)，直和实际给出 3——峰在竖切与横切两处，逐割先平均就把两份都算进来了。</span>';
        rm(readout);
      }
      draw('vertical');
    }
  };

  /* ====================================================================== *
   * ch5-operations — 三种“加/乘”并排：普通和、直和、张量积
   * ====================================================================== */
  F['ch5-operations'] = {
    caption: '三种操作不要混：普通和 \\(U+V\\) 在同一块上逐格相加（可以相互抵消，只受平滑最大值上界约束）；直和 \\(U\\oplus V\\) 把两套块放在对角（“或”）；张量积 \\(U\\otimes V\\) 做成 Kronecker 积的块矩阵（“且”）。悬停看 \\(U=V=I_2\\) 时的例子与计量规则：\\(H\\) 对直和与张量积相加，对普通和只有 \\(\\max+a\\log m\\) 的上界。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      function grid(n, cls) {
        var s = '<div class="ops-cells ' + cls + '" style="grid-template-columns:repeat(' + n + ',1fr)">';
        for (var k = 0; k < n * n; k++) s += '<span></span>';
        return s + '</div>';
      }
      var board = document.createElement('div'); board.className = 'ops-grid'; board.dataset.focus = '';
      board.innerHTML =
        '<article class="ops-card" data-op="sum" tabindex="0"><div class="ops-h"><span class="ops-k">普通和</span><span class="ops-tex">\\(U+V\\)</span></div>' +
          '<div class="ops-vis ops-vis-sum"><div class="ops-underlay a">U</div><div class="ops-underlay b">V</div><div class="ops-over">U+V</div></div>' +
          '<div class="ops-rule">同一张表逐格相加；可能相互抵消。<br><span class="ops-f">\\(H(U+V)\\le\\max(H(U),H(V))+a\\log m\\)</span></div></article>' +
        '<article class="ops-card" data-op="direct" tabindex="0"><div class="ops-h"><span class="ops-k">直和</span><span class="ops-tex">\\(U\\oplus V\\)</span></div>' +
          '<div class="ops-vis">' + grid(4, 'ops-direct') + '<span class="ops-tag tl">U</span><span class="ops-tag br">V</span></div>' +
          '<div class="ops-rule">两套块并排：要么 U 块，要么 V 块（“或”）。<br><span class="ops-f">\\(H(U\\oplus V)=H(U)+H(V)\\)</span></div></article>' +
        '<article class="ops-card" data-op="tensor" tabindex="0"><div class="ops-h"><span class="ops-k">张量积</span><span class="ops-tex">\\(U\\otimes V\\)</span></div>' +
          '<div class="ops-vis">' + grid(4, 'ops-tensor') + '<span class="ops-tag tl">U</span><span class="ops-tag br">V</span><span class="ops-tag op-tag">Kronecker 块</span></div>' +
          '<div class="ops-rule">两次独立实验并排，4 个块 = 2×2 种组合（“且”）。<br><span class="ops-f">\\(H(U\\otimes V)=H(U)+H(V)\\)</span></div></article>';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      el.appendChild(board); el.appendChild(readout);
      rm(board);
      var texts = {
        '': '<b>先分清三种运算。</b> 取 \\(U=V=I_2\\)：\\(U+V=2I_2\\)（秩 2），\\(U\\oplus V=\\operatorname{diag}(1,1,1,1)\\)（秩 4），\\(U\\otimes V=I_4\\)（秩 4）。对 \\(H=a\\log\\operatorname{rank}\\)：直和与张量积的开销都是 \\(2a=H(U)+H(V)\\)；普通和实际是 \\(a\\)，但通用上界只给 \\(\\max+a\\log2=2a\\)。悬停三张卡看各自规则。',
        sum: '<b>普通和 \\(U+V\\)：</b> 两条张量叠在同一形状上，对应格相加。取 \\(U=V=I_2\\)：\\(U+V=2I_2\\)，秩仍是 2，\\(H=a\\log_2 2=a\\)，并不等于 \\(H(U)+H(V)=2a\\)。一般只有上界 \\(H(U+V)\\le\\max(H(U),H(V))+a\\log m\\)：先求“各加一个 \\(a\\log m\\) 的平滑最大值”，再掉一项。',
        direct: '<b>直和 \\(U\\oplus V\\)：</b> 把所有混合块填零，只在左上放 U、右下放 V。取 \\(U=V=I_2\\)：\\(\\operatorname{diag}(1,1,1,1)\\)。每个谱点 \\(\\varphi\\) 对直和可加，取对数后 \\(H\\) 也相加：\\(H(U\\oplus V)=H(U)+H(V)\\)。这正是不变量对“备选方案相加”应有的行为。',
        tensor: '<b>张量积 \\(U\\otimes V\\)：</b> 两次独立实验并排；2×2 的块结构里每个块是 U 的一格乘 V 的全部。取 \\(U=V=I_2\\)：\\(I_2\\otimes I_2=I_4\\)。谱点对乘积可乘，\\(\\log\\varphi(U\\otimes V)=\\log\\varphi(U)+\\log\\varphi(V)\\)，所以 \\(H\\) 同样相加。注意与直和公式形似但含义不同。'
      };
      function show(op) {
        board.dataset.focus = op;
        readout.innerHTML = texts[op || ''];
        rm(readout);
      }
      Array.prototype.forEach.call(board.querySelectorAll('.ops-card'), function (c) {
        c.addEventListener('pointerenter', function () { show(c.dataset.op); });
        c.addEventListener('focus', function () { show(c.dataset.op); });
      });
      board.addEventListener('pointerleave', function () { show(''); });
      board.addEventListener('focusout', function (e) { if (!e.relatedTarget || !el.contains(e.relatedTarget)) show(''); });
      show('');
    }
  };

  /* ====================================================================== *
   * ch8-errors — 两个误差的数轴：Z、G、L 各住在哪张格子上
   * ====================================================================== */
  F['ch8-errors'] = {
    caption: '标量版的 \\(Y=Z+G+L\\)：目标 \\(Y=1\\)，\\(Z\\) 住在细格子 \\(2^{-b}\\mathbb Z\\) 上，\\(G\\) 住在粗格子 \\(2^q\\mathbb Z\\) 上，\\(L\\) 是一条极小的尾巴。选三组参数：把 \\(L\\) 压到 \\(2^{-8}\\)、\\(2^{-12}\\) 时误差更小，但 \\(b\\) 同步变大，\\(b/(b+q)\\) 逼近 1——双误差定理正是被这个分母比卡住的。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var presets = [
        { id: 'book', label: 'b=2, q=3（书例）', b: 2, q: 3, L: -0.25, note: '1 = (−27/4) + 8 + (−1/4)' },
        { id: 'fine', label: 'b=8, q=3', b: 8, q: 3, L: 1 / 256, note: '误差缩小 64 倍，但 b 涨到 8' },
        { id: 'finer', label: 'b=12, q=3', b: 12, q: 3, L: 1 / 4096, note: '误差再小，分母比更糟' }
      ];
      var rowsBox = document.createElement('div'); rowsBox.className = 'eb-rows';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      var ctrl = mkChips('选一组误差参数：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { draw(id); });
      el.appendChild(ctrl.row); el.appendChild(rowsBox); el.appendChild(readout);
      var ZERO = 8 / 17 * 100; // axis from -8 to 9, zero at 8/17
      function row(label, sub, value, cls, disp) {
        var w = Math.abs(value) / 17 * 100;
        var left = value >= 0 ? ZERO : ZERO - w;
        return '<div class="eb-row ' + cls + '"><div class="eb-lab"><b>' + label + '</b><span>' + sub + '</span></div><div class="eb-track"><span class="eb-zero" style="left:' + ZERO + '%"></span><span class="eb-bar" style="left:' + left + '%;width:' + Math.max(w, 0.35) + '%"></span></div><div class="eb-val">' + disp + '</div></div>';
      }
      function draw(id) {
        var pr = presets.filter(function (p) { return p.id === id; })[0] || presets[0];
        var G = Math.pow(2, pr.q), Y = 1, Lv = pr.L, Z = Y - G - Lv;
        var b = pr.b, q = pr.q, beta = b / (b + q), eps = Math.abs(Lv) / Math.abs(Y);
        rowsBox.innerHTML =
          '<div class="eb-axisnote"><span>数轴（−8 … 9）；中间竖线 = 0</span><span>灰色格距：Z 的格子 \\(2^{-b}\\) 极细（看不见）；G 的格子 \\(2^q\\) 粗</span></div>' +
          row('Y', '目标', Y, 'is-y', '1') +
          row('Z', '∈ 2⁻' + b + 'ℤ', Z, 'is-z', Z.toFixed(pr.b > 8 ? 5 : 3)) +
          row('G', '∈ 2' + sup(q) + 'ℤ', G, 'is-g', '+8') +
          row('L', '范数极小', Lv, 'is-l', (Lv > 0 ? '+' : '') + Lv.toFixed(pr.b > 8 ? 5 : 3)) +
          '<div class="eb-sumline"><span>Z</span><i>+</i><span class="g">G</span><i>+</i><span class="l">L</span><i>=</i><span class="y">Y = 1</span></div>';
        rm(rowsBox);
        readout.innerHTML = '<b>b=' + b + '，q=' + q + '：</b> 取 \\(G=2^q=8\\)，\\(L=' + (Lv > 0 ? '' : '-') + '2^{-' + pr.b + '}\\)；于是 \\(Z=Y-G-L=' + (Math.abs(Z) === Math.round(Math.abs(Z) * 1000) / 1000 ? Z.toFixed(3) : Z.toFixed(5)) + '\\)。<br>' +
          '核查：\\(Z\\in2^{-' + b + '}\\mathbb Z\\)（\\(b=' + b + '\\)），\\(G\\in2^{' + q + '}\\mathbb Z\\)，\\(\\|L\\|_F=' + (eps < 0.01 ? eps.toExponential(2) : eps.toFixed(3)) + '\\)；分母比 \\(\\beta=\\frac{b}{b+q}=' + beta.toFixed(3) + '\\)，范数误差份额 \\(\\alpha=\\log_2(1+3\\varepsilon)=' + Math.log2(1 + 3 * eps).toFixed(4) + '\\)。' +
          '<br><span style="color:var(--muted);font-size:11.5px">误差从 0.25 降到 0.0039 再到 0.00024，但 \\(\\beta\\) 从 0.400 升到 0.727、0.800：Z 的格子越细，占用的分母位数越多，定理能收到的几何开销就被吃掉越多。</span>';
        rm(readout);
      }
      function sup(n) { return '<sup>' + n + '</sup>'; }
      draw('book');
    }
  };

  /* ====================================================================== *
   * ch10-thresholds — α + β + θ = 1：误差余量的三段
   * ====================================================================== */
  F['ch10-thresholds'] = {
    caption: '把 \\(n\\) 个因子分成三段：\\(\\alpha=\\log_2(1+3\\varepsilon)\\) 是范数误差份额，\\(\\beta=b/(b+q)\\) 是整除误差份额，剩下的 \\(\\theta=1-\\alpha-\\beta\\) 才由带 \\(Z\\) 的项占据。只有 \\(\\theta>0\\)，双误差定理才有内容。悬停参数与图例：ε 或 b 增大，会把哪一段吃掉？',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var presets = [
        { id: 'book', label: '书例 ε=.001, b=1, q=99', eps: 0.001, b: 1, q: 99 },
        { id: 'b10', label: 'b=10, q=99', eps: 0.001, b: 10, q: 99 },
        { id: 'eps05', label: 'ε=.05, b=1, q=99', eps: 0.05, b: 1, q: 99 },
        { id: 'bad', label: 'b=50, q=50', eps: 0.001, b: 50, q: 50 }
      ];
      var bar = document.createElement('div'); bar.className = 'th-bar';
      var legend = document.createElement('div'); legend.className = 'th-legend';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      var ctrl = mkChips('选一组参数：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { state.preset = id; state.focus = ''; draw(); });
      el.appendChild(ctrl.row); el.appendChild(bar); el.appendChild(legend); el.appendChild(readout);
      var state = { preset: 'book', focus: '' };
      var legendItems = [{ id: 'alpha', label: 'α · 范数误差', cls: 'a' }, { id: 'beta', label: 'β · 整除误差', cls: 'b' }, { id: 'theta', label: 'θ · 留给 Z', cls: 't' }];
      legend.innerHTML = legendItems.map(function (l) { return '<button type="button" class="th-leg ' + l.cls + '" data-leg="' + l.id + '"><i></i>' + l.label + '</button>'; }).join('');
      Array.prototype.forEach.call(legend.querySelectorAll('.th-leg'), function (b) {
        b.addEventListener('pointerenter', function () { state.focus = b.dataset.leg; draw(); });
        b.addEventListener('focus', function () { state.focus = b.dataset.leg; draw(); });
        b.addEventListener('pointerleave', function () { state.focus = ''; draw(); });
        b.addEventListener('blur', function () { state.focus = ''; draw(); });
      });
      function draw() {
        var pr = presets.filter(function (p) { return p.id === state.preset; })[0] || presets[0];
        var alpha = Math.log2(1 + 3 * pr.eps), beta = pr.b / (pr.b + pr.q), theta = 1 - alpha - beta;
        var A = alpha * 100, B = beta * 100, T = Math.max(0, theta) * 100;
        bar.innerHTML = '<div class="th-stack" role="img" aria-label="误差余量分三段：alpha 占 ' + A.toFixed(2) + '%，beta 占 ' + B.toFixed(2) + '%，theta 占 ' + T.toFixed(2) + '%。">' +
          '<button type="button" class="th-seg a' + (state.focus === 'alpha' ? ' is-hot' : '') + '" data-seg="alpha" style="width:' + A + '%" aria-label="α 段"><span>α ' + A.toFixed(1) + '%</span></button>' +
          '<button type="button" class="th-seg b' + (state.focus === 'beta' ? ' is-hot' : '') + '" data-seg="beta" style="width:' + B + '%" aria-label="β 段"><span>β ' + B.toFixed(1) + '%</span></button>' +
          '<button type="button" class="th-seg t' + (state.focus === 'theta' ? ' is-hot' : '') + '" data-seg="theta" style="width:' + T + '%" aria-label="θ 段"><span>θ ' + T.toFixed(1) + '%</span></button>' +
          '</div><div class="th-scale"><span>0</span><span>n 个因子：按比例分给 L、G、Z</span><span>n</span></div>';
        Array.prototype.forEach.call(bar.querySelectorAll('.th-seg'), function (s) {
          s.addEventListener('pointerenter', function () { state.focus = s.dataset.seg; draw(); });
          s.addEventListener('focus', function () { state.focus = s.dataset.seg; draw(); });
          s.addEventListener('pointerleave', function () { state.focus = ''; draw(); });
          s.addEventListener('blur', function () { state.focus = ''; draw(); });
        });
        var n = 1000, nA = Math.round(alpha * n), nB = Math.round(beta * n), nT = n - nA - nB;
        var intro = '<b>ε=' + pr.eps + '，b=' + pr.b + '，q=' + pr.q + '：</b> \\(\\alpha=\\log_2(1+3\\varepsilon)=' + alpha.toFixed(4) + '\\)，\\(\\beta=\\frac{b}{b+q}=' + beta.toFixed(4) + '\\)，\\(\\theta=1-\\alpha-\\beta=' + theta.toFixed(4) + '\\)。若 \\(n=1000\\)，约 ' + nA + ' 个因子被丢进范数误差、' + nB + ' 个被丢进整除误差，余下 <b>' + nT + '</b> 个仍带 \\(Z\\)。';
        var focusTxt = '';
        if (state.focus === 'alpha') focusTxt = '<br><b>α 段（蓝）：</b> 来自 \\(L\\) 的范数误差。把“含 L 因子比例超过 \\(\\alpha\\)”的项全丢进 \\(L_n\\)；二项尾界按 \\([2^{-\\ell}(1+3\\varepsilon)]^n\\) 衰减。ε 从 .001 升到 .05，α 从 0.4% 涨到 20.2%。';
        else if (state.focus === 'beta') focusTxt = '<br><b>β 段（金）：</b> 来自 \\(G\\) 的整除误差。只保留“含 G 因子比例不超过 \\(\\beta=b/(b+q)\\)”的项，其余丢进 \\(G_n\\)。b 相对 q 越大，β 越大，留给 Z 的越少。';
        else if (state.focus === 'theta') focusTxt = '<br><b>θ 段（青绿）：</b> 剩下的因子才带 \\(Z\\)，它们贡献 \\(\\theta n\\) 份几何开销。\\(\\theta>0\\) 是定理的前提；\\(\\theta\\) 趋近 0 时，保证的下界也跟着消失（第 9 章 \\(\\theta w(Y)\\)）。';
        else focusTxt = '<br><span style="color:var(--muted);font-size:11.5px">悬停色段或下方图例：三段的比例分别是 α、β、θ；α+β<1 才有非空的 θ 段。增大 ε（范数误差）或 b（分母位数）都会挤压 θ。</span>';
        readout.innerHTML = intro + focusTxt;
        rm(readout);
      }
      draw();
    }
  };

  /* ====================================================================== *
   * ch12-orientation — 定向分组：把切片挂到两条线上
   * ====================================================================== */
  F['ch12-orientation'] = {
    caption: '定向分组的两线打包。孤立 A 的切片组 \\(Z_A=\\sum_{\\ell\\le s}u_\\ell\\otimes M_\\ell\\) 把矩阵 \\(M_\\ell\\) 按 C 的基展开成 \\(\\sum_j(M_\\ell e_j)\\otimes e_j\\)：A 只需把切片号 \\(\\ell\\) 传给 B（尺寸 \\(s\\) 的线），B 再把坐标 \\(j\\) 传给 C（尺寸 \\(d\\) 的线），因为 B 同时看到 \\(\\ell,j\\)，可以在本地算出 \\(M_\\ell e_j\\)。三组同做只计入一次三角形因子 \\(\\tfrac32\\log3\\)。悬停看三种定向；开销 \\(\\log s+\\log d\\le\\log r+\\log d\\)。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var A = { id: 'A', x: 62, y: 196 }, B = { id: 'B', x: 210, y: 46 }, C = { id: 'C', x: 358, y: 196 };
      var order = ['A', 'B', 'C'];
      var svgBox = document.createElement('div'); svgBox.className = 'or-svgbox';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      var ctrl = mkChips('孤立哪个站点的切片：', order.map(function (s) { return { id: s, label: '定向 ' + s }; }), function (id) { draw(id); });
      el.appendChild(ctrl.row); el.appendChild(svgBox); el.appendChild(readout);
      var S = { A: A, B: B, C: C };
      function draw(sid) {
        // hub is B when A is singled (matches Z_A expansion); otherwise hub is A.
        // For B, Z_B = sum (M_l e_j) at A, v_l at B, e_j at C; for C, (M_l e_j) at A, e_j at B, w_l at C.
        var s = S[sid], h = S[sid === 'A' ? 'B' : 'A'];
        var thirdId = ['A', 'B', 'C'].filter(function (x) { return x !== sid && x !== h.id; })[0];
        var t = S[thirdId];
        var hName = h.id, tName = t.id;
        function mid(p, q, dx, dy) { return { x: (p.x + q.x) / 2 + (dx || 0), y: (p.y + q.y) / 2 + (dy || 0) }; }
        var mSH = mid(s, h), mHT = mid(h, t);
        // outward offsets for badges
        var shOff = { x: si(sid, h.id) * 0 - 20, y: -14 };
        var svg = '<svg viewBox="0 0 420 246" role="img" aria-label="定向分组：孤立 ' + sid + ' 的切片，' + sid + ' 到枢纽 ' + hName + ' 的线尺寸 s，枢纽到 ' + tName + ' 的线尺寸 d。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif">' +
          // base triangle
          '<polygon points="' + [A, B, C].map(function (q) { return q.x + ',' + q.y; }).join(' ') + '" fill="var(--accent)" fill-opacity="0.035" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="4 4"/>' +
          // wires S-H and H-T, thick, with arrow-ish midpoint labels
          '<line x1="' + s.x + '" y1="' + s.y + '" x2="' + h.x + '" y2="' + h.y + '" stroke="var(--orchid)" stroke-width="4.4" stroke-linecap="round"/>' +
          '<line x1="' + h.x + '" y1="' + h.y + '" x2="' + t.x + '" y2="' + t.y + '" stroke="var(--blue)" stroke-width="4.4" stroke-linecap="round"/>' +
          '<circle cx="' + mSH.x + '" cy="' + mSH.y + '" r="3" fill="var(--orchid)"/><circle cx="' + mHT.x + '" cy="' + mHT.y + '" r="3" fill="var(--blue)"/><circle cx="' + h.x + '" cy="' + h.y + '" r="38" fill="none" stroke="var(--blue)" stroke-opacity="0.22" stroke-width="1.4" stroke-dasharray="3 4"/>' +
          // wire badges
          badge(mSH.x + (sid === 'A' ? 32 : sid === 'B' ? 36 : 32), mSH.y + (sid === 'B' ? -12 : 16), 's 个值：ℓ ∈ [s]', 'var(--orchid)') +
          badge(mHT.x + (hName === 'B' || tName === 'B' ? 20 : -6), mHT.y + (hName === 'C' || tName === 'C' ? -16 : 16), 'd 个值：j ∈ [d]', 'var(--blue)') +
          // nodes
          [A, B, C].map(function (n) {
            var isS = n.id === sid, isH = n.id === hName;
            return '<circle cx="' + n.x + '" cy="' + n.y + '" r="' + (isS ? 22 : isH ? 24 : 18) + '" fill="' + (isS ? 'var(--orchid)' : isH ? 'var(--blue)' : 'var(--surface)') + '" stroke="var(--ink-soft)" stroke-width="1.2"/><text x="' + n.x + '" y="' + (n.y + 5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (isS || isH ? '#fff' : 'var(--ink)') + '">' + n.id + '</text>' +
              (isS ? '<text x="' + n.x + '" y="' + (n.id === 'B' ? n.y - 33 : n.y + 35) + '" text-anchor="middle" font-size="10" font-weight="650" fill="var(--orchid)" stroke="var(--bg)" stroke-width="4" paint-order="stroke" stroke-linejoin="round">被孤立 · 拿着 ℓ</text>' : '') +
              (isH ? '<text x="' + n.x + '" y="' + (n.y - (hName === 'B' ? 32 : 0) + (hName === 'B' ? 0 : 33)) + '" text-anchor="middle" font-size="10" font-weight="650" fill="var(--blue)">枢纽 · 同时看到 ℓ,j</text>' : '');
          }).join('') +
          '</svg>';
        svgBox.innerHTML = svg;
        var statement;
        if (sid === 'A') statement = 'Z_A=\\sum_{\\ell\\le s}u_\\ell\\otimes M_\\ell=\\sum_{\\ell,j}u_\\ell\\otimes(M_\\ell e_j)\\otimes e_j';
        else if (sid === 'B') statement = 'Z_B=\\sum_{\\ell\\le s}v_\\ell\\otimes M_\\ell=\\sum_{\\ell,j}(M_\\ell e_j)\\otimes v_\\ell\\otimes e_j';
        else statement = 'Z_C=\\sum_{\\ell\\le s}M_\\ell\\otimes w_\\ell=\\sum_{\\ell,j}(M_\\ell e_j)\\otimes e_j\\otimes w_\\ell';
        readout.innerHTML = '<b>定向 ' + sid + '：</b> \\( ' + statement + ' \\)。<br>把切片号 \\(\\ell\\) 经尺寸 \\(s\\) 的线送到枢纽 ' + hName + '，坐标 \\(j\\) 留在枢纽与 ' + tName + ' 之间（尺寸 \\(d\\)）；' + hName + ' 同时看到 \\(\\ell\\) 与 \\(j\\)，在本地算 \\(M_\\ell e_j\\)，' + tName + ' 只需 \\(e_j\\)。开销 \\(\\log s+\\log d\\le\\log r+\\log d\\)，且与 \\(M_\\ell\\) 的条目大小无关。' +
          '<br><span style="color:var(--muted);font-size:11.5px">三组同做再对三种定向求和：\\(P(Z)\\le\\log d+\\log r+\\tfrac32\\log3\\)。相比“每个切片都三站共享”的 \\(\\tfrac32\\log r\\)，\\(\\log r\\) 的系数从 3/2 降到 1。</span>';
        rm(readout);
      }
      function badge(x, y, text, color) {
        x = Math.max(70, Math.min(350, x)); y = Math.max(18, Math.min(224, y));
        var w = text.length * 5.4 + 20;
        return '<g><rect x="' + (x - w / 2) + '" y="' + (y - 11) + '" width="' + w + '" height="22" rx="7" fill="var(--surface)" stroke="' + color + '" stroke-width="1.3"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="10.5" font-weight="650" fill="' + color + '">' + text + '</text></g>';
      }
      function si(a, b) { return a === b ? 0 : 1; }
      draw('A');
    }
  };
  /* ====================================================================== *
   * ch5-spectral — 谱点是一整条打分规则：同一根线，三个割三个分数
   * ====================================================================== */
  F['ch5-spectral'] = {
    caption: '同一根 \\(D_{AB}(d)\\) 线，换一个割来打分，分数就变：切过 AB 的割（A|BC、B|AC）读到 \\(d\\)，切不到 AB 的割（C|AB）只读到 1。所以“谱点”指的是一整套打分规则，单个数字担不起这个名字；每个割都给出一个谱点。悬停预设改 \\(d\\) 或换割，看三个分数怎么变。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var dvals = [2, 4, 8], cuts = [{ id: 'A', label: 'A | BC' }, { id: 'B', label: 'B | AC' }, { id: 'C', label: 'C | AB' }];
      var S = { A: { x: 72, y: 188 }, B: { x: 220, y: 46 }, C: { x: 368, y: 188 } };
      var state = { d: 8, cut: 'A' };
      var ctrlD = mkChips('线的取值数 d：', dvals.map(function (d) { return { id: String(d), label: 'd = ' + d }; }), function (id) { state.d = parseInt(id, 10); draw(); });
      var ctrlC = mkChips('选哪个割来打分：', cuts.map(function (c) { return { id: c.id, label: '割 ' + c.label }; }), function (id) { state.cut = id; draw(); });
      var svgBox = document.createElement('div'); svgBox.className = 'sp-svgbox';
      var valsBox = document.createElement('div'); valsBox.className = 'sp-vals';
      var readout = document.createElement('div'); readout.className = 'fig-readout';
      el.appendChild(ctrlD.row); el.appendChild(ctrlC.row); el.appendChild(svgBox); el.appendChild(valsBox); el.appendChild(readout);

      function mid(p, q) { return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }; }
      function draw() {
        var d = state.d, cut = state.cut;
        var cutSite = S[cut], others = ['A', 'B', 'C'].filter(function (k) { return k !== cut; });
        var m1 = mid(cutSite, S[others[0]]), m2 = mid(cutSite, S[others[1]]);
        var crossing = (cut === 'A' || cut === 'B');
        var values = { A: d, B: d, C: 1 };
        var val = values[cut];
        var A = S.A, B = S.B, C = S.C;
        var svg = '<svg viewBox="0 0 440 236" role="img" aria-label="三站点 A、B、C，AB 上有一根 d=' + d + ' 值的线；当前割 ' + cut + ' 的分数是 ' + val + '。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif;overflow:visible">' +
          // non-wire sides as faint geometry
          '<line x1="' + B.x + '" y1="' + B.y + '" x2="' + C.x + '" y2="' + C.y + '" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="4 4"/>' +
          '<line x1="' + C.x + '" y1="' + C.y + '" x2="' + A.x + '" y2="' + A.y + '" stroke="var(--border-strong)" stroke-width="1.2" stroke-dasharray="4 4"/>' +
          // AB wire: halo if crossed
          (crossing ? '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="var(--teal)" stroke-width="12" opacity="0.14" stroke-linecap="round"/>' : '') +
          '<line x1="' + A.x + '" y1="' + A.y + '" x2="' + B.x + '" y2="' + B.y + '" stroke="var(--teal)" stroke-width="' + (crossing ? 4 : 2.6) + '" opacity="' + (crossing ? 1 : 0.5) + '" stroke-linecap="round"/>' +
          '<text x="88" y="103" font-size="10.5" font-weight="650" fill="var(--teal)" stroke="var(--bg)" stroke-width="4" paint-order="stroke" stroke-linejoin="round">AB：d=' + d + ' 的线</text>' +
          // cut line
          '<line x1="' + m1.x + '" y1="' + m1.y + '" x2="' + m2.x + '" y2="' + m2.y + '" stroke="var(--accent)" stroke-width="2" stroke-dasharray="6 5" stroke-linecap="round"/>' +
          // score in the middle
          '<text x="220" y="142" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--muted)" stroke="var(--bg)" stroke-width="4" paint-order="stroke">这个割给的分数</text>' +
          '<text x="220" y="166" text-anchor="middle" font-size="23" font-weight="700" fill="var(--accent)" stroke="var(--bg)" stroke-width="5" paint-order="stroke">' + val + '</text>' +
          // site nodes
          ['A', 'B', 'C'].map(function (k) {
            var n = S[k], on = k === cut;
            return '<g><circle cx="' + n.x + '" cy="' + n.y + '" r="' + (on ? 20 : 17) + '" fill="' + (on ? 'var(--accent)' : 'var(--surface)') + '" stroke="var(--accent)" stroke-width="' + (on ? 2 : 1.2) + '"/><text x="' + n.x + '" y="' + (n.y + 5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="' + (on ? '#fff' : 'var(--ink)') + '">' + k + '</text></g>';
          }).join('') +
          '</svg>';
        svgBox.innerHTML = svg;
        valsBox.innerHTML = cuts.map(function (c) {
          return '<div class="sp-val' + (state.cut === c.id ? ' is-active' : '') + '"><span>割 ' + c.label + '</span><b>' + values[c.id] + '</b></div>';
        }).join('');
        var otherVals = cuts.filter(function (c) { return c.id !== cut; }).map(function (c) { return c.label + ' → ' + values[c.id]; }).join('，');
        readout.innerHTML = '<b>d=' + d + '，选割 ' + cuts.filter(function (c) { return c.id === cut; })[0].label + '：</b> ' +
          (crossing ? 'AB 的两个端点分居割的两侧，这根线被切开；展平后 \\(A\\) 侧每个取值都对应一个独立的行/列，秩（分数）读到 \\(d=' + d + '\\)。' : 'A、B 落在割的同一侧，AB 不跨割，整根线只留在一侧；展平后的秩是 1。它仍是一条合格的打分规则。') +
          '<br><span style="color:var(--muted);font-size:11.5px">同一根线的三个分数：' + otherVals + '。三个割 = 三个不同的谱点；把“割”换成“任意合格打分规则”，就是 5.1 的一般定义。</span>';
        rm(readout);
      }
      draw();
    }
  };

})();
