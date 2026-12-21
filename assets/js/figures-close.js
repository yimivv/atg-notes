/* ==========================================================================
   figures-close.js — 句读：知乎原话的逐句解析
   Keys: zh-close-outside（四段） · zh-close-beyond（三段）
   原话节选：数学式重排，删节用 … 或方括号；句读标记与三层注解为编者所加。
   ========================================================================== */
(function () {
  'use strict';
  var F = (window.ATG = window.ATG || {}).figures || (window.ATG.figures = {});

  function rm(n) { if (window.ATG && window.ATG.renderMath) window.ATG.renderMath(n); }
  function prep(el) { el.innerHTML = ''; el.classList.add('zh-viz'); if (el.closest) { var f = el.closest('figure'); if (f) f.classList.add('viz-figure'); } }

  function makeClose(key, docs, caption) {
    F[key] = {
      caption: caption,
      mount: function (el, ctx) {
        prep(el);
        var state = { d: 0 };
        var wrap = document.createElement('div'); wrap.className = 'jdr';
        wrap.innerHTML = '<div class="jdr-top"><div class="jdr-tabs" role="tablist" aria-label="选择原话段"></div><span class="jdr-src"></span></div>' +
          '<div class="jdr-grid"><div class="jdr-left"><div class="jdr-legend"><span class="jdr-legend-k">原话节选</span><span>点选任意一句；方括号内为删节或说明。</span></div>' +
          '<blockquote class="jdr-quote" cite="#outside"></blockquote><div class="jdr-hint">↓ 白话与句读在下方</div><div class="jdr-docfoot"></div></div>' +
          '<aside class="jdr-panel" aria-live="polite"><div class="jdr-phead"><span class="jdr-pnum"></span><span class="jdr-pmv"></span></div>' +
          '<div class="jdr-porig"></div>' +
          '<div class="jdr-blk"><div class="jdr-k">白话</div><p class="jdr-g"></p></div>' +
          '<div class="jdr-blk"><div class="jdr-k">这一句在做什么</div><p class="jdr-a"></p></div>' +
          '<div class="jdr-blk is-warn"><div class="jdr-k">读的时候留神</div><p class="jdr-w"></p></div></aside></div>';
        el.appendChild(wrap);
        var tabsEl = wrap.querySelector('.jdr-tabs'), src = wrap.querySelector('.jdr-src'), quote = wrap.querySelector('.jdr-quote'), foot = wrap.querySelector('.jdr-docfoot');
        var panel = wrap.querySelector('.jdr-panel'), pnum = wrap.querySelector('.jdr-pnum'), pmv = wrap.querySelector('.jdr-pmv'), porig = wrap.querySelector('.jdr-porig');
        var pg = wrap.querySelector('.jdr-g'), pa = wrap.querySelector('.jdr-a'), pw = wrap.querySelector('.jdr-w');
        var tabBtns = [];

        function select(i) {
          var d = docs[state.d], s = d.sentences[i]; if (!s) return;
          Array.prototype.forEach.call(quote.querySelectorAll('.jdr-s'), function (b) { b.classList.toggle('is-on', Number(b.dataset.i) === i); b.setAttribute('aria-pressed', Number(b.dataset.i) === i ? 'true' : 'false'); });
          Array.prototype.forEach.call(quote.querySelectorAll('.jdr-disp'), function (x) { x.classList.toggle('is-on', Number(x.dataset.i) === i); });
          pnum.textContent = '句 ' + (i + 1) + ' / ' + d.sentences.length;
          pmv.textContent = s.mv;
          porig.innerHTML = s.t + (s.after ? ' ' + s.after : '');
          pg.innerHTML = s.g; pa.innerHTML = s.a; pw.innerHTML = s.w;
          rm(panel);
        }
        function renderDoc() {
          var d = docs[state.d];
          tabBtns.forEach(function (b, k) { var on = k === state.d; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
          src.textContent = d.src;
          quote.innerHTML = '';
          d.sentences.forEach(function (s, i) {
            var b = document.createElement('span'); b.className = 'jdr-s'; b.dataset.i = String(i); b.setAttribute('role', 'button'); b.setAttribute('tabindex', '0'); b.setAttribute('aria-pressed', 'false');
            b.innerHTML = '<sup class="jdr-sn">' + (i + 1) + '</sup><span class="jdr-st">' + s.t + '</span>';
            b.addEventListener('pointerenter', function () { select(i); });
            b.addEventListener('click', function () { select(i); });
            b.addEventListener('focus', function () { select(i); });
            b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(i); } });
            quote.appendChild(b);
            if (s.after) {
              var sp = document.createElement('span'); sp.className = 'jdr-disp'; sp.dataset.i = String(i); sp.innerHTML = s.after;
              sp.addEventListener('click', function () { select(i); });
              quote.appendChild(sp);
            }
            quote.appendChild(document.createTextNode(' '));
          });
          foot.innerHTML = '<a href="' + d.url + '" target="_blank" rel="noopener">原回答 ↗</a><span> · 节选；句读为编者所加，原话只删不改，数学式与标点略作排版。</span>';
          rm(quote);
          select(0);
        }
        docs.forEach(function (d, i) {
          var b = document.createElement('button'); b.type = 'button'; b.className = 'jdr-tab'; b.textContent = d.tab; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', 'false');
          b.addEventListener('click', function () { state.d = i; renderDoc(); });
          tabsEl.appendChild(b); tabBtns.push(b);
        });
        renderDoc();
      }
    };
  }

  var QURL = 'https://www.zhihu.com/question/2117207494288339550/answer/2117588503144015404';
  var LURL = 'https://www.zhihu.com/question/2118306697513014895/answer/2118325378049753563';
  var FURL = 'https://www.zhihu.com/question/2116265796653545099/answer/2118312361400587892';
  var RURL = 'https://www.zhihu.com/question/2116220119554716772/answer/2116230893740233590';
  var ZURL = 'https://www.zhihu.com/question/2116220119554716772/answer/2116334664956891832';

  var OUT = [
    { tab: '01 谱点存在吗', src: '谢凝 · 2026-12-19 · 原话节选', url: QURL, sentences: [
      { t: '到这里，似乎确实可以认为 OpenAI 所研究的数学结构早已存在。', mv: '先让步', g: '读到这里，你有理由先接受对方的说法：那些结构早就在旧理论里了。', a: '先把对方论据摆到最强。“似乎确实可以”留了半步，没有把话说死。', w: '“结构早已存在”说的是形式上的亲缘，还没回答几何度量是否也存在。' },
      { t: '不过，仔细观察一下最后这个公式，就会发现一个容易被忽略的问题。', mv: '转折', g: '可是盯住上一条把谱点编进级数的公式，会发现一个常被跳过的前提。', a: '把注意力从“两套语言很像”拉到“这个公式凭什么写得出来”。', w: '“容易忽略”提示漏洞在前提里，不在代数变形里。' },
      { t: '我们首先需要知道这些谱点是什么，才能将它们编码进大 Witt 环。', mv: '指前提', g: '得先知道谱点 \\(F_n\\) 是什么，才谈得上把它们塞进指数里求和；否则公式只是空壳。', a: '指出逻辑次序：先有对象，才好编码。', w: '这一句把“词典”问题换成了“存在性”问题。' },
      { t: '那么，满足我们所需要的几何性质的谱点究竟是否存在？', mv: '设问', g: '真正的难题是：有没有一套谱点，同时满足前文那些乘法、加法与单调性规则？', a: '把核心问题正面提出来；“所需要的”指前面那组公理。', w: '问的是存在性；唯一不唯一、能不能构造，还没轮到。' },
      { t: '这个问题远比看起来复杂。', mv: '下判断', g: '难处不在做代数变形，在“同时满足所有要求”。', a: '先给结论，下一段马上拿两个矩阵做反例。', w: '这是作者的评价，后面有反例支撑；反例本身不推翻整个 Witt 理论。' }
    ] },
    { tab: '02 秩看不见 m', src: '谢凝 · 2026-12-21 · 原话节选', url: LURL, sentences: [
      { t: '以矩阵为例，考虑 \\(A=\\begin{pmatrix}1&amp;0\\\\0&amp;p^m\\end{pmatrix}\\)，在有理数域上，它的秩为 2，而在模 \\(p\\) 意义下，它的秩降为 1。', mv: '举例', g: '同一个 \\(A\\)，换个数系看：在有理数上秩 2，模 \\(p\\) 下秩 1。', a: '用最小例子把“算术环境改变测量结果”说具体。', w: '比较的是同一个矩阵在两个世界里的秩，不是两个矩阵。' },
      { t: '但这里存在一个问题，无论 \\(m=1\\)，还是 \\(m=10000\\)，矩阵的秩都发生了完全相同的变化。', mv: '并置', g: '\\(p\\) 的幂从 1 长到 10000，秩都只是从 2 掉到 1，变化量完全一样。', a: '把“掉秩”这个粗现象与“掉多深”的差别摆在一起。', w: '秩只记录“零不零”，丢掉了变化的幅度。' },
      { t: '仅仅依靠秩，我们无法区分这两种算术性质差异巨大的情况。', mv: '否定判断', g: '\\(m\\) 是 \\(p\\)-adic 深度，秩对它完全失明。', a: '宣布老刻度不够用，为下一句的新测量做动机。', w: '这是“秩不够细”的论证，不能读成“秩没有用”。' },
      { t: '算术张量几何试图建立更加精细的测量方式，并将其推广至任意阶张量。', mv: '转目标', g: '目标：给张量造更细的尺，而且不止管矩阵。', a: '从反例转向研究纲领。', w: '“试图”是目标陈述，尚未说已经做成。' }
    ] },
    { tab: '03 奖该发给谁', src: '谢凝 · 2026-12-21 · 原话节选', url: FURL, sentences: [
      { t: '难道不是会面临一个自设立以来从未遇到过的尴尬局面吗？', mv: '反诘', g: '反过来问：先别数谁得奖，想想评奖制度会不会先卡住。', a: '用反问把“谁拿奖”换成“奖该发给谁”。', w: '“自设立以来从未有过”是修辞强调；制度尴尬是作者的预言。' },
      { t: '一项完全有资格获得菲尔兹奖的数学成果出现了，却找不到一个合适的获奖人。', mv: '解释', g: '成果够格，领奖人却缺位。', a: '解释上一句的“尴尬”具体指什么。', w: '“完全有资格”有前提：这些结果得先经过数学共同体检验。' },
      { t: '各位，下一次的菲尔茨奖必然已经和 AI 时代数学家如何分配荣誉和贡献联系了起来，这个问题如果不解决，那么，就不要谈什么菲尔茨奖的席位了。', mv: '转制度', g: '不先解决 AI 时代的功劳分配，谈“锁定一席”没有意义。', a: '把话题从成果水平拉到荣誉制度。', w: '“必然”“不要谈”是强语气，属于评论；后文才给出章程条文。原文此处写“菲尔茨”，通译“菲尔兹”。' }
    ] },
    { tab: '04 等号与偏序', src: '酱紫君 · 2026-12-15 · 原话节选', url: ZURL, sentences: [
      { t: 'Strassen 理论的地位还在不断攀升，我觉得现在差不多已经比肩 Galois 理论了。', mv: '抛判断', g: '作者先给评价：Strassen 的理论地位正在上升，已经差不多能和 Galois 理论并列。', a: '先抛一个高调判断，作为整篇对照的总纲。', w: '“我觉得”“差不多”是主观限定；这属于评论，尚未成为学界通行定位。' },
      { t: 'Galois 体系以 \\(=\\) 或 \\(\\cong\\) 为核心，统治可逆的对称世界，是当今数学界的支柱之一。', mv: '给定位', g: 'Galois 那套工具处理“可逆变换”：两个对象能否在等价/同构意义下看成一样。', a: '用核心符号给一个理论定位；“可逆、对称”是关键词。', w: '“统治”“支柱”是文学化说法；Galois 理论之外，数论还有许多别的支柱。' },
      { t: '而 Strassen 体系以 \\(\\preceq\\) 为核心，统治不可逆的偏序世界，看得出来，这同样是一个支柱级成果。', mv: '对仗', g: 'Strassen 那套看单向转化：能不能在允许的操作下把 \\(T\\) 变成 \\(S\\)，以及哪些量只降不升。', a: '用“等号 / 偏序”“可逆 / 不可逆”把两套语言对起来。', w: '“看得出来”像论证，读起来仍是断言；要坐实“比肩”，得靠后续定理与时间。' },
      { t: '有趣的是两者都被束之高阁几十年，无人问津，且作者本人都没意识到体系内蕴含着的强大潜力。', mv: '补轶事', g: '两个体系都被搁置过几十年，连提出者本人当时也没看出全部潜力。', a: '用历史轶事加强“冷门理论后来翻身”的叙事。', w: '“都没意识到”是强断言；轶事有感染力，不能拿来证明今天的定位。' }
    ] }
  ];

  var BEY = [
    { tab: '05 没有频率的频谱', src: '谢凝 · 2026-12-15 · 原话节选', url: RURL, sentences: [
      { t: '接下来才是这篇论文中我认为最有创造性的部分。', mv: '转场', g: '作者把评价押在这一段：前面是回顾，这里才是他认为最新鲜的部分。', a: '给读者发信号：接下来要讲“为什么会想到这么做”。', w: '“我认为”是主观评价；创造性要由同行和时间检验。' },
      { t: '一个整数或者多项式明明没有振动频率，为什么能够对它进行频谱分析？', mv: '设问', g: '整数、多项式又不是琴弦，哪来的频率可分析？', a: '制造反差，逼读者想：这里的“频率”一定换了含义。', w: '频率是借来的数学参数，不是物理振动；别按声波去理解。' },
      { t: '假设有一个未知变量 \\(x\\)，我们不直接记录它，而是记录它的各阶幂：\\(1,\\ ux,\\ u^2x^2,\\ u^3x^3,\\ \\cdots\\)。', mv: '换记录', g: '不去记 \\(x\\) 本身，去记 \\(1, ux, u^2x^2,\\dots\\)：每升一阶，系数多乘一个 \\(u\\)。', a: '把“一个未知量”换成一列不同阶次的记录操作。', w: '关键全在 \\(u\\)：没有赋值 \\(s\\)，这串幂只是普通多项式。' },
      { t: '其中，\\(u\\) 是一个具有正赋值的系数：\\(\\operatorname{val}(u)=s\\gt0\\)。', mv: '定义权', g: '\\(u\\) 带正赋值 \\(s\\)：例如 2-adic 世界取 \\(u=2\\)，\\(s=1\\)。', a: '给 \\(u\\) 一个算术身份，后面才有“阶次越高、权重越小”。', w: '\\(s\\) 是赋值的大小；它和物理里的频率还没有直接关系，要到后面的公式才登场。' },
      { t: '例如，在 2 进世界中取 \\(u=2\\)，各阶幂对应的系数权重依次为 \\(1,\\ \\frac12,\\ \\frac14,\\ \\frac18,\\ \\cdots\\)。', mv: '举数值', g: '2-adic 里权重是 \\(1,\\frac12,\\frac14,\\frac18,\\dots\\)：每升一阶，贡献被压掉一半。', a: '把抽象赋值落成看得见的权重序列。', w: '取 2 只是示例；一般 \\(u\\) 的赋值是 \\(s\\)，抑制比例是 \\(e^{-s/h}\\)。' },
      { t: '随着阶次增加，权重受到越来越强的抑制。', mv: '收束', g: '阶次越高，被压得越狠；高阶贡献可以忽略到指定精度。', a: '为下一句的“容量公式”准备直观：可数的通道，带指数权重。', w: '“越来越强”需要量化，下一段才给出求和公式。' }
    ] },
    { tab: '06 容量与配分函数', src: '谢凝 · 2026-12-15 · 原话节选', url: RURL, sentences: [
      { t: '现在，可以将这些不同阶次的记录操作理解为不同的信息通道。', mv: '换视角', g: '把不同阶次当成不同的信息通道；视角从“一个变量的幂”转到“一列通道”。', a: '从代数对象切换到信息通道，方便谈容量。', w: '这一步是建模选择，不是定理；选择是否好用要看后面的推导。' },
      { t: '如果原始变量与读取位置之间的几何距离为 \\(h\\)，根据张量泛函的直和规则，相应的容量公式为 \\(C(h,s)=h\\log\\sum_{j=0}^{\\infty}e^{-js/h}=-h\\log\\left(1-e^{-s/h}\\right)\\)。', mv: '给公式', g: '若几何距离是 \\(h\\)，每阶的贡献是 \\(e^{-js/h}\\)，全部相加再乘 \\(h\\)，就得到容量公式。', a: '把上一段的权重序列写成一个求和，并给出封闭形式。', w: '原文写 \\(\\log\\)；因为配的是 \\(e\\) 的指数，这里按自然对数 \\(\\ln\\) 读；换底只差常数因子。' },
      { t: '学过统计物理的人看到这里，应该会觉得相当熟悉。', mv: '提示类比', g: '懂统计物理的读者看到这里会眼熟。', a: '作者提醒：下面要做一个跨学科的对照。', w: '“眼熟”是启发，不是证明；相同的级数形式不等于物理机制相同。' },
      { t: '量子谐振子的能级为（略去零点能）：\\(E_n=n\\hbar\\omega\\)，其配分函数为 \\(Z=\\sum_{n=0}^{\\infty}e^{-\\beta n\\hbar\\omega}=\\frac{1}{1-e^{-\\beta\\hbar\\omega}}\\)，两者具有完全相同的级数结构。', mv: '摆对照', g: '谐振子的配分函数也是同一个几何级数：把 \\(\\beta\\hbar\\omega\\) 换成 \\(s/h\\)，两串求和逐项对应。', a: '把数学结构并排，让读者看到“同型”。', w: '对应的是形式：量子数 \\(n\\) 对阶次 \\(j\\)，能量间隔对赋值尺度；物理意义不随公式一起搬过来。' },
      { t: '两种理论遇到了相同的数学结构：允许任意非负整数阶次的贡献，同时对高阶贡献施加指数抑制。', mv: '抽共同点', g: '共同的机制：允许所有非负整数阶，同时对高阶做指数抑制。', a: '把类比收成一句机制说明，而不只是“看起来像”。', w: '“相同数学结构”只是结构同型；要变成定理，还得证测度与极限存在。' },
      { t: '论文进一步利用角度可加性、Mellin 变换和傅里叶分析，将上述信息容量分解到一个连续的辅助频率空间中，并构造了所谓的玻色测度（Bose measure）。', mv: '报步骤', g: '后面用角度可加性、Mellin 变换、傅里叶分析，把离散求和化成连续频率上的测度（玻色测度）。', a: '交代技术路线：从离散阶次走到连续频率空间。', w: '回答只报了工具名与结果；具体构造、正交归一与收敛条件，要回原稿逐条核对。' }
    ] },
    { tab: '07 最小赋值说了算', src: '谢凝 · 2026-12-15 · 原话节选', url: RURL, sentences: [
      { t: '例如，\\(Q(x,y)=1+8x+4y+16xy\\)，从 2 进赋值来看，它的非常数项系数具有不同的整除深度：\\(v_2(8)=3,\\ v_2(4)=2,\\ v_2(16)=4\\)，其中最小值为 2。', mv: '举实例', g: '2-adic 下三个非常数系数分别被 \\(2^3,2^2,2^4\\) 整除；最小的是 \\(4y\\) 的 2。', a: '把“最小赋值”算成具体数字，并让读者看到谁在最低处。', w: '常数项 \\(1\\) 的赋值为 0，这里按原文只看非常数项；若把它算进去，\\(\\beta\\) 永远是 0。' },
      { t: '论文证明，在规定的重标度极限和独立输入条件下，多项式在频率窗口中的读取增量具有如下形式：', after: '\\[ C_Q(F)=\\int_I\\int_0^\\infty\\Bigl(F(\\mathbf n,r)-\\frac{\\beta}{r}\\Bigr)_+\\,\\frac{dr}{r}\\,d\\omega(\\mathbf n). \\]', mv: '给条件', g: '论文证明：在“规定的重标度极限 + 独立输入”两个条件下，频率窗里的读取增量等于下面这个积分。', a: '先立条件，再给公式；两个条件都是公式的一部分。', w: '“规定的”“独立输入”具体是什么，回答没展开；抽掉条件，这句话就会变成过强的标题。' },
      { t: '这里的 \\(\\beta\\) 是多项式非常数项系数的最小重标度赋值。', mv: '定义 β', g: '公式里的 \\(\\beta\\)，是多项式非常数项系数的最小重标度赋值；例子里 \\(\\beta=2\\)。', a: '把公式里的新符号落回例子，给读者一个可核对的锚点。', w: '“重标度赋值”与普通 \\(v_p\\) 在这个例子里数值一致；一般定义要查原稿。' },
      { t: '而在这种特定的测量体系中，决定读取增量的并不是多项式的最高次数、项数或完整的代数形式，而是这个最小赋值。', mv: '反直觉结论', g: '在这个特定测量体系里，读取增量由最小赋值决定；最高次数、项数、完整形式都不起决定作用。', a: '把反直觉处直接点破，并立刻用“特定的测量体系”收窄范围。', w: '限定语不能丢；这句话只在那个频率窗测量里成立，不能推广成“多项式只由最小赋值决定”。' },
      { t: '复杂的离散算术关系，由此获得了一种连续的谱描述，可以借助阈值、积分、几何区域以及全局高度不等式加以研究。', mv: '拔高意义', g: '离散的算术关系因此多了一种连续的谱描述，可以用阈值、积分、几何区域、高度不等式来研究。', a: '从例子上升到方法论：为什么要造这个频率空间。', w: '这是作者对意义的概括；“获得谱描述”是纲领，具体能走多远，要看后续定理与独立验证。' }
    ] }
  ];

  makeClose('zh-close-outside', OUT,
    '四段知乎原话的句读：分别是“蒸馏说”里“谱点是否存在”的转折、“秩看不见 \\(p\\)-adic 深度”的例子、菲尔兹奖的功劳链反问，以及“Galois 的等号 / Strassen 的偏序”。点选任意一句：左边高亮原句，右边给三层——白话、这句话在论证里做什么、读时要留的限定。句读为编者所加；原话只删不改，数学式与标点略作排版；引文里的“菲尔茨”是原文用字。');
  makeClose('zh-close-beyond', BEY,
    '三段原话的句读：没有振动频率的东西怎么做频谱、容量公式为什么与谐振子配分函数同型、以及多项式读数为什么由最小赋值决定。重点看每句的“留神”一栏：限定条件（重标度极限、独立输入、特定测量体系）与物理类比的身份。原话节选，数学式重排；转述所依据的预印本本页未独立核验。');
})();
