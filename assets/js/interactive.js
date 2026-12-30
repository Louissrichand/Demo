/* ============================================================
   root+ home page — interactive parts
     1. Stage   slide from Balance (day) to Goodnight (night)
     2. CFU     the dose drawn as microbes that move when touched
     3. Finder  three questions that lead to one formula
   All three share one chosen formula: change it in one place and the
   others follow. Text that scripts write is re-rendered on "rp:lang".
   Loads after main.js, which owns the waitlist form.
   ============================================================ */
(function () {
  "use strict";

  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function one(sel, root) { return (root || document).querySelector(sel); }
  function all(sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); }
  function isThai() { return document.documentElement.getAttribute("lang") === "th"; }
  function say(text) { return isThai() ? text.th : text.en; }
  function track(name, props) { if (window.rpTrack) window.rpTrack(name, props); }

  /* ---------- The formula all three parts share ---------- */
  var current = "balance";
  var followers = [];

  function choose(id, source) {
    if (id === current) return;
    current = id;
    followers.forEach(function (fn) { fn(id, source); });
    track("formula_view", { product: id, source: source });
  }

  /* ============================================================
     1. Stage
     --t runs from 0 (Balance, day) to 1 (Goodnight, night). The CSS
     moves the sky, sun, moon and packs from that one number.
     ============================================================ */
  (function stage() {
    var el = document.getElementById("stage");
    if (!el) return;

    var range = one(".stage__range", el);
    var ends = all(".stage__end", el);
    var panels = { balance: one(".stage__panel--b", el), goodnight: one(".stage__panel--g", el) };
    var t = 0;
    var frame = 0;
    var drag = null;

    function paint(value) {
      t = value;
      el.style.setProperty("--t", value.toFixed(4));
      range.value = Math.round(value * 100);
    }

    /* Only the visible product can be tabbed to, clicked or read aloud. */
    function mark(id) {
      ends.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-pick") === id)); });
      range.setAttribute("aria-valuetext", id === "balance" ? "Balance" : "Goodnight");
      panels.balance.inert = id !== "balance";
      panels.goodnight.inert = id !== "goodnight";
    }

    function glide(id) {
      var from = t;
      var to = id === "goodnight" ? 1 : 0;
      var length = 260 + 620 * Math.abs(to - from);
      var start = 0;
      cancelAnimationFrame(frame);
      mark(id);
      if (still) { paint(to); return; }
      frame = requestAnimationFrame(function step(now) {
        start = start || now;
        var k = Math.min(1, (now - start) / length);
        paint(from + (to - from) * (1 - Math.pow(1 - k, 3)));
        if (k < 1) frame = requestAnimationFrame(step);
      });
    }

    function go(id) { glide(id); choose(id, "stage"); }
    function release() { go(t >= 0.5 ? "goodnight" : "balance"); }

    range.addEventListener("input", function () { cancelAnimationFrame(frame); paint(range.value / 100); });
    range.addEventListener("change", release);
    /* One key press is one product; stepping 1% at a time would be useless. */
    range.addEventListener("keydown", function (e) {
      var id = /^(ArrowRight|ArrowUp|PageUp|End)$/.test(e.key) ? "goodnight"
             : /^(ArrowLeft|ArrowDown|PageDown|Home)$/.test(e.key) ? "balance" : null;
      if (id) { e.preventDefault(); go(id); }
    });
    ends.forEach(function (b) { b.addEventListener("click", function () { go(b.getAttribute("data-pick")); }); });

    /* The scene itself can be dragged too. The text stays selectable. */
    el.addEventListener("pointerdown", function (e) {
      if (e.button || e.target.closest("a, button, input, .stage__panel:not([inert])")) return;
      cancelAnimationFrame(frame);
      drag = { x: e.clientX, t: t };
      el.setPointerCapture(e.pointerId);
      el.classList.add("is-drag");
    });
    el.addEventListener("pointermove", function (e) {
      if (drag) paint(Math.max(0, Math.min(1, drag.t + (drag.x - e.clientX) / (el.offsetWidth * 0.55))));
    });
    ["pointerup", "pointercancel"].forEach(function (name) {
      el.addEventListener(name, function () {
        if (!drag) return;
        drag = null;
        el.classList.remove("is-drag");
        release();
      });
    });

    followers.push(function (id, source) { if (source !== "stage") glide(id); });
    mark("balance");
    paint(0);

    /* One small nudge the first time it is seen, to show that it moves. */
    if (!still && "IntersectionObserver" in window) {
      var seen = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        seen.disconnect();
        setTimeout(function () {
          if (t !== 0 || drag || current !== "balance") return;
          var start = 0;
          frame = requestAnimationFrame(function step(now) {
            start = start || now;
            var k = Math.min(1, (now - start) / 1300);
            paint(Math.sin(k * Math.PI) * 0.2);
            if (k < 1) frame = requestAnimationFrame(step);
          });
        }, 500);
      }, { threshold: 0.55 });
      seen.observe(el);
    }
  })();

  /* ============================================================
     2. CFU
     One rod stands for 10 million CFU, so 30 billion is 3,000 rods and
     20 billion is 2,000. Change `rods` whenever a dose changes.
     ============================================================ */
  (function cfu() {
    var box = document.getElementById("cfu");
    if (!box) return;

    var DOSE = {
      balance:   { rods: 3000, figure: "30", color: "#d8f229", label: { en: "30 billion CFU", th: "30 พันล้าน CFU" } },
      goodnight: { rods: 2000, figure: "20", color: "#cfc0f4", label: { en: "20 billion CFU", th: "20 พันล้าน CFU" } }
    };
    var MOST = 3000;

    var canvas = one("canvas", box);
    var g = canvas.getContext("2d");
    var shakeBtn = one(".cfu__shake", box);
    var width = 0, height = 0, density = 1;
    var rods = [];
    var gap = 6;             /* distance between rods, sets how big they are drawn */
    var frame = 0;
    var started = false, onScreen = false;
    var pointer = null;
    var quiet = 0;           /* frames in a row with next to no movement */

    /* Spread n points evenly inside the drawn figure ("30" or "20"). */
    function spots(dose) {
      var sheet = document.createElement("canvas");
      sheet.width = width;
      sheet.height = height;
      var c = sheet.getContext("2d", { willReadFrequently: true });
      c.font = "800 " + Math.min(width, height) * 0.78 + "px Manrope, sans-serif";
      c.textAlign = "center";
      var tall = c.measureText(dose.figure).actualBoundingBoxAscent;
      c.fillText(dose.figure, width / 2, height * 0.43 + tall / 2);

      var px = c.getImageData(0, 0, width, height).data;
      var area = 0, i, x, y, row;
      for (i = 3; i < px.length; i += 4) if (px[i] > 128) area++;
      var pitch = Math.sqrt(area / dose.rods) * 0.97;

      var list = [];
      for (y = pitch / 2, row = 0; y < height; y += pitch, row++) {
        for (x = row % 2 ? pitch : pitch / 2; x < width; x += pitch) {
          var sx = x + (Math.random() - 0.5) * pitch * 0.55;
          var sy = y + (Math.random() - 0.5) * pitch * 0.55;
          if (px[((sy | 0) * width + (sx | 0)) * 4 + 3] > 128) list.push([sx, sy]);
        }
      }
      for (i = list.length - 1; i > 0; i--) {
        var j = Math.random() * (i + 1) | 0, swap = list[i];
        list[i] = list[j];
        list[j] = swap;
      }
      while (list.length && list.length < dose.rods) {
        var near = list[Math.random() * list.length | 0];
        list.push([near[0] + (Math.random() - 0.5) * pitch, near[1] + (Math.random() - 0.5) * pitch]);
      }
      gap = pitch;
      return list.slice(0, dose.rods);
    }

    /* Give every rod a place to go. Rods the smaller dose doesn't need fall out. */
    function aim(jump) {
      var list = spots(DOSE[current]);
      for (var i = 0; i < MOST; i++) {
        var r = rods[i] || (rods[i] = {
          x: Math.random() * width, y: -Math.random() * height * 1.1, vx: 0, vy: 0,
          angle: Math.random() * Math.PI, pull: 0.018 + Math.random() * 0.022
        });
        var to = list[i];
        r.used = !!to;
        if (to) {
          r.tx = to[0];
          r.ty = to[1];
          if (r.gone) { r.gone = false; r.x = Math.random() * width; r.y = -20; }
        } else {
          r.tx = r.x + (Math.random() - 0.5) * width * 0.3;
          r.ty = height + 60 + Math.random() * 200;
        }
        if (jump) { r.x = r.tx; r.y = r.ty; r.vx = r.vy = 0; r.gone = !to; }
      }
    }

    function draw() {
      var half = Math.max(2.6, gap * 0.42) / 2;
      g.setTransform(density, 0, 0, density, 0, 0);
      g.clearRect(0, 0, width, height);
      g.lineCap = "round";
      g.lineWidth = Math.max(2.4, gap * 0.5);
      g.strokeStyle = DOSE[current].color;
      g.beginPath();
      rods.forEach(function (r) {
        if (r.gone) return;
        var dx = Math.cos(r.angle) * half, dy = Math.sin(r.angle) * half;
        g.moveTo(r.x - dx, r.y - dy);
        g.lineTo(r.x + dx, r.y + dy);
      });
      g.stroke();
    }

    function tick() {
      var energy = 0, reach = Math.min(120, width * 0.22);
      rods.forEach(function (r) {
        if (r.gone) return;
        r.vx += (r.tx - r.x) * r.pull;
        r.vy += (r.ty - r.y) * r.pull;
        if (pointer) {
          var dx = r.x - pointer.x, dy = r.y - pointer.y, far = Math.sqrt(dx * dx + dy * dy) || 1;
          if (far < reach) {
            var push = (1 - far / reach) * 5.2;
            r.vx += dx / far * push;
            r.vy += dy / far * push;
          }
        }
        r.vx *= 0.84;
        r.vy *= 0.84;
        r.x += r.vx;
        r.y += r.vy;
        var speed = Math.abs(r.vx) + Math.abs(r.vy);
        energy += speed;
        if (speed > 0.5) r.angle += speed * 0.025;
        if (!r.used && r.y > height + 40) r.gone = true;
      });
      draw();
      /* Stop drawing once settled or scrolled away, so an idle page costs nothing. */
      quiet = energy / rods.length < 0.03 && !pointer ? quiet + 1 : 0;
      frame = onScreen && quiet < 20 ? requestAnimationFrame(tick) : 0;
    }

    function wake() {
      quiet = 0;
      if (!started) return;
      if (still) { aim(true); draw(); }
      else if (onScreen && !frame) frame = requestAnimationFrame(tick);
    }

    function shake(x, y) {
      rods.forEach(function (r) {
        var dx = r.x - x, dy = r.y - y, far = Math.sqrt(dx * dx + dy * dy) || 1, push = 9 + Math.random() * 26;
        r.vx += dx / far * push;
        r.vy += dy / far * push;
      });
      wake();
    }

    function resize() {
      var b = box.getBoundingClientRect(), w = b.width | 0, h = b.height | 0;
      if (!w || (w === width && h === height)) return;
      width = w;
      height = h;
      density = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = w * density;
      canvas.height = h * density;
      if (started) { aim(true); draw(); }
    }

    function label() {
      var dose = DOSE[current], count = dose.rods.toLocaleString("en-US");
      one("[data-cfu]", box).textContent = say(dose.label);
      canvas.setAttribute("aria-label", isThai()
        ? dose.label.th + " ต่อซอง วาดเป็นจุลินทรีย์ " + count + " ตัว"
        : dose.label.en + " per sachet, drawn as " + count + " microbes");
    }

    function show(id) {
      box.setAttribute("data-formula", id);
      label();
      all("#science .seg [data-pick]").forEach(function (b) {
        b.setAttribute("aria-pressed", String(b.getAttribute("data-pick") === id));
      });
      all("#science .inside__set").forEach(function (s) { s.hidden = s.getAttribute("data-set") !== id; });
      if (started) { aim(false); wake(); }
    }

    all("#science .seg [data-pick]").forEach(function (b) {
      b.addEventListener("click", function () { choose(b.getAttribute("data-pick"), "inside"); });
    });
    followers.push(show);

    /* Same rule as the FAQ: opening one closes the others. */
    all("#science .inside__set").forEach(function (set) {
      var items = all("details", set);
      items.forEach(function (item) {
        item.addEventListener("toggle", function () {
          if (item.open) items.forEach(function (other) { if (other !== item) other.open = false; });
        });
      });
    });

    function at(e) {
      var b = box.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    }
    function letGo() { pointer = null; wake(); }

    if (still) {
      shakeBtn.hidden = true;
    } else {
      shakeBtn.addEventListener("click", function () {
        shake(width / 2, height * 0.45);
        track("cfu_shake", { product: current });
      });
      box.addEventListener("pointermove", function (e) { pointer = at(e); wake(); });
      box.addEventListener("pointerdown", function (e) {
        if (e.target.closest("button")) return;
        var p = at(e);
        shake(p.x, p.y);
      });
      box.addEventListener("pointerleave", letGo);
      box.addEventListener("pointercancel", letGo);
      box.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") letGo(); });
    }

    document.addEventListener("rp:lang", label);
    resize();
    if ("ResizeObserver" in window) new ResizeObserver(resize).observe(box);
    show(current);

    /* Start on first sight, once Manrope is ready (or after 1.5 s without it). */
    function start() {
      if (started) return;
      started = true;
      aim(still);
      wake();
    }
    function begin() {
      if (started) { wake(); return; }
      setTimeout(start, 1500);
      if (document.fonts && document.fonts.load) document.fonts.load("800 100px Manrope", "30").then(start, start);
      else start();
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        if (onScreen) begin();
      }, { threshold: 0.25 }).observe(box);
    } else {
      onScreen = true;
      begin();
    }
  })();

  /* ============================================================
     3. Finder
     Preference only: it asks what people want to look after and which
     flavour they like. It must not diagnose or promise a result.
     ============================================================ */
  (function finder() {
    var root = document.getElementById("finderBody");
    var packs = document.getElementById("finderPacks");
    if (!root || !packs) return;

    /* \u2060 keeps "เบอร์รี" from breaking across two lines. */
    var QUESTIONS = [
      { weight: 4, ask: { en: "What do you want to look after first?", th: "ตอนนี้อยากดูแลเรื่องไหนก่อน?" }, answers: [
        { to: "balance",   text: { en: "My gut, every day", th: "ท้องและลำไส้ในทุกวัน" } },
        { to: "goodnight", text: { en: "My rest at night", th: "การพักผ่อนตอนกลางคืน" } },
        { to: null,        text: { en: "Not sure yet", th: "ยังไม่แน่ใจ" } }
      ] },
      { weight: 2, ask: { en: "Which sounds more like your week?", th: "สัปดาห์ของคุณเป็นแบบไหนมากกว่า?" }, answers: [
        { to: "balance",   text: { en: "Meals at odd hours", th: "กินไม่ค่อยเป็นเวลา" } },
        { to: "goodnight", text: { en: "Still thinking about work at bedtime", th: "ถึงเวลานอนแล้วยังคิดเรื่องงาน" } }
      ] },
      { weight: 1, ask: { en: "Which flavour would you pick?", th: "ชอบรสไหนมากกว่า?" }, answers: [
        { to: "balance",   text: { en: "Pineapple yogurt", th: "โยเกิร์ตสับปะรด" } },
        { to: "goodnight", text: { en: "Berry yogurt", th: "เบอร์\u2060รีโยเกิร์ต" } }
      ] }
    ];
    var RESULTS = {
      balance: { name: "Balance", why: {
        en: "From your answers, Balance looks like the better fit. It has 10 strains and 30 billion CFU in every sachet, in pineapple yogurt flavour.",
        th: "จากคำตอบของคุณ Balance น่าจะเข้ากับคุณมากกว่า มี 10 สายพันธุ์ 30 พันล้าน CFU ในทุกซอง รสโยเกิร์ตสับปะรด" } },
      goodnight: { name: "Goodnight", why: {
        en: "From your answers, Goodnight looks like the better fit. It has 10 strains and 20 billion CFU with Delight TS™ in every sachet, in berry yogurt flavour.",
        th: "จากคำตอบของคุณ Goodnight น่าจะเข้ากับคุณมากกว่า มี 10 สายพันธุ์ 20 พันล้าน CFU พร้อม Delight TS™ ในทุกซอง รสเบอร์\u2060รีโยเกิร์ต" } }
    };
    var WORDS = {
      back:  { en: "Back", th: "ย้อนกลับ" },
      start: { en: "Start with ", th: "ลองเริ่มที่ " },
      join:  { en: "Join the list for ", th: "ลงชื่อรับสิทธิ์ " },
      again: { en: "Start again", th: "ตอบใหม่" },
      note:  { en: "Based on what you like, not medical advice.", th: "แนะนำจากความชอบของคุณ ไม่ใช่คำแนะนำทางการแพทย์" }
    };

    var step = 0;
    var picks = [];

    /* Above zero leans to Balance, below to Goodnight. Weights 4, 2, 1 and a
       last question without "not sure" make a tie impossible. */
    function score() {
      return picks.reduce(function (sum, pick, i) {
        var to = QUESTIONS[i].answers[pick].to;
        return sum + (to === "balance" ? 1 : to === "goodnight" ? -1 : 0) * QUESTIONS[i].weight;
      }, 0);
    }
    function answer() { return score() > 0 ? "balance" : "goodnight"; }

    function lean() {
      var s = score(), done = step === QUESTIONS.length;
      if (s) packs.setAttribute("data-lean", answer()); else packs.removeAttribute("data-lean");
      packs.style.setProperty("--lean", done ? 1 : Math.min(0.75, Math.abs(s) / 7 + 0.15).toFixed(2));
    }

    function make(tag, cls, text) {
      var el = document.createElement(tag);
      if (cls) el.className = cls;
      if (text != null) el.textContent = text;
      if (tag === "button") el.type = "button";
      return el;
    }

    function pick(n, button) {
      picks[step] = n;
      button.classList.add("is-on");
      step++;
      lean();
      if (step === QUESTIONS.length) {
        choose(answer(), "finder");
        track("finder_done", { product: answer() });
      }
      setTimeout(function () { render(true); }, still ? 0 : 220);
    }
    function back() { step--; picks.length = step; lean(); render(true); }
    function restart() { step = 0; picks = []; lean(); render(true); }

    function questionView(view) {
      var q = QUESTIONS[step];
      var heading = view.appendChild(make("h3", "h3", say(q.ask)));
      var list = view.appendChild(make("div", "finder__opts"));
      var answered = false;
      q.answers.forEach(function (a, n) {
        var b = list.appendChild(make("button", "finder__opt", say(a.text)));
        /* A fast double tap must not answer the next question as well. */
        b.addEventListener("click", function () { if (!answered) { answered = true; pick(n, b); } });
      });
      if (step) view.appendChild(make("button", "finder__link", say(WORDS.back))).addEventListener("click", back);
      return heading;
    }

    function resultView(view) {
      var id = answer(), r = RESULTS[id];
      var heading = view.appendChild(make("h3", "h3", say(WORDS.start) + r.name));
      view.appendChild(make("p", "lead", say(r.why)));
      var row = view.appendChild(make("div", "finder__res"));
      /* data-product: main.js picks this up and fills in the waitlist form. */
      var join = row.appendChild(make("a", "btn btn--primary", say(WORDS.join) + r.name));
      join.href = "#waitlist";
      join.setAttribute("data-product", id);
      row.appendChild(make("button", "finder__link", say(WORDS.again))).addEventListener("click", restart);
      view.appendChild(make("p", "finder__note", say(WORDS.note)));
      return heading;
    }

    function render(focus) {
      var view = make("div", "finder__view");
      var bar = view.appendChild(make("div", "finder__bar"));
      bar.setAttribute("aria-hidden", "true");
      QUESTIONS.forEach(function (q, i) { bar.appendChild(make("i", i <= step ? "on" : "")); });
      var heading = (step < QUESTIONS.length ? questionView : resultView)(view);
      heading.tabIndex = -1;
      root.textContent = "";
      root.appendChild(view);
      if (focus) heading.focus({ preventScroll: true });
    }

    document.addEventListener("rp:lang", function () { render(false); });
    render(false);
  })();
})();
