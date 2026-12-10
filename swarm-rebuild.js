/* =========================================================
   SWARM-REBUILD.JS - S-STORES
   Hiệu ứng mở màn "Swarm Rebuild": 5-7 con trỏ chuột bay lắp ráp giao diện
   Chạy sau ux-boot.js (đã có UXPerf), trước ux-fx.js
   ========================================================= */
(function () {
  'use strict';

  // ── 1. KIỂM TRA ĐIỀU KIỆN CHẠY ──────────────────────────
  var PERF = window.UXPerf;
  var rmQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  var reducedMotion = !!(rmQ && rmQ.matches);
  var isLowPerf = PERF && PERF.low;
  var shouldReduce = isLowPerf || reducedMotion;

  // Chỉ chạy 1 lần mỗi phiên (sessionStorage)
  var STORAGE_KEY = 'sr_seen_v1';
  if (sessionStorage.getItem(STORAGE_KEY)) return;
  sessionStorage.setItem(STORAGE_KEY, '1');

  // ── 2. CẤU HÌNH ────────────────────────────────────────
  var DURATION_NORMAL = 2200;  // ms
  var DURATION_FAST   = 600;   // ms khi low perf / reduced motion
  var DURATION = shouldReduce ? DURATION_FAST : DURATION_NORMAL;

  var CURSOR_COUNT = shouldReduce ? 3 : 6; // giảm số lượng con trỏ khi yếu
  var CURSOR_SIZE = 28; // px
  var CURSOR_COLOR = '#a855f7'; // tím #a855f7
  var CURSOR_STROKE = '#ffffff';
  var CURSOR_GLOW = 'rgba(168, 85, 247, 0.6)';

  // Các "khối" giao diện sẽ được lắp ráp (selector -> label)
  var TARGETS = [
    { sel: 'nav',                    label: 'Header / Nav' },
    { sel: '.flex-1.items-center',   label: 'Hero Section' },
    { sel: '#how-it-works .grid',    label: 'Feature Cards' },
    { sel: 'a[data-ux-slide]',       label: 'CTA Button' },
    { sel: 'footer',                 label: 'Footer' }
  ];

  // ── 3. SVG CON TRỎ ─────────────────────────────────────
  var CURSOR_SVG = `
    <svg width="${CURSOR_SIZE}" height="${CURSOR_SIZE}" viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <filter id="cursorGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="${CURSOR_COLOR}" flood-opacity="0.5"/>
        </filter>
      </defs>
      <path
        d="M5.5 3.21 4.79 4 10.59 9.8 4.79 15.6 5.5 16.4 11.3 10.6z"
        fill="${CURSOR_COLOR}"
        stroke="${CURSOR_STROKE}"
        stroke-width="1.2"
        filter="url(#cursorGlow)"
      />
    </svg>
  `.trim();

  // ── 4. TẠO OVERLAY CONTAINER ───────────────────────────
  var overlay = document.createElement('div');
  overlay.id = 'swarmRebuildOverlay';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 9999;
    background: #0b0f19;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    pointer-events: none; /* cho chuột bay xuyên qua */
    transition: opacity 400ms ease, visibility 400ms ease;
  `;

  // Badge trung tâm
  var badge = document.createElement('div');
  badge.className = 'sr-badge';
  badge.style.cssText = `
    display: flex; flex-direction: column; align-items: center; gap: 10px;
    pointer-events: none;
    transform: scale(0.9); opacity: 0;
    transition: transform 300ms cubic-bezier(.2,.8,.2,1), opacity 300ms ease;
  `;
  badge.innerHTML = `
    <div class="sr-cursor-icon" style="width:56px;height:56px;display:flex;align-items:center;justify-content:center;">
      ${CURSOR_SVG.replace('width="28" height="28"', 'width="40" height="40"')}
    </div>
    <div class="sr-title" style="
      font-family:'Outfit',sans-serif;
      font-weight:800; font-size:clamp(18px,3vw,28px);
      letter-spacing:.08em; text-transform:uppercase;
      background: linear-gradient(135deg,#fff 0%,#c4b5fd 50%,#a855f7 100%);
      -webkit-background-clip:text; background-clip:text; color:transparent;
      filter: drop-shadow(0 0 12px rgba(168,85,247,.4));
    ">Swarm Rebuild</div>
    <div class="sr-progress" style="width:220px;height:4px;background:#1f2937;border-radius:2px;overflow:hidden;">
      <div class="sr-bar" style="width:0%;height:100%;background:linear-gradient(90deg,#a855f7,#ec4899);border-radius:2px;transition:width 100ms linear;"></div>
    </div>
    <div class="sr-status" style="font-size:12px;color:#6b7280;font-weight:500;min-height:16px;text-align:center;">Khởi tạo…</div>
  `;

  // Nút Skip
  var skipBtn = document.createElement('button');
  skipBtn.type = 'button';
  skipBtn.className = 'sr-skip';
  skipBtn.textContent = 'Bỏ qua';
  skipBtn.setAttribute('aria-label', 'Bỏ qua hiệu ứng mở màn');
  skipBtn.style.cssText = `
    position: absolute; top: 16px; right: 16px; z-index: 10000;
    padding: 8px 14px; border-radius: 10px;
    background: rgba(31,41,55,.8); backdrop-filter: blur(8px);
    border: 1px solid #374151; color: #d1d5db;
    font: 500 13px 'Outfit',sans-serif; cursor: pointer;
    opacity: 0; transform: translateY(-8px);
    transition: opacity 200ms, transform 200ms, background 150ms, color 150ms;
    pointer-events: auto; /* cho phép click */
  `;
  skipBtn.onmouseenter = () => { skipBtn.style.background = '#1f2937'; skipBtn.style.color = '#fff'; };
  skipBtn.onmouseleave = () => { skipBtn.style.background = 'rgba(31,41,55,.8)'; skipBtn.style.color = '#d1d5db'; };
  skipBtn.onclick = finish;

  overlay.appendChild(badge);
  overlay.appendChild(skipBtn);
  document.body.insertBefore(overlay, document.body.firstChild);

  // ── 5. TẠO CÁC CON TRỎ BAY ─────────────────────────────
  var cursors = [];
  var targetsEl = [];
  var targetRects = [];

  // Lấy element thực của các target
  TARGETS.forEach(function (t) {
    var el = document.querySelector(t.sel);
    if (el) {
      targetsEl.push({ el: el, label: t.label });
    }
  });

  // Tạo cursor elements
  for (var i = 0; i < CURSOR_COUNT; i++) {
    var cur = document.createElement('div');
    cur.className = 'sr-cursor';
    cur.innerHTML = CURSOR_SVG;
    cur.style.cssText = `
      position: fixed; left: 0; top: 0; z-index: 9998;
      pointer-events: none; will-change: transform, opacity;
      transform: translate(-50%, -50%) scale(0);
      opacity: 0;
      transition: transform 120ms cubic-bezier(.2,.8,.2,1), opacity 120ms;
      filter: drop-shadow(0 0 6px ${CURSOR_GLOW});
    `;
    document.body.appendChild(cur);
    cursors.push({ el: cur, x: 0, y: 0, targetIdx: -1, phase: 'idle', delay: 0 });
  }

  // ── 6. HÀM TIỆN ÍCH ────────────────────────────────────
  function getRandomEdgePos() {
    var side = Math.floor(Math.random() * 4);
    var w = window.innerWidth, h = window.innerHeight;
    var margin = 60;
    switch (side) {
      case 0: return { x: Math.random() * w, y: -margin };           // top
      case 1: return { x: w + margin, y: Math.random() * h };        // right
      case 2: return { x: Math.random() * w, y: h + margin };        // bottom
      default: return { x: -margin, y: Math.random() * h };          // left
    }
  }

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOutCubic(t) { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; }

  function updateProgress(pct) {
    var bar = badge.querySelector('.sr-bar');
    var status = badge.querySelector('.sr-status');
    if (bar) bar.style.width = pct + '%';
    if (status) {
      var labels = ['Khởi tạo…', 'Lắp ráp Header…', 'Xây Hero…', 'Gắn Cards…', 'Hoàn thiện CTA…', 'Finalize…'];
      var idx = Math.min(Math.floor(pct / 100 * (labels.length - 1)), labels.length - 1);
      status.textContent = labels[idx];
    }
  }

  // ── 7. ANIMATION LOOP ──────────────────────────────────
  var startTime = performance.now();
  var rafId = 0;
  var finished = false;

  function assignTargets() {
    // Phân bổ target cho từng cursor (mỗi target ít nhất 1 cursor)
    targetsEl.forEach(function (t, idx) {
      var rect = t.el.getBoundingClientRect();
      targetRects.push({ rect: rect, label: t.label, el: t.el, hit: false });
    });

    cursors.forEach(function (c, i) {
      var targetIdx = i % targetRects.length;
      c.targetIdx = targetIdx;
      c.phase = 'flyIn';
      var startPos = getRandomEdgePos();
      c.x = startPos.x; c.y = startPos.y;
      c.delay = (i * 80) + (shouldReduce ? 0 : Math.random() * 120); // stagger
    });
  }

  function animate(now) {
    if (finished) return;
    var elapsed = now - startTime;
    var progress = Math.min(elapsed / DURATION, 1);

    // Update progress bar
    updateProgress(progress * 100);

    // Phase 1: badge hiện ra (0-15%)
    if (progress < 0.15) {
      var p = progress / 0.15;
      badge.style.transform = 'scale(' + (0.9 + 0.1 * easeOutCubic(p)) + ')';
      badge.style.opacity = easeOutCubic(p);
      skipBtn.style.opacity = easeOutCubic(p);
      skipBtn.style.transform = 'translateY(0)';
    }

    // Phase 2: cursors bay (15-85%)
    if (progress >= 0.15 && progress <= 0.85) {
      var localP = (progress - 0.15) / 0.7;

      cursors.forEach(function (c) {
        var target = targetRects[c.targetIdx];
        if (!target) return;

        var targetCenterX = target.rect.left + target.rect.width / 2;
        var targetCenterY = target.rect.top + target.rect.height / 2;

        // Delay stagger
        if (now - startTime < c.delay) return;

        var flightP = Math.min((now - startTime - c.delay) / (DURATION * 0.6), 1);
        var eased = easeInOutCubic(flightP);

        // Bay từ vị trí bắt đầu đến target
        c.x = c.x + (targetCenterX - c.x) * eased;
        c.y = c.y + (targetCenterY - c.y) * eased;

        // Scale up khi xuất hiện, scale down khi chạm target
        var scale = flightP < 0.3 ? flightP / 0.3 : (flightP > 0.85 ? 1 - (flightP - 0.85) / 0.15 : 1);
        var opacity = flightP < 0.2 ? flightP / 0.2 : (flightP > 0.9 ? 1 - (flightP - 0.9) / 0.1 : 1);

        c.el.style.transform = 'translate(' + (c.x - CURSOR_SIZE/2) + 'px, ' + (c.y - CURSOR_SIZE/2) + 'px) scale(' + scale + ')';
        c.el.style.opacity = opacity;

        // Khi chạm target -> tạo hiệu ứng "sáng viền" cho khối đó
        if (flightP >= 0.95 && !target.hit) {
          target.hit = true;
          flashTarget(target.el);
        }
      });
    }

    // Phase 3: Fade out (85-100%)
    if (progress > 0.85) {
      var p = (progress - 0.85) / 0.15;
      var fade = 1 - easeOutCubic(p);
      badge.style.opacity = fade;
      badge.style.transform = 'scale(' + (1 + 0.05 * p) + ')';
      cursors.forEach(function (c) { c.el.style.opacity = fade * parseFloat(c.el.style.opacity || 1); });
      skipBtn.style.opacity = fade;
    }

    if (progress >= 1) {
      finish();
      return;
    }
    rafId = requestAnimationFrame(animate);
  }

  function flashTarget(el) {
    // Tạo viền sáng chớp trên element thật
    var flash = document.createElement('div');
    flash.style.cssText = `
      position: fixed; pointer-events: none; z-index: 9997;
      left: ${el.getBoundingClientRect().left - 2}px;
      top: ${el.getBoundingClientRect().top - 2}px;
      width: ${el.getBoundingClientRect().width + 4}px;
      height: ${el.getBoundingClientRect().height + 4}px;
      border: 2px solid ${CURSOR_COLOR};
      border-radius: 12px;
      box-shadow: 0 0 16px ${CURSOR_GLOW}, inset 0 0 16px ${CURSOR_GLOW};
      opacity: 0; transform: scale(1.02);
      animation: srFlash 400ms ease-out forwards;
    `;
    // Inject keyframes nếu chưa có
    if (!document.getElementById('srFlashStyle')) {
      var style = document.createElement('style');
      style.id = 'srFlashStyle';
      style.textContent = `
        @keyframes srFlash {
          0% { opacity: 0; transform: scale(1.02); }
          30% { opacity: 1; transform: scale(1); }
          100% { opacity: 0; transform: scale(0.98); }
        }
      `;
      document.head.appendChild(style);
    }
    document.body.appendChild(flash);
    setTimeout(() => flash.remove(), 400);
  }

  function finish() {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(rafId);

    // Fade out overlay
    overlay.style.opacity = '0';
    overlay.style.pointerEvents = 'none';
    cursors.forEach(function (c) { c.el.style.opacity = '0'; });
    skipBtn.style.opacity = '0';

    setTimeout(function () {
      overlay.remove();
      cursors.forEach(function (c) { c.el.remove(); });
    }, 400);
  }

  // ── 8. KHỞI CHẠY ───────────────────────────────────────
  // Đợi DOM ready để query selector các target
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    assignTargets();
    // Nếu không tìm thấy target nào, bỏ qua
    if (targetRects.length === 0) { finish(); return; }
    rafId = requestAnimationFrame(animate);
  }

  // ── 9. EXPOSE ĐỂ DEBUG ─────────────────────────────────
  window.SwarmRebuild = {
    reset: function () { sessionStorage.removeItem(STORAGE_KEY); location.reload(); },
    skip: finish
  };
})();