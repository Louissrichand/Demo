/* ============================================================
   root+ landing page — interactions
   ============================================================ */
(function () {
  "use strict";

  /* Footer year */
  var yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  /* Sticky header: transparent over hero, solid once scrolled past it */
  var header = document.getElementById("header");
  var hero = document.getElementById("hero");

  function onScroll() {
    var threshold = hero ? hero.offsetHeight - 90 : 120;
    if (window.scrollY > threshold) {
      header.classList.add("header--solid");
      header.classList.remove("header--over");
    } else {
      header.classList.add("header--over");
      header.classList.remove("header--solid");
    }
  }
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* The hero slides up under the header by --header-h. Keep that equal to
     the header's real height (it grows when a label wraps, e.g. in Thai),
     or a white strip shows between the ticker and the hero. */
  function syncHeaderH() {
    if (header) document.documentElement.style.setProperty("--header-h", header.offsetHeight + "px");
  }
  if (header) {
    syncHeaderH();
    window.addEventListener("resize", syncHeaderH);
    window.addEventListener("load", syncHeaderH);
    document.addEventListener("rp:lang", syncHeaderH);
    if ("ResizeObserver" in window) new ResizeObserver(syncHeaderH).observe(header);
  }

  /* Mobile menu, mega-menu a11y and the config-driven links live in
     shell.js, so the product pages get identical behaviour. */

  /* Days to launch — 20 March 2027, 00:00 ICT. Days only: a ticking
     seconds timer belongs on the shop page, not on a brand hero. */
  (function daysToLaunch() {
    var els = document.querySelectorAll("[data-countdown-days]");
    if (!els.length) return;
    var LAUNCH = Date.UTC(2027, 2, 20, 0, 0, 0) - 7 * 3600 * 1000;

    function render() {
      var days = Math.max(0, Math.ceil((LAUNCH - Date.now()) / 86400000));
      var th = (document.documentElement.getAttribute("lang") || "en") === "th";
      els.forEach(function (el) {
        el.textContent = th ? ("อีก " + days + " วัน") : (days + " days to go");
      });
    }
    render();

    /* This text is written by JS, so it has no data-i18n key for the
       language switch to swap. The switch (including the first one on
       page load, which runs after this) fires rp:lang. */
    document.addEventListener("rp:lang", render);
  })();

  /* Reveal on scroll */
  var revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
    );
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* FAQ: keep it an accordion (close others when one opens) */
  var items = document.querySelectorAll(".faq__item");
  items.forEach(function (item) {
    item.addEventListener("toggle", function () {
      if (item.open) {
        items.forEach(function (other) {
          if (other !== item) other.open = false;
        });
      }
    });
  });

  /* ============================================================
     Ingredient spotlight carousel
     Auto-rotates, but: stops for prefers-reduced-motion, exposes a real
     pause/play control (WCAG 2.2.2 — moving content must be stoppable),
     and shows dots so people can see there are three slides at all.
     ============================================================ */
  var spot = document.getElementById("spotSlider");
  if (spot) {
    var track = spot.querySelector(".spot__track");
    var slides = track.children;
    var count = slides.length;
    var idx = 0;
    var timer = null;
    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var paused = reduceMotion;

    var dotsWrap = document.getElementById("spotDots");
    var playBtn = document.getElementById("spotPlay");

    /* Dots — built from the slide count so they can't drift out of sync. */
    var dots = [];
    if (dotsWrap) {
      for (var i = 0; i < count; i++) {
        (function (n) {
          var d = document.createElement("button");
          d.type = "button";
          d.className = "spot__dot";
          d.setAttribute("data-slide-n", String(n + 1));
          d.addEventListener("click", function () { show(n); restart(); });
          dotsWrap.appendChild(d);
          dots.push(d);
        })(i);
      }
    }

    function show(n) {
      idx = (n + count) % count;
      track.style.transform = "translateX(-" + idx * 100 + "%)";
      dots.forEach(function (d, i) {
        d.classList.toggle("is-active", i === idx);
        d.setAttribute("aria-current", i === idx ? "true" : "false");
      });
      /* Keep hidden slides out of the tab order and off screen readers. */
      for (var s = 0; s < count; s++) {
        slides[s].setAttribute("aria-hidden", s === idx ? "false" : "true");
        slides[s].querySelectorAll("a,button,input").forEach(function (el) {
          if (s === idx) el.removeAttribute("tabindex"); else el.setAttribute("tabindex", "-1");
        });
      }
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function play() { stop(); if (!paused) timer = setInterval(function () { show(idx + 1); }, 5000); }
    function restart() { if (!paused) play(); }

    function setPaused(v) {
      paused = v;
      if (playBtn) {
        playBtn.setAttribute("aria-pressed", v ? "true" : "false");
        playBtn.setAttribute("aria-label", v ? tr("spot.play", "Play slideshow") : tr("spot.pause", "Pause slideshow"));
        playBtn.dataset.i18nEnAria = v ? "Play slideshow" : "Pause slideshow";
        playBtn.classList.toggle("is-paused", v);
      }
      if (v) stop(); else play();
    }
    if (playBtn) playBtn.addEventListener("click", function () { setPaused(!paused); });

    spot.querySelectorAll(".spot__arrow").forEach(function (a) {
      a.addEventListener("click", function () {
        show(idx + parseInt(a.getAttribute("data-dir"), 10));
        restart();
      });
    });

    /* Hover / keyboard focus suspends rotation without changing the
       user's explicit pause choice. */
    spot.addEventListener("mouseenter", stop);
    spot.addEventListener("mouseleave", restart);
    spot.addEventListener("focusin", stop);
    spot.addEventListener("focusout", restart);

    /* Arrow keys when the carousel has focus. */
    spot.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { show(idx + 1); restart(); }
      if (e.key === "ArrowLeft") { show(idx - 1); restart(); }
    });

    /* Slide dot labels, in the current language. */
    function labelDots() {
      dots.forEach(function (d) {
        var n = d.getAttribute("data-slide-n");
        d.setAttribute("aria-label", tr("spot.slide", "Slide {n} of {c}").replace("{n}", n).replace("{c}", count));
      });
    }
    labelDots();
    document.addEventListener("rp:lang", labelDots);

    show(0);
    setPaused(paused);
  }

  /* ============================================================
     Founding list — real capture
     Writes to the Supabase `waitlist` table (see supabase-waitlist-setup.sql)
     and keeps a localStorage copy only until it is delivered. Carries the product the visitor
     clicked "Notify me" on, plus language and UTM attribution.
     ============================================================ */

  function tr(key, en) {
    var L = document.documentElement.getAttribute("lang") || "en";
    if (L === "th" && window.I18N && window.I18N.th && window.I18N.th[key] != null) return window.I18N.th[key];
    return en;
  }

  var PRODUCT_LABELS = { balance: "Balance", goodnight: "Goodnight" };

  /* Which product sent them here — set by the "Notify me" buttons. */
  var pickedProduct = null;
  var waitProductInput = document.getElementById("waitProduct");
  var waitChip = document.getElementById("waitChip");

  function setProduct(key) {
    pickedProduct = key || null;
    if (waitProductInput) waitProductInput.value = pickedProduct || "";
    if (!waitChip) return;
    if (pickedProduct) {
      waitChip.querySelector(".waitchip__name").textContent = PRODUCT_LABELS[pickedProduct] || pickedProduct;
      waitChip.hidden = false;
    } else {
      waitChip.hidden = true;
    }
  }

  /* "Notify me" on a product card → remember the product, show it on the
     form, and record the intent even if they never finish the form. */
  document.querySelectorAll("[data-product]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var p = btn.getAttribute("data-product");
      setProduct(p);
      if (window.rpTrack) window.rpTrack("notify_me_click", { product: p });
      var em = document.getElementById("email");
      /* Focus the field once the smooth scroll has landed. */
      if (em) setTimeout(function () { em.focus({ preventScroll: true }); }, 700);
    });
  });

  /* Deep link support: ?product=balance#waitlist — usable straight from an ad. */
  try {
    var qp = (new URLSearchParams(location.search).get("product") || "").toLowerCase();
    if (PRODUCT_LABELS[qp]) setProduct(qp);
  } catch (e) {}

  var form = document.getElementById("waitForm");
  var ok = document.getElementById("formOk");

  /* ---- sending + resend queue ----
     An email that could not be sent waits in this browser only, one entry
     per address, and is sent again on the next visit. It is deleted as soon
     as it is delivered, or after 90 days. */
  var QUEUE_KEY = "rootplus-waitlist";
  var QUEUE_MAX_AGE = 90 * 86400000;
  var SEND_TIMEOUT = 12000;

  function readQueue() {
    try {
      var list = JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
      return (Array.isArray(list) ? list : []).filter(function (r) {
        return r && r.email && r.at && Date.now() - Date.parse(r.at) < QUEUE_MAX_AGE;
      });
    } catch (e) { return []; }
  }
  function writeQueue(list) {
    try {
      if (list.length) localStorage.setItem(QUEUE_KEY, JSON.stringify(list));
      else localStorage.removeItem(QUEUE_KEY);
    } catch (e) {}
  }
  function dequeue(email) {
    var key = email.toLowerCase();
    writeQueue(readQueue().filter(function (r) { return r.email.toLowerCase() !== key; }));
  }
  function enqueue(row) {
    dequeue(row.email);
    var copy = { at: new Date().toISOString() };
    Object.keys(row).forEach(function (k) { copy[k] = row[k]; });
    writeQueue(readQueue().concat(copy));
  }

  function postWaitlist(payload) {
    var cfg = window.ROOTPLUS || {};
    if (!cfg.supabaseUrl || !cfg.supabaseKey) return Promise.reject(new Error("no backend configured"));
    var ctl = "AbortController" in window ? new AbortController() : null;
    var timer = ctl && setTimeout(function () { ctl.abort(); }, SEND_TIMEOUT);
    var clear = function () { if (timer) clearTimeout(timer); };
    return fetch(cfg.supabaseUrl + "/rest/v1/waitlist", {
      method: "POST",
      signal: ctl ? ctl.signal : undefined,
      headers: {
        "apikey": cfg.supabaseKey,
        "Authorization": "Bearer " + cfg.supabaseKey,
        "Content-Type": "application/json",
        /* return=minimal is required: the anon key has INSERT but no SELECT. */
        "Prefer": "return=minimal"
      },
      body: JSON.stringify(payload)
    }).then(function (res) { clear(); return res; }, function (err) { clear(); throw err; });
  }

  /* Resolves to "ok" or "duplicate"; rejects when the row was not stored. */
  function sendWaitlist(row) {
    function read(res) {
      /* 409 = the unique email index fired. They already joined; not an error. */
      if (res.status === 409) return "duplicate";
      if (!res.ok) return res.text().then(function (t) { throw new Error(res.status + " " + t); });
      return "ok";
    }
    return postWaitlist(row).then(function (res) {
      /* A column the table doesn't have yet (PGRST204) must never cost us
         the lead. Drop the optional field and retry — we lose the referral
         credit, not the signup. Run supabase-referral-setup.sql to fix. */
      if (res.status === 400 && row.referred_by) {
        return res.text().then(function (body) {
          if (!/PGRST204|referred_by/.test(body)) throw new Error("400 " + body);
          console.warn("[waitlist] referred_by column missing — run supabase-referral-setup.sql. Retrying without it.");
          if (window.rpTrack) window.rpTrack("waitlist_referral_column_missing", {});
          var retry = {};
          Object.keys(row).forEach(function (k) { if (k !== "referred_by") retry[k] = row[k]; });
          return postWaitlist(retry).then(read);
        });
      }
      return read(res);
    });
  }

  (function resendQueue() {
    var latest = {};
    readQueue().forEach(function (r) { latest[r.email.toLowerCase()] = r; });   /* newest entry wins */
    writeQueue(Object.keys(latest).map(function (k) { return latest[k]; }));
    Object.keys(latest).forEach(function (k) {
      var row = {};
      Object.keys(latest[k]).forEach(function (f) { if (f !== "at") row[f] = latest[k][f]; });
      if (!row.source) row.source = "landing";
      sendWaitlist(row).then(function () { dequeue(row.email); }, function () { /* still down: keep it for next time */ });
    });
  })();

  if (form) {
    var submitBtn = form.querySelector('button[type="submit"]');
    var sending = false;

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (sending) return;

      var email = document.getElementById("email");
      var val = (email.value || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        ok.className = "form__ok form__ok--err";
        ok.textContent = tr("wait.invalid", "Please enter a valid email address.");
        email.focus();
        return;
      }

      var cfg = window.ROOTPLUS || {};
      var row = {
        email: val,
        product: pickedProduct,
        lang: document.documentElement.getAttribute("lang") || "en",
        source: "landing",
        referrer: document.referrer || null,
        referred_by: window.rpReferralId || null,
        utm: (window.rpAttribution && Object.keys(window.rpAttribution).length) ? window.rpAttribution : null
      };

      var submitLabel = submitBtn ? submitBtn.textContent : "";
      function done(message, kind) {
        sending = false;
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = submitLabel; }
        ok.className = "form__ok" + (kind === "err" ? " form__ok--err" : "");
        ok.textContent = message;
      }
      function succeed(key, en, event) {
        done(tr(key, en));
        form.reset();
        setProduct(null);
        if (window.rpTrack) window.rpTrack(event, { product: row.product, referred: !!row.referred_by });
      }

      sending = true;
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = tr("wait.sending", "Joining…"); }
      ok.className = "form__ok";
      ok.textContent = "";

      sendWaitlist(row).then(function (result) {
        dequeue(row.email);
        if (result === "duplicate") succeed("wait.already", "You're already on the founding list — see you at launch. 🌱", "waitlist_duplicate");
        else succeed("wait.ok", "You're on the list — welcome to the roots. 🌱", "waitlist_submit");
      }, function (err) {
        console.error("[waitlist] insert failed:", err);
        enqueue(row);
        done(tr("wait.err", "We couldn't send this just now. Your email is saved in this browser and will be sent when you next open this page. You can also try again, or email ") +
             (cfg.contactEmail || "itd@srichand.co.th"), "err");
        if (window.rpTrack) window.rpTrack("waitlist_error", { product: row.product });
      });
    });
  }

  /* Language switch (EN / TH) — full content translation */
  var langOpts = document.querySelectorAll(".lang__opt");
  if (langOpts.length) {
    var TH = (window.I18N && window.I18N.th) || {};
    var i18nEls = document.querySelectorAll("[data-i18n]");
    i18nEls.forEach(function (el) { el.__i18nEN = el.innerHTML; });
    applyLang(window.I18N.saved());
    langOpts.forEach(function (o) {
      o.addEventListener("click", function () { applyLang(o.getAttribute("data-lang")); });
    });
    function applyLang(lang) {
      document.documentElement.setAttribute("lang", lang);
      document.body.classList.toggle("lang-th", lang === "th");
      i18nEls.forEach(function (el) {
        var k = el.getAttribute("data-i18n");
        el.innerHTML = (lang === "th" && TH[k] != null) ? TH[k] : el.__i18nEN;
      });
      langOpts.forEach(function (o) { o.classList.toggle("is-active", o.getAttribute("data-lang") === lang); });
      var si = document.getElementById("searchInput");
      window.I18N.save(lang);
      if (window.I18N && window.I18N.applyExtras) window.I18N.applyExtras(lang);
      /* applyExtras swaps placeholders from its English map; the search box has its own key. */
      if (si) si.placeholder = (lang === "th" && TH["search.placeholder"]) ? TH["search.placeholder"] : "Search root+…";
    }
  }

  /* Search overlay — in-page search */
  var searchToggle = document.getElementById("searchToggle");
  var overlay = document.getElementById("searchOverlay");
  if (searchToggle && overlay) {
    var input = document.getElementById("searchInput");
    var results = document.getElementById("searchResults");
    var closeBtn = document.getElementById("searchClose");
    var index = [];

    searchToggle.addEventListener("click", openSearch);
    closeBtn.addEventListener("click", closeSearch);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSearch(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !overlay.hidden) closeSearch(); });
    input.addEventListener("input", function () { renderResults(input.value.trim()); });

    function openSearch() { index = buildSearchIndex(); overlay.hidden = false; input.value = ""; renderResults(""); setTimeout(function () { input.focus(); }, 40); }
    function closeSearch() { overlay.hidden = true; }

    function buildSearchIndex() {
      var items = [];
      document.querySelectorAll("main section[id]").forEach(function (sec) {
        var h = sec.querySelector(".h2");
        var ey = sec.querySelector(".eyebrow");
        if (h) items.push({ title: h.textContent.trim(), sub: ey ? ey.textContent.trim() : "Section", el: sec });
      });
      document.querySelectorAll(".pcard").forEach(function (c) {
        var n = c.querySelector(".pcard__name");
        var d = c.querySelector(".pcard__desc");
        if (n) items.push({ title: n.textContent.trim(), sub: "Product · " + (d ? d.textContent.trim() : ""), el: document.getElementById("collection") });
      });
      document.querySelectorAll(".faq__item").forEach(function (it) {
        var q = it.querySelector(".faq__q");
        if (q) items.push({ title: q.textContent.trim(), sub: "FAQ", el: it, faq: it });
      });
      return items;
    }

    function renderResults(q) {
      results.innerHTML = "";
      var ql = q.toLowerCase();
      var matches = ql
        ? index.filter(function (i) { return (i.title + " " + i.sub).toLowerCase().indexOf(ql) > -1; })
        : index.slice(0, 6);
      if (!matches.length) {
        results.innerHTML = '<p class="search__empty">' + tr("search.noresults", "No results for") + ' “' + escapeHtml(q) + '”.</p>';
        return;
      }
      matches.slice(0, 8).forEach(function (m) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "search__result";
        b.innerHTML = "<b>" + escapeHtml(m.title) + "</b><span>" + escapeHtml(m.sub) + "</span>";
        b.addEventListener("click", function () { goToResult(m); });
        results.appendChild(b);
      });
    }

    function goToResult(m) {
      closeSearch();
      if (m.faq) { m.faq.open = true; }
      var y = m.el.getBoundingClientRect().top + window.pageYOffset - 70;
      window.scrollTo({ top: y, behavior: "smooth" });
      m.el.classList.add("search-flash");
      setTimeout(function () { m.el.classList.remove("search-flash"); }, 1600);
    }

    function escapeHtml(s) {
      return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
    }
  }

  /* Membership signup + sign-in modal is owned by auth.js (Supabase Auth). */
})();
