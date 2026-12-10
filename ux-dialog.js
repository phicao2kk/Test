/* =========================================================
   UX-DIALOG.JS - S-STORES
   Hộp thoại hiện đại thay cho confirm()/alert() của trình duyệt.
   - Vừa khung hình: tối đa 100dvh - 24px, phần giữa tự cuộn.
   - Theo theme sáng/tối (biến --ux-*), tắt hiệu ứng khi máy yếu.
   API (đều trả về Promise):
     UXDialog.confirm(opts) -> true | false
     UXDialog.alert(opts)   -> true
   opts: { tone:'info|success|warn|danger', icon:'fa-xxx', title, subtitle, message,
           rows:[{icon,label,value}], items:[{name,qty,price}], totalLabel, total,
           note, okText, cancelText }
   ========================================================= */
(function () {
  'use strict';
  if (window.UXDialog) return;

  var css = '' +
  '.uxd-ov{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:12px;' +
    'background:rgba(5,6,12,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;transition:opacity .18s ease}' +
  '.uxd-ov.in{opacity:1}' +
  '.uxd-card{--t:var(--ux-accent,#B7A4FF);position:relative;display:flex;flex-direction:column;width:min(440px,100%);' +
    'max-height:calc(100vh - 24px);max-height:calc(100dvh - 24px);overflow:hidden;border-radius:22px;' +
    'background:var(--ux-surface,#13141C);color:var(--ux-ink,#F4F0E8);border:1px solid var(--ux-line-2,rgba(255,255,255,.2));' +
    'box-shadow:0 24px 70px var(--ux-shadow-strong,rgba(0,0,0,.7)),0 0 0 1px rgba(255,255,255,.02) inset;' +
    'transform:translateY(14px) scale(.96);transition:transform .26s var(--ux-spring,cubic-bezier(.34,1.45,.64,1))}' +
  '.uxd-ov.in .uxd-card{transform:none}' +
  '.uxd-card:before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:var(--t);opacity:.9}' +
  '.uxd-tone-success{--t:var(--ux-mint,#7EE8C0)}.uxd-tone-warn{--t:var(--ux-warn,#FFB26B)}.uxd-tone-danger{--t:var(--ux-danger,#FF7D8C)}' +
  '.uxd-head{flex:none;display:flex;gap:12px;align-items:center;padding:18px 18px 10px}' +
  '.uxd-ico{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:19px;color:var(--t);' +
    'background:color-mix(in srgb,var(--t) 16%,transparent);border:1px solid color-mix(in srgb,var(--t) 38%,transparent)}' +
  '.uxd-ttl{margin:0;font-size:17px;line-height:1.25;font-weight:800;letter-spacing:-.01em}' +
  '.uxd-sub{margin:2px 0 0;font-size:12.5px;color:var(--ux-ink-3,rgba(244,240,232,.56));word-break:break-word}' +
  '.uxd-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;padding:4px 18px 8px;font-size:14px}' +
  '.uxd-msg{margin:4px 0 8px;color:var(--ux-ink-2,rgba(244,240,232,.78));line-height:1.5}' +
  '.uxd-rows{display:grid;gap:7px;margin:6px 0 10px}' +
  '.uxd-row{display:flex;gap:9px;align-items:flex-start;font-size:13.5px}' +
  '.uxd-row i{flex:none;width:18px;text-align:center;margin-top:2px;color:var(--ux-ink-3,rgba(244,240,232,.56))}' +
  '.uxd-row b{flex:none;font-weight:600;color:var(--ux-ink-3,rgba(244,240,232,.56))}' +
  '.uxd-row span{flex:1;min-width:0;text-align:right;font-weight:600;word-break:break-word}' +
  '.uxd-items{border:1px solid var(--ux-line,rgba(255,255,255,.1));border-radius:14px;background:var(--ux-surface-2,#1A1B25);padding:4px 12px;margin:6px 0 10px}' +
  '.uxd-it{display:flex;gap:10px;justify-content:space-between;padding:8px 0;font-size:13.5px;border-bottom:1px dashed var(--ux-line,rgba(255,255,255,.1))}' +
  '.uxd-it:last-child{border-bottom:0}.uxd-it em{font-style:normal;color:var(--ux-ink-3,rgba(244,240,232,.56));margin-left:4px}' +
  '.uxd-it span:last-child{flex:none;font-weight:700}' +
  '.uxd-tot{display:flex;justify-content:space-between;align-items:baseline;padding:10px 12px;border-radius:14px;margin:6px 0 10px;' +
    'background:color-mix(in srgb,var(--t) 12%,transparent);border:1px solid color-mix(in srgb,var(--t) 30%,transparent)}' +
  '.uxd-tot span{font-size:13px;color:var(--ux-ink-2,rgba(244,240,232,.78))}.uxd-tot b{font-size:20px;font-weight:800;color:var(--t)}' +
  '.uxd-in{display:block;width:100%;box-sizing:border-box;margin:8px 0 6px;padding:11px 12px;border-radius:12px;font:inherit;font-size:14px;resize:vertical;' +
    'color:var(--ux-ink,#F4F0E8);background:var(--ux-surface-2,#1A1B25);border:1px solid var(--ux-line-2,rgba(255,255,255,.2));outline:0}' +
  '.uxd-in:focus{border-color:var(--t)}.uxd-in.bad{border-color:var(--ux-danger,#FF7D8C)}' +
  '.uxd-note{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;line-height:1.45;padding:9px 11px;border-radius:12px;margin:6px 0 4px;' +
    'color:var(--ux-ink-2,rgba(244,240,232,.78));background:var(--ux-surface-3,#252632)}' +
  '.uxd-note i{margin-top:2px;color:var(--ux-warn,#FFB26B)}' +
  '.uxd-foot{flex:none;display:flex;gap:10px;padding:12px 18px 16px;border-top:1px solid var(--ux-line,rgba(255,255,255,.1))}' +
  '.uxd-btn{flex:1;min-height:46px;border:0;border-radius:14px;font:inherit;font-size:14.5px;font-weight:700;cursor:pointer;' +
    'transition:transform .12s ease,filter .15s ease;-webkit-tap-highlight-color:transparent}' +
  '.uxd-btn:active{transform:scale(.97)}.uxd-btn:focus-visible{outline:2px solid var(--t);outline-offset:2px}' +
  '.uxd-ok{color:#0B0C12;background:var(--t);flex:1.35}.uxd-ok:hover{filter:brightness(1.08)}' +
  '.uxd-no{color:var(--ux-ink-2,rgba(244,240,232,.78));background:var(--ux-surface-3,#252632)}.uxd-no:hover{filter:brightness(1.15)}' +
  '.uxd-tick{width:44px;height:44px}.uxd-tick circle,.uxd-tick path{fill:none;stroke:var(--t);stroke-width:3;stroke-linecap:round;stroke-linejoin:round}' +
  '.uxd-tick circle{stroke-dasharray:132;stroke-dashoffset:132;animation:uxd-dr .5s .1s ease forwards;opacity:.9}' +
  '.uxd-tick path{stroke-dasharray:34;stroke-dashoffset:34;animation:uxd-dr .35s .5s ease forwards}' +
  '@keyframes uxd-dr{to{stroke-dashoffset:0}}' +
  '@media (max-width:380px){.uxd-head{padding:14px 14px 8px}.uxd-body{padding:2px 14px 6px}.uxd-foot{padding:10px 14px 14px}}' +
  '@media (max-height:520px){.uxd-ico{width:36px;height:36px;font-size:16px}.uxd-head{padding-top:12px}.uxd-btn{min-height:40px}}' +
  'html[data-perf="low"] .uxd-ov,html[data-perf="low"] .uxd-card{transition-duration:.16s;-webkit-backdrop-filter:none;backdrop-filter:none}' +
  'html[data-perf="low"] .uxd-tick circle,html[data-perf="low"] .uxd-tick path{animation:none;stroke-dashoffset:0}' +
  '@media (prefers-reduced-motion:reduce){html[data-perf="low"] .uxd-ov,html[data-perf="low"] .uxd-card{transition:none}html[data-perf="low"] .uxd-tick circle,html[data-perf="low"] .uxd-tick path{animation:none;stroke-dashoffset:0}}';

  function injectCss() {
    if (document.getElementById('uxd-css')) return;
    var s = document.createElement('style'); s.id = 'uxd-css'; s.textContent = css;
    (document.head || document.documentElement).appendChild(s);
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) { return (Number(n) || 0).toLocaleString('vi-VN') + 'đ'; }

  var DEF_ICON = { info: 'fa-circle-question', success: 'fa-circle-check', warn: 'fa-triangle-exclamation', danger: 'fa-circle-exclamation' };
  var openCount = 0, prevOverflow = '';

  function open(o, isConfirm) {
    injectCss();
    o = o || {};
    var tone = o.tone || 'info';
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = 'uxd-ov';
      ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');

      var icon = (tone === 'success' && !o.icon)
        ? '<svg class="uxd-tick" viewBox="0 0 48 48"><circle cx="24" cy="24" r="21"/><path d="M14 25l7 7 13-15"/></svg>'
        : '<i class="fas ' + esc(o.icon || DEF_ICON[tone] || DEF_ICON.info) + '"></i>';

      var h = '<div class="uxd-card uxd-tone-' + esc(tone) + '">' +
        '<div class="uxd-head"><div class="uxd-ico" style="' + (tone === 'success' && !o.icon ? 'background:none;border-color:transparent' : '') + '">' + icon + '</div>' +
        '<div style="min-width:0"><h3 class="uxd-ttl">' + esc(o.title || '') + '</h3>' +
        (o.subtitle ? '<p class="uxd-sub">' + esc(o.subtitle) + '</p>' : '') + '</div></div>';

      var body = '';
      if (o.message) body += '<p class="uxd-msg">' + esc(o.message) + '</p>';
      if (o.rows && o.rows.length) {
        body += '<div class="uxd-rows">' + o.rows.map(function (r) {
          return '<div class="uxd-row">' + (r.icon ? '<i class="fas ' + esc(r.icon) + '"></i>' : '') +
            '<b>' + esc(r.label) + '</b><span>' + esc(r.value) + '</span></div>';
        }).join('') + '</div>';
      }
      if (o.items && o.items.length) {
        body += '<div class="uxd-items">' + o.items.map(function (it) {
          return '<div class="uxd-it"><span>' + esc(it.name) + '<em>x' + esc(it.qty) + '</em></span><span>' + money(it.price * it.qty) + '</span></div>';
        }).join('') + '</div>';
      }
      if (o.total != null) body += '<div class="uxd-tot"><span>' + esc(o.totalLabel || 'Tổng tiền') + '</span><b>' + money(o.total) + '</b></div>';
      if (o.input) body += (o.multiline ? '<textarea class="uxd-in" rows="3"' : '<input type="text" class="uxd-in" autocomplete="off"') + ' placeholder="' + esc(o.placeholder || '') + '" maxlength="' + (o.maxLength || 500) + '"' + (o.multiline ? '></textarea>' : '>');
      if (o.note) body += '<div class="uxd-note"><i class="fas fa-circle-info"></i><span>' + esc(o.note) + '</span></div>';
      if (body) h += '<div class="uxd-body">' + body + '</div>';

      h += '<div class="uxd-foot">' +
        (isConfirm ? '<button type="button" class="uxd-btn uxd-no">' + esc(o.cancelText || 'Hủy') + '</button>' : '') +
        '<button type="button" class="uxd-btn uxd-ok">' + esc(o.okText || (isConfirm ? 'Xác nhận' : 'Đã hiểu')) + '</button></div></div>';
      ov.innerHTML = h;

      var prevFocus = document.activeElement, done = false, inEl = ov.querySelector('.uxd-in');
      var cancelVal = inEl ? null : (isConfirm ? false : true);
      function close(val) {
        if (done) return; done = true;
        document.removeEventListener('keydown', onKey, true);
        ov.classList.remove('in');
        setTimeout(function () {
          ov.remove();
          if (--openCount <= 0) { openCount = 0; document.body.style.overflow = prevOverflow; }
          try { prevFocus && prevFocus.focus && prevFocus.focus(); } catch (e) {}
        }, 160);
        resolve(val);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(cancelVal); }
        else if (e.key === 'Enter' && inEl && inEl.tagName === 'INPUT') { e.preventDefault(); okGo(); }
        else if (e.key === 'Tab') {
          var f = ov.querySelectorAll('button'); if (!f.length) return;
          var first = f[0], last = f[f.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(cancelVal); });
      function okGo() {
        if (!inEl) { close(true); return; }
        if (o.required && !inEl.value.trim()) { inEl.classList.add('bad'); inEl.focus(); return; }
        close(inEl.value);
      }
      ov.querySelector('.uxd-ok').addEventListener('click', okGo);
      var no = ov.querySelector('.uxd-no'); if (no) no.addEventListener('click', function () { close(cancelVal); });
      document.addEventListener('keydown', onKey, true);

      if (openCount++ === 0) { prevOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
      document.body.appendChild(ov);
      requestAnimationFrame(function () { ov.classList.add('in'); var b = inEl || ov.querySelector('.uxd-ok'); b && b.focus({ preventScroll: true }); });
    });
  }

  window.UXDialog = {
    confirm: function (o) { return open(o, true); },
    alert: function (o) { return open(o, false); },
    prompt: function (o) { o = Object.assign({}, o, { input: true }); return open(o, true); },
    money: money
  };
})();

/* =========================================================
   ESC ĐÓNG HỘP THOẠI (dùng chung mọi trang có ux-dialog.js)
   Bấm nút X hoặc phím Esc đều đóng cửa sổ trên cùng.
   Esc tìm lớp phủ (position:fixed) nằm trên cùng đang hiện, rồi bấm nút X / Đóng của nó,
   nên hàm đóng riêng của từng hộp thoại vẫn chạy như khi bấm chuột.
   ========================================================= */
(function () {
  'use strict';
  if (window.__uxEsc) return; window.__uxEsc = true;

  function shown(el) {
    if (!el || !el.getClientRects || !el.getClientRects().length) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0 || cs.pointerEvents === 'none') return false;
    var r = el.getBoundingClientRect();
    return r.width > 8 && r.height > 8 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
  }
  function live(el) {          // nút điều khiển: không đòi kích thước (biểu tượng có thể chưa tải xong)
    var cs = getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden' && cs.pointerEvents !== 'none' && !el.closest('.hidden,[hidden]');
  }
  var GLYPH = { '×': 1, '✕': 1, '✖': 1, 'x': 1, 'X': 1, '✗': 1 };
  function isX(el) {            // nút X: chỉ có biểu tượng/ký tự ×, hoặc được đánh dấu là nút đóng
    if (el.matches('[data-k="x"],.close-modal,[data-close],[aria-label*="óng" i],[aria-label*="close" i]')) return true;
    var t = (el.textContent || '').replace(/\s+/g, '');
    if (GLYPH[t]) return true;
    if (!t && (el.querySelector('.fa-times,.fa-xmark') || el.matches('.fa-times,.fa-xmark'))) return true;
    return false;
  }
  function isCloseBtn(el) {     // nút có chữ Đóng / gọi hàm close...()
    var oc = el.getAttribute('onclick') || '', t = (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    return /\b(close|hide)[A-Za-z]*\s*\(/.test(oc) || /^(đóng|close)$/.test(t);
  }
  function findCtl(root) {
    var all = root.querySelectorAll('button,[onclick],[role="button"],[data-k="x"],.close-modal,[data-close]'), tier2 = null, i, el;
    for (i = 0; i < all.length; i++) {
      el = all[i]; if (!live(el)) continue;
      if (isX(el)) return el;
      if (!tier2 && isCloseBtn(el)) tier2 = el;
    }
    return tier2;
  }
  function topLayer() {
    var list = [], nodes = document.body.querySelectorAll('div,aside,section,dialog,form'), i, el, cs, z;
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      if (el.classList.contains('uxd-ov')) continue;
      cs = getComputedStyle(el);
      if (cs.position !== 'fixed' || cs.display === 'none') continue;
      z = parseInt(cs.zIndex, 10); list.push({ el: el, z: isNaN(z) ? 0 : z, i: i });
    }
    list.sort(function (a, b) { return b.z - a.z || b.i - a.i; });
    for (i = 0; i < list.length; i++) {
      if (!shown(list[i].el)) continue;
      var c = findCtl(list[i].el); if (c) return c;
    }
    return null;
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (document.querySelector('.uxd-ov')) return;          // UXDialog tự xử lý Esc của nó
    var c = topLayer();
    if (c) { e.preventDefault(); c.click(); }
  });

  // Gợi ý khi rê chuột vào nút X
  document.addEventListener('mouseover', function (e) {
    var el = e.target && e.target.closest && e.target.closest('button,[onclick],[role="button"],.close-modal');
    if (el && !el.title && isX(el)) el.title = 'Đóng (Esc)';
  }, { passive: true });
})();

/* ===== Sao chép dùng chung: chép vào bộ nhớ tạm rồi báo cho người dùng ===== */
(function () {
  var box = null, timer = null;
  function notify(msg, ok) {
    if (box) box.remove();
    clearTimeout(timer);
    box = document.createElement('div');
    box.setAttribute('role', 'status');
    box.textContent = (ok ? '✅ ' : '❌ ') + msg;
    box.style.cssText = 'position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483647;' +
      'width:max-content;max-width:90vw;padding:10px 16px;border-radius:12px;font-size:14px;line-height:1.4;overflow-wrap:anywhere;pointer-events:none;' +
      'color:#fff;box-shadow:0 8px 24px rgba(0,0,0,.35);background:' + (ok ? '#047857' : '#b91c1c');
    document.body.appendChild(box);
    timer = setTimeout(function () { box.remove(); box = null; }, 2500);
  }
  function fallback(text) {
    var t = document.createElement('textarea'), ok = false;
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t); t.select();
    try { ok = document.execCommand('copy'); } catch (e) {}
    t.remove(); return ok;
  }
  window.UXCopy = function (text, label) {
    var done = function (ok) {
      notify(ok ? 'Đã sao chép ' + (label || 'nội dung') : 'Không sao chép được, hãy giữ vào chữ để chép thủ công', ok);
      return ok;
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return done(true); }, function () { return done(fallback(text)); });
    }
    return Promise.resolve(done(fallback(text)));
  };
})();

/* ===== UXQR: QR chuyển khoản VietQR + lưu thẳng vào Ảnh ===== */
(function () {
  var CODES = [
    [/mb|quân đội|quan doi|military/i,'mb'],[/vietcombank|vcb/i,'vcb'],[/techcombank|tcb/i,'tcb'],
    [/bidv/i,'bidv'],[/vietinbank|viettin|ctg/i,'icb'],[/agribank/i,'vba'],[/acb|á châu/i,'acb'],
    [/tpbank|tp bank/i,'tpb'],[/vpbank|vp bank/i,'vpb'],[/sacombank/i,'stb'],[/vib/i,'vib'],
    [/msb|hàng hải|maritime/i,'msb'],[/hdbank|hd bank/i,'hdb'],[/ocb|phương đông/i,'ocb'],[/shb/i,'shb'],[/seabank/i,'seab']
  ];
  var cache = {};
  function ascii(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
      .replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50);
  }
  var Q = window.UXQR = {};
  Q.bankCode = function (name) { for (var i = 0; i < CODES.length; i++) if (CODES[i][0].test(name || '')) return CODES[i][1]; return ''; };
  Q.content = function (order, storeName) { return ascii('TT ' + order.orderId + (storeName ? ' - ' + storeName : '')); };
  Q.url = function (bank, amount, content) {
    bank = bank || {}; var code = Q.bankCode(bank.bankName);
    if (!code || !bank.accountNumber) return '';
    var p = new URLSearchParams();
    if (amount > 0) p.set('amount', Math.round(amount));
    if (content) p.set('addInfo', ascii(content));
    if (bank.accountName) p.set('accountName', bank.accountName);
    return 'https://img.vietqr.io/image/' + code + '-' + encodeURIComponent(bank.accountNumber) + '-compact2.png?' + p.toString();
  };
  // Tải ảnh về dataURL để html2canvas vẽ được; lỗi (CORS/mạng) -> null
  Q.dataUrl = function (url) {
    if (!url) return Promise.resolve(null);
    if (cache[url]) return Promise.resolve(cache[url]);
    return fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) { return new Promise(function (res, rej) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.onerror = rej; f.readAsDataURL(b); }); })
      .then(function (d) { cache[url] = d; return d; }, function () { return null; });
  };
  function overlay(src, fname) {
    var o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(2,6,23,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;gap:14px;color:#e2e8f0;text-align:center;font-family:sans-serif;-webkit-touch-callout:default !important;-webkit-user-select:text !important;user-select:text !important;touch-action:auto !important';
    o.innerHTML = '<div style="font-weight:700;font-size:16px">Nhấn giữ vào mã QR → chọn "Lưu vào Ảnh"</div>' +
      '<img src="' + src + '" style="width:min(86vw,420px);background:#fff;border-radius:14px;padding:8px;-webkit-touch-callout:default !important;-webkit-user-select:text !important;user-select:text !important;-webkit-user-drag:auto !important;touch-action:auto !important;pointer-events:auto !important">' +
      '<a href="' + src + '" download="' + (fname || 'QR-chuyen-khoan.png') + '" style="background:#059669;color:#fff;padding:10px 22px;border-radius:12px;font-weight:600;text-decoration:none">Tải ảnh về máy</a>' +
      '<button type="button" style="background:#334155;color:#fff;padding:10px 22px;border-radius:12px;font-weight:600">Đóng</button>';
    o.querySelector('button').onclick = function () { o.remove(); };
    o.addEventListener('click', function (e) { if (e.target === o) o.remove(); });
    document.body.appendChild(o);
  }
  // Lưu QR vào thư viện ảnh: share sheet (Lưu hình ảnh) -> fallback nhấn giữ -> desktop tải file
  Q.save = function (url, filename) {
    filename = filename || 'QR-chuyen-khoan.png';
    var toast = function (m, t) { try { window.showToast && showToast(m, t || 'success'); } catch (e) {} };
    return fetch(url, { mode: 'cors' }).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (blob) {
      var file = new File([blob], filename, { type: blob.type || 'image/png' });
      var touch = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
      if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file] }).then(function () { toast('Chọn "Lưu hình ảnh" để lưu vào Ảnh'); }, function (e) { if (e && e.name === 'AbortError') return; overlay(URL.createObjectURL(blob)); });
      }
      if (touch) { overlay(URL.createObjectURL(blob)); return; }
      var u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Đã tải QR');
    }).catch(function () { overlay(url); });   // không đọc được blob (CORS) -> hiện ảnh để nhấn giữ lưu
  };
  /* ===== QR tự tạo trên máy (không phụ thuộc img.vietqr.io -> không lỗi CORS) + lưu thẳng vào Ảnh ===== */
  var BIN = { mb:'970422', vcb:'970436', tcb:'970407', bidv:'970418', icb:'970415', vba:'970405', acb:'970416', tpb:'970423', vpb:'970432', stb:'970403', vib:'970441', msb:'970426', hdb:'970437', ocb:'970448', shb:'970443', seab:'970440' };
  var libP = null;
  Q.loadLib = function () {
    if (window.qrcode) return Promise.resolve(true);
    if (libP) return libP;
    libP = new Promise(function (res) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
      s.onload = function () { res(!!window.qrcode); }; s.onerror = function () { libP = null; res(false); };
      document.head.appendChild(s);
    });
    return libP;
  };
  function tlv(id, v) { return id + ('0' + String(v.length)).slice(-2) + v; }
  function crc16(str) {
    var c = 0xFFFF;
    for (var i = 0; i < str.length; i++) { c ^= str.charCodeAt(i) << 8; for (var j = 0; j < 8; j++) c = (c & 0x8000) ? ((c << 1) ^ 0x1021) : (c << 1); c &= 0xFFFF; }
    return ('000' + c.toString(16).toUpperCase()).slice(-4);
  }
  Q.payload = function (bank, amount, content) {
    bank = bank || {}; var bin = BIN[Q.bankCode(bank.bankName)];
    if (!bin || !bank.accountNumber) return '';
    var acc = String(bank.accountNumber).replace(/\s/g, '');
    var merchant = tlv('00', 'A000000727') + tlv('01', tlv('00', bin) + tlv('01', acc)) + tlv('02', 'QRIBFTTA');
    var p = tlv('00', '01') + tlv('01', amount > 0 ? '12' : '11') + tlv('38', merchant) + tlv('53', '704') +
      (amount > 0 ? tlv('54', String(Math.round(amount))) : '') + tlv('58', 'VN') + (content ? tlv('62', tlv('08', ascii(content))) : '') + '6304';
    return p + crc16(p);
  };
  // Tạo ảnh PNG thẻ QR (mã QR + ngân hàng, chủ TK, số TK, số tiền, nội dung) -> Promise<Blob|null>
  Q.card = function (bank, amount, content) {
    return Q.loadLib().then(function (ok) {
      var p = ok && Q.payload(bank, amount, content); if (!p) return null;
      var qr = window.qrcode(0, 'M'); qr.addData(p); qr.make();
      var n = qr.getModuleCount(), cell = Math.max(4, Math.floor(520 / n)), qs = cell * n;
      var W = 720, H = 1000, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var x = cv.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#0f172a'; x.textAlign = 'center';
      x.font = 'bold 30px Arial,sans-serif'; x.fillText('QUÉT MÃ ĐỂ CHUYỂN KHOẢN', W / 2, 62);
      var qx = Math.round((W - qs) / 2), qy = 96;
      x.fillStyle = '#fff'; x.fillRect(qx - 20, qy - 20, qs + 40, qs + 40);
      x.fillStyle = '#000';
      for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (qr.isDark(r, c)) x.fillRect(qx + c * cell, qy + r * cell, cell, cell);
      var y = qy + qs + 64;
      x.fillStyle = '#0f172a';
      if (bank.bankName) { x.font = 'bold 28px Arial,sans-serif'; x.fillText(bank.bankName, W / 2, y); y += 40; }
      if (bank.accountName) { x.font = 'bold 26px Arial,sans-serif'; x.fillText(String(bank.accountName).toUpperCase(), W / 2, y); y += 38; }
      x.font = '26px Arial,sans-serif'; x.fillText(String(bank.accountNumber), W / 2, y); y += 38;
      if (amount > 0) { x.font = 'bold 26px Arial,sans-serif'; x.fillText('Số tiền: ' + Math.round(amount).toLocaleString('vi-VN') + ' VND', W / 2, y); y += 38; }
      if (content) {
        x.font = '22px Arial,sans-serif'; x.fillStyle = '#475569';
        var t = 'Nội dung: ' + ascii(content), mid = t.length > 44 ? t.lastIndexOf(' ', 44) : -1;
        if (mid > 0) { x.fillText(t.slice(0, mid), W / 2, y); x.fillText(t.slice(mid + 1), W / 2, y + 30); } else x.fillText(t, W / 2, y);
      }
      return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
    }).catch(function () { return null; });
  };
  // Lưu Blob ảnh: share sheet (Lưu hình ảnh) -> fallback hộp thoại có nút tải -> desktop tải file
  Q.saveBlob = function (blob, filename) {
    filename = filename || 'QR-chuyen-khoan.png';
    var toast = function (m, t) { try { window.showToast && showToast(m, t || 'success'); } catch (e) {} };
    var file = new File([blob], filename, { type: 'image/png' });
    var touch = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      return navigator.share({ files: [file] }).then(function () { toast('Chọn "Lưu hình ảnh" để lưu vào Ảnh'); }, function (e) { if (e && e.name === 'AbortError') return; overlay(URL.createObjectURL(blob), filename); });
    }
    if (touch) { overlay(URL.createObjectURL(blob), filename); return Promise.resolve(); }
    var u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(u); }, 4000); toast('Đã tải QR');
    return Promise.resolve();
  };
  // pre: Promise<Blob> đã tạo sẵn từ trước (để bấm là chia sẻ ngay, không mất "cú chạm" trên iOS)
  Q.saveCard = function (bank, amount, content, filename, pre) {
    return (pre || Q.card(bank, amount, content)).then(function (b) {
      if (b) return Q.saveBlob(b, filename);
      var u = Q.url(bank, amount, content);
      if (u) return Q.save(u, filename);
      try { window.showToast && showToast('Chưa tạo được mã QR (ngân hàng chưa hỗ trợ?)', 'error'); } catch (e) {}
    });
  };
})();

/* =========================================================
   NÚT ĐÓNG (X) TO, DỄ CHẠM + CHẠM RA NGOÀI ĐỂ ĐÓNG
   - Mọi nút X của hộp thoại được gắn class .ux-x (vòng tròn mờ, vùng chạm 44px, xem ux-theme.css).
   - Chạm/bấm vào vùng tối bên ngoài sẽ đóng: xem hóa đơn, cửa sổ link, thông báo sắp hết hàng...
     (các hộp thoại khác vốn đã có sẵn lớp phủ bấm-để-đóng).
   - Bấm giữ ở trong rồi thả ra ngoài (bôi đen chữ, kéo) thì KHÔNG đóng nhầm.
   ========================================================= */
(function () {
  'use strict';
  if (window.__uxClose) return; window.__uxClose = true;

  var GLYPH = /^[×✕✖✗xX]$/;
  var NAMED = '[data-k="x"],.close-modal,.rs-close,[data-close],#customerInfoClose';
  function isCloseX(el) {
    if (el.classList.contains('ux-x') || el.closest('.uxd-ov')) return false;
    var oc = el.getAttribute('onclick') || '';
    var named = el.matches(NAMED) || /(^|\s)(đóng|close)/i.test(el.getAttribute('aria-label') || '');
    var fn = /\b(close|hide|dismiss)[A-Za-z]*\s*\(|toggleCart\s*\(/.test(oc);
    if (!named && !fn) return false;
    var t = (el.textContent || '').replace(/\s+/g, '');
    if (GLYPH.test(t)) return true;
    return !t && !!(el.querySelector('.fa-times,.fa-xmark') || el.matches('.fa-times,.fa-xmark'));
  }
  var queued = false;
  function upgrade() {
    queued = false;
    var list = document.querySelectorAll('button,i.fa-times[onclick],i.fa-xmark[onclick],.close-modal,[data-k="x"]'), i, el;
    for (i = 0; i < list.length; i++) {
      el = list[i];
      if (!isCloseX(el)) continue;
      el.classList.add('ux-x');
      if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Đóng');
      if (!el.title) el.title = 'Đóng (Esc)';
    }
  }
  function queue() { if (!queued) { queued = true; (window.requestAnimationFrame || setTimeout)(upgrade); } }
  function start() {
    upgrade();
    try { new MutationObserver(queue).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* chạm ra ngoài để đóng */
  var downT = null;
  document.addEventListener('pointerdown', function (e) { downT = e.target; }, true);
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || (downT && downT !== t)) return;       // nhấn ở chỗ khác rồi thả ra đây: bỏ qua
    // Xem / xuất hóa đơn (dashboard + store): vùng tối quanh thanh công cụ và tờ hóa đơn
    var inv = document.getElementById('invoiceModal');
    if (inv && inv.style.display !== 'none' && inv.contains(t)) {
      var wrap = inv.firstElementChild;
      if (t === inv || t === wrap || (wrap && t === wrap.lastElementChild)) {
        if (typeof window.closeInvoiceModal === 'function') window.closeInvoiceModal();
        return;
      }
    }
    // Cửa sổ "Link cửa hàng"
    if (t.classList && t.classList.contains('lk-ov')) { var x = t.querySelector('.lk-x'); if (x) x.click(); return; }
    // Thông báo sắp hết hàng
    if (t.id === 'lowStockNotice') t.remove();
  }, false);
})();
