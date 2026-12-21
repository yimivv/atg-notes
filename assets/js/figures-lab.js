/* ==========================================================================
   figures-lab.js — 五问实验室 (five mini interactive diagrams, Chapters 0–13)
   Keys: lab-cable · lab-local · lab-impostor · lab-embeddings · lab-padic
   All five are self-contained DOM/SVG widgets: no Plotly, no network.
   ========================================================================== */
(function () {
  'use strict';
  var F = (window.ATG = window.ATG || {}).figures || (window.ATG.figures = {});

  function pal(ctx) { return (ctx && ctx.palette) || (window.ATG && window.ATG.palette && window.ATG.palette()) || {}; }
  function rm(n) { if (window.ATG && window.ATG.renderMath) window.ATG.renderMath(n); }
  function fmt(v, n) { return Number(v).toFixed(n); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function esc(s) { return String(s).replace(/[&<>]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]; }); }

  function makeChips(label, items, onPick) {
    var row = document.createElement('div');
    row.className = 'chips';
    if (label) {
      var l = document.createElement('span'); l.className = 'chips-label'; l.textContent = label; row.appendChild(l);
    }
    var buttons = {};
    items.forEach(function (it) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'chip'; b.textContent = it.label;
      b.setAttribute('aria-pressed', 'false');
      function pick() { pickItem(it.id); }
      b.addEventListener('pointerenter', pick);
      b.addEventListener('click', pick);
      row.appendChild(b);
      buttons[it.id] = b;
    });
    function pickItem(id) {
      Object.keys(buttons).forEach(function (k) {
        var on = k === id;
        buttons[k].classList.toggle('is-active', on);
        buttons[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      onPick(id);
    }
    return { row: row, pick: pickItem };
  }

  function mat2(M) {
    return '<div class="mgrid">' + M.map(function (r) { return r.map(function (v) { return '<span>' + v + '</span>'; }).join(''); }).join('') + '</div>';
  }
  function mul2(A, B) {
    return [[A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1]],
            [A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1]]];
  }
  function tr2(A) { return [[A[0][0], A[1][0]], [A[0][1], A[1][1]]]; }
  function rank2(A) {
    var d = A[0][0] * A[1][1] - A[0][1] * A[1][0];
    if (Math.abs(d) > 1e-9) return 2;
    return (A.some(function (r) { return r.some(function (v) { return Math.abs(v) > 1e-9; }); })) ? 1 : 0;
  }

  /* ====================================================================== *
   * lab-cable — Q1: 第三位读者站在哪，代价最低？
   * ====================================================================== */
  F['lab-cable'] = {
    caption: '把 C 放到不同位置：贴着线段 \\(AB\\) 时绕行增益 \\(g=0\\)、\\(\\Delta=1\\)；抬成等边三角形后 \\(\\Delta=\\tfrac32\\)、\\(g=\\tfrac12\\)。半周长 \\(\\Delta(ABC)\\) 就是每共享 1 比特的几何开销（树方案两条边要 2）。悬停预设看数字怎么变。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var presets = [
        { id: 'equi', label: '等边三角形', c: { x: 0.5, y: Math.sqrt(3) / 2 }, note: '每比特 3/2；树方案是 2。' },
        { id: 'flat', label: 'C 贴着 AB', c: { x: 0.5, y: 0.018 }, note: 'C 在直线上：第三人不增加开销。' },
        { id: 'r345', label: '3-4-5 直角', c: { x: 0.36, y: 0.48 }, note: '缩放后的 3-4-5：Δ=1.2，g=0.2。' },
        { id: 'tall', label: 'C 抬高到 h=0.5', c: { x: 0.5, y: 0.5 }, note: '不一定要等边：Δ 随位置平滑变化。' }
      ];
      var box = document.createElement('div');
      box.className = 'labc';
      var svgBox = document.createElement('div');
      svgBox.className = 'labc-svgbox';
      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      readout.innerHTML = '<span class="rdline"><span class="k">\\(\\Delta(ABC)\\)</span> <span class="v" style="color:var(--accent)" data-r="delta"></span></span>' +
        '<span class="rdline"><span class="k">绕行增益 \\(g\\)</span> <span class="v" data-r="gain"></span></span>' +
        '<span class="rdline"><span class="k">树方案</span> <span class="v" style="color:var(--teal)">2.000</span></span>';
      box.appendChild(svgBox); box.appendChild(readout);
      var ctrl = makeChips('把 C 放到：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { select(id); });
      el.appendChild(ctrl.row); el.appendChild(box);
      rm(readout);

      function svgFor(C) {
        var A = { x: 0, y: 0 }, B = { x: 1, y: 0 };
        var X = function (x) { return 24 + 252 * x; }, Y = function (y) { return 156 - 148 * y; };
        var pa = { x: X(0), y: Y(0) }, pb = { x: X(1), y: Y(0) }, pc = { x: X(C.x), y: Y(C.y) };
        var delta = (1 + dist(A, C) + dist(B, C)) / 2, g = delta - 1;
        var cen = { x: (pa.x + pb.x + pc.x) / 3, y: (pa.y + pb.y + pc.y) / 3 };
        function edge(p, q, color) {
          return '<line x1="' + p.x + '" y1="' + p.y + '" x2="' + q.x + '" y2="' + q.y + '" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round"/>';
        }
        function lab(p, q, text, color) {
          var mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
          var nx = mx - cen.x, ny = my - cen.y, L = Math.hypot(nx, ny) || 1;
          var x = Math.max(34, Math.min(272, mx + nx / L * 20)), y = Math.max(14, Math.min(173, my + ny / L * 19));
          return '<text x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="middle" font-size="10.5" font-weight="650" fill="' + color + '" stroke="var(--surface)" stroke-width="4.2" paint-order="stroke" stroke-linejoin="round">' + text + '</text>';
        }
        var aC = dist(C, B), bC = dist(C, A); // |BC|, |CA|
        return '<svg viewBox="0 0 300 190" role="img" aria-label="三角形 A B C，AB 长 1；半周长 ' + fmt(delta, 3) + '，绕行增益 ' + fmt(g, 3) + '。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif">' +
          '<polygon points="' + [pa, pb, pc].map(function (q) { return q.x + ',' + q.y; }).join(' ') + '" fill="var(--accent)" fill-opacity="0.075"/>' +
          edge(pa, pb, 'var(--accent)') + edge(pb, pc, 'var(--blue)') + edge(pc, pa, 'var(--teal)') +
          lab(pa, pb, '|AB| = 1', 'var(--accent)') +
          lab(pb, pc, '|BC| = ' + aC.toFixed(2), 'var(--blue)') +
          lab(pc, pa, '|CA| = ' + bC.toFixed(2), 'var(--teal)') +
          '<circle cx="' + pa.x + '" cy="' + pa.y + '" r="3.2" fill="var(--ink)"/><circle cx="' + pb.x + '" cy="' + pb.y + '" r="3.2" fill="var(--ink)"/>' +
          '<circle cx="' + pc.x + '" cy="' + pc.y + '" r="12" fill="var(--accent)" fill-opacity="0.16"/><circle cx="' + pc.x + '" cy="' + pc.y + '" r="6" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/><circle cx="' + pc.x + '" cy="' + pc.y + '" r="2.3" fill="var(--accent)"/>' +
          '<text x="' + pa.x + '" y="' + (pa.y + 17) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink-soft)">A</text>' +
          '<text x="' + pb.x + '" y="' + (pb.y + 17) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink-soft)">B</text>' +
          '<text x="' + Math.max(16, Math.min(284, pc.x)) + '" y="' + Math.max(13, pc.y - 14) + '" text-anchor="middle" font-size="12" font-weight="700" fill="var(--ink)">C</text>' +
          '</svg>';
      }

      function select(id) {
        var pr = presets.filter(function (p) { return p.id === id; })[0] || presets[0];
        svgBox.innerHTML = svgFor(pr.c);
        var delta = (1 + dist({ x: 0, y: 0 }, pr.c) + dist({ x: 1, y: 0 }, pr.c)) / 2;
        var q = function (k) { return readout.querySelector('[data-r="' + k + '"]'); };
        q('delta').textContent = fmt(delta, 3);
        q('gain').textContent = fmt(delta - 1, 3);
        readout.setAttribute('data-note', pr.note);
        readout.title = pr.note;
      }
      select('equi');
    }
  };

  /* ====================================================================== *
   * lab-local — Q2: 只动自己的指标，能把秩变大吗？
   * ====================================================================== */
  F['lab-local'] = {
    caption: '每个站点只能乘自己的矩阵：Ada 混行（左乘 \\(A\\)），Ben 混列（右乘 \\(B^{\\mathsf T}\\)）。\\(X=AYB^{\\mathsf T}\\) 的秩不会超过 \\(Y\\) 的秩。悬停几个局部操作：只留一行/一列会把秩从 2 降到 1，换列仍是 2；把行列对调（转置）读的是对方站点的指标，不属于局部映射。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var Y = [[1, 2], [3, 4]];
      var I = [[1, 0], [0, 1]];
      var presets = [
        { id: 'id', label: '原样', op: '什么都不做', desc: 'X = Y；不做任何改写。', A: I, B: I },
        { id: 'rowadd', label: 'Ada：两行相加', op: 'Ada 把第 2 行加到第 1 行', desc: 'A=[[1,1],[0,1]]，只混行；X 仍可逆。', A: [[1, 1], [0, 1]], B: I },
        { id: 'swapcol', label: 'Ben：交换两列', op: 'Ben 把两列对调', desc: 'B=[[0,1],[1,0]]，只混列；列换了位置。', A: I, B: [[0, 1], [1, 0]] },
        { id: 'rowdel', label: 'Ada：只留第 1 行', op: 'Ada 删掉第 2 行', desc: 'A=[[1,0],[0,0]]；一行全零。', A: [[1, 0], [0, 0]], B: I },
        { id: 'coldel', label: 'Ben：只留第 1 列', op: 'Ben 删掉第 2 列', desc: 'B=[[1,0],[0,0]]；一列全零。', A: I, B: [[1, 0], [0, 0]] }
      ];
      var flow = document.createElement('div');
      flow.className = 'matflow';
      flow.innerHTML = '<div class="matbox"><div class="matlab">Y · 原始</div><div class="mgrid" data-m="Y">' + mat2(Y).replace(/<\/?div[^>]*>/g, '').replace(/<span>/g, '<span>').replace(/<\/span>/g, '</span>') + '</div><div class="matfoot">rank = 2</div></div>' +
        '<div class="matflow-arrow"><span class="mf-arrow" aria-hidden="true">→</span><span class="mf-op" data-r="op"></span></div>' +
        '<div class="matbox is-x"><div class="matlab">X = A Y B<sup>T</sup></div><div class="mgrid" data-m="X"></div><div class="matfoot">rank = <b data-r="rank"></b></div></div>';
      // simpler: fill Y cells directly
      var yGrid = flow.querySelector('[data-m="Y"]');
      yGrid.innerHTML = Y.map(function (r) { return r.map(function (v) { return '<span>' + v + '</span>'; }).join(''); }).join('');
      var xGrid = flow.querySelector('[data-m="X"]');
      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      var ctrl = makeChips('选一个局部操作：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { select(id); });
      el.appendChild(ctrl.row); el.appendChild(flow); el.appendChild(readout);

      function select(id) {
        var pr = presets.filter(function (p) { return p.id === id; })[0] || presets[0];
        var X = mul2(mul2(pr.A, Y), tr2(pr.B));
        xGrid.innerHTML = X.map(function (r) { return r.map(function (v) { return '<span>' + v + '</span>'; }).join(''); }).join('');
        flow.querySelector('[data-r="op"]').textContent = pr.op;
        flow.querySelector('[data-r="rank"]').textContent = String(rank2(X));
        var rx = rank2(X);
        readout.innerHTML = '<b>' + esc(pr.op) + '</b>　' + esc(pr.desc) + ' <span style="color:var(--muted)">' + (rx < 2 ? '秩从 2 降到 ' + rx + '：局部映射只能持平或降低，不会升到 3。' : '秩保持 2：局部映射不会让它升到 3。') + '</span>';
      }
      select('id');
    }
  };

  /* ====================================================================== *
   * lab-impostor — Q3: 秩一矩阵能冒充单位阵吗？（2×2 版）
   * ====================================================================== */
  F['lab-impostor'] = {
    caption: '秩一矩阵 \\(Z=\\begin{pmatrix}1&amp;2^{-q}\\\\2^q&amp;1\\end{pmatrix}\\) 加上被 \\(2^q\\) 整除的 \\(G\\) 与极小的 \\(L\\)，恰好等于 \\(I_2\\)。误差 \\(\\|L\\|_F=2^{-q}\\) 随 \\(q\\) 指数变小，但 \\(Z\\) 用了 \\(b=q\\) 位分母，\\(b/(b+q)=1/2\\) 始终不小。悬停 q=2…10 看误差与分母一起动。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var qs = [2, 4, 6, 8, 10];
      var row = document.createElement('div');
      row.className = 'imp2-grid';
      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      var ctrl = makeChips('选择 q：', qs.map(function (q) { return { id: String(q), label: 'q = ' + q }; }), function (id) { render(parseInt(id, 10)); });
      el.appendChild(ctrl.row); el.appendChild(row); el.appendChild(readout);

      function pow(q, sign) { // returns HTML for 2^q or 2^-q
        return '2<sup>' + (sign < 0 ? '−' : '') + q + '</sup>';
      }
      function box(label, cells, cls) {
        return '<div class="imp2-card ' + cls + '"><span class="imp2-lab">' + label + '</span><div class="mgrid">' + cells.map(function (v) { return '<span>' + v + '</span>'; }).join('') + '</div></div>';
      }
      function render(q) {
        var Z = box('Z · 秩 1', ['1', '2<sup>−' + q + '</sup>', pow(q, 1), '1'], 'is-z');
        var G = box('G · 被 2<sup>' + q + '</sup> 整除', ['0', '0', '−' + pow(q, 1), '0'], 'is-g');
        var L = box('L · 极小', ['0', '−2<sup>−' + q + '</sup>', '0', '0'], 'is-l');
        var I = box('= I<sub>2</sub>', ['1', '0', '0', '1'], 'is-i');
        row.innerHTML = Z + '<span class="imp2-op" aria-hidden="true">+</span>' + G + '<span class="imp2-op" aria-hidden="true">+</span>' + L + '<span class="imp2-op" aria-hidden="true">=</span>' + I;
        var M = Math.pow(2, q);
        var absL = Math.pow(2, -q);
        var rel = absL / Math.SQRT2;
        readout.innerHTML = '<b>q = ' + q + '</b>（M = ' + M + '）：<b>rank Z = 1</b>；最小分母位数 b = ' + q + '；分母比 b/(b+q) = <b>1/2</b>；‖L‖<sub>F</sub> = 2<sup>−' + q + '</sup> ≈ ' + absL.toExponential(2) + '；相对误差 ‖L‖<sub>F</sub>/‖I₂‖<sub>F</sub> ≈ ' + rel.toExponential(2) + '。<span style="color:var(--muted)">q 每加 2，误差小 4 倍，但分母位数也同步涨到 ' + q + '：b/(b+q) 不动。</span>';
        row.setAttribute('data-q', String(q));
      }
      render(4);
    }
  };

  /* ====================================================================== *
   * lab-embeddings — Q4: 两个共轭数，能同时很小吗？
   * ====================================================================== */
  F['lab-embeddings'] = {
    caption: '一个数 \\(x=a+b\\sqrt2\\) 的两个实像是 \\(x^\\pm=a\\pm b\\sqrt2\\)：它们相加得偶整数 \\(2a\\)。选几组整数 (a,b)：\\(3-2\\sqrt2\\approx0.17\\) 很靠近 0，它的搭档 \\(3+2\\sqrt2\\approx5.83\\) 就被推远。只要 \\(a,b\\) 是整数，两个像不可能同时落在 (−1,1)——这是第 11 章把单个数变成张量之前的原型。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var r2 = Math.sqrt(2);
      var presets = [
        { id: 'p1', label: '3 − 2√2', a: 3, b: -2 },
        { id: 'p2', label: '1 − √2', a: 1, b: -1 },
        { id: 'p3', label: '√2', a: 0, b: 1 },
        { id: 'p4', label: '0', a: 0, b: 0 }
      ];
      var svgBox = document.createElement('div');
      svgBox.className = 'emb-svgbox';
      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      var ctrl = makeChips('选一组 (a, b)：', presets.map(function (p) { return { id: p.id, label: p.label }; }), function (id) { select(id); });
      el.appendChild(ctrl.row); el.appendChild(svgBox); el.appendChild(readout);

      function px(x) { return 22 + (x + 2.4) / 8.8 * 316; }
      function select(id) {
        var pr = presets.filter(function (p) { return p.id === id; })[0] || presets[0];
        var xp = pr.a + pr.b * r2, xm = pr.a - pr.b * r2, sum = 2 * pr.a;
        var Xp = px(xp), Xm = px(xm), Xa = px(pr.a);
        var ticks = [];
        for (var t = -2; t <= 6; t++) {
          ticks.push('<line x1="' + px(t) + '" y1="104" x2="' + px(t) + '" y2="111" stroke="var(--border-strong)" stroke-width="1"/><text x="' + px(t) + '" y="125" text-anchor="middle" font-size="9.5" fill="var(--muted)">' + t + '</text>');
        }
        var svg = '<svg viewBox="0 0 360 140" role="img" aria-label="数轴：x 正像 ' + fmt(xp, 3) + '，x 负像 ' + fmt(xm, 3) + '，二者之和 ' + sum + '。" style="width:100%;height:auto;display:block;font-family:Inter,\'PingFang SC\',sans-serif">' +
          '<line x1="18" y1="104" x2="344" y2="104" stroke="var(--border-strong)" stroke-width="1.3"/>' +
          '<text x="20" y="34" font-size="10.5" fill="var(--muted)">x⁺ + x⁻ = ' + sum + ' = 2a</text>' + ticks.join('') +
          '<line x1="' + Xp + '" y1="86" x2="' + Xm + '" y2="86" stroke="var(--muted)" stroke-width="1" stroke-dasharray="3 3"/>' +
          '<line x1="' + Xp + '" y1="80" x2="' + Xp + '" y2="92" stroke="var(--blue)" stroke-width="1.2"/>' +
          '<line x1="' + Xm + '" y1="80" x2="' + Xm + '" y2="92" stroke="var(--orchid)" stroke-width="1.2"/>' +
          '<line x1="' + Xa + '" y1="96" x2="' + Xa + '" y2="111" stroke="var(--ink-soft)" stroke-width="1.4"/>' +
          '<path d="M' + (Xa - 4) + ' 96 L' + Xa + ' 102 L' + (Xa + 4) + ' 96" fill="none" stroke="var(--ink-soft)" stroke-width="1.4"/>' +
          '<text x="' + Math.max(26, Math.min(335, Xa)) + '" y="74" text-anchor="middle" font-size="9.5" fill="var(--ink-soft)">a = ' + pr.a + '</text>' +
          '<circle cx="' + Xp + '" cy="66" r="6" fill="var(--blue)"/><circle cx="' + Xm + '" cy="66" r="6" fill="var(--orchid)"/>' +
          '<text x="' + Math.max(28, Math.min(330, Xp - (Xp === Xm ? 0 : 0))) + '" y="44" text-anchor="middle" font-size="10" font-weight="650" fill="var(--blue)">x⁺ = ' + xp.toFixed(3) + '</text>' +
          '<text x="' + Math.max(28, Math.min(330, Xm)) + '" y="28" text-anchor="middle" font-size="10" font-weight="650" fill="var(--orchid)">x⁻ = ' + xm.toFixed(3) + '</text>' +
          '</svg>';
        svgBox.innerHTML = svg;
        var both = Math.abs(xp) < 1 && Math.abs(xm) < 1;
        readout.innerHTML = '<span class="k">a = ' + pr.a + ', b = ' + pr.b + '</span>　x⁺ = a + b√2 ≈ <b style="color:var(--blue)">' + fmt(xp, 3) + '</b>，x⁻ = a − b√2 ≈ <b style="color:var(--orchid)">' + fmt(xm, 3) + '</b>；和 = ' + sum + ' = 2a。<br>' +
          (both ? '<span style="color:var(--teal)">两个像都落在 (−1,1) 里。对整数 a,b 这只在 a=b=0 时发生：|2a| = |x⁺+x⁻| &lt; 2 迫使 a=0，再迫使 b=0。</span>' :
            '<span style="color:var(--muted)">一个像靠近 0，另一个就被推到远处；它们的和始终是偶整数 ' + sum + '。想让两个都 &lt; 1，只有 a=b=0。</span>');
      }
      select('p1');
    }
  };

  /* ====================================================================== *
   * lab-padic — Q5: 40 很大，还是很小？
   * ====================================================================== */
  F['lab-padic'] = {
    caption: '三把尺量同一个 40：普通绝对值 40、2-adic 值 \\(2^{-3}=1/8\\)、5-adic 值 \\(5^{-1}=1/5\\)。取 \\(\\log_2\\) 后是 +5.322、−3、−2.322，恰好抵消为 0。悬停任一根柱，看它在哪个位点、为什么是这个数。',
    mount: function (el, ctx) {
      el.innerHTML = '';
      var data = [
        { id: 'inf', sym: '∞', name: '通常绝对值', val: 5.321928, txt: '+5.322', abs: '40', why: '|40|∞ = 40；log₂ 40 ≈ 5.322 bits。' },
        { id: 'p2', sym: '2', name: '2-adic', val: -3, txt: '−3.000', abs: '1/8', why: '40 = 2³·5 ⇒ v₂(40)=3 ⇒ |40|₂=2⁻³=1/8；贡献 −3 bits。' },
        { id: 'p5', sym: '5', name: '5-adic', val: -2.321928, txt: '−2.322', abs: '1/5', why: 'v₅(40)=1 ⇒ |40|₅=5⁻¹=1/5；贡献 −log₂5≈−2.322 bits。' }
      ];
      var chart = document.createElement('div');
      chart.className = 'pd-chart';
      var colsHtml = '';
      data.forEach(function (d) {
        var h = Math.abs(d.val) * 14; // px
        var bar, labTop;
        if (d.val > 0) { bar = 'top:' + (100 - h) + 'px;height:' + h + 'px;'; labTop = (100 - h - 16); }
        else { bar = 'top:100px;height:' + h + 'px;'; labTop = (100 + h + 3); }
        colsHtml += '<button type="button" class="pd-col" data-place="' + d.id + '" aria-label="' + esc(d.name + '：' + d.abs + '，贡献 ' + d.txt) + '">' +
          '<div class="pd-area"><div class="pd-zero"></div><div class="pd-bar ' + (d.val > 0 ? 'pos' : 'neg') + '" style="' + bar + '"></div><span class="pd-val" style="top:' + labTop + 'px">' + d.txt + '</span></div>' +
          '<span class="pd-sym">' + d.sym + '</span><span class="pd-name">' + d.name + '</span></button>';
      });
      chart.innerHTML = '<div class="pd-cols">' + colsHtml + '</div>';
      var readout = document.createElement('div');
      readout.className = 'fig-readout';
      var defaultRd = '<b>40 = 2³ · 5</b>：∞ 贡献 +5.322，p=2 贡献 −3.000，p=5 贡献 −2.322；合计 <b style="color:var(--teal)">0.000</b>。悬停柱子看每一项。';
      readout.innerHTML = defaultRd;
      el.appendChild(chart); el.appendChild(readout);
      chart.addEventListener('pointerover', function (e) {
        var col = e.target.closest ? e.target.closest('.pd-col') : null;
        if (!col) return;
        var d = data.filter(function (x) { return x.id === col.dataset.place; })[0];
        if (d) readout.innerHTML = '<b>' + esc(d.name) + ' · ' + esc(d.sym) + '</b>：' + esc(d.why) + ' <span style="color:var(--muted)">三个 log₂ 贡献相加恒为 0。</span>';
      });
      chart.addEventListener('focusin', function (e) {
        var col = e.target.closest ? e.target.closest('.pd-col') : null;
        if (!col) return;
        var d = data.filter(function (x) { return x.id === col.dataset.place; })[0];
        if (d) readout.innerHTML = '<b>' + esc(d.name) + ' · ' + esc(d.sym) + '</b>：' + esc(d.why) + ' <span style="color:var(--muted)">三个 log₂ 贡献相加恒为 0。</span>';
      });
      chart.addEventListener('pointerleave', function () { readout.innerHTML = defaultRd; });
      chart.addEventListener('focusout', function (e) { if (!e.relatedTarget || !chart.contains(e.relatedTarget)) readout.innerHTML = defaultRd; });
    }
  };
})();
