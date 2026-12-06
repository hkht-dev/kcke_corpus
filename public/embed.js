/*! Vani Atlas embeds: <blockquote class="vani-embed" data-verse="BG_2_13"> (also data-letter, data-talk,
    data-widget="today|daily-verse") becomes a self-sizing iframe. Options and docs: /embed on this site. */
(function (w, d) {
  "use strict";
  if (w.VaniEmbed) { w.VaniEmbed.load(); return; }

  var script = d.currentScript || (function () {
    for (var s = d.getElementsByTagName("script"), i = s.length; i--;) if (/\/embed\.js([?#]|$)/.test(s[i].src)) return s[i];
  })();
  var a = d.createElement("a");
  a.href = script ? script.src : "";
  var origin = a.protocol + "//" + a.host, frames = [], KEYS = ["theme", "layers", "accent", "compact", "seg", "date"];

  function upgrade(el) {
    function get(k) { return el.getAttribute("data-" + k); }
    var kind = get("verse") ? "verse" : get("letter") ? "letter" : get("talk") ? "talk" : "", widget = get("widget"), q = ["fit=1"], i, v, f;
    var path = kind ? kind + "/" + encodeURIComponent(get(kind)) : /^(today|daily-verse)$/.test(widget) ? widget : "";
    el.setAttribute("data-vani-embed", "1");
    if (!path || !el.parentNode) return;
    for (i = 0; i < KEYS.length; i++) if ((v = get(KEYS[i]))) q.push(KEYS[i] + "=" + encodeURIComponent(v.replace(/^#/, "")));
    f = d.createElement("iframe");
    f.title = "V\u0101\u1e47\u012b Atlas" + (kind ? ": " + get(kind) : "");
    // Invisible until the card says it shows the item (the quote stays until then);
    // color-scheme:light keeps the frame transparent on dark pages.
    f.style.cssText = "display:block;width:100%;max-width:" + (get("width") || "640px") + ";height:1px;border:0;padding:0;margin:0 " +
      (get("align") == "center" ? "auto" : "0") + ";opacity:0;color-scheme:light;transition:opacity .3s";
    f.src = origin + "/embed/" + path + "?" + q.join("&");
    el.parentNode.insertBefore(f, el);
    frames.push({ f: f, el: el });
  }

  function load(root) {
    for (var els = (root && root.querySelectorAll ? root : d).querySelectorAll(".vani-embed"), i = 0; i < els.length; i++) {
      if (!els[i].getAttribute("data-vani-embed")) upgrade(els[i]);
    }
  }

  w.addEventListener("message", function (e) {
    var m = e.data, i, r, s;
    if (!m || m.type !== "vani-embed-height" || e.origin !== origin || !(m.height > 0)) return;
    for (i = 0; i < frames.length; i++) {
      r = frames[i];
      if (r.f.contentWindow !== e.source) continue;
      if (r.el && m.shown === false) continue; // loading, missing or not shown: keep the quote
      s = r.f.style;
      s.height = Math.ceil(m.height) + "px";
      if (r.el) {
        s.opacity = "1";
        s.marginTop = s.marginBottom = "10px";
        if (r.el.parentNode) r.el.parentNode.removeChild(r.el);
        r.el = null;
      }
    }
  }, false);

  w.VaniEmbed = { load: load };
  if (d.readyState === "loading") d.addEventListener("DOMContentLoaded", function () { load(); }, false);
  load();
})(window, document);
