(function () {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ===== Kuala Lumpur clock ===== */
  function tick() {
    const t = new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'Asia/Kuala_Lumpur'
    }).format(new Date());
    document.querySelectorAll('.kl-time').forEach((el) => { el.textContent = t; });
  }
  tick();
  setInterval(tick, 30000);

  /* ===== Globe (work hero) ===== */
  (function initGlobe() {
    const canvas = document.getElementById('globe');
    const labelsEl = document.getElementById('labels');
    const stage = document.querySelector('.globe-stage');
    if (!canvas || !labelsEl || !stage || !window.THREE) return;
    const CITIES = {
      kul: { n: 'Klang Valley', lat: 3.14, lon: 101.69 },
      nl: { n: 'Netherlands', lat: 51.48, lon: 6.18 },
      kh: { n: 'Cambodia', lat: 11.56, lon: 104.92 },
      jp: { n: 'Japan', lat: 35.68, lon: 139.69 },
      ae: { n: 'UAE', lat: 25.2, lon: 55.27 },
      icn: { n: 'Seoul', lat: 37.57, lon: 126.98, past: true },
      lon: { n: 'London', lat: 51.5, lon: -0.13, past: true }
    };
    const LIVE = [['kul', 'nl'], ['kul', 'kh'], ['kh', 'jp'], ['kh', 'ae']];
    const PAST = [['icn', 'lon'], ['lon', 'kul']];
    const R = 2;
    const D = Math.PI / 180;
    const CREAM = 0xf5f5f7;
    const ACCENT = 0xff6a4d;
    function vec(lat, lon, r) {
      const phi = (90 - lat) * D;
      const th = (lon + 180) * D;
      return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(th), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th));
    }
    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    camera.position.set(0, 0, 8.4);
    const g = new THREE.Group();
    scene.add(g);
    g.add(new THREE.Mesh(new THREE.SphereGeometry(R * 0.995, 48, 32), new THREE.MeshBasicMaterial({ color: 0x141414 })));
    const gm = new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 0.16 });
    for (let la = -75; la <= 75; la += 15) {
      const pts = [];
      for (let lo = -180; lo <= 180; lo += 4) pts.push(vec(la, lo, R));
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gm));
    }
    for (let lo2 = -180; lo2 < 180; lo2 += 15) {
      const p2 = [];
      for (let la2 = -90; la2 <= 90; la2 += 4) p2.push(vec(la2, lo2, R));
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(p2), gm));
    }
    const dots = [];
    const N = 900;
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rr = Math.sqrt(1 - y * y);
      const t = i * 2.399963;
      dots.push(new THREE.Vector3(Math.cos(t) * rr * R * 1.004, y * R * 1.004, Math.sin(t) * rr * R * 1.004));
    }
    g.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(dots), new THREE.PointsMaterial({ color: CREAM, size: 0.02, transparent: true, opacity: 0.4 })));
    const cityList = [];
    Object.keys(CITIES).forEach((k) => {
      const c = CITIES[k];
      const v = vec(c.lat, c.lon, R * 1.01);
      const m = new THREE.Mesh(new THREE.SphereGeometry(c.past ? 0.034 : 0.046, 12, 10), new THREE.MeshBasicMaterial({ color: c.past ? 0x8a8680 : ACCENT }));
      m.position.copy(v);
      g.add(m);
      const el = document.createElement('span');
      el.className = 'city' + (c.past ? ' past' : '');
      if (c.past) el.innerHTML = '<b>' + c.n + '</b><small>Previously based</small>';
      else el.textContent = c.n;
      labelsEl.appendChild(el);
      cityList.push({ v: v, el: el });
    });
    const pulses = [];
    function arc(a, b, live) {
      const A = vec(CITIES[a].lat, CITIES[a].lon, R);
      const B = vec(CITIES[b].lat, CITIES[b].lon, R);
      const dist = A.distanceTo(B);
      const mid = A.clone().add(B).normalize().multiplyScalar(R + dist * 0.32);
      const curve = new THREE.QuadraticBezierCurve3(A, mid, B);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(80));
      let line;
      if (live) line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.95 }));
      else {
        line = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: 0x8a8680, dashSize: 0.06, gapSize: 0.05, transparent: true, opacity: 0.7 }));
        line.computeLineDistances();
      }
      g.add(line);
      if (live) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffc7b3 }));
        g.add(p);
        pulses.push({ c: curve, m: p, o: Math.random() });
      }
    }
    LIVE.forEach((r) => arc(r[0], r[1], true));
    PAST.forEach((r) => arc(r[0], r[1], false));
    const baseY = -(78 + 90) * D;
    let rotY = baseY;
    let vel = 0;
    let dragging = false;
    let lx = 0;
    g.rotation.x = 0.42;
    function size() {
      const r = canvas.getBoundingClientRect();
      renderer.setSize(r.width, r.height, false);
      camera.aspect = r.width / Math.max(r.height, 1);
      camera.updateProjectionMatrix();
    }
    size();
    window.addEventListener('resize', size);
    canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (!dragging) return; vel = (e.clientX - lx) * 0.005; lx = e.clientX; rotY += vel; });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    canvas.addEventListener('pointercancel', () => { dragging = false; });
    let visible = true;
    new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(canvas);
    const tmp = new THREE.Vector3();
    const t0 = performance.now();
    (function loop(now) {
      requestAnimationFrame(loop);
      if (!visible) return;
      if (!dragging) { vel *= 0.93; if (!reduceMotion) rotY += vel + 0.0011; }
      g.rotation.y = rotY;
      const s = (now - t0) / 2600;
      pulses.forEach((p) => { p.m.position.copy(p.c.getPoint(reduceMotion ? 0.5 : (s + p.o) % 1)); });
      g.updateMatrixWorld();
      const cr = canvas.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      cityList.forEach((c) => {
        tmp.copy(c.v).applyMatrix4(g.matrixWorld);
        const front = tmp.z > 0.35;
        tmp.project(camera);
        const x = cr.left - sr.left + (tmp.x + 1) / 2 * cr.width;
        const y = cr.top - sr.top + (1 - tmp.y) / 2 * cr.height;
        const past = c.el.classList.contains('past');
        if (past) {
          const nx = (tmp.x + 1) / 2;
          const side = nx > 0.62 ? -1 : nx < 0.38 ? 1 : (tmp.x < 0 ? -1 : 1);
          c.el.style.left = (x + side * 16) + 'px';
          c.el.style.top = y + 'px';
          c.el.style.transform = side < 0 ? 'translate(-100%, -50%)' : 'translate(14px, -50%)';
        } else {
          c.el.style.left = x + 'px';
          c.el.style.top = y + 'px';
          c.el.style.transform = 'translate(-50%, -150%)';
        }
        c.el.style.opacity = front ? 1 : 0;
      });
      renderer.render(scene, camera);
    })(t0);
  })();

  /* ===== Signature visuals (research lattice, pharma depot, rnd cell) ===== */
  (function initSignature() {
    if (!window.THREE) return;
    function mount(id, build) {
      const canvas = document.getElementById(id);
      if (!canvas) return;
      const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
      camera.position.set(0, 0, 8.6);
      const g = new THREE.Group();
      scene.add(g);
      build(g);
      let vx = 0;
      let vy = 0;
      let drag = false;
      let lx = 0;
      let ly = 0;
      function size() {
        const r = canvas.getBoundingClientRect();
        renderer.setSize(r.width, r.height, false);
        camera.aspect = r.width / Math.max(r.height, 1);
        camera.updateProjectionMatrix();
      }
      size();
      window.addEventListener('resize', size);
      canvas.addEventListener('pointerdown', (e) => { drag = true; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); });
      canvas.addEventListener('pointermove', (e) => {
        if (!drag) return;
        vy = (e.clientX - lx) * 0.005;
        vx = (e.clientY - ly) * 0.005;
        lx = e.clientX;
        ly = e.clientY;
        g.rotation.y += vy;
        g.rotation.x += vx;
      });
      canvas.addEventListener('pointerup', () => { drag = false; });
      canvas.addEventListener('pointercancel', () => { drag = false; });
      let visible = true;
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(canvas);
      (function loop() {
        requestAnimationFrame(loop);
        if (!visible) return;
        if (!drag && !reduceMotion) g.rotation.y += 0.003;
        renderer.render(scene, camera);
      })();
    }
    const CREAM = 0xf5f5f7;
    const ACCENT = 0xff6a4d;
    mount('lattice', (g) => {
      const oct = new THREE.OctahedronGeometry(0.42, 0);
      const edges = new THREE.EdgesGeometry(oct);
      const lineMat = new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 0.7 });
      const site = new THREE.MeshBasicMaterial({ color: ACCENT });
      const n = 2;
      const step = 1.35;
      const off = (n - 1) / 2;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
        const x = (i - off) * step;
        const y = (j - off) * step;
        const z = (k - off) * step;
        const wire = new THREE.LineSegments(edges, lineMat);
        wire.position.set(x, y, z);
        g.add(wire);
        if (i < n - 1 && j < n - 1 && k < n - 1) {
          const a = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), site);
          a.position.set(x + step / 2, y + step / 2, z + step / 2);
          g.add(a);
        }
      }
      g.rotation.set(0.5, 0.7, 0);
    });
    mount('depot', (g) => {
      g.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.7, 1)),
        new THREE.LineBasicMaterial({ color: CREAM, transparent: true, opacity: 0.45 })
      ));
      const mat = new THREE.MeshBasicMaterial({ color: ACCENT });
      [[0.9, 0.4, 0.2], [-0.7, 0.8, -0.3], [0.2, -0.85, 0.55], [-0.35, -0.4, -0.9]].forEach((p) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), mat);
        s.position.set(p[0], p[1], p[2]);
        g.add(s);
      });
      g.rotation.set(0.3, 0.4, 0);
    });
    mount('cell', (g) => {
      function slab(w, h, d, color, y) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: color }));
        m.position.y = y;
        g.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0a0a0a })));
        g.children[g.children.length - 1].position.y = y;
        g.add(m);
      }
      slab(2.4, 0.55, 1.5, CREAM, 0.62);
      slab(2.4, 0.08, 1.5, ACCENT, 0);
      slab(2.4, 0.55, 1.5, 0x8a8680, -0.62);
      g.rotation.set(0.5, 0.6, 0);
    });
  })();

  /* ===== Nav overlay ===== */
  const menuBtn = document.getElementById('menuBtn');
  const navOverlay = document.getElementById('navOverlay');
  let navOpen = false;

  function setNav(open) {
    navOpen = open;
    menuBtn.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menuBtn.textContent = open ? '×' : '+';
    navOverlay.classList.toggle('open', open);
    if (open) navOverlay.removeAttribute('hidden');
    else navOverlay.setAttribute('hidden', '');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  menuBtn.addEventListener('click', () => setNav(!navOpen));
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.addEventListener('click', () => setNav(false));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && navOpen) setNav(false);
  });

  navOverlay.addEventListener('mousemove', (e) => {
    if (reduceMotion || !navOpen) return;
    document.querySelectorAll('.nav-item').forEach((item) => {
      const r = item.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 220) {
        const f = (220 - dist) / 220;
        item.style.transform = `translate(${-dx * 0.08 * f}px, ${-dy * 0.08 * f}px)`;
      } else {
        item.style.transform = 'translate(0,0)';
      }
    });
  });

  /* ===== Reveal on scroll ===== */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        io.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

  /* ===== Counters ===== */
  const vals = [...document.querySelectorAll('.val[data-to]')];
  function fmt(el, x) {
    const d = +(el.dataset.dec || 0);
    return (el.dataset.pre || '') + x.toLocaleString('en-GB', {
      minimumFractionDigits: d,
      maximumFractionDigits: d
    }) + (el.dataset.suf || '');
  }
  if (!reduceMotion && 'IntersectionObserver' in window) {
    vals.forEach((el) => { el.textContent = fmt(el, 0); });
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        cio.unobserve(e.target);
        const el = e.target;
        const to = +el.dataset.to;
        const st = performance.now();
        const dur = 1100;
        (function frame(n) {
          const k = Math.min(1, (n - st) / dur);
          const v = to * (1 - Math.pow(1 - k, 3));
          el.textContent = fmt(el, k < 1 ? Math.round(v) : to);
          if (k < 1) requestAnimationFrame(frame);
        })(st);
      });
    }, { threshold: 0.55 });
    vals.forEach((el) => cio.observe(el));
  }

  /* ===== Evolving background ===== */
  const stops = [
    [22, 22, 22],
    [12, 12, 12],
    [20, 20, 20],
    [10, 10, 10],
    [24, 22, 21],
    [10, 10, 10]
  ];
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpColor(c1, c2, t) {
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }
  const root = document.documentElement;
  function updateField() {
    const max = Math.max(document.body.scrollHeight - innerHeight, 1);
    const p = Math.min(Math.max(scrollY / max, 0), 1);
    const segCount = stops.length - 1;
    const segPos = p * segCount;
    const idx = Math.min(Math.floor(segPos), segCount - 1);
    const localT = segPos - idx;
    const a = lerpColor(stops[idx], stops[idx + 1], localT);
    const b = lerpColor(stops[(idx + 1) % stops.length], stops[(idx + 2) % stops.length], localT);
    const c = lerpColor(stops[idx], stops[(idx + 2) % stops.length], localT);
    root.style.setProperty('--bg1', `${a[0] | 0},${a[1] | 0},${a[2] | 0}`);
    root.style.setProperty('--bg2', `${b[0] | 0},${b[1] | 0},${b[2] | 0}`);
    root.style.setProperty('--bg3', `${c[0] | 0},${c[1] | 0},${c[2] | 0}`);
  }
  window.addEventListener('scroll', () => requestAnimationFrame(updateField), { passive: true });
  updateField();

  /* ===== Horizontal gallery (desktop) ===== */
  const galleryPin = document.getElementById('gallery');
  const galleryTrack = document.getElementById('galleryTrack');
  function isDesktopGallery() {
    return window.matchMedia('(min-width: 721px)').matches;
  }
  function updateGallery() {
    if (!galleryPin || !galleryTrack || !isDesktopGallery()) {
      if (galleryTrack) galleryTrack.style.transform = '';
      return;
    }
    const rect = galleryPin.getBoundingClientRect();
    const total = galleryPin.offsetHeight - innerHeight;
    const progress = Math.min(Math.max(-rect.top / Math.max(total, 1), 0), 1);
    const maxTranslate = Math.max(galleryTrack.scrollWidth - innerWidth + 40, 0);
    galleryTrack.style.transform = `translateX(-${progress * maxTranslate}px)`;
  }
  window.addEventListener('scroll', () => requestAnimationFrame(updateGallery), { passive: true });
  window.addEventListener('resize', updateGallery);
  window.addEventListener('load', updateGallery);

  /* ===== CTA proximity ===== */
  const ctaCircle = document.getElementById('ctaCircle');
  document.addEventListener('mousemove', (e) => {
    if (reduceMotion || !ctaCircle) return;
    const r = ctaCircle.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    if (dist < 280) {
      const f = (280 - dist) / 280;
      ctaCircle.style.transform = `scale(${1 + f * 0.08})`;
    } else {
      ctaCircle.style.transform = 'scale(1)';
    }
  });

  /* ===== Voucher demo ===== */
  const V = [
    { id: 'C-0142', who: 'Crew', diet: 'Halal', meals: ['Lunch', 'Dinner'] },
    { id: 'A-0087', who: 'Artist', diet: 'Vegan', meals: ['Lunch', 'Dinner'] },
    { id: 'S-0031', who: 'Supplier', diet: 'No restriction', meals: ['Lunch'] }
  ];
  const TIMES = {
    lunch: { label: '12:40', meal: 'Lunch' },
    gap: { label: '16:10', meal: null },
    dinner: { label: '18:30', meal: 'Dinner' }
  };
  let now = 'lunch';
  let served = {};
  let tally = { s: 0, ok: 0, bad: 0 };
  const screen = document.getElementById('screen');
  const st = document.getElementById('state');
  const dt = document.getElementById('detail');

  function qr(seed) {
    let n = 21, h = 0, i, cells = '';
    for (i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
    function rnd() {
      h ^= h << 13; h >>>= 0;
      h ^= h >>> 17; h >>>= 0;
      h ^= h << 5; h >>>= 0;
      return h / 4294967296;
    }
    function finder(x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#0a0a0a"/><rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#0a0a0a"/>';
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const inF = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
      if (!inF && rnd() > 0.52) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#0a0a0a"/>';
    }
    return '<svg viewBox="0 0 21 21" aria-hidden="true" shape-rendering="crispEdges">' + cells + finder(0, 0) + finder(14, 0) + finder(0, 14) + '</svg>';
  }

  const tk = document.getElementById('tickets');
  if (tk) {
    V.forEach((v) => {
      const b = document.createElement('button');
      b.className = 'ticket';
      b.type = 'button';
      b.setAttribute('aria-label', 'Scan ' + v.who + ' voucher ' + v.id);
      b.innerHTML = qr(v.id) + '<span class="who">' + v.who + ' ' + v.id + '</span><span class="meta">' + v.diet + '. ' + v.meals.join(' and ') + '.</span><span class="scan">Scan</span>';
      b.addEventListener('click', () => scan(v));
      tk.appendChild(b);
    });
  }

  function show(kind, title, detail) {
    if (!screen) return;
    screen.className = 'screen' + (kind ? ' ' + kind : '');
    void screen.offsetWidth;
    screen.classList.add('pop');
    st.textContent = title;
    dt.textContent = detail;
    document.getElementById('tScans').textContent = tally.s;
    document.getElementById('tOk').textContent = tally.ok;
    document.getElementById('tBad').textContent = tally.bad;
  }

  function scan(v) {
    const T = TIMES[now];
    tally.s++;
    if (!T.meal) {
      tally.bad++;
      return show('bad', 'Blocked: outside meal hours', 'No meal window is open at ' + T.label + '.');
    }
    if (v.meals.indexOf(T.meal) < 0) {
      tally.bad++;
      return show('bad', 'Blocked: not scheduled', v.who + ' ' + v.id + ' has no ' + T.meal.toLowerCase() + ' in their allowance.');
    }
    const key = v.id + T.meal;
    if (served[key]) {
      tally.bad++;
      return show('bad', 'Blocked: duplicate claim', v.id + ' already had ' + T.meal.toLowerCase() + ' at ' + served[key] + '.');
    }
    served[key] = T.label;
    tally.ok++;
    show('ok', 'Granted: ' + T.meal, v.who + ' ' + v.id + ', ' + v.diet.toLowerCase() + '.');
  }

  document.querySelectorAll('.seg').forEach((b) => {
    b.addEventListener('click', () => {
      now = b.dataset.t;
      document.querySelectorAll('.seg').forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
      document.getElementById('demoClock').textContent = TIMES[now].label;
    });
  });
  const resetBtn = document.getElementById('reset');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      served = {};
      tally = { s: 0, ok: 0, bad: 0 };
      show('', 'Ready to scan', 'Pick a voucher below.');
    });
  }

  /* ===== Before/after compare ===== */
  (function () {
    const box = document.getElementById('kkCompare');
    if (!box) return;
    const h = box.querySelector('.handle');
    let pos = 50;
    let dragging = false;
    function set(p) {
      pos = Math.max(0, Math.min(100, p));
      box.style.setProperty('--pos', pos + '%');
      h.setAttribute('aria-valuenow', Math.round(pos));
      h.setAttribute('aria-valuetext', Math.round(pos) + '% old site shown');
    }
    function fromX(x) {
      const r = box.getBoundingClientRect();
      set((x - r.left) / r.width * 100);
    }
    box.addEventListener('pointerdown', (e) => {
      dragging = true;
      box.setPointerCapture(e.pointerId);
      fromX(e.clientX);
      h.focus({ preventScroll: true });
    });
    box.addEventListener('pointermove', (e) => { if (dragging) fromX(e.clientX); });
    box.addEventListener('pointerup', () => { dragging = false; });
    box.addEventListener('pointercancel', () => { dragging = false; });
    h.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 2;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(pos - step); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(pos + step); e.preventDefault(); }
      else if (e.key === 'Home') { set(0); e.preventDefault(); }
      else if (e.key === 'End') { set(100); e.preventDefault(); }
    });
    set(50);
  })();

  /* ===== Kamkav colour, light cream/green or the site's dark coral ===== */
  (function initKamkavMode() {
    const phone = document.querySelector('.kk-phone');
    const buttons = document.querySelectorAll('[data-kk]');
    if (!phone || !buttons.length) return;
    function setMode(mode) {
      phone.dataset.mode = mode;
      buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.kk === mode ? 'true' : 'false'));
    }
    buttons.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.kk)));
    setMode(phone.dataset.mode || 'dark');
  })();

  /* ===== Periodic toolkit (research / pharma / rnd) ===== */
  (function initToolkit() {
    const host = document.getElementById('ptable');
    const cfg = window.AFIF_TOOLKIT;
    if (!host || !cfg || !cfg.elements) return;
    const S = document.getElementById('dSym');
    const N = document.getElementById('dName');
    const T = document.getElementById('dText');
    const groups = cfg.groups || {};
    const E = cfg.elements;
    function pick(i, btn) {
      const e = E[i];
      const groupLabel = groups[e[2]] || e[2];
      if (S) S.textContent = e[0];
      if (N) N.textContent = e[1] + ', ' + groupLabel;
      if (T) T.textContent = e[3];
      host.querySelectorAll('.el').forEach((x) => x.setAttribute('aria-pressed', x === btn ? 'true' : 'false'));
    }
    E.forEach((e, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'el g-' + e[2];
      b.setAttribute('aria-pressed', 'false');
      b.setAttribute('aria-label', e[1]);
      b.innerHTML = '<span class="n" aria-hidden="true">' + (i + 1) + '</span><b aria-hidden="true">' + e[0] + '</b><small aria-hidden="true">' + e[1] + '</small>';
      b.addEventListener('click', () => pick(i, b));
      host.appendChild(b);
    });
    const start = Math.min(cfg.startIndex || 0, Math.max(E.length - 1, 0));
    if (host.children[start]) pick(start, host.children[start]);
  })();

  /* Close overlay when switching site pages */
  document.querySelectorAll('.site-rail a').forEach((a) => {
    a.addEventListener('click', () => {
      if (navOpen) setNav(false);
    });
  });
})();
