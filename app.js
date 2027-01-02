(function () {
  "use strict";
  var V = document.getElementById("view");
  var CAT = null, DATA = {}, ALL = null;
  var KEY = "ders_v2", OLD = "ders_hub_v1", BADREAD = false, NOSAVE = false;
  // A private window or a blocked store throws here, or on the first save: then Ders says that progress is not being kept.
  try { localStorage.setItem("ders_probe", "1"); localStorage.removeItem("ders_probe"); } catch (e) { NOSAVE = true; }
  function fill(o) { o = o || {}; o.v = 2; o.r = o.r || {}; o.flag = o.flag || {}; o.sch = o.sch || {}; o.seen = o.seen || {}; o.last = o.last || null; o.year = o.year || 2; return o; }
  // A record that exists but cannot be read is never replaced by an empty one.
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); if (raw) return fill(JSON.parse(raw)); } catch (e) { if (raw) { BADREAD = true; return fill({}); } }
    try { var o = localStorage.getItem(OLD); if (o) { var p = JSON.parse(o), n = fill({r: p.r, flag: p.flag, last: p.last, year: p.year, arLearn: p.arLearn});
      Object.keys(n.r).forEach(function (id) { n.sch[id] = [n.r[id][2] ? 1 : 0, 1]; }); if (Object.keys(n.r).length) n.moved = 1; n.seenAll = 1; return n; } } catch (e) {}
    return fill({});
  }
  function save() { if (BADREAD) return; try { localStorage.setItem(KEY, JSON.stringify(S)); NOSAVE = false; } catch (e) { NOSAVE = true; } }
  var S = load();
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function style(id) { return (window.COURSE_STYLE || {})[id] || {c: "#5E676B", k: "··"}; }
  function getJSON(u) { if (window.__DATA && window.__DATA[u]) return Promise.resolve(window.__DATA[u]); return fetch(u, {cache: "no-cache"}).then(function (r) { if (!r.ok) throw new Error(u); return r.json(); }); }
  function catalog() { return CAT ? Promise.resolve(CAT) : getJSON("data/catalog.json").then(function (c) { CAT = c; return c; }); }
  function course(id) { return DATA[id] ? Promise.resolve(DATA[id]) : getJSON("data/" + id + ".json").then(function (c) { fixImgs(c); DATA[id] = c; return c; }); }
  // The preview edition carries its pictures inside the course file (c.imgs); swap the paths for them once.
  // The hosted edition keeps pictures in small packs (data/pk/<course>-<n>.json = {path: dataURI}); c.pk maps
  // each picture path to its pack number. A picture is filled in when it first appears on the page.
  var BLANK = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==", PACKS = {};
  // A weak connection drops downloads: each pack is tried four times, then its pictures offer a button to try again.
  function pack(cid, n) {
    var k = cid + "-" + n;
    function go(t) {
      return getJSON("data/pk/" + k + ".json").catch(function (e) {
        if (t >= 3) throw e;
        return new Promise(function (ok) { setTimeout(ok, [800, 2500, 6000][t]); }).then(function () { return go(t + 1); });
      });
    }
    return PACKS[k] || (PACKS[k] = go(0).catch(function () { delete PACKS[k]; return null; }));
  }
  function picFail(im) {
    im._pk = null; im.classList.remove("picw"); im.classList.add("picx");
    if (im._rb || !im.parentNode) return;
    var b = document.createElement("button"); b.type = "button"; b.className = "tbtn picb"; b.textContent = "Picture did not load. Tap to try again";
    b.onclick = function (e) { e.stopPropagation(); retryPics(); };
    im._rb = b; im.parentNode.insertBefore(b, im.nextSibling); uiFill();
  }
  function retryPics() { [].forEach.call(document.querySelectorAll("img.picx"), fillPics); }
  window.addEventListener("online", retryPics);
  function fillPics(root) {
    if (!root || !root.querySelectorAll) return;
    var list = [].slice.call(root.querySelectorAll("img"));
    if (root.tagName === "IMG") list.push(root);
    list.forEach(function (im) {
      var p = im.getAttribute("data-pk") || im.getAttribute("src") || "";
      if (p.indexOf("img/") !== 0 || im._pk === p) return;
      var c = DATA[p.split("/")[1]]; if (!c || !c.pk || c.pk[p] == null) return;
      im._pk = p; im.setAttribute("data-pk", p); im.setAttribute("src", BLANK);
      im.classList.remove("picx"); im.classList.add("picw");
      if (im._rb) { im._rb.remove(); im._rb = null; }
      pack(c.id, c.pk[p]).then(function (m) {
        if (im._pk !== p) return;
        if (!m || !m[p]) return picFail(im);
        im.classList.remove("picw"); im.setAttribute("src", m[p]);
      });
    });
  }
  if (window.MutationObserver) new MutationObserver(function (ms) {
    ms.forEach(function (m) {
      if (m.type === "attributes") fillPics(m.target);
      else [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fillPics(n); });
    });
  }).observe(document.documentElement, {childList: true, subtree: true, attributes: true, attributeFilter: ["src"]});
  function fixImgs(c) {
    if (c.pk) {  // keep the path out of src so the browser does not ask for a file that is not there
      c.lectures.forEach(function (L) {
        ["learn", "learn_ar", "sum", "sum_ar"].forEach(function (k) { if (L[k]) L[k] = L[k].replace(/src="(img\/[^"]+)"/g, function (m, p) { return 'src="' + BLANK + '" data-pk="' + p + '"'; }); });
      });
    }
    if (!c.imgs) return;
    c.items.forEach(function (it) { if (it.img && c.imgs[it.img]) it.img = c.imgs[it.img]; });
    c.lectures.forEach(function (L) {
      ["learn", "learn_ar", "sum", "sum_ar"].forEach(function (k) { if (L[k]) L[k] = L[k].replace(/src="(img\/[^"]+)"/g, function (m, p) { return 'src="' + (c.imgs[p] || p) + '"'; }); });
    });
  }
  // ------------------------------------------------------------- answer marker
  var GREEK = {"α": "alpha", "β": "beta", "γ": "gamma", "δ": "delta", "µ": "micro", "μ": "micro", "°": " ", "¾": " 3 4 "};
  // A letter that is a name, not an article: "vitamin A", "type A", "hepatitis A".
  var LETTERED = /\b(vitamin|type|class|group|grade|stage|zone|hepatitis|influenza|factor|band|form|ig|immunoglobulin|coenzyme|protein|blood|point|line|angle|plane|option|answer)\s+a\b/g;
  function norm(s) {
    s = String(s).toLowerCase().replace(/[\u064B-\u0652\u0640\u0670]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[αβγδµμ°¾]/g, function (c) { return " " + GREEK[c] + " "; });
    s = s.normalize("NFD").replace(/[\u0300-\u036f\u0653-\u0655]/g, "").replace(/n[’']t\b/g, " not").replace(/(\d)\.(\d)/g, "$1point$2")
      .replace(/(\d)([a-z])/g, "$1 $2").replace(/([a-z])(\d)/g, "$1 $2").replace(/[^a-z0-9\u0621-\u064A]+/g, " ").trim();
    if (s === "a") return "a";
    return s.replace(LETTERED, "$1 lettera").replace(/\b(the|a|an|of|and)\b/g, " ").replace(/\s+/g, " ").trim();
  }
  // Word parts that turn a term into a different term. A spelling slip may not cross them.
  var TWINS = ["blast", "clast", "inter", "intra", "hyper", "hypo", "macro", "micro", "ante", "anti", "abduct", "adduct", "afferent", "efferent",
    "endo", "exo", "ecto", "supra", "infra", "ase", "ose", "philic", "phobic", "ility", "able", "gram", "graph", "meter", "metry", "langer"];
  function sameKind(x, a) {
    // Short words (numerals, Roman numerals, letters, units) must match exactly, and so must the twin parts.
    function shorts(t) { return t.split(" ").filter(function (w) { return w.length <= 3; }).sort().join(" "); }
    if (shorts(x) !== shorts(a)) return false;
    // A slip rarely hits the first letter; opposites often differ there (de/re-polarization).
    function heads(t) { return t.split(" ").map(function (w) { return w.charAt(0); }).join(""); }
    if (heads(x) !== heads(a)) return false;
    return TWINS.every(function (p) { return (x.indexOf(p) >= 0) === (a.indexOf(p) >= 0); });
  }
  function digits(t) { return (t.match(/\d+/g) || []).sort().join(" "); }
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 9;
    var d = []; for (var i = 0; i <= a.length; i++) { d[i] = [i]; }
    for (var j = 1; j <= b.length; j++) d[0][j] = j;
    for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  // Every typed answer a course accepts, so that a list of guesses ("enamel dentin pulp") is not marked right.
  function vocabOf(C) {
    if (!C || C._vocab) return C ? C._vocab : [];
    var seen = {}, out = [];
    function add(str) { String(str).replace(/^@/, "").split("|").forEach(function (w) { w = norm(w); if (w.length > 2 && !seen[w]) { seen[w] = 1; out.push(w); } }); }
    C.items.forEach(function (it) {
      if (it.t === "blank") { var m, re = /\{\{([^}]+)\}\}/g; while ((m = re.exec(it.text))) add(m[1]); }
      if (it.t === "pic") { if (it.names.charAt(0) !== "@") add(it.names); (it.qs || []).forEach(function (q) { if (q[1].charAt(0) !== "@") add(q[1]); }); }
    });
    C._vocab = out; return out;
  }
  function judge(input, accepted, vocab) {
    var x = norm(input); if (!x) return false;
    var raw = String(input).toLowerCase().replace(/(\d)[,.](\d)/g, "$1$2"), LIST = /[,;\/]|\bor\b/;
    return accepted.split("|").some(function (acc) {
      var a = norm(acc); if (!a) return false;
      if (x === a) return true;
      var tol = /\d/.test(a) ? 0 : a.length > 12 ? 2 : a.length > 5 ? 1 : 0;
      if (tol && lev(x, a) <= tol && sameKind(x, a)) return true;
      var xs = " " + x + " ";
      if (xs.indexOf(" " + a + " ") >= 0) {
        // The answer inside a short sentence passes. A list of guesses, another number, or a negation does not.
        if (digits(x) !== digits(a)) return false;
        if (LIST.test(raw) && !LIST.test(acc.toLowerCase())) return false;
        var extra = x.split(" ").length - a.split(" ").length, rest = xs.replace(" " + a + " ", " ");
        var mine = accepted.split("|").map(norm);
        if ((vocab || []).some(function (w) { return mine.indexOf(w) < 0 && a.indexOf(w) < 0 && rest.indexOf(" " + w + " ") >= 0; })) return false;
        return extra <= 3 && !/\b(non|not|no|without|never|except)\b/.test(xs.replace(" " + a + " ", " "));
      }
      return false;
    });
  }

  if (location.search === "?test") window.__hub = {judge: judge, norm: norm, vocabOf: vocabOf, course: function (id) { return course(id); }};
  // =====================================================================
  // Ders, second rebuild (22 Dec 2026): every screen and flow written from the game study briefs in research/.
  // Kept from before, unchanged: the data, the loaders, the answer marker, and the renderers of typed answers.
  // =====================================================================
  S.exam = S.exam || {}; S.opt = S.opt || {}; S.asked = S.asked || {}; S.la = S.la || {}; S.mk = S.mk || {}; S.past = S.past || {}; S.fp = S.fp || {};
  function live(id) { return CAT && CAT.some(function (c) { return c.id === id; }); }
  function lecName(C, id) { var L = C.lectures.find(function (l) { return l.id === id; }); return L ? L.name : id; }
  function dayNo() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
  function dateNo(s) { var p = String(s).split("-"); return Math.floor(Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5); }
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  function niceDate(s) { var p = String(s).split("-"); return (+p[2]) + " " + MONTHS[p[1] - 1]; }
  var FRAMED = (function () { try { return window.top !== window; } catch (e) { return true; } })();

  // ------------------------------------------------------------ the record (roblox 1; retention 3, 6)
  // sch[id] = [box, due day]. Gaps of 1, 3, 7, 16, 35 and 90 days are our starting values; after the last a piece graduates.
  // The last two carry what is held to the final (fourth pass). A piece that graduated under the old four gaps comes back once, in 35 days.
  var GAPS = [1, 3, 7, 16, 35, 90];
  if (!S.g6) { Object.keys(S.sch).forEach(function (id) { var s = S.sch[id]; if (s && s[0] >= 4 && !s[1]) s[1] = dayNo() + 35; }); S.g6 = 1; save(); }
  var asked = false;
  // self: the student marked it herself (cards, model pictures, recall without keys); it climbs, but not to the last gaps.
  // cid: the course, so that no return is set on or after that course's exam day.
  function mark(id, ok, self, cid) {
    if (!asked) { asked = true; try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {} }
    var r = S.r[id] || [0, 0], grew = ok && r[2] === 0 && r[1] > 0;
    S.f = S.f || {}; var first = S.f[id]; if (!first) S.f[id] = dayNo();
    r[ok ? 0 : 1]++; r[2] = ok ? 1 : 0; S.r[id] = r; S.la[id] = Math.round(Date.now() / 1000);
    var had = S.sch[id], s = had || [0, 0];
    if (!(ok && had && s[1] > dayNo())) {
      var box = ok ? Math.min(s[0] + 1, self ? GAPS.length - 2 : GAPS.length) : 0, dd = box >= GAPS.length ? 0 : dayNo() + GAPS[box];
      var ex = cid && S.exam[cid] ? dateNo(S.exam[cid]) : 0;
      // Before the exam nothing is set on or after its day, and a piece does not climb on a shortened gap (so none graduates
      // through the clamp; after the exam the climb resumes with real gaps). Fifth pass, C4.
      if (ex > dayNo() && (!dd || dd >= ex)) { dd = Math.max(dayNo() + 1, ex - 1); if (ok && had) box = Math.min(box, Math.max(s[0], 1)); }
      else if (ex && ex === dayNo() && ok && had) { box = Math.min(box, Math.max(s[0], 1)); dd = box >= GAPS.length ? 0 : dayNo() + GAPS[box]; }   // the exam day's answer came on a gap the exam shortened: it holds its box, so it returns for a later final
      S.sch[id] = [box, dd];
    }
    S.day = dayNo(); save(); xpChip();
    if (grew) return "You missed this one before. Today: first try.";
    if (ok && first && dayNo() - first >= 14) { var fd = new Date(first * 864e5); return "You first met this on " + fd.getUTCDate() + " " + MONTHS[fd.getUTCMonth()] + ". Still yours."; }
    return "";
  }
  // XP is worked out from the answer record itself, so it survives backup, restore and merge with nothing extra to store.
  // A question first answered right: 10. Each later right answer: 4 (up to five). Each miss: 1 for the effort (up to three).
  function xpOf(r) { return r ? (r[0] > 0 ? 10 : 0) + 4 * Math.min(Math.max(r[0] - 1, 0), 5) + Math.min(r[1] || 0, 3) : 0; }
  function xpAll() { var t = 0; Object.keys(S.r).forEach(function (k) { t += xpOf(S.r[k]); }); return t; }
  function xpCourse(C) {
    var x = 0, ok = 0; C.items.forEach(function (it) { var r = S.r[it.id]; if (r) { x += xpOf(r); if (r[2] === 1) ok++; } });
    var p = C.items.length ? Math.round(100 * ok / C.items.length) : 0; S.xpc = S.xpc || {}; S.xpc[C.id] = [x, p, ok, C.items.length]; return {xp: x, p: p, ok: ok};
  }
  function lvl(t) { return Math.floor(t / 500) + 1; }
  function profWord(p) { return p >= 85 ? "Exam ready" : p >= 60 ? "Strong" : p >= 30 ? "Steady" : p >= 10 ? "Building" : "Starting"; }
  function num(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function xpChip() { var e = document.getElementById("xp"); if (e) { var t = xpAll(); e.textContent = num(t) + " XP"; e.setAttribute("aria-label", "Your XP: " + t + ", level " + lvl(t)); } }
  function xpBar(p) { return '<div class="xpbar" role="img" aria-label="' + p + ' percent"><span style="width:' + Math.max(p, 2) + '%"></span></div>'; }
  function showXP() {
    var t = xpAll(), L = lvl(t), into = t % 500;
    var rows = (CAT || []).filter(function (c) { return S.xpc && S.xpc[c.id]; }).map(function (c) { var x = S.xpc[c.id];
      return '<a class="row xprow" href="#c/' + c.id + '/learn"><span><b>' + esc(c.name) + '</b><br><small>' + profWord(x[1]) + ' · ' + x[1] + '% of its questions held · ' + num(x[0]) + ' XP</small>' + xpBar(x[1]) + '</span></a>'; }).join("");
    V.innerHTML = '<a href="#home" class="pill">Home</a><h1>Your XP</h1><div class="banner" style="margin-top:10px"><h1>Level ' + L + '</h1><p>' + num(t) + ' XP · ' + (500 - into) + ' XP to level ' + (L + 1) + '</p>' + xpBar(Math.round(into / 5)) + '</div>' +
      '<h2>By course</h2>' + (rows ? '<div class="list">' + rows + '</div>' : '<p class="empty">Open a course and answer a set. Its XP and proficiency appear here.</p>') +
      '<h2>How XP works</h2><p class="lead">10 XP the first time you answer a question right, 4 XP each time you get it right again when it returns, and 1 XP for a miss, because trying counts. Proficiency is the share of a course’s questions whose last answer was right: aim for Strong or better before you sit its mock exam.</p>' +
      '<p><small>XP is kept on this device with your progress. Save your progress to a file in About to carry it to another device.</small></p>';
  }
  function missed(it) { var r = S.r[it.id]; return (r && r[2] === 0) || S.flag[it.id]; }
  function due(it) { var s = S.sch[it.id]; return s && s[1] && s[1] <= dayNo(); }
  function held(it) { var s = S.sch[it.id]; return s ? s[0] : 0; }
  function comes(it) { return !!(due(it) || S.flag[it.id]); }     // what a set brings back: due, or flagged (a miss is due tomorrow)
  function lastAt(it) { return S.la[it.id] || 0; }
  function heldRight(it) { var r = S.r[it.id]; return !!(r && r[2] === 1 && held(it) >= 1); }
  var SOFT = /\b(not|except|least|false)\b/i;
  // A sitting opens on something she holds: up to two choice or true or false pieces last answered right, the most recent first.
  // If nothing is held, on the first plain multiple choice question (no not, except, least, false).
  function openFirst(pool, list, fall) {
    var lead = pool.filter(function (it) { var r = S.r[it.id]; return r && r[2] === 1 && (it.t === "mcq" || it.t === "tf" || it.t === "tf1"); })
      .sort(function (a, b) { return lastAt(b) - lastAt(a) || held(b) - held(a); }).slice(0, 2);
    if (!lead.length) { var e = (fall || list).filter(function (it) { return it.t === "mcq" && !SOFT.test(it.q); })[0]; if (e) lead = [e]; }
    var ids = lead.map(function (it) { return it.id; });
    return lead.concat(list.filter(function (it) { return ids.indexOf(it.id) < 0; }));
  }
  // Keep a set at its length after the openers: drop pieces already met and not due first, then one from the end of the larger
  // group, returns or new (never a case, never the remembered "Next").
  function trimTo(list, cap) {
    var k;
    for (k = list.length - 1; k >= 2 && list.length > cap; k--) if (S.r[list[k].id] && !comes(list[k]) && list[k].t !== "case") list.splice(k, 1);
    var isOld = function (it) { return !!S.r[it.id] && it.t !== "case"; }, isNew = function (it) { return !S.r[it.id] && it.t !== "case" && !(S.peek && S.peek.id === it.id); };
    while (list.length > cap) {
      var rest = list.slice(2), nOld = rest.filter(isOld).length, nNew = rest.filter(isNew).length, f = nOld >= nNew ? isOld : isNew, cut = -1;
      if (!nOld && !nNew) break;
      for (k = list.length - 1; k >= 2; k--) if (f(list[k])) { cut = k; break; }
      if (cut < 0) break; list.splice(cut, 1);
    }
    return list;
  }
  function stats(C) {            // per lecture: how many pieces, met, held
    var m = {}; C.lectures.forEach(function (L) { m[L.id] = {n: 0, met: 0, held: 0}; });
    C.items.forEach(function (it) { var x = m[it.lec]; if (!x) return; x.n++; if (S.r[it.id]) { x.met++; if (held(it) >= 2) x.held++; } });
    Object.keys(m).forEach(function (k) { var x = m[k]; x.done = x.n > 0 && x.met >= Math.min(x.n, 20); });
    return m;
  }
  function nextLec(C, st) { st = st || stats(C); return C.lectures.find(function (L) { return st[L.id].n && !st[L.id].done; }) || null; }
  function stateWords(x) { return !x.n ? "Notes only" : !x.met ? "Not started" : x.held >= x.n ? "Held" : x.met >= x.n ? "All met" : x.met * 2 < x.n ? "Begun" : "Most of it met"; }
  // The same rule as the file restore in About: per piece the side with more answers wins; flags, seen courses and exam dates are joined.
  function mergeRec(o) {
    Object.keys(o.r || {}).forEach(function (id) { var m = S.r[id], t = o.r[id]; if (!t) return; if (!m || (t[0] + t[1]) > (m[0] + m[1])) { S.r[id] = t; if (o.sch && o.sch[id]) S.sch[id] = o.sch[id]; } });
    var ft = o.ft || {}; S.ft = S.ft || {};      // flags: the later change wins where it is known; else they are joined, as before
    Object.keys(o.flag || {}).forEach(function (id) { if (!(S.ft[id] > (ft[id] || 0))) S.flag[id] = 1; });
    Object.keys(ft).forEach(function (id) { if (ft[id] > (S.ft[id] || 0)) { if (o.flag && o.flag[id]) S.flag[id] = 1; else delete S.flag[id]; S.ft[id] = ft[id]; } });
    Object.keys(o.seen || {}).forEach(function (id) { S.seen[id] = 1; });
    Object.keys(o.exam || {}).forEach(function (id) { if (!S.exam[id]) S.exam[id] = o.exam[id]; });
    Object.keys(o.past || {}).forEach(function (id) { if (!S.past[id]) S.past[id] = o.past[id]; });
    Object.keys(o.la || {}).forEach(function (id) { if (!S.la[id] || o.la[id] > S.la[id]) S.la[id] = o.la[id]; });
    ["setDay", "savedAt", "bkAt"].forEach(function (k) { if (o[k] && (!S[k] || o[k] > S[k])) S[k] = o[k]; });
    if (o.helpSeen) S.helpSeen = 1;
    S.fp = S.fp || {}; Object.keys(o.fp || {}).forEach(function (id) { if (S.fp[id] === undefined || (o.la || {})[id] >= (S.la[id] || 0)) S.fp[id] = o.fp[id]; });
  }
  // Another tab of Ders saved: join its record into this one, without saving back (the next answer here saves both).
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY || !e.newValue || BADREAD) return;
    try { mergeRec(fill(JSON.parse(e.newValue))); } catch (er) {}
  });

  // ------------------------------------------------------- words, meanings, listening
  var DICT = null, DICTP = null;
  function dict() { return DICTP || (DICTP = getJSON("data/dict.json").then(function (d) { DICT = d; return d; }, function () { DICT = {}; return DICT; })); }
  function stems(w) {
    var c = [w];
    if (/ies$/.test(w)) c.push(w.slice(0, -3) + "y");
    if (/es$/.test(w)) c.push(w.slice(0, -2));
    if (/s$/.test(w) && !/ss$/.test(w)) c.push(w.slice(0, -1));
    if (/ed$/.test(w)) c.push(w.slice(0, -2), w.slice(0, -1));
    if (/ing$/.test(w)) c.push(w.slice(0, -3), w.slice(0, -3) + "e");
    if (/ly$/.test(w)) c.push(w.slice(0, -2));
    if (/ae$/.test(w)) c.push(w.slice(0, -1));
    return c;
  }
  function meaning(w) {
    if (!DICT) return "";
    w = w.toLowerCase(); var s = stems(w);
    for (var i = 0; i < s.length; i++) if (DICT[s[i]] && DICT[s[i]] !== "-") return DICT[s[i]];
    return "";
  }
  var PLAIN = /^(this|that|these|those|with|from|which|what|when|where|will|would|could|should|into|than|then|them|they|their|there|have|been|being|does|also|such|more|most|other|some|only|both|very|each|about|over|under|after|before|during|while|between|following|called|known|true|false|statement|because|closer|classed|teeth|tooth|each|same|different|first|second|third|number|type|types|part|parts|made|make|makes|used|uses|using|found|seen|shown|shows|given|gives|means|mean|many|much|every|always|never|usually|often|mainly|least|except|correct|incorrect|best|right|wrong|slide|slides|lecture|according)$/;
  function glossList(text, max) {
    var seen = {}, out = [];
    (String(text).match(/[A-Za-z][a-z]{3,}/g) || []).forEach(function (w) {
      var k = w.toLowerCase(); if (seen[k] || PLAIN.test(k)) return; seen[k] = 1;
      var m = meaning(k); if (m) out.push([w, m]);
    });
    return out.slice(0, max || 8);
  }
  // Touch any English word in a question or an explanation to see its meaning.
  function wordAt(x, y) {
    var r, n, o;
    if (document.caretRangeFromPoint) { r = document.caretRangeFromPoint(x, y); if (r) { n = r.startContainer; o = r.startOffset; } }
    else if (document.caretPositionFromPoint) { r = document.caretPositionFromPoint(x, y); if (r) { n = r.offsetNode; o = r.offset; } }
    if (!n || n.nodeType !== 3) return "";
    var t = n.nodeValue, a = o, b = o;
    while (a > 0 && /[A-Za-z]/.test(t.charAt(a - 1))) a--;
    while (b < t.length && /[A-Za-z]/.test(t.charAt(b))) b++;
    return t.slice(a, b);
  }
  function arLine(html) { return html.replace(/([A-Za-z][A-Za-z0-9 .,'’()\/-]*[A-Za-z0-9)])/g, '<bdi dir="ltr" lang="en">$1</bdi>'); }
  var AU = {}, player = null;
  var AUI = null;
  function clip(w) {             // Ava's recording of a term: packs of equal size, found through an index of first words
    var c = stems(w.toLowerCase());
    AUI = AUI || getJSON("data/au/index.json").then(function (d) { return d; }, function () { return []; });
    return AUI.then(function (ix) {
      if (!ix.length) return null;
      var packOf = function (x) { var lo = 0, hi = ix.length - 1; while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (ix[mid] <= x) lo = mid; else hi = mid - 1; } return lo; };
      var tryAt = function (i) {
        if (i >= c.length) return null;
        var k = packOf(c[i]), n = "p" + ("00" + k).slice(-3);
        AU[n] = AU[n] || getJSON("data/au/" + n + ".json").then(function (d) { return d; }, function () { return {}; });
        return AU[n].then(function (d) { return d[c[i]] || tryAt(i + 1); });
      };
      return tryAt(0);
    });
  }
  function say(w, btn) {
    clip(w).then(function (b) {
      if (!b) { if (btn) { btn.textContent = "No recording yet"; btn.disabled = true; } return; }
      try { if (player) player.pause(); player = new Audio("data:audio/mpeg;base64," + b); player.play().catch(function () {}); } catch (e) {}
    });
  }
  var pop = document.createElement("div"); pop.className = "pop"; pop.hidden = true; document.body.appendChild(pop);
  function zoom(img) {          // a picture opens large: black, contained, pinch zoom allowed
    var z = document.createElement("div"); z.className = "zoom"; z.setAttribute("role", "dialog"); z.setAttribute("aria-modal", "true");
    z.innerHTML = '<img alt=""><button class="tbtn zx" type="button">Close</button>';
    var im = z.querySelector("img"); im.src = img.currentSrc || img.src; im.alt = img.alt || "";
    if (!img.complete || /^data:image\/gif/.test(img.getAttribute("src") || "")) img.addEventListener("load", function () { im.src = img.currentSrc || img.src; });
    var key = function (e) { if (e.key === "Escape") shut(); };
    var shut = function () { if (z.parentNode) z.parentNode.removeChild(z); document.removeEventListener("keydown", key); document.body.classList.remove("zoomed"); };
    z.onclick = function (e) { if (e.target === z || (e.target.classList && e.target.classList.contains("zx"))) { e.stopPropagation(); shut(); } };
    document.addEventListener("keydown", key); document.body.appendChild(z); document.body.classList.add("zoomed"); z.querySelector(".zx").focus();
  }
  function report(btn) {       // a possible mistake, shared or copied; nothing goes to a server
    var box = btn.closest("[data-aid]"), it = box && ITEMS[box.getAttribute("data-aid")]; if (!it) return;
    var cid = box.getAttribute("data-cid"), D = DATA[cid] || it._c || {}, ln = D.lectures ? lecName(D, String(it.lec).split("/").pop()) : it.lec;
    var q = String(stemOf(it) || it.m || "").replace(/\s+/g, " ").trim().slice(0, 80);
    var text = "Ders: possible mistake · " + (D.name || cid) + " · " + ln + " · " + it.id + " · " + q;
    var say = function (t) { var m = btn.parentNode.querySelector(".repm"); if (!m) { btn.insertAdjacentHTML("afterend", ' <small class="repm" role="status"></small>'); m = btn.parentNode.querySelector(".repm"); } m.textContent = t; };
    var copy = function () {
      var done = function () { say("Copied. Send it to the person who gave you Ders."); };
      var old = function () { try { var ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); var r = document.execCommand("copy"); document.body.removeChild(ta); if (r) done(); else say(text); } catch (e) { say(text); } };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
    };
    if (navigator.share) { try { navigator.share({title: "Ders", text: text}).catch(function (e) { if (!e || e.name !== "AbortError") copy(); }); } catch (e) { copy(); } }
    else copy();
  }
  document.addEventListener("click", function (e) {
    if (e.target.tagName === "IMG" && !e.target.classList.contains("picw") && !e.target.classList.contains("picx") && e.target.closest && e.target.closest(".q,.rev,.learn") && !e.target.closest(".zoom")) { zoom(e.target); return; }
    var lb = e.target.closest && e.target.closest(".seel"); if (lb) { seeLecture(lb); return; }
    var rb = e.target.closest && e.target.closest(".rep"); if (rb) { report(rb); return; }
    var sb = e.target.closest && e.target.closest(".say");
    if (sb) { if (sb.dataset.w) { e.preventDefault(); say(sb.dataset.w, sb); } return; }
    pop.hidden = true;
    var host = e.target.closest && e.target.closest(".tw");
    var ctl = e.target.closest("button,a,input,textarea,summary"); if (!host || (ctl && !(ctl.classList && ctl.classList.contains("done")))) return;
    var w = wordAt(e.clientX, e.clientY); if (w.length < 3) return;
    dict().then(function () {
      var m = meaning(w); if (!m) return;
      pop.innerHTML = '<bdi dir="ltr" lang="en">' + esc(w) + '</bdi><span dir="rtl" lang="ar-EG">' + esc(m) + '</span><button class="say" type="button" data-w="' + esc(w.toLowerCase()) + '">Listen</button>';
      pop.hidden = false;
      var pw = Math.min(300, window.innerWidth - 24);
      pop.style.maxWidth = pw + "px";
      pop.style.left = Math.max(12, Math.min(e.clientX - pw / 2, window.innerWidth - pw - 12)) + "px";
      pop.style.top = (e.clientY + window.scrollY + 18) + "px";
    });
  });
  // The Egyptian line of each question, written for that question (data/ar/<course>.json).
  function arSafe(raw) {     // English runs are isolated left to right; a bracket that opened in the Arabic closes in the Arabic
    return String(raw).split(/([A-Za-z][A-Za-z0-9 .,'’()\/\u2192-]*[A-Za-z0-9)])/).map(function (p, i) {
      if (!(i % 2)) return esc(p);
      var tail = ""; while (/\)$/.test(p) && (p.match(/\)/g) || []).length > (p.match(/\(/g) || []).length) { p = p.slice(0, -1); tail += ")"; }
      return '<bdi dir="ltr" lang="en">' + esc(p) + '</bdi>' + tail;
    }).join("");
  }
  var ARQ = {}, AQ = {}, AQI = null;
  // Recorded lines (Salma reads the Egyptian, Ava says each English term), packed per lecture where they exist.
  function lineClip(cid, lec, id) {
    AQI = AQI || getJSON("data/aq/index.json").then(function (d) { return d; }, function () { return {}; });
    return AQI.then(function (ix) {
      var k = cid + "-" + String(lec).split("/").pop().replace(/[^A-Za-z0-9]/g, "_"); if (!ix[k]) return null;
      AQ[k] = AQ[k] || getJSON("data/aq/" + k + ".json").then(function (d) { return d; }, function () { return {}; });
      return AQ[k].then(function (d) { return d[id] || null; });
    });
  }
  function arq(cid) { return ARQ[cid] || (ARQ[cid] = getJSON("data/ar/" + cid + ".json").then(function (d) { return d; }, function () { return {}; })); }

  // -------------------------------------------- Egyptian everywhere (the third pass)
  // Every answer choice, statement and reason has its Egyptian wording in data/at/<course>.json, keyed like the item.
  // English stays first because the exam is English; the Egyptian sits under it wherever «بالمصري» is on, the exam included.
  var ITEMS = {}, ART = {};
  function art(cid) { return ART[cid] || (ART[cid] = getJSON("data/at/" + cid + ".json").then(function (d) { return d; }, function () { return {}; })); }
  function pairs(it, t) {      // English text of this item -> its Egyptian
    var m = [], add = function (en, k) { if (en && t[k] && t[k] !== "=") m.push([String(en).replace(/\s+/g, " ").trim(), t[k]]); };
    if (it.t === "mcq") { add(it.a, "o0"); it.o.forEach(function (o, k) { add(o, "o" + (k + 1)); }); add(it.ex, "ex"); (it.why || []).forEach(function (w, k) { add(w, "w" + k); }); }
    else if (it.t === "tf") { add(it.T, "T"); add(it.F, "F"); }
    else if (it.t === "tf1") add(it.fix, "fix");
    else if (it.t === "blank") add(it.note, "note");
    else if (it.t === "pic") { (it.qs || []).forEach(function (q, k) { add(q[0], "q" + k); }); (it.facts || []).forEach(function (f, k) { add(f, "f" + k); }); }
    else if (it.t === "card") add(it.b, "b");
    else if (it.t === "recall") add(it.a, "ra");
    else if (it.t === "case") it.steps.forEach(function (st, k) { add(st[0], "s" + k + "q"); add(st[1], "s" + k + "a"); st[2].forEach(function (w, j) { add(w, "s" + k + "o" + j); }); add(st[3], "s" + k + "w"); });
    return m.sort(function (a, b) { return b[0].length - a[0].length; });
  }
  function ownLine(it, t, op, txt) {
    var key = "", eq = function (s) { return String(s).replace(/\s+/g, " ").trim() === txt; };
    if (it.t === "mcq") { if (eq(it.a)) key = "o0"; else it.o.forEach(function (o, j) { if (!key && eq(o)) key = "o" + (j + 1); }); }
    else if (it.t === "case") {
      var box = op.closest(".step"), all = box && box.parentNode ? [].slice.call(box.parentNode.querySelectorAll(".step")) : [], k = all.indexOf(box), st = it.steps[k];
      if (st) { if (eq(st[1])) key = "s" + k + "a"; else st[2].forEach(function (o, j) { if (!key && eq(o)) key = "s" + k + "o" + j; }); }
    }
    return key && t[key] && t[key] !== "=" ? [txt, t[key]] : null;
  }
  var DONE = typeof WeakSet === "function" ? new WeakSet() : null;
  function egFill(box) {
    var it = ITEMS[box.getAttribute("data-aid")]; if (!it || !DONE) return;
    art(box.getAttribute("data-cid")).then(function (all) {
      var t = all[it.id]; if (!t || !S.eg || !document.body.contains(box)) return;
      var m = pairs(it, t); if (!m.length) return;
      var w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null), n, todo = [];
      while ((n = w.nextNode())) { if (DONE.has(n) || !n.nodeValue.trim() || (n.parentNode.closest && n.parentNode.closest(".ara,.arl,input,textarea,[data-en]"))) continue; todo.push(n); }
      box.querySelectorAll("[data-en]").forEach(function (x) {
        if (DONE.has(x)) return; var en = x.getAttribute("data-en").replace(/\s+/g, " ").trim(), p = m.filter(function (q) { return q[0] === en; })[0]; if (!p) return;
        DONE.add(x); var sp = document.createElement("span"); sp.className = "ara"; sp.setAttribute("dir", "rtl"); sp.setAttribute("lang", "ar-EG"); sp.innerHTML = arSafe(p[1]);
        x.parentNode.insertBefore(sp, x.nextSibling);
      });
      todo.forEach(function (n) {
        // Fifth pass (S1, C5): a choice gets only its own line (the key of that choice, in that question or that step of a case),
        // never the line of the same English elsewhere in the item, so a group shown in English only stays English only.
        // Any other text: exact first, one line for one text; a longer line that holds a piece of 25 characters or more gets it
        // only when nothing matches exactly, and never a piece that sits inside a longer hit.
        var txt = n.nodeValue.replace(/\s+/g, " ").trim(), op = n.parentNode.closest && n.parentNode.closest(".opt"), hit;
        if (op) { var own = ownLine(it, t, op, txt); hit = own ? [own] : []; }
        else if ((hit = m.filter(function (p) { return txt === p[0]; })).length) hit = [hit[0]];
        else {
          m.forEach(function (p) { if (p[0].length >= 25 && txt.indexOf(p[0]) >= 0) hit.push(p); });
          hit = hit.filter(function (p, k) { return !hit.some(function (q, j) { return (q[0].length > p[0].length && q[0].indexOf(p[0]) >= 0) || (j < k && q[0] === p[0]); }); });
        }
        if (!hit.length) return; DONE.add(n);
        hit.sort(function (a, b) { return txt.indexOf(a[0]) - txt.indexOf(b[0]); });
        var sp = document.createElement("span"); sp.className = "ara"; sp.setAttribute("dir", "rtl"); sp.setAttribute("lang", "ar-EG");
        sp.innerHTML = hit.map(function (p) { return arSafe(p[1]); }).join(" ");
        if (n.nextSibling) n.parentNode.insertBefore(sp, n.nextSibling); else n.parentNode.appendChild(sp);
      });
    });
  }
  // The app's own words in Egyptian when the switch is on: buttons, headings, hints, results.
  var UI = {
    "Learn": "اتعلّم", "Final summary": "ملخص الفاينال", "Jump to a lecture": "روح لمحاضرة", "Open the full lecture": "افتح المحاضرة كاملة", "Practise it": "اتمرّن عليها",
    "The whole course on one page: what matters most from every lecture, with its pictures and exam traps. For the night before the final.": "المادة كلها في صفحة واحدة: أهم حاجة في كل محاضرة، بصورها وفخاخ الامتحان. لليلة الامتحان.",
    "The summary of this lecture is being written.": "ملخص المحاضرة دي لسه بيتكتب.", "This course was written from the official course outline and standard textbooks, not from lecture slides. Where your lecture differs, follow your lecture.": "المادة دي مكتوبة من توصيف المقرر الرسمي والمراجع، مش من سلايدات المحاضرات. لو محاضرتك مختلفة، امشي على محاضرتك.", "Practise the whole course": "اتمرّن على المادة كلها",
    "By lecture": "بالمحاضرة", "Final practice": "تدريب الفاينال", "The next questions": "الأسئلة اللي بعدها", "Questions in one go": "كام سؤال في المرة", "Mixed practice": "تدريب مخلوط", "The ones you missed": "اللي غلطت فيهم", "Final paper": "ورقة فاينال", "Sheet by sheet": "شيت شيت", "Start again": "ابدأ من الأول",
    "All the sheets shuffled, new questions first": "كل الشيتات متلخبطة، والأسئلة الجديدة الأول",
    "Review questions for the final, chapter by chapter, with the reason for each answer.": "أسئلة مراجعة للفاينال، جزء جزء، ومع كل إجابة سببها.",
    "Practise": "اتمرّن", "Exam": "امتحان", "My mistakes": "غلطاتي", "All courses": "كل المواد", "All lectures": "كل المحاضرات", "Home": "الرئيسية",
    "Start": "ابدأ", "Continue": "كمّل", "Open": "افتح", "Next": "اللي بعده", "Finish": "خلّص", "Close": "اقفل", "Done": "تمام", "Check": "صحّح", "Save": "احفظ", "Clear": "امسح", "Read": "اقرا",
    "Flag": "علّم عليه", "Flagged": "متعلّم عليه", "Show the choices": "ورّيني الاختيارات", "Show answer": "ورّيني الإجابة", "Show the answer": "ورّيني الإجابة", "Skip": "عدّي",
    "Keyboard: ↑ ↓ to choose, Enter to check, Enter again for the next.": "بالكيبورد: ↑ ↓ تختار، Enter تصحّح، وEnter تاني للسؤال اللي بعده.", "See it in the lecture": "شوفها في المحاضرة", "Back to the question": "ارجع للسؤال", "Back to the list": "ارجع للقايمة", "The lecture": "المحاضرة", "Back to English": "رجّعه إنجليزي",
    "Your question comes from this part.": "السؤال ده جاي من الجزء ده.", "We could not find the exact place, so here is the whole lecture.": "ما لقيناش المكان بالظبط، فدي المحاضرة كلها.", "The explained notes for this lecture are being written.": "شرح المحاضرة دي لسه بيتكتب.", "Keyboard: ↑ ↓ to choose, Enter to answer.": "بالكيبورد: ↑ ↓ تختار، Enter تجاوب.", "Answer in your head first.": "جاوب في دماغك الأول.", "Right.": "صح.", "Why": "ليه", "Why not the others": "ليه الباقي لأ", "True": "True · صح", "False": "False · غلط",
    "Not yet": "لسه", "I had it": "كنت عارفها", "Try these again": "جرّب دول تاني", "Start the next": "ابدأ اللي بعده", "Hand over": "ادّي الموبايل", "Send them as a link": "ابعتهم لينك",
    "Start with one question": "ابدأ بسؤال واحد", "Carry on": "كمّل", "Still with you": "لسه معاك", "Starting": "في البداية", "Building": "بتبني", "Steady": "ماشي كويس", "Strong": "قوي", "Exam ready": "جاهز للامتحان", "Your year": "سنتك", "Today’s set": "مجموعة النهارده", "Next": "اللي بعده",
    "Pick up where you stopped": "كمّل من مكان ما وقفت", "What you met before, brought back, with a few new ones.": "اللي قابلته قبل كده راجعلك، ومعاه كام سؤال جديد.",
    "Ten more from this lecture": "عشرة كمان من المحاضرة دي", "Picture did not load. Tap to try again": "الصورة ما حمّلتش. دوس عشان تجرب تاني", "Practise this lecture": "اتمرّن على المحاضرة دي", "The notes": "الشرح", "Before you read: can you answer this?": "قبل ما تقرا: تعرف تجاوب ده؟",
    "Touch any English word for its meaning and to hear it.": "دوس على أي كلمة إنجليزي تشوف معناها وتسمعها.", "Choose a set yourself": "اختار مجموعة بنفسك", "Lectures": "المحاضرات", "Practical": "العملي", "Question type": "نوع السؤال",
    "Everything": "كله", "Multiple choice": "اختيار من متعدد", "True or false": "صح ولا غلط", "True or false (exam style)": "صح ولا غلط (زي الامتحان)", "Fill the blank": "كمّل الناقص", "Pictures": "صور", "Write it out": "اكتبها", "Cards": "كروت", "Cases": "حالات", "Terms: type the English": "مصطلحات: اكتبها بالإنجليزي", "All": "الكل",
    "Every answer": "كل الإجابات", "What to read again": "ترجع تقرا إيه", "Quiz a friend": "اسأل صاحبك", "Theory paper": "ورقة النظري", "Practical paper": "ورقة العملي",
    "Each one, with its reason": "كل واحد ومعاه السبب", "Listen": "اسمع", "No recording yet": "لسه مفيش تسجيل", "Set your exam date": "حدّد ميعاد امتحانك", "Change the date": "غيّر الميعاد",
    "Say your answer out loud, then turn it over.": "قول إجابتك بصوت عالي، وبعدين اقلب.", "Answer in your head, then turn it over.": "جاوب في دماغك، وبعدين اقلب.", "Model answer": "الإجابة النموذجية", "Answer": "الإجابة", "The full line": "الجملة كاملة", "About this picture": "عن الصورة دي",
    "You hold this one. Type the answer in English.": "دي إنت ماسكها. اكتب الإجابة بالإنجليزي.", "Every one right. They come back, spaced out, until they stay.": "كله صح. هيرجعولك على فترات لحد ما يثبتوا.", "Every one right.": "كله صح.",
    "Each one below shows the answer and why. They come back on another day until they stay.": "كل واحد تحت معاه الإجابة والسبب. هيرجعولك يوم تاني لحد ما يثبتوا.", "Each one below shows the answer and why.": "كل واحد تحت معاه الإجابة والسبب.",
    "You missed this one before. Today: first try.": "دي غلطت فيها قبل كده. النهارده: من أول مرة.", "One of its questions. No need to answer now.": "ده سؤال منها. مش لازم تجاوب دلوقتي.",
    "Nothing here. A question you miss or flag waits here, and comes back in your sets until you get it right.": "مفيش حاجة هنا. السؤال اللي تغلط فيه أو تعلّم عليه بيستنى هنا، وبيرجعلك في المجموعات لحد ما تجاوبه صح.",
    "These come back in your sets by themselves. Get one right and it leaves; one you flagged stays until you take the flag off.": "دول بيرجعولك في المجموعات لوحدهم. جاوب واحد صح يمشي؛ واللي علّمت عليه يفضل لحد ما تشيل العلامة.",
    "Search every course": "دوّر في كل المواد", "Not started": "لسه ما بدأتش", "Held": "ثابتة معاك", "Notes only": "شرح بس", "Your own set": "مجموعتك", "Type the English term": "اكتب المصطلح بالإنجليزي", "Nothing is saved": "مفيش حاجة بتتسجل", "The ones not yet": "اللي لسه", "Once more": "مرة كمان",
    // fourth pass
    "Begun": "بدأت فيها", "Most of it met": "قابلت أغلبها", "All met": "قابلتها كلها", "Not yet.": "لسه.",
    "It stands.": "ثابتة.", "Most of this stands.": "أغلبها ثابت.", "Much of this is not yet right.": "لسه كتير منها مش مظبوط.", "The case in one line": "الحالة في سطر",
    "The true version:": "الجملة الصح:", "A false version would say:": "الجملة الغلط كانت هتقول:", "Say it out loud once.": "قولها بصوت عالي مرة.", "A hint": "تلميحة", "Weigh the words in bold.": "ركّز في الكلام التقيل.", "It is true.": "الجملة صح.", "It is false.": "الجملة غلط.",
    "Hard ones. Here is one you know.": "دول صعبين. خد واحد إنت عارفه.", "Here it is. It will come back to you.": "أهي الإجابة. وهترجعلك تاني.", "You saw this one last time.": "السؤال ده شفته المرة اللي فاتت.",
    "Just one": "سؤال واحد", "One question you have met before.": "سؤال واحد قابلته قبل كده.", "Words of this lecture": "كلمات المحاضرة دي",
    "Done.": "خلصت.", "The ones you had right": "اللي جاوبتهم صح", "Five questions from a friend": "خمس أسئلة من صاحبك", "See this course": "شوف المادة دي", "One more case": "حالة كمان",
    "What you found hard": "اللي كان صعب عليك", "The ones you missed more than once, a few at a time.": "اللي غلطت فيهم أكتر من مرة، شوية شوية.",
    "Report a mistake": "بلّغ عن غلطة", "Copied. Send it to the person who gave you Ders.": "اتنسخت. ابعتها للي بعتلك «درس».",
    "This browser is not keeping your progress. Open Ders in your normal browser window to keep it.": "المتصفح ده مش بيحفظ تقدّمك. افتح «درس» في المتصفح العادي علشان يتحفظ.",
    "Your progress lives on this phone only. Save a copy.": "تقدّمك محفوظ على الموبايل ده بس. احفظ منه نسخة.", "Save a copy": "احفظ نسخة",
    "Saved. Keep the file somewhere safe.": "اتحفظ. خلّي الملف في مكان أمان.", "Opening…": "بيفتح…", "Save my progress to a file": "احفظ تقدّمي في ملف", "Restore from a file": "رجّع من ملف",
    "First what you hold, then a few new ones": "الأول اللي إنت ماسكه، وبعدين كام سؤال جديد", "A few new ones from the lectures you opened": "كام سؤال جديد من المحاضرات اللي فتحتها",
    // fifth pass: every interface text that was still English (C1, C2, C6)
    "Right. It is true.": "صح. الجملة صح.", "Right. It is false.": "صح. الجملة غلط.", "Not yet. It is true.": "لسه. الجملة صح.", "Not yet. It is false.": "لسه. الجملة غلط.",
    "Why not:": "ليه لأ:", "Not yet. The answer:": "لسه. الإجابة:", "Accepted. Spelled:": "مقبولة. بتتكتب:", "The true statement:": "الجملة الصح:", "Right": "صح", "Terms": "مصطلحات",
    "Your friend answers these five": "صاحبك يجاوب الخمسة دول", "Link copied.": "اللينك اتنسخ.", "Your set": "مجموعتك", "Nothing to ask here yet.": "لسه مفيش أسئلة هنا.",
    "Five from this set, on this phone or by link. Nobody is scored against anybody.": "خمسة من المجموعة دي، على الموبايل ده أو بلينك. محدش بيتقارن بحد.",
    "Five from this set, on this phone. Nobody is scored against anybody.": "خمسة من المجموعة دي، على الموبايل ده. محدش بيتقارن بحد.",
    "Your saved progress could not be read just now, so nothing is being written over it. Reload the page; if this stays, open About and restore your saved file.": "تقدّمك المحفوظ مش بيتقري دلوقتي، فمش هنكتب فوقه حاجة. حدّث الصفحة؛ ولو فضلت كده، افتح «عن درس» ورجّع الملف اللي حفظته.",
    "Ders has been rebuilt. Every year, course and lecture is where it was, and everything you did is still yours.": "«درس» اتعمل من جديد. كل سنة ومادة ومحاضرة في مكانها، وكل اللي عملته لسه بتاعك.",
    "Being written": "لسه بتتكتب", "Elective courses in the plan": "المواد الاختيارية في الخطة", "University electives to choose from:": "مواد اختيارية من الجامعة تختار منها:",
    "About Ders, your settings and your saved progress": "عن «درس»، وإعداداتك، وتقدّمك المحفوظ",
    "The courses of this year are being written. Pick another year below to try a question.": "مواد السنة دي لسه بتتكتب. اختار سنة تانية تحت وجرّب سؤال.",
    "Gathering today’s set…": "بنجهّز مجموعة النهارده…", "This course did not load. Check your connection and reload.": "المادة دي ما فتحتش. اتأكد من النت وحدّث الصفحة.",
    "The course list did not load. Check your connection and reload.": "قايمة المواد ما فتحتش. اتأكد من النت وحدّث الصفحة.",
    "Ders then says what today holds. It is kept on this phone only.": "وساعتها «درس» يقولك تعمل إيه النهارده. الميعاد بيتحفظ على الموبايل ده بس.",
    "Back to English": "رجّعه إنجليزي",
    "Every lecture here has been opened. What you hold keeps coming back in Today’s set, and you can choose any lecture below.": "كل المحاضرات هنا اتفتحت. اللي إنت ماسكه هيفضل يرجعلك في مجموعة النهارده، وتقدر تختار أي محاضرة تحت.",
    "Brought back, spaced out": "بيرجعلك على فترات", "No terms found here yet": "لسه مفيش مصطلحات هنا",
    "Twenty questions from every lecture, in the exam’s own form, with no help while you answer. Each answer is saved as you give it. At the end you see every answer and why.": "عشرين سؤال من كل المحاضرات، بشكل الامتحان نفسه، ومن غير أي مساعدة وإنت بتجاوب. كل إجابة بتتحفظ أول ما تجاوبها. وفي الآخر تشوف كل إجابة وليه.",
    "Multiple choice and true or false, as on the paper · 20 questions · no clock": "اختيار من متعدد وصح ولا غلط، زي الورقة · 20 سؤال · من غير وقت",
    "Pictures, blanks and statements, typed answers · 20 questions · no clock": "صور وكمّل الناقص وجمل، والإجابة بتتكتب · 20 سؤال · من غير وقت",
    "Saved the unreadable record as it is. Keep it; it may be repaired.": "اتحفظ التسجيل اللي مش بيتقري زي ما هو. خلّيه عندك؛ ممكن يتصلّح.",
    "About Ders": "عن «درس»", "Your settings": "إعداداتك", "Show the choices at once": "ورّيني الاختيارات على طول",
    "Off: you see the question first and answer in your head, then the choices. That is how memory is built. The exam tab always shows them at once.": "وهي مقفولة: بتشوف السؤال الأول وتجاوب في دماغك، وبعدين الاختيارات. كده الحفظ بيثبت. صفحة الامتحان دايمًا بتوريها على طول.",
    "Each question said in Egyptian Arabic, with its English terms kept. You can also switch it in any set.": "كل سؤال متقال بالمصري، والمصطلحات الإنجليزي زي ما هي. وتقدر تشغّله أو تقفله في أي مجموعة.",
    "Set the unreadable record aside and start again": "شيل التسجيل اللي مش بيتقري على جنب وابدأ من جديد",
    "That file could not be read, so nothing was changed.": "الملف ده ما اتقراش، فمفيش حاجة اتغيّرت.",
    "Type at least three letters to search every course.": "اكتب تلات حروف على الأقل علشان تدوّر في كل المواد.",
    "Lectures and courses with this in the name.": "محاضرات ومواد الكلمة دي في اسمها.", "No lecture or course has this in its name.": "مفيش محاضرة ولا مادة الكلمة دي في اسمها.",
    "Course": "مادة", "Search inside every question and note": "دوّر جوّه كل سؤال وكل شرح", "Searching every course…": "بندوّر في كل المواد…", "No results.": "مفيش نتايج.", "notes": "الشرح",
    // placeholders and labels read aloud (set by uiFill as the search box is)
    "Type the answer": "اكتب الإجابة", "Type the term in English": "اكتب المصطلح بالإنجليزي", "Type your answer": "اكتب إجابتك", "Write what you remember": "اكتب اللي فاكره",
    "Exam date": "ميعاد الامتحان", "Missing word": "الكلمة الناقصة"
  };
  // Counting in Egyptian: one, two, three to ten (plural), eleven and up (singular).
  function cnt(n, one, two, few, many) { n = +n; return n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? n + " " + few : n + " " + many; }
  var MAR = {January: "يناير", February: "فبراير", March: "مارس", April: "أبريل", May: "مايو", June: "يونيو", July: "يوليو", August: "أغسطس", September: "سبتمبر", October: "أكتوبر", November: "نوفمبر", December: "ديسمبر"};
  function hoursAr(h) { return /\+/.test(h) ? "ساعات معتمدة: " + h : cnt(h, "ساعة معتمدة واحدة", "ساعتين معتمدتين", "ساعات معتمدة", "ساعة معتمدة"); }
  function lecsAr(n) { return cnt(n, "محاضرة واحدة", "محاضرتين", "محاضرات", "محاضرة"); }
  var STW = {"Not started": "لسه ما بدأتش", "Begun": "بدأت فيها", "Most of it met": "قابلت أغلبها", "All met": "قابلتها كلها", "Held": "ثابتة معاك", "Notes only": "شرح بس"};
  function nLetters(n) { return +n >= 3 && +n <= 10 ? "حروف" : "حرف"; }
  var UIR = [
    [/^The slide is marked below \((.+)\)\.$/, "السلايد متعلّم عليها تحت ($1)."],
    [/^(\d+) of (\d+) answered$/, "جاوبت $1 من $2"], [/^(\d+) questions?$/, function (t, n) { return cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }], [/^(\d+) questions? to get right$/, function (t, n) { return cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال") + " محتاجين يتظبطوا"; }],
    [/^(\d+) questions, no help, marked at the end$/, "$1 سؤال، من غير مساعدة، والتصحيح في الآخر"],
    [/^(\d+) of (\d+)$/, "$1 من $2"], [/^Right (\d+)\. Not yet (\d+)\.$/, "صح $1. لسه $2."], [/^Not yet\. The answer: ([\s\S]+)$/, "لسه. الإجابة: $1"], [/^Accepted\. Spelled: ([\s\S]+)$/, "مقبولة. بتتكتب: $1"], [/^Your answer: ([\s\S]+)$/, "إجابتك: $1"], [/^The answer:$/, "الإجابة:"],
    [/^Start (\d+) questions?$/, function (t, n) { return "ابدأ " + cnt(n, "سؤال واحد", "سؤالين", "أسئلة", "سؤال"); }], [/^Try (ten|them) now$/, "جرّبهم دلوقتي"], [/^Year (\d)$/, "سنة $1"],
    [/^You named (\d+) of (\d+) key points\.$/, "قلت $1 من $2 نقط أساسية."], [/^You first met this on (.+)\. Still yours\.$/, "أول مرة قابلتها كانت $1. ولسه معاك."], [/^(.+): complete\.$/, "$1: خلصت."], [/^Today’s set is complete\.$/, "مجموعة النهارده خلصت."],
    // fourth pass
    [/^(.+): opened\.$/, "$1: اتفتحت."], [/^You still hold (\d+) questions? from (.+)\.$/, "لسه فاكر $1 سؤال من $2."], [/^From Year (\d), something you have already studied\.$/, "من سنة $1، حاجة إنت ذاكرتها قبل كده."],
    [/^It starts: “([\s\S]+)”$/, "بتبدأ بـ: “$1”"],
    [/^It starts with “(.+)” and has (\d+) letters?\.$/, function (t, a, n) { return "بتبدأ بـ “" + a + "” وفيها " + n + " " + nLetters(n) + "."; }],
    [/^True, and not the one asked here: ([\s\S]+)$/, "صح، بس مش دي اللي متسألة هنا: $1"],
    [/^(Not started|Begun|Most of it met|All met|Held|Notes only)\. The rest of this lecture is waiting\.$/, function (t, s) { return STW[s] + ". باقي المحاضرة مستنيك."; }],
    [/^(Lecture|Practical) (\d+) of (\d+) · (Not started|Begun|Most of it met|All met|Held|Notes only)$/, function (t, k, a, b, s) { return (k === "Lecture" ? "محاضرة " : "عملي ") + a + " من " + b + " · " + STW[s]; }],
    [/^(?:(?:\d+ new|\d+ coming back|then one case)(?:, |$|\. ))+(?:That is enough new for today\.)?$/, function (t) {
      return t.replace(/(\d+) new/, "$1 جداد").replace(/(\d+) coming back/, "$1 راجعين").replace("then one case", "وبعدين حالة واحدة").replace("That is enough new for today.", "كفاية جديد كده النهارده.").replace(/, /g, "، ");
    }],
    // fifth pass (C6): the lines built from parts
    [/^Exam on (\d+) (\w+)(, today|, tomorrow)?\. (\d+) lectures? to open: (?:one every (\d+) days|one a day|about (\d+) a day), at your pace\.$/, function (t, d, mo, when, n, ev, ab) {
      return "الامتحان يوم " + d + " " + (MAR[mo] || mo) + (when === ", today" ? "، النهارده" : when ? "، بكرة" : "") + ". فاضل " + lecsAr(n) + " تتفتح: " +
        (ev ? "واحدة كل " + cnt(ev, "يوم", "يومين", "أيام", "يوم") : ab ? "حوالي " + ab + " في اليوم" : "واحدة كل يوم") + "، على راحتك."; }],
    [/^Exam on (\d+) (\w+)\. Every lecture opened: now the returns, the rest of each lecture, and a mock\.$/, function (t, d, mo) { return "الامتحان يوم " + d + " " + (MAR[mo] || mo) + ". كل المحاضرات اتفتحت: دلوقتي اللي راجعلك، وباقي كل محاضرة، وامتحان تجريبي."; }],
    [/^Your exam: (\d+) (\w+)$/, function (t, d, mo) { return "امتحانك يوم " + d + " " + (MAR[mo] || mo); }],
    [/^When is your (.+) exam\?$/, "امتحان $1 إمتى؟"],
    [/^(\d+(?: \+ \d+)?) credit hours?$/, function (t, h) { return hoursAr(h); }], [/^(\d+) cr$/, function (t, h) { return cnt(h, "ساعة", "ساعتين", "ساعات", "ساعة"); }],
    [/^(\d+) lectures$/, function (t, n) { return lecsAr(n); }], [/^(\d+) lectures and practical sections$/, "عدد المحاضرات والعملي: $1"],
    [/^Classes and credit hours from the college Courses Study Plan\. Whole programme: (\d+) credit hours\.$/, "المواد والساعات المعتمدة من الخطة الدراسية للكلية. البرنامج كله: $1 ساعة معتمدة."],
    [/^question (\d+) of (\d+)$/, "سؤال $1 من $2"], [/^· (\d+)% proficiency · ([\d,]+) XP$/, "· مستوى $1% · $2 XP"],
    [/^Terms · (.+)$/, function (t, x) { return "مصطلحات · " + (UI[x] || x.replace(/^(\d+) lectures$/, function (a, n) { return lecsAr(n); })); }],
    [/^Why not “([\s\S]+)”:$/, "ليه مش “$1”:"],
    [/^Joined with what was here: (\d+) answered questions now\.$/, "اتجمع مع اللي كان هنا: دلوقتي عندك $1 سؤال جاوبته."],
    [/^(\d+)(\+?) results?$/, function (t, n, p) { return p ? n + " نتيجة وأكتر" : cnt(n, "نتيجة واحدة", "نتيجتين", "نتايج", "نتيجة"); }]
  ];
  // The places inside a question that hold the app's own words. Choices, stems, statements, reasons, facts, notes, answers
  // and the changed words of a true or false pair are drawn elsewhere (or in their own span inside these), so they never change.
  var LABELS = ".verdict,.think,.lead,.explain > b,.lbl,.why,.rr,.ra,summary,button:not(.opt),a.btn,.hint,.grew,.repm,.mt,.rh";
  var ORIG = typeof WeakMap === "function" ? new WeakMap() : null;
  function uiFill() {
    if (!ORIG) return;
    document.body.classList.toggle("eg", !!S.eg); document.documentElement.dir = S.eg ? "rtl" : "ltr";
    document.querySelectorAll("[data-eg]").forEach(function (x) {
      if (x._en == null) x._en = x.textContent;
      var want = S.eg ? x.getAttribute("data-eg") : x._en;
      if (x.textContent !== want) { x.textContent = want; x.setAttribute("dir", S.eg ? "rtl" : "auto"); x.setAttribute("lang", S.eg ? "ar-EG" : "en"); }
    });
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) {
      var par = n.parentNode; if (!par || !par.closest || par.closest(".ara,.arl,.learn,script,style,.pop,[data-eg],[lang^='ar']:not([data-ui]),.xw,.kept")) return;
      if (!S.eg) { if (ORIG.has(n)) { n.nodeValue = ORIG.get(n); ORIG.delete(n); if (par.getAttribute("data-ui")) { par.removeAttribute("data-ui"); par.removeAttribute("lang"); par.removeAttribute("dir"); } } return; }
      if (ORIG.has(n)) return;
      var raw = n.nodeValue, txt = raw.trim(); if (!txt || /[\u0600-\u06ff]/.test(txt)) return;
      var ar = Object.prototype.hasOwnProperty.call(UI, txt) ? UI[txt] : null;
      if (ar == null) for (var i = 0; i < UIR.length; i++) if (UIR[i][0].test(txt)) { ar = txt.replace(UIR[i][0], UIR[i][1]); break; }
      if (ar == null) return;
      if (par.closest("[data-aid]")) {          // inside a question only the app's own labels change, never the exam's words:
        var tfb = (txt === "True" || txt === "False") && par.classList.contains("opt") && par.parentNode.classList.contains("twin");
        if (!tfb && !par.matches(LABELS)) return;   // a text is changed only when its own element is a label place (fifth pass, S5)
      }
      ORIG.set(n, raw); n.nodeValue = raw.replace(txt, ar);
      if (par.childNodes.length === 1 && !par.getAttribute("lang")) { par.setAttribute("data-ui", "1"); par.setAttribute("lang", "ar-EG"); par.setAttribute("dir", "auto"); }
    });
    var q = document.getElementById("q"); if (q) q.placeholder = S.eg ? UI["Search every course"] : "Search every course";
    document.querySelectorAll("#view [placeholder], #view [aria-label]").forEach(function (x) {
      ["placeholder", "aria-label"].forEach(function (at) {
        var k = "_" + at; if (!x.hasAttribute(at)) return; if (x[k] == null) x[k] = x.getAttribute(at);
        var want = S.eg && Object.prototype.hasOwnProperty.call(UI, x[k]) ? UI[x[k]] : x[k]; if (x.getAttribute(at) !== want) x.setAttribute(at, want);
      });
    });
  }
  var egBusy = false, egT = 0;
  function egAll() {
    if (egBusy) return; egBusy = true;
    try {
      if (!S.eg) document.querySelectorAll(".ara").forEach(function (x) { var p = x.previousSibling; x.remove(); if (p && DONE) DONE.delete(p); });
      else document.querySelectorAll("[data-aid]").forEach(egFill);
      uiFill();
    } finally { setTimeout(function () { egBusy = false; }, 0); }
  }
  if (window.MutationObserver) new MutationObserver(function () { clearTimeout(egT); egT = setTimeout(egAll, 25); }).observe(document.body, {childList: true, subtree: true});
  // A meaning that only spells the English word in Arabic letters would give a term away in the Terms round.
  var A2L = {"ب": "b", "ت": "t", "ث": "s", "ج": "g", "ح": "h", "خ": "k", "د": "d", "ذ": "z", "ر": "r", "ز": "z", "س": "s", "ش": "s", "ص": "s", "ض": "d", "ط": "t", "ظ": "z", "ف": "f", "ق": "k", "ك": "k", "ل": "l", "م": "m", "ن": "n", "ه": "h", "پ": "p", "ڤ": "v"};
  function soundsLike(w, m) {
    var en = w.toLowerCase().replace(/ph/g, "f").replace(/[aeiouy]/g, "").replace(/c/g, "k").replace(/x/g, "ks").replace(/q/g, "k").replace(/v/g, "f").replace(/p/g, "b").replace(/(.)\1/g, "$1");
    return String(m).split(/[\s\/()،,]+/).some(function (word) {
      var ar = word.replace(/^ال/, "").split("").map(function (c) { return A2L[c] || ""; }).join("").replace(/p/g, "b").replace(/v/g, "f").replace(/(.)\1/g, "$1");
      return ar.length >= 3 && en.length >= 3 && (ar === en || (ar.length >= 4 && (en.indexOf(ar) === 0 || ar.indexOf(en) === 0)));
    });
  }

  // ------------------------------------------------------------------- routes
  window.addEventListener("hashchange", route);
  catalog().then(route).catch(function () { V.innerHTML = '<p class="empty">The course list did not load. Check your connection and reload.</p>'; });
  function autoDir(root) {
    if (!root || !root.querySelectorAll) return;
    root.querySelectorAll("h1,h2,h3,h4,p,li,button,summary,td,th,b,small,label,.opt,.explain,.tfd").forEach(function (e) {
      if (e.hasAttribute("dir") || e.closest("[dir=rtl]")) return;
      if (/^[^A-Za-z\u0621-\u064A]*[\u0621-\u064A]/.test(e.textContent || "")) e.setAttribute("dir", "auto");
    });
  }
  try { new MutationObserver(function () { autoDir(V); }).observe(V, {childList: true, subtree: true}); } catch (e) {}
  function route() {
    xpChip();
    var h = (location.hash || "#home").slice(1).split("/");
    window.scrollTo(0, 0); pop.hidden = true; document.body.classList.remove("sitting"); shutLecture(true);
    var zz = document.querySelector(".zoom .zx"); if (zz) zz.click();      // a picture left open closes with the page
    function dec(x) { try { return x && decodeURIComponent(x); } catch (e) { return x; } }
    if (h[0] === "c" && h[1]) return showCourse(h[1], h[2] || "learn", dec(h[3]));
    if (h[0] === "s" && h[1]) return openSet(h[1], dec(h[2]));
    if (h[0] === "q" && h[1]) return friendSet(h[1], dec(h[2] || ""));
    if (h[0] === "go") return resume();
    if (h[0] === "one" && h[1]) return showOne(h[1], dec(h[2] || ""));
    if (h[0] === "find") return showSearch(dec(h[1] || "") || "");
    if (h[0] === "final") return showFinals();
    if (h[0] === "electives") return showElectives();
    if (h[0] === "xp") return catalog().then(showXP);
    if (h[0] === "today" || h[0] === "warmup") return showToday();
    if (h[0] === "about") return showAbout();
    return showHome();
  }

  // --------------------------------------------------------------------- home
  // A newcomer meets a question before anything else (retention 1). Someone returning meets one next act (retention 5),
  // and after a week away opens on something still held, with no word about the gap (loops 5, retention 7).
  function showHome() {
    var Y = window.YEARS, y = Y.find(function (x) { return x.n === S.year; }) || Y.find(function (x) { return x.courses && x.courses.length; }) || Y[0];
    var used = Object.keys(S.r).length > 0, away = used && S.day && dayNo() - S.day >= 7, html = "";
    if (BADREAD) html += '<p class="note">Your saved progress could not be read just now, so nothing is being written over it. Reload the page; if this stays, open About and restore your saved file.</p>';
    else if (NOSAVE) html += '<p class="note">This browser is not keeping your progress. Open Ders in your normal browser window to keep it.</p>';
    if (S.moved) { html += '<p class="note">Ders has been rebuilt. Every year, course and lecture is where it was, and everything you did is still yours.</p>'; delete S.moved; save(); }
    html += '<h1>' + (away ? "Still with you" : used ? "Carry on" : "Start with one question") + '</h1><div id="hold"></div><div id="first"></div><div id="nextact"></div>';
    var fq = y.courses.map(function (c) { return CAT.find(function (k) { return k.id === c[0] && k.final; }); }).filter(Boolean);
    if (fq.length) html += '<div class="next"><span><b>Final practice</b><small>' + fq.map(function (c) { return esc(c.name); }).join(", ") + ' · <span>' + fq.reduce(function (t, c) { return t + c.final; }, 0) + ' questions</span></small></span><a class="btn" href="#final">Open</a></div>';
    html += '<h2>Your year</h2><div class="chips">' + Y.map(function (x) {
      return '<button class="chip" data-year="' + x.n + '" aria-pressed="' + (x.n === y.n) + '">Year ' + x.n + '</button>';
    }).join("") + '</div>';
    if (y.cr) html += '<p class="lead"><span>Year ' + y.n + '</span>: <b>' + (y.cr[0] + y.cr[1]) + ' credit hours</b> · ' + esc(y.sem[0]) + ': ' + y.cr[0] + ' · ' + esc(y.sem[1]) + ': ' + y.cr[1] + '</p>';
    html += '<div class="grid">' + y.courses.map(function (c) {
      var cr = c[3] ? (c[3][0] != null && c[3][1] != null ? c[3][0] + " + " + c[3][1] : (c[3][0] != null ? c[3][0] : c[3][1])) + " credit hours" : "";
      if (cr === "1 credit hours") cr = "1 credit hour";
      var on = live(c[0]), st = style(c[0]), cat = on && CAT.find(function (k) { return k.id === c[0]; });
      var elec = !on && window.NO_BANK && window.NO_BANK[c[0]];
      return (on ? '<a class="course" href="#c/' + c[0] + '/learn">' : (elec ? '<a class="course off" href="#electives">' : '<div class="course off">')) +
        '<span class="mark" style="background:' + (on ? st.c : "#7E888C") + '">' + esc(on ? st.k : c[1].slice(0, 2)) + '</span>' +
        '<span><b>' + esc(c[1]) + '</b><small>' + esc(c[2]) + (cr ? ' · <span>' + cr + '</span>' : '') + (on ? ' · <span>' + (cat.lectures || []).length + ' lectures</span>' : (elec ? ' · <span>See the options</span>' : ' · <span>Being written</span>')) + '</small></span>' +
        (on || elec ? '</a>' : '</div>');
    }).join("") + '</div>';
    html += '<p style="margin-top:18px"><small>Classes and credit hours from the college Courses Study Plan. Whole programme: ' + Y.reduce(function (t, x) { return t + (x.cr ? x.cr[0] + x.cr[1] : 0); }, 0) + ' credit hours. <a href="#about">About Ders, your settings and your saved progress</a></small></p>';
    V.innerHTML = html;
    V.querySelectorAll("[data-year]").forEach(function (b) { b.onclick = function () { S.year = +b.dataset.year; S.yearSet = 1; save(); showHome(); }; });
    if (!used) return firstQuestion(y);
    var na = document.getElementById("nextact"), cur = S.cur && S.cur.ids && S.cur.i < S.cur.ids.length ? S.cur : null;
    if (cur) na.innerHTML = '<div class="next"><span><b>Pick up where you stopped</b><small><span>' + esc(cur.name || "Your set") + '</span> · <span>question ' + (cur.i + 1) + ' of ' + cur.ids.length + '</span></small></span><a class="btn" href="#go">Continue</a></div>';
    var lc = S.last && live(S.last.c) ? S.last.c : null;
    if (lc) course(lc).then(function (C) {
      if (!document.body.contains(na)) return;
      var mineR = C.items.filter(function (it) { return heldRight(it) && it.t !== "case"; }).sort(function (a, b) { return lastAt(b) - lastAt(a); });
      if (away) {     // after a week away: what is still held, said once, and one of them to answer
        var nh = C.items.filter(function (it) { return held(it) >= 1; }).length, hm = mineR.filter(function (it) { return it.t === "mcq"; })[0], hb = document.getElementById("hold");
        if (nh && hb) hb.innerHTML = '<p class="lead">You still hold ' + nh + (nh === 1 ? " question" : " questions") + ' from ' + esc(C.name) + '.</p>';
        if (hm) inlineQ(C, hm, document.getElementById("first"), "");
      }
      var st = stats(C), L = nextLec(C, st), any = C.items.some(comes);
      if (!cur && L) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>' + esc(L.name) + '</b><small>' + esc(C.name) + ' · <span>' + esc(planLine(C, st) || stateWords(st[L.id])) + '</span></small></span><a class="btn" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Start</a></div>');
      if (S.setDay === dayNo()) na.insertAdjacentHTML("beforeend", '<p class="note">Today’s set is complete.</p>');
      else if (any) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>Today’s set</b><small>What you met before, brought back, with a few new ones.</small></span><a class="btn ghost" href="#today">Open</a></div>');
      if (mineR.length) na.insertAdjacentHTML("beforeend", '<div class="next"><span><b>Just one</b><small>One question you have met before.</small></span><a class="btn ghost" href="#one/' + C.id + '/' + encodeURIComponent(mineR[0].id) + '">Open</a></div>');
    }, function () {});
  }
  // pre: a try before anything is taught (Home for a newcomer, before a lecture, a course's first question): a miss is not recorded.
  function inlineQ(C, it, host, after, pre, lead) {
    host.innerHTML = (lead ? '<p class="think">' + esc(lead) + '</p>' : "") + '<p class="egrow"><button class="tbtn egb" type="button" lang="ar-EG" aria-pressed="' + !!S.eg + '">بالمصري</button></p><div class="q tw iq"></div>';
    var fq = host.querySelector(".q"), eb = host.querySelector(".egb");
    eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egLine(C, it, fq, !!fq._done); egAll(); };
    render(C, it, fq, false, function (ok, given) {
      fq._done = true; dict();
      var kept = ok !== null && !(pre && !ok), g = kept ? mark(it.id, ok, given === undefined, C.id) : "";
      if (kept) { S.last = S.last || {c: C.id, t: "learn"}; save(); }
      if (g) fq.insertAdjacentHTML("beforeend", '<p class="grew">' + g + '</p>');
      egLine(C, it, fq, true);
      if (after) fq.insertAdjacentHTML("beforeend", '<div class="actions">' + after + '</div>');
    });
    egLine(C, it, fq, false);
  }
  function firstQuestion(y) {
    var host = document.getElementById("first"); if (!host) return;
    getJSON("data/first.json").then(function (F) {
      var py = y.n - 1, prev = S.yearSet && py >= 1 && F[py] && F[py].length, list = prev ? F[py] : (F[y.n] || []); if (!document.body.contains(host)) return;
      if (!list.length) { host.innerHTML = '<p class="note">The courses of this year are being written. Pick another year below to try a question.</p>'; return; }
      var e = list[Math.floor(Math.random() * list.length)], C = {id: e.c, name: e.cn, lectures: [{id: e.it.lec, name: e.ln}], items: [e.it]};
      inlineQ(C, e.it, host, '<a class="btn" href="#s/' + e.c + '/' + encodeURIComponent(e.it.lec) + '">Ten more from this lecture</a>', true, prev ? "From Year " + py + ", something you have already studied." : "");
    }, function () {});
  }
  // With an exam date the course says what today holds, recomputed each time, never "behind" (retention 5, 6).
  function planLine(C, st) {
    var d = S.exam[C.id]; if (!d) return "";
    var left = dateNo(d) - dayNo(); if (left < 0) { S.past[C.id] = d; delete S.exam[C.id]; save(); return ""; }
    var todo = C.lectures.filter(function (L) { return st[L.id].n && !st[L.id].done; }).length;
    if (!todo) return "Exam on " + niceDate(d) + ". Every lecture opened: now the returns, the rest of each lecture, and a mock.";
    var per = left <= 0 ? todo : todo / left;
    return "Exam on " + niceDate(d) + (left === 0 ? ", today" : left === 1 ? ", tomorrow" : "") + ". " + todo + (todo === 1 ? " lecture" : " lectures") + " to open: " +
      (per <= 0.5 ? "one every " + Math.max(2, Math.floor(1 / per)) + " days" : per <= 1 ? "one a day" : "about " + Math.ceil(per) + " a day") + ", at your pace.";
  }

  // ------------------------------------------------------------- sets
  // A sitting is a named set with an end (loops 4). It opens on something already held, then the lecture's own
  // pieces in their fixed order, then one case as the high point (loops 7; fun 1). Returns are capped (retention 6).
  function setFor(C, L) {
    var mine = C.items.filter(function (it) { return it.lec === L.id; }), waiting = C.items.filter(comes);
    // What is waiting in the course decides how much is new: more than 60, 8 returns and 2 new; more than 30, 7 and 3; else 3 and the rest new.
    var nb = waiting.length > 60 ? 8 : waiting.length > 30 ? 7 : 3;
    var back = shuffle(waiting).sort(function (a, b) { return held(b) - held(a); }).slice(0, nb);
    var nn = waiting.length > 60 ? 2 : waiting.length > 30 ? 3 : 10 - back.length;
    var news = mine.filter(function (it) { return !S.r[it.id] && it.t !== "case" && back.indexOf(it) < 0; });
    var pk = S.peek && S.peek.c === C.id && S.peek.lec === L.id ? news.filter(function (it) { return it.id === S.peek.id; })[0] : null;
    if (pk) news = [pk].concat(news.filter(function (it) { return it !== pk; }));
    var fresh = news.slice(0, nn), less = waiting.length > 30 && news.length > fresh.length;
    if (fresh.length + back.length < 10) fresh = fresh.concat(shuffle(mine.filter(function (it) { return S.r[it.id] && it.t !== "case" && back.indexOf(it) < 0 && fresh.indexOf(it) < 0; })).slice(0, 10 - back.length - fresh.length));
    var met = mine.filter(function (it) { return S.r[it.id]; }).length, cs = met >= 5 ? mine.filter(function (it) { return it.t === "case" && !S.r[it.id]; })[0] : null;
    var cap = back.length + fresh.length, list = trimTo(openFirst(C.items, back.concat(fresh), mine), cap).concat(cs ? [cs] : []);
    var n = list.filter(function (it) { return !S.r[it.id] && it.t !== "case"; }).length, nback = list.filter(comes).length;
    var say = [n ? n + " new" : "", nback ? nback + " coming back" : "", cs ? "then one case" : ""].filter(Boolean).join(", ");
    return {items: list, name: L.name, say: say + (less && n ? ". That is enough new for today." : "")};
  }
  function openSet(cid, lec) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      var L = C.lectures.find(function (l) { return l.id === lec; }) || nextLec(C) || C.lectures[0], set = setFor(C, L);
      S.last = {c: cid, t: "practise"}; S.seen[cid] = 1; save(); dict();
      if (!set.items.length) { location.hash = "#c/" + cid + "/learn/" + encodeURIComponent(L.id); return; }
      sit(C, set.items, {name: set.name, say: set.say, lec: L.id, back: function () { location.hash = "#c/" + cid + "/learn"; }});
    }).catch(function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">Home</a></p>'; });
  }
  // Five questions for a friend: nothing is saved to the record, nobody is ranked (retention 10; fun 8).
  // A friend's link is a set like any other on the phone that opens it: the answers are kept (fourth pass); handing over on one phone stays a guest.
  function friendSet(cid, ids) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      var want = ids.split(","), items = C.items.filter(function (it) { return want.indexOf(it.id) >= 0; });
      if (!items.length) { location.hash = "#c/" + cid + "/learn"; return; }
      S.seen[cid] = 1; save(); dict();
      sit(C, items, {name: "Five questions from a friend", say: C.name, link: 1, back: function () { location.hash = "#c/" + cid + "/learn"; }});
    }, function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">Home</a></p>'; });
  }
  // Just one: a sitting of one held piece. Its answer is marked like any other, but it never takes the place of an unfinished set.
  function showOne(cid, id) {
    if (!live(cid)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">Opening…</p>';
    course(cid).then(function (C) {
      var it = C.items.filter(function (x) { return x.id === id; })[0];
      if (!it) { location.hash = "#home"; return; }
      S.last = {c: cid, t: "practise"}; save(); dict();
      sit(C, [it], {name: "Just one", say: C.name, nosave: 1, back: function () { location.hash = "#home"; }});     // never over an unfinished set
    }, function () { location.hash = "#home"; });
  }
  function resume() {
    var c = S.cur; if (!c || !c.ids) { location.hash = "#home"; return; }
    var cs = c.cs || [c.c];
    Promise.all(cs.filter(function (x, k) { return cs.indexOf(x) === k; }).map(function (id) { return course(id); })).then(function (list) {
      var by = {}; list.forEach(function (C) { C.items.forEach(function (it) { by[it.id] = [it, C]; }); });
      var mixed = list.length > 1 || !!c.today;
      var items = c.ids.map(function (id) { var p = by[id]; if (!p) return null; if (!mixed) return p[0]; var o = {}; for (var k in p[0]) o[k] = p[0][k]; o._c = p[1]; o.lec = p[1].id + "/" + p[0].lec; return o; }).filter(Boolean);
      if (!items.length) { S.cur = null; save(); location.hash = "#home"; return; }     // nothing of it can be found: the card goes
      if (items.length === c.ids.length) (c.rp || []).forEach(function (k) { if (items[k]) items[k] = twin(items[k]); });
      var C = mixed ? multi(list) : list[0];
      sit(C, items, {name: c.name, say: c.say, lec: c.lec, exam: c.exam, fin: c.fin, today: c.today, link: c.link, sk: c.sk, bf: c.bf, i: Math.min(c.i, items.length), log: (c.log || []).map(function (x) { var p = by[x[0]]; if (!p) return null; var q = items.find(function (it) { return it.id === x[0] && !it._again === !x[4]; }) || items.find(function (it) { return it.id === x[0]; }) || p[0]; if (x[3]) { q._shown = x[3][0]; q._ask = x[3][1]; q._ans = x[3][2]; } return [q, x[1], x[2]]; }).filter(Boolean),
        back: function () { location.hash = mixed ? "#home" : "#c/" + list[0].id + (c.fin ? "/practise/~final" : c.exam ? "/exam" : "/learn"); }});
    }, function () { location.hash = "#home"; });
  }
  function twin(it) { var o = {}; for (var k in it) o[k] = it[k]; o._again = 1; return o; }   // a missed piece asked once more in the same sitting
  function multi(list) {
    var lects = [], mix = [];
    list.forEach(function (C) {
      C.lectures.forEach(function (L) { lects.push({id: C.id + "/" + L.id, name: C.name + " · " + L.name}); });
      C.items.forEach(function (it) { var c = {}; for (var k in it) c[k] = it[k]; c.lec = C.id + "/" + it.lec; c._c = C; mix.push(c); });
    });
    return {id: "today", name: "Today’s set", lectures: lects, items: mix, ar: {}, _multi: 1};
  }
  // Today's set: what is due comes back across courses, most firmly held first, with a few new ones and an end.
  function showToday() {
    V.innerHTML = '<p class="empty">Gathering today’s set…</p>';
    var yc = S.seenAll ? ((window.YEARS.find(function (x) { return x.n === S.year; }) || {courses: []}).courses || []).map(function (c) { return c[0]; }) : [];
    var want = CAT.filter(function (c) { return S.seen[c.id] || (S.seenAll && (yc.indexOf(c.id) >= 0 || (S.last && S.last.c === c.id))); }).map(function (c) { return c.id; });
    if (!want.length && S.last && live(S.last.c)) want = [S.last.c];
    if (!want.length) { var yy = (window.YEARS.find(function (x) { return x.n === S.year; }) || {courses: []}).courses.filter(function (c) { return live(c[0]); })[0]; want = [yy ? yy[0] : CAT[0].id]; }
    Promise.all(want.map(function (id) { return course(id).then(function (c) { return c; }, function () { return null; }); })).then(function (list) {
      list = list.filter(Boolean);
      if (S.seenAll) { list.forEach(function (C) { if (C.items.some(function (it) { return S.r[it.id]; })) S.seen[C.id] = 1; }); delete S.seenAll; save(); list = list.filter(function (C) { return S.seen[C.id] || want.length === 1; }); }
      var W = multi(list), mix = W.items;
      var back = shuffle(mix.filter(comes)).sort(function (a, b) { return held(b) - held(a); }).slice(0, 12);
      var seenL = {}; mix.forEach(function (it) { if (S.r[it.id]) seenL[it.lec] = 1; });
      var fresh = shuffle(mix.filter(function (it) { return !S.r[it.id] && seenL[it.lec] && it.t !== "case"; })).slice(0, back.length >= 8 ? 2 : back.length ? 5 : 10);   // many returns, fewer new ones
      var pick = back.concat(fresh);
      if (!pick.length) pick = shuffle(mix.filter(function (it) { return !S.r[it.id] && it.t !== "case"; })).slice(0, 10);
      pick = trimTo(openFirst(mix, pick, pick), pick.length);
      sit(W, pick, {name: "Today’s set", say: back.length ? "First what you hold, then a few new ones" : "A few new ones from the lectures you opened", today: 1, back: function () { location.hash = "#home"; }});
    });
  }

  // ------------------------------------------------------------------- course
  // The four places stay where they were (ui 3; retention 7). Inside each, the next act is one (retention 5).
  var TABS = [["learn", "Learn"], ["practise", "Practise"], ["exam", "Exam"], ["mistakes", "My mistakes"]];
  function showCourse(id, tab, arg) {
    if (!live(id)) { location.hash = "#home"; return; }
    V.innerHTML = '<p class="empty">' + esc((CAT.find(function (c) { return c.id === id; }) || {}).name || "") + '</p>';
    course(id).then(function (C) {
      S.last = {c: id, t: tab}; S.seen[id] = 1; save(); dict();
      var st = style(id); document.documentElement.style.setProperty("--acc", st.c); var xp = xpCourse(C); save();
      V.innerHTML = '<a href="#home" class="pill">All courses</a><div class="banner" style="margin-top:10px"><h1>' + esc(C.name) +
        '</h1><p>' + C.lectures.length + ' lectures and practical sections</p>' + xpBar(xp.p) + '<p class="xpl"><b>' + profWord(xp.p) + '</b> · ' + xp.p + '% proficiency · ' + num(xp.xp) + ' XP</p></div><nav class="tabs">' +
        TABS.map(function (t) { return '<a class="tab" href="#c/' + id + '/' + t[0] + '" aria-selected="' + (t[0] === tab) + '">' + t[1] + '</a>'; }).join("") +
        '</nav><section id="pane"></section>';
      var P = document.getElementById("pane");
      ({learn: learnTab, practise: practiseTab, exam: examTab, mistakes: mistakesTab}[tab] || learnTab)(C, P, arg);
    }).catch(function () { V.innerHTML = '<p class="empty">This course did not load. Check your connection and reload.</p><p><a class="pill" href="#home">All courses</a></p>'; });
  }
  // A date typed when pieces are already set: what would come back on or after the exam day, or has graduated, comes back
  // on its eve, and a graduated piece steps down one box so it returns again after the exam (fifth pass, S2).
  function clampTo(C, v) {
    var ex = dateNo(v), t = dayNo(); if (!(ex > t)) return;
    C.items.forEach(function (it) { var s = S.sch[it.id]; if (s && (s[1] >= ex || (!s[1] && s[0] >= GAPS.length))) { s[1] = Math.max(t + 1, ex - 1); s[0] = Math.min(s[0], GAPS.length - 1); } });
  }
  function examAsk(C, host, after) {
    var d = S.exam[C.id];
    host.innerHTML = '<div class="note"><b>' + (d ? "Your exam: " + niceDate(d) : "When is your " + esc(C.name) + " exam?") + '</b><div class="field"><input type="date" id="exd" value="' + esc(d || "") + '" aria-label="Exam date"><button class="tbtn" id="exs">Save</button>' + (d ? '<button class="tbtn" id="exc">Clear</button>' : "") + '</div><small>Ders then says what today holds. It is kept on this phone only.</small></div>';
    host.querySelector("#exs").onclick = function () { var v = host.querySelector("#exd").value; if (!v) return; S.exam[C.id] = v; S.asked[C.id] = 1; clampTo(C, v); save(); if (after) after(); else route(); };
    if (d) host.querySelector("#exc").onclick = function () { delete S.exam[C.id]; save(); if (after) after(); else route(); };
  }
  function learnTab(C, P, lec) {
    var st = stats(C), hasSum = C.lectures.some(function (l) { return l.sum; });
    var sub = hasSum ? '<nav class="tabs sub"><a class="tab" href="#c/' + C.id + '/learn" aria-selected="' + (lec !== "~sum") + '">Lectures</a><a class="tab" href="#c/' + C.id + '/learn/~sum" aria-selected="' + (lec === "~sum") + '">Final summary</a></nav>' : "";
    if (lec === "~sum" && hasSum) return summary(C, P, sub);
    if (lec && lec !== "~sum") return lecture(C, P, lec, st);
    var N = nextLec(C, st), plan = planLine(C, st), k = 0, groups = [["theory", "Lectures"], ["practical", "Practical"]];
    var newc = !C.items.some(function (it) { return S.r[it.id]; }), op1 = newc && N ? C.items.filter(function (it) { return it.lec === N.id && it.t === "mcq" && it.ex; })[0] : null;
    var hard = S.past[C.id] ? C.items.filter(function (it) { return S.r[it.id] && S.r[it.id][1] >= 2; }) : [];
    P.innerHTML = sub + (op1 ? '<h2>Start with one question</h2><div id="cfirst"></div>' : "") +
      (hard.length ? '<div class="next"><span><b>What you found hard</b><small>The ones you missed more than once, a few at a time.</small></span><button class="btn ghost" id="hard">Open</button></div>' : "") +
      (plan ? '<p class="note">' + esc(plan) + ' <a href="#" id="chg">Change the date</a></p>' : "") + '<div id="exa"></div>' +
      (N ? '<div class="next"><span><b>' + esc(N.name) + '</b><small>' + stateWords(st[N.id]) + '</small></span><a class="btn" href="#s/' + C.id + '/' + encodeURIComponent(N.id) + '">' + (st[N.id].met ? "Continue" : "Start") + '</a></div>' : "") +
      groups.map(function (g) {
        var ls = C.lectures.filter(function (l) { return l.kind === g[0]; });
        return ls.length ? '<h2>' + g[1] + '</h2><div class="list">' + ls.map(function (L, j) {
          return '<a class="row' + (N && N.id === L.id ? " here" : "") + '" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '"><span class="tn' + (g[0] === "practical" ? " lo" : "") + (stateWords(st[L.id]) === "Held" ? " held" : "") + '" aria-hidden="true">' + (j + 1) + '</span><span><b>' + esc(L.name) + '</b><br><small>' + g[1].replace(/s$/, "") + ' ' + (j + 1) + ' of ' + ls.length + ' · ' + stateWords(st[L.id]) + '</small></span><span class="pill">' + (L.learn ? "Read" : "Practise") + '</span></a>';
        }).join("") + '</div>' : "";
      }).join("") + (plan ? "" : '<p style="margin-top:18px"><a href="#" id="chg">Set your exam date</a></p>');
    var chg = P.querySelector("#chg"); if (chg) chg.onclick = function (e) { e.preventDefault(); examAsk(C, P.querySelector("#exa")); };
    if (op1) inlineQ(C, op1, P.querySelector("#cfirst"), "", true);
    var hd = P.querySelector("#hard"); if (hd) hd.onclick = function () { sit(C, shuffle(hard).slice(0, 10), {name: "What you found hard", say: C.name, back: function () { goTo("#c/" + C.id + "/learn"); }}); };
  }
  // Final summary: every lecture's short revision block on one page, in lecture order. A block is filled when it
  // comes near the screen, so a long course does not fetch all its pictures at once.
  function summary(C, P, sub) {
    var ls = C.lectures.filter(function (l) { return l.kind === "theory"; }).concat(C.lectures.filter(function (l) { return l.kind !== "theory"; }));
    var anyAr = ls.some(function (l) { return l.sum_ar; }), ar = false;
    P.innerHTML = sub + '<p class="note">The whole course on one page: what matters most from every lecture, with its pictures and exam traps. For the night before the final.</p>' +
      (/Written from the official course outline/.test(ls[0].learn || "") ? '<p class="note">This course was written from the official course outline and standard textbooks, not from lecture slides. Where your lecture differs, follow your lecture.</p>' : "") +
      (anyAr ? '<p><button class="tbtn" id="sar" lang="ar-EG" dir="rtl" aria-pressed="false">اقرا الدرس بالمصري</button></p>' : "") +
      '<details class="own"><summary>Jump to a lecture</summary><ol class="sumtoc">' + ls.map(function (L, i) { return '<li><a href="#" data-j="' + i + '">' + esc(L.name) + '</a></li>'; }).join("") + '</ol></details>' +
      '<p class="hint">Touch any English word for its meaning and to hear it.</p><div id="sums">' + ls.map(function (L, i) {
        return '<section class="sumsec" data-i="' + i + '">' + (L.kind === "practical" ? '<p class="setname">Practical</p>' : "") + '<h2>' + esc(L.name) + '</h2><div class="learn tw sumbody"></div>' +
          '<p class="sumgo"><a class="pill" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '">Open the full lecture</a>' + (L.n ? ' <a class="pill" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Practise it</a>' : "") + '</p></section>';
      }).join("") + '</div><div class="dock"><a class="btn wide" href="#c/' + C.id + '/practise">Practise the whole course</a></div>';
    var secs = [].slice.call(P.querySelectorAll(".sumsec"));
    function fill(sec, force) {
      if (sec._ar === ar && !force) return; sec._ar = ar;
      var L = ls[+sec.getAttribute("data-i")], box = sec.querySelector(".sumbody"), useAr = ar && L.sum_ar;
      box.innerHTML = '<article>' + (useAr ? L.sum_ar : L.sum || '<p class="empty">The summary of this lecture is being written.</p>') + '</article>';
      if (useAr) { box.setAttribute("dir", "rtl"); box.setAttribute("lang", "ar-EG"); box.classList.add("ar"); } else { box.removeAttribute("dir"); box.removeAttribute("lang"); box.classList.remove("ar"); }
    }
    var io = null, seen = [];
    if (window.IntersectionObserver) {
      io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { seen[+e.target.getAttribute("data-i")] = 1; fill(e.target); } }); }, {rootMargin: "700px 0px"});
      secs.forEach(function (x) { io.observe(x); });
    } else secs.forEach(function (x, i) { seen[i] = 1; fill(x); });
    [].forEach.call(P.querySelectorAll("[data-j]"), function (a) {
      a.onclick = function (e) { e.preventDefault(); var x = secs[+a.getAttribute("data-j")]; seen[+a.getAttribute("data-j")] = 1; fill(x); a.closest("details").open = false; x.scrollIntoView({block: "start"}); };
    });
    var sb = P.querySelector("#sar");
    if (sb) {
      sb.onclick = function () {
        ar = !ar; sb.setAttribute("aria-pressed", ar ? "true" : "false"); sb.textContent = ar ? "Back to English" : "اقرا الدرس بالمصري";
        if (ar) { sb.removeAttribute("lang"); sb.removeAttribute("dir"); } else { sb.setAttribute("lang", "ar-EG"); sb.setAttribute("dir", "rtl"); }
        secs.forEach(function (x, i) { if (seen[i]) fill(x); });
        S.arLearn = ar; save();
      };
      if (S.arLearn) sb.onclick();
    }
  }
  function goTo(h) { if (location.hash === h) route(); else location.hash = h; }
  // A lecture opens on one of its own questions, then the notes, then one action (retention 1; fun 7; design 8).
  function lecture(C, P, lec, st) {
    var L = C.lectures.find(function (l) { return l.id === lec; });
    if (!L) { location.hash = "#c/" + C.id + "/learn"; return; }
    var same = C.lectures.filter(function (l) { return l.kind === L.kind; }), full = !!L.learn_ar, short = !full && C.ar && C.ar[L.id];
    var en = L.learn || '<p class="empty" data-eg="الشرح المفصّل للمحاضرة دي لسه بيتكتب. اتمرّن عليها دلوقتي: كل إجابة معاها السبب.">The explained notes for this lecture are being written. Practise it now: every answer comes with its reason.</p>';
    var opener = C.items.filter(function (it) { return it.lec === L.id && it.t === "mcq" && it.ex && !S.r[it.id]; })[0];
    P.innerHTML = '<a class="pill" href="#c/' + C.id + '/learn">All lectures</a><p class="setname" style="margin-top:12px">' + (L.kind === "practical" ? "Practical " : "Lecture ") + (same.indexOf(L) + 1) + ' of ' + same.length + ' · ' + stateWords(st[L.id]) + '</p><div class="lhead"><span class="tn' + (L.kind === "practical" ? " lo" : "") + '" aria-hidden="true">' + (same.indexOf(L) + 1) + '</span><h1>' + esc(L.name) + '</h1></div>' +
      (opener ? '<h2>Before you read: can you answer this?</h2><div id="first"></div>' : "") + '<div id="lwords"></div>' +
      '<h2>The notes</h2>' + (full ? '<p><button class="tbtn" id="lar" lang="ar-EG" dir="rtl" aria-pressed="false">اقرا الدرس بالمصري</button></p>' : short ? '<details class="own"><summary lang="ar-EG" dir="rtl">الدرس ده بالمصري في سطرين</summary><div class="arl" dir="rtl" lang="ar-EG">' + C.ar[L.id] + '</div></details>' : "") +
      '<p class="hint">Touch any English word for its meaning and to hear it.</p><div class="learn tw" id="lrn">' + en + '</div>' +
      (st[L.id].n ? '<div class="dock"><a class="btn wide" href="#s/' + C.id + '/' + encodeURIComponent(L.id) + '">Practise this lecture</a></div>' : "");
    if (opener) inlineQ(C, opener, document.getElementById("first"), "", true);
    var lw = P.querySelector("#lwords");
    dict().then(function () {       // up to twelve terms of this lecture, each with its meaning and Ava's voice
      if (!lw || !document.body.contains(lw)) return;
      var ws = termWords(C, [L.id]).ws.slice(0, 12); if (!ws.length) return;
      lw.innerHTML = '<details class="own lw"><summary>Words of this lecture</summary><ul class="gloss words">' + ws.map(function (w) {
        return '<li><button class="say" type="button" data-w="' + esc(w) + '">Listen</button><bdi dir="ltr" lang="en">' + esc(w) + '</bdi><span dir="rtl" lang="ar-EG">' + esc(DICT[w]) + '</span></li>'; }).join("") + '</ul></details>';
    });
    var lb = P.querySelector("#lar"), box = P.querySelector("#lrn");
    if (lb) {
      lb.onclick = function () {
        var ar = lb.getAttribute("aria-pressed") !== "true"; lb.setAttribute("aria-pressed", ar ? "true" : "false");
        lb.textContent = ar ? "Back to English" : "اقرا الدرس بالمصري";
        if (ar) { lb.removeAttribute("lang"); lb.removeAttribute("dir"); } else { lb.setAttribute("lang", "ar-EG"); lb.setAttribute("dir", "rtl"); }
        box.innerHTML = ar ? L.learn_ar : en;
        if (ar) { box.setAttribute("dir", "rtl"); box.setAttribute("lang", "ar-EG"); box.classList.add("ar"); } else { box.removeAttribute("dir"); box.removeAttribute("lang"); box.classList.remove("ar"); }
        S.arLearn = ar; save();
      };
      if (S.arLearn) lb.onclick();
    }
  }

  // ----------------------------------------------------------------- practise
  var TYPES = [["all", "Everything"], ["mcq", "Multiple choice"], ["tf", "True or false"], ["tf1", "True or false (exam style)"], ["blank", "Fill the blank"], ["pic", "Pictures"], ["recall", "Write it out"], ["card", "Cards"], ["case", "Cases"], ["term", "Terms: type the English"]];
  function bag(p, n) {     // every piece gets its turn before any repeats (loops 6)
    var a = shuffle(p.filter(comes)).slice(0, 4);
    var b = shuffle(p.filter(function (x) { return !S.r[x.id] && a.indexOf(x) < 0; })), c = shuffle(p.filter(function (x) { return S.r[x.id] && a.indexOf(x) < 0; }));
    return a.concat(b, c).slice(0, n);
  }
  function practiseTab(C, P, lec) {
    var sub = C.final ? '<nav class="tabs sub"><a class="tab" href="#c/' + C.id + '/practise" aria-selected="' + (lec !== "~final") + '">By lecture</a><a class="tab" href="#c/' + C.id + '/practise/~final" aria-selected="' + (lec === "~final") + '">Final practice</a></nav>' : "";
    if (lec === "~final") return C.final ? finalTab(C, P, sub) : goTo("#c/" + C.id + "/practise");
    if (lec) return openSet(C.id, lec);
    var st = stats(C), N = nextLec(C, st), pickL = [], pickT = "all";
    function pool() { return C.items.filter(function (it) { return (!pickL.length || pickL.indexOf(it.lec) >= 0) && (pickT === "all" || it.t === pickT); }); }
    function draw(open) {
      var have = {}; C.items.forEach(function (it) { have[it.t] = 1; }); have.term = 1;
      var n = pickT === "term" ? 10 : pool().length, set = N ? setFor(C, N) : null;
      P.innerHTML = sub + (set ? '<div class="next"><span><b>' + esc(set.name) + '</b><small>' + esc(set.say) + '</small></span><a class="btn" href="#s/' + C.id + '/' + encodeURIComponent(N.id) + '">Start</a></div>' : '<p class="note">Every lecture here has been opened. What you hold keeps coming back in Today’s set, and you can choose any lecture below.</p><div class="next"><span><b>Today’s set</b><small>Brought back, spaced out</small></span><a class="btn" href="#today">Open</a></div>') +
        '<details class="own"' + (open ? " open" : "") + '><summary>Choose a set yourself</summary><h2>Lectures</h2><div class="chips"><button class="chip" data-l="" aria-pressed="' + !pickL.length + '">All</button>' +
        C.lectures.map(function (L) { return '<button class="chip" data-l="' + esc(L.id) + '" aria-pressed="' + (pickL.indexOf(L.id) >= 0) + '">' + esc(L.name) + '</button>'; }).join("") +
        '</div><h2>Question type</h2><div class="chips">' + TYPES.filter(function (t) { return t[0] === "all" || have[t[0]]; }).map(function (t) {
          return '<button class="chip" data-t="' + t[0] + '" aria-pressed="' + (pickT === t[0]) + '">' + t[1] + '</button>';
        }).join("") + '</div><div class="actions"><button class="btn ghost wide" id="go"' + (n ? "" : " disabled") + '>Start ' + Math.min(10, n) + (Math.min(10, n) === 1 ? ' question' : ' questions') + '</button></div></details>';
      P.querySelectorAll("[data-l]").forEach(function (b) { b.onclick = function () { var l = b.dataset.l; if (!l) pickL = []; else { var i = pickL.indexOf(l); if (i >= 0) pickL.splice(i, 1); else pickL.push(l); } draw(true); }; });
      P.querySelectorAll("[data-t]").forEach(function (b) { b.onclick = function () { pickT = b.dataset.t; draw(true); }; });
      P.querySelector("#go").onclick = function () {
        var back = function () { location.hash = "#c/" + C.id + "/practise"; route(); }, nm = (pickL.length === 1 ? lecName(C, pickL[0]) : pickL.length ? pickL.length + " lectures" : "All lectures");
        if (pickT === "term") return dict().then(function () { var T = terms(C, pickL); if (!T.length) { P.querySelector("#go").textContent = "No terms found here yet"; return; } sit(C, T, {name: "Terms · " + nm, say: "Type the English term", back: back, nosave: 1}); });
        sit(C, bag(pool(), 10), {name: nm, say: "Your own set", back: back});
      };
    }
    draw(false);
  }
  // Final practice: the tutor's own question sheets for the final, each in its own order, picked up where it was left.
  // S.fp keeps the last answer to each of these questions (1 right, 0 not yet), apart from the lecture record.
  function sheetItems(C, id) {
    var out = []; C.items.forEach(function (it) { (it.fin || []).forEach(function (t) { t = t.split(":"); if (t[0] === id) out.push([+t[1], it]); }); });
    return out.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; }).filter(function (it, k, a) { return a.indexOf(it) === k; });
  }
  function finalTab(C, P, sub) {
    var all = C.items.filter(function (it) { return it.fin; }), url = "#c/" + C.id + "/practise/~final", back = function () { goTo(url); };
    function met(it) { return S.fp[it.id] !== undefined; }
    function size() { return S.fn === 0 ? 1e4 : S.fn || 20; }
    var paper = all.filter(function (it) { return it.t === "mcq" || it.t === "tf" || it.t === "tf1"; });
    function run(x) {
      var list = sheetItems(C, x.id), left = list.filter(function (it) { return !met(it); });
      if (!left.length) { list.forEach(function (it) { delete S.fp[it.id]; }); save(); left = list; }
      sit(C, left.slice(0, size()), {name: x.name, say: C.name, fin: 1, back: back, more: left.length > size() ? function () { run(x); } : null});
    }
    function mixed() {
      var fresh = shuffle(all.filter(function (it) { return !met(it); })), old = shuffle(all.filter(met));
      sit(C, fresh.concat(old).slice(0, size()), {name: "Mixed practice", say: C.name, fin: 1, back: back, more: fresh.length > size() ? mixed : null});
    }
    function missedOnes() { return all.filter(function (it) { return S.fp[it.id] === 0; }); }
    function draw() {
      var done = all.filter(met).length, right = all.filter(function (it) { return S.fp[it.id] === 1; }).length, ms = missedOnes().length;
      P.innerHTML = sub + '<p class="lead">Review questions for the final, chapter by chapter, with the reason for each answer.</p>' +
        '<div class="card fp"><b>' + done + ' of ' + all.length + ' answered</b><br><small>Right ' + right + '. Not yet ' + ms + '.</small><div class="xpbar"><span style="width:' + Math.round(100 * done / all.length) + '%"></span></div></div>' +
        '<h2>Questions in one go</h2><div class="chips">' + [10, 20, 50, 0].map(function (n) { return '<button class="chip" data-n="' + n + '" aria-pressed="' + ((S.fn === undefined ? 20 : S.fn) === n) + '">' + (n || "All") + '</button>'; }).join("") + '</div>' +
        '<div class="list fpl"><button class="row" data-x="mix"><span><b>Mixed practice</b><br><small>All the sheets shuffled, new questions first</small></span><span class="pill">Start</span></button>' +
        (ms ? '<button class="row" data-x="miss"><span><b>The ones you missed</b><br><small>' + ms + (ms === 1 ? ' question' : ' questions') + ' to get right</small></span><span class="pill">Start</span></button>' : "") +
        (paper.length >= 20 ? '<button class="row" data-x="paper"><span><b>Final paper</b><br><small>' + Math.min(40, paper.length) + ' questions, no help, marked at the end</small></span><span class="pill">Start</span></button>' : "") + '</div>' +
        '<h2>Sheet by sheet</h2><div class="list">' + C.final.map(function (x) {
          var l = sheetItems(C, x.id), d = l.filter(met).length;
          return '<button class="row" data-s="' + esc(x.id) + '"><span><b>' + esc(x.name) + '</b><br><small><span>' + esc(x.say) + '</span> · <span>' + d + ' of ' + l.length + '</span></small></span><span class="pill">' + (!d ? "Start" : d < l.length ? "Continue" : "Start again") + '</span></button>';
        }).join("") + '</div>';
      P.querySelectorAll("[data-n]").forEach(function (b) { b.onclick = function () { S.fn = +b.dataset.n; save(); draw(); uiFill(); }; });
      P.querySelectorAll("[data-s]").forEach(function (b) { b.onclick = function () { run(C.final.filter(function (x) { return x.id === b.dataset.s; })[0]); }; });
      P.querySelector('[data-x="mix"]').onclick = mixed;
      var m = P.querySelector('[data-x="miss"]'); if (m) m.onclick = function () { sit(C, shuffle(missedOnes()).slice(0, size()), {name: "The ones you missed", say: C.name, fin: 1, back: back}); };
      var pp = P.querySelector('[data-x="paper"]'); if (pp) pp.onclick = function () { sit(C, shuffle(paper).slice(0, 40), {name: "Final paper", say: C.name, exam: 1, fin: 1, back: back}); };
    }
    draw();
  }
  // Every course that has final sheets, on one page, the student's own year first.
  function showFinals() {
    var rows = window.YEARS.map(function (y) {
      var cs = y.courses.map(function (c) { return CAT.find(function (k) { return k.id === c[0] && k.final; }); }).filter(Boolean);
      return cs.length ? [y.n, '<h2>Year ' + y.n + '</h2><div class="list">' + cs.map(function (c) {
        return '<a class="row" href="#c/' + c.id + '/practise/~final"><span class="mark" style="background:' + style(c.id).c + '">' + esc(style(c.id).k) + '</span><span style="flex:1"><b>' + esc(c.name) + '</b><br><small>' + c.final + ' questions</small></span><span class="pill">Open</span></a>'; }).join("") + '</div>'] : null;
    }).filter(Boolean).sort(function (a, b) { return (b[0] === S.year) - (a[0] === S.year); });
    V.innerHTML = '<a href="#home" class="pill">Home</a><h1>Final practice</h1><p class="lead">Review questions for the final, chapter by chapter, with the reason for each answer.</p>' + rows.map(function (r) { return r[1]; }).join("");
  }
  // Terms: the Egyptian meaning is shown, the English term is typed. Recall is the tested part (Gates 1917); the direction is ours.
  function terms(C, lecs) {
    var T = termWords(C, lecs);
    return bag(T.ws.map(function (w) { return {t: "term", id: "term:" + C.id + ":" + w, w: w, m: DICT[w], lec: T.lecOf[w]}; }), 10);
  }
  function termWords(C, lecs) {
    var count = {}, lecOf = {};
    C.items.forEach(function (it) {
      if (lecs.length && lecs.indexOf(it.lec) < 0) return;
      var src = [];
      if (it.t === "mcq") src.push(it.a); if (it.t === "card") src.push(it.f);
      if (it.t === "blank") { var m, re = /\{\{([^}|]+)/g; while ((m = re.exec(it.text))) src.push(m[1]); }
      src.join(" ").replace(/[A-Za-z][a-z]{4,}/g, function (w) { w = w.toLowerCase(); if (!PLAIN.test(w) && DICT[w] && DICT[w] !== "-" && !/[A-Za-z]/.test(DICT[w])) { count[w] = (count[w] || 0) + 1; lecOf[w] = it.lec; } return w; });
    });
    var seenM = {}, ws = Object.keys(count).filter(function (w) { return w.length >= 6 && !soundsLike(w, DICT[w]); }).sort(function (a, b) { return count[b] - count[a]; }).filter(function (w) { var m = DICT[w]; if (seenM[m]) return false; seenM[m] = 1; return true; }).slice(0, 40);
    return {ws: ws, lecOf: lecOf};
  }

  // --------------------------------------------------------- the Egyptian line
  // Each question has its own line, written for it, that says what is asked and never the answer (design 4; loops 2).
  // It is a switch the student wears: off costs nothing, on stays on (loops 9). After the answer it adds the words and the note.
  var KIND = {
    mcq: "اختار إجابة واحدة صح. اقرا السؤال كويس، وخد بالك من كلمات زي except و not و most.",
    tf: "الجملة دي صح ولا غلط؟ كلمة واحدة متغيّرة ممكن تخلّيها غلط.",
    tf1: "الجملة دي صح ولا غلط؟ كلمة واحدة متغيّرة ممكن تخلّيها غلط.",
    blank: "اكتب الكلمة الناقصة بالإنجليزي، زي ما هتكتبها في الامتحان.",
    pic: "بُصّ على الصورة كويس، واكتب الإجابة بالإنجليزي.",
    card: "جاوب من دماغك الأول، وبعدين اقلب وشوف الإجابة.",
    recall: "اكتب اللي فاكره من دماغك الأول، وبعدين قارن بالإجابة.",
    "case": "دي حالة. كل خطوة بتبني على اللي قبلها، فجاوب خطوة خطوة.",
    term: "ده معنى الكلمة. اكتب الـ term بالإنجليزي."
  };
  function stemOf(it) {
    return it.t === "mcq" ? it.q : it.t === "tf" ? (it._shown || it.T) : it.t === "tf1" ? it.s : it.t === "blank" ? (it._ask || it.text.replace(/\{\{[^}]+\}\}/, "_____").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) : it.t === "pic" ? (it._ask || it.ask) : it.t === "case" ? it.title + " " + it.story : it.t === "term" ? "" : (it.q || it.f || "");
  }
  function egText(C, it) { var D = it._c || C; if (!D || !D.ar) return ""; var l = String(it.lec).split("/").pop(); return D.ar[it.top] || D.ar[l] || ""; }
  function egLine(C, it, host, done) {
    if (!host) return;
    var a = host.querySelector(".arl"), w = host.querySelector(".arw");
    if (!S.eg || it.t === "term") { if (a) a.remove(); if (w) w.remove(); return; }
    if (!a) { a = document.createElement("div"); a.className = "arl"; a.setAttribute("dir", "rtl"); a.setAttribute("lang", "ar-EG"); var at = host.querySelector("h3"); if (at) at.insertAdjacentElement("afterend", a); else host.appendChild(a); }
    var D = it._c || C;
    Promise.all([arq(D.id), dict()]).then(function (x) {
      if (!document.body.contains(a)) return;
      var a0 = a;
      var own = (it.t === "pic" && it._ask && it._ask !== it.ask) || it.t === "tf" ? "" : x[0][it.id];
      if (it.t === "tf" || (it.t === "pic" && !own)) { a.remove(); a = null; }
      if (a)   // a picture has several questions; the line was written for the first
      a.innerHTML = '<p>' + arSafe(own || KIND[it.t] || "") + '</p>';
      if (own && a) lineClip(D.id, it.lec, it.id).then(function (b) {
        if (!b || !document.body.contains(a) || a.querySelector(".hear")) return;
        var hb = document.createElement("button"); hb.type = "button"; hb.className = "say hear"; hb.textContent = "اسمع"; hb.style.marginTop = "8px"; a.appendChild(hb);
        hb.onclick = function (e) { e.stopPropagation(); try { if (player) player.pause(); player = new Audio("data:audio/mpeg;base64," + b); player.play().catch(function () {}); } catch (er) {} };
      });
      if (!done) return;
      // After the answer: the words of the question and the answer, each with its meaning and Ava's voice, then the lecture note.
      var g = glossList(stemOf(it) + " " + rightOf(it), 6), lec = egText(C, it);
      if (!g.length && !lec) return;
      if (!w) { w = document.createElement("div"); w.className = "arl arw"; w.setAttribute("dir", "rtl"); w.setAttribute("lang", "ar-EG"); var dk = host.querySelector(".dock"); if (dk) host.insertBefore(w, dk); else host.appendChild(w); }
      w.innerHTML = (g.length ? '<p class="egh" style="margin-top:0">كلمات السؤال والإجابة</p><ul class="gloss">' + g.map(function (v) { return '<li><button class="say" type="button" data-w="' + esc(v[0].toLowerCase()) + '">Listen</button><bdi dir="ltr" lang="en">' + esc(v[0]) + '</bdi><span>' + esc(v[1]) + '</span></li>'; }).join("") + '</ul>' : "") +
        (lec ? '<details class="own"><summary>عن المحاضرة</summary>' + lec + '</details>' : "");
    });
  }

  // ---------------------------------------------------------------- a sitting
  // Status, content, control (ui 1c). Every answer is saved as it is given and a closed sitting is picked up where it
  // stopped (roblox 1; loops 4). No clock, no count of misses, nothing sounds or moves that the student did not cause.
  function sit(C, items, o) {
    o = o || {}; var i = o.i || 0, log = o.log || [], miss = 0, easy = null, sk = (o.sk || []).slice(), again = {}, backs = 0;
    items.forEach(function (x) { if (x._again) { again[x.id] = 1; backs++; } });
    var own = !o.exam && !o.guest;                       // practice on her own record: returns inside the sitting, the calm piece, reports
    var before = o.bf !== undefined ? o.bf : (function () { var x = !C._multi && own && o.lec ? stats(C)[o.lec] : null; return x ? {done: x.done, all: x.n > 0 && x.met >= x.n} : null; })();
    function keep() {
      if (o.guest || o.nosave) return;
      S.cur = {c: C.id, cs: items.map(function (it) { return (it._c || C).id; }), ids: items.map(function (it) { return it.id; }), i: i,
        log: log.map(function (x) { return [x[0].id, x[1], x[2], [x[0]._shown, x[0]._ask, x[0]._ans], x[0]._again ? 1 : 0]; }), exam: !!o.exam, fin: o.fin ? 1 : 0, today: !!o.today, name: o.name || "", say: o.say || "", lec: o.lec || "",
        rp: items.map(function (it, k) { return it._again ? k : -1; }).filter(function (k) { return k >= 0; }), sk: sk, bf: before, link: o.link ? 1 : 0}; save();
    }
    function out() { document.body.classList.remove("sitting"); (o.back || function () { location.hash = "#home"; })(); }
    function next() {
      if (!items.length) { V.innerHTML = '<p class="empty">Nothing to ask here yet.</p><p><a class="pill" href="#home">Home</a></p>'; return; }
      if (i >= items.length) return done();
      var it = items[i]; keep(); document.body.classList.add("sitting"); pop.hidden = true;
      it._typed = i >= 2 && !o.exam && !o.guest && it.t === "mcq" && held(it) >= 2 && /^[A-Za-z][A-Za-z -]{3,23}$/.test(it.a) && it.a.trim().split(/\s+/).length <= 2 &&
        !/\b(not|except|least|false|incorrect|example|examples|one of|which of|following|true)\b/i.test(it.q) && !/\b(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|class|type|grade|stage|i{1,3}|iv|v|vi)\b/i.test(it.a);   // the known thing returns, changed (never as the first two)
      var help = !S.helpSeen && own && i === 0;
      if (help) { S.helpSeen = 1; save(); }
      V.innerHTML = '<div class="status"><button class="tbtn" id="sx">Close</button><span class="count">' + (i + 1) + ' of ' + items.length + '</span>' +
        '<button class="tbtn" id="eg" lang="ar-EG" aria-pressed="' + !!S.eg + '">بالمصري</button></div>' +
        '<div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + items.length + '" aria-valuenow="' + i + '"><i style="width:' + Math.round(100 * i / items.length) + '%"></i></div>' +
        (help ? '<p class="hint helpl" data-eg="واقف عند الإنجليزي؟ دوس على «بالمصري» تشوف السؤال ده بالمصري، أو دوس على أي كلمة تشوف معناها.">Stuck on the English? Tap بالمصري for this question in Egyptian, or touch any word for its meaning.</p>' : "") +
        (i === 0 ? '<p class="hint keys">' + (o.exam ? "Keyboard: ↑ ↓ to choose, Enter to answer." : "Keyboard: ↑ ↓ to choose, Enter to check, Enter again for the next.") + '</p>' : "") +
        (i === 0 && o.name ? '<p class="setname"><b>' + esc(o.name) + '</b>' + (o.say ? ' · <span>' + esc(o.say) + '</span>' : "") + '</p>' : "") + '<div class="q' + (o.exam ? "" : " tw") + '" id="card"></div>';
      var card = document.getElementById("card"), eb = V.querySelector("#eg"), born = Date.now(), tops = [], fired = false;
      V.querySelector("#sx").onclick = out;
      if (eb) eb.onclick = function () { S.eg = S.eg ? 0 : 1; save(); eb.setAttribute("aria-pressed", !!S.eg); egLine(C, it, card, !!card._done); egAll(); };
      if (easy === it) { tops.push("Hard ones. Here is one you know."); easy = null; }
      if (own && S.peek && S.peek.id === it.id) { tops.push("You saw this one last time."); delete S.peek; save(); }
      render(C, it, card, !!o.exam, function (ok, given, how) {
        if (o.exam && Date.now() - born < 350) return;          // a second tap meant for the last question
        if (o.exam && how === "skip" && sk.indexOf(it.id) < 0) { sk.push(it.id); items.push(items.splice(i, 1)[0]); return next(); }   // first Skip: to the end of the paper, once
        if (fired) return; fired = true;                       // one answer per card, whatever is tapped
        if (it.fin && ok !== null && !o.guest && !it._again) S.fp[it.id] = ok ? 1 : 0;      // where she stands on the tutor's final sheets
        var g = ok !== null && !o.guest && !it._again ? mark(it.id, ok, given === undefined, (it._c || C).id) : "";   // its return in the sitting is not marked again: it stays due tomorrow
        log.push([it, ok, given]); i++;
        if (o.exam) return next();
        card._done = true; miss = ok === false ? miss + 1 : 0;
        if (g) card.insertAdjacentHTML("beforeend", '<p class="grew">' + g + '</p>');
        if (ok === false && !o.guest && S.r[it.id] && S.r[it.id][1] >= 3) card.insertAdjacentHTML("beforeend", '<p class="think">Here it is. It will come back to you.</p>');
        if (ok === false && own && it.t !== "case" && !it._again && !again[it.id] && backs < 3) { again[it.id] = 1; backs++; items.splice(Math.min(i + 2, items.length), 0, twin(it)); }   // once more, three places on
        egLine(C, it, card, true);
        if (miss >= 2 && own && !o.fin) {          // after two slips, something already held, and it is said
          var k, mv = null;
          for (k = i; k < items.length; k++) if (held(items[k]) >= 1 && !items[k]._again) { mv = items.splice(k, 1)[0]; break; }
          if (!mv && !o.nosave) mv = shuffle(C.items.filter(function (x) { return held(x) >= 2 && x.t !== "case" && !items.some(function (y) { return y.id === x.id; }); }))[0] || null;
          if (!mv) for (k = i; k < items.length; k++) if (items[k].t === "tf" || items[k].t === "tf1") { mv = items.splice(k, 1)[0]; break; }
          if (mv) { items.splice(i, 0, mv); easy = mv; }
          miss = 0;
        }
        if (own && it.t !== "term") seeUnder(card);
        if (own) card.insertAdjacentHTML("beforeend", '<p class="repl"><button class="linkb rep" type="button">Report a mistake</button></p>');
        keep();
        var a = document.createElement("div"); a.className = "dock";
        a.innerHTML = (o.guest ? "" : '<button class="btn ghost" id="fl" style="flex:0 1 auto">' + (S.flag[it.id] ? "Flagged" : "Flag") + '</button>') + '<button class="btn" id="nx">' + (i < items.length ? "Next" : "Finish") + '</button>';
        card.appendChild(a);
        var fl = a.querySelector("#fl"); if (fl) fl.onclick = function () { if (S.flag[it.id]) delete S.flag[it.id]; else S.flag[it.id] = 1; S.ft = S.ft || {}; S.ft[it.id] = Date.now(); save(); fl.textContent = S.flag[it.id] ? "Flagged" : "Flag"; };
        a.querySelector("#nx").onclick = function () { window.scrollTo(0, 0); next(); };
      });
      if (tops.length) card.insertAdjacentHTML("afterbegin", tops.map(function (t) { return '<p class="think">' + t + '</p>'; }).join(""));
      egLine(C, it, card, false);
    }
    // The end says what was kept, shows every miss with its reason, and names what comes next, already begun (retention 2; ui 5).
    function done() {
      document.body.classList.remove("sitting");
      if (!o.guest && !o.nosave) { S.cur = null; if (o.today) S.setDay = dayNo(); save(); }
      var first = log.filter(function (x) { return !x[0]._again; });      // the score counts each piece's first answer in the sitting
      var marked = first.filter(function (x) { return x[1] !== null; }), right = marked.filter(function (x) { return x[1]; }), notyet = marked.filter(function (x) { return !x[1]; });
      var kept = right.map(function (x) { var w = rightOf(x[0]); return x[0].t === "tf" || x[0].t === "tf1" || x[0].t === "case" || !w || w.length > 70 ? "" : w; }).filter(Boolean).filter(function (w, k, a) { return a.indexOf(w) === k; }).slice(0, 4);
      var byL = {}; marked.forEach(function (x) { var b = byL[x[0].lec] = byL[x[0].lec] || [0, 0]; b[1]++; if (x[1]) b[0]++; });
      var nextUp = "", N = null, same = false, opened = false;
      if (!C._multi && !o.guest && !o.exam && !o.fin) {
        var st = stats(C); N = o.lec && st[o.lec] && !st[o.lec].done && !o.exam ? C.lectures.find(function (l) { return l.id === o.lec; }) : nextLec(C, st); same = !!(N && N.id === o.lec);
        if (before && o.lec && st[o.lec]) { var now = st[o.lec]; opened = (!before.done && now.done) || (!before.all && now.n > 0 && now.met >= now.n); }
        if (N) { var op = C.items.filter(function (it) { return it.lec === N.id && !S.r[it.id] && (it.t === "mcq" || it.t === "tf1"); })[0];
          if (op && !same) { S.peek = {c: C.id, lec: N.id, id: op.id}; save(); }      // this question opens the next set of that lecture
          nextUp = '<h2>Next</h2><div class="card"><b>' + esc(N.name) + '</b><br><small>' + (same ? stateWords(st[N.id]) + ". The rest of this lecture is waiting." : "One of its questions. No need to answer now.") + '</small>' + (op && !same ? '<p class="lead xw">' + esc(stemOf(op)) + '</p>' : "") + '</div>'; }
      }
      var cs = !C._multi && own && o.lec && !log.some(function (x) { return x[0].t === "case"; }) ? C.items.filter(function (it) { return it.lec === o.lec && it.t === "case" && !S.r[it.id]; })[0] : null;
      var five = shuffle(right.map(function (x) { return x[0]; }).filter(function (it) { return it.t !== "term"; })).slice(0, 5);
      var nrec = Object.keys(S.r).length, bku = !o.guest && !NOSAVE && !BADREAD && nrec >= 20 && dayNo() - Math.max(S.savedAt || 0, S.bkAt || 0) >= 30;
      if (bku) { S.bkAt = dayNo(); save(); }
      var rv = function (list) { return list.map(function (x) { return review(C, x[0], x[1], x[2]); }).join(""); };
      var score = o.guest ? "" : '<p class="score">Right ' + right.length + '. Not yet ' + notyet.length + '.</p>';
      var read = "";
      if (o.exam && Object.keys(byL).length > 1) { var miss2 = Object.keys(byL).filter(function (l) { return byL[l][0] < byL[l][1]; });
        if (miss2.length) read = '<h2>What to read again</h2><div class="list">' + miss2.map(function (l) { var b = byL[l]; return '<a class="row" href="#c/' + C.id + '/learn/' + encodeURIComponent(l) + '"><span>' + esc(lecName(C, l)) + '</span><span class="pill">' + b[0] + ' of ' + b[1] + '</span></a>'; }).join("") + '</div>'; }
      var body;
      if (o.guest) body = first.length ? '<p class="lead">Each one below shows the answer and why.</p><h2>Every answer</h2>' + rv(first) : "";
      else if (o.exam) body = score + (notyet.length ? '<p class="lead">Each one below shows the answer and why. They come back on another day until they stay.</p><h2>Not yet</h2>' + rv(notyet) : marked.length ? '<p class="lead">Every one right.</p>' : "") +
        (right.length ? '<details class="own"><summary>The ones you had right</summary>' + rv(right) + '</details>' : "") + read;
      else body = score + (opened ? nextUp : "") + (kept.length ? '<ul class="kept tw">' + kept.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join("") + '</ul>' : "") +
        (notyet.length ? '<p class="lead">Each one below shows the answer and why. They come back on another day until they stay.</p><h2>Not yet</h2>' + rv(notyet) : marked.length ? '<p class="lead">Every one right. They come back, spaced out, until they stay.</p>' : "");
      V.innerHTML = '<h1>' + (o.guest ? "Done." : opened ? esc(lecName(C, o.lec)) + ": opened." : o.today ? "Today’s set is complete." : esc(o.name || "Set") + ": complete.") + '</h1>' +
        (NOSAVE && !o.guest ? '<p class="note">This browser is not keeping your progress. Open Ders in your normal browser window to keep it.</p>' : "") + body + (opened && !o.exam ? "" : nextUp) +
        (bku ? '<div class="next"><span><b>Your progress lives on this phone only. Save a copy.</b></span><button class="btn ghost" id="bku">Save a copy</button></div><p class="lead" id="bkm" role="status"></p>' : "") +
        (!C._multi && !o.guest && !notyet.length && five.length >= 3 ? '<div class="next"><span><b>Quiz a friend</b><small>Five from this set, on this phone' + (FRAMED ? "" : " or by link") + '. Nobody is scored against anybody.</small></span><button class="btn ghost" id="fr">Hand over</button></div>' + (FRAMED ? "" : '<p><button class="tbtn" id="frl">Send them as a link</button> <small id="frm" role="status"></small></p>') : "") +
        (cs ? '<div class="actions"><button class="btn ghost wide" id="mc">One more case</button></div>' : "") +
        (o.more ? '<div class="actions"><button class="btn ghost wide" id="mo">The next questions</button></div>' : "") +
        '<div class="dock"><button class="btn ghost" id="bk">Done</button>' + (o.link ? '<a class="btn" href="#c/' + C.id + '/learn">See this course</a>' : notyet.length ? '<button class="btn" id="ag">Try these again</button>' : N && !o.exam ? '<button class="btn" id="ag">' + (same ? "Continue" : "Start the next") + '</button>' : "") + '</div>';
      V.querySelector("#bk").onclick = out;
      var mo = V.querySelector("#mo"); if (mo) mo.onclick = o.more;
      var ag = V.querySelector("#ag"); if (ag) ag.onclick = function () {
        if (notyet.length) return sit(C, shuffle(notyet.map(function (x) { return x[0]; })), {name: "Once more", say: "The ones not yet", back: o.back, guest: o.guest, nosave: o.nosave, lec: o.lec, fin: o.fin, more: o.more});
        if (location.hash === "#s/" + C.id + "/" + encodeURIComponent(N.id)) openSet(C.id, N.id); else location.hash = "#s/" + C.id + "/" + encodeURIComponent(N.id);
      };
      var mc = V.querySelector("#mc"); if (mc) mc.onclick = function () { sit(C, [cs], {name: "One more case", say: lecName(C, cs.lec), back: o.back, lec: o.lec}); };
      var bb = V.querySelector("#bku"); if (bb) bb.onclick = function () { V.querySelector("#bkm").textContent = saveFile(); };
      var fr = V.querySelector("#fr"); if (fr) fr.onclick = function () { sit(C, five, {name: "Your friend answers these five", say: "Nothing is saved", guest: true, back: o.back}); };
      var frl = V.querySelector("#frl"); if (frl) frl.onclick = function () {
        var url = location.href.split("#")[0] + "#q/" + C.id + "/" + five.map(function (it) { return it.id; }).join(","), msg = V.querySelector("#frm");
        if (navigator.share) navigator.share({title: "Ders", text: "Five questions from " + C.name, url: url}).catch(function () {});
        else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { msg.textContent = "Link copied."; }, function () { msg.textContent = url; });
        else msg.textContent = url;
      };
      window.scrollTo(0, 0);
    }
    next();
  }
  function rightOf(it) {
    return it.t === "mcq" ? it.a : it.t === "tf" ? (it._shown && it._shown === it.F ? "False" : "True") : it.t === "tf1" ? (it.v ? "True" : "False") :
      it.t === "blank" ? (it._ans || (it.text.match(/\{\{([^}|]+)/) || ["", ""])[1]).split("|")[0] : it.t === "pic" ? (it._ans || it.names).replace(/^@/, "").split("|")[0] : it.t === "term" ? it.w : it.t === "case" ? it.steps.map(function (s) { return s[1]; }).join("; ") : (it.a || it.b || "");
  }
  // The reason lines of a review card: every reason, explanation, fact and note in its own span (its Egyptian attaches under
  // it), and the labels apart from them (fifth pass, C2).
  function tf1Why(it) { return (it.fix ? enSpan(it.fix) : "") + (it.ex && it.ex !== it.fix ? (it.fix ? " " : "") + enSpan(it.ex) : ""); }      // the corrected statement, then the reason where there is one
  function whyHtml(it, given) {
    if (it.t === "mcq") { var k = it.o.indexOf(given), w = k >= 0 && (it.why || [])[k]; return (w ? '<span class="lbl">Why not “' + esc(given) + '”:</span>' + enSpan(w) : "") + (it.ex ? enSpan(it.ex) : ""); }
    if (it.t === "tf") return '<span class="lbl">The true statement:</span>' + enSpan(it.T);
    if (it.t === "tf1") return tf1Why(it);
    if (it.t === "blank") return esc(it.text.replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) + (it.note ? enSpan(it.note) : "");
    if (it.t === "pic") return (it.facts || []).map(function (f) { return enSpan(f); }).join("");
    return "";
  }
  // The words that differ between two versions of a statement, found from both ends, in bold. Drawn in its own element;
  // data-en lets egFill put the Egyptian of the whole statement under it.
  function diffHtml(from, to) {
    var a = String(from).split(/\s+/), b = String(to).split(/\s+/), p = 0, s = 0;
    while (p < a.length && p < b.length && a[p] === b[p]) p++;
    while (s < a.length - p && s < b.length - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s++;
    var head = b.slice(0, p).join(" "), mid = b.slice(p, b.length - s).join(" "), tail = b.slice(b.length - s).join(" ");
    if (!mid) return esc(to);
    return esc(head) + (head ? " " : "") + '<b class="chg">' + esc(mid) + '</b>' + (tail ? " " : "") + esc(tail);
  }
  function tfVersion(label, from, to) { return '<span class="lbl">' + label + '</span><span class="tfd" data-en="' + esc(to) + '">' + diffHtml(from, to) + '</span>'; }
  function hintAt(el, ans) {   // the first tap of "A hint": the first letter and how many letters
    var a = String(ans).split("|")[0].replace(/^@/, "").trim(), n = (a.match(/[A-Za-z0-9\u0621-\u064A]/g) || []).length, act = el.querySelector(".actions");
    if (act && a) act.insertAdjacentHTML("beforebegin", '<p class="hint hintl">It starts with “' + esc(a.charAt(0)) + '” and has ' + n + (n === 1 ? ' letter.' : ' letters.') + '</p>');
  }
  var HELP = '<div class="help"><button class="linkb hn" type="button">A hint</button><button class="linkb rvl" type="button">Show the answer</button></div>';
  function startsAt(el, ans, before) {   // a hint for an answer that is said, not typed: its first words
    var w = String(ans).replace(/^@/, "").trim().split(/\s+/), n = w.length > 6 ? 3 : w.length > 2 ? 2 : 1;
    before.insertAdjacentHTML("beforebegin", '<p class="hint hintl">It starts: “' + esc(w.slice(0, n).join(" ")) + (w.length > n ? " …" : "") + '”</p>');
  }
  var REP = '<p class="repl"><button class="linkb rep" type="button">Report a mistake</button></p>';
  var SEE = '<p class="repl"><button class="tbtn seel" type="button">See it in the lecture</button></p>';
  var TWO = '<p class="repl two"><button class="linkb seel" type="button">See it in the lecture</button><button class="linkb rep" type="button">Report a mistake</button></p>';      // on a list of cards: one line
  // Under the reason, before "Why not the others".
  function seeUnder(card) { var o = card.querySelector("details.own"), e = card.querySelectorAll(".explain"), l = e[e.length - 1]; if (o) o.insertAdjacentHTML("beforebegin", SEE); else if (l) l.insertAdjacentHTML("afterend", SEE); else card.insertAdjacentHTML("beforeend", SEE); }
  function review(C, it, ok, given) {
    var q = stemOf(it) || (it.t === "term" ? it.m : "");
    var D = it._c || C, l = String(it.lec).split("/").pop(); ITEMS[it.id] = it;
    var top = '<div class="rev tw ' + (ok ? "ok" : "notyet") + '" data-aid="' + esc(it.id) + '" data-cid="' + esc(D.id) + '"><small><span class="rh">' + (ok ? "Right" : "Not yet") + '</span> · ' + esc(lecName(D, l)) + (it.src ? " · " + esc(it.src) : "") + '</small>' +
      (it.img ? '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' : "");     // a picture question is read with its picture (C3)
    if (it.t === "case") return top + '<p class="rq">' + esc(it.title) + '</p><p class="rw">' + esc(it.story) + '</p>' +
      it.steps.map(function (s) { return '<p class="rw">' + esc(s[0]) + '<br><b>' + esc(s[1]) + '</b><br>' + esc(s[3]) + '</p>'; }).join("") + TWO + '</div>';
    var wh = whyHtml(it, given), why = it.t === "tf" && it._shown && it._shown === it.F ? '<p class="rw">' + tfVersion("The true version:", it.F, it.T) + '</p>' : wh ? '<p class="rw">' + wh + '</p>' : "";
    return top + '<p class="rq"' + (it.t === "term" ? ' dir="rtl" lang="ar-EG"' : "") + '>' + esc(q) + '</p>' +
      (given != null && given !== "" && !ok ? '<p class="ra">Your answer: ' + esc(given) + '</p>' : "") +
      '<p class="rr">The answer: <b>' + esc(rightOf(it)) + '</b></p>' + why + TWO + '</div>';
  }
  function meta(C, it) { var D = it._c || C, l = String(it.lec).split("/").pop(); return '<div class="meta"><span>' + esc((C._multi ? D.name + " · " : "") + lecName(D, l)) + '</span><span>' + esc(it.src || "") + '</span></div>'; }
  function explain(title, body) { return body ? '<div class="explain"><b>' + esc(title) + '</b>' + esc(body) + '</div>' : ""; }
  // The lecture behind an answer, laid over the sitting so the way back is the same card, untouched.
  // The place is only ever one the data names: the item's own part (it.top is the id of a chapter of the notes, or the title of
  // one), then, inside that chapter, the slide mark that carries the item's own source. Where the data names none, it says so.
  function slideRef(s) {          // "Lec 1 slide 4–5" -> {p: "lec 1 slide", a: 4, b: 5}
    var m = /^(.*?)(\d+)(?:\s*[-–]\s*(\d+))?$/.exec(String(s || "").replace(/\s+/g, " ").trim()); if (!m) return null;
    return {p: m[1].toLowerCase().replace(/\bslides\b/, "slide").replace(/[\s.,·]+$/, ""), a: +m[2], b: +(m[3] || m[2])};
  }
  function placeOf(D, L, it, box) {
    var arts = [].slice.call(box.querySelectorAll("article")), plain = function (x) { return String(x).replace(/\s+/g, " ").trim().toLowerCase(); };
    var art = it.top ? arts.filter(function (a) { return a.id === "c-" + it.top || a.id === it.top; })[0] : null;
    if (!art && it.top) {
      var tp = (L.topics || []).filter(function (t) { return t[0] === it.top; })[0];
      var same = tp ? arts.filter(function (a) { var t = a.querySelector("h3"); return t && plain(t.textContent) === plain(tp[1]); }) : [];
      if (same.length === 1) art = same[0];
    }
    if (!art) return null;
    var q = slideRef(it.src), at = null;
    if (q) {
      var decks = {}; D.items.forEach(function (x) { if (x.lec === L.id) { var r = slideRef(x.src); if (r) decks[r.p] = 1; } });
      var one = Object.keys(decks).length === 1 && /slide$/.test(q.p);          // a bare "slide 4" in the notes is trusted only when the lecture has one set of slides
      at = [].slice.call(art.querySelectorAll(".sref")).filter(function (x) { var r = slideRef(x.textContent); return r && r.a <= q.a && q.a <= r.b && (r.p === q.p || (one && r.p === "slide")); })[0] || null;
    }
    return {art: art, at: at};
  }
  var LV = null;            // the open lecture view: {el, from, pushed}
  function shutLecture(byBack) {
    if (!LV) return; var v = LV; LV = null; pop.hidden = true;
    if (v.el.parentNode) v.el.parentNode.removeChild(v.el);
    document.body.classList.remove("reading"); document.removeEventListener("keydown", v.key);
    if (v.pushed && !byBack) { try { history.back(); } catch (e) {} }
    if (v.from && document.body.contains(v.from)) { try { v.from.focus({preventScroll: true}); v.from._back = 1; v.from.onblur = function () { this._back = 0; }; } catch (e) {} }
  }
  window.addEventListener("popstate", function () { shutLecture(true); });
  function seeLecture(btn) {
    var host = btn.closest("[data-aid]"), it = host && ITEMS[host.getAttribute("data-aid")]; if (!it || LV) return;
    var cid = host.getAttribute("data-cid"), el = document.createElement("div");
    el.className = "lecv"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "The lecture");
    el.innerHTML = '<div class="lvtop"><div class="lvbar"><button class="tbtn" id="lvb" type="button">' + (host.classList.contains("rev") ? "Back to the list" : "Back to the question") + '</button><button class="tbtn" id="lva" type="button" hidden></button></div><p class="lvn" id="lvn" role="status"><span>Opening…</span></p></div><div class="lvin"><h1 id="lvh"></h1><div class="learn tw" id="lvl"></div></div>';
    LV = {el: el, from: btn, key: function (e) { if (e.key === "Escape" && !document.querySelector(".zoom")) shutLecture(); }};
    document.body.appendChild(el); document.body.classList.add("reading"); pop.hidden = true; document.addEventListener("keydown", LV.key);
    try { history.pushState({lecture: 1}, ""); LV.pushed = 1; } catch (e) {}       // the phone's own back gesture closes the lecture, not the sitting
    el.querySelector("#lvb").onclick = function () { shutLecture(); }; el.querySelector("#lvb").focus({preventScroll: true});
    el.addEventListener("scroll", function () { pop.hidden = true; });
    var say = function (parts, name) { el.querySelector("#lvn").innerHTML = (name ? '<b class="xw">' + esc(name) + '</b><br>' : "") + parts.map(function (p) { return '<span>' + p + '</span>'; }).join(" "); };
    course(cid).then(function (D) {
      if (!LV || LV.el !== el) return;
      var L = D.lectures.filter(function (l) { return l.id === String(it.lec).split("/").pop(); })[0];
      if (!L || !L.learn) { say(["The explained notes for this lecture are being written."]); return; }
      dict(); el.querySelector("#lvh").textContent = L.name;
      var box = el.querySelector("#lvl"), tb = el.querySelector("#lva"), ar = false, moved = false, target = null;
      var go = function () { if (!target || moved) return; el.scrollTop += target.getBoundingClientRect().top - el.querySelector(".lvtop").getBoundingClientRect().bottom - 12; };
      ["touchmove", "wheel", "keydown", "mousedown"].forEach(function (k) { el.addEventListener(k, function () { moved = true; }, {passive: true}); });
      box.addEventListener("load", go, true);          // pictures above the place arrive late and push it down
      var put = function (a) {
        ar = a; box.innerHTML = a ? L.learn_ar : L.learn; fillPics(box); box.classList.toggle("ar", a);
        if (a) { box.setAttribute("dir", "rtl"); box.setAttribute("lang", "ar-EG"); } else { box.removeAttribute("dir"); box.removeAttribute("lang"); }
        tb.hidden = !L.learn_ar; tb.textContent = a ? "Back to English" : "اقرا الدرس بالمصري"; if (a) tb.removeAttribute("lang"); else tb.setAttribute("lang", "ar-EG");
        return placeOf(D, L, it, box);
      };
      var show = function (a) {
        var p = put(a);
        moved = false; target = p ? (p.at && p.at.closest("p,li,h4,tr,figure")) || p.at || p.art : null;
        if (p) { (p.at || p.art).classList.add(p.at ? "lvat" : "lvart"); if (p.at && target !== p.at) target.classList.add("lvat-line"); }
        say([p && p.at ? "The slide is marked below (" + esc(it.src) + ")." : p ? "Your question comes from this part." : "We could not find the exact place, so here is the whole lecture."], L.name);
        if (target) go(); else el.scrollTop = 0;
        return p;
      };
      tb.onclick = function () { show(!ar); };
      if (!(S.arLearn && L.learn_ar && show(true))) show(false);       // Egyptian notes first for a reader of them, when they hold the same place
    }, function () { say(["This course did not load. Check your connection and reload."]); });
  }
  function verdict(ok, ans) { return '<p class="verdict ' + (ok ? "ok" : "notyet") + '">' + (ok ? "Right." : "Not yet. The answer: " + enSpan(ans)) + '</p>'; }
  // A piece of the exam's own words in its own element, so its Egyptian attaches under it and the app's labels around it can change.
  function enSpan(en, shown) { return '<span data-en="' + esc(en) + '">' + esc(shown == null ? en : shown) + '</span>'; }
  function explainH(title, html) { return html ? '<div class="explain"><b>' + esc(title) + '</b>' + html + '</div>' : ""; }
  function lock(el, isRight, picked) { el.querySelectorAll(".opt").forEach(function (x) { x.onclick = null; x.classList.add("done"); x.setAttribute("aria-disabled", "true"); if (isRight(x)) x.classList.add("ok"); else if (x === picked) x.classList.add("notyet"); }); }

  // The stem comes first and the choices wait for one touch, so the answer is brought back before it can be
  // recognised (loops 1; the_best 1). The exam keeps the exam's own form. A firmly held term returns to be typed.
  function render(C, it, el, exam, cb) {
    var h = meta(C, it), V2 = vocabOf(it._c || C);
    ITEMS[it.id] = it; el.setAttribute("data-aid", it.id); el.setAttribute("data-cid", (it._c || C).id);
    if (it.t === "mcq" && it._typed) {
      el.innerHTML = h + '<h3>' + esc(it.q) + '</h3><p class="think">You hold this one. Type the answer in English.</p><input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the answer"><div class="actions"><button class="btn ghost" id="show">Show the choices</button><button class="btn" id="chk">Check</button></div>';
      var mi = el.querySelector("#ans");
      el.querySelector("#show").onclick = function () { it._typed = false; render(C, it, el, exam, cb); var b = el.querySelector("#rv"); if (b) b.click(); };
      var mf = function () {
        if (!mi.value.trim()) return; var ok = judge(mi.value, it.a, V2); mi.disabled = true; el.querySelector(".actions").remove(); var hp0 = el.querySelector(".help"); if (hp0) hp0.remove();
        el.insertAdjacentHTML("beforeend", (ok && norm(mi.value) !== norm(it.a) ? '<p class="verdict ok">Accepted. Spelled: ' + enSpan(it.a) + '</p>' : verdict(ok, it.a)) + explain("Why", it.ex));
        cb(!!ok, mi.value);
      };
      el.querySelector("#chk").onclick = mf; mi.onkeydown = function (e) { if (e.key === "Enter") mf(); };
      el.querySelector(".actions").insertAdjacentHTML("afterend", HELP);
      el.querySelector(".hn").onclick = function () { hintAt(el, it.a); this.remove(); };
      el.querySelector(".rvl").onclick = function () {
        mi.disabled = true; el.querySelector(".actions").remove(); el.querySelector(".help").remove();
        el.insertAdjacentHTML("beforeend", verdict(false, it.a) + explain("Why", it.ex)); cb(false, "");
      };
    } else if (it.t === "mcq") {
      var opts = shuffle([[it.a, 1, ""]].concat(it.o.map(function (o, k) { return [o, 0, (it.why || [])[k] || ""]; })));
      el.innerHTML = h + '<h3>' + esc(it.q) + '</h3><div id="opts"></div>';
      var show = function () {
        var box = el.querySelector("#opts");
        box.innerHTML = opts.map(function (o, k) { return '<button class="opt" data-k="' + k + '">' + esc(o[0]) + '</button>'; }).join("");
        box.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            var pick = opts[+b.dataset.k]; if (exam) return cb(!!pick[1], pick[0]);
            var hp = el.querySelector(".help"); if (hp) hp.remove();
            lock(el, function (x) { return opts[+x.dataset.k][1]; }, b);
            el.querySelectorAll(".opt").forEach(function (x) { var o = opts[+x.dataset.k]; if (!o[1] && o[2] && x === b) x.insertAdjacentHTML("beforeend", '<span class="why">Why not: ' + enSpan(o[2]) + '</span>'); });
            el.insertAdjacentHTML("beforeend", (pick[1] ? '<p class="verdict ok">Right.</p>' : '<p class="verdict notyet">Not yet. The answer: ' + enSpan(it.a) + '</p>') + explain("Why", it.ex) +
              (it.o.some(function (o, k) { return (it.why || [])[k] && o !== pick[0]; }) ? '<details class="own"><summary>Why not the others</summary>' + it.o.map(function (o, k) { return (it.why || [])[k] && o !== pick[0] ? '<p><b>' + esc(o) + '</b><br>' + esc(it.why[k]) + '</p>' : ""; }).join("") + '</details>' : ""));
            cb(!!pick[1], pick[0]);
          };
        });
        if (!exam) {            // help while practising: wrong choices struck out, or the answer shown (counted as not yet)
          box.insertAdjacentHTML("beforeend", HELP);
          box.querySelector(".hn").onclick = function () {
            var wrong = [].filter.call(box.querySelectorAll(".opt"), function (x) { return !opts[+x.dataset.k][1]; });
            shuffle(wrong).slice(0, Math.max(wrong.length - 1, 1)).forEach(function (x) { x.classList.add("out"); x.onclick = null; x.setAttribute("aria-disabled", "true"); });
            this.remove();
          };
          box.querySelector(".rvl").onclick = function () {
            box.querySelector(".help").remove();
            lock(el, function (x) { return opts[+x.dataset.k][1]; }, null);
            el.insertAdjacentHTML("beforeend", verdict(false, it.a) + explain("Why", it.ex) +
              (it.o.some(function (o, k) { return (it.why || [])[k]; }) ? '<details class="own"><summary>Why not the others</summary>' + it.o.map(function (o, k) { return (it.why || [])[k] ? '<p><b>' + esc(o) + '</b><br>' + esc(it.why[k]) + '</p>' : ""; }).join("") + '</details>' : ""));
            cb(false, "");
          };
        }
      };
      if (exam || S.opt.atOnce) show();
      else {
        el.querySelector("#opts").innerHTML = '<p class="think">Answer in your head first.</p><div class="dock"><button class="btn wide" id="rv">Show the choices</button></div>';
        el.querySelector("#rv").onclick = show;
      }
    } else if (it.t === "tf" || it.t === "tf1") {
      var truth = it.t === "tf" ? Math.random() < .5 : it.v; it._truth = truth; it._shown = it.t === "tf" ? (truth ? it.T : it.F) : it.s;
      el.innerHTML = h + '<h3>' + esc(it._shown) + '</h3><div class="twin"><button class="opt" data-v="1">True</button><button class="opt" data-v="0">False</button></div>';
      el.querySelectorAll(".opt").forEach(function (b) {
        b.onclick = function () {
          var ok = (b.dataset.v === "1") === truth, said = b.dataset.v === "1" ? "True" : "False"; if (exam) return cb(ok, said);
          var hp = el.querySelector(".help"); if (hp) hp.remove(); var hl0 = el.querySelector(".hintl"); if (hl0) hl0.remove();
          lock(el, function (x) { return (x.dataset.v === "1") === truth; }, b);
          var body = it.t === "tf1" ? tf1Why(it) : !truth ? tfVersion("The true version:", it.F, it.T) : !ok ? tfVersion("A false version would say:", it.T, it.F) : "";
          el.insertAdjacentHTML("beforeend", '<div class="explain"><b>' + (ok ? "Right. " : "Not yet. ") + (truth ? "It is true." : "It is false.") + '</b>' + body + '</div>');
          cb(ok, said);
        };
      });
      if (!exam) {
        el.insertAdjacentHTML("beforeend", HELP);
        var thn = el.querySelector(".hn");
        if (it.t === "tf" && it.T && it.F && it.T !== it.F) thn.onclick = function () {      // the words to weigh: where the true and the false version part
          el.querySelector("h3").innerHTML = diffHtml(truth ? it.F : it.T, it._shown);
          el.querySelector(".help").insertAdjacentHTML("beforebegin", '<p class="hint hintl">Weigh the words in bold.</p>'); this.remove();
        }; else thn.remove();
        el.querySelector(".rvl").onclick = function () {
          el.querySelector(".help").remove(); var hl = el.querySelector(".hintl"); if (hl) hl.remove();
          lock(el, function (x) { return (x.dataset.v === "1") === truth; }, null);
          var body = it.t === "tf1" ? tf1Why(it) : !truth ? tfVersion("The true version:", it.F, it.T) : "";
          el.insertAdjacentHTML("beforeend", '<div class="explain"><b>' + (truth ? "It is true." : "It is false.") + '</b>' + body + '</div>');
          cb(false, "");
        };
      }
    } else if (it.t === "blank") {
      var parts = [], re = /\{\{([^}]+)\}\}/g, m, last = 0;
      while ((m = re.exec(it.text))) { parts.push([it.text.slice(last, m.index), m[1]]); last = re.lastIndex; }
      var tail = it.text.slice(last), ask = Math.floor(Math.random() * parts.length);
      it._ans = parts[ask][1];
      it._ask = parts.map(function (p, k) { return p[0] + (k === ask ? "_____" : p[1].split("|")[0]); }).join("") + tail;
      var sent = parts.map(function (p, k) {
        return esc(p[0]) + (k === ask ? '<input class="ans inl" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Missing word">' : "<b>" + esc(p[1].split("|")[0]) + "</b>");
      }).join("") + esc(tail);
      el.innerHTML = h + (it.img ? '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' : "") + '<h3 class="plain">' + sent + '</h3>' +
        '<div class="actions"><button class="btn ghost" id="show">' + (exam ? "Skip" : "A hint") + '</button><button class="btn" id="chk">Check</button></div>';
      var bi = el.querySelector("#ans"), bh = 0;
      var fin = function (given) {
        if (given && !bi.value.trim()) return;
        var ok = given && judge(bi.value, it._ans, V2); if (exam) return cb(!!ok, bi.value);
        bi.disabled = true; el.querySelector(".actions").remove();
        var exact = ok && norm(bi.value) !== norm(it._ans.split("|")[0]) && !it._ans.split("|").some(function (a) { return norm(a) === norm(bi.value); });
        el.insertAdjacentHTML("beforeend", (exact ? '<p class="verdict ok">Accepted. Spelled: ' + enSpan(it._ans.split("|")[0]) + '</p>' : verdict(ok, it._ans.split("|")[0])) +
          '<div class="explain"><b>The full line</b>' + esc(it.text.replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1")) + (it.note ? "<br><small>" + esc(it.note) + "</small>" : "") + '</div>');
        cb(!!ok, bi.value);
      };
      el.querySelector("#chk").onclick = function () { fin(true); };
      el.querySelector("#show").onclick = function () {
        if (exam) return cb(false, bi.value, "skip");
        if (!bh++) { hintAt(el, it._ans); this.textContent = "Show the answer"; return; }
        fin(false);
      };
      bi.onkeydown = function (e) { if (e.key === "Enter") fin(true); };
    } else if (it.t === "term") {
      el.innerHTML = '<div class="meta"><span class="mt">Terms</span><span class="mt">Type the English term</span></div><h3 class="arq" dir="rtl" lang="ar-EG">' + esc(it.m) + '</h3>' +
        '<input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type the term in English"><div class="actions"><button class="btn ghost" id="show">A hint</button><button class="btn" id="chk">Check</button></div>';
      var ti = el.querySelector("#ans"), th = 0;
      var tfin = function (given) {
        if (given && !ti.value.trim()) return;
        var val = ti.value.trim(), ok = given && judge(val, it.w, V2) && !/[,;\/]/.test(val) && val.split(/\s+/).length <= 2;
        var other = given && !ok && norm(val) !== norm(it.w) && meaning(val) === it.m;      // another true English word for the same meaning: not a miss, not marked
        ti.disabled = true; el.querySelector(".actions").remove();
        el.insertAdjacentHTML("beforeend", (other ? '<p class="verdict ok">True, and not the one asked here: ' + esc(it.w) + '</p>' : ok && norm(val) !== norm(it.w) ? '<p class="verdict ok">Accepted. Spelled: ' + esc(it.w) + '</p>' : verdict(ok, it.w)) +
          '<p class="think">Say it out loud once.</p><p><button class="say" type="button" data-w="' + esc(it.w.toLowerCase()) + '">Listen</button></p>');
        cb(other ? null : !!ok, ti.value);
      };
      el.querySelector("#chk").onclick = function () { tfin(true); };
      el.querySelector("#show").onclick = function () { if (!th++) { hintAt(el, it.w); this.textContent = "Show the answer"; return; } tfin(false); };
      ti.onkeydown = function (e) { if (e.key === "Enter") tfin(true); };
    } else if (it.t === "pic") {
      var pool = [[it.ask, it.names]].concat(it.qs || []).filter(function (q) { return q[1].charAt(0) !== "@" || !exam; });
      var q = pool[Math.floor(Math.random() * pool.length)], model = q[1].charAt(0) === "@";
      it._ask = q[0]; it._ans = model ? q[1].slice(1) : q[1];
      el.innerHTML = h + '<img src="' + esc(it.img) + '" alt="Picture from the practical files">' + '<h3>' + esc(q[0]) + '</h3>' +
        (model ? '<p class="lead">Say your answer out loud, then turn it over.</p><button class="btn wide" id="turn">Show the answer</button>' + (exam ? "" : '<div class="help"><button class="linkb hn" type="button">A hint</button></div>')
               : '<input class="ans" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type your answer"><div class="actions"><button class="btn ghost" id="show">' + (exam ? "Skip" : "A hint") + '</button><button class="btn" id="chk">Check</button></div>');
      var facts = (it.facts && it.facts.length) ? '<div class="explain"><b>About this picture</b>' + esc(it.names.charAt(0) === "@" ? "" : it.names.split("|")[0]) + '<ul>' + it.facts.map(function (f) { return "<li>" + esc(f) + "</li>"; }).join("") + '</ul></div>' : "";
      if (model) {
        var mh = el.querySelector(".hn"); if (mh) mh.onclick = function () { startsAt(el, it._ans, el.querySelector("#turn")); this.parentNode.remove(); };
        el.querySelector("#turn").onclick = function () {
          this.remove(); var hp = el.querySelector(".help"); if (hp) hp.remove();
          el.insertAdjacentHTML("beforeend", explain("Model answer", it._ans) + facts + '<div class="actions"><button class="btn ghost" id="no">Not yet</button><button class="btn" id="yes">I had it</button></div>');
          el.querySelector("#no").onclick = function () { this.parentNode.remove(); cb(false); };
          el.querySelector("#yes").onclick = function () { this.parentNode.remove(); cb(true); };
        };
      } else {
        var inp = el.querySelector("#ans");
        var finish = function (given) {
          if (given && !inp.value.trim()) return;
          var ok = given && judge(inp.value, it._ans, V2); if (exam) return cb(!!ok, inp.value);
          inp.disabled = true; el.querySelector(".actions").remove();
          el.insertAdjacentHTML("beforeend", verdict(ok, it._ans.split("|")[0]) + facts);
          cb(!!ok, inp.value);
        };
        var ph = 0;
        el.querySelector("#chk").onclick = function () { finish(true); };
        el.querySelector("#show").onclick = function () {
          if (exam) return cb(false, inp.value, "skip");
          if (!ph++) { hintAt(el, it._ans); this.textContent = "Show the answer"; return; }
          finish(false);
        };
        inp.onkeydown = function (e) { if (e.key === "Enter") finish(true); };
      }
    } else if (it.t === "card" || it.t === "recall") {
      var front = it.t === "card" ? it.f : it.q, bk = it.t === "card" ? it.b : it.a;
      el.innerHTML = h + '<h3>' + esc(front) + '</h3>' + (it.t === "recall" ? '<textarea class="ans" id="ans" rows="4" placeholder="Write what you remember"></textarea>' : '<p class="lead">Answer in your head, then turn it over.</p>') +
        '<button class="btn wide" id="turn" style="margin-top:10px">Show the answer</button>' + (exam ? "" : '<div class="help"><button class="linkb hn" type="button">A hint</button></div>');
      var ch = el.querySelector(".hn"); if (ch) ch.onclick = function () { startsAt(el, bk, el.querySelector("#turn")); this.parentNode.remove(); };
      el.querySelector("#turn").onclick = function () {
        this.remove(); var hp = el.querySelector(".help"); if (hp) hp.remove();
        if (it.t === "recall" && it.keys && it.keys.length) {     // with key points the engine marks it: right when at least half are named
          var ta = el.querySelector("#ans"), typed = ta.value, txt = norm(typed);
          var got = it.keys.filter(function (k) { return k.split("|").some(function (w) { return norm(w) && txt.indexOf(norm(w)) >= 0; }); }), rok = got.length * 2 >= it.keys.length;
          ta.disabled = true;
          el.insertAdjacentHTML("beforeend", '<p class="lead">You named ' + got.length + ' of ' + it.keys.length + ' key points.</p>' + (rok ? '<p class="verdict ok">Right.</p>' + explain("Answer", bk) : ""));
          if (rok) return cb(true, typed);
        }
        el.insertAdjacentHTML("beforeend", explain("Answer", bk) + '<div class="actions"><button class="btn ghost" id="no">Not yet</button><button class="btn" id="yes">I had it</button></div>');
        el.querySelector("#no").onclick = function () { this.parentNode.remove(); cb(false); };
        el.querySelector("#yes").onclick = function () { this.parentNode.remove(); cb(true); };
      };
    } else if (it.t === "case") {
      var k = 0, right = 0;
      var step = function () {
        if (k >= it.steps.length) {
          var ns = it.steps.length, last = it.steps[ns - 1], all = right === ns;
          el.insertAdjacentHTML("beforeend", '<p class="verdict ' + (all ? "ok" : "notyet") + '">' + (all ? "It stands." : right * 2 >= ns ? "Most of this stands." : "Much of this is not yet right.") + '</p>' +
            explainH("The case in one line", enSpan(last[1], String(last[1]).replace(/[.\s]+$/, "")) + ". " + enSpan(last[3])));
          return cb(all, right + "/" + ns);
        }
        var s = it.steps[k], o = shuffle([[s[1], 1]].concat(s[2].map(function (w) { return [w, 0]; })));
        var box = document.createElement("div"); box.className = "step";
        box.innerHTML = '<h3>' + esc(s[0]) + '</h3>' + o.map(function (x, j) { return '<button class="opt" data-j="' + j + '">' + esc(x[0]) + '</button>'; }).join("");
        el.appendChild(box);
        box.querySelectorAll(".opt").forEach(function (b) {
          b.onclick = function () {
            var p = o[+b.dataset.j]; if (p[1]) right++;
            lock(box, function (x) { return o[+x.dataset.j][1]; }, b);
            box.insertAdjacentHTML("beforeend", explain("Why", s[3]));
            k++; step();
          };
        });
      };
      el.innerHTML = h + '<h3>' + esc(it.title) + '</h3><p>' + esc(it.story) + '</p>';
      step();
    }
  }

  // --------------------------------------------------------------------- exam
  // The exam's own form, no help and no answers during the paper; at the end every answer with its reason (loops 2; fun 7).
  function examTab(C, P) {
    var pracL = {}; C.lectures.forEach(function (L) { if (L.kind === "practical") pracL[L.id] = 1; });
    // The papers a course can be examined by. Each is offered only when the bank holds enough pieces of that form.
    var PAPERS = [
      {k: "theory", name: "Theory paper", n: 20, min: 10, d: "Multiple choice and true or false, as on the paper", f: function (it) { return (it.t === "mcq" || it.t === "tf" || it.t === "tf1") && !pracL[it.lec]; }},
      {k: "written", name: "Written paper", n: 6, min: 6, d: "Enumerate, compare, define and complete: you type, key points are counted", f: function (it) { return it.t === "recall" || (it.t === "blank" && !pracL[it.lec]); }},
      {k: "practical", name: "Practical paper", n: 20, min: 10, d: "Pictures to name, with blanks and statements from the practical sections", f: function (it) { return (it.t === "pic" && it.names.charAt(0) !== "@") || ((it.t === "blank" || it.t === "tf1") && pracL[it.lec]); }},
      {k: "oral", name: "Oral sheet", n: 12, min: 12, d: "Short questions as the examiner asks them: say the answer aloud, turn it over, mark yourself", f: function (it) { return it.t === "card" || it.t === "tf1"; }}
    ].map(function (p) { p.pool = C.items.filter(p.f); return p; }).filter(function (p) { return p.pool.length >= p.min; });
    var fmt = (window.EXAM_FORMAT || {})[C.id];
    var xq = xpCourse(C), weak = C.lectures.map(function (L) { var n = 0, ok = 0; C.items.forEach(function (it) { if (it.lec === L.id) { n++; var r = S.r[it.id]; if (r && r[2] === 1) ok++; } }); return {L: L, n: n, p: n ? ok / n : 1}; })
      .filter(function (x) { return x.n >= 5 && x.p < 0.6; }).sort(function (a, b) { return a.p - b.p; }).slice(0, 3);
    P.innerHTML = '<div class="note xpnote"><b>Before you sit it: ' + profWord(xq.p) + ', ' + xq.p + '% proficiency.</b>' + (weak.length ? '<br><small>Least practised: ' + weak.map(function (x) { return esc(x.L.name) + ' (' + Math.round(x.p * 100) + '%)'; }).join("; ") + '</small>' : '') + '</div>' +
      (fmt ? '<div class="note xpnote"><b>How this course has been examined</b><br><small>' + esc(fmt) + '</small></div>' : '') +
      '<p class="lead">Questions from every lecture, in the exam’s own form, with no help while you answer. Each answer is saved as you give it. At the end you see every answer and why.</p><div class="list">' +
      PAPERS.map(function (p) { return '<button class="row" data-k="' + p.k + '"><span><b>' + p.name + '</b><br><small>' + p.d + ' · ' + Math.min(p.n, p.pool.length) + ' questions · no clock</small></span><span class="pill">Start</span></button>'; }).join("") + '</div>';
    P.querySelectorAll("[data-k]").forEach(function (b) {
      b.onclick = function () {
        var pp = PAPERS.filter(function (p) { return p.k === b.dataset.k; })[0], pool = pp.pool, N = Math.min(pp.n, pool.length);
        var mk = C.id + ":" + b.dataset.k, used = S.mk[mk] || [], un = pool.filter(function (it) { return used.indexOf(it.id) < 0; });
        if (un.length < N) { used = []; un = pool; }     // every question has had its turn: start again
        var byL = {}; shuffle(un).forEach(function (it) { (byL[it.lec] = byL[it.lec] || []).push(it); });
        var out = [], ls = Object.keys(byL);
        while (out.length < N && ls.some(function (l) { return byL[l].length; })) ls.forEach(function (l) { if (out.length < N && byL[l].length) out.push(byL[l].pop()); });
        S.mk[mk] = used.concat(out.map(function (it) { return it.id; })); save();
        sit(C, shuffle(out), {exam: 1, name: pp.name, back: function () { if (location.hash === "#c/" + C.id + "/exam") route(); else location.hash = "#c/" + C.id + "/exam"; }});
      };
    });
  }

  // ----------------------------------------------------------------- mistakes
  // The place she knows stays. Inside, nothing is a pile: these come back by themselves, and the list only shows them (loops 4).
  function mistakesTab(C, P) {
    var list = C.items.filter(missed), back = function () { if (location.hash === "#c/" + C.id + "/mistakes") route(); else location.hash = "#c/" + C.id + "/mistakes"; };
    if (!list.length) { P.innerHTML = '<p class="empty">Nothing here. A question you miss or flag waits here, and comes back in your sets until you get it right.</p>'; return; }
    P.innerHTML = '<p class="lead">These come back in your sets by themselves. Get one right and it leaves; one you flagged stays until you take the flag off.</p><h2>Each one, with its reason</h2>' +
      list.slice(0, 60).map(function (it) { return review(C, it, false, null).replace('rev tw notyet', 'rev tw').replace('<small><span class="rh">Not yet</span> · ', '<small>'); }).join("") + '<div class="dock"><button class="btn wide" id="go">Try ' + (list.length > 10 ? "ten" : "them") + ' now</button></div>';
    P.querySelector("#go").onclick = function () { sit(C, shuffle(list).slice(0, 10), {name: "My mistakes", say: C.name, back: back}); };
  }

  // -------------------------------------------------------------------- about
  function saveFile() {      // About's "Save my progress to a file", also offered at the end of a set
    if (!BADREAD) { S.savedAt = dayNo(); save(); }
    var body = JSON.stringify(S), name = "ders-progress.json";
    if (BADREAD) { try { body = localStorage.getItem(KEY) || body; name = "ders-progress-unreadable.txt"; } catch (e) {} }
    try { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], {type: "application/json"})); a.download = name; a.style.display = "none"; document.body.appendChild(a); a.click(); setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 4000); } catch (e) {}
    return BADREAD ? "Saved the unreadable record as it is. Keep it; it may be repaired." : "Saved. Keep the file somewhere safe.";
  }
  function showElectives() {
    function list(rows) { return '<div class="list">' + rows.map(function (e) {
      return '<details class="elec"><summary><span><b>' + esc(e[0]) + '</b><br><small>' + esc(e[1]) + (e[4] ? ' · <span dir="rtl" lang="ar">' + esc(e[4]) + '</span>' : '') + '</small></span>' + (e[2] ? '<span class="pill">' + e[2] + ' cr</span>' : '') + '</summary><p>' + esc(e[3] || "") + '</p></details>'; }).join("") + '</div>'; }
    V.innerHTML = '<a href="#home" class="pill">Home</a><h1>Elective courses</h1><p class="lead">What you can choose, from the college Courses Study Plan. Touch a course to read what it covers.</p>' +
      '<h2>College electives</h2><p class="lead">Chosen from this list across the programme (6 credit hours in all).</p>' + list(window.ELECTIVES || []) +
      '<h2>University electives</h2><p class="lead">Choose three courses, 6 credit hours in all.</p>' + list(window.UNI_ELECTIVES || []) +
      '<p style="margin-top:18px"><small>Which electives open each semester is decided by the college at registration. These pages list the options only; Ders has no question bank for them yet.</small></p>';
  }
  function showAbout() {
    V.innerHTML = '<a href="#home" class="pill">Home</a><h1>About Ders</h1>' +
      '<h2>Your settings</h2><label class="sw"><span><b>Show the choices at once</b><br><small>Off: you see the question first and answer in your head, then the choices. That is how memory is built. The exam tab always shows them at once.</small></span><input type="checkbox" id="o1"' + (S.opt.atOnce ? " checked" : "") + '></label>' +
      '<label class="sw"><span><b lang="ar-EG">بالمصري</b><br><small>Each question said in Egyptian Arabic, with its English terms kept. You can also switch it in any set.</small></span><input type="checkbox" id="o2"' + (S.eg ? " checked" : "") + '></label>' +
      '<div class="learn" style="margin-top:14px"><article><h3>How it was made</h3><p>The questions, pictures and notes follow the lecture slides and practical files of each course; every item names its lecture, and most name the slide. If you find a mistake, tell the person who sent you Ders and it is fixed for everyone.</p>' +
      '<p>Everything here was written with AI help and checked against those files, not against a textbook. Two courses had no lecture files, so Pharmacology 202 and Oral and Maxillofacial Radiology 302 were written from the official course outline and standard textbooks: where your lecture differs, follow your lecture. Arabic Language follows ten lecture files shared in the class groups.</p>' +
      '<p>The Egyptian Arabic line and the word meanings are there to help you understand. Your exam is in English, so the English of your lecture is what you write. Touch any English word to see its meaning and hear it said.</p></article>' +
      '<article><h3>How it brings things back</h3><p>A question you get right comes back after about 3 days, then a week, then about two weeks, then about a month, then about three months, so what you hold is still there at the final. A question you miss comes back the next day and starts again. One you hold firmly may come back to be typed, not chosen. These gaps are our starting values, not a tested schedule. Nothing is lost by being away.</p></article>' +
      '<article><h3>Your progress</h3><p>Your progress is kept on this phone, in this browser. A browser can clear it, so save a copy from time to time.</p></article></div>' +
      '<div class="actions"><button class="btn" id="exp">Save my progress to a file</button><label class="btn ghost" for="imp">Restore from a file</label><input id="imp" type="file" accept="application/json,.json" hidden></div><p class="lead" id="msg" role="status"></p>';
    if (BADREAD) { V.querySelector("#msg").insertAdjacentHTML("afterend", '<p><button class="tbtn" id="aside">Set the unreadable record aside and start again</button></p>'); V.querySelector("#aside").onclick = function () { try { localStorage.setItem(KEY + "_unreadable_" + dayNo(), localStorage.getItem(KEY) || ""); } catch (e) {} BADREAD = false; save(); location.hash = "#home"; }; }
    V.querySelector("#o1").onchange = function () { S.opt.atOnce = this.checked ? 1 : 0; save(); };
    V.querySelector("#o2").onchange = function () { S.eg = this.checked ? 1 : 0; save(); egAll(); };
    V.querySelector("#exp").onclick = function () { V.querySelector("#msg").textContent = saveFile(); };
    V.querySelector("#imp").onchange = function () {
      var f = this.files[0], msg = V.querySelector("#msg"); if (!f) return;
      var rd = new FileReader();
      rd.onload = function () {
        try { var o = JSON.parse(rd.result); if (!o || typeof o.r !== "object") throw 0; o = fill(o);
          mergeRec(o);
          if (BADREAD) { try { localStorage.setItem(KEY + "_unreadable_" + dayNo(), localStorage.getItem(KEY) || ""); } catch (er) {} BADREAD = false; }
          save(); msg.textContent = "Joined with what was here: " + Object.keys(S.r).length + " answered questions now."; }
        catch (e) { msg.textContent = "That file could not be read, so nothing was changed."; }
      };
      rd.readAsText(f);
    };
  }

  // ----------------------------------------------------------------- keyboard
  // In a sitting: up and down move between the choices, Enter checks the one chosen, Enter again goes on.
  function choices(card) {      // what can be chosen now: the open choices, or "Not yet" and "I had it"
    var a = [].slice.call(card.querySelectorAll(".opt:not(.done):not(.out)"));
    return a.length ? a : [].slice.call(card.querySelectorAll("#no,#yes"));
  }
  function pickKey(b) { b.focus({preventScroll: true}); b.scrollIntoView({block: "nearest"}); }
  document.addEventListener("keydown", function (e) {
    var card = document.getElementById("card"), t = e.target, up = e.key === "ArrowUp", down = e.key === "ArrowDown", enter = e.key === "Enter";
    if (!(up || down || enter) || !card || !document.body.classList.contains("sitting") || document.body.classList.contains("zoomed") || document.body.classList.contains("reading") || e.isComposing || e.altKey || e.shiftKey) return;
    var area = t.tagName === "TEXTAREA" && !t.disabled, field = t.tagName === "INPUT";
    if (enter && !area) setTimeout(function () {      // the next question may be one to type
      var f = document.querySelector("#card #ans"), at = document.activeElement; if (f && !f.disabled && (!at || at === document.body)) f.focus();
    }, 0);
    if (field || (area && !(enter && (e.metaKey || e.ctrlKey)))) return;      // a typed answer has its own Enter; Enter in a long answer is a new line
    if (!area && (e.metaKey || e.ctrlKey)) return;
    var at = document.activeElement, rv = card.querySelector("#rv"), list, k;
    if (up || down) {
      if (rv) rv.click();
      list = choices(card); if (!list.length) return;      // nothing to choose: the arrows scroll the page
      e.preventDefault(); k = list.indexOf(at);
      return pickKey(list[k < 0 ? (down ? 0 : list.length - 1) : (k + (down ? 1 : list.length - 1)) % list.length]);
    }
    if (e.repeat) return e.preventDefault();             // a held key never answers the next question
    if (choices(card).indexOf(at) >= 0) { e.preventDefault(); return at.click(); }
    if (!area && at && /^(BUTTON|A|SUMMARY)$/.test(at.tagName) && !at.classList.contains("opt") && !at._back && at.matches(":focus-visible")) return;      // reached with Tab: it does its own work
    var go = card.querySelector("#nx") || rv || card.querySelector("#turn");
    if (go) { e.preventDefault(); go.click(); }
  });

  // ------------------------------------------------------------------- search
  var qi = document.getElementById("q"), timer;
  qi.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(function () { location.hash = "#find/" + encodeURIComponent(qi.value.trim()); }, 250); });
  // Lecture and course names are searched at once from the small catalog; the 16 MB of questions and notes only when asked (roblox 3).
  function showSearch(term, deep) {
    if (qi.value !== term) qi.value = term;
    if (term.length < 3) { V.innerHTML = '<p class="empty">Type at least three letters to search every course.</p>'; return; }
    if (!deep) {
      var t0 = norm(term), quick = [];
      if (!t0 || !CAT) { V.innerHTML = '<p class="empty">No results.</p>'; return; }
      CAT.forEach(function (c) {
        if (norm(c.name).indexOf(t0) >= 0) quick.push('<a class="hit" href="#c/' + c.id + '/learn"><b>' + esc(c.name) + '</b><small>Course</small></a>');
        (c.lectures || []).forEach(function (L) { if (L && L.name && norm(L.name).indexOf(t0) >= 0) quick.push('<a class="hit" href="#c/' + c.id + '/learn/' + encodeURIComponent(L.id) + '"><b>' + esc(L.name) + '</b><small>' + esc(c.name) + '</small></a>'); });
      });
      V.innerHTML = '<h1>“' + esc(term) + '”</h1><p class="lead">' + (quick.length ? "Lectures and courses with this in the name." : "No lecture or course has this in its name.") + '</p>' + quick.slice(0, 40).join("") + '<div class="actions"><button class="btn ghost wide" id="deep">Search inside every question and note</button></div>';
      V.querySelector("#deep").onclick = function () { showSearch(term, true); };
      return;
    }
    V.innerHTML = '<p class="empty">Searching every course…</p>';
    Promise.all(CAT.map(function (c) { return course(c.id).then(function (x) { return x; }, function () { return null; }); })).then(function (cs) {
      var t = norm(term), hits = [];
      if (!t) { V.innerHTML = '<p class="empty">No results.</p>'; return; }
      cs.filter(Boolean).forEach(function (C) {
        C.lectures.forEach(function (L) {
          if (norm(L.name).indexOf(t) >= 0 || (L.learn && norm(L.learn.replace(/<[^>]+>/g, " ")).indexOf(t) >= 0))
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + encodeURIComponent(L.id) + '"><b>' + esc(L.name) + '</b><small>' + esc(C.name) + ' · <span>notes</span></small></a>');
        });
        C.items.forEach(function (it) {
          var text = it.q || it.f || it.T || it.s || it.ask || it.title || (it.text || "").replace(/\{\{([^}|]+)[^}]*\}\}/g, "$1"), ans = it.a || it.b || it.names || "";
          if (hits.length < 80 && norm(text + " " + ans).indexOf(t) >= 0)
            hits.push('<a class="hit" href="#c/' + C.id + '/learn/' + encodeURIComponent(it.lec) + '"><span class="xw">' + esc(text) + '</span><small>' + esc(C.name) + ' · ' + esc(lecName(C, it.lec)) + '</small></a>');
        });
      });
      V.innerHTML = '<h1>“' + esc(term) + '”</h1><p class="lead">' + (hits.length ? hits.length + (hits.length >= 80 ? "+" : "") + (hits.length === 1 ? " result" : " results") : "No results.") + '</p>' + hits.join("");
    });
  }
})();
