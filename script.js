/* Shared behaviour: clock, top bar, scroll reveal, counters, plotting helpers. */
var REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

(function () {
  /* Kuala Lumpur clock */
  function tick() {
    var t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
    document.querySelectorAll('.kl-time').forEach(function (el) { el.textContent = t; });
  }
  tick(); setInterval(tick, 30000);

  /* top bar: solid after scroll, progress line, active section */
  var bar = document.querySelector('.bar'), prog = document.querySelector('.progress');
  var links = [].slice.call(document.querySelectorAll('.bar nav a[href^="#"]'));
  var targets = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.scrollY, max = document.documentElement.scrollHeight - window.innerHeight;
    if (bar) bar.classList.toggle('solid', y > 40);
    if (prog) prog.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    var cur = -1;
    targets.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < window.innerHeight * .4) cur = i; });
    links.forEach(function (a, i) { a.classList.toggle('on', i === cur); });
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* reveal on scroll */
  var rs = [].slice.call(document.querySelectorAll('.r'));
  if ('IntersectionObserver' in window && !REDUCE) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    rs.forEach(function (el) { io.observe(el); });
  } else { rs.forEach(function (el) { el.classList.add('in'); }); }

  /* count-up numbers: <b data-to="345" data-pre="~" data-suf="%"> */
  var vals = [].slice.call(document.querySelectorAll('[data-to]'));
  function fmt(el, x) { var d = +(el.dataset.dec || 0); return (el.dataset.pre || '') + x.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }) + (el.dataset.suf || ''); }
  if (!REDUCE && 'IntersectionObserver' in window) {
    var co = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; co.unobserve(e.target);
        var el = e.target, to = +el.dataset.to, st = performance.now(), dur = 1400;
        (function f(n) { var k = Math.min(1, (n - st) / dur), v = to * (1 - Math.pow(1 - k, 4)); el.textContent = fmt(el, k < 1 ? v : to); if (k < 1) requestAnimationFrame(f); })(st);
      });
    }, { threshold: .5 });
    vals.forEach(function (el) { co.observe(el); });
  }
})();

/* ---- tiny canvas plotting helpers, shared by the interactive figures ---- */
var Plot = {
  CREAM: '#F2EEE6', MUTED: 'rgba(242,238,230,.55)', FAINT: 'rgba(242,238,230,.14)', ORANGE: '#F96C25', COOL: '#5BB8F0',
  /* 0 = cool and stable, 1 = hot: cool blue, through neutral, to orange */
  heat: function (t, a) { t = Math.max(0, Math.min(1, t)); var A = t < .5 ? [91, 184, 240] : [242, 238, 230], B = t < .5 ? [242, 238, 230] : [249, 108, 37], u = t < .5 ? t * 2 : t * 2 - 1; return 'rgba(' + Math.round(A[0] + (B[0] - A[0]) * u) + ',' + Math.round(A[1] + (B[1] - A[1]) * u) + ',' + Math.round(A[2] + (B[2] - A[2]) * u) + ',' + (a == null ? 1 : a) + ')'; },
  /* size a canvas to its CSS box at device resolution; returns {ctx,w,h} in CSS px */
  fit: function (cv) {
    var r = cv.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2);
    var w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * d || cv.height !== h * d) { cv.width = w * d; cv.height = h * d; }
    var ctx = cv.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  },
  /* axes box → scale functions */
  frame: function (g, x0, x1, y0, y1, pad) {
    var L = pad[3], T = pad[0], W = g.w - pad[1] - pad[3], H = g.h - pad[0] - pad[2];
    return {
      L: L, T: T, W: W, H: H,
      x: function (v) { return L + (v - x0) / (x1 - x0) * W; },
      y: function (v) { return T + H - (v - y0) / (y1 - y0) * H; }
    };
  },
  mono: function (ctx, px) { ctx.font = (px || 11) + 'px "IBM Plex Mono", ui-monospace, Menlo, monospace'; },
  axes: function (ctx, f) {
    ctx.strokeStyle = 'rgba(242,238,230,.3)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(f.L + .5, f.T); ctx.lineTo(f.L + .5, f.T + f.H + .5); ctx.lineTo(f.L + f.W, f.T + f.H + .5); ctx.stroke();
  },
  /* run fn every animation frame while the element is on screen */
  loop: function (el, fn) {
    var vis = true, t0 = performance.now();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { vis = es[0].isIntersecting; }).observe(el);
    (function f(now) { requestAnimationFrame(f); if (vis && !document.hidden) fn(now - t0, now); })(t0);
  }
};

/* periodic-table toolkit: each page sets window.AFIF_TOOLKIT = {startIndex, groups, elements}.
   Hovering or focusing a tile previews it; clicking keeps it. */
(function () {
  var cfg = window.AFIF_TOOLKIT, host = document.getElementById('ptable'); if (!cfg || !host) return;
  var E = cfg.elements, G = cfg.groups, kept = cfg.startIndex || 0, shown = -1;
  var S = document.getElementById('dSym'), N = document.getElementById('dName'), T = document.getElementById('dText');
  var Gr = document.getElementById('dGrp'), Sw = document.getElementById('dSw'), box = S.closest('.detail');
  function show(i) {
    if (i === shown) return; shown = i;
    var e = E[i], tile = host.children[i];
    S.textContent = e[0]; N.textContent = e[1]; T.textContent = e[3];
    if (Gr) Gr.textContent = (i < 9 ? '0' : '') + (i + 1) + ' / ' + String(G[e[2]]);
    if (Sw) Sw.style.background = getComputedStyle(tile).backgroundColor;
    box.classList.remove('swap'); void box.offsetWidth; box.classList.add('swap');
  }
  function keep(i) {
    kept = i; show(i);
    [].forEach.call(host.children, function (x, k) { x.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
  }
  function peek(i, b) { host.classList.add('hot'); [].forEach.call(host.children, function (x) { x.classList.toggle('peek', x === b); }); show(i); }
  function rest() { host.classList.remove('hot'); [].forEach.call(host.children, function (x) { x.classList.remove('peek'); }); show(kept); }
  E.forEach(function (e, i) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'el g-' + e[2];
    b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', e[1]);
    b.innerHTML = '<span class="n" aria-hidden="true">' + (i + 1) + '</span><b aria-hidden="true">' + e[0] + '</b><small aria-hidden="true">' + e[1] + '</small>';
    b.addEventListener('click', function () { keep(i); });
    b.addEventListener('pointerenter', function (ev) { if (ev.pointerType !== 'touch') peek(i, b); });
    b.addEventListener('focus', function () { peek(i, b); });
    b.addEventListener('blur', rest);
    host.appendChild(b);
  });
  host.addEventListener('pointerleave', rest);
  keep(kept);
})();

/* light / dark toggle, remembered on this device */
(function () {
  var btn = document.querySelector('.theme'); if (!btn) return;
  function dark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }
  function label() { btn.setAttribute('aria-label', dark() ? 'Switch to light mode' : 'Switch to dark mode'); }
  btn.addEventListener('click', function () {
    var next = dark() ? 'light' : 'dark'; document.documentElement.dataset.theme = next;
    try { localStorage.setItem('afif-theme', next); } catch (e) {}
    label();
  });
  label();
})();
function isDark() { var t = document.documentElement.dataset.theme; return t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches; }

var LAND_N=14000,LAND_B64="AAAAAAAAABIAQkJYCAgJIQskJIQEhJATEHIABkLIABgIAAdg7MAMGJEjM3MEZszMhZhxEvNm4tnca4tvea1t7v2dp7339v/+ytvf+yt/e+3t/e+Vtbv2Vv7+ytv5eytr/+2t/P2Vt/P3Vtbu21v5Oysn5++tnJyVlXJ3VmbOzUm5OysrZ+akzJyRk3JzQn7OzemZOSEv5+aE7Jy5kzNzYn7OzOm5OSG35+bk/Jyb23NzUm7Pzen5OTU35+bk3Jya03Nzam7Ozcm5OTU35+b0nJyam3Nyak7Ozek5OTW35+bUnJya23Nzak7Oyak5OTUn42bUnJyaUXFzak7Gzam5OTUj4+TUnJyZUXNyYkbGyeg5PTWj5mTEnJqR0XNyYkbFyIg5NTWn4mTEnJqTk3N6Yk7FyIkZNSMn5uTUnIqREzNqQk7EiIk5NSMm5+SEnIoREzNqSk7GiAk5NSMnZuSEnJwRUzNqQkbPyCkZMSOmZsSEnJ4RUzN6QkTNiAkZPSOmZvSEjJoRUzJ6QkzN6AkZNSGmZNSEnJoTUzJqQkzJ6CkZNSemZNSUnJJSU3JqQkzJqSk5NSem5BSUmJJTUnJKSkzJKSk5Naek5BSUmJJTUnJKSknJKSgxNaek5BSUmppSUjJKSknJKSgxJaek5BSUkpJTUiJKSknBKSk1BaekwBSUkoJSUioKSknBKSklBaek4JSUkoJSUipISkmBqSklBaSk0JSUkgJSUmooSEmBISklBaSmUJCUkgJTUmoqSE2BISElBaSkUBCQkgpDQkoKSE2hISglBYSkUFCQmgJDQmoKSEmhISA1BYSkVBCQmsJCQGoKCEkhISA1BYSgFBAQmkJCQGoICEUhISA0hYWglBAQikJCQGoKCEUhISAUhYSglBAQikJCQAoKCEEpISAEhYSAFFAQikJCQAgICEEpICAEhYSAFFQQgkJCQEgoCAEpoSAUlISAkFAQAkpCQUgoCgUpqSAElIWClFAQCkpCQQgoCgUhqSAElISCEFAUAkpCQQgoCAUpqSAElISCEFAQAkpCQQAoCAUlqCAAlKSiAlAQAgpCQQAoCEUFqCAAFKSCAlAQCApAQQAoCEUFoCAAFKCCAFAQiApQQQAoCEUFoCAQFaCCAFAUigpAQSAqAAUFoCAQFaCCAFQAigpAQSAqAEUFoAAUFaCiQlQACgpAQSAqQkUFoAAUFaCCQlQACopAASEqQkUFoIgUFKGCQlQAiopAASEqQgXFoIAUFIECQlAACopBASEoQAXEoIAcFYECQlBADopBATkoAAXEoIAUFKECQlAACopRASkoAgXEoIAUFIECQlAACghRASkoAAXEoAAUFIECUlAACghBASkoAAXEoAAUFYACUlAACghBASgoAAWEoAAUFIIiUFAACghBASgoAAWkoAAUEIIiUFAACghBASgoAEWgoAAUEIKiUFAEikhBASgoAEWhoAAUEYICUFAEikBBASgiAEWhoAgUlYIiUEQEikJBASgiAEWgqAgUlYAiUGQEikJBESgiAEWgiAgUhYAiUEQAikARESgqAEWgiAgUhSIiUEQEikARESgKQUWgiAgUgSIiUBSEikARESgKQUWgiAgVgSIiUBSEikARESgCRUSgCAgVgSIiUBSEikARECoCRUSgKAgVgSIgUASOiEARECoCRUCgCAgRgSIgVASKiEARECoCRUCgCBgRgSIgVASKgEARECICRUCgCBgRgSIgVASKgEARMCICRUCgCBABgSIgRASKgEARMAICRUCACBABgQIgBASKgEABIAICBUCICBQBgQJABAQKgAABIAICBEAICBQAAQBAIAQIgAAAIAACBIAAABAAAQBAAAQIgAAAIAACBIAAABAAAQBAIAQIAAEAIBACAIAAABAAAABAIAAAAAEAIAAAAIAAAAAAAgBAAAQAAIEAAAACAIAAAAAAAgBAAAQAAAEAAAAAAIAAAAAAAgEAAAAAAAEAAAAEAgAAAAAAAgAAAAgEAAAAAAAEAAAAAAAAAgAAAAgAAAAAAAAEAAAAEAAAAgAAAAgAAAAAAAAEAAAAEAAAAAAAAAgAAAAAAAAAAIAAEAAAAAAAAAgAAAAAAAAAAAAAEAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==";

/* Dotted-earth globe with live routes. Plain canvas, no libraries.
   Needs LAND_N and LAND_B64 (land.js) and Plot (base.js). */
(function () {
  var cv = document.getElementById('globe'); if (!cv) return;
  var D = Math.PI / 180;
  function v3(lat, lon) { var c = Math.cos(lat * D); return [c * Math.sin(lon * D), Math.sin(lat * D), c * Math.cos(lon * D)]; }

  /* land dots: the same Fibonacci lattice the data file was built from */
  var raw = atob(LAND_B64), land = [];
  for (var i = 0; i < LAND_N; i++) {
    if (!(raw.charCodeAt(i >> 3) & (1 << (i & 7)))) continue;
    var y = 1 - (i / (LAND_N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963229728653;
    land.push([r * Math.sin(th), y, r * Math.cos(th)]);
  }

  var C = {
    kul: { n: 'Klang Valley', p: v3(3.14, 101.69), home: 1, dy: 17 },
    nl: { n: 'Netherlands', p: v3(51.9, 6.1), a: 'l', dy: 9 },
    kh: { n: 'Cambodia', p: v3(12.4, 106.2), dy: -6 },
    jp: { n: 'Japan', p: v3(35.68, 139.69), a: 'l', dy: -13 },
    ae: { n: 'UAE', p: v3(25.2, 55.27), a: 'l', dy: -4 },
    icn: { n: 'Seoul', p: v3(37.57, 126.98), past: 1, a: 'l', dy: 6 },
    lon: { n: 'London', p: v3(51.5, -0.13), past: 1, a: 'l', dy: -9 }
  };
  var ROUTES = [['kul', 'nl', 1], ['kul', 'kh', 1], ['kh', 'jp', 1], ['kh', 'ae', 1], ['icn', 'lon', 0], ['lon', 'kul', 0]];

  /* great-circle arc lifted off the surface */
  function arc(a, b) {
    var d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2], om = Math.acos(Math.max(-1, Math.min(1, d))), so = Math.sin(om);
    var lift = .06 + .22 * om / Math.PI, pts = [];
    for (var k = 0; k <= 72; k++) {
      var t = k / 72, s0 = Math.sin((1 - t) * om) / so, s1 = Math.sin(t * om) / so, h = 1 + lift * Math.sin(Math.PI * t);
      pts.push([(a[0] * s0 + b[0] * s1) * h, (a[1] * s0 + b[1] * s1) * h, (a[2] * s0 + b[2] * s1) * h]);
    }
    return pts;
  }
  var arcs = ROUTES.map(function (r, i) { return { pts: arc(C[r[0]].p, C[r[1]].p), live: r[2], off: i * .23 }; });

  var lon0 = 82 * D, tilt = 22 * D, vel = 0, dragging = false, lx = 0, ly = 0, born = performance.now();
  var cl, sl, ct, st;
  function rot(p) { /* spin about the pole, then tilt towards the viewer */
    var x = p[0] * cl - p[2] * sl, z = p[0] * sl + p[2] * cl, y = p[1];
    return [x, y * ct - z * st, y * st + z * ct];
  }

  cv.addEventListener('pointerdown', function (e) { dragging = true; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    vel = -(e.clientX - lx) * .005; lon0 += vel;
    tilt = Math.max(-10 * D, Math.min(55 * D, tilt + (e.clientY - ly) * .004));
    lx = e.clientX; ly = e.clientY;
  });
  function up() { dragging = false; }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  Plot.loop(cv, function (ms, now) {
    var g = Plot.fit(cv), ctx = g.ctx, w = g.w, h = g.h, R = Math.min(w, h) * .46, cx = w / 2, cy = h / 2;
    if (!dragging) { vel *= .94; lon0 += vel + (REDUCE ? 0 : Math.sin(ms / 7000) * .0007); }
    cl = Math.cos(lon0); sl = Math.sin(lon0); ct = Math.cos(tilt); st = Math.sin(tilt);
    var intro = REDUCE ? 1 : Math.min(1, (now - born) / 2200);

    /* atmosphere + body */
    /* a thin cool atmosphere; kept inside the canvas so it never shows a cut edge */
    var glow = ctx.createRadialGradient(cx, cy, R * .97, cx, cy, R * 1.085);
    glow.addColorStop(0, 'rgba(110,190,205,.30)'); glow.addColorStop(1, 'rgba(110,190,205,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.085, 0, 7); ctx.fill();
    var body = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    body.addColorStop(0, '#183F49'); body.addColorStop(1, '#071214');
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(242,238,230,.16)'; ctx.lineWidth = 1; ctx.stroke();

    /* land */
    var s = Math.max(1.1, R * .0062), buckets = [[], [], []];
    for (var i = 0; i < land.length; i++) {
      var p = rot(land[i]); if (p[2] <= .07) continue;
      buckets[p[2] > .66 ? 2 : p[2] > .33 ? 1 : 0].push(p);
    }
    [.2, .46, .8].forEach(function (a, bi) {
      ctx.fillStyle = 'rgba(242,238,230,' + (a * (.35 + .65 * intro)) + ')'; ctx.beginPath();
      buckets[bi].forEach(function (p) { var x = cx + p[0] * R, y = cy - p[1] * R; ctx.moveTo(x + s, y); ctx.arc(x, y, s, 0, 7); });
      ctx.fill();
    });

    /* routes */
    function seg(pts, from, to) {
      var pen = false; ctx.beginPath();
      for (var k = from; k <= to; k++) {
        var p = rot(pts[k]), vis = p[2] > 0 || (p[0] * p[0] + p[1] * p[1]) > 1.0;
        if (!vis) { pen = false; continue; }
        var x = cx + p[0] * R, y = cy - p[1] * R;
        if (pen) ctx.lineTo(x, y); else { ctx.moveTo(x, y); pen = true; }
      }
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    arcs.forEach(function (a) {
      var n = a.pts.length - 1, end = Math.round(n * Math.min(1, Math.max(0, intro * 1.6 - a.off * .5)));
      if (end < 1) return;
      if (a.live) {
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(249,108,37,.22)'; ctx.lineWidth = 5; seg(a.pts, 0, end);
        ctx.strokeStyle = 'rgba(249,108,37,.95)'; ctx.lineWidth = 1.5; seg(a.pts, 0, end);
        if (intro >= 1) { /* a comet travelling the route */
          var u = REDUCE ? .5 : ((ms / 3200 + a.off) % 1), head = Math.round(u * n), tail = Math.max(0, head - 9);
          ctx.strokeStyle = 'rgba(253,215,196,.95)'; ctx.lineWidth = 2.6; seg(a.pts, tail, head);
        }
      } else {
        ctx.setLineDash([3, 5]); ctx.strokeStyle = 'rgba(173,160,135,.8)'; ctx.lineWidth = 1.1; seg(a.pts, 0, end); ctx.setLineDash([]);
      }
    });

    /* cities */
    Plot.mono(ctx, w < 520 ? 10.5 : 12); ctx.textBaseline = 'middle';
    Object.keys(C).forEach(function (k) {
      var c = C[k], p = rot(c.p); if (p[2] < .08) return;
      var x = cx + p[0] * R, y = cy - p[1] * R, fade = Math.min(1, (p[2] - .08) * 5) * intro;
      if (!c.past && !REDUCE) {
        var q = ((ms / 2200) + (c.home ? 0 : .5)) % 1;
        ctx.strokeStyle = 'rgba(249,108,37,' + (.7 * (1 - q) * fade) + ')'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(x, y, 4 + q * (c.home ? 18 : 11), 0, 7); ctx.stroke();
      }
      ctx.fillStyle = c.past ? 'rgba(242,238,230,' + (.8 * fade) + ')' : 'rgba(249,108,37,' + fade + ')';
      ctx.beginPath(); ctx.arc(x, y, c.home ? 5 : c.past ? 2.6 : 3.6, 0, 7); ctx.fill();
      var left = c.a === 'l', tw = ctx.measureText(c.n).width;
      if (left && x - 11 - tw < 4) left = false; else if (!left && x + 11 + tw > w - 4) left = true; /* keep labels on the canvas */
      ctx.textAlign = left ? 'right' : 'left';
      var tx = x + (left ? -11 : 11), ty = y + (c.dy || 0);
      /* a small dark tag behind each label keeps it readable on the sphere and on the page, light or dark */
      var bx = left ? tx - tw - 5 : tx - 5, bw = tw + 10, bh = 17;
      ctx.fillStyle = 'rgba(7,18,20,' + (.78 * fade) + ')'; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, ty - bh / 2, bw, bh, 4); else ctx.rect(bx, ty - bh / 2, bw, bh);
      ctx.fill();
      ctx.fillStyle = 'rgba(242,238,230,' + ((c.past ? .7 : 1) * fade) + ')';
      ctx.fillText(c.n, tx, ty + .5);
    });
  });
})();

/* Meal-voucher demo and before/after slider (logic unchanged from the previous site). */
(function(){
  if(!document.getElementById('tickets')) return;
  /* ---------- voucher demo ---------- */
  var V=[
    {id:'C-0142',who:'Crew',diet:'Halal',meals:['Lunch','Dinner']},
    {id:'A-0087',who:'Artist',diet:'Vegan',meals:['Lunch','Dinner']},
    {id:'S-0031',who:'Supplier',diet:'No restriction',meals:['Lunch']}
  ];
  var TIMES={lunch:{label:'12:40',meal:'Lunch'},gap:{label:'16:10',meal:null},dinner:{label:'18:30',meal:'Dinner'}};
  var now='lunch', served={}, tally={s:0,ok:0,bad:0};
  var screen=document.getElementById('screen'), st=document.getElementById('state'), dt=document.getElementById('detail');
  function qr(seed){
    var n=21,h=0,i,cells='';for(i=0;i<seed.length;i++)h=(h*31+seed.charCodeAt(i))>>>0;
    function rnd(){h^=h<<13;h>>>=0;h^=h>>>17;h^=h<<5;h>>>=0;return h/4294967296;}
    function finder(x,y){return '<rect x="'+x+'" y="'+y+'" width="7" height="7" fill="#0C1E23"/><rect x="'+(x+1)+'" y="'+(y+1)+'" width="5" height="5" fill="#fff"/><rect x="'+(x+2)+'" y="'+(y+2)+'" width="3" height="3" fill="#0C1E23"/>';}
    for(var y=0;y<n;y++)for(var x=0;x<n;x++){
      var inF=(x<8&&y<8)||(x>12&&y<8)||(x<8&&y>12);
      if(!inF&&rnd()>.52)cells+='<rect x="'+x+'" y="'+y+'" width="1" height="1" fill="#0C1E23"/>';
    }
    return '<svg viewBox="0 0 21 21" aria-hidden="true" shape-rendering="crispEdges">'+cells+finder(0,0)+finder(14,0)+finder(0,14)+'</svg>';
  }
  var tk=document.getElementById('tickets');
  V.forEach(function(v){
    var b=document.createElement('button'); b.className='ticket'; b.type='button';
    b.setAttribute('aria-label','Scan '+v.who+' voucher '+v.id);
    b.innerHTML=qr(v.id)+'<span class="who">'+v.who+' '+v.id+'</span><span class="meta">'+v.diet+'. '+v.meals.join(' and ')+'.</span><span class="scan">Scan</span>';
    b.addEventListener('click',function(){scan(v);}); tk.appendChild(b);
  });
  function show(kind,title,detail){
    screen.className='screen'+(kind?' '+kind:''); void screen.offsetWidth; screen.classList.add('pop');
    st.textContent=title; dt.textContent=detail;
    document.getElementById('tScans').textContent=tally.s;
    document.getElementById('tOk').textContent=tally.ok;
    document.getElementById('tBad').textContent=tally.bad;
  }
  function scan(v){
    var T=TIMES[now]; tally.s++;
    if(!T.meal){tally.bad++;return show('bad','Blocked: outside meal hours','No meal window is open at '+T.label+'.');}
    if(v.meals.indexOf(T.meal)<0){tally.bad++;return show('bad','Blocked: not scheduled',v.who+' '+v.id+' has no '+T.meal.toLowerCase()+' in their allowance.');}
    var key=v.id+T.meal;
    if(served[key]){tally.bad++;return show('bad','Blocked: duplicate claim',v.id+' already had '+T.meal.toLowerCase()+' at '+served[key]+'.');}
    served[key]=T.label; tally.ok++;
    show('ok','Granted: '+T.meal,v.who+' '+v.id+', '+v.diet.toLowerCase()+'.');
  }
  document.querySelectorAll('.seg').forEach(function(b){
    b.addEventListener('click',function(){
      now=b.dataset.t;
      document.querySelectorAll('.seg').forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false');});
      document.getElementById('demoClock').textContent=TIMES[now].label;
    });
  });
  document.getElementById('reset').addEventListener('click',function(){served={};tally={s:0,ok:0,bad:0};show('','Ready to scan','Pick a voucher below.');});
})();
(function(){
  var box=document.getElementById('kkCompare'); if(!box) return;
  var h=box.querySelector('.handle'), pos=50, dragging=false;
  function set(p){
    pos=Math.max(0,Math.min(100,p));
    box.style.setProperty('--pos',pos+'%');
    h.setAttribute('aria-valuenow',Math.round(pos));
    h.setAttribute('aria-valuetext',Math.round(pos)+'% old site shown');
  }
  function fromX(x){var r=box.getBoundingClientRect(); set((x-r.left)/r.width*100);}
  box.addEventListener('pointerdown',function(e){dragging=true;box.setPointerCapture(e.pointerId);fromX(e.clientX);h.focus({preventScroll:true});});
  box.addEventListener('pointermove',function(e){if(dragging)fromX(e.clientX);});
  box.addEventListener('pointerup',function(){dragging=false;});
  box.addEventListener('pointercancel',function(){dragging=false;});
  h.addEventListener('keydown',function(e){
    var step=e.shiftKey?10:2;
    if(e.key==='ArrowLeft'||e.key==='ArrowDown'){set(pos-step);e.preventDefault();}
    else if(e.key==='ArrowRight'||e.key==='ArrowUp'){set(pos+step);e.preventDefault();}
    else if(e.key==='Home'){set(0);e.preventDefault();}
    else if(e.key==='End'){set(100);e.preventDefault();}
  });
  set(50);
})();

/* Coco app sample: light or dark */
(function(){
  var phone=document.querySelector('.kk-phone'), btns=document.querySelectorAll('[data-kk]'); if(!phone) return;
  btns.forEach(function(b){b.addEventListener('click',function(){
    phone.dataset.mode=b.dataset.kk;
    btns.forEach(function(o){o.setAttribute('aria-pressed',o===b?'true':'false');});
  });});
})();

/* Fig. 1 on the research page: an illustrative model of an in-situ XRD degradation study.
   MAPbI3 peaks fade and a PbI2 peak grows during an isothermal hold; the transformed
   fraction follows Johnson-Mehl-Avrami kinetics, and the rate constants from four
   temperatures give an Arrhenius line. The activation energy is the thesis result for
   MAPbI3 (0.37 eV, JMA); peak positions, temperatures and rates are schematic. */
(function () {
  var cvP = document.getElementById('xrdPattern'); if (!cvP) return;
  var cvX = document.getElementById('xrdFrac'), cvA = document.getElementById('xrdArr');
  var elT = document.getElementById('xrdT'), elt = document.getElementById('xrdt');
  var P = Plot, KB = 8.617e-5, EA = 0.37, NAV = 2;        /* eV/K; thesis Ea in eV; schematic Avrami exponent */
  var TEMPS = [70, 90, 110, 130], JIT = [.03, -.04, -.027, .03]; /* small fixed scatter so the points do not sit exactly on the line */
  function kOf(Tc) { return (1 / 200) * Math.exp(-EA / KB * (1 / (Tc + 273.15) - 1 / 363.15)); } /* per minute */
  function X(k, t) { return 1 - Math.exp(-Math.pow(k * t, NAV)); }

  /* schematic reflections, Cu K-alpha: [2theta, relative intensity] */
  var PVK = [[14.1, 1], [20.0, .13], [23.5, .1], [24.5, .16], [28.4, .62], [31.9, .36]];
  var PBI = [[12.7, 1], [25.9, .26], [34.3, .15]];
  function pattern(x, tt, seed) {
    var y = .035 + .02 * Math.exp(-(tt - 10) / 9), i, d;
    for (i = 0; i < PVK.length; i++) { d = (tt - PVK[i][0]) / .13; y += (1 - x) * PVK[i][1] * Math.exp(-d * d / 2); }
    for (i = 0; i < PBI.length; i++) { d = (tt - PBI[i][0]) / .15; y += x * .8 * PBI[i][1] * Math.exp(-d * d / 2); }
    var n = Math.sin(tt * 91.7 + seed * 13.1) * Math.sin(tt * 37.3 + seed * 7.7);
    return y + n * .012;
  }

  var run = 0, prog = 0, done = [false, false, false, false], scans = [], auto = true, hold = 0, last = 0;
  var chips = [].slice.call(document.querySelectorAll('[data-xrd]'));
  function select(i, user) {
    run = i; prog = 0; scans = []; hold = 0; if (user) auto = false;
    chips.forEach(function (c) { c.setAttribute('aria-pressed', +c.dataset.xrd === i ? 'true' : 'false'); });
  }
  chips.forEach(function (c) { c.addEventListener('click', function () { select(+c.dataset.xrd, true); }); });
  var again = document.getElementById('xrdAgain');
  if (again) again.addEventListener('click', function () { done = [false, false, false, false]; auto = true; select(0, false); });

  /* each run sweeps log-time from 5% to 99% transformed */
  function tAt(k, p) { var a = Math.log(.12 / k), b = Math.log(2.3 / k); return Math.exp(a + (b - a) * p); }

  function draw(ms, now) {
    var dt = Math.min(.05, (now - last) / 1000); last = now;
    var k = kOf(TEMPS[run]);
    if (REDUCE) { prog = 1; done = [true, true, true, true]; }
    else if (prog < 1) { prog = Math.min(1, prog + dt / 5.2); if (prog >= 1) done[run] = true; }
    else if (auto) { /* pause on the finished run, then move on; after the last one, rest and replay */
      hold += dt;
      if (run < 3 && hold > 1.3) select(run + 1, false);
      else if (run === 3 && hold > 6) { done = [false, false, false, false]; select(0, false); }
    }
    var t = tAt(k, prog), x = X(k, t);
    if (!scans.length || Math.abs(scans[scans.length - 1] - x) > .085) scans.push(x);
    elT.textContent = TEMPS[run] + ' °C'; elt.textContent = t < 100 ? t.toFixed(1) + ' min' : Math.round(t) + ' min';

    /* ---- diffraction pattern with a waterfall of earlier scans ---- */
    var g = P.fit(cvP), c = g.ctx, f = P.frame(g, 8, 36, 0, 1.18, [16, 14, 30, 14]);
    function trace(xv, dx, dy, style, lw, seed, fill) {
      c.beginPath();
      for (var px = 0; px <= f.W; px += 1.5) {
        var tt = 8 + px / f.W * 28, yy = f.y(pattern(xv, tt, seed)) - dy;
        if (px === 0) c.moveTo(f.L + px + dx, yy); else c.lineTo(f.L + px + dx, yy);
      }
      if (fill) {
        c.lineTo(f.L + f.W + dx, f.T + f.H - dy); c.lineTo(f.L + dx, f.T + f.H - dy); c.closePath();
        var gr = c.createLinearGradient(0, f.T, 0, f.T + f.H); gr.addColorStop(0, P.heat(xv, .36)); gr.addColorStop(1, P.heat(xv, 0)); /* cool while intact, orange as it breaks down */
        c.fillStyle = gr; c.fill();
        c.beginPath();
        for (px = 0; px <= f.W; px += 1.5) { tt = 8 + px / f.W * 28; yy = f.y(pattern(xv, tt, seed)); if (px === 0) c.moveTo(f.L + px, yy); else c.lineTo(f.L + px, yy); }
      }
      c.strokeStyle = style; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
    }
    var m = scans.length;
    for (var s = 0; s < m - 1; s++) { var age = m - 1 - s; trace(scans[s], age * 5, age * 9, 'rgba(242,238,230,' + Math.max(.07, .34 - age * .03) + ')', 1, s, false); }
    trace(x, 0, 0, P.CREAM, 1.6, Math.floor(ms / 90), true);
    P.axes(c, f); P.mono(c, 10.5); c.fillStyle = P.MUTED; c.textAlign = 'center'; c.textBaseline = 'top';
    for (var tk = 10; tk <= 35; tk += 5) { c.fillText(tk, f.x(tk), f.T + f.H + 6); c.fillRect(f.x(tk), f.T + f.H, 1, 4); }
    c.textAlign = 'right'; c.fillText('2θ (°), Cu Kα', f.L + f.W, f.T + f.H + 18);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    function tag(tt, yv, label, col) { var px2 = f.x(tt), py = Math.min(f.T + f.H - 16, Math.max(f.T + 12, f.y(yv) - 8)); c.fillStyle = col; c.fillText(label, px2 + 6, py); }
    tag(14.1, (1 - x) * 1 + .04, 'MAPbI₃ (110)', P.heat(0, Math.max(.35, 1 - x)));
    tag(28.4, (1 - x) * .62 + .04, '(220)', P.heat(0, Math.max(.3, .8 * (1 - x))));
    var pbY = Math.min(f.T + f.H - 16, Math.max(f.T + 12, f.y(x * .8 + .04) - 8)), pbW = c.measureText('PbI₂ (001)').width, room = f.x(12.7) - 6 - pbW > 2;
    c.textAlign = room ? 'right' : 'left'; c.fillStyle = x > .06 ? P.ORANGE : 'rgba(249,108,37,.45)';
    c.fillText('PbI₂ (001)', room ? f.x(12.7) - 6 : 3, room ? pbY : Math.max(f.T + 10, pbY - 12));

    /* ---- transformed fraction on log time ---- */
    g = P.fit(cvX); c = g.ctx; f = P.frame(g, .4, 3.3, 0, 1.08, [26, 12, 28, 30]);
    P.mono(c, 10.5); c.fillStyle = P.MUTED; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('Fraction transformed, by hold (°C)', f.L - 22, 6);
    c.strokeStyle = P.FAINT; c.lineWidth = 1; [.5, 1].forEach(function (v) { c.beginPath(); c.moveTo(f.L, f.y(v) + .5); c.lineTo(f.L + f.W, f.y(v) + .5); c.stroke(); });
    c.textAlign = 'right'; c.textBaseline = 'middle'; [0, .5, 1].forEach(function (v) { c.fillText(v, f.L - 5, f.y(v)); });
    c.textAlign = 'center'; c.textBaseline = 'top'; [1, 2, 3].forEach(function (e) { c.fillText(['', '10 min', '100', '1000'][e], f.x(e), f.T + f.H + 6); });
    P.axes(c, f);
    TEMPS.forEach(function (Tc, i) {
      if (!done[i] && i !== run) return;
      var kk = kOf(Tc), pmax = i === run ? prog : 1; c.beginPath();
      for (var q = 0; q <= 60; q++) { var p = q / 60 * pmax, tm = tAt(kk, p), xx = f.x(Math.log(tm) / Math.LN10), yy = f.y(X(kk, tm)); if (q === 0) c.moveTo(xx, yy); else c.lineTo(xx, yy); }
      c.strokeStyle = P.heat(i / 3, i === run ? 1 : .7); c.lineWidth = i === run ? 2.2 : 1.4; c.stroke(); /* cooler holds blue, hotter holds orange */
      if (pmax > .98) { P.mono(c, 9.5); c.fillStyle = P.heat(i / 3); c.textAlign = 'center'; c.textBaseline = 'bottom'; c.fillText(Tc, f.x(Math.log(tAt(kk, 1)) / Math.LN10) - 3, f.y(1) - 3); P.mono(c, 10.5); }
    });
    if (prog < 1) { c.fillStyle = P.heat(run / 3); c.beginPath(); c.arc(f.x(Math.log(t) / Math.LN10), f.y(x), 3.5, 0, 7); c.fill(); }

    /* ---- Arrhenius plot ---- */
    g = P.fit(cvA); c = g.ctx; f = P.frame(g, 2.42, 2.98, -6.5, -3.7, [26, 12, 28, 34]);
    P.mono(c, 10.5); c.fillStyle = P.MUTED; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('Arrhenius: ln k against 1000/T', f.L - 26, 6);
    c.textAlign = 'right'; c.textBaseline = 'middle'; [-6, -5, -4].forEach(function (v) { c.fillText(v, f.L - 5, f.y(v)); });
    c.textAlign = 'center'; c.textBaseline = 'top'; [2.5, 2.7, 2.9].forEach(function (v) { c.fillText(v.toFixed(1), f.x(v), f.T + f.H + 6); });
    P.axes(c, f);
    var pts = [];
    TEMPS.forEach(function (Tc, i) { if (done[i]) pts.push([1000 / (Tc + 273.15), Math.log(kOf(Tc)) + JIT[i], i]); });
    if (pts.length >= 2) { /* least-squares line through the fitted rate constants */
      var n = pts.length, sx = 0, sy = 0, sxx = 0, sxy = 0;
      pts.forEach(function (p) { sx += p[0]; sy += p[1]; sxx += p[0] * p[0]; sxy += p[0] * p[1]; });
      var b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
      c.strokeStyle = 'rgba(242,238,230,.6)'; c.lineWidth = 1.2; c.setLineDash([4, 4]);
      c.beginPath(); c.moveTo(f.x(2.45), f.y(a + b * 2.45)); c.lineTo(f.x(2.95), f.y(a + b * 2.95)); c.stroke(); c.setLineDash([]);
      if (n === 4) { P.mono(c, 12.5); c.fillStyle = P.CREAM; c.textAlign = 'right'; c.textBaseline = 'top'; c.fillText('Ea = ' + (-b * 1000 * KB).toFixed(2) + ' eV', f.L + f.W - 2, f.T + 4); P.mono(c, 10.5); }
    }
    pts.forEach(function (p) { c.fillStyle = P.heat(p[2] / 3); c.beginPath(); c.arc(f.x(p[0]), f.y(p[1]), p[2] === run ? 5 : 4, 0, 7); c.fill(); });
  }
  select(0, false);
  Plot.loop(cvP, draw);
})();

/* Fig. 1 on the drug-delivery page: an illustrative shelf-life model.
   First-order loss of a drug, with the rate constant following the Arrhenius equation.
   Temperature only: humidity, light and packaging are left out. Placeholder parameters. */
(function () {
  var cv = document.getElementById('shelfPlot'); if (!cv) return;
  var slider = document.getElementById('shelfT');
  var oT = document.getElementById('shelfTemp'), oL = document.getElementById('shelfLife'), oD = document.getElementById('shelfDelta'), oZ = document.getElementById('shelfZone');
  var P = Plot, Rg = 8.314, EA = 83144, REF = 24;  /* 83 kJ/mol; reference product: 24 months at 25 °C */
  var K25 = Math.log(1 / .9) / REF;
  function k(Tc) { return K25 * Math.exp(-EA / Rg * (1 / (Tc + 273.15) - 1 / 298.15)); } /* per month */
  function life(Tc) { return Math.log(1 / .9) / k(Tc); }                                   /* months to 90% */
  var MARKS = [[5, 'Fridge'], [25, 'Temperate room'], [30, 'Zone IVb, hot and humid'], [40, 'Accelerated test']];
  var T = 25, shown = 25, auto = !REDUCE, t0 = performance.now();
  function zone(Tc) { var best = MARKS[0]; MARKS.forEach(function (m) { if (Math.abs(m[0] - Tc) < Math.abs(best[0] - Tc)) best = m; }); return Math.abs(best[0] - Tc) <= 1.5 ? best[1] : Tc < 15 ? 'Cold chain' : Tc > 34 ? 'Heat stress' : 'Room storage'; }
  function fmtLife(m) { return m >= 120 ? '10+ yrs' : m >= 36 ? (m / 12).toFixed(1) + ' yrs' : m.toFixed(1) + ' mo'; }
  function set(v, user) { T = +v; if (user) auto = false; slider.value = T; slider.setAttribute('aria-valuetext', T + ' degrees Celsius'); chips.forEach(function (c) { c.setAttribute('aria-pressed', +c.dataset.shelf === T ? 'true' : 'false'); }); }
  var chips = [].slice.call(document.querySelectorAll('[data-shelf]'));
  chips.forEach(function (c) { c.addEventListener('click', function () { set(c.dataset.shelf, true); }); });
  slider.addEventListener('input', function () { set(slider.value, true); });
  set(25, false);

  Plot.loop(cv, function (ms, now) {
    if (auto) { /* gentle demo: 25 -> 30 -> 40 -> 25, until the visitor takes over */
      var ph = ((now - t0) / 1000) % 12, tgt = ph < 3 ? 25 : ph < 6 ? 30 : ph < 9 ? 40 : 25;
      if (tgt !== T) set(tgt, false);
    }
    shown += (T - shown) * (REDUCE ? 1 : .12);
    var L = life(shown), d = (L / REF - 1) * 100;
    oT.textContent = Math.round(shown) + ' °C'; oL.textContent = fmtLife(L); oZ.textContent = zone(Math.round(shown));
    oD.textContent = Math.abs(d) < .5 ? 'reference' : (d >= 100 ? (L / REF).toFixed(L / REF >= 10 ? 0 : 1) + '× longer' : (d > 0 ? '+' : '−') + Math.abs(d).toFixed(0) + '%');
    var ht = (shown - 5) / 35, HC = P.heat(ht); /* 5 °C reads cool blue, 40 °C reads orange */
    oL.style.color = HC;

    var g = P.fit(cv), c = g.ctx, f = P.frame(g, 0, 36, 80, 100.8, [22, 16, 34, 40]);
    P.mono(c, 10.5);
    /* grid and axes */
    c.fillStyle = P.MUTED; c.textAlign = 'right'; c.textBaseline = 'middle';
    [80, 85, 90, 95, 100].forEach(function (v) { c.fillText(v + '%', f.L - 6, f.y(v)); c.strokeStyle = P.FAINT; c.lineWidth = 1; c.beginPath(); c.moveTo(f.L, f.y(v) + .5); c.lineTo(f.L + f.W, f.y(v) + .5); c.stroke(); });
    c.textAlign = 'center'; c.textBaseline = 'top';
    [0, 6, 12, 18, 24, 30, 36].forEach(function (v) { c.fillText(v, f.x(v), f.T + f.H + 6); });
    c.textAlign = 'right'; c.fillText('months in storage', f.L + f.W, f.T + f.H + 19);
    c.textAlign = 'left'; c.textBaseline = 'bottom'; c.fillText('Drug remaining', f.L, f.T - 6);
    P.axes(c, f);
    /* specification limit */
    c.strokeStyle = 'rgba(242,238,230,.6)'; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(f.L, f.y(90)); c.lineTo(f.L + f.W, f.y(90)); c.stroke(); c.setLineDash([]);
    c.fillStyle = P.CREAM; c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText('specification limit, 90%', f.L + f.W - 2, f.y(90) - 4);
    /* faint reference curves */
    function curve(Tc, col, lw) {
      var kk = k(Tc); c.beginPath();
      for (var q = 0; q <= 90; q++) { var m = q / 90 * 36, yv = Math.max(80, 100 * Math.exp(-kk * m)); if (q === 0) c.moveTo(f.x(m), f.y(yv)); else c.lineTo(f.x(m), f.y(yv)); if (yv <= 80) break; }
      c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
    }
    MARKS.forEach(function (mk) {
      curve(mk[0], P.heat((mk[0] - 5) / 35, .38), 1);
      var kk = k(mk[0]), mEnd = Math.min(36, Math.log(100 / 80) / kk), yEnd = Math.max(80, 100 * Math.exp(-kk * mEnd));
      c.fillStyle = P.heat((mk[0] - 5) / 35, .85); c.textAlign = mEnd >= 36 ? 'right' : 'left'; c.textBaseline = 'bottom';
      c.fillText(mk[0] + '°', f.x(mEnd) + (mEnd >= 36 ? -4 : 5), f.y(yEnd) - (mEnd >= 36 ? 3 : -1));
    });
    /* live curve and its shelf-life marker */
    curve(shown, HC, 2.6);
    if (L <= 36) {
      var x = f.x(L), y = f.y(90);
      c.strokeStyle = P.heat(ht, .55); c.lineWidth = 1; c.setLineDash([2, 3]); c.beginPath(); c.moveTo(x, y); c.lineTo(x, f.T + f.H); c.stroke(); c.setLineDash([]);
      c.fillStyle = HC; c.beginPath(); c.arc(x, y, 5, 0, 7); c.fill();
      c.fillStyle = P.heat(ht, .25); c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill();
      var near = x > f.L + f.W - 175; /* keep clear of the limit label: above-right normally, below-left near the edge */
      c.fillStyle = HC; c.textAlign = near ? 'right' : 'left'; c.textBaseline = near ? 'top' : 'bottom';
      P.mono(c, 12.5); c.fillText(fmtLife(L), x + (near ? -12 : 12), y + (near ? 9 : -9)); P.mono(c, 10.5);
    }
  });
})();
