/* =========================================================
   UX-SHIP.JS - S-STORES
   Tính phí vận chuyển dùng chung cho store.html và dashboard.html.
   Cấu hình lưu tại stores/{storeId}/storeInfo/shipping:
     defaultType: loại mặc định cho cả shop: 'free' | 'goods' | 'food'
   Sản phẩm: shipType '' (theo shop) | 'free' (miễn phí) | 'goods' (cân nặng + km) | 'food' (km), weight (kg)
   ========================================================= */
(function () {
  'use strict';
  if (window.UXShip) return;

  var DEFAULTS = {
    mode: 'calc',
    foodPerKm: 8000,          // đồ ăn: 8.000đ / km
    flatFee: 15000,
    defaultType: 'goods',     // loại cho sản phẩm shop chưa chọn
    maxKm: 0,                 // 0 = không giới hạn
    goods: {
      baseKg: 0.5, stepKg: 0.5, perStep: 5000,   // cộng thêm mỗi 0,5kg sau mức khởi điểm
      localKm: 30, localBase: 20000,             // nội tỉnh / nội thành
      nearKm: 150, nearBase: 30000,              // liên tỉnh gần
      farBase: 40000                             // liên miền / đường dài
    },
    lat: null, lng: null
  };

  // ===== Tỉnh / thành (34 đơn vị sau sắp xếp 2025) =====
  // [mã, tên hiển thị, [tên cũ/viết khác để nhận diện địa chỉ, không dấu, chữ thường]]
  var PROV_RAW = [
    ['hanoi','Hà Nội',[]], ['hue','Huế',['thua thien hue','thua thien']], ['haiphong','Hải Phòng',['hai duong']],
    ['danang','Đà Nẵng',['quang nam']], ['hcm','TP. Hồ Chí Minh',['ho chi minh','tp hcm','tphcm','hcm','sai gon','binh duong','ba ria','vung tau']],
    ['cantho','Cần Thơ',['soc trang','hau giang']], ['tuyenquang','Tuyên Quang',['ha giang']], ['laocai','Lào Cai',['yen bai']],
    ['thainguyen','Thái Nguyên',['bac kan','bac can']], ['phutho','Phú Thọ',['vinh phuc','hoa binh']], ['bacninh','Bắc Ninh',['bac giang']],
    ['hungyen','Hưng Yên',['thai binh']], ['ninhbinh','Ninh Bình',['ha nam','nam dinh']], ['quangtri','Quảng Trị',['quang binh']],
    ['quangngai','Quảng Ngãi',['kon tum']], ['gialai','Gia Lai',['binh dinh']], ['khanhhoa','Khánh Hòa',['ninh thuan']],
    ['lamdong','Lâm Đồng',['dak nong','dac nong','binh thuan']], ['daklak','Đắk Lắk',['dak lak','dac lac','phu yen']],
    ['dongnai','Đồng Nai',['binh phuoc']], ['tayninh','Tây Ninh',['long an']], ['vinhlong','Vĩnh Long',['ben tre','tra vinh']],
    ['dongthap','Đồng Tháp',['tien giang']], ['camau','Cà Mau',['bac lieu']], ['angiang','An Giang',['kien giang']],
    ['caobang','Cao Bằng',[]], ['langson','Lạng Sơn',[]], ['laichau','Lai Châu',[]], ['dienbien','Điện Biên',[]], ['sonla','Sơn La',[]],
    ['quangninh','Quảng Ninh',[]], ['thanhhoa','Thanh Hóa',[]], ['nghean','Nghệ An',[]], ['hatinh','Hà Tĩnh',[]]
  ];
  // Tỉnh giáp ranh (một chiều, code tự đối xứng). Chỉ là gợi ý, shop chỉnh được.
  var PROV_ADJ = {
    hanoi:['thainguyen','phutho','bacninh','hungyen','ninhbinh'], haiphong:['quangninh','bacninh','hungyen'], quangninh:['bacninh','langson'],
    bacninh:['langson','thainguyen','hungyen'], hungyen:['ninhbinh'], ninhbinh:['phutho','thanhhoa'], thanhhoa:['phutho','sonla','nghean'],
    nghean:['hatinh'], hatinh:['quangtri'], quangtri:['hue'], hue:['danang'], danang:['quangngai'], quangngai:['gialai'], gialai:['daklak'],
    daklak:['khanhhoa','lamdong'], khanhhoa:['lamdong'], lamdong:['dongnai','hcm'], dongnai:['hcm','tayninh'], hcm:['tayninh','dongthap'],
    tayninh:['dongthap'], dongthap:['vinhlong','angiang','cantho'], vinhlong:['cantho'], cantho:['angiang','camau'], angiang:['camau'],
    langson:['thainguyen','caobang'], caobang:['thainguyen','tuyenquang'], thainguyen:['tuyenquang','phutho'], tuyenquang:['phutho','laocai'],
    phutho:['laocai','sonla'], laocai:['sonla','laichau'], sonla:['laichau','dienbien'], laichau:['dienbien']
  };
  var PROVINCES = PROV_RAW.map(function (p) { return { code: p[0], name: p[1] }; });
  var PROV_BY = {}; PROVINCES.forEach(function (p) { PROV_BY[p.code] = p; });
  var NEIGH = {};
  Object.keys(PROV_ADJ).forEach(function (a) {
    NEIGH[a] = NEIGH[a] || [];
    PROV_ADJ[a].forEach(function (b) { NEIGH[b] = NEIGH[b] || []; if (NEIGH[a].indexOf(b) < 0) NEIGH[a].push(b); if (NEIGH[b].indexOf(a) < 0) NEIGH[b].push(a); });
  });
  function neighbors(code) { return (NEIGH[code] || []).slice(); }
  function provinceName(code) { return PROV_BY[code] ? PROV_BY[code].name : ''; }
  function plain(t) {
    return ' ' + String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  var PROV_KEYS = [];
  PROV_RAW.forEach(function (p) {
    [p[1]].concat(p[2]).forEach(function (k) { PROV_KEYS.push({ code: p[0], key: plain(k) }); });
  });
  // Tìm tỉnh trong chuỗi địa chỉ (lấy tỉnh xuất hiện cuối cùng vì tỉnh thường nằm cuối địa chỉ). Không thấy -> null.
  function detectProvince(text) {
    var t = plain(text), best = null, pos = -1;
    PROV_KEYS.forEach(function (k) {
      var i = t.lastIndexOf(k.key);
      if (i >= 0 && (i > pos || (i === pos && best && k.key.length > best.len))) { pos = i; best = { code: k.code, len: k.key.length }; }
    });
    return best ? best.code : null;
  }
  /* ===== GOONG API (ưu tiên) -> OpenStreetMap / OSRM (dự phòng tự động) =====
     Có key: gọi Goong trước (Geocode, DistanceMatrix). Hết hạn mức (429), key lỗi/bị chặn (401/403), mất mạng,
     quá 5 giây hoặc Goong báo lỗi máy chủ -> yêu cầu đó tự chuyển sang OSM/OSRM, đồng thời tạm ngừng gọi Goong
     (lưu localStorage, hết thời gian tự thử lại) để khách không phải chờ timeout ở mọi lần bấm.
     Không có key: chạy y như cũ (chỉ OSM/OSRM).
     KEY Goong (API) KHÔNG nằm trong file này: nằm ở biến môi trường GOONG_KEY trên Vercel, trình duyệt gọi /api/goong (xem api/goong.js)
     và server gắn key rồi gọi Goong. Vì vậy F12 không thấy key. */
  var GOONG_PROXY = '/api/goong';
  var GOONG_VEHICLE = 'bike';                       // car | bike | taxi | truck | hd (shipper đi xe máy nên mặc định 'bike')
  var K_GOFF = 'ux_goong_off', K_GCACHE = 'ux_geo_cache';
  var goongOff = { until: 0, reason: '', n: 0 };
  var lastSrc = { geocode: '', road: '', province: '' };   // nguồn của lần gọi gần nhất: 'goong' | 'osm' | 'osrm' | 'google' | 'est'
  try { var so = JSON.parse(localStorage.getItem(K_GOFF) || 'null'); if (so && so.until) goongOff = so; } catch (e) {}

  function goongKey() { return GOONG_PROXY; }   // key thật ở server; luôn "có" vì đi qua proxy
  function goongSave() { try { localStorage.setItem(K_GOFF, JSON.stringify(goongOff)); } catch (e) {} }
  function goongTrip(kind) {
    var n = kind === 'quota' ? (goongOff.n || 0) + 1 : (goongOff.n || 0), ms;
    if (kind === 'quota') ms = Math.min(6 * 3600e3, 5 * 60e3 * Math.pow(2, n - 1));   // 5 phút, 10, 20... tối đa 6 giờ
    else if (kind === 'auth') ms = 6 * 3600e3;
    else ms = 60e3;
    goongOff = { until: Date.now() + ms, reason: kind, n: n };
    goongSave();
  }
  function goongUsable() { return !!goongKey() && Date.now() >= goongOff.until && navigator.onLine !== false; }
  function setGoongKey() { goongOff = { until: 0, reason: '', n: 0 }; goongSave(); }   // chỉ xóa trạng thái tạm ngừng; key đặt trên Vercel

  // null = Goong không dùng được (đã chuyển dự phòng); ngược lại trả về JSON (có thể là danh sách rỗng)
  function goongGet(path, params) {
    if (!goongUsable()) return Promise.resolve(null);
    var q = 'path=' + encodeURIComponent(path) + '&' + Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { ctl && ctl.abort(); }, 5000);
    return fetch(GOONG_PROXY + '?' + q, ctl ? { signal: ctl.signal } : {})
      .then(function (r) {
        clearTimeout(t);
        if (r.status === 429) { goongTrip('quota'); return null; }
        if (r.status === 401 || r.status === 403) { goongTrip('auth'); return null; }
        if (r.status >= 500) { goongTrip('net'); return null; }
        if (!r.ok) return { results: [], rows: [] };                  // 400/404: yêu cầu không hợp lệ -> coi như không có kết quả
        return r.json().then(function (j) {
          var st = j && j.status;
          if (st === 'OVER_QUERY_LIMIT') { goongTrip('quota'); return null; }
          if (st === 'REQUEST_DENIED') { goongTrip('auth'); return null; }
          if (goongOff.n) { goongOff.n = 0; goongSave(); }            // chạy tốt trở lại -> xóa mức phạt
          return j || { results: [], rows: [] };
        });
      })
      .catch(function () { clearTimeout(t); goongTrip('net'); return null; });
  }

  // Bộ nhớ đệm kết quả Goong (30 ngày, tối đa 80 mục) để tiết kiệm hạn mức miễn phí
  var memCache = {};
  function cacheGet(k) {
    if (memCache[k] !== undefined) return memCache[k];
    try { var e = JSON.parse(localStorage.getItem(K_GCACHE) || '{}')[k]; if (e && Date.now() - e[0] < 30 * 864e5) { memCache[k] = e[1]; return e[1]; } } catch (x) {}
    return undefined;
  }
  function cacheSet(k, v) {
    memCache[k] = v;
    try {
      var o = JSON.parse(localStorage.getItem(K_GCACHE) || '{}'); o[k] = [Date.now(), v];
      var ks = Object.keys(o);
      if (ks.length > 80) ks.sort(function (a, b) { return o[a][0] - o[b][0]; }).slice(0, ks.length - 80).forEach(function (x) { delete o[x]; });
      localStorage.setItem(K_GCACHE, JSON.stringify(o));
    } catch (x) {}
  }
  function goongStatus() {
    var left = Math.max(0, goongOff.until - Date.now());
    return { hasKey: !!goongKey(), active: goongUsable(), pausedReason: left ? goongOff.reason : '', pausedSeconds: Math.ceil(left / 1000), last: lastSrc, map: { hasKey: !!mapKey(), active: mapUsable(), pausedReason: Math.max(0, mapOff.until - Date.now()) ? mapOff.reason : '', pausedSeconds: Math.ceil(Math.max(0, mapOff.until - Date.now()) / 1000) } };
  }

  // Tỉnh của một điểm trên bản đồ. Goong trước, lỗi/không ra tỉnh -> OpenStreetMap. Lỗi/quá 6 giây -> null.
  function reverseProvince(lat, lng) {
    var k = 'gr:' + lat.toFixed(3) + ',' + lng.toFixed(3), c = cacheGet(k);
    if (c) { lastSrc.province = 'goong'; return Promise.resolve(c); }
    return goongGet('/Geocode', { latlng: lat + ',' + lng }).then(function (j) {
      var r = j && j.results && j.results[0]; if (!r) return null;
      var txt = (r.address_components || []).map(function (a) { return a.long_name; }).concat(r.formatted_address || '').filter(Boolean).join(', ');
      return detectProvince(txt);
    }).then(function (code) {
      if (code) { cacheSet(k, code); lastSrc.province = 'goong'; return code; }
      return osmReverseProvince(lat, lng).then(function (p) { lastSrc.province = p ? 'osm' : ''; return p; });
    });
  }
  function osmReverseProvince(lat, lng) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { ctl && ctl.abort(); }, 6000);
    return fetch('https://nominatim.openstreetmap.org/reverse?format=json&zoom=5&accept-language=vi&lat=' + lat + '&lon=' + lng, ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); var a = (j && j.address) || {}; return detectProvince([a.state, a.city, a.province, j && j.display_name].filter(Boolean).join(', ')); })
      .catch(function () { clearTimeout(t); return null; });
  }

  function num(v, d) { v = parseFloat(v); return isFinite(v) && v >= 0 ? v : d; }

  function cfg(info) {
    var s = (info && info.shipping) || {}, g = s.goods || {}, D = DEFAULTS, DG = D.goods;
    return {
      mode: 'calc',
      foodPerKm: num(s.foodPerKm, D.foodPerKm),
      flatFee: num(s.flatFee, D.flatFee),
      defaultType: ['free', 'food', 'goods'].indexOf(s.defaultType) >= 0 ? s.defaultType : (s.mode === 'free' ? 'free' : 'goods'),
      maxKm: num(s.maxKm, 0),
      lat: isFinite(parseFloat(s.lat)) ? parseFloat(s.lat) : null,
      lng: isFinite(parseFloat(s.lng)) ? parseFloat(s.lng) : null,
      goods: {
        baseKg: num(g.baseKg, DG.baseKg) || DG.baseKg, stepKg: num(g.stepKg, DG.stepKg) || DG.stepKg,
        perStep: num(g.perStep, DG.perStep),
        localKm: num(g.localKm, DG.localKm), localBase: num(g.localBase, DG.localBase),
        nearKm: num(g.nearKm, DG.nearKm), nearBase: num(g.nearBase, DG.nearBase), farBase: num(g.farBase, DG.farBase),
        homeProvince: PROV_BY[g.homeProvince] ? g.homeProvince : '',
        nearProvinces: PROV_BY[g.homeProvince] ? (Array.isArray(g.nearProvinces) ? g.nearProvinces.filter(function (x) { return PROV_BY[x] && x !== g.homeProvince; }) : neighbors(g.homeProvince)) : []
      }
    };
  }

  function haversine(a, b, c, d) {
    var R = 6371, r = Math.PI / 180, dLat = (c - a) * r, dLng = (d - b) * r;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  // Đường chim bay x 1.3 ≈ quãng đường thực tế
  function roadKm(a, b, c, d) { return Math.max(0.1, Math.round(haversine(a, b, c, d) * 1.3 * 10) / 10); }
  function round500(n) { return Math.round(n / 500) * 500; }

  /* lines: [{type:'food'|'goods', weight:kg(1 đơn vị), qty}] */
  function calc(c, distanceKm, lines, custProv) {
    var food = 0, goodsW = 0, hasFood = false, hasGoods = false;
    (lines || []).forEach(function (l) {
      if (l.type === 'free') return;
      if (l.type === 'food') hasFood = true;
      else { hasGoods = true; goodsW += (l.weight || 0) * (l.qty || 1); }
    });
    var res = { distanceKm: distanceKm, weightKg: Math.round(goodsW * 100) / 100, foodFee: 0, goodsFee: 0, fee: 0, blocked: false, zone: '' };
    if (c.maxKm > 0 && distanceKm > c.maxKm) { res.blocked = true; return res; }
    if (hasFood) res.foodFee = Math.ceil(distanceKm * c.foodPerKm / 1000) * 1000;
    if (hasGoods) {
      var g = c.goods, base;
      if (g.homeProvince && custProv && PROV_BY[custProv]) {
        // Shop đã chọn tỉnh: phân vùng theo tỉnh của khách
        if (custProv === g.homeProvince) { base = g.localBase; res.zone = 'Nội tỉnh'; }
        else if (g.nearProvinces.indexOf(custProv) >= 0) { base = g.nearBase; res.zone = 'Liên tỉnh gần'; }
        else { base = g.farBase; res.zone = 'Đường dài'; }
        res.province = custProv;
      }
      else if (distanceKm <= g.localKm) { base = g.localBase; res.zone = 'Nội tỉnh / nội thành'; }
      else if (distanceKm <= g.nearKm) { base = g.nearBase; res.zone = 'Liên tỉnh gần'; }
      else { base = g.farBase; res.zone = 'Đường dài'; }
      var steps = Math.ceil(Math.max(0, goodsW - g.baseKg) / g.stepKg - 1e-9);
      res.goodsFee = base + steps * g.perStep;
      res.base = base; res.steps = steps; res.perStep = g.perStep;
    }
    // Một chuyến giao duy nhất: lấy mức phí cao hơn giữa phần đồ ăn và phần hàng hóa
    res.fee = round500(Math.max(res.foodFee, res.goodsFee));
    return res;
  }

  function gps() {
    return new Promise(function (ok, no) {
      if (!navigator.geolocation) return no(new Error('Thiết bị không hỗ trợ định vị'));
      navigator.geolocation.getCurrentPosition(
        function (p) { ok({ lat: p.coords.latitude, lng: p.coords.longitude }); },
        function (e) { no(new Error(e && e.code === 1 ? 'Bạn chưa cho phép truy cập vị trí' : 'Không lấy được vị trí')); },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
    });
  }

  // Tìm tọa độ từ địa chỉ: Goong trước, không dùng được / không ra kết quả -> OpenStreetMap Nominatim
  // (Nominatim giới hạn ~1 yêu cầu/giây nên các lần thử cách nhau 1,1 giây).
  // level: 'exact' (đúng địa chỉ) | 'street' (chỉ tìm được tên đường) | 'area' (chỉ tìm được khu vực)
  function geocode(address) {
    var parts = String(address || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) return Promise.reject(new Error('Chưa có địa chỉ'));
    var tries = [{ q: parts.join(', '), level: 'exact' }];
    var street = parts[0].replace(/^(số\s*)?[\d\/\-a-z]*\d[\d\/\-a-z]*\s+/i, '').replace(/^(đường|đ\.?)\s+/i, '').trim();
    if (street && street !== parts[0]) {
      tries.push({ q: [street].concat(parts.slice(1)).join(', '), level: 'street' });
      if (parts.length > 2) tries.push({ q: [street].concat(parts.slice(-2)).join(', '), level: 'street' });
    }
    if (parts.length > 1) tries.push({ q: parts.slice(-2).join(', '), level: 'area' });
    var seen = {}, list = tries.filter(function (t) { if (seen[t.q]) return false; seen[t.q] = 1; return true; });
    function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

    function viaGoong() {
      var i = 0;
      function step() {
        if (i >= list.length) return Promise.resolve(null);
        var t = list[i++];
        return goongForward(t.q).then(function (g) {
          if (g) return { lat: g.lat, lng: g.lng, level: t.level, approx: t.level !== 'exact', found: g.found || t.q, source: 'goong' };
          if (g === null) return null;          // Goong không dùng được -> chuyển OSM
          return step();                        // Goong chạy bình thường nhưng không có kết quả -> thử cách hỏi lỏng hơn
        });
      }
      return goongUsable() ? step() : Promise.resolve(null);
    }
    function viaOsm() {
      var idx = 0;
      function next() {
        if (idx >= list.length) return Promise.reject(new Error('Không tìm thấy địa chỉ này trên bản đồ'));
        var t = list[idx++];
        return (idx > 1 ? wait(1100) : Promise.resolve())
          .then(function () { return fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&accept-language=vi&q=' + encodeURIComponent(t.q)); })
          .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
          .then(function (a) { return a && a[0] ? { lat: parseFloat(a[0].lat), lng: parseFloat(a[0].lon), level: t.level, approx: t.level !== 'exact', found: a[0].display_name || t.q, source: 'osm' } : next(); },
                function () { throw new Error('Không kết nối được dịch vụ tìm địa chỉ. Hãy thử lại sau ít giây hoặc kéo bản đồ để chọn vị trí.'); });
      }
      return next();
    }
    return viaGoong().then(function (r) { if (r) { lastSrc.geocode = 'goong'; return r; } return viaOsm().then(function (o) { lastSrc.geocode = 'osm'; return o; }); });
  }
  function goongForward(q) {
    var k = 'gf:' + q.toLowerCase(), c = cacheGet(k);
    if (c) return Promise.resolve(c);
    return goongGet('/Geocode', { address: q }).then(function (j) {
      if (j === null) return null;
      var r = j.results && j.results[0], l = r && r.geometry && r.geometry.location;
      var lat = l && parseFloat(l.lat), lng = l && parseFloat(l.lng);
      if (!(lat >= 8 && lat <= 24 && lng >= 102 && lng <= 110)) return false;     // ngoài lãnh thổ VN -> coi như không tìm thấy
      var hit = { lat: lat, lng: lng, found: r.formatted_address || q };
      cacheSet(k, hit); return hit;
    });
  }

  // Đọc tọa độ từ chuỗi người dùng dán: "15.08469, 108.82734", link Google Maps (@lat,lng hoặc !3d..!4d..),
  // hoặc dạng độ-phút-giây 15°05'04.9"N 108°49'38.4"E. Không hiểu thì trả null.
  function parseCoords(text) {
    var t = String(text || '').trim(); if (!t) return null;
    try { t = decodeURIComponent(t.replace(/\+/g, ' ')); } catch (e) {}
    var m, lat, lng;
    function ok(a, b) { return isFinite(a) && isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: a, lng: b } : null; }
    m = t.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (m) return ok(parseFloat(m[1]), parseFloat(m[2]));
    m = t.match(/@(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (m) return ok(parseFloat(m[1]), parseFloat(m[2]));
    var dms = /(\d+(?:\.\d+)?)\s*°\s*(?:(\d+(?:\.\d+)?)\s*['′]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|″|'')\s*)?([NSEW])/gi, r = [], x;
    while ((x = dms.exec(t))) {
      var v = parseFloat(x[1]) + (x[2] ? parseFloat(x[2]) / 60 : 0) + (x[3] ? parseFloat(x[3]) / 3600 : 0);
      if (/[SW]/i.test(x[4])) v = -v;
      r.push({ v: v, d: x[4].toUpperCase() });
    }
    if (r.length === 2) {
      var la = r.filter(function (o) { return o.d === 'N' || o.d === 'S'; })[0], lo = r.filter(function (o) { return o.d === 'E' || o.d === 'W'; })[0];
      if (la && lo) return ok(la.v, lo.v);
    }
    m = t.match(/(-?\d{1,3}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)/);
    if (m) return ok(parseFloat(m[1]), parseFloat(m[2]));
    return null;
  }

  // ===== Quãng đường lái xe thực tế =====
  // Ưu tiên Google Maps (RouteMatrix, thay cho DistanceMatrixService cũ) nếu có API key; lỗi/không có key thì dùng OSRM (miễn phí).
  // Dán API key vào GOOGLE_MAPS_KEY bên dưới (hoặc đặt window.UX_GMAPS_KEY trước khi tải file này).
  var GOOGLE_MAPS_KEY = '';
  var googleBad = false, googleP = null;
  function gKey() { return GOOGLE_MAPS_KEY || window.UX_GMAPS_KEY || ''; }
  window.gm_authFailure = function () { googleBad = true; };   // key sai / chưa bật API / chặn referrer -> tự về OSRM

  function loadGoogle() {
    if (window.google && google.maps && google.maps.importLibrary) return Promise.resolve();
    if (googleP) return googleP;
    googleP = new Promise(function (res, rej) {
      window.__uxGmapsReady = function () { res(); };
      var sc = document.createElement('script');
      sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(gKey()) + '&v=weekly&loading=async&language=vi&region=VN&callback=__uxGmapsReady';
      sc.async = true;
      sc.onerror = function () { googleP = null; rej(new Error('gmaps')); };
      document.head.appendChild(sc);
    });
    return googleP;
  }

  function googleRoad(a, b, c, d) {
    if (!gKey() || googleBad) return Promise.resolve(null);
    var timeout = new Promise(function (r) { setTimeout(function () { r(null); }, 8000); });
    var work = loadGoogle()
      .then(function () { return google.maps.importLibrary('routes'); })
      .then(function (lib) {
        return lib.RouteMatrix.computeRouteMatrix({
          origins: [{ lat: a, lng: b }], destinations: [{ lat: c, lng: d }],
          travelMode: 'DRIVING', fields: ['distanceMeters', 'durationMillis']
        });
      })
      .then(function (r) {
        var row = r && r.matrix && r.matrix.rows && r.matrix.rows[0];
        var it = row && row.items && row.items[0];
        var m = it && it.distanceMeters;
        return m > 0 ? Math.max(0.1, Math.round(m / 100) / 10) : null;
      })
      .catch(function () { return null; });
    return Promise.race([work, timeout]);
  }

  function osrmRoad(a, b, c, d) {
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { ctl && ctl.abort(); }, 6000);
    return fetch('https://router.project-osrm.org/route/v1/driving/' + b + ',' + a + ';' + d + ',' + c + '?overview=false', ctl ? { signal: ctl.signal } : {})
      .then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); var m = j && j.routes && j.routes[0] && j.routes[0].distance; return m > 0 ? Math.max(0.1, Math.round(m / 100) / 10) : null; })
      .catch(function () { clearTimeout(t); return null; });
  }

  // Quãng đường: Goong DistanceMatrix -> Google (nếu có key) -> OSRM. Cả ba lỗi -> null.
  function goongRoad(a, b, c, d) {
    var k = 'gd:' + [a, b, c, d].map(function (x) { return x.toFixed(5); }).join(',') + GOONG_VEHICLE, ch = cacheGet(k);
    if (ch) return Promise.resolve(ch);
    return goongGet('/DistanceMatrix', { origins: a + ',' + b, destinations: c + ',' + d, vehicle: GOONG_VEHICLE }).then(function (j) {
      var e = j && j.rows && j.rows[0] && j.rows[0].elements && j.rows[0].elements[0];
      var m = e && e.status === 'OK' && e.distance && e.distance.value;
      if (!(m > 0)) return null;
      var km = Math.max(0.1, Math.round(m / 100) / 10); cacheSet(k, km); return km;
    });
  }

  // Trả về số km (đường đi thực tế) hoặc null -> nơi gọi tự dùng số ước tính đường chim bay x 1,3
  function road(a, b, c, d) {
    return goongRoad(a, b, c, d).then(function (km) {
      if (km) { lastSrc.road = 'goong'; return km; }
      return googleRoad(a, b, c, d).then(function (gk) {
        if (gk) { lastSrc.road = 'google'; return gk; }
        return osrmRoad(a, b, c, d).then(function (ok) { lastSrc.road = ok ? 'osrm' : 'est'; return ok; });
      });
    });
  }
  function setGoogleKey(k) { GOOGLE_MAPS_KEY = String(k || ''); googleBad = false; }

  // ===== Bản đồ chọn ghim (Leaflet + OpenStreetMap / ảnh vệ tinh Esri), dùng chung dashboard & store =====
  var leafletP = null;
  function loadLeaflet() {
    if (window.L && window.L.map) return Promise.resolve();
    if (leafletP) return leafletP;
    leafletP = new Promise(function (res, rej) {
      var css = document.createElement('link'); css.rel = 'stylesheet';
      css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(css);
      var sc = document.createElement('script');
      sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
      sc.onload = function () { res(); };
      sc.onerror = function () { leafletP = null; rej(new Error('Không tải được bản đồ, hãy kiểm tra mạng')); };
      document.head.appendChild(sc);
    });
    return leafletP;
  }

  /* ===== BẢN ĐỒ CHỌN GHIM: Goong Map (chính) -> OpenStreetMap -> Esri -> CARTO (dự phòng) =====
     Goong Map dùng goong-js (vector/WebGL) với Maptiles key. Chuyển sang Leaflet + ô OpenStreetMap khi:
       - không tải được goong-js, máy không hỗ trợ WebGL, hoặc bản đồ không lên sau 9 giây;
       - hết hạn mức (429), key sai/bị chặn (401/403), hoặc ô bản đồ liên tục lỗi (cả giữa chừng lúc đang dùng).
     Sau lỗi sẽ tạm ngừng Goong Map (lưu localStorage) rồi tự thử lại. Nếu OSM cũng hỏng thì sang Esri, rồi CARTO.
     Goong không có lớp vệ tinh nên lớp "Vệ tinh" luôn dùng ảnh Esri. */
  /* Maptiles key BẮT BUỘC nằm ở trình duyệt (bản đồ tải ô trực tiếp từ tiles.goong.io) nên F12 vẫn thấy được.
     Cách an toàn: tạo key MỚI, vào trang quản lý key Goong và GIỚI HẠN TÊN MIỀN (s-stores.vercel.app).
     Dán key mới vào dưới đây (để trống thì bản đồ tự dùng OpenStreetMap). */
  var GOONG_MAPTILES_KEY = '';
  var GOONG_JS = 'https://cdn.jsdelivr.net/npm/@goongmaps/goong-js@1.0.9/dist/goong-js';
  var GOONG_STYLE = 'https://tiles.goong.io/assets/goong_map_web.json';
  var SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  var SAT_STYLE = { version: 8, sources: { sat: { type: 'raster', tiles: [SAT_URL], tileSize: 256, maxzoom: 18, attribution: 'Esri' } }, layers: [{ id: 'sat', type: 'raster', source: 'sat' }] };
  var STREET_CHAIN = [
    { name: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', att: '&copy; OpenStreetMap' },
    { name: 'Esri', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', att: 'Esri' },
    { name: 'CARTO', url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', att: '&copy; OpenStreetMap &copy; CARTO', sub: 'abcd' }
  ];
  var PIN_HTML = '<div style="width:34px;height:34px;cursor:grab"><i class="fas fa-location-dot" style="font-size:34px;color:#f43f5e;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))"></i></div>';
  var K_MOFF = 'ux_gmap_off', mapOff = { until: 0, reason: '', n: 0 }, noGL = false, goongJsP = null;
  try { var mo = JSON.parse(localStorage.getItem(K_MOFF) || 'null'); if (mo && mo.until) mapOff = mo; } catch (e) {}
  function mapKey() { return GOONG_MAPTILES_KEY || window.UX_GOONG_MAPTILES_KEY || ''; }
  function mapTrip(kind) {
    var n = kind === 'quota' ? (mapOff.n || 0) + 1 : (mapOff.n || 0), ms;
    if (kind === 'quota') ms = Math.min(6 * 3600e3, 5 * 60e3 * Math.pow(2, n - 1)); else if (kind === 'auth') ms = 6 * 3600e3; else ms = 60e3;
    mapOff = { until: Date.now() + ms, reason: kind, n: n };
    try { localStorage.setItem(K_MOFF, JSON.stringify(mapOff)); } catch (e) {}
  }
  function mapUsable() { return !!mapKey() && !noGL && Date.now() >= mapOff.until && navigator.onLine !== false; }
  function setGoongMapKey(k) { GOONG_MAPTILES_KEY = String(k || ''); mapOff = { until: 0, reason: '', n: 0 }; try { localStorage.removeItem(K_MOFF); } catch (e) {} }

  function loadGoongJs() {
    if (window.goongjs) return Promise.resolve();
    if (goongJsP) return goongJsP;
    goongJsP = new Promise(function (res, rej) {
      var done = false, t = setTimeout(function () { if (!done) { done = true; goongJsP = null; rej(new Error('timeout')); } }, 10000);
      if (!document.getElementById('uxGoongCss')) {
        var css = document.createElement('link'); css.id = 'uxGoongCss'; css.rel = 'stylesheet'; css.href = GOONG_JS + '.css'; document.head.appendChild(css);
      }
      var sc = document.createElement('script'); sc.src = GOONG_JS + '.js'; sc.async = true;
      sc.onload = function () { if (done) return; done = true; clearTimeout(t); res(); };
      sc.onerror = function () { if (done) return; done = true; clearTimeout(t); goongJsP = null; rej(new Error('load')); };
      document.head.appendChild(sc);
    });
    return goongJsP;
  }

  // Engine = { name, view(lat,lng,zoom), marker(lat,lng), layer('street'|'sat'), destroy() }. zoom theo thang Leaflet (goong-js = zoom - 1).
  // cb = { click(lat,lng), drag(lat,lng), label(text), fail(kind) }.
  function goongMapEngine(el, st, cb) {
    return loadGoongJs().then(function () {
      if (!(goongjs.supported && goongjs.supported())) { noGL = true; throw new Error('webgl'); }
      goongjs.accessToken = mapKey();
      return new Promise(function (resolve, reject) {
        var map, marker = null, loaded = false, dead = false, bad = 0, timer;
        function styleOf(l) { return l === 'sat' ? SAT_STYLE : GOONG_STYLE; }
        function die(kind, msg) {
          if (dead) return; dead = true; clearTimeout(timer);
          mapTrip(kind);
          try { map.remove(); } catch (e) {}
          if (loaded) cb.fail(kind); else reject(new Error(msg || kind));
        }
        var engine = {
          name: 'goong',
          view: function (lat, lng, z) { if (!dead) map.easeTo({ center: [lng, lat], zoom: z - 1, duration: 600 }); },
          marker: function (lat, lng) {
            if (dead) return;
            if (!marker) {
              var d = document.createElement('div'); d.innerHTML = PIN_HTML;
              marker = new goongjs.Marker({ element: d.firstChild, draggable: true, anchor: 'bottom' }).setLngLat([lng, lat]).addTo(map);
              marker.on('dragend', function () { var p = marker.getLngLat(); cb.drag(p.lat, p.lng); });
            } else marker.setLngLat([lng, lat]);
          },
          layer: function (l) { if (!dead) map.setStyle(styleOf(l)); },
          destroy: function () { dead = true; clearTimeout(timer); try { map.remove(); } catch (e) {} }
        };
        try { map = new goongjs.Map({ container: el, style: styleOf(st.layer), center: [st.lng, st.lat], zoom: Math.max(0, st.zoom - 1) }); }
        catch (e) { noGL = true; reject(e); return; }
        timer = setTimeout(function () { die('net', 'timeout'); }, 9000);
        map.on('load', function () { if (dead || loaded) return; loaded = true; clearTimeout(timer); cb.label(st.layer === 'sat' ? 'Esri vệ tinh' : 'Goong Map'); resolve(engine); });
        map.on('data', function (e) { if (e && e.tile && e.dataType === 'source') bad = 0; });
        map.on('error', function (ev) {
          var er = ev && ev.error, s = er && er.status;
          var kind = s === 429 ? 'quota' : (s === 401 || s === 403) ? 'auth' : 'net';
          if (!loaded) { if (kind !== 'net' || !(ev && (ev.tile || ev.sourceId))) die(kind); return; }
          if (ev && ev.tile && ++bad >= 6) die(kind);
        });
        map.on('click', function (e) { cb.click(e.lngLat.lat, e.lngLat.lng); });
        map.on('moveend', function () { var c = map.getCenter(); st.lat = c.lat; st.lng = c.lng; st.zoom = map.getZoom() + 1; });
        map.on('styledata', function () { if (loaded) cb.label(st.layer === 'sat' ? 'Esri vệ tinh' : 'Goong Map'); });
      });
    });
  }

  function leafletEngine(el, st, cb) {
    return loadLeaflet().then(function () {
      var map = L.map(el).setView([st.lat, st.lng], st.zoom);
      var sat = L.tileLayer(SAT_URL, { maxZoom: 19, maxNativeZoom: 18, attribution: 'Esri' });
      var street = null, ci = 0, marker = null;
      function mk(i) {
        var c = STREET_CHAIN[i], l = L.tileLayer(c.url, { maxZoom: 19, attribution: c.att, subdomains: c.sub || 'abc' }), bad = 0;
        l.on('tileload', function () { bad = 0; });
        l.on('tileerror', function () { if (++bad >= 6 && street === l && ci < STREET_CHAIN.length - 1) useStreet(ci + 1); });
        return l;
      }
      function useStreet(i) {
        if (street) map.removeLayer(street);
        ci = i; street = mk(i);
        if (st.layer === 'street') { street.addTo(map); cb.label(STREET_CHAIN[i].name + ' (dự phòng)'); }
      }
      function setLayer(l) {
        if (l === 'sat') { if (street) map.removeLayer(street); sat.addTo(map); cb.label('Esri vệ tinh'); }
        else { map.removeLayer(sat); street.addTo(map); cb.label(STREET_CHAIN[ci].name + ' (dự phòng)'); }
      }
      useStreet(0); setLayer(st.layer);
      map.on('click', function (e) { cb.click(e.latlng.lat, e.latlng.lng); });
      map.on('moveend', function () { var c = map.getCenter(); st.lat = c.lat; st.lng = c.lng; st.zoom = map.getZoom(); });
      setTimeout(function () { map.invalidateSize(); }, 60);
      return {
        name: 'leaflet',
        view: function (lat, lng, z) { map.setView([lat, lng], z); },
        marker: function (lat, lng) {
          if (!marker) {
            marker = L.marker([lat, lng], { icon: L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 34], html: PIN_HTML }), draggable: true }).addTo(map);
            marker.on('dragend', function () { var q = marker.getLatLng(); cb.drag(q.lat, q.lng); });
          } else marker.setLatLng([lat, lng]);
        },
        layer: setLayer,
        destroy: function () { try { map.remove(); } catch (e) {} }
      };
    });
  }

  /* opts: { title, okText, address (tự tìm để đưa bản đồ tới), lat, lng (ghim có sẵn), fallback:{lat,lng} (tâm bản đồ nếu chưa có gì) }
     Trả về Promise: {lat,lng} nếu bấm xác nhận, null nếu đóng. */
  function pickMap(opts) {
    opts = opts || {};
    if (document.getElementById('uxMapModal')) return Promise.resolve(null);
    return Promise.resolve().then(function () {
      return new Promise(function (resolve) {
        var curLat = parseFloat(opts.lat), curLng = parseFloat(opts.lng);
        var hasLoc = isFinite(curLat) && isFinite(curLng);
        var fb = opts.fallback && isFinite(parseFloat(opts.fallback.lat)) && isFinite(parseFloat(opts.fallback.lng)) ? [parseFloat(opts.fallback.lat), parseFloat(opts.fallback.lng)] : null;
        var addr = String(opts.address || '').trim();

        var ov = document.createElement('div');
        ov.id = 'uxMapModal';
        ov.innerHTML = '<style>' +
          '#uxMapModal{position:fixed;inset:0;z-index:100001;display:flex;align-items:center;justify-content:center;background:rgba(5,6,12,.7);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)}' +
          '#uxMapModal .smc{display:flex;flex-direction:column;width:min(760px,100%);height:min(680px,100vh);height:min(680px,100dvh);background:var(--ux-surface,#13141C);color:var(--ux-ink,#F4F0E8);border:1px solid var(--ux-line-2,rgba(255,255,255,.2));border-radius:18px;overflow:hidden}' +
          '#uxMapModal .smh{display:flex;justify-content:space-between;align-items:center;padding:12px 14px;font-weight:800}' +
          '#uxMapModal .smh button{background:none;border:0;color:inherit;font-size:22px;cursor:pointer;padding:2px 8px}' +
          '#uxMapModal .sms{display:flex;gap:8px;padding:0 14px 10px}' +
          '#uxMapModal .sms input{flex:1;min-width:0;padding:10px 12px;border-radius:12px;border:1px solid var(--ux-line,rgba(255,255,255,.15));background:var(--ux-surface-2,#1A1B25);color:inherit;font:inherit;font-size:14px}' +
          '#uxMapModal .smb{padding:10px 14px;border-radius:12px;border:0;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;background:var(--ux-surface-3,#252632);color:inherit;white-space:nowrap}' +
          '#uxMapModal .smb.ok{background:#10b981;color:#06231a}' +
          '#uxMapModal .smmap{position:relative;flex:1;min-height:0;background:#222}#uxMapModal .smm{position:absolute;inset:0;z-index:0}' +
          '#uxMapModal .smlay{position:absolute;top:10px;right:10px;z-index:5;padding:7px 11px;border-radius:10px;border:0;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;background:rgba(19,20,28,.9);color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.4)}' +
          '#uxMapModal .smsrc{position:absolute;left:8px;bottom:22px;z-index:5;padding:3px 8px;border-radius:8px;font-size:11px;font-weight:600;background:rgba(19,20,28,.78);color:#e5e7eb;pointer-events:none}' +
          '#uxMapModal .smf{padding:10px 14px 12px}' +
          '#uxMapModal .smf p{margin:0 0 8px;font-size:12.5px;line-height:1.45;color:var(--ux-ink-2,rgba(244,240,232,.78))}' +
          '#uxMapModal .smr{display:flex;gap:8px}#uxMapModal .smr .smb{flex:1}' +
          '@media (max-width:640px){#uxMapModal .smc{border-radius:0;height:100vh;height:100dvh}}' +
          '</style>' +
          '<div class="smc">' +
            '<div class="smh"><span><i class="fas fa-map-location-dot" style="color:#34d399"></i> ' + (opts.title || 'Chọn vị trí') + '</span><button type="button" data-k="close" aria-label="Đóng">&times;</button></div>' +
            '<div class="sms"><input data-k="q" type="text" placeholder="Tìm địa chỉ hoặc tên đường..."><button type="button" class="smb" data-k="go"><i class="fas fa-magnifying-glass"></i> Tìm</button></div>' +
            '<div class="smmap"><div class="smm" data-k="map"></div><button type="button" class="smlay" data-k="lay"></button><span class="smsrc" data-k="src"></span></div>' +
            '<div class="smf"><p data-k="msg">Chạm vào bản đồ (hoặc kéo ghim) đến đúng nhà. Bấm biểu tượng lớp ở góc phải bản đồ để xem ảnh vệ tinh, dễ nhận ra mái nhà hơn.</p>' +
            '<div class="smr"><button type="button" class="smb" data-k="gps"><i class="fas fa-location-crosshairs"></i> Vị trí của tôi</button><button type="button" class="smb ok" data-k="ok"><i class="fas fa-check"></i> ' + (opts.okText || 'Dùng vị trí này') + '</button></div></div>' +
          '</div>';
        document.body.appendChild(ov);
        var $ = function (k) { return ov.querySelector('[data-k="' + k + '"]'); };
        function say(t, err) { var m = $('msg'); m.textContent = t; m.style.color = err ? '#fb7185' : ''; }

        var st = { lat: hasLoc ? curLat : (fb ? fb[0] : 16.05), lng: hasLoc ? curLng : (fb ? fb[1] : 108.2), zoom: hasLoc ? 18 : (fb ? 15 : 6), layer: 'street' };   // zoom theo thang Leaflet
        var eng = null, pos = null, closed = false, mapEl = $('map'), layBtn = $('lay');
        function show() { say('Đã chọn: ' + pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5) + '. Kéo ghim nếu cần chỉnh, rồi bấm xác nhận.'); }
        function layText() { layBtn.innerHTML = st.layer === 'sat' ? '<i class="fas fa-map"></i> Bản đồ' : '<i class="fas fa-satellite"></i> Vệ tinh'; }
        function put(lat, lng) { pos = { lat: lat, lng: lng }; if (eng) eng.marker(lat, lng); show(); }
        function view(lat, lng, z) { st.lat = lat; st.lng = lng; st.zoom = z; if (eng) eng.view(lat, lng, z); }
        function adopt(e) { if (closed) { e.destroy(); return; } eng = e; if (pos) eng.marker(pos.lat, pos.lng); }
        var cb = {
          click: function (lat, lng) { put(lat, lng); },
          drag: function (lat, lng) { pos = { lat: lat, lng: lng }; show(); },
          label: function (t) { $('src').textContent = t; },
          fail: function () {                       // Goong Map hỏng giữa chừng -> sang bản đồ dự phòng, giữ nguyên vị trí và ghim
            if (closed || !eng || eng.name !== 'goong') return;
            eng = null; mapEl.innerHTML = '';
            say('Bản đồ Goong đang gián đoạn, đã chuyển sang bản đồ dự phòng.');
            leafletEngine(mapEl, st, cb).then(adopt, function () { say('Không tải được bản đồ, hãy kiểm tra mạng', true); });
          }
        };
        layText();
        layBtn.onclick = function () { st.layer = st.layer === 'sat' ? 'street' : 'sat'; layText(); if (eng) eng.layer(st.layer); };
        var ready = (mapUsable() ? goongMapEngine(mapEl, st, cb).catch(function () { mapEl.innerHTML = ''; return null; }) : Promise.resolve(null))
          .then(function (e) { return e || leafletEngine(mapEl, st, cb); })
          .then(function (e) { adopt(e); if (hasLoc && !pos) put(curLat, curLng); },
                function () { say('Không tải được bản đồ, hãy kiểm tra mạng. Bạn vẫn có thể bấm "Vị trí của tôi".', true); });

        function search(q, auto) {
          if (!q) return;
          say('Đang tìm...');
          geocode(q).then(function (p) {
            ready.then(function () { view(p.lat, p.lng, p.level === 'exact' ? 18 : (p.level === 'street' ? 16 : 14)); });
            say(p.level === 'exact' ? 'Đã đưa bản đồ đến địa chỉ. Hãy chạm đúng nhà để đặt ghim.' : 'Bản đồ chưa có đúng số nhà nên chỉ đưa đến ' + (p.level === 'street' ? 'đường' : 'khu vực') + ' này. Hãy phóng to và chạm đúng nhà để đặt ghim.');
          }, function (e) { say((auto ? 'Chưa tìm thấy địa chỉ. ' : '') + (e && e.message || 'Không tìm thấy'), true); });
        }
        $('q').value = addr;
        $('q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search($('q').value.trim()); } });
        $('go').onclick = function () { search($('q').value.trim()); };
        if (!hasLoc && addr) search(addr, true);

        $('gps').onclick = function () {
          say('Đang lấy vị trí của bạn...');
          gps().then(function (p) { view(p.lat, p.lng, 18); put(p.lat, p.lng); }, function (e) { say(e.message || 'Không lấy được vị trí', true); });
        };
        var done = false;
        function close(v) {
          if (done) return; done = true;
          document.removeEventListener('keydown', onKey, true);
          closed = true; try { eng && eng.destroy(); } catch (e) {} ov.remove(); resolve(v);
        }
        function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(null); } }
        document.addEventListener('keydown', onKey, true);
        $('close').onclick = function () { close(null); };
        ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(null); });
        $('ok').onclick = function () { if (!pos) { say('Hãy chạm vào bản đồ để đặt ghim trước.', true); return; } close(pos); };
      });
    });
  }

  window.UXShip = { DEFAULTS: DEFAULTS, cfg: cfg, calc: calc, roadKm: roadKm, road: road, setGoogleKey: setGoogleKey, setGoongKey: setGoongKey, setGoongMapKey: setGoongMapKey, goongStatus: goongStatus, gps: gps, geocode: geocode, PROVINCES: PROVINCES, neighbors: neighbors, provinceName: provinceName, detectProvince: detectProvince, reverseProvince: reverseProvince, pickMap: pickMap, parseCoords: parseCoords, round500: round500 };
})();
