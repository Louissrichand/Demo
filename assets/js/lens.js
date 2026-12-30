/* ============================================================
   Product pages — a magnifier that shows what is inside the box
   Under the glass the box front becomes the ingredient list. The glass
   makes one slow pass when the page opens, then rests near the bottom so
   the pack itself stays readable.

   Mouse: the glass follows. Finger: drag the glass, or tap a spot; a
   finger anywhere else scrolls the page. Keyboard and screen readers use
   the range input, one ingredient per step.

   Every line repeats a fact already stated on the product page. Change
   it there and here together.
   ============================================================ */
(function () {
  "use strict";

  var img = document.getElementById("pdImage"), stage = document.getElementById("pdStage");
  if (!img || !stage) return;

  var product = document.documentElement.getAttribute("data-product") === "goodnight" ? "goodnight" : "balance";
  var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var PER_SACHET = { en: "per sachet, at manufacture", th: "ต่อซอง ณ วันผลิต" };
  var PREBIOTIC = { name: { en: "Inulin + FOS", th: "อินูลิน + FOS" }, note: { en: "Prebiotics", th: "พรีไบโอติก" } };
  var FACTS = {
    balance: [
      { name: { en: "30B CFU", th: "30 พันล้าน CFU" }, note: PER_SACHET },
      { name: { en: "10 strains", th: "10 สายพันธุ์" }, note: { en: "Clinically studied", th: "ที่มีงานวิจัยรองรับ" } },
      { name: { en: "TCI604" }, note: { en: "B. animalis subsp. lactis, full dose", th: "B. animalis subsp. lactis, เต็มโดส" } },
      { name: { en: "TCI803" }, note: { en: "Weizmannia coagulans, full dose", th: "Weizmannia coagulans, เต็มโดส" } },
      { name: { en: "TCI-711" }, note: { en: "Weizmannia coagulans, full dose", th: "Weizmannia coagulans, เต็มโดส" } },
      PREBIOTIC
    ],
    goodnight: [
      { name: { en: "20B CFU", th: "20 พันล้าน CFU" }, note: PER_SACHET },
      { name: { en: "10 strains", th: "10 สายพันธุ์" }, note: { en: "Including spore-form Bacillus coagulans", th: "รวมถึง Bacillus coagulans ชนิดสปอร์" } },
      { name: { en: "TCI973" }, note: { en: "Psychobiotics, full dose", th: "ไซโคไบโอติก เต็มโดส" } },
      { name: { en: "Delight TS™" }, note: { en: "Passionflower extract", th: "สารสกัดดอกเสาวรส (Passionflower)" } },
      PREBIOTIC
    ]
  }[product];
  var HINT = { en: "No proprietary blend. Move the lens to look inside.", th: "ไม่มีสูตรลับ เลื่อนแว่นส่องดูข้างในได้เลย" };

  /* The drawing uses the pixel size of the pack photo. */
  var PW = 610, PH = 650, TOP = 34, ROW = 582 / FACTS.length;
  var REST = { x: 0.47, y: 0.83 };          /* below the product name, handle inside the frame */
  var PASS = 4600;                         /* one look, under five seconds */

  function lang() { return window.I18N.saved(); }
  function say(o) { return o[lang()] || o.en; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Build around the photo that is already there ---------- */
  var box = document.createElement("div");
  box.className = "lens";
  stage.insertBefore(box, img);
  box.appendChild(img);
  img.draggable = false;
  box.insertAdjacentHTML("beforeend",
    '<svg class="lens__in" viewBox="0 0 ' + PW + " " + PH + '" aria-hidden="true" focusable="false"></svg>' +
    '<input class="lens__range" type="range" min="1" max="' + FACTS.length + '" step="1" value="' + FACTS.length + '" aria-label="Lens over the box" />' +
    '<span class="lens__ring" aria-hidden="true"></span>');
  var art = box.querySelector(".lens__in"), range = box.querySelector(".lens__range");
  var read = document.createElement("div");
  read.className = "lens-read";
  read.innerHTML = '<p class="lens-read__hint"></p><p class="lens-read__fact"><b></b> <span></span></p>';
  stage.parentNode.insertBefore(read, stage.nextSibling);
  var hint = read.firstChild, name = read.querySelector("b"), note = read.querySelector("span");

  function draw() {
    var out = '<rect class="lens__bg" width="610" height="650"/><path class="lens__side" d="M22 40 122 22 126 622 28 600Z"/><path class="lens__front" d="M122 22 583 33 585 615 126 622Z"/>';
    /* Same scatter every time, so nothing jumps when the language changes. */
    var s = 7;
    function next(a, b) { s = (s * 16807) % 2147483647; return Math.round(a + (s / 2147483647) * (b - a)); }
    for (var i = 0; i < 150; i++) {
      var x = next(30, 560), y = next(48, 598);
      out += '<rect class="lens__rod" x="' + x + '" y="' + y + '" width="20" height="8" rx="4" transform="rotate(' + next(0, 180) + " " + x + " " + y + ')"/>';
    }
    FACTS.forEach(function (f, n) {
      out += '<text class="lens__name" x="152" y="' + Math.round(TOP + ROW * (n + 0.5) + 17) + '" font-size="' + (/^TCI/.test(f.name.en) ? 66 : 46) + '">' + say(f.name) + "</text>";
    });
    art.innerHTML = out;
  }

  /* ---------- Position ---------- */
  var x = REST.x, y = REST.y, tx = x, ty = y, at = -1;
  var mine = still, held = false, frame = 0, began = 0, looked = {}, told = false;

  function put() {
    box.style.setProperty("--x", (x * 100).toFixed(2) + "%");
    box.style.setProperty("--y", (y * 100).toFixed(2) + "%");
    var n = clamp(Math.floor((y * PH - TOP) / ROW), 0, FACTS.length - 1);
    if (n !== at) { at = n; label(); }
    if (mine && !told && (x !== REST.x || y !== REST.y)) {
      looked[n] = 1;
      if (Object.keys(looked).length > 2) {
        told = true;
        if (window.rpTrack) window.rpTrack("lens_used", { product: product });
      }
    }
  }
  function label() {
    var f = FACTS[at];
    hint.textContent = say(HINT);
    name.textContent = say(f.name); note.textContent = say(f.note);
    range.value = at + 1;
    range.setAttribute("aria-valuetext", say(f.name) + ", " + say(f.note));
  }
  function tick(now) {
    frame = 0;
    if (!mine) {
      /* The pass sets the position directly, so a slow phone sees all of it. */
      began = began || now;
      var k = Math.min(1, (now - began) / PASS);
      x = tx = REST.x + Math.sin(k * Math.PI * 2) * 0.1;
      y = ty = k === 1 ? REST.y : REST.y - Math.sin(k * Math.PI) * (REST.y - 0.13);
      if (k === 1) mine = true;
    }
    var ease = still ? 1 : 0.28;
    x += (tx - x) * ease; y += (ty - y) * ease;
    if (Math.abs(tx - x) + Math.abs(ty - y) < 0.0006) { x = tx; y = ty; }
    put();
    if (!mine || x !== tx || y !== ty) wake();
  }
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }
  function go(nx, ny) { mine = true; tx = clamp(nx, 0.05, 0.95); ty = clamp(ny, 0.05, 0.95); wake(); }
  function spot(e) { var r = box.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; }
  function toFact(n) { go(REST.x, (TOP + ROW * (clamp(n, 0, FACTS.length - 1) + 0.5)) / PH); }

  /* ---------- Hand ---------- */
  box.addEventListener("touchstart", function (e) {
    var p = spot(e.touches[0]);
    held = e.touches.length === 1 && Math.hypot(p.x - x, (p.y - y) * PH / PW) < 0.26;
    if (held) e.preventDefault();
  }, { passive: false });
  ["touchend", "touchcancel"].forEach(function (n) { box.addEventListener(n, function () { held = false; }); });
  box.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch" && !held) return;
    var p = spot(e); go(p.x, p.y);
  });
  box.addEventListener("click", function (e) { if (e.target !== range) { var p = spot(e); go(p.x, p.y); } });

  /* ---------- Keyboard and screen readers ---------- */
  range.addEventListener("keydown", function (e) {
    /* Down the list is down on the box; a native range goes the other way. */
    var to = { ArrowDown: at + 1, ArrowUp: at - 1 }[e.key];
    if (to == null) return;
    e.preventDefault(); toFact(to);
  });
  range.addEventListener("input", function () { toFact(range.value - 1); });

  document.addEventListener("rp:lang", function () { draw(); label(); });
  draw(); put();
  /* Start once the photo can be seen, not while the page is still blank. */
  function pass() { setTimeout(wake, 600); }
  if (!still) { if (document.readyState === "complete") pass(); else window.addEventListener("load", pass); }
})();
