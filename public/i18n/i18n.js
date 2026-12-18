/*
 * PE.LAB language layer (繁中 / English).
 *
 * The site is authored in Traditional Chinese. When the visitor's language is
 * English, this script translates the page in place from the zh→en dictionary
 * in /i18n/en.js: static HTML, text that the homepage app renders later
 * (watched with a MutationObserver), common attributes and canvas labels.
 *
 * Language choice: ?lang=zh|en in the URL > saved choice > browser language
 * (any zh-* → 繁中, everything else → English). Switching saves the choice and
 * reloads, so the Chinese original is always the untouched page.
 *
 * Mark content that must never be machine-replaced (Dot's daily briefings,
 * which are fingerprinted) with data-no-i18n.
 */
(function (win, doc) {
  'use strict';
  var KEY = 'pelab-lang';
  var CJK = /[\u3400-\u9fff\uf900-\ufaff]/;

  function normalize(v) {
    v = String(v || '').toLowerCase();
    return v === 'zh' || v === 'en' ? v : null;
  }

  function fromBrowser() {
    var list = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']);
    var first = String(list[0] || '').toLowerCase();
    return first.indexOf('zh') === 0 ? 'zh' : 'en';
  }

  function detect() {
    var fromUrl = null;
    try {
      fromUrl = normalize(new URLSearchParams(win.location.search).get('lang'));
    } catch (_) {}
    if (fromUrl) {
      try { localStorage.setItem(KEY, fromUrl); } catch (_) {}
      return fromUrl;
    }
    try {
      var saved = normalize(localStorage.getItem(KEY));
      if (saved) return saved;
    } catch (_) {}
    return fromBrowser();
  }

  var lang = detect();
  var root = doc.documentElement;
  root.lang = lang === 'en' ? 'en' : 'zh-Hant';
  root.setAttribute('data-lang', lang);

  function setLang(next) {
    next = normalize(next);
    if (!next) return;
    try { localStorage.setItem(KEY, next); } catch (_) {}
    var url = new URL(win.location.href);
    url.searchParams.delete('lang');
    if (url.href === win.location.href) {
      if (next !== lang) win.location.reload();
    } else {
      win.location.replace(url.href);
    }
  }

  doc.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-set-lang]') : null;
    if (!el) return;
    e.preventDefault();
    setLang(el.getAttribute('data-set-lang'));
  });

  function markSwitches() {
    var els = doc.querySelectorAll('[data-set-lang]');
    for (var i = 0; i < els.length; i++) els[i].setAttribute('aria-pressed', String(els[i].getAttribute('data-set-lang') === lang));
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', markSwitches);
  else markSwitches();

  var api = { lang: lang, set: setLang, t: function (s) { return s; }, missing: null };
  win.PELAB_I18N = api;
  if (lang !== 'en') return;

  var dict = win.PELAB_EN || {};
  var exact = Object.create(null);
  var keys = [];
  for (var k in dict) {
    if (!Object.prototype.hasOwnProperty.call(dict, k)) continue;
    exact[k.trim()] = dict[k];
    // Single characters are only safe as whole strings, never as fragments.
    if (k.trim().length > 1) keys.push(k.trim());
  }
  keys.sort(function (a, b) { return b.length - a.length; });
  var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
  var fragment = keys.length ? new RegExp(keys.map(esc).join('|'), 'g') : null;
  var patterns = (win.PELAB_EN_PATTERNS || []).map(function (p) { return [new RegExp(p[0], 'g'), p[1]]; });
  var WORDISH = /[A-Za-z0-9)\]%°Ω.]/;
  var PUNCT = [
    [/，\s*/g, ', '], [/、\s*/g, ', '], [/；\s*/g, '; '], [/：\s*/g, ': '], [/。\s*/g, '. '],
    [/（/g, ' ('], [/）/g, ')'], [/「|」/g, '"'], [/！/g, '!'], [/？/g, '?'], [/～/g, '~'], [/　/g, ' ']
  ];
  var missing = new Set();
  api.missing = missing;

  function translate(s) {
    if (typeof s !== 'string' || !CJK.test(s)) return s;
    var trimmed = s.trim();
    var lead = s.slice(0, s.indexOf(trimmed));
    var tail = s.slice(lead.length + trimmed.length);
    var out = exact[trimmed];
    if (out === undefined) {
      out = trimmed;
      for (var i = 0; i < patterns.length; i++) out = out.replace(patterns[i][0], patterns[i][1]);
      if (exact[out] !== undefined) out = exact[out];
      else if (fragment) {
        out = out.replace(fragment, function (m, offset, whole) {
          var en = dict[m] !== undefined ? dict[m] : exact[m];
          var before = whole.charAt(offset - 1);
          var after = whole.charAt(offset + m.length);
          if (before && WORDISH.test(before) && /^[A-Za-z0-9(]/.test(en)) en = ' ' + en;
          if (after && /[A-Za-z0-9(]/.test(after) && /[A-Za-z0-9)]$/.test(en)) en = en + ' ';
          return en;
        });
      }
      if (CJK.test(out)) {
        // Leave anything not fully covered by the dictionary in its original form.
        missing.add(trimmed);
        return s;
      }
      for (var j = 0; j < PUNCT.length; j++) out = out.replace(PUNCT[j][0], PUNCT[j][1]);
      out = out.replace(/ {2,}/g, ' ').replace(/\( /g, '(').trim();
    }
    return lead + out + tail;
  }
  api.t = translate;

  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt', 'data-label'];

  function skipped(el) {
    return !el || SKIP_TAGS[el.nodeName] || (el.closest && el.closest('[data-no-i18n]'));
  }

  function doText(node) {
    var v = node.nodeValue;
    if (!v || !CJK.test(v) || skipped(node.parentElement)) return;
    var t = translate(v);
    if (t !== v) node.nodeValue = t;
  }

  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var v = el.getAttribute(ATTRS[i]);
      if (v && CJK.test(v)) {
        var t = translate(v);
        if (t !== v) el.setAttribute(ATTRS[i], t);
      }
    }
    if (el.nodeName === 'META' && /^(description|og:title|og:description)$/.test(el.getAttribute('name') || el.getAttribute('property') || '')) {
      var c = el.getAttribute('content');
      if (c && CJK.test(c)) {
        var tc = translate(c);
        if (tc !== c) el.setAttribute('content', tc);
      }
    }
  }

  function walk(node) {
    if (node.nodeType === 3) { doText(node); return; }
    if (node.nodeType !== 1 || skipped(node)) return;
    doAttrs(node);
    var tw = doc.createTreeWalker(node, 5 /* elements + text */, null);
    var n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) doText(n);
      else if (!skipped(n)) doAttrs(n);
    }
  }

  var observer = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var r = records[i];
      if (r.type === 'childList') for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
      else if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes' && !skipped(r.target)) doAttrs(r.target);
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS.concat(['content']) });
  walk(root);
  doc.addEventListener('DOMContentLoaded', function () { walk(doc.body); });

  // Canvas labels (waveform and schematic captions) are drawn, not in the DOM.
  var proto = win.CanvasRenderingContext2D && win.CanvasRenderingContext2D.prototype;
  if (proto) {
    ['fillText', 'strokeText', 'measureText'].forEach(function (name) {
      var orig = proto[name];
      if (typeof orig !== 'function') return;
      proto[name] = function (text) {
        var args = Array.prototype.slice.call(arguments);
        args[0] = translate(String(text));
        return orig.apply(this, args);
      };
    });
  }
})(window, document);
