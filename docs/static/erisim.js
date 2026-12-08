/* Erişilebilirlik menüsü.
   Her ayar <html> etiketine bir sınıf ekler (örn. "a11y-links", "a11y-theme-light");
   görünüm style.css'teki kurallardan gelir. Seçimler bu tarayıcıda hatırlanır
   (localStorage) ve <head>'deki küçük betik sayesinde sayfa açılır açılmaz uygulanır.
   Sesli okuma tarayıcının kendi ses motorunu (Web Speech API) kullanır. */
(function () {
  var KEY = "erisim";
  var root = document.documentElement;
  var btn = document.querySelector(".a11y-btn");
  var panel = document.getElementById("a11y-panel");
  if (!btn || !panel) return;
  var status = panel.querySelector(".a11y-status");
  var msg = panel.dataset;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
  var state = load();

  function say(text) {
    status.textContent = "";
    setTimeout(function () { status.textContent = text; }, 30);
  }

  /* ---------- ayarları sayfaya uygula ---------- */
  function apply() {
    Array.prototype.slice.call(root.classList).forEach(function (c) {
      if (c.indexOf("a11y-") === 0) root.classList.remove(c);
    });
    Object.keys(state).forEach(function (k) {
      if (state[k] === true) root.classList.add("a11y-" + k);
      else if (state[k]) root.classList.add("a11y-" + k + "-" + state[k]);
    });
    panel.querySelectorAll("[data-set]").forEach(function (b) {
      b.setAttribute("aria-pressed", String((state[b.dataset.set] || "") === b.dataset.val));
    });
    panel.querySelectorAll("[data-key]").forEach(function (b) {
      b.setAttribute("aria-checked", String(!!state[b.dataset.key]));
    });
    guide.hidden = !state.guide;
    mask.hidden = !state.mask;
    // arka plan animasyonu, sayaç ve renkler yeni ayarı duysun
    document.dispatchEvent(new CustomEvent("erisim"));
  }

  /* ---------- okuma çizgisi ve okuma maskesi ---------- */
  var guide = document.createElement("div");
  guide.className = "a11y-guideline";
  guide.setAttribute("aria-hidden", "true");
  guide.hidden = true;
  var mask = document.createElement("div");
  mask.className = "a11y-masklayer";
  mask.setAttribute("aria-hidden", "true");
  mask.hidden = true;
  mask.innerHTML = '<div class="a11y-mask-top"></div><div class="a11y-mask-bottom"></div>';
  document.body.appendChild(guide);
  document.body.appendChild(mask);
  var lastY = window.innerHeight / 2;

  function follow(y) {
    lastY = y;
    if (state.guide) guide.style.transform = "translateY(" + Math.round(y) + "px)";
    if (state.mask) {
      var band = Math.max(70, parseFloat(getComputedStyle(root).fontSize) * 4.5);
      mask.firstChild.style.height = Math.max(0, y - band / 2) + "px";
      mask.lastChild.style.top = (y + band / 2) + "px";
    }
  }
  window.addEventListener("pointermove", function (e) { follow(e.clientY); }, { passive: true });
  window.addEventListener("touchmove", function (e) { if (e.touches[0]) follow(e.touches[0].clientY); }, { passive: true });
  window.addEventListener("touchstart", function (e) { if (e.touches[0]) follow(e.touches[0].clientY); }, { passive: true });
  // klavyeyle gezenler için: odaklanan öğenin hizasına gel
  document.addEventListener("focusin", function (e) {
    if (!state.guide && !state.mask) return;
    if (panel.contains(e.target)) return;
    var r = e.target.getBoundingClientRect();
    follow(r.top + r.height / 2);
  });

  /* ---------- sesli okuma ---------- */
  var synth = window.speechSynthesis;
  var readBtn = panel.querySelector('[data-action="read"]');
  var reading = false;

  function readLabel(on) {
    if (!readBtn) return;
    var lbl = readBtn.querySelector(".a11y-label");
    lbl.textContent = on ? msg.msgReadStop : lbl.dataset.default;
    readBtn.setAttribute("aria-pressed", String(on));
  }

  function chunks(text) {
    // uzun metinler bazı tarayıcılarda yarıda kesiliyor: cümle cümle oku
    var parts = text.replace(/\s+/g, " ").match(/[^.!?…]+[.!?…]*/g) || [];
    var out = [], cur = "";
    parts.forEach(function (p) {
      if ((cur + p).length > 220 && cur) { out.push(cur); cur = ""; }
      cur += p;
    });
    if (cur.trim()) out.push(cur);
    return out;
  }

  function pageText() {
    var sel = window.getSelection && String(window.getSelection()).trim();
    if (sel) return sel;
    var main = document.getElementById("icerik");
    var copy = main.cloneNode(true);
    copy.querySelectorAll("[aria-hidden=true], script, style, .sr-only + [aria-hidden]").forEach(function (n) { n.remove(); });
    var text = copy.innerText || copy.textContent || "";
    // "Bütün yazılar" gibi geri dönüş linklerini atla: sayfa başlığından başla
    var h1 = main.querySelector("h1");
    var at = h1 ? text.indexOf(h1.textContent.trim()) : -1;
    return at > 0 ? text.slice(at) : text;
  }

  function pickVoice(lang) {
    var voices = synth.getVoices() || [];
    var base = lang.slice(0, 2);
    return voices.filter(function (v) { return v.lang && v.lang.replace("_", "-") === lang; })[0] ||
           voices.filter(function (v) { return v.lang && v.lang.slice(0, 2) === base; })[0] || null;
  }

  function stopReading(silent) {
    if (synth) synth.cancel();
    reading = false;
    readLabel(false);
    if (!silent) say(msg.msgStopped);
  }

  function startReading() {
    if (!synth || !window.SpeechSynthesisUtterance) { say(msg.msgNoVoice); return; }
    synth.cancel();
    var lang = msg.lang;
    var voice = pickVoice(lang);
    var list = chunks(pageText());
    if (!list.length) return;
    reading = true;
    readLabel(true);
    say(msg.msgSpeaking);
    list.forEach(function (t, i) {
      var u = new SpeechSynthesisUtterance(t);
      u.lang = lang;
      if (voice) { try { u.voice = voice; } catch (e) {} }
      u.rate = 0.95;
      if (i === list.length - 1) u.onend = function () { reading = false; readLabel(false); };
      synth.speak(u);
    });
  }
  if (synth && synth.getVoices) { synth.getVoices(); }
  window.addEventListener("pagehide", function () { if (synth) synth.cancel(); });

  /* ---------- panel ---------- */
  function open(show) {
    panel.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
    if (show) panel.querySelector(".a11y-close").focus();
  }

  btn.addEventListener("click", function () { open(panel.hidden); });
  panel.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("a11y-close")) { open(false); btn.focus(); return; }
    if (b.dataset.action === "read") { reading ? stopReading() : startReading(); return; }
    if (b.dataset.set !== undefined) {
      if (b.dataset.val) state[b.dataset.set] = b.dataset.val; else delete state[b.dataset.set];
    } else if (b.dataset.key) {
      if (state[b.dataset.key]) delete state[b.dataset.key]; else state[b.dataset.key] = true;
      if (b.dataset.key === "guide" && state.guide) delete state.mask;   // ikisi birden karışık görünür
      if (b.dataset.key === "mask" && state.mask) delete state.guide;
    } else if (b.classList.contains("a11y-reset")) {
      state = {};
      stopReading(true);
      save(); apply(); say(msg.msgCleared);
      return;
    } else return;
    save();
    apply();
    follow(lastY);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      if (!panel.hidden) { open(false); btn.focus(); }
      else if (reading) stopReading();
    }
  });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !e.target.closest(".a11y")) open(false);
  });

  apply();
  follow(lastY);
})();

/* Yazdırırken açılır bölümlerin içi de çıksın */
(function () {
  var opened = [];
  window.addEventListener("beforeprint", function () {
    opened = Array.prototype.filter.call(document.querySelectorAll("details:not([open])"), function (d) {
      d.open = true; return true;
    });
  });
  window.addEventListener("afterprint", function () {
    opened.forEach(function (d) { d.open = false; });
    opened = [];
  });
})();

/* Telefonda açılır ana menü */
(function () {
  var btn = document.querySelector(".menu-btn");
  var nav = document.getElementById("ana-menu");
  if (!btn || !nav) return;
  var a11yBtn = document.querySelector(".a11y-btn");
  function open(show) {
    nav.classList.toggle("open", show);
    btn.setAttribute("aria-expanded", String(show));
    if (show) {
      // erişilebilirlik paneli açıksa kapansın
      var p = document.getElementById("a11y-panel");
      if (p && !p.hidden && a11yBtn) { p.hidden = true; a11yBtn.setAttribute("aria-expanded", "false"); }
      var first = nav.querySelector("a"); if (first) first.focus();
    }
  }
  btn.addEventListener("click", function () { open(!nav.classList.contains("open")); });
  if (a11yBtn) a11yBtn.addEventListener("click", function () { open(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && nav.classList.contains("open")) { open(false); btn.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (nav.classList.contains("open") && !e.target.closest(".menu-btn") && !e.target.closest("#ana-menu")) open(false);
  });
})();
