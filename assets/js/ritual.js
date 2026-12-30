/* ============================================================
   Product pages — the daily ritual as something you can do
   One number, t, runs the whole scene from 0 to 1:
     0.00–0.30  tear the sachet open
     0.30–0.78  pour it, then drink 1–2 glasses of water
     0.78–1.00  one sachet a day until the box of 15 is finished
   Drag the scene, use the slider, or press a step. Letting go always
   finishes the step, so nothing is left hanging in mid-air.

   The sachet is a plain drawing in the new box colours: the new pack
   artwork only covers the box. Swap SACHET for the real art when ready.
   ============================================================ */
(function () {
  "use strict";

  var root = document.getElementById("ritual");
  if (!root) return;

  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var product = document.documentElement.getAttribute("data-product") === "goodnight" ? "goodnight" : "balance";
  var RESTS = [0, 0.3, 0.78, 1];
  var SACHETS = 15;                        /* per box, as on the pack */
  var HINTS = [
    { en: "Drag to tear", th: "ลากเพื่อฉีกซอง" },
    { en: "Drag on to pour", th: "ลากต่อเพื่อเท" },
    { en: "Drag on for the days after", th: "ลากต่อเพื่อดูวันถัดไป" },
    { en: "One box, 15 sachets, 15 days", th: "1 กล่อง 15 ซอง ทานได้ 15 วัน" }
  ];

  /* ---------- The drawing ---------- */
  var BODY = "M-49-128C-45-90-45 90-50 140V159Q-50 165-44 165H44Q50 165 50 159V140C45 90 45-90 49-128Z";
  var STRIP = "M-49-128-50-146V-159Q-50-165-44-165H44Q50-165 50-159V-146L49-128Z";
  var SACHET =
    '<g class="r-body"><path class="r-pack" d="' + BODY + '"/>' +
      '<path class="r-seal" d="M-49 146H49M-49 152H49M-49 158H49"/>' +
      '<image href="assets/img/logo-white.png" x="-34" y="-108" width="68" height="29.5"/>' +
      '<path class="r-band" d="M-46-34H46V-2H-46Z"/>' +
      '<text class="r-name" y="-12.5">' + product.toUpperCase() + "</text>" +
      '<text class="r-gram" y="128">3.5 g</text>' +
      '<ellipse class="r-mouth" cy="-128" rx="49" ry="5"/></g>' +
    '<g class="r-strip"><path class="r-pack" d="' + STRIP + '"/><path class="r-seal" d="M-49-159H49M-49-153H49M-49-147H49"/></g>' +
    '<path class="r-cut" d="M-49-128H49"/>';

  function glass(x) {
    return '<g transform="translate(' + x + ' 0)"><g clip-path="url(#rGlass)"><rect class="r-water" x="-70" y="130" width="140" height="230"/></g>' +
      '<path class="r-glass" d="M-62 118-48 336Q-47 346-37 346H37Q47 346 48 336L62 118"/></g>';
  }
  function days() {
    var out = "";
    for (var i = 0; i < SACHETS; i++) {
      out += '<g class="r-day" transform="translate(' + (136 + (i % 5) * 72) + " " + (92 + Math.floor(i / 5) * 116) + ') scale(.29)">' +
        '<path class="r-pack" d="' + STRIP + '"/><path class="r-pack" d="' + BODY + '"/><path class="r-band" d="M-46-34H46V6H-46Z"/></g>';
    }
    return out;
  }

  var scene = document.createElement("div");
  scene.className = "ritual__scene";
  scene.innerHTML =
    '<svg viewBox="0 0 560 420" aria-hidden="true" focusable="false">' +
      '<defs><clipPath id="rGlass"><path d="M-59 118-45 335Q-44 343-37 343H37Q44 343 45 335L59 118Z"/></clipPath></defs>' +
      '<g class="r-grains"></g><g class="r-sachet">' + SACHET + "</g>" +
      '<g class="r-glasses">' + glass(200) + glass(360) + "</g>" +
      '<g class="r-days">' + days() + "</g></svg>" +
    '<p class="ritual__hint" aria-hidden="true"></p>' +
    '<input class="slide-range" type="range" min="0" max="100" value="0" step="1" aria-label="Tear, pour, then one a day" />';
  root.insertBefore(scene, root.firstChild);
  root.classList.add("is-live");
  root.setAttribute("data-formula", product);

  function one(sel) { return scene.querySelector(sel); }
  var range = one(".slide-range"), hint = one(".ritual__hint");
  var sachet = one(".r-sachet"), strip = one(".r-strip"), cut = one(".r-cut"), mouth = one(".r-mouth");
  var glasses = one(".r-glasses"), water = scene.querySelectorAll(".r-water");
  var daysBox = one(".r-days"), dayList = scene.querySelectorAll(".r-day");
  var steps = root.querySelectorAll(".ritual-step");
  var buttons = root.querySelectorAll(".ritual-step__go");

  /* Each grain's path depends only on t, so dragging back un-pours it. */
  var grains = [];
  (function () {
    var box = one(".r-grains"), NS = "http://www.w3.org/2000/svg";
    for (var i = 0; i < 170; i++) {
      var c = document.createElementNS(NS, "circle");
      c.setAttribute("r", (1.8 + Math.random() * 2.6).toFixed(1));
      box.appendChild(c);
      grains.push({ el: c, start: 0.385 + 0.15 * i / 170, lip: 12 + Math.random() * 30, drift: Math.random() * 70 - 12 });
    }
  })();

  /* ---------- Paint one moment ---------- */
  var t = 0, frame = 0, drag = null, finished = false;

  function part(from, to) { return Math.max(0, Math.min(1, (t - from) / (to - from))); }
  function soft(k) { return k * k * (3 - 2 * k); }
  function show(el, alpha) {
    el.style.opacity = alpha.toFixed(3);
    el.style.visibility = alpha > 0 ? "visible" : "hidden";
  }

  function paint(value) {
    t = value;
    range.value = Math.round(t * 100);

    /* Tear: the strip lifts from the left and hinges on the right. */
    var open = part(0.02, 0.24), off = soft(part(0.22, 0.3));
    strip.setAttribute("transform", "translate(" + (off * 90) + " " + (-off * 70) + ") rotate(" + (soft(open) * 38) + " 49 -128)");
    show(strip, 1 - off);
    show(cut, 1 - part(0, 0.06));
    show(mouth, open > 0 ? 1 : 0);

    /* Pour: tip it over, let it empty, then take it away. */
    var tip = soft(part(0.3, 0.41)), away = soft(part(0.57, 0.64));
    var angle = tip * 128, turn = angle * Math.PI / 180;
    var cx = 280 - tip * 60 - away * 180, cy = 212 - tip * 52 - away * 60;
    sachet.setAttribute("transform", "translate(" + cx.toFixed(1) + " " + cy.toFixed(1) + ") rotate(" + angle.toFixed(1) + ")");
    show(sachet, 1 - away);
    grains.forEach(function (g) {
      var fall = (t - g.start) / 0.085;
      if (fall < 0 || fall > 1) { g.el.style.visibility = "hidden"; return; }
      g.el.style.visibility = "visible";
      var x = 220 + 128 * Math.sin(turn) + g.lip * Math.cos(turn);
      var y = 160 - 128 * Math.cos(turn) + g.lip * Math.sin(turn);
      g.el.setAttribute("cx", (x + g.drift * fall).toFixed(1));
      g.el.setAttribute("cy", (y + 40 * fall + 190 * fall * fall).toFixed(1));
    });

    /* Water, one glass after the other. */
    var here = soft(part(0.6, 0.66)), gone = soft(part(0.79, 0.84));
    show(glasses, here * (1 - gone));
    glasses.setAttribute("transform", "translate(0 " + ((1 - here) * 40 - gone * 30).toFixed(1) + ")");
    water[0].setAttribute("y", 142 + 178 * part(0.665, 0.72));
    water[1].setAttribute("y", 142 + 178 * part(0.72, 0.775));

    /* Every day after that. */
    show(daysBox, soft(part(0.82, 0.87)));
    var done = Math.round(part(0.86, 0.99) * SACHETS);
    for (var i = 0; i < SACHETS; i++) dayList[i].classList.toggle("is-on", i < done);

    mark();
  }

  function stepAt(value) { return value <= 0.3 ? 0 : value <= 0.8 ? 1 : 2; }
  function restAt(value) {
    var at = 0;
    RESTS.forEach(function (r, i) { if (value >= r - 0.005) at = i; });
    return at;
  }
  var shown = "";
  function mark() {
    var now = stepAt(t), key = now + "/" + restAt(t);
    if (key === shown) return;
    shown = key;
    for (var i = 0; i < steps.length; i++) {
      steps[i].classList.toggle("is-now", i === now);
      if (i === now) buttons[i].setAttribute("aria-current", "step"); else buttons[i].removeAttribute("aria-current");
    }
    label();
  }

  function label() {
    hint.textContent = HINTS[restAt(t)][document.documentElement.getAttribute("lang") === "th" ? "th" : "en"];
    range.setAttribute("aria-valuetext", buttons[stepAt(t)].textContent);
  }

  /* ---------- Move ---------- */
  function play(to) {
    cancelAnimationFrame(frame);
    var from = t, length = Math.max(260, Math.abs(to - from) * 5600), start = 0;
    function end() {
      if (t === 1 && !finished) {
        finished = true;
        if (window.rpTrack) window.rpTrack("ritual_done", { product: product });
      }
    }
    if (still || from === to) { paint(to); end(); return; }
    frame = requestAnimationFrame(function step(now) {
      start = start || now;
      var k = Math.min(1, (now - start) / length);
      paint(k < 1 ? from + (to - from) * k : to);
      if (k < 1) frame = requestAnimationFrame(step); else end();
    });
  }
  function next(dir) {
    for (var i = 0; i < RESTS.length; i++) {
      var r = RESTS[dir > 0 ? i : RESTS.length - 1 - i];
      if (dir > 0 ? r > t + 0.005 : r < t - 0.005) return r;
    }
    return t;
  }
  /* Carry on the way the hand was moving; a tiny slip goes back. */
  function release(from) {
    var moved = t - from;
    play(Math.abs(moved) < 0.03 ? from : RESTS.indexOf(t) > -1 ? t : next(moved));
  }

  Array.prototype.forEach.call(buttons, function (b, i) {
    b.addEventListener("click", function () {
      if (t < RESTS[i] || t >= RESTS[i + 1] - 0.005) paint(RESTS[i]);   /* start of this step, also to replay it */
      play(RESTS[i + 1]);
    });
  });

  var held = null;
  range.addEventListener("input", function () {
    cancelAnimationFrame(frame);
    if (held === null) held = t;
    paint(range.value / 100);
  });
  range.addEventListener("change", function () { var from = held === null ? t : held; held = null; release(from); });
  range.addEventListener("keydown", function (e) {
    var dir = /^(ArrowRight|ArrowUp|PageUp)$/.test(e.key) ? 1 : /^(ArrowLeft|ArrowDown|PageDown)$/.test(e.key) ? -1 : 0;
    if (dir) { e.preventDefault(); play(next(dir)); }
    else if (e.key === "Home" || e.key === "End") { e.preventDefault(); play(e.key === "Home" ? 0 : 1); }
  });

  scene.addEventListener("pointerdown", function (e) {
    if (e.button || e.target === range) return;
    cancelAnimationFrame(frame);
    drag = { x: e.clientX, t: t };
    scene.setPointerCapture(e.pointerId);
    scene.classList.add("is-drag");
  });
  scene.addEventListener("pointermove", function (e) {
    if (drag) paint(Math.max(0, Math.min(1, drag.t + (e.clientX - drag.x) / (scene.offsetWidth * 1.1))));
  });
  ["pointerup", "pointercancel"].forEach(function (name) {
    scene.addEventListener(name, function () {
      if (!drag) return;
      var from = drag.t;
      drag = null;
      scene.classList.remove("is-drag");
      release(from);
    });
  });

  document.addEventListener("rp:lang", label);
  paint(0);

  /* A small tug the first time it is seen, to show that it moves. */
  if (!still && "IntersectionObserver" in window) {
    var seen = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      seen.disconnect();
      setTimeout(function () {
        if (t !== 0 || drag || held !== null) return;
        var start = 0;
        frame = requestAnimationFrame(function step(now) {
          start = start || now;
          var k = Math.min(1, (now - start) / 1200);
          paint(k < 1 ? Math.sin(k * Math.PI) * 0.13 : 0);
          if (k < 1) frame = requestAnimationFrame(step);
        });
      }, 400);
    }, { threshold: 0.6 });
    seen.observe(scene);
  }
})();
