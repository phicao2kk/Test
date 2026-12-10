/* =========================================================
   UX-FX.JS - S-STORES
   - Nền: lưới + chùm aurora + sao (canvas)
   - Công tắc Dark/Light bầu trời ngày-đêm (#447) + bảng hiệu năng
   - Nút kéo trượt xác nhận (#462) cho các nút bấm lớn, chính
   - Ô upload kéo thả hiện đại (#032) với tiến trình file
   - Tự dừng toàn bộ hiệu ứng nặng khi html[data-perf="low"]
   ========================================================= */
(function () {
  'use strict';
  if (window.__uxFx) return; window.__uxFx = true;

  var P = window.UXPerf;
  if (!P) return;
  var doc = document, root = doc.documentElement;
  var rmQ = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
  /* Giảm chuyển động của máy chỉ có tác dụng ở chế độ Tiết kiệm; chọn Đầy đủ thì bỏ qua. */
  function rm() { return !!(rmQ && rmQ.matches && P.low); }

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

  /* ---------- 3. CÔNG TẮC DARK / LIGHT BẦU TRỜI (#447) + DOCK ĐIỀU KHIỂN ---------- */
  function buildThemeSwitch() {
    var btn = el('button', 'u447-b');
    btn.type = 'button';
    btn.setAttribute('role', 'switch');
    btn.setAttribute('aria-label', 'Chuyển chế độ Sáng / Tối');
    btn.setAttribute('aria-checked', String(P.theme === 'dark'));
    btn.innerHTML =
      '<span class="u447-sky"></span>' +
      '<span class="u447-ngt"></span>' +
      '<svg class="u447-sr" viewBox="0 0 90 58" aria-hidden="true">' +
        '<path d="M14 9Q14 14 19 14Q14 14 14 19Q14 14 9 14Q14 14 14 9Z"/>' +
        '<path d="M42 6Q42 10 46 10Q42 10 42 14Q42 10 38 10Q42 10 42 6Z"/>' +
        '<path d="M28 31Q28 35 32 35Q28 35 28 39Q28 35 24 35Q28 35 28 31Z"/>' +
        '<path d="M60 23Q60 26 63 26Q60 26 60 29Q60 26 57 26Q60 26 60 23Z"/>' +
        '<circle cx="7" cy="31" r="1.3"/><circle cx="50" cy="42" r="1.1"/><circle cx="68" cy="10" r="1.3"/>' +
        '<circle cx="36" cy="51" r="1"/><circle cx="76" cy="38" r="1"/>' +
      '</svg>' +
      '<span class="u447-halo"><i></i><i></i><i></i></span>' +
      '<svg class="u447-cl" viewBox="0 0 136 68" aria-hidden="true">' +
        '<g fill="#CFE7FF"><circle cx="34" cy="46" r="18"/><circle cx="58" cy="36" r="20"/><circle cx="86" cy="40" r="18"/><circle cx="110" cy="28" r="21"/><circle cx="132" cy="40" r="18"/></g>' +
        '<g fill="#FFFFFF"><circle cx="22" cy="60" r="16"/><circle cx="46" cy="52" r="18"/><circle cx="74" cy="56" r="18"/><circle cx="98" cy="46" r="19"/><circle cx="124" cy="54" r="19"/></g>' +
      '</svg>' +
      '<span class="u447-th"><svg viewBox="0 0 62 62" aria-hidden="true"><circle cx="22" cy="24" r="6.5"/><circle cx="40" cy="38" r="8"/><circle cx="39" cy="18" r="3.6"/></svg></span>';

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var next = P.theme === 'dark' ? 'light' : 'dark';
      P.setTheme(next);
    });
    return btn;
  }

  var ICON_GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';

  var fab = el('button', 'ux-fab', ICON_GEAR + '<span class="ux-dot"></span>');
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Giao diện & hiệu năng');
  fab.setAttribute('aria-expanded', 'false');

  var panel = el('div', 'ux-panel');
  panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Giao diện & hiệu năng');
  panel.innerHTML =
    '<h4><span>Giao diện</span><span class="ux-theme-badge" id="uxThemeLabel"></span></h4>' +
    '<div class="u447-panel-slot" id="uxPanelSwitchSlot"></div>' +
    '<h4>Hiệu ứng</h4>' +
    '<div class="ux-seg" data-group="perf">' +
      '<button type="button" data-v="auto">Tự động</button>' +
      '<button type="button" data-v="full">Đầy đủ</button>' +
      '<button type="button" data-v="lite">Tiết kiệm</button>' +
    '</div>' +
    '<p class="ux-note" id="uxPerfNote"></p>';

  var panelSwitch = buildThemeSwitch();
  panel.querySelector('#uxPanelSwitchSlot').appendChild(panelSwitch);

  var toast = el('div', 'ux-toast'); toast.setAttribute('role', 'status');

  doc.body.appendChild(fab); doc.body.appendChild(panel); doc.body.appendChild(toast);

  var note = panel.querySelector('#uxPerfNote');
  var themeLabel = panel.querySelector('#uxThemeLabel');

  function refreshUI() {
    var th = P.theme, mode = P.mode, info = P.info;
    var isDark = th === 'dark';
    panelSwitch.setAttribute('aria-checked', String(isDark));
    if (themeLabel) themeLabel.textContent = isDark ? '🌙 Chế độ Tối' : '☀️ Chế độ Sáng';

    panel.querySelectorAll('[data-group="perf"] button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === mode)); });
    var state = info.low ? 'Đang <b>giảm hiệu ứng</b>' : 'Đang <b>bật đầy đủ hiệu ứng</b>';
    var why = info.why ? ' (' + info.why + ')' : '';
    note.innerHTML = state + why + '.' + (mode === 'auto' ? ' Máy sẽ tự nhận dạng để chọn mức phù hợp.' : ' Đã lưu lựa chọn của bạn, lần sau vào web vẫn giữ.');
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
    P.setMode(b.dataset.v);
    refreshUI();
  });
  doc.addEventListener('click', function () { setOpen(false); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });

  var toastT = 0;
  function showToast(msg) {
    toast.textContent = msg; toast.classList.add('is-show');
    clearTimeout(toastT); toastT = setTimeout(function () { toast.classList.remove('is-show'); }, 4200);
  }

  /* ---------- 4. NÚT KÉO TRƯỢT XÁC NHẬN (#462) ---------- */
  function createSliderForElement(srcEl) {
    if (!srcEl || srcEl.dataset.uxSlideInit === '1') return;
    srcEl.dataset.uxSlideInit = '1';

    var labelText = srcEl.getAttribute('data-ux-slide') || srcEl.textContent.trim() || 'Kéo để xác nhận';
    var doneText  = srcEl.getAttribute('data-ux-slide-done') || 'Hoàn tất!';
    var theme     = srcEl.getAttribute('data-ux-slide-theme') || 'purple';
    var isHero    = srcEl.classList.contains('btn-pulse');

    var wrap = el('div', 'u462-wrap' + (isHero ? ' u462-hero' : ''));
    wrap.setAttribute('data-theme', theme);
    if (srcEl.classList.contains('flex-1')) wrap.style.flex = '1';
    if (srcEl.classList.contains('mt-4')) wrap.style.marginTop = '1rem';
    if (srcEl.classList.contains('mt-5')) wrap.style.marginTop = '1.25rem';

    wrap.innerHTML =
      '<div class="u462-tr">' +
        '<i class="u462-fill"></i>' +
        '<span class="u462-lb u462-sh" aria-hidden="true"></span>' +
        '<span class="u462-lb u462-ok" aria-hidden="true"></span>' +
        '<div class="u462-th" role="slider" tabindex="0" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">' +
          '<svg class="u462-ar" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/><path d="m4 7 5 5-5 5" transform="translate(-1 0)"/></svg>' +
          '<svg class="u462-ck" viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.5 4.5 8.5-9.5"/></svg>' +
        '</div>' +
        '<i class="u462-ring"></i>' +
      '</div>' +
      '<p class="u462-live" role="status"></p>';

    var sh = wrap.querySelector('.u462-sh');
    var ok = wrap.querySelector('.u462-ok');
    var tr = wrap.querySelector('.u462-tr');
    var th = wrap.querySelector('.u462-th');
    var live = wrap.querySelector('.u462-live');

    sh.textContent = labelText;
    ok.textContent = doneText;
    th.setAttribute('aria-label', labelText);

    // Ẩn nút gốc nhưng giữ nguyên trong DOM để các hàm JS hiện tại vẫn gọi/cập nhật được
    srcEl.style.display = 'none';
    srcEl.parentNode.insertBefore(wrap, srcEl.nextSibling);

    var TH = 48, PAD = 4;
    var x = 0, v = 0, target = 0, rafId = 0, drag = null, done = false, tBack = 0, tIdle = 0;

    function getMax() {
      var w = tr.clientWidth || tr.getBoundingClientRect().width || 280;
      return Math.max(110, w - TH - PAD * 2);
    }

    function paint(xr) {
      var MAX = getMax();
      var px = Math.max(0, Math.min(MAX, xr));
      var q = Math.min(0.16, Math.max(0, -xr) / 36);
      var p = px / MAX;
      wrap.style.setProperty('--u462-x', px.toFixed(2) + 'px');
      wrap.style.setProperty('--u462-p', p.toFixed(3));
      th.style.setProperty('--u462-qx', (1 - q).toFixed(3));
      th.style.setProperty('--u462-qy', (1 + q * 0.5).toFixed(3));
      th.setAttribute('aria-valuenow', String(Math.round(p * 100)));
    }

    function frameStep() {
      rafId = 0;
      if (!wrap.isConnected) return;
      var MAX = getMax();
      for (var i = 0; i < 4; i++) {
        var a = 260 * (target - x) - 15 * v;
        v += a / 240;
        x += v / 240;
      }
      paint(x);
      if (target >= MAX && !drag && !done && x >= MAX - 1) { finish(); return; }
      if (Math.abs(target - x) < 0.05 && Math.abs(v) < 0.05) { x = target; v = 0; paint(x); onRest(); return; }
      rafId = requestAnimationFrame(frameStep);
    }

    function go(t) {
      target = t;
      if (rm() || P.low) { x = t; v = 0; paint(x); onRest(); return; }
      if (!rafId) rafId = requestAnimationFrame(frameStep);
    }

    function onRest() {
      if (target >= getMax() && !done && !drag) finish();
    }

    function finish() {
      done = true;
      cancelAnimationFrame(rafId); rafId = 0;
      wrap.classList.remove('is-run');
      wrap.classList.add('is-done');
      var doneW = Math.min(192, tr.clientWidth || 192);
      x = Math.max(0, doneW - TH - PAD * 2);
      paint(x);
      th.setAttribute('aria-valuetext', 'done');
      live.textContent = doneText;

      // Thực thi hành động của nút gốc
      if (srcEl.tagName === 'A' && srcEl.getAttribute('href')) {
        setTimeout(function () { window.location.href = srcEl.getAttribute('href'); }, rm() ? 60 : 380);
      } else {
        try { srcEl.click(); } catch (err) { console.error(err); }
      }

      clearTimeout(tBack);
      tBack = setTimeout(reset, rm() ? 1200 : 1900);
    }

    function reset() {
      if (!wrap.isConnected) return;
      done = false;
      wrap.classList.remove('is-done');
      wrap.classList.add('is-back');
      x = 0; v = 0; target = 0;
      paint(0);
      th.removeAttribute('aria-valuetext');
      live.textContent = '';
      setTimeout(function () { if (wrap.isConnected) wrap.classList.remove('is-back'); }, rm() ? 0 : 700);
    }

    th.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || done) return;
      e.preventDefault();
      var r = wrap.getBoundingClientRect();
      drag = { x0: e.clientX, b: x, k: (wrap.offsetWidth || r.width) / (r.width || 1), lx: e.clientX, lt: performance.now(), vel: 0 };
      cancelAnimationFrame(rafId); rafId = 0; v = 0;
      wrap.classList.add('is-run');
      clearTimeout(tIdle);
      try { th.setPointerCapture(e.pointerId); } catch (er) {}
    });

    th.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var MAX = getMax();
      var now = performance.now(), dt = Math.max(1, now - drag.lt);
      drag.vel = drag.vel * 0.6 + ((e.clientX - drag.lx) * drag.k / dt) * 0.4;
      drag.lx = e.clientX; drag.lt = now;
      var raw = drag.b + (e.clientX - drag.x0) * drag.k;
      x = raw < 0 ? raw * 0.25 : raw > MAX ? MAX + (raw - MAX) * 0.15 : raw;
      paint(x);
      if (raw >= MAX) { drag = null; target = x; go(MAX); }
    });

    function up() {
      if (!drag) return;
      var MAX = getMax();
      var fling = drag.vel * 160;
      drag = null;
      wrap.classList.remove('is-run');
      if (x + fling >= MAX * 0.88) go(MAX); else go(0);
    }
    th.addEventListener('pointerup', up);
    th.addEventListener('pointercancel', up);

    th.addEventListener('keydown', function (e) {
      if (done) return;
      var MAX = getMax();
      var k = e.key, step = MAX / 4;
      if (k === 'Enter' || k === ' ' || k === 'End') { e.preventDefault(); go(MAX); return; }
      if (k === 'ArrowRight' || k === 'ArrowUp') { e.preventDefault(); go(Math.min(MAX, target + step)); }
      else if (k === 'ArrowLeft' || k === 'ArrowDown' || k === 'Home') { e.preventDefault(); go(k === 'Home' ? 0 : Math.max(0, target - step)); }
      else return;
      clearTimeout(tIdle);
      tIdle = setTimeout(function () { if (wrap.isConnected && !done && target < getMax()) go(0); }, 1600);
    });

    // Đồng bộ khi JS của trang thay đổi text hoặc class nút gốc (VD: Chỉnh sửa sản phẩm / combo)
    if (window.MutationObserver) {
      var obs = new MutationObserver(function () {
        var txt = (srcEl.textContent || '').trim();
        if (srcEl.id === 'submitProductBtn') {
          var isEdit = txt.indexOf('Hoàn thành') >= 0 || txt.indexOf('Cập nhật') >= 0;
          sh.textContent = isEdit ? 'Kéo để cập nhật sản phẩm' : 'Kéo để thêm sản phẩm';
          wrap.setAttribute('data-theme', isEdit ? 'emerald' : 'purple');
        } else if (srcEl.id === 'submitComboBtn') {
          var isEditC = txt.indexOf('Cập nhật') >= 0;
          sh.textContent = isEditC ? 'Kéo để cập nhật combo' : 'Kéo để tạo combo';
          wrap.setAttribute('data-theme', isEditC ? 'emerald' : 'amber');
        }
        wrap.style.display = srcEl.classList.contains('hidden') ? 'none' : '';
      });
      obs.observe(srcEl, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }

    paint(0);
  }

  function initSlideButtons() {
    doc.querySelectorAll('[data-ux-slide]').forEach(createSliderForElement);
  }

  /* ---------- 5. Ô UPLOAD KÉO THẢ HIỆN ĐẠI (#032 + #211) ---------- */
  var TYPE_COLORS = { pdf: '#E5484D', png: '#3D8BFF', jpg: '#22A06B', jpeg: '#22A06B', webp: '#10B981', gif: '#EC4899', mp4: '#8B6CFF', mov: '#8B6CFF', webm: '#8B6CFF' };
  function fmtBytes(b) {
    return b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB';
  }
  function maxBytesForInput(input) {
    var id = input ? input.id : '';
    if (id === 'imageFile' || id === 'comboImageFile' || id === 'receiptFileInput' || id === 'invoiceFile' || id === 'storeLogoInput' || id === 'returnFile') return 5 * 1024 * 1024;
    return 25 * 1024 * 1024;
  }
  function acceptsFile(file, accept) {
    if (!accept) return true;
    return accept.split(',').map(function (s) { return s.trim(); }).some(function (a) {
      return a.endsWith('/*') ? file.type.startsWith(a.slice(0, -1)) : file.type === a;
    });
  }

  function runUploadRow(list, file, input) {
    var ext = (file.name.split('.').pop() || '').toLowerCase();
    var li = el('li', 'u032-row');
    li.innerHTML =
      '<span class="u032-ic" style="--c:' + (TYPE_COLORS[ext] || '#6A57F2') + '" aria-hidden="true">' + (ext.slice(0, 4).toUpperCase() || 'FILE') + '</span>' +
      '<span class="u032-meta"><b></b><small></small></span>' +
      '<span class="u032-st"></span>' +
      '<span class="u032-bar" aria-hidden="true"></span>';
    li.querySelector('b').textContent = file.name;
    list.insertBefore(li, list.firstChild);
    while (list.children.length > 3) list.lastElementChild.remove();

    var badType = !acceptsFile(file, input.accept);
    var maxB = maxBytesForInput(input);
    var tooBig = file.size > maxB;
    var fail = badType || tooBig;

    var st = li.querySelector('.u032-st');
    var sm = li.querySelector('small');
    st.innerHTML = '<span class="u032-spin" aria-hidden="true"></span>';

    var t0 = performance.now(), D = (rm() || P.low) ? 180 : 950;
    (function step(now) {
      if (!li.isConnected) return;
      var p = Math.min(1, (now - t0) / D);
      var shown = fail ? Math.min(p, 0.55) : p;
      li.style.setProperty('--p', shown.toFixed(3));
      sm.textContent = fmtBytes(file.size * shown) + ' / ' + fmtBytes(file.size) + ' · ' + Math.round(shown * 100) + '%';
      if (fail && p >= 0.55) {
        li.classList.add('fail');
        sm.textContent = badType ? 'Sai định dạng file' : ('Vượt quá ' + fmtBytes(maxB));
        st.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" style="color:var(--ux-danger)"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
        return;
      }
      if (p < 1) requestAnimationFrame(step);
      else {
        li.classList.add('done');
        sm.textContent = fmtBytes(file.size) + ' · Đã chọn';
        st.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.4"/></svg>';
      }
    })(t0);
  }

  function upgradeUploadArea(zone) {
    if (!zone || zone.dataset.u032Init === '1') return;
    zone.dataset.u032Init = '1';

    var input = zone.querySelector('input[type="file"]');
    if (!input) return;

    // SVG nét đứt chuyển động (#032)
    var dashSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    dashSvg.setAttribute('class', 'u032-dash');
    dashSvg.setAttribute('aria-hidden', 'true');
    dashSvg.innerHTML = '<rect width="100%" height="100%" rx="19"/>';
    zone.insertBefore(dashSvg, zone.firstChild);

    // Nâng cấp placeholder hiện có sang style #032
    var ph = zone.querySelector('[id$="Placeholder"], [id$="placeholder"]');
    if (ph) {
      var oldP = ph.querySelector('p');
      var hint = oldP ? oldP.textContent.trim() : 'Kéo thả hoặc chọn file';
      var sub = 'Hỗ trợ PNG, JPG, JPEG';
      if (input.id === 'imageFile' || input.id === 'comboImageFile') sub = 'PNG, JPG, JPEG · tối đa 5 MB · tự động tối ưu';
      else if (input.id === 'receiptFileInput') sub = 'PNG, JPG, JPEG · tối đa 5 MB';
      else if (input.id === 'invoiceFile') sub = 'Ảnh hóa đơn · tối đa 5 MB';
      else if (input.id === 'returnFile') sub = 'Ảnh hoặc Video bóc hàng · tối đa 5 MB/file';

      ph.innerHTML =
        '<div class="u032-head">' +
          '<span class="u032-orb" aria-hidden="true"><svg viewBox="0 0 28 28"><path d="M8.5 20.5H7a5 5 0 0 1-.6-10 7 7 0 0 1 13.4-1.6A5.5 5.5 0 0 1 21 20.5h-1.5M14 13v10M10.5 16.5L14 13l3.5 3.5"/></svg></span>' +
          '<b class="u032-title">Kéo thả vào đây hoặc <em>chọn ảnh</em></b>' +
          '<small class="u032-sub">' + sub + (hint && hint.indexOf('bỏ qua') >= 0 ? ' · không bắt buộc' : '') + '</small>' +
        '</div>';
    }

    var list = el('ul', 'u032-list');
    list.setAttribute('aria-live', 'polite');
    zone.appendChild(list);

    input.addEventListener('change', function () {
      if (!input.files || !input.files.length) return;
      Array.prototype.forEach.call(input.files, function (f) {
        runUploadRow(list, f, input);
      });
    });

    // Thay onclick inline bằng handler an toàn (tránh nút Xóa mở lại hộp chọn file)
    zone.onclick = null;
    zone.removeAttribute('onclick');
    zone.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (btn) {
        e.stopPropagation();
        if (!btn.classList.contains('u032-retry')) {
          setTimeout(function () {
            if (ph && !ph.classList.contains('hidden')) list.innerHTML = '';
          }, 20);
        }
        return;
      }
      if (e.target === input) return;
      input.click();
    });

    // Nếu code trang reset placeholder về hiện, dọn danh sách file
    if (ph && window.MutationObserver) {
      var phObs = new MutationObserver(function () {
        if (!ph.classList.contains('hidden') && (!input.files || !input.files.length)) {
          list.innerHTML = '';
        }
      });
      phObs.observe(ph, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function initUploadZones() {
    doc.querySelectorAll('.upload-area').forEach(upgradeUploadArea);
  }

  /* ---------- 7. Viền ô nhập liệu: đã chuyển sang CSS thuần (ux-theme.css), không cần JS ---------- */

  /* ---------- 6. PHẢN ỨNG KHI HIỆU NĂNG / THEME ĐỔI ---------- */
  addEventListener('uxperfchange', function (e) {
    syncFx(); refreshUI();
    if (e.detail && e.detail.notify && e.detail.low && !panel.classList.contains('is-open')) {
      showToast('Máy hơi chậm nên đã tự giảm hiệu ứng. Bạn có thể đổi trong nút ⚙️.');
    }
  });
  addEventListener('uxthemechange', refreshUI);

  refreshUI();
  syncFx();
  initSlideButtons();
  initUploadZones();

  window.UXKit = {
    refreshSliders: initSlideButtons,
    refreshUploads: initUploadZones
  };
})();
