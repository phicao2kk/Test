/* =========================================================
   UX-FX.JS - S-STORES
   - Nền: lưới + chùm aurora + sao (canvas)
   - Nút tròn góc trái dưới: đổi Sáng/Tối, chọn chế độ hiệu năng
   - Tự dừng toàn bộ hiệu ứng khi html[data-perf="low"]
   Cần nạp ux-boot.js trước (đã đặt trong <head>).
   ========================================================= */
(function () {
  'use strict';
  if (window.__uxFx) return; window.__uxFx = true;

  var P = window.UXPerf;
  if (!P) return;
  var doc = document, root = doc.documentElement;

  function el(tag, cls, html) {
    var e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }

  /* ---------- 1. LỚP NỀN ---------- */
  var bg = el('div', 'ux-bg'); bg.setAttribute('aria-hidden', 'true');
  bg.appendChild(el('span', 'ux-beam'));
  doc.body.insertBefore(bg, doc.body.firstChild);

  var canvas = el('canvas'); canvas.id = 'uxStarfield'; canvas.setAttribute('aria-hidden', 'true');
  doc.body.insertBefore(canvas, doc.body.firstChild);

  /* ---------- 2. STARFIELD (nhẹ, tự dừng khi máy yếu / tab ẩn) ---------- */
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0, stars = [], shoot = null, raf = 0, shootTimer = 0;

  function Star() { this.reset(true); }
  Star.prototype.reset = function (init) {
    this.x = Math.random() * W;
    this.y = init ? Math.random() * H : H + 2;
    this.r = Math.random() * 1.5 + 0.4;
    this.a = Math.random() * 0.7 + 0.3;
    this.v = Math.random() * 0.2 + 0.05;
    this.d = Math.random() > 0.5 ? 1 : -1;
    this.s = Math.random() * 0.02 + 0.006;
    this.h = Math.random() > 0.5;
  };

  function resize() {
    W = innerWidth; H = innerHeight;
    var dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.min(110, Math.max(40, Math.floor(W * H / 9000)));
    stars = []; for (var i = 0; i < n; i++) stars.push(new Star());
  }

  function frame() {
    raf = 0;
    if (P.low || doc.hidden) return;
    var dark = root.getAttribute('data-theme') === 'dark';
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      s.a += s.s * s.d;
      if (s.a > 1) { s.a = 1; s.d = -1; } else if (s.a < 0.18) { s.a = 0.18; s.d = 1; }
      s.y -= s.v; if (s.y < -2) s.reset(false);
      ctx.fillStyle = dark
        ? (s.h ? 'rgba(180,212,255,' + s.a + ')' : 'rgba(216,198,255,' + (s.a * 0.9) + ')')
        : (s.h ? 'rgba(106,87,242,' + (s.a * 0.45) + ')' : 'rgba(47,143,224,' + (s.a * 0.42) + ')');
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.2832); ctx.fill();
    }
    if (shoot) {
      var tx = shoot.x - Math.cos(shoot.an) * shoot.len, ty = shoot.y - Math.sin(shoot.an) * shoot.len;
      var g = ctx.createLinearGradient(shoot.x, shoot.y, tx, ty);
      g.addColorStop(0, dark ? 'rgba(255,255,255,' + shoot.o + ')' : 'rgba(106,87,242,' + (shoot.o * 0.9) + ')');
      g.addColorStop(1, 'rgba(56,189,248,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(tx, ty); ctx.stroke();
      shoot.x += Math.cos(shoot.an) * shoot.sp; shoot.y += Math.sin(shoot.an) * shoot.sp; shoot.o -= 0.016;
      if (shoot.o <= 0 || shoot.x > W + 60 || shoot.y > H + 60) shoot = null;
    }
    raf = requestAnimationFrame(frame);
  }

  function startFx() {
    if (P.low || doc.hidden || raf) return;
    if (!stars.length) resize();
    if (!shootTimer) shootTimer = setInterval(function () {
      if (!shoot && !P.low && !doc.hidden && Math.random() > 0.35) {
        shoot = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.35, len: Math.min(W * 0.25, 60 + Math.random() * 70), sp: 6.5 + Math.random() * 6, an: 0.785 + (Math.random() - 0.5) * 0.22, o: 1 };
      }
    }, 3500);
    raf = requestAnimationFrame(frame);
  }
  function stopFx() {
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (shootTimer) { clearInterval(shootTimer); shootTimer = 0; }
    shoot = null;
    ctx.clearRect(0, 0, W, H);
  }
  function syncFx() { if (P.low) stopFx(); else startFx(); }

  var rzT = 0;
  addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(function () { if (!P.low) resize(); }, 150); });
  doc.addEventListener('visibilitychange', syncFx);

  /* ---------- 3. NÚT ĐIỀU KHIỂN ---------- */
  var ICON_GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

  var fab = el('button', 'ux-fab', ICON_GEAR + '<span class="ux-dot"></span>');
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Giao diện & hiệu năng');
  fab.setAttribute('aria-expanded', 'false');

  var panel = el('div', 'ux-panel');
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Giao diện & hiệu năng');
  panel.innerHTML =
    '<h4>Giao diện</h4>' +
    '<div class="ux-seg" data-group="theme" style="margin-bottom:14px">' +
      '<button type="button" data-v="light">☀️ Sáng</button>' +
      '<button type="button" data-v="dark">🌙 Tối</button>' +
    '</div>' +
    '<h4>Hiệu ứng</h4>' +
    '<div class="ux-seg" data-group="perf">' +
      '<button type="button" data-v="auto">Tự động</button>' +
      '<button type="button" data-v="full">Đầy đủ</button>' +
      '<button type="button" data-v="lite">Tiết kiệm</button>' +
    '</div>' +
    '<p class="ux-note" id="uxPerfNote"></p>';

  var toast = el('div', 'ux-toast'); toast.setAttribute('role', 'status');

  doc.body.appendChild(fab); doc.body.appendChild(panel); doc.body.appendChild(toast);

  var note = panel.querySelector('#uxPerfNote');

  function refreshUI() {
    var th = P.theme, mode = P.mode, info = P.info;
    panel.querySelectorAll('[data-group="theme"] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === th)); });
    panel.querySelectorAll('[data-group="perf"] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === mode)); });
    var state = info.low ? 'Đang <b>giảm hiệu ứng</b>' : 'Đang <b>bật đầy đủ hiệu ứng</b>';
    var why = info.why ? ' (' + info.why + ')' : '';
    note.innerHTML = state + why + '.';
    fab.title = info.low ? 'Chế độ tiết kiệm đang bật' : 'Giao diện & hiệu năng';
  }

  function setOpen(v) {
    panel.classList.toggle('is-open', v);
    fab.setAttribute('aria-expanded', String(v));
    if (v) refreshUI();
  }
  fab.addEventListener('click', function (e) { e.stopPropagation(); setOpen(!panel.classList.contains('is-open')); });
  panel.addEventListener('click', function (e) {
    e.stopPropagation();
    var b = e.target.closest('button[data-v]'); if (!b) return;
    var g = b.parentNode.getAttribute('data-group');
    if (g === 'theme') P.setTheme(b.dataset.v);
    else P.setMode(b.dataset.v);
    refreshUI();
  });
  doc.addEventListener('click', function () { setOpen(false); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  var toastT = 0;
  function showToast(msg) {
    toast.textContent = msg; toast.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('is-show'); }, 4200);
  }

  /* ---------- 4. PHẢN ỨNG KHI HIỆU NĂNG / THEME ĐỔI ---------- */
  addEventListener('uxperfchange', function (e) {
    syncFx(); refreshUI();
    if (e.detail && e.detail.notify && e.detail.low && !panel.classList.contains('is-open')) {
      showToast('Máy hơi chậm nên đã tự giảm hiệu ứng. Bạn có thể đổi trong nút ⚙️.');
    }
  });
  addEventListener('uxthemechange', refreshUI);

  refreshUI();
  syncFx();
})();
