/*
  LANSend 主页脚本。三件事，彼此独立：

    1. 平台识别 —— 标记下载区里对应的平台与那一行，Linux 默认落到 CLI 视图
    2. 视图切换 —— 下载区的滑块在「桌面端 / CLI」之间切
    3. 复制命令 —— 怎么用和 CLI 视图里的复制按钮
    4. 场景动画 —— Hero 里 SVG 的数据包沿连线流动（桌面与手机两套连线）

  没有构建、没有依赖，改完刷新页面即可。整段包在 IIFE 里，不污染全局。
*/
(function () {
  'use strict';

  /* ---------- 下载区：桌面端 / CLI 视图切换 ---------- */
  var dlSwitch = document.querySelector('.dl-switch');
  var dlTabs = dlSwitch ? Array.prototype.slice.call(dlSwitch.querySelectorAll('.dl-tab')) : [];
  var dlViews = {};

  ['desktop', 'cli'].forEach(function (name) {
    var el = document.getElementById('dl-view-' + name);
    if (el) dlViews[name] = el;
  });

  function showView(name) {
    if (!dlSwitch || !dlViews[name]) return;
    dlSwitch.setAttribute('data-active', name);
    Object.keys(dlViews).forEach(function (key) {
      dlViews[key].hidden = key !== name;
    });
    dlTabs.forEach(function (tab) {
      var on = tab.getAttribute('data-view') === name;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.classList.toggle('is-on', on);
      tab.tabIndex = on ? 0 : -1;
    });
  }

  dlTabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      showView(tab.getAttribute('data-view'));
    });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var i = dlTabs.indexOf(tab);
      var step = e.key === 'ArrowRight' ? 1 : dlTabs.length - 1;
      var next = dlTabs[(i + step) % dlTabs.length];
      showView(next.getAttribute('data-view'));
      next.focus();
    });
  });

  /* ---------- 平台识别 ---------- */
  function detectOS() {
    var ua = navigator.userAgent || '';
    var plat = navigator.platform || '';
    var touchMac = plat === 'MacIntel' && navigator.maxTouchPoints > 1;

    if (/iPad|iPhone|iPod/.test(ua) || touchMac) return 'ios';
    if (/Android/i.test(ua)) return 'android';
    if (/Windows|Win64|Win32/i.test(ua) || /^Win/.test(plat)) return 'windows';
    if (/Mac/i.test(plat) || /Mac OS X/i.test(ua)) return 'macos';
    if (/Linux|X11|CrOS/i.test(plat) || /Linux/i.test(ua)) return 'linux';
    return 'other';
  }

  function detectArch() {
    if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) {
      return navigator.userAgentData.getHighEntropyValues(['architecture'])
        .then(function (data) {
          var arch = (data.architecture || '').toLowerCase();
          if (arch.indexOf('arm') !== -1) return 'arm64';
          if (arch.indexOf('x86') !== -1) return 'x86_64';
          return 'unknown';
        })
        .catch(function () { return 'unknown'; });
    }
    return Promise.resolve('unknown');
  }

  var os = detectOS();

  detectArch().then(function (arch) {
    /* 面板里要标记哪一组、哪一行 */
    var col = null;
    var rowSel = null;

    if (os === 'macos') {
      var macArch = arch === 'x86_64' ? 'x86_64' : 'arm64';
      col = document.querySelector('.dl-group[data-os="macos"]');
      rowSel = '.dl-line[data-os="macos"][data-arch="' + macArch + '"]';
    } else if (os === 'windows') {
      col = document.querySelector('.dl-group[data-os="windows"]');
      rowSel = '.dl-line[data-os="windows"][data-arch="x64"]';
    } else if (os === 'linux') {
      /* Linux 只有命令行版，直接落到 CLI 视图 */
      col = document.querySelector('.dl-group[data-os="linux"]');
      showView('cli');
    }

    if (col) col.classList.add('is-detected');
    if (rowSel) {
      var row = document.querySelector(rowSel);
      if (row) row.classList.add('is-detected');
    }
  });

  /* ---------- 复制启动命令 ---------- */
  var copyBtn = document.getElementById('copy-cmd');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var cmd = 'lansend -p 8080 -1234';
      function done(ok) {
        copyBtn.textContent = ok ? '已复制' : '复制失败';
        setTimeout(function () { copyBtn.textContent = '复制命令'; }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(cmd).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  }

  /* ---------- CLI 命令复制 ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.dl-copy'), function (btn) {
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var cmd = btn.closest('.dl-line-cmd');
      var code = cmd && cmd.querySelector('code');
      var text = code ? code.textContent.trim() : '';

      function done(ok) {
        btn.textContent = ok ? '已复制' : '复制失败';
        btn.classList.toggle('is-done', ok);
        setTimeout(function () {
          btn.textContent = label;
          btn.classList.remove('is-done');
        }, 1600);
      }

      if (!text) return done(false);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        done(false);
      }
    });
  });

  /* ---------- 场景数据包动画 ----------
     桌面和手机是两套连线，逻辑只有一份：每套描述自己的连线 id、方向和色号，
     隐藏的那一套（width 为 0）在每一帧里直接跳过，不做任何计算。 */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var NS = 'http://www.w3.org/2000/svg';
  var ACCENT = 'var(--site-accent)';
  var BLUE = 'var(--site-blue)';

  var scenes = [
    {
      layer: 'packet-layer',
      r: [3, 9],
      lanes: [
        { path: 'link-a', reverse: false, color: ACCENT, period: 3400, dur: 1500, offset: 600 },
        { path: 'link-a', reverse: true, color: BLUE, period: 4300, dur: 1700, offset: 2600 },
        { path: 'link-b', reverse: false, color: ACCENT, period: 3100, dur: 1300, offset: 1800 },
        { path: 'link-b', reverse: true, color: BLUE, period: 3900, dur: 1500, offset: 400 },
        { path: 'link-c', reverse: false, color: ACCENT, period: 3700, dur: 1600, offset: 1200 },
        { path: 'link-c', reverse: true, color: BLUE, period: 4500, dur: 1800, offset: 3000 }
      ]
    },
    {
      layer: 'packet-layer-mini',
      r: [3.2, 8.5],
      lanes: [
        { path: 'mlink-a', reverse: false, color: ACCENT, period: 3200, dur: 1500, offset: 500 },
        { path: 'mlink-a', reverse: true, color: BLUE, period: 4100, dur: 1600, offset: 2300 },
        { path: 'mlink-b', reverse: false, color: ACCENT, period: 3000, dur: 1300, offset: 1500 },
        { path: 'mlink-b', reverse: true, color: BLUE, period: 3600, dur: 1400, offset: 300 },
        { path: 'mlink-c', reverse: false, color: ACCENT, period: 3500, dur: 1500, offset: 2700 },
        { path: 'mlink-c', reverse: true, color: BLUE, period: 4400, dur: 1700, offset: 1100 }
      ]
    }
  ];

  function makeCircle(r, color, opacity) {
    var c = document.createElementNS(NS, 'circle');
    c.setAttribute('r', r);
    c.style.fill = color;
    c.style.opacity = opacity;
    return c;
  }

  var running = [];

  scenes.forEach(function (def) {
    var layer = document.getElementById(def.layer);
    if (!layer || !layer.ownerSVGElement) return;

    var lanes = def.lanes.map(function (lane) {
      var pathEl = document.getElementById(lane.path);
      if (!pathEl) return null;

      var g = document.createElementNS(NS, 'g');
      g.style.opacity = '0';
      g.appendChild(makeCircle(def.r[1], lane.color, 0.18));
      g.appendChild(makeCircle(def.r[0], lane.color, 0.95));
      layer.appendChild(g);

      return {
        pathEl: pathEl,
        len: 0,
        reverse: lane.reverse,
        period: lane.period,
        dur: lane.dur,
        offset: lane.offset,
        g: g
      };
    }).filter(Boolean);

    if (lanes.length) running.push({ svg: layer.ownerSVGElement, lanes: lanes });
  });

  if (running.length && !reduceMotion) {
    var start = null;

    var frame = function (now) {
      if (start === null) start = now;
      var t = now - start;

      for (var s = 0; s < running.length; s++) {
        var scene = running[s];
        /* 断点切换后两套图示只有一套在布局里，隐藏的那套不取长度 */
        var visible = scene.svg.getBoundingClientRect().width > 1;

        for (var i = 0; i < scene.lanes.length; i++) {
          var l = scene.lanes[i];
          if (!visible) continue;

          if (!l.len) {
            l.len = l.pathEl.getTotalLength();
            if (!l.len) continue;
          }

          var local = (t + l.offset) % l.period;
          if (local > l.dur) {
            l.g.style.opacity = '0';
            continue;
          }

          var k = local / l.dur;
          var ease = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          var dist = l.reverse ? l.len * (1 - ease) : l.len * ease;
          var pt = l.pathEl.getPointAtLength(dist);
          l.g.setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ' ' + pt.y.toFixed(1) + ')');

          var fade = Math.min(1, k / 0.12, (1 - k) / 0.12);
          l.g.style.opacity = String(Math.max(0, fade) * 0.95);
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
})();
