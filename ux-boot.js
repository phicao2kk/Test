/* =========================================================
   UX-BOOT.JS - S-STORES
   Chạy SỚM trong <head> (đồng bộ) để không bị nháy giao diện.
   1) Áp theme sáng/tối  2) Nhận biết máy yếu -> giảm hiệu ứng
   Giao diện: html[data-theme="dark|light"], html[data-perf="low|high"]
   API:       window.UXPerf  (xem cuối file)
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var K_THEME = 'app_theme';          // dùng chung với trang "Đọc văn bản"
  var K_MODE  = 'ux_perf_mode';       // 'auto' | 'full' | 'lite'
  var K_AUTO  = 'ux_perf_auto';       // kết quả đo gần nhất {low, ts, why}
  var AUTO_TTL = 3 * 24 * 3600 * 1000; // đo lại sau 3 ngày
  var DEFAULT_THEME = 'dark';          // đổi thành 'system' nếu muốn theo hệ điều hành

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* Lựa chọn của người dùng (giao diện + hiệu ứng) được lưu 2 nơi: localStorage và cookie 1 năm.
     Nếu localStorage bị xóa / bị chặn (chế độ riêng tư, dọn dữ liệu) thì lấy lại từ cookie,
     nên không bị tự nhảy về "Tự động". Chỉ 2 khóa này dùng cookie; dữ liệu đo máy (K_AUTO) thì không. */
  function ckGet(k) {
    try { var m = document.cookie.match(new RegExp('(?:^|; )' + k + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; } catch (e) { return null; }
  }
  function ckSet(k, v) {
    try { document.cookie = k + '=' + encodeURIComponent(v) + ';max-age=31536000;path=/;SameSite=Lax'; } catch (e) {}
  }
  function prefGet(k) {
    var v = lsGet(k);
    if (v === null || v === undefined || v === '') { v = ckGet(k); if (v) lsSet(k, v); }   // khôi phục từ cookie
    return v;
  }
  function prefSet(k, v) { lsSet(k, v); ckSet(k, v); }

  /* ---------- THEME ---------- */
  function resolveTheme() {
    var saved = prefGet(K_THEME);
    if (saved === 'dark' || saved === 'light') return saved;
    if (DEFAULT_THEME === 'system' && window.matchMedia) {
      return matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return DEFAULT_THEME === 'light' ? 'light' : 'dark';
  }
  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'light' ? '#F4F2EE' : '#0b0f19');
  }
  applyTheme(resolveTheme());

  /* ---------- PHÁT HIỆN MÁY YẾU (heuristic tức thì) ---------- */
  function heuristic() {
    var score = 0, why = [];
    var mem = navigator.deviceMemory;            // Chrome/Android; iOS không có
    var cores = navigator.hardwareConcurrency;
    var c = navigator.connection || navigator.mozConnection || navigator.webkitConnection;

    if (mem) {
      if (mem <= 2) { score += 3; why.push('RAM ' + mem + 'GB'); }
      else if (mem <= 4) { score += 2; why.push('RAM ' + mem + 'GB'); }
    }
    if (cores) {
      if (cores <= 2) { score += 3; why.push(cores + ' nhân CPU'); }
      else if (cores <= 4) { score += 1; why.push(cores + ' nhân CPU'); }
    }
    if (c) {
      if (c.saveData) { score += 3; why.push('Tiết kiệm dữ liệu'); }
      if (/(^|-)2g$|^3g$/.test(c.effectiveType || '')) { score += 2; why.push('Mạng ' + c.effectiveType); }
    }
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      score += 3; why.push('Giảm chuyển động');
    }
    return { low: score >= 3, why: why.join(', ') };
  }

  var state = { mode: prefGet(K_MODE) || 'auto', low: false, why: '', source: 'heuristic', fps: 0 };
  if (['auto', 'full', 'lite'].indexOf(state.mode) < 0) state.mode = 'auto';

  function cachedAuto() {
    try {
      var o = JSON.parse(lsGet(K_AUTO) || 'null');
      if (o && typeof o.low === 'boolean' && Date.now() - o.ts < AUTO_TTL) return o;
    } catch (e) {}
    return null;
  }

  function compute() {
    if (state.mode === 'lite') { state.low = true;  state.why = 'Bạn chọn Tiết kiệm'; state.source = 'manual'; }
    else if (state.mode === 'full') { state.low = false; state.why = 'Bạn chọn Đầy đủ'; state.source = 'manual'; }
    else {
      var c = cachedAuto();
      if (c) { state.low = c.low; state.why = c.why || ''; state.source = 'measured'; }
      else { var h = heuristic(); state.low = h.low; state.why = h.why; state.source = 'heuristic'; }
    }
  }

  function paint(notify) {
    root.setAttribute('data-perf', state.low ? 'low' : 'high');
    try {
      window.dispatchEvent(new CustomEvent('uxperfchange', { detail: { low: state.low, mode: state.mode, why: state.why, source: state.source, notify: !!notify } }));
    } catch (e) {}
  }

  compute();
  paint(false);

  /* ---------- ĐO FPS THỰC TẾ ---------- */
  var probing = false;
  function measureFps(ms, cb) {
    var frames = 0, t0 = 0, last = 0, worst = 0;
    function tick(t) {
      if (!t0) { t0 = last = t; }
      frames++;
      worst = Math.max(worst, t - last); last = t;
      if (t - t0 >= ms) { cb(frames * 1000 / (t - t0), worst); return; }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function saveAuto(low, why) {
    lsSet(K_AUTO, JSON.stringify({ low: low, why: why, ts: Date.now() }));
  }

  function probe() {
    if (probing || state.mode !== 'auto' || document.hidden) return;
    if (cachedAuto()) { watch(); return; }
    probing = true;
    measureFps(1200, function (fps) {
      probing = false;
      state.fps = Math.round(fps);
      var slow = fps < 42;
      var why = (state.why ? state.why + '; ' : '') + '~' + state.fps + ' FPS';
      // Khi đã bị coi là yếu theo phần cứng thì giữ nguyên (lúc đó hiệu ứng đang tắt nên
      // đo FPS trang tĩnh luôn đẹp, không dùng để "gỡ" kết luận). FPS chỉ dùng để nâng mức.
      state.low = state.low || slow;
      state.why = why; state.source = 'measured';
      saveAuto(state.low, why);
      paint(state.low);
      if (!state.low) watch();
    });
  }

  /* Theo dõi ~12s đầu: nếu hiệu ứng làm giật liên tục thì tự chuyển sang Tiết kiệm */
  var watching = false;
  function watch() {
    if (watching || state.mode !== 'auto' || state.low) return;
    watching = true;
    var bad = 0, rounds = 0;
    (function round() {
      if (state.mode !== 'auto' || state.low) { watching = false; return; }
      if (document.hidden) { setTimeout(round, 1000); return; }
      measureFps(1000, function (fps) {
        rounds++;
        bad = fps < 30 ? bad + 1 : 0;
        if (bad >= 3) {
          watching = false;
          state.low = true; state.fps = Math.round(fps);
          state.why = 'Máy chạy chậm (~' + state.fps + ' FPS)'; state.source = 'measured';
          saveAuto(true, state.why);
          paint(true);
          return;
        }
        if (rounds < 12) round(); else watching = false;
      });
    })();
  }

  function startProbe() {
    var run = function () { probe(); };
    if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 2500 });
    else setTimeout(run, 800);
  }
  if (document.readyState === 'complete') startProbe();
  else window.addEventListener('load', startProbe);

  /* Đổi ở tab khác thì tab này theo ngay */
  window.addEventListener('storage', function (e) {
    if (e.key === K_MODE && ['auto', 'full', 'lite'].indexOf(e.newValue) >= 0 && e.newValue !== state.mode) {
      state.mode = e.newValue; compute(); paint(false);
    } else if (e.key === K_THEME && (e.newValue === 'dark' || e.newValue === 'light')) {
      applyTheme(e.newValue);
    }
  });

  /* ---------- API ---------- */
  window.UXPerf = {
    get low() { return state.low; },
    get mode() { return state.mode; },
    get info() { return { low: state.low, mode: state.mode, why: state.why, source: state.source, fps: state.fps }; },
    setMode: function (m) {
      if (['auto', 'full', 'lite'].indexOf(m) < 0) return;
      state.mode = m; prefSet(K_MODE, m);   // lưu lựa chọn: lần sau vào web vẫn giữ, không tự về Tự động
      if (m === 'auto') { try { localStorage.removeItem(K_AUTO); } catch (e) {} }
      compute(); paint(false);
      if (m === 'auto') { watching = false; probing = false; startProbe(); }
    },
    setTheme: function (t) { prefSet(K_THEME, t); applyTheme(t); try { window.dispatchEvent(new CustomEvent('uxthemechange', { detail: t })); } catch (e) {} },
    get theme() { return root.getAttribute('data-theme'); }
  };
})();
