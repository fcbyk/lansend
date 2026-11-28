/*
  LANSend 主页脚本。三件事，彼此独立：

    1. 平台识别 —— 把 Hero 的下载按钮指向对应架构的安装包，并高亮下载区那一行
    2. 复制命令 —— 工作原理里的「复制命令」按钮
    3. 场景动画 —— Hero 右侧 SVG 里的数据包沿连线流动

  没有构建、没有依赖，改完刷新页面即可。整段包在 IIFE 里，不污染全局。
*/
(function () {
  'use strict';

  var BASE = 'https://github.com/fcbyk/lansend/releases/latest/download/';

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
    var mobile = os === 'ios' || os === 'android';
    var row = null;
    var heroHref = '#download';
    var heroLabel = '查看下载方式';
    var heroMeta = 'LANSend 运行在电脑上';
    var detectText = '';

    if (os === 'macos') {
      var macArch = arch === 'x86_64' ? 'x86_64' : 'arm64';
      var macName = macArch === 'x86_64' ? 'Intel' : 'Apple Silicon';
      row = document.querySelector('.dl-row[data-os="macos"][data-arch="' + macArch + '"][data-kind="desktop"]');
      heroHref = BASE + 'lansend-desktop-darwin-' + macArch + '.zip';
      heroLabel = '下载 macOS 版';
      heroMeta = '桌面端 · ' + macName;
      detectText = '检测到 <b>macOS · ' + macName + '</b>。' +
        (arch === 'unknown' ? '无法确定芯片型号，默认按 Apple Silicon 推荐；Intel 机型可在下方选择。' : '已为你标出对应的下载项。');
    } else if (os === 'windows') {
      row = document.querySelector('.dl-row[data-os="windows"][data-arch="x64"][data-kind="desktop"]');
      heroHref = BASE + 'lansend-desktop-windows-x64.zip';
      heroLabel = '下载 Windows 版';
      heroMeta = '桌面端 · x64';
      detectText = '检测到 <b>Windows · x64</b>。已为你标出对应的下载项。';
    } else if (os === 'linux') {
      var linArch = arch === 'arm64' ? 'arm64' : 'x86_64';
      row = document.querySelector('.dl-row[data-os="linux"][data-arch="' + linArch + '"][data-kind="cli"]');
      heroHref = BASE + 'lansend-linux-' + linArch + '.tar.gz';
      heroLabel = '下载 Linux 版';
      heroMeta = '命令行 · ' + (linArch === 'arm64' ? 'ARM64' : 'x86_64');
      detectText = '检测到 <b>Linux · ' + (linArch === 'arm64' ? 'ARM64' : 'x86_64') + '</b>。' +
        (arch === 'unknown' ? '无法确定架构，已按 x86_64 推荐；ARM64 机型可在下方选择。' : 'Linux 目前只提供命令行版。');
    } else if (mobile) {
      detectText = '你正在手机上浏览。<b>LANSend 运行在电脑上</b>，请用电脑打开本页下载；手机和平板可以在浏览器里直接使用它。';
    } else {
      detectText = '未能识别你的系统，请在下方选择对应的平台。';
    }

    /* Hero 按钮 */
    var hero = document.getElementById('hero-download');
    if (hero) {
      hero.href = heroHref;
      if (mobile || os === 'other') {
        hero.removeAttribute('target');
        hero.removeAttribute('rel');
      }
      document.getElementById('hero-download-label').textContent = heroLabel;
      document.getElementById('hero-download-meta').textContent = heroMeta;
    }
    var heroDetect = document.getElementById('hero-detect');
    if (heroDetect) heroDetect.innerHTML = detectText;

    /* 下载区提示 */
    var detectEl = document.getElementById('detect-text');
    if (detectEl) detectEl.innerHTML = detectText;

    /* 高亮推荐下载项 */
    if (row) {
      row.classList.add('pick');
      var card = row.closest('.dl-card');
      if (card) card.classList.add('is-detected');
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

  /* ---------- 场景数据包动画 ---------- */
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var layer = document.getElementById('packet-layer');

  if (layer && !reduceMotion) {
    var NS = 'http://www.w3.org/2000/svg';

    function makeCircle(r, color, opacity) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('r', r);
      c.style.fill = color;
      c.style.opacity = opacity;
      return c;
    }

    var laneDefs = [
      { path: 'link-a', reverse: false, color: 'var(--site-accent)', period: 3400, dur: 1500, offset: 600 },
      { path: 'link-a', reverse: true, color: 'var(--site-blue)', period: 4300, dur: 1700, offset: 2600 },
      { path: 'link-b', reverse: false, color: 'var(--site-accent)', period: 3100, dur: 1300, offset: 1800 },
      { path: 'link-b', reverse: true, color: 'var(--site-blue)', period: 3900, dur: 1500, offset: 400 },
      { path: 'link-c', reverse: false, color: 'var(--site-accent)', period: 3700, dur: 1600, offset: 1200 },
      { path: 'link-c', reverse: true, color: 'var(--site-blue)', period: 4500, dur: 1800, offset: 3000 }
    ];

    var lanes = laneDefs.map(function (def) {
      var pathEl = document.getElementById(def.path);
      if (!pathEl) return null;

      var g = document.createElementNS(NS, 'g');
      g.style.opacity = '0';
      g.appendChild(makeCircle(9, def.color, 0.18));
      g.appendChild(makeCircle(3, def.color, 0.95));
      layer.appendChild(g);

      return {
        pathEl: pathEl,
        len: pathEl.getTotalLength(),
        reverse: def.reverse,
        period: def.period,
        dur: def.dur,
        offset: def.offset,
        g: g
      };
    }).filter(Boolean);

    var start = null;
    function frame(now) {
      if (start === null) start = now;
      var t = now - start;

      for (var i = 0; i < lanes.length; i++) {
        var l = lanes[i];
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
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
})();
