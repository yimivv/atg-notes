/* ==========================================================================
   figures-zhihu.js — 场外 · 知乎 / 书外续篇（第二版：editorial plates）
   Keys: zh-bridge · zh-rank-depth · zh-credit · zh-order
         zh-frequency · zh-valuation
   ========================================================================== */
(function () {
  'use strict';
  var F = (window.ATG = window.ATG || {}).figures || (window.ATG.figures = {});
  function pal(ctx) { return (ctx && ctx.palette) || (window.ATG && window.ATG.palette && window.ATG.palette()) || {}; }
  function rm(n) { if (window.ATG && window.ATG.renderMath) window.ATG.renderMath(n); }
  function num(v, n) { return Number(v).toFixed(n); }
  function prep(el) {
    el.innerHTML = '';
    el.classList.add('zh-viz');
    if (el.closest) { var f = el.closest('figure'); if (f) f.classList.add('viz-figure'); }
  }
  function waitFor(fn, tries) {
    tries = tries == null ? 50 : tries;
    if (fn()) return Promise.resolve(true);
    return new Promise(function (res) { var t = 0, id = setInterval(function () { t++; if (fn() || t > tries) { clearInterval(id); res(fn()); } }, 25); });
  }
  function tabs(initial, cls, items, onPick) {
    var row = document.createElement('div'); row.className = 'vz-tabs ' + (cls || ''); row.setAttribute('role', 'tablist');
    var buttons = {};
    items.forEach(function (it) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'vz-tab'; b.textContent = it.label; b.dataset.id = it.id; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false');
      function pick() {
        Object.keys(buttons).forEach(function (k) { var on = k === it.id; buttons[k].classList.toggle('is-active', on); buttons[k].setAttribute('aria-selected', on ? 'true' : 'false'); });
        onPick(it.id);
      }
      b.addEventListener('click', pick);
      row.appendChild(b); buttons[it.id] = b;
    });
    function set(id) { Object.keys(buttons).forEach(function (k) { var on = k === id; buttons[k].classList.toggle('is-active', on); buttons[k].setAttribute('aria-selected', on ? 'true' : 'false'); }); }
    set(initial);
    return { el: row, set: set };
  }
  function alpha(hex, a) {
    if (!hex || hex.charAt(0) !== '#') return 'rgba(176,81,42,' + a + ')';
    var h = hex.replace('#', ''); if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    return 'rgba(' + parseInt(h.slice(0, 2), 16) + ',' + parseInt(h.slice(2, 4), 16) + ',' + parseInt(h.slice(4, 6), 16) + ',' + a + ')';
  }

  /* ====================================================================== *
   * zh-bridge — 两套语言的逐条对齐；缺在第五条
   * ====================================================================== */
  F['zh-bridge'] = {
    caption: '把 ene 积、大 Witt 环与张量渐近谱并排：特征多项式、张量积、迹幂（鬼坐标）到谱点级数，前四条能一条一条对上；第五条“局部改写下的单调性”在词典里没有位置。证据是图内两个 \\(2\\times2\\) 矩阵：特征值、特征多项式、任意正次幂的迹全部相同，秩却分别为 0 与 1。点选/悬停某一条，下面给出这一步在说什么；默认停在缺口。',
    mount: function (el, ctx) {
      prep(el);
      var rows = [
        { l: '\\(P_A(z)=\\det(I-zA)\\)', r: '\\(\\prod_i(1-\\alpha_i z)\\)', st: '对应', cls: 'ok', title: '谱 → 多项式', note: '把全部本征值装进一个多项式。这里只是换写法，还没有出现张量积。' },
        { l: '\\(A\\otimes B\\) 的谱：全部 \\(\\alpha_i\\beta_j\\)', r: '\\(P_A(z)\\star P_B(z)=P_{A\\otimes B}(z)\\)', st: '对应', cls: 'ok', title: 'ene 积：把逐对相乘写成级数相乘', note: '定义星号乘法，使特征多项式直接把“张量积”翻成形式级数乘法。Perez-Marco 2019 的定理 7.1 正是这条恒等式。' },
        { l: '\\(g_n(A)=\\operatorname{Tr}(A^n)\\)', r: '直和相加；张量积相乘', st: '对应', cls: 'ok', title: '迹幂与大 Witt 鬼坐标', note: '鬼坐标里，两种缠绕的运算拆成逐个坐标的加法与乘法：\\(g_n(A\\oplus B)=g_n(A)+g_n(B)\\)，\\(g_n(A\\otimes B)=g_n(A)g_n(B)\\)。张量谱点守同样的两条规则。' },
        { l: '谱点 \\(F_n(T)\\)：直和可加、张量积可乘', r: '\\(\\Phi_T(z)=\\exp\\bigl(-\\sum_{n\\ge1}F_n(T)z^n/n\\bigr)\\)', st: '对应', cls: 'ok', title: '把谱点编进 ene 积', note: '把迹幂换成张量渐近谱的谱点：直和对应普通级数乘法，张量积对应 ene 积。四条对齐走到这里最漂亮，也最容易让人以为“全部对上了”。' },
        { l: '局部改写 \\(T\\preceq S\\Rightarrow F(T)\\le F(S)\\)', r: 'ene 积 / 大 Witt 环的词典里没有这一条', st: '缺口', cls: 'gap', title: '断在第五条：局部单调性', note: '' }
      ];
      var wrap = document.createElement('div'); wrap.className = 'vzb';
      wrap.innerHTML = '<div class="vzb-top"><span class="vzb-kicker">逐条对齐</span><span class="vzb-legend">实线 = 有对应　·　红色虚线 = 断开</span></div>' +
        '<div class="vzb-head"><span>矩阵 / 张量</span><span></span><span>ene 积 · 大 Witt 环</span><span>判断</span></div>' +
        '<div class="vzb-list"></div><div class="vzb-read"></div>';
      var list = wrap.querySelector('.vzb-list'), read = wrap.querySelector('.vzb-read');
      var btns = [];
      rows.forEach(function (r, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'vzb-row' + (r.cls === 'gap' ? ' is-gap' : '');
        b.innerHTML = '<span class="vzb-l">' + r.l + '</span><span class="vzb-link" aria-hidden="true"></span><span class="vzb-r">' + r.r + '</span><span class="vzb-st ' + r.cls + '">' + r.st + '</span>';
        b.addEventListener('pointerenter', function () { show(i); });
        b.addEventListener('focus', function () { show(i); });
        b.addEventListener('click', function () { show(i); });
        list.appendChild(b); btns.push(b);
      });
      el.appendChild(wrap);
      rm(list);
      function show(i) {
        var r = rows[i];
        btns.forEach(function (b, k) { b.classList.toggle('is-active', k === i); });
        if (r.cls === 'gap') {
          read.innerHTML = '<div class="vzb-evhead"><b>缺口证据</b><span>两侧各取一个 \\(2\\times2\\) 矩阵，谱数据完全同型：</span></div>' +
            '<div class="vzb-ev"><div class="vzb-evcell"><span class="vzb-eq">\\(A=\\begin{pmatrix}0&amp;0\\\\0&amp;0\\end{pmatrix}\\)</span><em>秩 0</em></div>' +
            '<div class="vzb-evcell"><span class="vzb-eq">\\(B=\\begin{pmatrix}0&amp;1\\\\0&amp;0\\end{pmatrix}\\)</span><em>秩 1</em></div>' +
            '<div class="vzb-evnote">特征值全为 0，特征多项式同为 \\(t^2\\)，所有 \\(\\operatorname{Tr}(A^n)=0\\)；这些谱数据分不开 A 与 B，它们的秩却分别是 0 与 1。张量允许两个指标各自做局部线性变换，秩这类量留了下来，所以谱点必须多守一条局部单调性。OpenAI 要证明的，正是“同时满足这五条的几何测量存在”。</div></div>';
        } else {
          read.innerHTML = '<span class="vzb-rtitle">' + r.title + '</span><span class="vzb-rnote">' + r.note + '</span>';
        }
        rm(read);
      }
      show(4);
    }
  };

  /* ====================================================================== *
   * zh-rank-depth — 两条水平轨迹：秩对 m 的斜率是 0
   * ====================================================================== */
  F['zh-rank-depth'] = {
    caption: '拖动 \\(m\\)（对数刻度，1 → 10000）。取 \\(A=\\operatorname{diag}(1,2^m)\\)：有理数上 \\(\\det A=2^m\\ne0\\)，秩恒为 2；模 2 下第二行整行归零，秩恒为 1。图里两条轨迹都是水平线，秩对 \\(m\\) 的斜率是 0；真正随 \\(m\\) 增长的是行列式的 2-adic 深度 \\(v_2(\\det A)=m\\)。这是知乎“属于哪个层次”的回答说明“为什么秩不够用”的最小例子。',
    mount: function (el, ctx) {
      prep(el);
      var wrap = document.createElement('div'); wrap.className = 'vrz';
      wrap.innerHTML = '<div class="vrz-top"><div class="vrz-matbox"><div class="vrz-mat"></div><div class="vrz-det"></div></div>' +
        '<div class="vrz-stats"><div class="vrz-stat"><span>rank over Q</span><b>2</b><em>det A = 2<sup>m</sup> ≠ 0</em></div>' +
        '<div class="vrz-stat is-mod"><span>rank mod 2</span><b>1</b><em>second row vanishes</em></div></div></div>' +
        '<div class="vrz-chartwrap"><svg class="vrz-svg" viewBox="0 0 420 196" role="img" aria-label="秩随 m 的变化：两条水平线，秩对 m 的斜率为 0"></svg></div>' +
        '<div class="vrz-ctl"><label for="vrz-range">拖动 m（对数刻度）</label><input id="vrz-range" class="vrz-range" type="range" min="0" max="4" step="0.002" value="0.602" aria-label="选择 m，从 1 到 10000，对数刻度">' +
        '<div class="vrz-ticks"><span style="left:0%">1</span><span style="left:25%">10</span><span style="left:50%">100</span><span style="left:75%">1000</span><span style="left:100%">10⁴</span></div></div>' +
        '<div class="vrz-read"></div>';
      el.appendChild(wrap);
      var mat = wrap.querySelector('.vrz-mat'), det = wrap.querySelector('.vrz-det'), svg = wrap.querySelector('.vrz-svg'), read = wrap.querySelector('.vrz-read'), range = wrap.querySelector('.vrz-range');
      function draw() {
        var v = parseFloat(range.value), raw = Math.pow(10, v), m = Math.round(raw);
        if (v <= 0.001) m = 1; if (v >= 3.998) m = 10000;
        var lm = Math.log10(m);
        mat.innerHTML = '\\(A=\\begin{pmatrix}1&amp;0\\\\0&amp;2^{' + m + '}\\end{pmatrix}\\)'; rm(mat);
        det.innerHTML = '\\(\\det A=2^{' + m + '}\\ne0\\)'; rm(det);
        var L = 42, R = 404, T = 18, B = 148;
        function x(l) { return L + (l / 4) * (R - L); }
        function y(r) { return B - (r / 2.5) * (B - T); }
        var s = '';
        [0, 1, 2].forEach(function (r) {
          var yy = y(r);
          s += '<line x1="' + L + '" y1="' + yy + '" x2="' + R + '" y2="' + yy + '" class="vrz-grid"/>';
          s += '<text x="' + (L - 7) + '" y="' + (yy + 3.5) + '" text-anchor="end" class="vrz-tick">' + r + '</text>';
        });
        ['1', '10', '10²', '10³', '10⁴'].forEach(function (lab, i) {
          var xx = x(i);
          s += '<line x1="' + xx + '" y1="' + T + '" x2="' + xx + '" y2="' + B + '" class="vrz-grid"/>';
          s += '<text x="' + xx + '" y="' + (B + 16) + '" text-anchor="middle" class="vrz-tick">' + lab + '</text>';
        });
        s += '<text x="' + (L + R) / 2 + '" y="' + (B + 34) + '" text-anchor="middle" class="vrz-axlab">m（对数刻度）</text>';
        s += '<text x="' + (L - 8) + '" y="' + (T - 5) + '" text-anchor="end" class="vrz-axlab">秩</text>';
        var gx = x(lm);
        s += '<line x1="' + gx + '" y1="' + T + '" x2="' + gx + '" y2="' + B + '" class="vrz-guide"/>';
        s += '<line x1="' + x(0) + '" y1="' + y(2) + '" x2="' + x(4) + '" y2="' + y(2) + '" class="vrz-line is-q"/>';
        s += '<line x1="' + x(0) + '" y1="' + y(1) + '" x2="' + x(4) + '" y2="' + y(1) + '" class="vrz-line is-mod"/>';
        s += '<text x="' + (R - 2) + '" y="' + (y(2) - 7) + '" text-anchor="end" class="vrz-labline is-q">Q 上秩 = 2</text>';
        s += '<text x="' + (R - 2) + '" y="' + (y(1) - 7) + '" text-anchor="end" class="vrz-labline is-mod">模 2 的秩 = 1</text>';
        s += '<circle cx="' + gx + '" cy="' + y(2) + '" r="3.4" class="vrz-dot is-q"/>';
        s += '<circle cx="' + gx + '" cy="' + y(1) + '" r="3.4" class="vrz-dot is-mod"/>';
        var anchor = lm > 3.35 ? 'end' : (lm < 0.35 ? 'start' : 'middle');
        var tx = gx + (lm > 3.35 ? -4 : (lm < 0.35 ? 4 : 0));
        s += '<text x="' + tx + '" y="' + (T + 9) + '" text-anchor="' + anchor + '" class="vrz-cur">m = ' + (m >= 1000 ? m.toLocaleString('en-US') : m) + '</text>';
        svg.innerHTML = s;
        read.innerHTML = '<b>\\(m=' + m + '\\)</b>　\\(A=\\operatorname{diag}(1,2^{' + m + '})\\)：在 \\(\\mathbb Q\\) 上 \\(\\det A=2^{' + m + '}\\ne0\\)，秩 2；模 2 下第二行消失，秩 1。<br><span class="vrz-small">两条轨迹都是水平线：\\(m\\) 从 1 到 10000，两个秩原地不动。变的是 2-adic 深度 \\(m=v_2(\\det A)\\)。秩只回答“掉没掉”，回答不了“掉得有多深”。</span>';
        rm(read);
      }
      range.addEventListener('input', draw);
      draw();
    }
  };

  /* ====================================================================== *
   * zh-credit — 功劳链（timeline）与现行奖章规则的可覆盖范围
   * ====================================================================== */
  F['zh-credit'] = {
    caption: '据谢凝转述，菲尔兹奖章程要求“一位数学家个人（an individual mathematician）”，获奖者 40 岁生日不得早于颁奖当年 1 月 1 日，每届至多四枚。OpenAI 是机构，模型不在规则里；而手稿被仓库称为未公开内部模型生成的“原始研究数据”。沿时间轴点选/悬停任一环，看它做了什么、在现行规则下卡在哪里。',
    mount: function (el, ctx) {
      prep(el);
      var roles = [
        { id: 'ask', idx: '01', short: '提问者', sub: '把问题带上桌', act: '把散在数论、信息论、计算复杂性里的问题整理成可攻的方向；一个好问题本身需要判断力。', rule: '容易看见，难以量化；章程没有为“提问”单设奖章。' },
        { id: 'design', idx: '02', short: '系统设计者', sub: '训练与验证流程', act: '设计训练目标、工具与验证流程，让系统能持续产出可检查的手稿。设计出能独立发现结构的系统，本身就是重大科学成就。', rule: '这项成就与“发现某个具体数学结构”能否画等号？谢凝把它列为哲学问题，没有现成答案。' },
        { id: 'model', idx: '03', short: '模型', sub: '生成手稿', act: 'OpenAI 的数学仓库说手稿由尚未公开的内部模型生成，建议当作原始研究数据；功劳归属、优先权与同期独立工作交给数学共同体判断。', rule: '规则只写“个人数学家”，模型没有资格；模型也未公开，外部无法复核它的贡献边界。' },
        { id: 'verify', idx: '04', short: '验证者', sub: '逐行核对证明', act: '检查证明链、找反例、补漏洞、做形式化。数学共同体接受一篇证明，靠的正是这一环。', rule: '验证是必要工作；它是否构成足以获奖的原创贡献，要看有没有带来新方法、新结构。' },
        { id: 'develop', idx: '05', short: '奠基者', sub: '重写基础并发展', act: '把别人的手稿读透，重写基础，找到更一般的结构，提出并解出自己的问题。谢凝认为未来若有人因这套理论拿奖，最可能出现在这一环。', rule: '最吻合“个人原创”的奖章标准，但需要属于自己的原创贡献。' }
      ];
      var wrap = document.createElement('div'); wrap.className = 'vcr';
      wrap.innerHTML = '<div class="vcr-top"><span class="vcr-kicker">功劳链 · 从问题到理论</span><span class="vcr-rule">现行奖章：个人 · 40 岁线 · 每届 ≤ 4 枚</span></div>' +
        '<div class="vcr-chain"><span class="vcr-track" aria-hidden="true"></span></div>' +
        '<div class="vcr-panel"><div class="vcr-col"><div class="vcr-lab">这一环做了什么</div><p data-r="act"></p></div><div class="vcr-col"><div class="vcr-lab">放在现行规则下</div><p data-r="rule"></p></div></div>' +
        '<div class="vcr-foot"><span class="is-out">机构 OpenAI：不符合</span><span class="is-out">模型：未纳入</span><span>个人：须有原创贡献</span></div>';
      var chain = wrap.querySelector('.vcr-chain'), act = wrap.querySelector('[data-r="act"]'), rule = wrap.querySelector('[data-r="rule"]');
      var btns = [];
      roles.forEach(function (r, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'vcr-node'; b.dataset.role = r.id;
        b.innerHTML = '<span class="vcr-dot" aria-hidden="true"></span><span class="vcr-idx">' + r.idx + '</span><span class="vcr-name">' + r.short + '</span><span class="vcr-sub">' + r.sub + '</span>';
        b.addEventListener('pointerenter', function () { show(i); });
        b.addEventListener('focus', function () { show(i); });
        b.addEventListener('click', function () { show(i); });
        chain.appendChild(b); btns.push(b);
      });
      el.appendChild(wrap);
      function show(i) {
        var r = roles[i];
        btns.forEach(function (b, k) { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
        act.textContent = r.act; rule.textContent = r.rule;
      }
      show(2);
    }
  };

  /* ====================================================================== *
   * zh-order — 证明策略对照矩阵：= / ≅ 对称路线 vs ≼ 偏序路线
   * ====================================================================== */
  F['zh-order'] = {
    caption: '把 Fermat、Beal、abc 并排放在两条路线下：左边是 \\(=\\) / \\(\\cong\\) 的对称路线（Frey 曲线 + 模性 + Galois 表示），右边是 \\(\\preceq\\) 的偏序/不等式路线。酱紫君的知乎回答据此把 Galois 与 Strassen 对照起来。矩阵能看清“哪条路在哪个方程上卡住”；它不替 2026 年手稿完成证明。点选一行看判断。',
    mount: function (el, ctx) {
      prep(el);
      var P = [
        { id: 'fermat', name: '费马大定理', formula: '\\(A^n+B^n=C^n,\\ n\\gt2\\)', pattern: '三个指数共用一个 n', eqTag: '合身', eqCls: 'ok',
          eq: 'Frey 曲线把假想反例变成一条椭圆曲线，模性定理再把它接到 Galois 表示与模形式；共同的 \\(n\\) 让曲线与判别式足够整齐。Wiles 1995 的路线在这里合身。',
          ordTag: '可重述', ordCls: 'mid', ord: '也可以只问“反例能否被一张张量网络压住”；按酱紫君的叙述，费马只是 Beal 指数全相等时的特例。',
          judgment: '费马定理已有经典证明；把它说成“多余”是修辞。张量路线若想把它作为推论收回，仍需过 Beal 那一关。' },
        { id: 'beal', name: 'Beal 猜想', formula: '\\(x^a+y^b=z^c,\\ a,b,c\\gt2\\)', pattern: '指数各自独立，没有共用的 n', eqTag: '挂不上', eqCls: 'no',
          eq: '指数各走各的，没有统一的椭圆曲线家族，判别式也不再整齐；Frey 曲线 + 模形式这条经典通道挂不上。失效的是这条路线。',
          ordTag: '冲突骨架', ordCls: 'mid', ord: '\\(a,b,c\\gt2\\) 是刚性起点：每个素因子至少重复 3 次，压低自由度的上界；三项互素又被加法等式绑住，要求一个下界。规模够大时相撞。',
          judgment: '机制清楚，细节最难：阈值是否统一、常数能否对所有反例封住、局部误差怎样消掉。说得再顺，也得等预印本被独立核验。' },
        { id: 'abc', name: 'abc 猜想', formula: '\\(a+b=c,\\ \\gcd(a,b,c)=1,\\ c\\gt\\operatorname{rad}(abc)^{1+\\varepsilon}\\)', pattern: '无统一幂次，更无单一椭圆曲线家族', eqTag: '走不通', eqCls: 'no',
          eq: '连统一幂次都没有，传统 Frey 曲线 + 模性的路线无从起步；这是“对称工具箱”碰到的最硬一堵墙。',
          ordTag: '不等式路线', ordCls: 'mid', ord: '加法把三组互素的素因子结构绑在一起，要求张量的几何下界；反例素数种类少，又试图压低上界。大尺度时两头对撞。',
          judgment: '“小多少”由 \\(\\varepsilon\\) 控制；\\(\\varepsilon\\) 很小时界要多紧，正是技术难点的藏身处。把它当成证明策略的标题，别当成证明。' }
      ];
      var wrap = document.createElement('div'); wrap.className = 'vzo';
      wrap.innerHTML = '<div class="vzo-top"><span class="vzo-kicker">证明策略对照</span><span class="vzo-legend">行内为对比要点；点选一行读判断</span></div>' +
        '<div class="vzo-thead"><span>方程 · 指数结构</span><span class="is-eq">= / ≅　对称路线（Galois / 模性）</span><span class="is-ord">≼　偏序路线（张量谱 / 不等式）</span></div>' +
        '<div class="vzo-rows"></div><div class="vzo-read"></div>';
      var rowsEl = wrap.querySelector('.vzo-rows'), read = wrap.querySelector('.vzo-read'), btns = [];
      P.forEach(function (p, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'vzo-row';
        b.innerHTML = '<span class="vzo-prob"><span class="vzo-pname">' + p.name + '</span><span class="vzo-pform">' + p.formula + '</span><span class="vzo-ppat">' + p.pattern + '</span></span>' +
          '<span class="vzo-cell vzo-eq"><span class="vzo-mlab">对称路线 · = / ≅</span><span class="vzo-st ' + p.eqCls + '">' + p.eqTag + '</span><span class="vzo-txt">' + p.eq + '</span></span>' +
          '<span class="vzo-cell vzo-ord"><span class="vzo-mlab">偏序路线 · ≼</span><span class="vzo-st ' + p.ordCls + '">' + p.ordTag + '</span><span class="vzo-txt">' + p.ord + '</span></span>';
        b.addEventListener('pointerenter', function () { show(i); });
        b.addEventListener('focus', function () { show(i); });
        b.addEventListener('click', function () { show(i); });
        rowsEl.appendChild(b); btns.push(b);
      });
      el.appendChild(wrap);
      rm(rowsEl);
      function show(i) {
        btns.forEach(function (b, k) { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
        read.innerHTML = '<span class="vzo-jlab">我们的判断</span><span class="vzo-jtxt">' + P[i].judgment + '</span>';
        rm(read);
      }
      show(1);
    }
  };

  /* ====================================================================== *
   * zh-frequency — 有效读取高度 F_eff(r)；门槛 r_c=s/h
   * ====================================================================== */
  F['zh-frequency'] = {
    caption: '据谢凝 2026-12-15 的回答，12/14 稿把算术赋值变成一个“辅助频率空间”：有效读取高度 \\(F_{\\mathrm{eff}}(r)=\\max(h-s/r,\\,0)\\)。取 \\(h=1\\)，三条曲线对应 \\(\\kappa=s/h=0.4,1,2\\)。虚线是当前 \\(\\kappa\\) 的门槛 \\(r_c=\\kappa\\)；左侧阴影里读取被压到 0，越过门槛后曲线回升并趋近 1。悬停曲线看读数；按上方选项切换 \\(\\kappa\\)。自然对数，\\(h=1\\) 归一化；本图依据知乎转述，未独立核验原稿。',
    mount: function (el, ctx) {
      prep(el);
      var Ks = [0.4, 1, 2], state = { K: 1, ready: false };
      var wrap = document.createElement('div'); wrap.className = 'vzf';
      wrap.innerHTML = '<div class="vzf-top"><div class="vzf-tabbox"></div></div>' +
        '<div class="vzf-stats"></div><div class="vzf-plot"></div><div class="vzf-read"></div>';
      el.appendChild(wrap);
      var stats = wrap.querySelector('.vzf-stats'), plotBox = wrap.querySelector('.vzf-plot'), read = wrap.querySelector('.vzf-read');
      var tb = tabs('1', 'vzf-tabs', Ks.map(function (k) { return { id: String(k), label: 'κ = ' + k }; }), function (id) { state.K = parseFloat(id); draw(); });
      wrap.querySelector('.vzf-tabbox').appendChild(tb.el);
      function curve(K) {
        var rx = [], ry = [], lmin = Math.log10(0.1), lmax = Math.log10(16);
        for (var i = 0; i <= 180; i++) { var r = Math.pow(10, lmin + (lmax - lmin) * i / 180); rx.push(r); ry.push(Math.max(0, 1 - K / r)); }
        return { x: rx, y: ry };
      }
      function capacity(K) { return -Math.log(1 - Math.exp(-K)); }
      function updateStats() {
        var K = state.K;
        stats.innerHTML = '<div class="vzf-stat"><span>门槛 · threshold</span><b>\\(r_c=s/h=' + K + '\\)</b></div>' +
          '<div class="vzf-stat"><span>容量 · \\(h=1\\)，自然对数</span><b>\\(C/h=-\\ln(1-e^{-\\kappa})\\approx' + num(capacity(K), 3) + '\\)</b></div>' +
          '<div class="vzf-stat"><span>半高位置</span><b>\\(r=2\\kappa\\ \\Rightarrow\\ F_{\\mathrm{eff}}/h=\\tfrac12\\)</b></div>';
        rm(stats);
      }
      function draw() {
        var K = state.K;
        updateStats();
        read.innerHTML = '<b>\\(\\kappa=' + K + '\\)</b>　门槛 \\(r_c=s/h=' + K + '\\)：低于门槛，读取容量为 0；\\(r=2\\kappa=' + (2 * K) + '\\) 时回到半高；继续增大 \\(r\\)，\\(F_{\\mathrm{eff}}(r)/h\\) 趋近 1。容量 \\(C(h,s)/h=-\\ln(1-e^{-\\kappa})\\approx' + num(capacity(K), 3) + '\\)（自然对数；原回答写 \\(\\log\\)，配 \\(e\\) 的指数应读作 \\(\\ln\\)）。';
        rm(read);
        if (!state.ready) return;
        var P = pal(ctx), accent = P.accent || '#B0512A';
        var traces = Ks.map(function (k) {
          var c = curve(k), on = Math.abs(k - K) < 1e-9;
          return { x: c.x, y: c.y, type: 'scatter', mode: 'lines', name: 'κ = ' + k + (on ? '（当前）' : ''), line: { color: on ? accent : (P.muted || '#9a8f80'), width: on ? 2.8 : 1.3 }, opacity: on ? 1 : 0.38, hovertemplate: 'r = %{x:.2f}　F_eff/h = %{y:.3f}<extra>κ = ' + k + '</extra>' };
        });
        var layout = {
          height: 340, margin: { l: 52, r: 16, t: 34, b: 46 }, showlegend: true,
          legend: { orientation: 'h', x: 0, y: 1.15, xanchor: 'left', yanchor: 'bottom', font: { size: 10.5, color: P.muted || '#777' }, bgcolor: 'rgba(0,0,0,0)' },
          paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
          font: { family: 'Inter, "PingFang SC", "Noto Sans SC", sans-serif', size: 11, color: P.ink || '#222' },
          hovermode: 'x unified', hoverlabel: { bgcolor: P.surface || '#fff', bordercolor: P.border || '#ddd', font: { color: P.ink || '#222', size: 11, family: 'Inter, "PingFang SC", sans-serif' } },
          xaxis: { type: 'log', range: [-1, Math.log10(16)], title: { text: '辅助频率 r（对数轴）', font: { size: 11, color: P.muted || '#777' } }, tickvals: [0.1, 0.25, 0.5, 1, 2, 4, 8, 16], ticktext: ['0.1', '', '0.5', '1', '2', '4', '8', '16'], gridcolor: P.grid || '#e5ddd0', linecolor: P.border || '#ddd', tickfont: { size: 10, color: P.muted || '#777' }, zeroline: false },
          yaxis: { range: [0, 1.14], title: { text: '有效读取高度  F_eff(r)/h', font: { size: 11, color: P.muted || '#777' } }, tickvals: [0, 0.25, 0.5, 0.75, 1], gridcolor: P.grid || '#e5ddd0', linecolor: P.border || '#ddd', tickfont: { size: 10, color: P.muted || '#777' }, zeroline: false },
          shapes: [
            { type: 'rect', x0: 0.1, x1: K, y0: 0, y1: 1.02, xref: 'x', yref: 'y', fillcolor: alpha(accent, 0.06), line: { width: 0 } },
            { type: 'line', x0: K, x1: K, y0: 0, y1: 1.02, xref: 'x', yref: 'y', line: { color: accent, width: 1.3, dash: 'dot' } },
            { type: 'line', x0: 0.1, x1: 16, y0: 1, y1: 1, xref: 'x', yref: 'y', line: { color: P.border || '#ddd', width: 1, dash: 'dot' } }
          ],
          annotations: [{ x: (Math.log10(K) + 1) / (Math.log10(16) + 1), xref: 'paper', y: 1.055, yref: 'y', text: 'r_c = s/h = ' + K, showarrow: false, font: { size: 10.5, color: accent }, xanchor: 'left', yanchor: 'bottom', xshift: 4 }]
        };
        if (!plotBox._plot) { window.Plotly.newPlot(plotBox, traces, layout, { responsive: true, displayModeBar: false }); plotBox._plot = plotBox; }
        else { window.Plotly.react(plotBox, traces, layout, { responsive: true, displayModeBar: false }); }
      }
      waitFor(function () { return !!window.Plotly; }).then(function (ok) {
        if (!ok) { plotBox.innerHTML = '<div class="fig-error">Plotly 未加载</div>'; return; }
        state.ready = true; draw();
      });
    }
  };

  /* ====================================================================== *
   * zh-valuation — 小倍数点线图：p=2 与 p=3 下的赋值水位线 β
   * ====================================================================== */
  F['zh-valuation'] = {
    caption: '取 \\(Q(x,y)=1+8x+4y+16xy\\)，只看非常数项系数。左边 \\(p=2\\)：\\(v_2(8)=3,\\ v_2(4)=2,\\ v_2(16)=4\\)，水位线 \\(\\beta=2\\) 落在 \\(4y\\) 上；右边 \\(p=3\\)：三个系数都不被 3 整除，\\(\\beta=0\\)。据谢凝 12/15 回答的转述，在这一频率窗测量中，决定多项式读取增量的正是 \\(\\beta\\)，与最高次数、项数或完整代数形式无关。这是对预印本的转述，本页未独立核验；悬停任一条线看读数。',
    mount: function (el, ctx) {
      prep(el);
      var terms = [{ lab: '8x', v: { 2: 3, 3: 0 } }, { lab: '4y', v: { 2: 2, 3: 0 } }, { lab: '16xy', v: { 2: 4, 3: 0 } }];
      var wrap = document.createElement('div'); wrap.className = 'vzv';
      wrap.innerHTML = '<div class="vzv-head"><span class="vzv-q">\\(Q(x,y)=1+8x+4y+16xy\\)</span><span class="vzv-scope">非常数项系数 · 两把素数尺并排；红色虚线 = 水位线 β</span></div>' +
        '<div class="vzv-svgwrap"><svg class="vzv-svg" viewBox="0 0 390 184" role="img" aria-label="Q 的非常数项系数在 p=2 与 p=3 下的赋值点线图，水位线分别为 2 与 0"></svg></div>' +
        '<div class="vzv-read"></div>';
      el.appendChild(wrap);
      rm(wrap.querySelector('.vzv-q'));
      var svg = wrap.querySelector('.vzv-svg'), read = wrap.querySelector('.vzv-read');
      var panels = [{ p: 2, x0: 48, x1: 184 }, { p: 3, x0: 224, x1: 368 }];
      var BASELINE = 140, TOPV = 4, YT = 46; // y(4)=46
      function y(v) { return BASELINE - (v / TOPV) * (BASELINE - YT); }
      function xAt(panel, i) { return panel.x0 + (panel.x1 - panel.x0) * [0.22, 0.5, 0.78][i]; }
      var tips = {};
      var s = '';
      // grid & y ticks (left only)
      for (var v = 0; v <= 4; v++) {
        s += '<line x1="' + panels[0].x0 + '" y1="' + y(v) + '" x2="' + panels[1].x1 + '" y2="' + y(v) + '" class="vzv-grid' + (v === 0 ? ' is-base' : '') + '"/>';
        s += '<text x="' + (panels[0].x0 - 7) + '" y="' + (y(v) + 3.3) + '" text-anchor="end" class="vzv-tick">' + v + '</text>';
      }
      s += '<text x="2" y="18" class="vzv-axlab">v<sub>p</sub></text>';
      panels.forEach(function (pn, pi) {
        s += '<text x="' + pn.x0 + '" y="18" class="vzv-ptitle">p = ' + pn.p + '</text>';
        var vals = terms.map(function (t) { return t.v[pn.p]; });
        var beta = Math.min.apply(null, vals);
        if (beta > 0) s += '<rect x="' + pn.x0 + '" y="' + y(beta) + '" width="' + (pn.x1 - pn.x0) + '" height="' + (BASELINE - y(beta)) + '" class="vzv-band"/>';
        s += '<line x1="' + pn.x0 + '" y1="' + y(beta) + '" x2="' + pn.x1 + '" y2="' + y(beta) + '" class="vzv-water"/>';
        s += '<text x="' + pn.x1 + '" y="18" text-anchor="end" class="vzv-betalab">β = ' + beta + '</text>';
        terms.forEach(function (t, i) {
          var val = vals[i], isMin = val === beta, xx = xAt(pn, i);
          var tip = '<b>p = ' + pn.p + '，' + t.lab + '</b>　\\(v_{' + pn.p + '}(' + t.lab.replace(/[a-z]+/g, '') + ')=' + val + '\\)。' + (isMin ? '它就在水位线上：非常数项里的最小赋值，正是贡献 β 的一项。' : '它在水位线上方：不是最小赋值，不决定 β。');
          tips[pn.p + '-' + i] = tip;
          s += '<g class="vzv-stem' + (isMin ? ' is-min' : '') + '" data-k="' + pn.p + '-' + i + '">' +
            '<line x1="' + xx + '" y1="' + BASELINE + '" x2="' + xx + '" y2="' + y(val) + '"/>' +
            '<circle cx="' + xx + '" cy="' + y(val) + '" r="3.2"/>' +
            '<text x="' + xx + '" y="' + (y(val) - 9) + '" text-anchor="middle" class="vzv-val">' + val + '</text>' +
            '<text x="' + xx + '" y="' + (BASELINE + 15) + '" text-anchor="middle" class="vzv-term">' + t.lab + '</text></g>';
        });
      });
      svg.innerHTML = s;
      function summary() {
        read.innerHTML = '<b>p = 2：</b>\\(v_2(8)=3,\\ v_2(4)=2,\\ v_2(16)=4\\Rightarrow\\beta=2\\)，水位线落在 \\(4y\\)。最高次的 \\(16xy\\)（赋值 4）离水位线最远，不起决定作用。<br><b>p = 3：</b>三个系数都不被 3 整除，\\(v_3=0\\Rightarrow\\beta=0\\)。同一个多项式，换一把素数尺，水位线从 2 落到 0。<br><span class="vzv-small">公式（据回答）：\\(C_Q(F)=\\int_I\\int_0^\\infty\\bigl(F(\\mathbf n,r)-\\frac{\\beta}{r}\\bigr)_+\\,\\frac{dr}{r}\\,d\\omega(\\mathbf n)\\)。常数项 1 不参与 β；该结论属于预印本层。</span>';
        rm(read);
      }
      Array.prototype.forEach.call(svg.querySelectorAll('.vzv-stem'), function (g) {
        var k = g.getAttribute('data-k');
        function showTip() { read.innerHTML = tips[k]; rm(read); }
        g.addEventListener('pointerenter', showTip); g.addEventListener('click', showTip); g.addEventListener('focus', showTip);
      });
      svg.addEventListener('pointerleave', summary);
      summary();
    }
  };
})();
