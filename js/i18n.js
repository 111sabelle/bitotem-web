/**
 * BITOTEM — i18n (EN / ZH)
 * Usage:
 *   Static elements  → data-i18n="key"          (sets textContent)
 *   HTML elements    → data-i18n-html="key"      (sets innerHTML)
 *   In JS            → I18N.t('key')
 *   Switch language  → I18N.apply('zh') / I18N.apply('en')
 */
(function () {

  /* ─────────────────────────────────────────────
     Translation tables
  ───────────────────────────────────────────── */
  var LANGS = {

    en: {
      /* Nav */
      'nav.about':      'About',
      'nav.system':     'System',
      'nav.totems':     'Bitotem',
      'nav.exhibition': 'Exhibition',
      'nav.artist':     'Artist',
      'nav.collect':    'Collect',
      'nav.invite':     'Invite',
      'nav.catalog':    'Align',
      'nav.all':        'All Bitotem',
      'nav.signin':     'Sign In',
      'nav.prev':       '← Prev',
      'nav.next':       'Next →',

      /* Hero */
      'hero.subtitle':  'A Finite-State Totemic System',
      'hero.tagline':   '10,000 States<br>Mapping Infinite Volatility',
      'hero.btn.enter': 'Enter the System',
      'hero.btn.view':  'View Bitotem',

      /* About */
      'about.tag':     'About',
      'about.heading': 'The Bitotem System',
      'about.p1':      '<strong>Bitotem is a finite symbolic system designed to absorb infinite events.</strong><br><br>The project maps market volatility, time compression, and collective decision-making into a set of 10,000 totemic states.',
      'about.p2':      'Each Bitotem is a <strong>4×4 grid</strong> — a minimal structure capable of representing balance, conflict, and equilibrium.<br><br>Black and white states represent: risk, energy, life and death, yin and yang.',
      'about.p3':      'Rather than generating randomness, Bitotem <strong>freezes historical uncertainty</strong>.<br><br>Time becomes structure.<br>Markets become symbols.',

      /* System */
      'system.tag':     'The Logic',
      'system.heading': 'Why 16?',
      'system.desc':    'The Foundation of a Binary Universe',
      'system.p1':      'The first complete binary universe. Sixteen is the smallest number of states capable of encoding meaning through pure opposition.',
      'system.p2':      'Four bits yield 16 states — the atomic unit of digital computation. Every number, every color, every decision begins here.',
      'system.p3':      'Hexadecimal — the language of computers. Base-16 is how machines encode the world. Bitotem speaks this language natively.',
      'system.p4':      'The minimal structure capable of equilibrium. Within 16 cells, opposites coexist, balance, and collapse into symbol.',

      /* Exhibition */
      'exh.tag': 'Exhibitions',

      /* Artist */
      'artist.tag':  'Artist',
      'artist.sub':  'Beijing · Los Angeles · Silicon Valley',
      'artist.bio1': 'Bohan Sun is a computational artist working between Beijing, Los Angeles, and Silicon Valley.',
      'artist.bio2': 'His practice exists at the intersection of silicon-based aesthetics, generative systems, and visual finance — developing symbolic languages that translate market behavior into structured visual form.',
      'artist.bio3': 'Through Bitotem, Sun investigates how finite structures can absorb infinite complexity, creating a new form of digital ritual that freezes historical uncertainty into permanent symbol.',
      'artist.tag1': 'Silicon-Based Aesthetics',
      'artist.tag2': 'Generative Systems',
      'artist.tag3': 'Visual Finance',
      'artist.tag4': 'Computational Art',

      /* Collect */
      'collect.tag':       'Acquire',
      'collect.heading':   'Bitotem Genesis Set',
      'collect.sub':       'Limited Edition · Hardware + Software',
      'collect.fmt.label': 'Format',
      'collect.fmt.value': 'Hardware Sculpture',
      'collect.sys.label': 'System',
      'collect.sys.value': 'Generative System',
      'collect.acc.label': 'Access',
      'collect.acc.value': 'Membership',
      'collect.contact':   'Contact for Collectors',

      /* Footer */
      'footer.partners': 'Partners & Collaborators',
      'footer.tagline':  'A Finite-State Totemic System',

      /* Totem page */
      'totem.views':       'Views',
      'totem.portfolio':   'Portfolio',
      'totem.sort.date':   'Date',
      'totem.sort.views':  'Views',
      'totem.composite':   'Composite Photo',
      'totem.breath':      'Breathing Rate',

      /* Totems grid filter & exhibition filter */
      'filter.sort':       'Sort',
      'filter.id':         'No.',
      'filter.epoch':      'Epoch',
      'filter.energy':     'Energy',
      'filter.views':      'Views',
      'filter.date':       'Date',
      'filter.coeff':      'Index',
      'meta.energy':       'Energy Balance',
      'meta.pattern':      'State Pattern',
      'meta.epoch':        'Epoch',
      'meta.collector':    'Collector',
      'meta.location':     'Location',
      'meta.creator':      'Creator',

      /* Events page */
      'events.back':   '← Back',
      'events.tag':    'Event',
      'events.works':  'Works in Exhibition',
      'events.photos': 'Exhibition Photos',

      /* Exhibition event types */
      'exh.type.upcoming':   'Upcoming',
      'exh.type.solo':       'Solo Exhibition',
      'exh.type.group':      'Group Exhibition',
      'exh.type.auction':    'Auction',
      'exh.type.conference': 'Conference',
      'exh.type.lecture':    'Lecture',
    },

    zh: {
      /* Nav */
      'nav.about':      '关于',
      'nav.system':     '系统',
      'nav.totems':     '作品',
      'nav.exhibition': '展览',
      'nav.artist':     '艺术家',
      'nav.collect':    '收藏',
      'nav.invite':     '邀请函',
      'nav.catalog':    '对齐',
      'nav.all':        '全部作品',
      'nav.signin':     '登录',
      'nav.prev':       '← 上一件',
      'nav.next':       '下一件 →',

      /* Hero */
      'hero.subtitle':  '有限态图腾系统',
      'hero.tagline':   '10,000 种状态<br>映射无限波动',
      'hero.btn.enter': '进入系统',
      'hero.btn.view':  '浏览作品',

      /* About */
      'about.tag':     '关于',
      'about.heading': 'Bitotem 系统',
      'about.p1':      '<strong>Bitotem 是一个有限符号系统，设计用于吸收无限事件。</strong><br><br>该项目将市场波动、时间压缩和集体决策映射为一套 10,000 种图腾状态。',
      'about.p2':      '每个 Bitotem 是一个 <strong>4×4 网格</strong>——能够表达平衡、冲突与均衡的最小结构。<br><br>黑白状态代表：风险、能量、生与死、阴与阳。',
      'about.p3':      'Bitotem 并非产生随机性，而是<strong>冻结历史的不确定性</strong>。<br><br>时间化为结构。<br>市场化为符号。',

      /* System */
      'system.tag':     '逻辑',
      'system.heading': '为何是 16？',
      'system.desc':    '二进制宇宙的基础',
      'system.p1':      '第一个完整的二进制宇宙。十六是能够通过纯粹对立编码意义的最小状态数。',
      'system.p2':      '四位二进制产生 16 种状态——数字计算的原子单位。每个数字、每种颜色、每个决策都从这里开始。',
      'system.p3':      '十六进制——计算机的语言。Base-16 是机器编码世界的方式。Bitotem 原生使用这种语言。',
      'system.p4':      '能够实现平衡的最小结构。在 16 个格子中，对立共存、平衡，最终凝结为符号。',

      /* Exhibition */
      'exh.tag': '展览',

      /* Artist */
      'artist.tag':  '艺术家',
      'artist.sub':  '北京 · 洛杉矶 · 硅谷',
      'artist.bio1': '孙博涵是一位往来于北京、洛杉矶和硅谷之间的计算艺术家。',
      'artist.bio2': '他的实践处于硅基美学、生成系统与视觉金融的交叉地带——构建将市场行为转化为结构性视觉形式的符号语言。',
      'artist.bio3': '通过 Bitotem，孙博涵探究有限结构如何吸收无限复杂性，创造出一种将历史不确定性冻结为永久符号的新型数字仪式。',
      'artist.tag1': '硅基美学',
      'artist.tag2': '生成系统',
      'artist.tag3': '视觉金融',
      'artist.tag4': '计算艺术',

      /* Collect */
      'collect.tag':       '收藏',
      'collect.heading':   'Bitotem 创世套装',
      'collect.sub':       '限量版 · 硬件 + 软件',
      'collect.fmt.label': '形式',
      'collect.fmt.value': '硬件雕塑',
      'collect.sys.label': '系统',
      'collect.sys.value': '生成系统',
      'collect.acc.label': '权限',
      'collect.acc.value': '会员资格',
      'collect.contact':   '藏家联系',

      /* Footer */
      'footer.partners': '合作伙伴',
      'footer.tagline':  '有限态图腾系统',

      /* Totem page */
      'totem.views':      '浏览',
      'totem.portfolio':  '作品集',
      'totem.sort.date':  '时间',
      'totem.sort.views': '访问量',
      'totem.composite':  '与作品合影',
      'totem.breath':     '呼吸频率',

      /* Totems grid filter & exhibition filter */
      'filter.sort':      '排序',
      'filter.id':        '序号',
      'filter.epoch':     '纪元',
      'filter.energy':    '能量',
      'filter.views':     '浏览',
      'filter.date':      '时间',
      'filter.coeff':     '系数',
      'meta.energy':      '能量平衡',
      'meta.pattern':     '状态图案',
      'meta.epoch':       '纪元',
      'meta.collector':   '藏家',
      'meta.location':    '地点',
      'meta.creator':     '创作者',

      /* Events page */
      'events.back':   '← 返回',
      'events.tag':    '关联事件',
      'events.works':  '展出作品',
      'events.photos': '现场影像',

      /* Exhibition event types */
      'exh.type.upcoming':   '即将举行',
      'exh.type.solo':       '个展',
      'exh.type.group':      '群展',
      'exh.type.auction':    '拍卖',
      'exh.type.conference': '会议',
      'exh.type.lecture':    '讲座',
    }
  };

  /* ─────────────────────────────────────────────
     Public API
  ───────────────────────────────────────────── */
  var current = localStorage.getItem('bitotem-lang') || 'en';

  window.I18N = {

    t: function (key) {
      var table = LANGS[current] || LANGS.en;
      return table[key] !== undefined ? table[key] : (LANGS.en[key] || key);
    },

    current: function () { return current; },

    apply: function (lang) {
      if (!LANGS[lang]) return;
      current = lang;
      localStorage.setItem('bitotem-lang', lang);

      /* Static text nodes */
      document.querySelectorAll('[data-i18n]').forEach(function (el) {
        var key = el.getAttribute('data-i18n');
        var val = window.I18N.t(key);
        if (val !== key) el.textContent = val;
      });

      /* HTML nodes */
      document.querySelectorAll('[data-i18n-html]').forEach(function (el) {
        var key = el.getAttribute('data-i18n-html');
        var val = window.I18N.t(key);
        if (val !== key) el.innerHTML = val;
      });

      /* Switcher button states */
      document.querySelectorAll('.lang-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.lang === lang);
      });

      /* Notify other scripts that language changed */
      document.dispatchEvent(new CustomEvent('langchange', { detail: lang }));
    },

    init: function () {
      document.querySelectorAll('.lang-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          window.I18N.apply(btn.dataset.lang);
        });
      });
      window.I18N.apply(current);
    }
  };

  /* Auto-init after DOM is ready */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.I18N.init);
  } else {
    window.I18N.init();
  }

})();
