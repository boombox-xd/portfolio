/* Satya Nayak, portfolio. Plain JavaScript, no libraries.
   What it does: moves the strips, plays a clip only while it is on screen,
   the hero dot grid and drift, the photo drift on the Meet card, the full-screen viewer for the long previews,
   the larger view of a Creatives picture, the pointer ring and its "take a look" tag,
   the glide after a turn of the mouse wheel, and the rise of "Let's talk". */
(function () {
  "use strict";

  var SITE = window.SITE || {};
  var MEDIA = SITE.media || "media/";            // where the clips live; change it if they move to another host
  var LONG = SITE.long || {};                    // heights of the long preview strips
  var SMOOTH = SITE.smooth === undefined ? 0.5 : +SITE.smooth || 0;   // seconds the page glides after a wheel turn; 0 = off
  var doc = document, root = doc.documentElement, win = window;
  var phone = win.matchMedia("(max-width: 809.98px)");
  var calm = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var saver = !!(navigator.connection && navigator.connection.saveData);
  var stills = calm || saver;                    // show the still images only
  var mouse = win.matchMedia("(hover: hover) and (pointer: fine)").matches;

  function $(s, el) { return (el || doc).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(s)); }
  function px(v) { return parseFloat(v) || 0; }

  /* ---------- clips: a still first, the video only while it is on screen ---------- */
  var held = [];                                  // clips that hold a loaded video, oldest first
  function limit() { return phone.matches ? 14 : 30; }

  function still(box) {
    var img = box.firstElementChild;
    if (!img || img.tagName !== "IMG") return;
    if (!img.getAttribute("src")) img.src = MEDIA + box.dataset.v + ".webp";
    else if (img.loading === "lazy") img.loading = "eager";        // load it now, it is about to be seen
  }
  function drop(box) {
    var v = box._v;
    box.classList.remove("on");
    if (v && v.getAttribute("src")) { v.removeAttribute("src"); v.load(); }
    var i = held.indexOf(box); if (i > -1) held.splice(i, 1);
  }
  function play(box) {
    still(box);
    box._want = true;
    if (stills) return;
    var v = box._v;
    if (!v) {
      v = box._v = $("video", box);
      v.muted = true;
      v.addEventListener("playing", function () { box.classList.add("on"); });
    }
    if (!v.getAttribute("src")) {
      v.src = MEDIA + box.dataset.v + (box.dataset.sm && phone.matches ? "-sm" : "") + ".mp4";
    }
    var i = held.indexOf(box); if (i > -1) held.splice(i, 1);
    held.push(box);
    for (var k = 0; held.length > limit() && k < held.length;) {
      if (held[k]._want) k++; else drop(held[k]);
    }
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  }
  function pause(box) {
    box._want = false;
    var v = box._v;
    if (v && !v.paused) v.pause();
  }

  /* ---------- moving strips ---------- */
  var tickers = [], looping = false, then = 0;

  function Ticker(el) {
    this.el = el;
    this.track = el.firstElementChild;
    this.vert = el.classList.contains("ticker--y");
    this.speed = parseFloat(el.dataset.speed) || 0;            // px a second; minus is left or up
    this.slow = el.dataset.hover ? parseFloat(el.dataset.hover) : 1;
    this.pace = 1; this.goal = 1; this.off = 0; this.near = false;
    this.base = Array.prototype.slice.call(this.track.children);
    this.items = [];
    this.measure();
    var me = this;
    if (mouse && this.slow !== 1) {
      el.addEventListener("pointerenter", function () { me.goal = me.slow; });
      el.addEventListener("pointerleave", function () { me.goal = 1; });
    }
  }
  Ticker.prototype.measure = function () {
    var t = this.track, n = this.base.length, i, kids;
    var cs = getComputedStyle(t), gap = px(this.vert ? cs.rowGap : cs.columnGap);
    var box = px(getComputedStyle(this.el)[this.vert ? "height" : "width"]);
    var sizes = [], one = 0, big = 0, w;
    for (i = 0; i < n; i++) {
      w = px(getComputedStyle(this.base[i])[this.vert ? "height" : "width"]);
      sizes.push(w); one += w + gap; if (w > big) big = w;
    }
    if (!one || !box) return;
    var copies = Math.max(1, Math.ceil((box + big + gap) / one));
    kids = t.children;
    while (kids.length < copies * n) {
      for (i = 0; i < n; i++) {
        var c = this.base[i].cloneNode(true);
        c.setAttribute("aria-hidden", "true");
        c.classList.remove("on");
        t.appendChild(c);
      }
    }
    while (kids.length > copies * n) {
      var last = t.lastElementChild;
      if (last.classList.contains("vid")) drop(last);
      t.removeChild(last);
    }
    this.items = [];
    var at = 0;
    for (i = 0; i < kids.length; i++) {
      kids[i].style.transform = "";
      this.items.push({ el: kids[i], p: at, w: sizes[i % n], s: 0, clip: kids[i].classList.contains("vid"), on: false });
      at += sizes[i % n] + gap;
    }
    this.total = one * copies; this.box = box;
    this.lead = Math.max(60, Math.abs(this.speed) * 1.5);
    this.off = this.off % this.total;
    this.place();
  };
  Ticker.prototype.place = function () {
    var dir = this.speed < 0 ? -1 : 1, p = this.off, T = this.total, S = this.box, L = this.lead;
    var move = dir * p, it, x, s, see, i;
    this.track.style.transform = this.vert ? "translate3d(0," + move + "px,0)" : "translate3d(" + move + "px,0,0)";
    for (i = 0; i < this.items.length; i++) {
      it = this.items[i];
      x = it.p + move;
      s = 0;
      if (dir < 0) { if (x + it.w < -1) s = T; }
      else if (x > S + 1) s = -T;
      if (s !== it.s) {
        it.s = s;
        it.el.style.transform = s ? (this.vert ? "translate3d(0," + s + "px,0)" : "translate3d(" + s + "px,0,0)") : "";
      }
      if (it.clip) {
        x += s;
        see = this.near && x < S + L && x + it.w > -L;
        if (see !== it.on) { it.on = see; if (see) play(it.el); else pause(it.el); }
      }
    }
  };
  Ticker.prototype.step = function (dt) {
    this.pace += (this.goal - this.pace) * Math.min(1, dt * 6);
    this.off = (this.off + Math.abs(this.speed) * this.pace * dt) % this.total;
    this.place();
  };
  Ticker.prototype.show = function (near) {
    if (near === this.near) return;
    this.near = near;
    if (near) for (var i = 0; i < this.items.length; i++) if (this.items[i].clip) still(this.items[i].el);
    this.place();
    if (near) wake();
  };

  function loop(now) {
    var dt = Math.min(0.1, (now - then) / 1000), busy = false, i;
    then = now;
    if (!calm) for (i = 0; i < tickers.length; i++) if (tickers[i].near) { tickers[i].step(dt); busy = true; }
    if (grid && grid.live) { grid.live = grid.draw(); busy = busy || grid.live; }
    if (busy) win.requestAnimationFrame(loop); else looping = false;
  }
  function wake() {
    if (looping) return;
    looping = true; then = win.performance.now();
    win.requestAnimationFrame(loop);
  }

  /* ---------- hero: dot grid that scatters under the pointer ---------- */
  var grid = null;
  function Grid(holder, card) {
    var canvas = doc.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    holder.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    if (!ctx) return null;
    var GAP = 10, DOT = 1, REACH = 100, PUSH = 10, EASE = 0.0125;
    var W = 1, H = 1, dpr = 1, cols = 0, rows = 0, dots = [], mx = -1e4, my = -1e4, me = { live: false };

    function size() {
      W = holder.clientWidth; H = holder.clientHeight;
      dpr = Math.min(win.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(W * dpr)); canvas.height = Math.max(1, Math.round(H * dpr));
      cols = Math.ceil(W / GAP); rows = Math.ceil(H / GAP);
      dots = new Array(cols * rows);
      for (var r = 0, i = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
        var x = c * GAP + GAP / 2, y = r * GAP + GAP / 2;
        dots[i++] = { ox: x, oy: y, x: x, y: y, rx: 0, ry: 0, hit: false, c: c, r: r };
      }
      me.draw();
    }
    me.draw = function () {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "rgba(255,255,255,0.5)";
      var mc = Math.floor(mx / GAP), mr = Math.floor(my / GAP), span = Math.ceil(REACH / GAP) + 1;
      var moving = false, d, tx, ty, dx, dy, i, half = DOT / 2;
      ctx.beginPath();
      for (i = 0; i < dots.length; i++) {
        d = dots[i]; tx = d.ox; ty = d.oy;
        if (!calm && Math.abs(d.c - mc) <= span && Math.abs(d.r - mr) <= span) {
          dx = mx - d.ox; dy = my - d.oy;
          if (dx * dx + dy * dy < REACH * REACH) {
            if (!d.hit) { d.rx = (Math.random() - 0.5) * PUSH * 2; d.ry = (Math.random() - 0.5) * PUSH * 2; d.hit = true; }
            tx = d.ox + d.rx; ty = d.oy + d.ry;
          } else d.hit = false;
        } else d.hit = false;
        if (d.x !== tx || d.y !== ty) {
          d.x += (tx - d.x) * EASE; d.y += (ty - d.y) * EASE;
          if (Math.abs(d.x - tx) <= 0.1 && Math.abs(d.y - ty) <= 0.1) { d.x = tx; d.y = ty; } else moving = true;
        }
        ctx.rect(d.x - half, d.y - half, DOT, DOT);
      }
      ctx.fill();
      return moving;
    };
    if (mouse && !calm) {
      card.addEventListener("pointermove", function (e) {
        var r = canvas.getBoundingClientRect();
        if (!r.width) return;
        mx = (e.clientX - r.left) * (W / r.width); my = (e.clientY - r.top) * (H / r.height);
        me.live = true; wake();
      });
      card.addEventListener("pointerleave", function () { mx = my = -1e4; me.live = true; wake(); });
    }
    me.size = size;
    size();
    return me;
  }

  /* ---------- drift on scroll: the hero text and the Meet photo ---------- */
  var heroIn = $(".hero-in"), hero = $(".hero"), heroCard = $(".hero-card"), head = $(".hdr"), capNow = -1, meetCard = $(".meet-card"), meetBg = $(".meet-bg"), ticking = false;
  function drift() {
    ticking = false;
    var y = win.scrollY || win.pageYOffset, vh = win.innerHeight;
    if (heroIn && !calm && y < hero.offsetHeight + 200) heroIn.style.setProperty("--hero-y", (y * 0.598).toFixed(1) + "px");
    if (heroCard && y < hero.offsetHeight + 200) {     // the card's last 50px under the header: all four corners shrink together, so it leaves as a pill
      var shown = heroCard.getBoundingClientRect().bottom - (head ? head.offsetHeight : 60);
      var cap = shown >= 50 ? 25 : Math.max(0, Math.round(shown * 5) / 10);
      if (cap !== capNow) { capNow = cap; hero.style.setProperty("--cap", cap + "px"); }
    }
    if (meetBg && !calm && !phone.matches) {
      var r = meetCard.getBoundingClientRect();
      if (r.top < vh + 100 && r.bottom > -100) {
        var p = Math.min(1, Math.max(0, (vh - r.top) / (vh + r.height)));
        meetBg.style.setProperty("--meet-y", (-300 * p).toFixed(1) + "px");
      }
    }
  }
  function onScroll() { if (!ticking) { ticking = true; win.requestAnimationFrame(function () { drift(); if (pointAgain) pointAgain(); }); } }

  /* ---------- full-screen viewer for the long previews ---------- */
  var pop = null, lastFocus = null;
  var CROSS = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  function closePop() {
    if (!pop) return;
    var el = pop; pop = null;
    el.classList.remove("in");
    root.classList.remove("locked");
    doc.body.style.paddingRight = "";
    doc.removeEventListener("keydown", popKey, true);
    win.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  function popKey(e) { if (e.key === "Escape") { e.preventDefault(); closePop(); } }
  function openPop(name, label, shade) {
    var parts = LONG[name];
    if (!parts || pop) return;
    lastFocus = doc.activeElement;
    var el = doc.createElement("div");
    el.className = "pop"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", label);
    el.style.background = shade || "rgba(0,0,0,.75)";
    var h = '<div class="pop-s" tabindex="-1"><div class="pop-p"><div class="pop-c">';
    for (var i = 0; i < parts.length; i++) {
      var f = "assets/img/long/" + name + "-" + (i + 1);
      h += '<img src="' + f + '.webp" srcset="' + f + '-900.webp 900w, ' + f + '.webp 1800w" sizes="(max-width: 1280px) calc(100vw - 32px), 1200px" width="1800" height="' + parts[i] + '" alt="' + (i ? "" : label) + '" decoding="async" draggable="false"' + (i ? ' loading="lazy"' : "") + ">";
    }
    h += '</div></div></div><div class="pop-spin"></div><div class="pop-b"><button type="button" aria-label="Close">' + CROSS + '</button></div>';
    el.innerHTML = h;
    doc.body.appendChild(el);
    pop = el;
    var first = $("img", el), spin = $(".pop-spin", el);
    function ready() { if (spin.parentNode) spin.parentNode.removeChild(spin); }
    if (first.complete) ready(); else { first.addEventListener("load", ready); first.addEventListener("error", ready); }
    el.addEventListener("click", function (e) { if (e.target.tagName !== "IMG") closePop(); });
    var bar = win.innerWidth - root.clientWidth;          // keep the page from shifting when the scrollbar goes
    if (bar > 0) doc.body.style.paddingRight = bar + "px";
    root.classList.add("locked");
    doc.addEventListener("keydown", popKey, true);
    win.requestAnimationFrame(function () { el.classList.add("in"); $(".pop-s", el).focus({ preventScroll: true }); });
  }

  /* ---------- a Creatives or QCM picture, opened larger: it grows out of its tile and goes back into it ---------- */
  var zoom = null, warmed = {};
  function warm(url) {                             // fetch the large file ahead of the click, once
    if (url && !warmed[url]) { warmed[url] = new Image(); warmed[url].src = url; }
  }
  function corners(tile, scale) {                  // the tile's corner radius, divided by the scale the picture is drawn at
    var c = win.getComputedStyle(tile);
    return [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]
      .map(function (v) { return (px(v) / scale).toFixed(2) + "px"; }).join(" ");
  }
  function zoomPlace(z) {                          // centred, 20px clear of the edges, at most 800 wide (the Framer lightbox numbers)
    var vw = root.clientWidth, vh = win.innerHeight;
    z.h = Math.min(Math.min(vw - 40, 800) / z.k, vh - 40);
    z.w = z.h * z.k;
    z.el.style.width = z.w.toFixed(2) + "px"; z.el.style.height = z.h.toFixed(2) + "px";
    z.at = "translate3d(" + ((vw - z.w) / 2).toFixed(2) + "px," + ((vh - z.h) / 2).toFixed(2) + "px,0)";
  }
  function zoomOnTile(z) {                         // put the large picture exactly over its tile
    var r = z.tile.getBoundingClientRect(), sc = r.width / z.w;
    z.el.style.transform = "translate3d(" + r.left.toFixed(2) + "px," + r.top.toFixed(2) + "px,0) scale(" + sc.toFixed(5) + ")";
    z.el.style.borderRadius = corners(z.tile, sc);
  }
  function zoomKey(e) { if (e.key === "Escape") { e.preventDefault(); closeZoom(); } }

  /* the page holds still while a picture is open: the wheel, a finger drag and the scroll keys are stopped.
     Nothing in the layout changes, so the header and the scrollbar stay exactly where they are. */
  var heldAt = null;
  function holdMove(e) {
    if (e.ctrlKey || (e.touches && e.touches.length > 1)) return;          // pinch-zoom stays available
    if (e.cancelable) e.preventDefault();
  }
  function holdKey(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    var k = e.key;
    if ((k === " " || k === "Spacebar") && e.target && e.target.tagName === "BUTTON") return;   // Space presses the close button; it does not scroll
    if (k === " " || k === "Spacebar" || k === "PageUp" || k === "PageDown" || k === "ArrowUp" || k === "ArrowDown" || k === "Home" || k === "End") e.preventDefault();
  }
  function holdBack() {                                                    // whatever still moved it (the scrollbar, say) is put back
    if (heldAt !== null && Math.abs((win.scrollY || 0) - heldAt) > 0.5) win.scrollTo(0, heldAt);
  }
  function hold(on) {
    if (on === (heldAt !== null)) return;
    var stop = { passive: false, capture: true }, add = on ? "addEventListener" : "removeEventListener";
    heldAt = on ? (win.scrollY || 0) : null;
    win[add]("wheel", holdMove, stop); win[add]("touchmove", holdMove, stop);
    doc[add]("keydown", holdKey, true); win[add]("scroll", holdBack, { passive: true });
  }
  function zoomSize() {
    if (!zoom) return;
    zoomPlace(zoom);
    zoom.el.style.transition = "none"; zoom.el.style.transform = zoom.at;
    zoom.el.getBoundingClientRect(); zoom.el.style.transition = "";
  }
  function closeZoom() {
    if (!zoom) return;
    var z = zoom; zoom = null;
    zoomOnTile(z);
    z.back.classList.remove("in"); z.back.style.pointerEvents = "none";
    z.x.classList.remove("in"); z.x.style.pointerEvents = "none";
    doc.documentElement.classList.remove("zooming");
    doc.removeEventListener("keydown", zoomKey, true);
    win.removeEventListener("resize", zoomSize);
    var over = false;
    function finish() {                            // the picture is back in its tile (or the page moved on before it got there)
      if (over) return;
      over = true;
      win.removeEventListener("scroll", finish);
      z.tile.classList.remove("gone");
      if (z.el.parentNode) z.el.parentNode.removeChild(z.el);
      if (z.back.parentNode) z.back.parentNode.removeChild(z.back);
      if (z.x.parentNode) z.x.parentNode.removeChild(z.x);
    }
    hold(false);
    win.addEventListener("scroll", finish, { passive: true });
    win.setTimeout(finish, calm ? 0 : 600);
    if (z.focus && z.focus.focus) z.focus.focus({ preventScroll: true });
  }
  function openZoom(tile) {
    if (zoom || pop) return;
    var r = tile.getBoundingClientRect(), thumb = $("img", tile);
    if (!thumb || !r.width || !r.height) return;
    var back = doc.createElement("div"), el = doc.createElement("div"), small = doc.createElement("img"), large = doc.createElement("img"), x = doc.createElement("button");
    back.className = "zoom";
    x.type = "button"; x.className = "zoom-x"; x.setAttribute("aria-label", "Close"); x.innerHTML = CROSS;   // the same cross as the long-preview viewer
    x.addEventListener("click", closeZoom);
    el.className = "zoom-img"; el.tabIndex = -1;
    el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Image, shown larger. Press Escape or the close button to close.");
    small.alt = ""; small.draggable = false; small.src = thumb.currentSrc || thumb.src;
    el.appendChild(small);                         // the small picture shows at once, the large one goes over it when it has loaded
    large.alt = ""; large.draggable = false; large.decoding = "async";
    large.addEventListener("load", function () { el.appendChild(large); });
    large.src = tile.dataset.zoom;
    hold(true);
    var z = zoom = { tile: tile, el: el, back: back, x: x, k: (tile.offsetWidth || r.width) / (tile.offsetHeight || r.height), focus: doc.activeElement };
    zoomPlace(z);
    el.style.transition = "none";
    zoomOnTile(z);
    doc.body.appendChild(back); doc.body.appendChild(el); doc.body.appendChild(x);
    tile.classList.add("gone");
    el.getBoundingClientRect();                    // the start position is in place; from here on the move is animated
    el.style.transition = "";
    el.style.transform = z.at; el.style.borderRadius = corners(tile, 1);
    back.classList.add("in"); x.classList.add("in");
    doc.documentElement.classList.add("zooming");  // the header's button fades out from under the close button
    back.addEventListener("click", closeZoom);     // a click on the picture itself keeps it open, as on the Framer page
    doc.addEventListener("keydown", zoomKey, true);
    win.addEventListener("resize", zoomSize);
    el.focus({ preventScroll: true });
  }

  /* ---------- the glide after each turn of the mouse wheel: half a second, easing out (touch and keys scroll as usual) ---------- */
  function glide(secs) {
    var target = win.scrollY || 0, value = target, from = 0, to = 0, t = 0, last = 0, running = false;
    function frame(now) {
      if (!running) return;
      if (heldAt !== null) { running = false; target = value = win.scrollY || 0; return; }   // a picture opened: stop here
      t += last ? Math.max(0, now - last) / 1000 : 1 / 60;
      last = now;
      var p = t / secs;
      if (p >= 1) { running = false; value = to; win.scrollTo(0, to); return; }
      value = from + (to - from) * Math.min(1, 1.001 - Math.pow(2, -10 * p));
      win.scrollTo(0, value);
      win.requestAnimationFrame(frame);
    }
    win.addEventListener("wheel", function (e) {
      if (e.ctrlKey || e.defaultPrevented || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;   // zooming, or a sideways swipe
      if (e.target.closest && e.target.closest(".pop")) return;                                             // the long-preview viewer scrolls by itself
      e.preventDefault();
      var step = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? win.innerHeight : 1);
      var next = Math.max(0, Math.min(Math.max(0, root.scrollHeight - win.innerHeight), Math.round(target + step)));
      if (next === target) return;
      target = next; from = value; to = next; t = 0;
      if (!running) { running = true; last = 0; win.requestAnimationFrame(frame); }
    }, { passive: false });
    win.addEventListener("scroll", function () { if (!running) target = value = win.scrollY || 0; }, { passive: true });
  }

  /* ---------- pointer ring, and the "take a look" tag beside it ---------- */
  var pointAgain = null;                           // set by cursor(): look again at what is under the pointer (the page moved)
  function cursor() {
    var dot = doc.createElement("div"), ring = doc.createElement("div"), tag = doc.createElement("div");
    dot.className = "cur cur-dot"; ring.className = "cur cur-ring";
    tag.className = "cur-tag"; tag.setAttribute("aria-hidden", "true"); tag.textContent = "take a look";
    ring.style.transition = "transform .05s linear";
    doc.body.appendChild(tag); doc.body.appendChild(ring); doc.body.appendChild(dot);
    var x = 0, y = 0, scale = 1, down = false, over = false, look = false, big = false, tagOn = false, tagBig = false, queued = false, shown = false;
    function paint() {
      queued = false;
      dot.style.transform = "translate3d(" + x + "px," + y + "px,0)";
      ring.style.transform = "translate3d(" + x + "px," + y + "px,0) scale(" + scale + ")";
      if (look) tag.style.transform = "translate3d(" + (x + (big ? 24 : 20)) + "px," + y + "px,0) translateY(-50%)";   // 20px to the right of the pointer, 24px for the larger tag
      if (big !== tagBig) { tagBig = big; tag.classList.toggle("big", big); }
      if (look !== tagOn) { tagOn = look; tag.classList.toggle("on", look); }
    }
    function ask() { scale = down ? 0.75 : over ? 1.5 : 1; if (!queued) { queued = true; win.requestAnimationFrame(paint); } }
    function under(t) {
      t = t && t.closest ? t : null;
      over = !!(t && t.closest("a[href],.links a,button,[role=button]:not(.t),.long,.tc"));
      look = !!(t && t.closest(".long,.grid-7,.grid-5,.zoom,.zoom-img"));    // the long previews, the Creatives and QCM pictures, and a picture opened from them
      big = !!(t && t.closest(".long"));                                      // over the two long previews (QCM, Othrwyse) the tag is larger
    }
    pointAgain = function () { if (shown) { under(doc.elementFromPoint(x, y)); ask(); } };
    doc.addEventListener("mousemove", function (e) {
      x = e.clientX; y = e.clientY;
      if (!shown) { shown = true; root.classList.add("cursor-on"); }
      under(e.target);
      ask();
    }, { passive: true });
    doc.addEventListener("mousedown", function () { down = true; ask(); });
    doc.addEventListener("mouseup", function () { down = false; ask(); });
    doc.addEventListener("mouseleave", function () { shown = false; root.classList.remove("cursor-on"); });
  }

  /* ---------- the big "Let's talk": fill the width on small screens ---------- */
  var talk = $(".talk");
  function fitTalk() {
    if (!talk) return;
    if (win.innerWidth >= 1200) { talk.style.removeProperty("--talk"); return; }
    talk.style.setProperty("--talk", "100px");
    var span = talk.firstElementChild, w = span.getBoundingClientRect().width, room = talk.clientWidth;
    if (w && room) talk.style.setProperty("--talk", Math.min(phone.matches ? 400 : 120, 99.6 * room / w).toFixed(2) + "px");
  }

  /* ---------- start ---------- */
  function start() {
    // contact links come from the small settings block in index.html
    var links = SITE.links || {};
    $$("[data-link]").forEach(function (a) {
      var url = links[a.dataset.link];
      if (url) { a.href = url; if (/^https?:/.test(url)) { a.target = "_blank"; a.rel = "noopener"; } }
    });

    var holder = $(".dots");
    if (holder) grid = Grid(holder, $(".hero-card"));

    $$(".ticker").forEach(function (el) { tickers.push(new Ticker(el)); });

    if ("IntersectionObserver" in win) {
      var seeStrip = new IntersectionObserver(function (list) {
        list.forEach(function (e) { e.target._t.show(e.isIntersecting); });
      }, { rootMargin: "200px 0px" });
      tickers.forEach(function (t) { t.el._t = t; seeStrip.observe(t.el); });

      var seeClip = new IntersectionObserver(function (list) {
        list.forEach(function (e) { if (e.isIntersecting) play(e.target); else pause(e.target); });
      }, { rootMargin: "200px 0px" });
      $$(".vid[data-auto]").forEach(function (b) { seeClip.observe(b); });
    } else {
      tickers.forEach(function (t) { t.show(true); });
      $$(".vid[data-auto]").forEach(play);
    }

    $$("[data-long]").forEach(function (el) {
      el.addEventListener("click", function (e) {
        e.preventDefault();
        openPop(el.dataset.long, el.getAttribute("aria-label") || "Preview", el.dataset.shade);
      });
      if (el.classList.contains("long")) {
        el.addEventListener("touchstart", function () { el.classList.add("show"); }, { passive: true });
        el.addEventListener("touchend", function () { win.setTimeout(function () { el.classList.remove("show"); }, 250); }, { passive: true });
      }
    });

    $$('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var to = doc.getElementById(a.getAttribute("href").slice(1));
        if (!to) return;
        e.preventDefault();
        var y = to.getBoundingClientRect().top + (win.scrollY || win.pageYOffset) - 60;
        win.scrollTo({ top: Math.max(0, y), behavior: calm ? "auto" : "smooth" });
      });
    });

    // Creatives and QCM: a click (or Enter) opens the picture larger; the large file starts loading when the pointer rests on a tile
    $$(".t[data-zoom]").forEach(function (t) {
      var timer = 0;
      t.addEventListener("click", function () { openZoom(t); });
      t.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openZoom(t); } });
      t.addEventListener("pointerdown", function () { warm(t.dataset.zoom); });
      if (!saver) {
        t.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") timer = win.setTimeout(function () { warm(t.dataset.zoom); }, 120); });
        t.addEventListener("pointerleave", function () { win.clearTimeout(timer); });
      }
    });

    // desktop: "Let's talk" rises in, word by word, the first time the footer shows
    if (talk && !calm && "IntersectionObserver" in win && win.matchMedia("(min-width: 1200px)").matches) {
      root.classList.add("reveal");
      var seeTalk = new IntersectionObserver(function (list) {
        if (list.some(function (e) { return e.isIntersecting; })) { talk.classList.add("go"); seeTalk.disconnect(); }
      });
      seeTalk.observe(talk);
    }

    if (mouse) cursor();
    if (SMOOTH > 0 && !calm) glide(SMOOTH);

    win.addEventListener("scroll", onScroll, { passive: true });
    drift();

    var wait = 0;
    win.addEventListener("resize", function () {
      win.clearTimeout(wait);
      wait = win.setTimeout(function () {
        tickers.forEach(function (t) { t.measure(); });
        if (grid) grid.size();
        fitTalk(); drift(); wake();
      }, 150);
    });
    doc.addEventListener("visibilitychange", function () { if (!doc.hidden) wake(); });

    fitTalk();
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(fitTalk);
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", start); else start();
})();
