/* ============================================================
   Home page — roots that grow toward your hand
   They start from the top edge, follow the pointer or a finger, and
   bend around the words instead of crossing them. A few find their own
   way down when the section first comes into view.

   Purely decorative: the canvas is hidden from screen readers, and with
   reduced motion the roots are simply there, fully grown. The loop stops
   by itself as soon as nothing is growing.
   ============================================================ */
(function () {
  "use strict";

  var box = document.getElementById("belief");
  var cv = box && box.querySelector(".roots__canvas");
  if (!cv || !cv.getContext || !window.ResizeObserver || !window.IntersectionObserver) return;

  var again = box.querySelector(".roots__clear"), wrap = box.querySelector(".wrap");
  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var MOST = 7000, INTRO = 190, STEP = 3;
  var g = cv.getContext("2d");
  var layer = document.createElement("canvas"), lg = layer.getContext("2d");
  var W = 0, H = 0, keep = null, fitted = "";
  var nodes = [], tips = [], buds = [];
  var goal = null, goalUntil = 0, wait = 0, show = 0;
  var seen = false, frame = 0, last = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------- Size, and the space the words need ---------- */
  function fit() {
    var w = box.clientWidth, h = box.clientHeight, l = 1e9, r = 0, t = 1e9, b = 0;
    if (!w || !h) return;
    /* Top and height come from offset*, because the words slide in on
       scroll. Width comes from the text itself: its box can be wider. */
    var range = document.createRange(), left = box.getBoundingClientRect().left;
    Array.prototype.forEach.call(wrap.children, function (el) {
      range.selectNodeContents(el);
      var line = range.getBoundingClientRect();
      l = Math.min(l, Math.round(line.left - left)); r = Math.max(r, Math.round(line.right - left));
      t = Math.min(t, wrap.offsetTop + el.offsetTop); b = Math.max(b, wrap.offsetTop + el.offsetTop + el.offsetHeight);
    });
    var key = [w, h, l, r, t, b].join();
    if (key === fitted) return;
    fitted = key; W = w; H = h;
    keep = { x: (l + r) / 2, y: (t + b) / 2, w: Math.min((r - l) / 2 + 34, w / 2 - 26), h: (b - t) / 2 + 16 };
    var d = Math.min(2, window.devicePixelRatio || 1);
    [cv, layer].forEach(function (c) { c.width = Math.round(w * d); c.height = Math.round(h * d); });
    g.setTransform(d, 0, 0, d, 0, 0); lg.setTransform(d, 0, 0, d, 0, 0); lg.lineCap = "round";
    plant(INTRO);
  }

  function plant(intro) {
    lg.clearRect(0, 0, W, H);
    nodes = []; tips = []; buds = []; goal = null; show = intro;
    for (var i = 0; i < 5; i++) nodes.push({ x: W * (0.5 + (i - 2) * 0.05), y: -4, w: 7 });
    if (still) {
      while (show > 0 || tips.length) step(0);
      buds.forEach(function (b) { b.t = 1; });
    }
    paint();
    wake();
  }

  /* Under 1 is on the words. The field is a rounded box, so roots bend. */
  function field(x, y) { return Math.pow((x - keep.x) / keep.w, 4) + Math.pow((y - keep.y) / keep.h, 4); }

  /* ---------- Growing ---------- */
  function sprout(p) {
    var best = null, d0 = 1e12, skip = nodes.length > 2500 ? 3 : 1;
    for (var i = 0; i < nodes.length; i += skip) {
      var n = nodes[i], dx = n.x - p.x, dy = n.y - p.y, d = dx * dx + dy * dy + (n.w < 1.2 ? 9000 : 0);
      if (d < d0) { d0 = d; best = n; }
    }
    if (!best) return;
    tips.push({
      x: best.x, y: best.y, a: Math.atan2(p.y - best.y, p.x - best.x) + rnd(-0.7, 0.7),
      w: Math.max(1.4, Math.min(6, best.w * 0.86)),
      life: Math.max(30, Math.min(260, Math.sqrt(d0) / STEP + rnd(20, 60))), seek: true
    });
  }

  function grow(live) {
    /* New branches join the list while it is walked, as they should. */
    for (var i = 0; i < tips.length; i++) {
      var t = tips[i];
      if (live && t.seek) {
        var want = Math.atan2(goal.y - t.y, goal.x - t.x);
        t.a += Math.atan2(Math.sin(want - t.a), Math.cos(want - t.a)) * 0.07;
      }
      t.a += rnd(-0.24, 0.24);
      var near = field(t.x, t.y);
      if (near < 2.6) {
        /* Close to the words: turn until the root runs along them. */
        var out = Math.atan2(4 * Math.pow((t.y - keep.y) / keep.h, 3) / keep.h, 4 * Math.pow((t.x - keep.x) / keep.w, 3) / keep.w);
        var rel = Math.atan2(Math.sin(t.a - out), Math.cos(t.a - out)), side = Math.PI / 2 - 0.15;
        if (Math.abs(rel) > side) t.a = out + (rel < 0 ? -1 : 1) * Math.max(side, Math.abs(rel) - 0.5 * (2.8 - near) / 1.8);
      }
      var x = t.x + Math.cos(t.a) * STEP, y = t.y + Math.sin(t.a) * STEP;
      if (field(x, y) < 1) { t.life = 0; continue; }
      lg.strokeStyle = t.w > 2.4 ? "#e9dcc4" : "#b9ad97"; lg.lineWidth = t.w;
      lg.beginPath(); lg.moveTo(t.x, t.y); lg.lineTo(x, y); lg.stroke();
      t.x = x; t.y = y; t.life--; t.w = Math.max(0.7, t.w * 0.9925);
      if (nodes.length < MOST && t.life % 3 < 1) nodes.push({ x: x, y: y, w: t.w });
      if (t.w > 0.9 && tips.length < 70 && Math.random() < 0.035) {
        tips.push({ x: x, y: y, a: t.a + (Math.random() < 0.5 ? -1 : 1) * rnd(0.4, 1), w: t.w * 0.66, life: t.life * 0.5 + 12, seek: Math.random() < 0.3 });
      }
      if (x < -10 || x > W + 10 || y < -20 || y > H + 10) t.life = 0;
      if (t.life <= 0 && t.w < 1.6 && Math.random() < 0.5) buds.push({ x: x, y: y, t: 0, r: rnd(2.2, 4.2) });
    }
    tips = tips.filter(function (t) { return t.life > 0; });
    if (buds.length > 260) buds.splice(0, buds.length - 260);
  }

  function step(now) {
    var live = false;
    if (show > 0) {
      show--; live = true;
      goal = { x: W * (show % 2 ? 0.1 : 0.9), y: H * (1 - show / INTRO) };
      if (show % 7 === 0) sprout(goal);
    } else if (goal && now < goalUntil) {
      live = true;
      if (nodes.length < MOST && ++wait % 6 === 0) sprout(goal);
    }
    grow(live);
    if (tips.length < 40) grow(live);
  }

  function paint() {
    g.clearRect(0, 0, W, H);
    g.drawImage(layer, 0, 0, W, H);
    g.fillStyle = "#d8f229";
    buds.forEach(function (b) {
      g.beginPath(); g.arc(b.x, b.y, b.r * b.t, 0, Math.PI * 2); g.fill();
      b.t = Math.min(1, b.t + 0.04);
    });
  }

  /* ---------- Loop: only while visible and only while growing ---------- */
  function tick(now) {
    frame = 0;
    if (!seen) return;
    if (now - last > 11) { last = now; step(now); paint(); }
    if (show > 0 || tips.length || now < goalUntil || buds.some(function (b) { return b.t < 1; })) wake();
  }
  function wake() { if (!frame && seen && !still) frame = requestAnimationFrame(tick); }

  /* ---------- Hand ---------- */
  function aim(e, ms) {
    var r = box.getBoundingClientRect();
    show = 0;
    goal = { x: e.clientX - r.left, y: e.clientY - r.top };
    goalUntil = performance.now() + ms;
    if (again) again.hidden = false;
    wake();
  }
  if (!still) {
    box.addEventListener("pointermove", function (e) { aim(e, 350); });
    box.addEventListener("pointerdown", function (e) { aim(e, 1100); });
    if (again) {
      /* Pressing the button must not count as reaching for the roots. */
      ["pointermove", "pointerdown"].forEach(function (n) { again.addEventListener(n, function (e) { e.stopPropagation(); }); });
      again.addEventListener("click", function () { goalUntil = 0; plant(60); });
    }
  }

  var ro = new ResizeObserver(fit);
  ro.observe(box);
  Array.prototype.forEach.call(wrap.children, function (el) { ro.observe(el); });
  new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; wake(); }, { threshold: 0.15 }).observe(box);
  fit();
})();
