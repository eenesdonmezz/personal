/* Erişilebilirlik menüsü: yazı boyutu, yüksek kontrast, hareketi durdurma,
   link vurgulama ve geniş aralık. Seçimler bu tarayıcıda hatırlanır
   (localStorage) ve <head>'deki küçük betik sayesinde sayfa açılır açılmaz uygulanır. */
(function () {
  var KEY = "erisim";
  var root = document.documentElement;
  var btn = document.querySelector(".a11y-btn");
  var panel = document.getElementById("a11y-panel");
  if (!btn || !panel) return;

  function load() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var state = load();

  function apply() {
    root.classList.remove("a11y-size-1", "a11y-size-2");
    if (state.size) root.classList.add("a11y-size-" + state.size);
    ["contrast", "still", "links", "spacing"].forEach(function (k) {
      root.classList.toggle("a11y-" + k, !!state[k]);
    });
    panel.querySelectorAll("[data-size]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(+b.dataset.size === (state.size || 0)));
    });
    panel.querySelectorAll("[data-key]").forEach(function (b) {
      b.setAttribute("aria-checked", String(!!state[b.dataset.key]));
    });
    // arka plan animasyonu ve sayaç yeni ayarı duysun
    document.dispatchEvent(new CustomEvent("erisim"));
  }

  function open(show) {
    panel.hidden = !show;
    btn.setAttribute("aria-expanded", String(show));
    if (show) (panel.querySelector("[aria-pressed=true]") || panel.querySelector("button")).focus();
  }

  btn.addEventListener("click", function () { open(panel.hidden); });
  panel.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.size !== undefined) state.size = +b.dataset.size;
    else if (b.dataset.key) state[b.dataset.key] = !state[b.dataset.key];
    else if (b.classList.contains("a11y-reset")) state = {};
    else if (b.classList.contains("a11y-close")) { open(false); btn.focus(); return; }
    save(state);
    apply();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !panel.hidden) { open(false); btn.focus(); }
  });
  document.addEventListener("click", function (e) {
    if (!panel.hidden && !e.target.closest(".a11y")) open(false);
  });

  apply();
})();
